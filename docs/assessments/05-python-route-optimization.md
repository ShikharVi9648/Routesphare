# 05 — Python route optimization

**Objective:** Sequence delivery stops while enforcing vehicle capacity and delivery windows, with estimates and known limits.

**Implementation:** `services/optimizer/route_optimizer.py` implements a deterministic nearest-neighbour heuristic using Haversine distance. The FastAPI wrapper is `services/optimizer/main.py`. Inputs are bounded and invalid windows/capacity fail with a useful error.

**Run/check:** `python -m pytest services/optimizer`; run `python services/optimizer/benchmark.py`; API schema at `http://localhost:8002/docs`.

**Acceptance/evidence:** Three route tests pass. A seeded 100-stop sample completed in a few milliseconds in this local run. The greedy heuristic is not globally optimal and omits traffic, road routing and service time; keep that limitation in any demo.
