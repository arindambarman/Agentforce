# Mind and memory: the human learning system

Standalone static web app (no build step). Open `index.html` through any static server.

- `data/part-A..J.json`: authored content per theme (see `SCHEMA.md`), `data/skeleton.json` fixes the node list, `data/journeys.json` the guided paths.
- `python3 tools/validate.py` checks the parts. `python3 tools/build.py` merges them into `data/graph.json` (the file the app loads).
