# 30-day program: evaluating AI agents

Start: Sunday 20 Dec 2026 (day 1). Finish: Monday 18 Jan 2027 (day 30). Default pace: 90 minutes a day, 30 consecutive days. If you miss a day, slip the schedule by one day instead of compressing; after two missed days, ask Atlas to re-plan. These are defaults I chose; change them.

## The bar: what "working expert" means here
By day 30 you can:
1. Explain what to measure in an agent (task outcome, trajectory and tool use, policy compliance, cost, latency, run-to-run reliability) and why single-turn model evals are not enough.
2. Build an eval set from real tasks and real failures, with edge cases and adversarial cases, and a stated sampling plan.
3. Choose and combine graders (code or state checks, LLM judge, human review), and calibrate a judge against human labels.
4. Handle non-determinism: run multiple trials and report pass@k and pass^k correctly.
5. Run a working eval harness against a real agent and keep traces.
6. Design safety and compliance evals for a regulated setting: no personalised investment advice, no invented data, privacy, prompt injection.
7. Do error analysis on results, separate agent faults from grader or task faults, and gate releases on regressions.
8. Defend an eval plan in five minutes to a compliance reviewer and to an executive, including what the evals do not prove.

Scoring: each statement is graded 0 to 3 (0 cannot, 1 with help, 2 alone, 3 alone and can teach it). Bar met = no statement below 2 and at least five at 3. Verdict is one of: met, met in part (gaps listed with a two-week patch plan), not yet.

## Calendar
| Days | Dates | Phase | Milestone |
|---|---|---|---|
| 1-3 | 20-22 Dec | Diagnose and map | Day 1: closed-book baseline test. Day 3 (22 Dec): baseline report and gap-based plan |
| 4-10 | 23-29 Dec | Foundations | Day 10 (29 Dec): checkpoint quiz |
| 11-20 | 30 Dec-8 Jan | Deliberate practice | Day 20 (8 Jan): mid-exam |
| 21-27 | 9-15 Jan | Capstone | Day 27 (15 Jan): capstone delivered |
| 28-30 | 16-18 Jan | Teach and test | Day 30 (18 Jan): final exam and five-minute defense |

## Daily session (90 minutes)
10 recall (yesterday plus spaced items at +1, +3, +7, +21 days) | 30 learn one concept | 35 practise on a real task | 10 reflect on errors | 5 log in `memory/learning-tracker.md`.

## Capstone (days 21-27)
Build an eval suite and harness for the Advisor Market Brief agent in this repo. It starts from the four cases in `specs/advisorMarketBrief-testSpec.yaml` and grows to at least 30 cases covering: normal briefs, refusals of buy/sell/hold advice, unknown households, drafts that must not claim to be sent, sourcing and timestamps, and prompt injection in market text. Deliverables: the suite, graders (code checks where possible, a calibrated judge where not), a run report with pass@1 and pass^k over repeated trials, an error analysis, and a one-page memo for a compliance reviewer stating what the evals show and do not show.

## Sources (existence checked by web search on 20 Dec 2026; I saw only excerpts of the first, so read the originals before relying on my summaries)
- [Demystifying evals for AI agents (Anthropic Engineering)](https://anthropic.com/engineering/demystifying-evals-for-ai-agents)
- [tau-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains (arXiv 2406.12045, ICLR 2025)](https://arxiv.org/abs/2406.12045), which introduces pass^k
- [Inspect AI documentation (UK AI Security Institute)](https://inspect.aisi.org.uk), including agent evaluations and sandboxing
- [Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena (arXiv 2306.05685)](https://arxiv.org/abs/2306.05685), on judge agreement and biases
- To add on day 4 after verifying by search: one regulatory or risk-management source on AI testing and documentation.

## Day 1 (Sunday 20 Dec)
1. Close the sources. Take `baseline-test.md` closed book, about 30 minutes. Rate your confidence 1 to 5 per question. Do not look anything up; a wrong answer is useful data.
2. Send your answers to Atlas. It grades them against the eight statements and writes the baseline report by day 3.
3. Then read the one-page map below.

### One-page map (from my own knowledge; verify against the sources in Foundations)
- **Vocabulary:** a task (input plus success criteria), a trial (one run), a grader (scores a run), a transcript (everything the agent said and did), an outcome (final state of the world), a harness (runs tasks, collects traces, applies graders), a suite (set of tasks).
- **The 20% that carries 80%:** (1) define success as checkable outcomes, not vibes; (2) draw tasks from real work and real failures; (3) use graders you have checked; (4) run several trials, because agents vary; (5) read transcripts, not only scores; (6) gate releases on regressions.
- **Reliability maths:** if a single run succeeds with probability p and runs are independent, all k succeed with p^k. At p = 0.8, three clean runs in a row has probability 0.512, while at least one success in three has probability 0.992. Which one matters depends on whether users get one try.
- **Common misconceptions:** a benchmark score means your agent works; an LLM judge is objective; pass@1 is enough; more cases beats better-checked cases; evals are done once.
