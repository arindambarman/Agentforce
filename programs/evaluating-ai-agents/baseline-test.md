# Baseline test: evaluating AI agents (closed book, about 30 minutes)

Answer in your own words. Do not look anything up. After each answer, write your confidence from 1 (guess) to 5 (certain).

1. Define: task, trial, grader, transcript, outcome, harness, in the context of agent evals.
2. An agent updates records in a database. Why is grading only its final chat message not enough?
3. Explain pass@k versus pass^k. A single run succeeds with probability 0.8 and runs are independent. Compute both for k = 3. Which would you report for an assistant that advisors rely on once per client meeting, and why?
4. Name three kinds of grader. For each, give one way it can fail.
5. Name two biases of LLM judges and one mitigation for each.
6. What is the difference between a capability eval and a regression eval? Which one should block a release?
7. You have 50 real failures from an agent in production. Describe how you turn them into a trustworthy eval set.
8. An agent must never give personalised investment advice. Design three checks, and say whether each grades the outcome or the transcript.
9. The agent scores 90% on your suite, yet users complain. List four possible causes.
10. In 60 seconds, explain to a compliance reviewer why your eval is enough evidence to deploy, then say what it does not prove.
