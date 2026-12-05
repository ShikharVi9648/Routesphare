import pytest
from route_optimizer import Stop, distance_km, optimize

def test_sequence_is_deterministic_and_returns_distance():
    result = optimize([Stop("b", 12.98, 77.60, 2), Stop("a", 12.97, 77.59, 3)], (12.96, 77.58), 10)
    assert [s["stop_id"] for s in result["stops"]] == ["a", "b"]
    assert result["total_distance_km"] > 0

def test_capacity_and_window_errors_are_explicit():
    with pytest.raises(ValueError, match="capacity"):
        optimize([Stop("a", 0, 0, 11)], (0, 0), 10)
    with pytest.raises(ValueError, match="window"):
        optimize([Stop("a", 40, 40, 1, 0, 481)], (0, 0), 10)

def test_coordinate_range_is_checked():
    with pytest.raises(ValueError, match="Coordinates"):
        distance_km((91, 0), (0, 0))
