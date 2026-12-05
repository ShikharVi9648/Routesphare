from fastapi.testclient import TestClient
from app.main import app, events, latest

client = TestClient(app)

def setup_function():
    events.clear()
    latest.clear()

def test_ingest_deduplicates_and_preserves_latest_position():
    base = {"shipment_id":"shipment-123","event_id":"gps-event-001","occurred_at":"2026-12-05T10:00:00Z","latitude":12.9,"longitude":77.6,"speed_kph":30}
    first = client.post('/v1/events', json=base)
    duplicate = client.post('/v1/events', json=base)
    assert first.status_code == 202 and first.json()['duplicate'] is False
    assert duplicate.json()['duplicate'] is True
    newer = {**base,"event_id":"gps-event-002","occurred_at":"2026-12-05T10:02:00Z","latitude":13,"longitude":77.7}
    client.post('/v1/events', json=newer)
    late = {**base,"event_id":"gps-event-003","occurred_at":"2026-12-05T09:00:00Z","latitude":10,"longitude":70}
    client.post('/v1/events', json=late)
    assert client.get('/v1/shipments/shipment-123/latest').json()['event_id'] == 'gps-event-002'
    assert len(events['shipment-123']) == 3

def test_invalid_coordinates_and_missing_position_fail_safely():
    bad = {"shipment_id":"shipment-123","event_id":"gps-event-001","occurred_at":"2026-12-05T10:00:00Z","latitude":95,"longitude":77.6,"speed_kph":30}
    assert client.post('/v1/events', json=bad).status_code == 422
    assert client.get('/v1/shipments/unknown/latest').status_code == 404

def test_fleet_summary_has_empty_safe_default():
    assert client.get('/v1/fleet/summary').json()['average_speed_kph'] == 0

def test_service_key_is_required_when_configured(monkeypatch):
    monkeypatch.setenv('TRACKING_API_KEY','training-secret')
    response = client.get('/v1/fleet/summary')
    assert response.status_code == 401
    assert response.headers.get('x-request-id')
    allowed = client.get('/v1/fleet/summary', headers={'X-Tracking-Key':'training-secret'})
    assert allowed.status_code == 200
