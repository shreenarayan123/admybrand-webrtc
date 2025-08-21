---


## `bench/run_bench.sh`
```bash
#!/usr/bin/env bash
set -e
DUR=30
MODE=wasm
while [[ "$#" -gt 0 ]]; do
case $1 in
--duration) DUR=$2; shift 2;;
--mode) MODE=$2; shift 2;;
*) shift;;
esac
done


# trigger metrics collection
curl -s "http://localhost:3000/api/bench-start?mode=$MODE" > /dev/null || true
sleep "$DUR"
curl -s "http://localhost:3000/api/bench-stop" -o metrics.json || true
[ -f metrics.json ] && echo "metrics.json written" || echo "Failed to write metrics.json"