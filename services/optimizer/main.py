from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from route_optimizer import Stop, optimize

app = FastAPI(title="RouteSphere Route Optimizer", version="1.0.0")

class StopInput(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    weight_kg: float = Field(gt=0, le=50000)
    window_start_min: int = Field(default=0, ge=0, le=1440)
    window_end_min: int = Field(default=1440, ge=0, le=1440)

class PlanRequest(BaseModel):
    origin: tuple[float, float]
    capacity_kg: float = Field(gt=0, le=100000)
    average_speed_kph: float = Field(default=35, gt=0, le=150)
    stops: list[StopInput] = Field(min_length=1, max_length=100)

@app.get('/health/live')
def live(): return {"status":"ok"}

@app.post('/v1/optimize')
def plan(request: PlanRequest):
    try:
        stops = [Stop(**stop.model_dump()) for stop in request.stops]
        return optimize(stops, request.origin, request.capacity_kg, request.average_speed_kph)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
