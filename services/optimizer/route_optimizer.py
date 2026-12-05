"""A deterministic nearest-neighbour route heuristic with capacity and window checks."""
from dataclasses import dataclass
from math import asin, cos, radians, sin, sqrt
from typing import Sequence

@dataclass(frozen=True)
class Stop:
    id: str
    latitude: float
    longitude: float
    weight_kg: float
    window_start_min: int = 0
    window_end_min: int = 24 * 60

def distance_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    for lat, lon in (a, b):
        if not -90 <= lat <= 90 or not -180 <= lon <= 180:
            raise ValueError("Coordinates out of range")
    earth = 6371.0088
    dlat, dlon = radians(b[0] - a[0]), radians(b[1] - a[1])
    h = sin(dlat/2)**2 + cos(radians(a[0])) * cos(radians(b[0])) * sin(dlon/2)**2
    return 2 * earth * asin(sqrt(h))

def optimize(stops: Sequence[Stop], origin: tuple[float, float], capacity_kg: float, average_speed_kph: float = 35) -> dict:
    if capacity_kg <= 0 or average_speed_kph <= 0:
        raise ValueError("Capacity and speed must be positive")
    if len({s.id for s in stops}) != len(stops):
        raise ValueError("Stop IDs must be unique")
    if any(s.weight_kg <= 0 for s in stops):
        raise ValueError("Stop weights must be positive")
    total_weight = sum(s.weight_kg for s in stops)
    if total_weight > capacity_kg:
        raise ValueError("Route exceeds vehicle capacity")
    remaining = list(stops)
    sequence, now_min, total_distance, point = [], 8 * 60, 0.0, origin
    while remaining:
        candidate = min(remaining, key=lambda s: (distance_km(point, (s.latitude, s.longitude)), s.id))
        leg = distance_km(point, (candidate.latitude, candidate.longitude))
        arrival = now_min + round(leg / average_speed_kph * 60)
        if arrival > candidate.window_end_min:
            raise ValueError(f"Stop {candidate.id} cannot meet its delivery window")
        arrival = max(arrival, candidate.window_start_min)
        sequence.append({"stop_id": candidate.id, "distance_km": round(leg, 2), "arrival_minute": arrival})
        now_min, total_distance, point = arrival, total_distance + leg, (candidate.latitude, candidate.longitude)
        remaining.remove(candidate)
    return {"stops": sequence, "total_distance_km": round(total_distance, 2), "estimated_minutes": now_min - 8 * 60, "algorithm": "nearest-neighbour heuristic", "limitations": "Greedy ordering is deterministic but not globally optimal; traffic and service times are not modelled."}
