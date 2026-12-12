# Data spec (all agents follow this exactly)
Today is 2026-12-12. Lists cover events in 2027 (also note events whose 2027 application is open now).
CSV header (exact, in this order, UTF-8, quote fields containing commas):
event_name,city,county,region,venue,dates_2027,date_status,application_deadline,booth_fee,booth_size,juried,indoor_outdoor,handmade_only,application_link,source_link,date_checked,notes
- region: one of NE, NW, Central, SW, SE, Cincinnati, Dayton, Akron-Canton, Toledo etc as given in your assignment
- date_status: `confirmed` ONLY if the organiser's own page states 2027 dates; else `expected` (based on 2026 pattern, say so in notes); else leave dates blank.
- booth_fee/booth_size/juried/indoor_outdoor/handmade_only: copy from the organiser page; write `not published` if absent; NEVER guess. juried/handmade_only are yes/no/not published.
- application_deadline: ISO date, or `rolling`, `not published`, `closed`.
- source_link: the organiser's OWN page or application form (Jotform/Eventeny/ZAPP/Entrythingy/PDF on the organiser's domain count if the organiser published it). Aggregators (thecraftmap, ACT, festivalnet, fairsandfestivals, Facebook) are LEADS only: never a source_link; if you could only find the event there, skip it (log in skipped.csv).
- date_checked: 2026-12-12. Public business facts only, no personal names/phones/emails of individuals.
- Do not copy another directory's compiled entries; verify at the source and write your own rows.
- If a page can't be fetched (blocked/DNS/timeouts), do not fill from memory or search snippets: log it in data/skipped-<region>.csv (event_name,reason,lead_url).
- Quality over count: target 30 verified rows per region, stop earlier if sources run dry. Prefer events with applications open now or closing soon, and spring/summer 2027 events.
Output: data/<region>.csv and data/skipped-<region>.csv, plus data/<region>-stats.txt with: rows, per-field fill rate, pages fetched OK vs blocked.
