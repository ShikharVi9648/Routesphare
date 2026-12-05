from random import Random
from time import perf_counter
from route_optimizer import Stop, optimize

def main():
    random = Random(42)
    stops = [Stop(str(i),12.5+random.random()*0.1,77.5+random.random()*0.1,2) for i in range(100)]
    start = perf_counter()
    result = optimize(stops,(12.5,77.5),500)
    elapsed_ms = (perf_counter()-start)*1000
    print({"stops":len(stops),"elapsed_ms":round(elapsed_ms,2),"distance_km":result["total_distance_km"],"algorithm":result["algorithm"]})

if __name__ == '__main__': main()
