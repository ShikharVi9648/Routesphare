from datetime import datetime, timezone
from uuid import uuid4
import os
import hmac
from math import asin, cos, radians, sin, sqrt
from typing import Annotated, Optional
from fastapi import FastAPI, Header, HTTPException, Depends, Request
from pydantic import BaseModel, Field
import psycopg
from dotenv import load_dotenv

load_dotenv("../../.env")

app = FastAPI(title="RouteSphere Tracking Service", version="1.0.0", description="GPS event ingestion, latest trusted position, ETA and fleet summaries")

@app.middleware("http")
async def correlate_request(request: Request, call_next):
    response = await call_next(request)
    request_id = request.headers.get("x-request-id", str(uuid4()))[:100]
    response.headers["x-request-id"] = request_id
    return response

class PositionEvent(BaseModel):
    shipment_id: str = Field(min_length=3, max_length=80)
    event_id: str = Field(min_length=8, max_length=120)
    occurred_at: datetime
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    speed_kph: float = Field(ge=0, le=250)

events: dict[str, dict[str, PositionEvent]] = {}
latest: dict[str, PositionEvent] = {}

def require_service_key(x_tracking_key: Annotated[Optional[str], Header(alias="X-Tracking-Key")] = None):
    expected = os.getenv("TRACKING_API_KEY")
    if not expected and os.getenv("APP_ENV") == "production":
        raise HTTPException(503, detail="Tracking service key is not configured")
    if expected and not hmac.compare_digest(x_tracking_key or "", expected):
        raise HTTPException(401, detail="Service authentication required")

@app.get("/health/live")
def live():
    return {"status": "ok"}

@app.get("/health/ready")
def ready():
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        try:
            with psycopg.connect(database_url) as connection:
                connection.execute("SELECT 1")
        except psycopg.Error as error:
            raise HTTPException(503, detail="Tracking storage is unavailable") from error
        return {"status": "ready", "storage": "postgresql"}
    return {"status": "ready", "storage": "process-memory-test-mode"}

@app.post("/v1/events", status_code=202)
def ingest(event: PositionEvent, _: None = Depends(require_service_key), idempotency_key: Annotated[Optional[str], Header(alias="Idempotency-Key")] = None):
    key = idempotency_key or event.event_id
    if len(key) < 8 or len(key) > 120:
        raise HTTPException(400, detail="Idempotency-Key must contain 8 to 120 characters")
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        occurred_at = event.occurred_at if event.occurred_at.tzinfo else event.occurred_at.replace(tzinfo=timezone.utc)
        try:
            with psycopg.connect(database_url) as connection:
                with connection.cursor() as cursor:
                    cursor.execute("""INSERT INTO shipment_events(shipment_id,event_key,status,occurred_at,latitude,longitude,speed_kph,idempotency_key,source)
                      SELECT id,%s,'in_transit',%s,%s,%s,%s,%s,'gps' FROM shipments WHERE id=%s
                      ON CONFLICT(idempotency_key) DO NOTHING RETURNING id""",
                      (event.event_id, occurred_at, event.latitude, event.longitude, event.speed_kph, key, event.shipment_id))
                    inserted = cursor.fetchone()
                    if not inserted:
                        cursor.execute("SELECT 1 FROM shipments WHERE id=%s", (event.shipment_id,))
                        if not cursor.fetchone():
                            raise HTTPException(404, detail="Shipment not found")
                        cursor.execute("SELECT shipment_id FROM shipment_events WHERE idempotency_key=%s", (key,))
                        existing = cursor.fetchone()
                        if existing:
                            if str(existing[0]) != event.shipment_id:
                                raise HTTPException(409, detail="Idempotency key was already used for another shipment")
                            return {"accepted": True, "duplicate": True, "event_id": event.event_id}
                        raise HTTPException(409, detail="Event could not be recorded")
        except psycopg.Error as error:
            raise HTTPException(503, detail="Tracking event could not be stored") from error
        return {"accepted": True, "duplicate": False, "event_id": event.event_id}

    shipment_events = events.setdefault(event.shipment_id, {})
    if key in shipment_events:
        return {"accepted": True, "duplicate": True, "event_id": event.event_id}
    shipment_events[key] = event
    event_time = event.occurred_at
    if event_time.tzinfo is None:
        event_time = event_time.replace(tzinfo=timezone.utc)
    current = latest.get(event.shipment_id)
    current_time = current.occurred_at if current else None
    if current_time is None or current_time.tzinfo is None:
        current_time = current_time.replace(tzinfo=timezone.utc) if current_time else None
    # Keep history even when late; only advance the projection for a newer event.
    if current is None or (event_time, event.event_id) > (current_time, current.event_id):
        latest[event.shipment_id] = event
    return {"accepted": True, "duplicate": False, "event_id": event.event_id}

@app.get("/v1/shipments/{shipment_id}/latest")
def get_latest(shipment_id: str, _: None = Depends(require_service_key)):
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        try:
            with psycopg.connect(database_url) as connection:
                row = connection.execute("""SELECT shipment_id,event_key,occurred_at,latitude,longitude,speed_kph FROM shipment_events
                  WHERE shipment_id=%s AND source='gps' ORDER BY occurred_at DESC,received_at DESC LIMIT 1""", (shipment_id,)).fetchone()
        except psycopg.Error as error:
            raise HTTPException(503, detail="Tracking data is unavailable") from error
        if not row:
            raise HTTPException(404, detail="No location event found")
        return {"shipment_id":str(row[0]), "event_id":row[1], "occurred_at":row[2].isoformat(), "latitude":float(row[3]), "longitude":float(row[4]), "speed_kph":float(row[5]) if row[5] is not None else 0}
    event = latest.get(shipment_id)
    if not event:
        raise HTTPException(404, detail="No location event found")
    return {"shipment_id": shipment_id, **event.model_dump(mode="json")}

@app.get("/v1/shipments/{shipment_id}/eta")
def get_eta(shipment_id: str, _: None = Depends(require_service_key)):
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise HTTPException(503, detail="ETA requires persisted shipment destination data")
    try:
        with psycopg.connect(database_url) as connection:
            row = connection.execute("""SELECT e.latitude,e.longitude,e.speed_kph,s.destination->>'latitude',s.destination->>'longitude'
              FROM shipment_events e JOIN shipments s ON s.id=e.shipment_id
              WHERE e.shipment_id=%s AND e.source='gps' ORDER BY e.occurred_at DESC,e.received_at DESC LIMIT 1""", (shipment_id,)).fetchone()
    except psycopg.Error as error:
        raise HTTPException(503, detail="ETA data is unavailable") from error
    if not row:
        raise HTTPException(404, detail="No location event found")
    if None in row:
        raise HTTPException(422, detail="Shipment destination coordinates are missing")
    lat1, lon1, speed, lat2, lon2 = map(float, row)
    dlat, dlon = radians(lat2-lat1), radians(lon2-lon1)
    haversine = sin(dlat/2)**2 + cos(radians(lat1))*cos(radians(lat2))*sin(dlon/2)**2
    distance = 6371.0088 * 2 * asin(sqrt(haversine))
    assumed_speed = max(speed, 5.0)
    minutes = round(distance / assumed_speed * 60)
    eta_at = datetime.now(timezone.utc).timestamp() + minutes * 60
    return {"shipment_id":shipment_id,"distance_km":round(distance,2),"eta_minutes":minutes,"estimated_arrival":datetime.fromtimestamp(eta_at,timezone.utc).isoformat(),"assumed_speed_kph":assumed_speed,"limitations":"Straight-line distance; no traffic, road network, stops or service time is modelled."}

@app.get("/v1/fleet/summary")
def fleet_summary(_: None = Depends(require_service_key)):
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        try:
            with psycopg.connect(database_url) as connection:
                count, average = connection.execute("SELECT count(*),coalesce(avg(speed_kph),0) FROM (SELECT DISTINCT ON (shipment_id) shipment_id,speed_kph FROM shipment_events WHERE source='gps' ORDER BY shipment_id,occurred_at DESC,received_at DESC) current_positions").fetchone()
        except psycopg.Error as error:
            raise HTTPException(503, detail="Fleet summary is unavailable") from error
        return {"tracked_shipments":count,"average_speed_kph":round(float(average),1),"as_of":datetime.now(timezone.utc).isoformat()}
    positions = list(latest.values())
    return {"tracked_shipments": len(positions), "average_speed_kph": round(sum(e.speed_kph for e in positions) / len(positions), 1) if positions else 0, "as_of": datetime.now(timezone.utc).isoformat()}
