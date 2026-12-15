# AI services for small businesses: pitch kit + worked example

SAMPLE MATERIAL. The client "Buckeye Comfort Heating & Cooling", its people and all data are FICTIONAL. No real client, result or testimonial exists here. Prices, ROI and hours are ESTIMATES to be tested in real discovery. Legal items (TCPA, call recording, privacy) need counsel review.

| Folder | What it is |
|---|---|
| `catalog/` | Six productised offers, audit methodology and scoring rubric, agent design standard |
| `sales/` | Offer sheet, pitch outline, outreach scripts, discovery script, objections, proposal/SOW template, ROI calculator, pricing worksheet |
| `00-client/`, `data/` | The hypothetical business and 15 deterministic dummy-data tables (`python3 data/generate_data.py`) |
| `audit/` | Sample AI Readiness Audit on that data: report, one-page summary, charts, scripts, QA vs answer key |
| `agents/` | "Complete Business AI Team": orchestrator + 6 agents (specs, prompts, tools, templates, evals) and an offline demo (`python3 -m unittest` in `agents/demo`) |

Re-run `audit/analysis/*.py` if the data is regenerated.
