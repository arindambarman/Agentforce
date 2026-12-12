# Chapter 1: What an agent is, and is not

## Before you read

Think of the last system you built or reviewed that called a language model. Who decided what happened after the model answered: your code, or the model? Write down one task from your own work that you believe needs an agent, and one reason a fixed script could not do it.

## Why this matters

Most expensive mistakes in agentic applications are made before any code is written, at the moment someone decides that a task "needs an agent". A common failure pattern is a team that ships a fully autonomous system for a job with four fixed steps. The system costs more than a script, fails in ways that are hard to reproduce, and nobody can say why a given run went wrong. The eventual fix is to delete the autonomy. The reverse mistake also exists: a rigid pipeline strangled by branches written for every anticipated case, failing on the first case nobody anticipated.

Both mistakes come from the same root, which is an imprecise idea of what an agent is. The word is used for chat interfaces, for retrieval pipelines, for scheduled automations and for systems that operate a computer for an hour. Experts reviewing a design need a definition that is sharp enough to predict where bugs will live, what testing will cost and what can go wrong. This chapter supplies that definition, a ladder of designs ordered by how much control is delegated to the model, and a task-fit test for deciding where on the ladder a given problem belongs.

The position taken here is deliberately conservative. Autonomy is a cost that must be paid for by a measured need. It is not a quality marker. The reader who finishes this chapter should be able to look at a proposed design, place it on the ladder, say what decisions have been delegated to the model, and argue for or against that delegation using evidence about the task.

In this chapter:

- A working definition of agent, workflow and harness, built on one question: who owns control flow.
- The autonomy ladder from single call to multi-agent system, with the cost each rung adds.
- A four-question task-fit test and a worked scoring example.
- The hidden costs of agents: variance, debugging surface, latency and spend.
- Boundary cases that are often mislabeled: chatbots, retrieval pipelines, copilots and scheduled automations.
- How to move up the ladder responsibly, and how to move back down.

## Defining the agent

An agent is a language model using tools in a loop and deciding its own control flow to reach a goal, while the surrounding code supplies the tools, the guardrails and the stop condition.

### The definition and its three parts

Three elements are present in every agent and absent from simpler systems. First, a language model that produces decisions rather than only text: which tool to call, with which arguments, or whether to stop. Second, tools, meaning functions the harness exposes to the model and executes on its behalf, which read or change something outside the model. Third, a loop: the results of tool calls are fed back to the model, which decides again. Remove any one of the three and the system is something else. Without tools it is a text generator. Without the loop it is a single call or a fixed chain. Without model-made decisions the loop is ordinary code that happens to call a model.

The word "goal" matters as well. A system with an open-ended objective and a stop condition behaves differently from a system that processes an input and returns an output. The goal gives the model something to measure its own progress against, and the stop condition gives the harness something to enforce when the model's own judgment fails.

### Control flow as the defining axis

The presence of a model is not what makes a system agentic. The presence of tools is not either, since many workflows call tools. The distinguishing property is who owns control flow. In a workflow, predefined code paths decide what happens next, and the model fills in content: it extracts fields, drafts a message, classifies an input. In an agent, the model decides what happens next, and the code supplies capabilities and limits.

This framing is more useful than a feature checklist because it predicts where defects live. In a workflow, a wrong outcome is nearly always a wrong prompt, a wrong branch or a wrong tool contract, all of which were written by a person and can be read. In an agent, a wrong outcome can be a wrong decision at any one of many turns, compounded by everything the model has already seen in earlier turns. Debugging cost scales with the number of decisions delegated to the model, not with the amount of code.

Control flow is also a spectrum rather than a switch. A workflow may give the model a small choice, such as picking one of three branches. An agent may be so constrained by its tool set and step budget that the choices are narrow. What matters for review is a precise inventory of which decisions the model makes and which the code makes.

### Harness, model and environment

Three terms recur throughout this book. The model is the language model itself, which maps a sequence of tokens to a continuation and has no memory between calls. The harness is the code and configuration around the model that runs the loop: it assembles the context window, defines tools, executes tool calls, enforces budgets, handles errors and decides when to stop. The environment is everything the tools touch: files, databases, services, a browser, other people.

Much of what is attributed to "the agent" is properties of the harness. Two systems with the same model can differ enormously in reliability because one has well-designed tools, careful context assembly and strict limits, and the other does not. Conversely, a harness bug, such as appending tool results in the wrong order, is routinely misdiagnosed as a model weakness, and the team then spends days tuning prompts. When reviewing a system, assume the harness is the primary suspect until shown otherwise.

**Takeaway.** An agent is defined by who owns control flow, not by the presence of a model or tools. Inventory the decisions the model makes, and treat the harness as the first suspect when behavior is wrong.

## Workflows and agents side by side

A workflow and an agent can solve the same problem with different guarantees, and the difference is easiest to see when one task is built both ways.

### A refund assistant built twice

Consider a refund request handler for an online store. As a workflow, code receives the request, looks up the order by identifier, checks the refund window against the order date, and then calls the model once to draft the customer message in the right tone, passing in the decision the code already made. Control flow is fixed: lookup, check, decide, draft. The model never chooses whether to look up the order, and it cannot be talked into skipping the window check because that check is not a model decision.

As an agent, the model receives the request and a set of tools: order lookup, policy search, refund issuance, escalation. It decides which to call, in what order, and when to finish. If the customer mentions a damaged item and a late delivery in the same message, the agent can look up both facts, weigh the policy and handle the case. The workflow would need a branch for that combination, and for every other combination someone thought of.

The workflow is easier to test and close to immune to a customer talking it into an out-of-policy refund. The agent handles cases the author never anticipated and also invents new ways to be wrong. Neither is universally better. The choice should follow from how varied the cases are and how costly a wrong action is.

```mermaid
flowchart LR
    subgraph W[Workflow]
        A1[Request] --> A2["Code: look up order"]
        A2 --> A3["Code: check refund window"]
        A3 --> A4["Model: draft message"]
        A4 --> A5[Reply]
    end
    subgraph G[Agent]
        B1[Request] --> B2[Model decides next step]
        B2 -->|tool call| B3[Harness runs tool]
        B3 --> B2
        B2 -->|done| B4[Reply]
    end
```

### Where the decisions live

The diagram above hides the most important contrast, which is the count and the location of decisions. In the workflow, the model makes exactly one decision of consequence: the wording of the message. Every action with side effects is chosen by code. In the agent, the model chooses every action, and the code can only constrain the set of actions available and the number of steps taken.

This changes what testing can establish. A workflow can be tested branch by branch, because the branches are enumerable. An agent has a space of trajectories that grows combinatorially with the number of tools and turns, so testing samples the space instead of covering it. The testing methods that follow from this are the subject of Chapter 12 and Chapter 13. For now, note the consequence: confidence in an agent is statistical, while confidence in a workflow can be structural.

### Hybrids are the norm

Production systems are rarely pure. A common and effective design is a workflow whose steps include a bounded agent. For example, a claims pipeline might use fixed code for intake, validation and payout, and a small agent loop for the single step that needs open-ended investigation of supporting documents. The agent has a narrow tool set, a step budget and an output contract, and its result passes through a gate before the next fixed step.

This pattern keeps the expensive, variable part small and keeps irreversible actions in code. It also makes the system easier to review, since the blast radius of the agent is bounded by the structure around it. The patterns that compose workflows and agents are covered in Chapter 9 and Chapter 11. A good default for architects is to ask, for every proposed agent, whether it can be shrunk to a bounded step inside a workflow.

**Takeaway.** The same task can be a workflow or an agent. Workflows give structural confidence and agents give statistical confidence, so hybrids that confine the agent to the variable step are usually the right shape.

## The autonomy ladder

Designs can be ordered by how much control they hand to the model, and each step up buys flexibility at the price of predictability, latency and money.

### Five rungs

A single call has no control flow: one prompt in, one response out, perhaps with structured output. A chain runs a fixed sequence of calls, often with programmatic gates between them. A router classifies the input with a model call and sends it down one of several fixed paths. An agent loop lets the model choose tools and steps until it decides it is done or a limit stops it. A multi-agent system lets one agent delegate to others, each with its own context and tools.

```mermaid
flowchart LR
    R1[Single call] --> R2[Chain with gates]
    R2 --> R3[Router]
    R3 --> R4[Agent loop]
    R4 --> R5[Multi-agent]
```

The ordering is by delegated control. Moving right increases the number of decisions the model makes and the length of the longest possible trajectory. It also tends to increase cost per task, tail latency and the difficulty of reproducing a failure.

### What each rung costs

| Rung | Control flow owned by | Typical added cost | Main new failure |
|---|---|---|---|
| Single call | Code | Baseline | Wrong or malformed output |
| Chain with gates | Code | Extra calls, added latency | Error propagation between steps |
| Router | Code, with one model-made choice | One classification call | Misrouting |
| Agent loop | Model | Many calls, unbounded without limits | Loops, wrong tool, compounding error |
| Multi-agent | Models, nested | Coordination overhead, duplicated context | Lost context, conflicting actions |

The costs are not only monetary. A chain can fail only at its steps. An agent can fail at every turn, and a failure at turn three can silently shape every decision after it. A multi-agent system adds a further failure class: information lost or distorted at each hand-off. These are discussed in depth in Chapter 11.

### Start left and move right on evidence

The professional habit is to begin on the leftmost rung that could plausibly work, measure it, and move right only when a measured failure justifies it. The measurement is the point. "The task seems complex" is an opinion. "The chain fails on 30 percent of a sample of 200 real cases because the needed steps vary by case" is a reason. The number here is illustrative, but the form of the argument is what reviewers should insist on.

Two rungs deserve more respect than they usually get. Routing is a cheap classification that sends input down fixed paths, so a support system can send billing questions to a billing prompt and bug reports to a triage flow with no free-running loop. Gates are programmatic checks between chain steps: if an extracted invoice total does not equal the sum of its line items, stop and retry rather than pass bad data forward. A large share of tasks first imagined as agents are absorbed by these two ideas, with better reliability and lower cost.

**Takeaway.** Order candidate designs by delegated control, start at the simplest rung that could work, and move right only on measured failure. Routers and gates absorb more tasks than expected.

## The task-fit test

Four questions decide whether delegating control flow to a model is justified, and a knowable path or the absence of any way to verify results is a strong signal to stay on a lower rung.

### Four questions

First, is the path knowable in advance? If a person can draw the flowchart, build the flowchart. Agents earn their cost where the sequence of steps depends on what is discovered along the way, such as investigating a failing test or researching an open question. Second, can the result be verified? Agents do well where success is checkable by something other than the model's opinion: tests pass, a record matches, a query returns the expected row. Verification closes the loop and lets the agent correct itself. Where success is a matter of taste, the agent has nothing to steer by.

Third, what is the blast radius of a wrong action? Reading is cheap to get wrong. Sending an email, moving money or deleting records is not. Irreversible or externally visible actions need approval gates, narrow permissions or a design that keeps them in code. Fourth, is the value per task high enough to pay for variance? An agent run may use many model calls and may vary widely in cost and duration between runs. A task worth a few cents cannot absorb that variance. A task worth hours of expert time often can.

### Scoring a task

The test is not a formula, but writing down answers forces clarity. Take two candidate tasks. The first is triaging inbound support tickets into one of twelve queues. The path is known (read, classify, route), the result is verifiable against historical labels, a wrong action is cheap to correct, and volume is high with low value per ticket. Verdict: a single call or router, not an agent. The second is diagnosing a failing build in a large repository. The path is not knowable, the result is verifiable by the test suite, a wrong action is contained to a branch, and the value of an engineer's hour is high. Verdict: an agent is justified, and the verification step is what makes it workable.

Notice that the two tasks differ on three of the four questions, not on how hard they seem. Difficulty is a poor guide. Some difficult tasks are well served by a fixed pipeline with a strong model at one step, and some easy-looking tasks vary so much that no fixed pipeline survives contact with real inputs.

### Reading the answers together

The questions interact. A task with an unknowable path but no verification is a warning sign: the agent will wander, and nothing will tell it or its operators that it has failed. A task with a large blast radius and a knowable path should almost never be an agent. A task with an unknowable path, strong verification, contained blast radius and high value is the sweet spot, and coding assistance plausibly owes much of its success to meeting all four, though the evidence is anecdotal.

When the answers conflict, resolve toward the cheaper-to-correct design and revisit after measurement. It is easier to add autonomy to a well-instrumented workflow than to remove it from an agent that stakeholders have come to rely on, since users form expectations about what the system can do.

**Takeaway.** Ask whether the path is knowable, the result verifiable, the blast radius small and the value high enough. Only unknowable paths with verification justify full autonomy.

## The hidden costs of autonomy

Delegating control flow costs more than tokens, and these costs should be priced before the decision, not discovered afterward.

### Variance and the long tail

An agent run is a random walk over tool calls. Two runs on the same input can take different routes, use different numbers of steps and end in different states. The mean cost may be acceptable while the tail is not: a small fraction of runs may loop, retry or explore far longer than the rest. Teams that budget by the average discover the tail from an invoice or an incident.

The standard mitigations are hard limits on steps, tokens, wall-clock time and spend, enforced by the harness and not requested of the model. A budget stated in a prompt is a suggestion. A budget enforced in code is a guarantee. For example, a loop may be capped at eight tool calls, with a clean abort and a logged reason when the cap is reached. Chapter 3 shows the mechanics, and Chapter 18 covers cost control in depth.

### Debugging surface

Debugging cost scales with the number of delegated decisions. When a workflow misbehaves, a developer reads the code and the prompt. When an agent misbehaves, the developer must reconstruct the trajectory: what the model saw at each turn, what it chose, what the tool returned, how that changed the next choice. Without full trajectory logging, this is guesswork. With it, it is still slower than reading a function.

The message list is the only state the model has, so any behavior can be reproduced from the messages if they were recorded. That is a strong property and an argument for logging every run. It is also a reason for caution about systems whose state is spread over hidden framework objects. Observability is treated in Chapter 14, and the point to take now is that choosing an agent commits the team to building trajectory tooling, and that tooling has a cost that belongs in the comparison.

### Latency, trust and organizational cost

Each turn of an agent loop is a model call, and calls are sequential when each depends on the previous result. A task that a workflow finishes in a few seconds may take a minute or more as an agent. Users tolerate this when they understand that the system is working on something hard and when progress is visible, and they do not when a simple lookup stalls.

There is also a trust cost. A workflow behaves the same way in the same situation, so users and reviewers can build a model of it. An agent's variability means a reviewer who approves a sample of outputs has less basis for confidence about the rest. Governance burdens, such as audit trails, approval flows and incident response, grow with autonomy. These are covered in Chapter 17. An honest cost comparison between a workflow and an agent includes all of them, not only the per-call price.

**Takeaway.** Autonomy adds variance, debugging surface, latency and governance load. Price all four before choosing it, and enforce budgets in code.

## Boundary cases and common confusions

Many systems called agents are not, and many that do not use the word are. Precise vocabulary helps reviews.

### Chatbots, copilots and assistants

A chat interface is a user experience, not an architecture. A chatbot that answers each message with a single model call is a single call with conversation history. A chatbot that also searches a knowledge base before answering is a retrieval pipeline: code decides to retrieve, and the model composes the answer. Neither is an agent by the definition used here, though both may be perfectly good designs.

A copilot embedded in an editor may be an agent when it plans multi-step edits and runs tools, and a single-call completion engine when it suggests the next line. The label tells a reviewer nothing. The question is the same each time: which decisions does the model make, and what can it touch?

Using "agent" loosely is not harmless. It leads teams to apply agent-grade controls to a single call, which wastes effort, or to apply no controls to a system that has quietly acquired a loop and tools, which is dangerous. Precise labels direct the review effort to where the risk is.

### Retrieval pipelines and retrieval as a tool

Retrieval-augmented generation, in its basic form, is a fixed pipeline: embed the query, fetch passages, place them in the prompt, generate. Control flow is code. When retrieval becomes a tool the model may call, with a query the model writes, as many times as it likes, the system has moved to the agent rung. This is sometimes called agentic retrieval, and it can find answers that one-shot retrieval misses, at the cost of variable latency and the possibility of repeated, unproductive searches.

The distinction is practical. Evaluating a fixed retrieval pipeline means measuring retrieval quality and answer quality separately. Evaluating agentic retrieval also means evaluating the search strategy: did it stop too early, repeat itself, or chase a misleading passage? Chapter 7 treats memory and retrieval in detail.

### Scheduled automations and long-running jobs

A nightly job that calls a model to summarize new records is a workflow with a scheduler. Running unattended does not make it autonomous in the sense that matters. Conversely, an interactive session in which a model decides a long sequence of actions is an agent even if a human watches. Duration, interactivity and the presence of a scheduler are not the defining properties.

Long-running agents do raise additional concerns: state must survive crashes, repeated side effects must be avoided, and humans need ways to pause or redirect work. These belong to durable execution and oversight, discussed in Chapter 15 and Chapter 17. They are consequences of autonomy over time, not part of the definition.

**Takeaway.** Classify a system by who owns control flow, not by its interface, its product name or its schedule. Precise labels point review effort at the real risk.

## Moving along the ladder

Responsible adoption means moving up when evidence demands it, and moving down when evidence shows autonomy is not paying its way.

### Earning a move up

A move to the right should be justified by a measured failure of the simpler design that autonomy plausibly fixes. The case is strongest when failures cluster in cases where the needed steps vary, when a fixed pipeline has accreted branches that keep multiplying, and when a verification signal exists for the agent to steer by. It is weak when the failures are in the quality of a single step, such as poor extraction, which a better prompt, better examples or a stronger model at that step would address.

When moving up, move one rung and measure again. A router often delivers most of the benefit hoped for from an agent. A bounded agent inside a workflow often delivers most of the benefit hoped for from an open-ended one. Because each rung adds a cost, stopping early is a success, not a lack of ambition.

### Earning a move down

The reverse move is underused. Teams that built an agent early sometimes find, after months of production traces, that a large majority of runs (say eighty percent, as an illustrative figure) follow the same three paths. Those paths can be turned into a workflow with the agent retained for the residue. This lowers cost and variance, makes the common path testable structurally, and focuses expensive evaluation on the tail. The traces are the raw material for this move, which is another reason for complete trajectory logging.

A related pattern is to use an agent as a discovery tool: let it explore a new task, study what it does, and then freeze the stable parts into code. The agent is then a way of learning what the workflow should be, not the permanent runtime.

### A decision record

Whichever direction a team moves, the decision should be written down in a form a later reviewer can check. A short record is enough: the task, the chosen rung, the answers to the four questions, the evidence for any move up or down, and the conditions that would trigger a revisit. The record turns a vague architectural preference into a testable claim, and it protects the team from a slow drift in which a workflow acquires more model-made decisions with no review.

```python
# A decision record kept next to the system, reviewed with it.
# All values are illustrative.
DECISION = {
    "task": "diagnose failing builds",
    "rung": "agent loop, bounded",
    "path_knowable": False,
    "verifiable_by": "test suite exit status",
    "blast_radius": "branch only, no deploy tools",
    "value_per_task": "high, replaces engineer hours",
    "limits": {"max_tool_calls": 25, "max_minutes": 15},
    "revisit_if": "top 3 trajectories exceed 70 percent of runs",
}
```

**Takeaway.** Move one rung at a time on evidence, in either direction, and record the reasoning so the design can be reviewed and revisited.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Control flow owner | Code, model, mixed | Code when the path is knowable, model when it depends on discoveries, mixed when only one step varies | Model-owned flow raises variance and debugging cost |
| Autonomy rung | Single call, chain, router, agent, multi-agent | The leftmost rung whose measured failure rate is acceptable | Each rung right adds latency, spend and failure classes |
| Where irreversible actions live | In code behind gates, or as model-callable tools | Code for high blast radius, tools with approval for moderate | Tool access without approval lets one wrong decision cause real harm |
| Budget enforcement | Prompt instruction, harness limit | Always harness limits for steps, spend and time | Prompt-only budgets are not enforced and fail in the tail |
| Verification signal | Programmatic check, model grader, human review | Programmatic when one exists, human where stakes demand it | Model graders can share the actor's blind spots |
| Rollout of autonomy | All at once, staged by task type | Staged, starting with read-only tasks | Staging slows delivery but limits damage from unknown failure modes |

The hardest call is usually whether to accept an agent for a task with an unknowable path but weak verification. The temptation is strong, because these are the tasks where fixed pipelines visibly fail and where an agent demo looks impressive. The honest position is that without a verification signal the team cannot tell a good run from a bad one at scale, so quality can drift without notice. The pragmatic resolution is to buy a verification signal before buying autonomy: add a human review step on a sample, define a rubric, build a grader that is itself checked against human labels, and treat the agent as experimental until the measured agreement is acceptable. If no verification can be built, the task probably belongs lower on the ladder, with a person making the open-ended decisions and the model assisting.

## Failure modes

### Failure: Autonomy without need

**Symptom.** A system costs several times what a script would and produces inconsistent results on a task whose steps never change. Operators cannot explain individual failures.

**Cause.** The design was chosen because agents were fashionable or because the author did not draw the flowchart first. Model-made decisions were introduced where code decisions were available.

**Fix.** Draw the flowchart. Replace model-made routing with code, keep the model for the steps that need language understanding, and add gates between steps.

**Detect it with.** Trajectory clustering: if most runs follow the same tool sequence, the path was knowable. Also compare cost and success rate against a fixed-pipeline baseline on the same cases.

### Failure: Pipeline sprawl

**Symptom.** A workflow has grown dozens of branches, each added after a production complaint, and new inputs still fall through. Maintenance cost climbs and nobody dares change a prompt.

**Cause.** The task has genuinely variable paths, and the team kept encoding each variant as code instead of recognizing the need for model-owned flow in a bounded part of the system.

**Fix.** Isolate the variable step and replace it with a bounded agent loop that has a narrow tool set, a step budget and an output contract. Keep the rest as code.

**Detect it with.** A branch coverage report from production traffic showing a long tail of rarely taken branches, plus a count of fall-through cases per week.

### Failure: Unverifiable agent

**Symptom.** Stakeholders believe the agent is working because demos look good, but nobody has a measured success rate. Complaints arrive from users, not from monitoring.

**Cause.** The task has no checkable success signal, and no substitute, such as sampled human review, was built before launch.

**Fix.** Define success criteria and a rubric, label a sample of real cases, build a grader and validate it against the human labels, and gate releases on the measured result.

**Detect it with.** Ask for the current success rate and its confidence interval. If the answer is an anecdote, this failure is present.

### Failure: Unbounded run

**Symptom.** A small fraction of runs consume many times the typical cost or time, repeating the same tool calls or wandering between sources. The monthly bill spikes without a traffic change.

**Cause.** Limits were stated in the prompt or not set at all, and the loop has no harness-enforced cap on steps, tokens or spend.

**Fix.** Enforce hard caps in the harness, abort cleanly with a logged reason, and add detection of repeated identical tool calls.

**Detect it with.** A cost and step-count histogram per task type with alerts on the 99th percentile, and a count of runs ending by limit rather than by completion.

### Failure: Misattributed bug

**Symptom.** The team spends weeks tuning prompts to fix a defect that persists. Behavior changes after a library upgrade with no prompt change.

**Cause.** The defect is in the harness, such as incorrect message ordering, dropped tool results or a stop reason that is not handled, and was assumed to be a model weakness.

**Fix.** Print the exact message list at the failing turn and compare it with what the provider expects. Write the loop in a form that can be read and tested, with unit tests for stop-reason handling.

**Detect it with.** Replay tests that feed recorded model responses into the harness and assert on state, which isolate harness behavior from model behavior.

### Failure: Label drift

**Symptom.** A system called an agent in design documents is reviewed with agent-grade controls, while a different system with the same label has quietly acquired write tools and a loop and receives a lightweight review.

**Cause.** The word "agent" was used as a marketing or planning label, and reviews were scoped by label rather than by capability.

**Fix.** Scope reviews by the inventory of model-made decisions and tool permissions, not by name. Keep the inventory in the repository and update it on every tool addition.

**Detect it with.** An automated listing of tools and permissions per deployed system compared with the review records.

## Pre-flight checklist

- [ ] The system's model-made decisions are listed explicitly, separate from the decisions made by code.
- [ ] The design sits on a named rung of the autonomy ladder, and the reason a lower rung was insufficient is recorded with evidence.
- [ ] All four task-fit questions have written answers: path knowability, verifiability, blast radius and value per task.
- [ ] A fixed-pipeline baseline was built or at least estimated, and the agent's measured advantage over it is stated.
- [ ] Hard limits on steps, tokens, wall-clock time and spend are enforced in the harness and tested.
- [ ] Every tool that changes external state is identified, and each has a permission model or approval gate suited to its blast radius.
- [ ] A verification signal exists, and its agreement with human judgment has been measured on real cases.
- [ ] Complete trajectories are logged so any run can be replayed from recorded messages.
- [ ] The cost comparison includes variance, debugging effort, latency and governance, not only per-call price.
- [ ] A condition for revisiting the decision, up or down the ladder, is written next to the design.

## Worked example

The following is an illustrative composite scenario, not a report of a specific deployment, and its numbers are examples. A regional insurer wanted to automate first review of home damage claims. The first proposal, from an enthusiastic product team, was a single autonomous agent with access to the policy system, the claims database, an image analysis tool, a payments tool and email. The team described it as "an adjuster in a box".

A reviewer applied the task-fit test. The path was partly knowable: every claim needs coverage verification, document completeness checks and a fraud screen, followed by an assessment. The result was only partly verifiable: coverage and completeness are checkable against records, but damage valuation is judgment. The blast radius was large because payments and customer email were in the tool set. Value per claim was moderate to high, but most claims were routine.

The reviewer proposed a hybrid. Code would handle intake, coverage verification, completeness checks and the fraud screen as a fixed chain with gates. A router, using one classification call, would separate routine claims, estimated from historical data to be the large majority, from complex ones. Routine claims would go to a single call that drafted an assessment from structured fields, with payment left to code and a human approver. Only complex claims would reach a bounded agent with read-only tools, a cap of twelve tool calls and an output contract of a structured investigation note for a human adjuster. No agent would have payment or email tools.

At pilot, the team compared the hybrid with the original proposal on 300 historical claims with known outcomes. In this scenario the monolithic agent, run in a sandbox, had a wide cost spread, with a few runs taking many times the median number of steps, and in several cases it called the image tool repeatedly on the same photo. It also reached a different coverage conclusion on identical inputs in a few repeated runs. The hybrid matched human coverage decisions on every case that could be checked mechanically, because that step was code. Its remaining error was concentrated in the complex branch, where the human adjuster stayed in charge.

What changed was not the model. It was the placement of decisions. After three months of traces, the team found that the bounded agent's trajectories fell into four recurring patterns, and two of them were promoted into fixed sub-flows, which shrank the agent's share of traffic further. The decision record, kept next to the code, listed the rung for each stage and the conditions for revisiting it. The insurer's governance reviewers could now point to exactly where a model made a decision and what it could touch, which would not have been possible with the original design.

```mermaid
flowchart TD
    I[Claim intake] --> C["Code: coverage and completeness"]
    C --> F["Code: fraud screen"]
    F --> Q{"Router: routine or complex"}
    Q -->|routine| S["Single call: draft assessment"]
    Q -->|complex| A[Bounded read-only agent]
    S --> H[Human approver]
    A --> N[Investigation note]
    N --> H
    H --> P["Code: payment"]
```

## The human mirror

The human counterpart is the distinction cognitive science draws between automatic, routine performance and effortful, deliberate control. A person who has practiced a procedure many times executes it with little conscious deliberation, and procedural fluency frees working memory for the parts of a task that are new. Experts do not deliberate over every step of a familiar routine, and they save deliberate reasoning for the novel parts. The learning-science node most relevant here is working memory: a limited resource that is wasted when spent on steps that could have been routinized. A designer should take from this that fixed code paths are the machine equivalent of routinized skill. Spending model deliberation on steps whose form is known is the same waste as a person consciously re-deriving a routine, and it adds error opportunities where none were needed. The effective structure gives the routine to code and reserves the model's open-ended deliberation for the unfamiliar.

**Where the analogy stops.** A model does not become fluent through practice within a deployment, and its "deliberation" is not limited by working memory in the human sense, so routinization has to be done deliberately by engineers rather than emerging with experience.

## What is settled and what is not

**Settled**

- Control flow ownership is the most useful axis for separating workflows from agents.
- Start with the simplest design that could work and add autonomy on measured need.
- Irreversible actions need gates or should remain in code.
- Limits on steps, spend and time must be enforced by the harness, not requested in prompts.
- Complete trajectory logging is a precondition for running an agent in production.

**Contested or evolving**

- Where exactly the boundary lies between an advanced workflow with many model-made routing choices and an agent.
- How much autonomy is appropriate for open-ended tasks with only partial verification.
- Whether single-agent or multi-agent designs generalize better across task families, which remains task dependent and thinly evidenced.
- How best to compare the total cost of ownership of agents and workflows, since debugging and governance costs are rarely measured.

**Version-sensitive**

- Which tasks a given model can handle at a given rung changes with model generations; a task that needed a workflow last year may succeed as an agent now, and the reverse can occur after a model change.
- Tool-calling reliability, parallel tool use and stop-reason semantics differ by provider and API version; verify against current documentation.
- Vendor labels such as "agent" or "assistant" for products do not map consistently onto the definitions used here.

## Key terms

- **agent**: a language model using tools in a loop and deciding its own control flow to reach a goal.
- **workflow**: predefined code paths that call a model, with control flow owned by code.
- **harness**: the code and configuration around the model that runs the loop, assembles context, executes tools and enforces limits.
- **control flow**: the decision about what step happens next, which is the axis separating workflows from agents.
- **autonomy ladder**: the ordering of designs from single call through chain, router and agent loop to multi-agent system by the control delegated to the model.
- **router**: a classification step that sends input down one of several fixed paths.
- **gate**: a programmatic check between steps that stops or redirects a run when an output fails validation.
- **blast radius**: the scope of harm a wrong action can cause before it is detected or reversed.
- **trajectory**: the sequence of model and tool steps in a run.
- **task-fit test**: four questions on path knowability, verifiability, blast radius and value per task used to place a task on the ladder.

## Echo questions

1. **What single question separates an agent from a workflow?** Who owns control flow: in a workflow code decides the next step and the model fills in content, while in an agent the model decides the next step.
2. **Why is a budget written in the prompt not a real limit?** The model may ignore or misjudge it, so only limits enforced in the harness for steps, tokens, time and spend are guarantees.
3. **Which two of the four task-fit answers most strongly argue against full autonomy?** A knowable path and a large blast radius, since the first makes code sufficient and the second makes a wrong action costly.
4. **When is it right to move an agent down the ladder?** When production traces show most runs follow a few stable paths, which can be frozen into a workflow with the agent kept for the residue.
