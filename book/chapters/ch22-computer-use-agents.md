# Chapter 22: Computer-use and browser agents

## Before you read

Think of the last time a web form or desktop application behaved differently from how it did the previous day: a banner, a moved button, a slow page. How would a script that clicks fixed positions have fared, and how would a person have noticed? Predict which kinds of change a model that looks at screenshots will handle gracefully and which it will not.

## Why this matters

Computer-use agents operate software the way a person does. They look at a screen, move a pointer, type, and read what changed. That makes them the most general tool in this book, because any application with a visible interface becomes reachable without an API, an integration contract or the cooperation of the vendor. It also makes them the slowest, the most expensive per task and the least predictable. Each step requires an observation, a model call and an action, and any change to the interface can invalidate a path that worked yesterday.

The domain has a particular risk profile. A browser agent reads untrusted pages and acts with the user's logged-in sessions, so the attack surface is the whole web. It can submit forms, send messages and move money through ordinary buttons, so a mis-click is an action in the world, not a bad string. And its failures are often confident: a run that submits an incomplete form after a cookie banner shifted the layout reports success, because from the model's view it clicked what it intended to click.

These properties set the design agenda. First, decide whether a GUI agent is justified at all, because an API or an export is better wherever one exists. Second, choose how the agent perceives the interface and how it names the things it acts on. Third, make every consequential step verified and gated. Fourth, contain the environment so that a hijacked or confused run cannot do much harm. Fifth, evaluate on realistic interface variation, not on a frozen page.

In this chapter:

- When a GUI is the only door, and how to shrink the GUI portion of a task.
- Observation modes: screenshots, the DOM and the accessibility tree, and their costs.
- Actions and grounding, and why splitting actions by consequence matters.
- Reliability engineering: waits, retries, verification and recovery.
- Sandboxing, credentials, prompt injection through pages and approval gates.
- Evaluating GUI agents with repeated runs on varying interfaces.

Tool design is developed in Chapter 5, context handling in Chapter 4, the loop in Chapter 3, error recovery in Chapter 8, evaluation in Chapters 12 and 13, durable execution in Chapter 15, security in Chapter 16, oversight in Chapter 17 and cost in Chapter 18.

## When a GUI is the only door

A GUI agent is the option of last resort for reaching software, and the design should shrink its role to the part that cannot be done any other way.

### The decision ladder

Order the ways to reach a system by reliability and cost. A documented API is first: structured inputs, structured errors, stable contracts. A database export, a file drop, an integration platform or a vendor-provided connector comes next. Scripted browser automation with fixed selectors is third: cheap and fast per run, brittle against change, but deterministic when the page is stable. A model-driven GUI agent is last, because it adds a model call with image input to every step, and its behavior varies from run to run.

Choose the GUI agent when no usable programmatic path exists. Typical reasons are a legacy portal with no API, a vendor that forbids or prices out integration, a task that spans several applications no single integration covers, and an interface that changes often enough that maintaining fixed scripts costs more than running a model. Even then the volume and the stakes need to fit. A task executed a few times a day with a human checking the result suits the approach. A task that must complete thousands of times an hour, or whose single failure causes irreversible loss, usually does not.

Be honest about evidence. Published benchmarks of GUI agents exist and show rapid change in capability, but they measure curated tasks and their numbers do not transfer to a particular enterprise portal. Treat any vendor claim of reliability as a hypothesis to test on the target application.

### Shrinking the GUI portion

Most tasks contain only a few steps that truly need visual judgment. Logging into a portal, finding the right record in a variable layout, or handling an unexpected dialog are such steps. The rest, such as validating inputs, formatting data and writing results to a system of record, is ordinary code. A hybrid design lets a script navigate to the known page by URL, fills the stable fields with deterministic selectors, and calls the model only when the page deviates from the expected state or when a field is hard to locate.

This division improves cost, speed and predictability together. The deterministic portion produces the same trace every time, so deviations are easy to detect. The model portion is small enough to evaluate thoroughly. And when the interface changes, the failure is localized to a step that is easy to identify.

A useful pattern is to record the model-driven run once, extract the resulting action sequence as a draft script, review it by hand and use the script as the fast path with the model as fallback. The model then acts as a repair mechanism for a brittle script instead of as the executor of every run. The review step matters, because a recorded sequence may encode accidents of one particular run.

### Budgeting time and money

A twenty-step task with an image observation at each step means more than twenty model calls, and latency is measured in tens of seconds to minutes, not in the sub-second range of a chat reply. That is acceptable for overnight back-office work and a poor fit for anything a person is waiting on. Decide the latency target before choosing the design, as Chapter 18 recommends for any agent, and treat the number of steps as a budget with a hard limit, for example a ceiling of thirty actions after which the run stops and reports.

Where the provider supports prompt caching, it helps with the stable prefix of the prompt, namely instructions and tool definitions, but the observation changes every step and cannot be cached. Reducing the number of steps by hybrid design, and the size of each observation by choosing the right perception mode, is the main lever.

```mermaid
flowchart TD
    T["Task needs software access"] --> A{"Documented API?"}
    A -->|yes| API["Use the API"]
    A -->|no| E{"Export, connector or integration platform?"}
    E -->|yes| EX["Use it"]
    E -->|no| S{"Stable page and selectors?"}
    S -->|yes| SC["Scripted automation"]
    S -->|no| G["Model-driven GUI agent with script fast path"]
```

**Takeaway.** Use the lowest-ladder method that works, keep the model for the steps that need visual judgment, and set step and latency budgets before building.

## Observation: what the agent sees

The perception mode determines cost, accuracy and what kinds of failure are possible.

### Screenshots, the DOM and the accessibility tree

An agent can perceive an interface in three main ways. Screenshots show what a person sees, work for any application including canvas-heavy pages and native desktop software, and require the model to read pixels. The Document Object Model gives full structure and text for web pages, but it can be very large, noisy with layout code and different from what is rendered, since hidden or covered elements still appear in it. The accessibility tree exposes the roles, names and states of interactive elements in a compact form originally designed for assistive technology, and it is often a good default for the web when the page exposes sensible roles and names.

Each has a characteristic weakness. Screenshots lose precise text and small targets, and they cost image tokens. The DOM can mislead about visibility. The accessibility tree reflects the quality of the page's markup: custom widgets built from generic containers frequently expose poor or missing entries, so an element a person sees clearly may be absent from the tree. Check what the tree actually contains for your target before committing to it, and do not assume compliance with accessibility standards.

For native desktop applications without exposed structure, the screenshot may be the only option, and accuracy then depends on how well the model localizes small elements in a dense interface. Resolution, scaling and display density all affect that, so test at the configuration used in production.

### Combining modes

Hybrid perception works well in practice. Use the accessibility tree or a filtered DOM to find an element and its stable identifier, and use a screenshot to confirm layout and to catch visual states the tree misses, such as a modal overlay covering the target, a red error outline or a progress indicator. The structured view supplies precision and the visual view supplies a check against what a person would perceive.

A second hybrid is overlay labeling. The harness draws numbered marks on interactive elements in the screenshot, using the structural data to place them, and the model refers to elements by number. This removes the model's need to estimate pixel coordinates while keeping the visual context. It works only when the structural data is available, and the labels can clutter dense pages, so cap the number of marked elements and prioritize visible, enabled controls.

The choice of mode also affects what the model can be fooled by. A page can show text that the accessibility tree lacks, such as text drawn on an image, and the reverse. Both channels can carry injected instructions, a point returned to in the security section.

### Managing observation cost in context

Observations accumulate. A screenshot at every step adds image tokens that crowd the context window, as discussed in Chapter 4, and old frames rarely help with the current decision. Keep the latest frame in full resolution, drop or downsample older ones, and maintain a compact textual log of actions and outcomes: what was attempted, what changed, what the agent believes the current state to be.

That log has a second purpose. Record what the agent believed it saw at each step, not only what it did. Most mistakes in GUI runs come from a mismatch between belief and reality, such as believing a dialog was dismissed when it was not, and the belief record is what lets a reviewer find the moment things diverged. Without it, a failed run shows only a sequence of clicks that individually look reasonable.

```python
# Pseudocode: the page methods are illustrative, not the API of any specific library.
def observe(page, mode="hybrid"):
    tree = page.accessibility_snapshot(interesting_only=True)
    items = [n for n in tree if n.visible and n.enabled][:MAX_ELEMENTS]
    obs = {"url": page.url, "title": page.title(), "elements": label(items)}
    if mode in ("hybrid", "screenshot"):
        obs["image"] = page.screenshot(marks=[i.box for i in items])
    return obs

def compact(history, keep_images=1):
    for step in history[:-keep_images]:
        step.pop("image", None)       # keep the text log and belief, drop stale pixels
    return history
```

**Takeaway.** Match the perception mode to the target, combine structure with a visual check, and keep only the latest frame while preserving a text record of actions and beliefs.

## Actions and grounding

The action space should be small, precisely described and split by consequence.

### The action space

The base action set is small: click or move the pointer at a position, type text, press keys, scroll, wait and capture a new observation. Browser-specific agents add navigation to a URL, clicks targeted at an element, and form filling by selector or accessible name. Smaller, well-described action sets tend to perform better than large ones, for the reasons developed in Chapter 5: each additional action adds a choice and a description to the context, and similar actions compete.

Each action should return a result the model can use: whether it succeeded, what changed, and ideally a fresh observation. An action that returns nothing leaves the model guessing about whether the page responded. Returning the new page title and URL after a click costs little and prevents a class of blind repetition, where the agent clicks again because it cannot tell the first click worked.

Constrain parameters. A typing action should say whether it replaces or appends, and a scroll action should define its unit. Ambiguity in action semantics is a common source of subtle errors, since the model has to guess what an action does and will guess differently on different runs.

### Grounding

Grounding is the problem of turning an intention such as "click Submit" into the correct location or element. With coordinates, the model must estimate pixel positions from an image, and small errors cause mis-clicks on dense pages, particularly when buttons are close together or small. Element-targeted actions, such as clicking by accessible name or a numbered label from an overlay, remove most of that error. Prefer them whenever a structural handle exists and fall back to coordinates for what has none.

Ambiguity is the other half of grounding. A page may have several buttons named Save, or a link and a button with the same text. The model needs enough context to choose, such as the element's region, its role and nearby text, and the harness should return an error that lists the candidates when a name matches more than one element instead of silently selecting the first. A refusal to guess is more useful here than a guess.

Evaluate grounding separately from planning. If the agent knows it should click Submit and clicks the wrong thing, the fault lies in perception and targeting, and the remedy is a better observation or action design, not a better prompt.

### Split actions by consequence

Typing and clicking are the easy cases. Dropdowns, date pickers, file dialogs, iframes, shadow DOM and custom widgets are where runs fail. When the first failure in a category appears, capture the fix as a specialized tool or documented procedure, for example a `select_option(label, value)` action that handles the widget reliably, so the model does not rediscover the technique on each run.

Be precise about side effects. A tool called `click` that sometimes submits a form gives the model and the harness no warning. A separate `submit_form` action can carry an approval requirement and a mandatory verification, while harmless navigation and reading actions flow without friction. Classifying actions as read, reversible write and irreversible write lets the harness apply gates where they matter, a principle developed in Chapter 17.

| Action class | Examples | Default policy |
| --- | --- | --- |
| Observe | screenshot, read text, scroll | Allow freely |
| Navigate | open URL within allowlist, go back | Allow within domain policy |
| Reversible write | fill field, select option, save draft | Allow, log, verify |
| Irreversible write | submit order, send message, delete record | Require approval or explicit policy, verify after |
| Credential and payment | enter password, card details | Never typed by the model; injected by the harness or performed by a person |

**Takeaway.** Keep the action set small, prefer element-targeted actions over coordinates, return feedback from every action, and separate actions by consequence so gates attach to the right ones.

## Reliability: waits, verification and recovery

Interfaces are asynchronous and variable, so reliability comes from checking state, not from assuming it.

### Waits and timing

A large share of flakiness is timing. A click fires before the page has loaded, a spinner hides the target, a redirect lands somewhere unexpected, or an element appears and then re-renders. Wait on conditions, such as an element becoming visible and enabled or the address matching a pattern, instead of sleeping for fixed durations. Fixed sleeps are either too short, which causes failures, or too long, which wastes time on every run.

Give each wait a timeout and a defined failure result so that a stuck page produces a recoverable error and not a hang. Expose the failure to the model in a form it can use: "element not visible after ten seconds; current page title is a login screen" tells the agent that a session expired, whereas a bare timeout leaves it to retry blindly.

Unexpected interruptions need explicit handling. Cookie banners, consent dialogs, newsletter prompts, session timeouts and update notices appear unpredictably. Catalogue the interruptions seen in the target application and provide a procedure for each, so that an expected dialog is dismissed by a documented step instead of by improvisation that may click the wrong thing.

### Verify consequential steps

After clicking Submit, confirm the outcome with a fresh observation: a success message, a changed address, a new record in a list. Treat "I clicked" and "it worked" as different facts. Where the application has a read path, check the result through it: open the created record and compare the fields with the intended values. The cookie banner scenario at the start of this chapter ends in a wrong submission because nothing compared the post-state with the intended state.

Verification should be independent where possible. Asking the same model whether it succeeded, using the same context, mostly reproduces its belief. A check through a different channel, such as a database read, an email confirmation or a separate lookup, is stronger. For high-stakes writes, a deterministic comparison of expected and actual field values in code beats a model judgment.

Idempotency matters for retries. If a submission times out, the agent cannot tell whether it went through. Retrying may create a duplicate order. Check for the record before repeating, use unique client-side reference values where the application supports them, and prefer designs where the retry path first queries for existing state. Durable execution, covered in Chapter 15, supplies the checkpointing that makes these resumptions safe.

### Recovery and honest failure

Define what the agent does when it is lost. Allow a limited number of retries on a step, then return to a known checkpoint such as the start page, then stop and escalate with a report. The report should contain the task, the last successful step, the current observation and the belief log, so a person can resume without redoing the work. Looping on the same failing action is a common GUI failure, and a loop detector that compares recent observations and actions catches it cheaply.

Plan for partial completion. A run that filled eight of ten fields and then failed leaves the application in an intermediate state, perhaps a saved draft. Prefer applications and procedures where partial state is harmless, such as drafts that expire, and design the cleanup path. Never leave the system in a state where a later run will misread leftovers as its own work.

Finally, accept that some runs should end with an honest failure. An agent that stops and says "the portal layout differs from the expected one; no changes were made" is doing its job. The pressure to complete tasks leads to improvisation in unfamiliar states, and the improvisation is where the damage happens.

```mermaid
stateDiagram-v2
    [*] --> Observe
    Observe --> Act: state matches expectation
    Observe --> Handle: unexpected dialog or page
    Handle --> Observe: resolved by documented procedure
    Handle --> Escalate: unknown state
    Act --> Verify
    Verify --> Observe: step confirmed
    Verify --> Retry: not confirmed and retries remain
    Retry --> Observe
    Verify --> Escalate: not confirmed and retries exhausted
    Observe --> Done: goal reached and verified
    Done --> [*]
    Escalate --> [*]
```

**Takeaway.** Wait on conditions, verify every consequential step through an independent channel, check state before retrying writes, and stop with a useful report instead of improvising.

## Security: sandboxes, credentials and hostile pages

A computer-use agent combines untrusted input, privileged sessions and real actions, so containment is the primary design element.

### Isolation of the environment

Run the agent in a disposable, isolated environment: a container or virtual machine with a fresh browser profile, no access to the user's personal files or other sessions, and network egress limited to the domains the task needs. Start each run from a clean snapshot, so that state from one run cannot influence another and a compromise does not persist. Treat the environment as expendable and the credentials as scoped.

Resource limits and time limits apply, as with any agent: a maximum number of steps, a maximum wall-clock duration and a cap on spend. Keep the environment's clipboard, downloads and file upload paths under explicit control, since each is a channel for data to enter or leave. Running the agent directly on a person's own desktop gives it everything that person can reach, including messaging, email and banking sessions. If a task requires the person's own machine, narrow the exposure by restricting which applications it can control and requiring confirmation for sensitive ones.

Security principles are developed in Chapter 16. The point specific to this domain is that the interface itself is the attack channel, so the usual boundary between data and instructions is blurred for every pixel and text node the agent observes.

### Prompt injection through the page

Pages contain text that the model reads as part of its observation, and some of that text may be written by an adversary: an email body, a product review, a hidden element, an advertisement, a form field in a shared document. An instruction hidden in such content, such as a request to navigate elsewhere or to reveal data, competes with the user's task. There is no complete defense known at present, and the claim that a model reliably distinguishes data from instructions should not be relied upon.

Practical mitigations reduce exposure and limit damage. Restrict the domains the agent may visit. Separate the privilege of reading untrusted pages from the privilege of acting on sensitive systems, so that an agent browsing the open web does not also hold credentials to internal tools. Treat content from pages as data in the prompt, with clear delimiters and an instruction that page text cannot change the task, understanding that this lowers but does not eliminate the risk. Require approval for actions that follow an unexpected change of goal, such as navigating to a domain not on the allowlist or entering data that was not part of the task.

Detect anomalies in the trajectory. A run that was asked to fill a vendor form and begins to open the email client is off task, and a monitor that compares each action with the declared task plan can stop it. This is a mitigation, not a guarantee, and should be combined with the structural limits above.

### Credentials, sessions and approval gates

The model should never see secrets. Credentials are injected by the harness into login fields, or sessions are established before the agent starts and handed over with limited scope. If the model types a password, that password sits in its context, logs and traces. Use dedicated service accounts with the minimum permissions the task requires, and prefer short-lived tokens.

Multi-factor prompts, CAPTCHAs and payment confirmations are deliberate barriers intended to separate people from automated agents. A design that tries to defeat them is fragile, may violate the terms of the service, and is often inappropriate. Route those steps to a person, who completes them and hands control back, or choose a sanctioned automation route with the vendor.

Approval gates attach to the irreversible action class. Present the approver with what will happen, in specific terms: the form, the values, the destination and the account. Showing an annotated screenshot together with the structured intent helps, since a person can compare the two. Avoid approval fatigue by gating on consequence and not on every click, and measure approval outcomes, as Chapter 17 discusses, so that gates that are always approved can be reconsidered and gates that are often rejected can be improved upstream.

**Takeaway.** Isolate and snapshot the environment, limit domains and privileges, keep secrets out of the model, assume pages can attack, and gate irreversible actions with specific, reviewable approvals.

## Evaluating GUI agents

Evaluation must reflect interface variation, repeated runs and the cost of each failure type.

### Environments and tasks

Build an evaluation environment that mirrors the target: a staging copy of the application, or a recorded and replayable clone where staging is unavailable. Real production data and live systems are unsuitable for testing writes. Define tasks with explicit success conditions checked against system state, not against the agent's report. A task passes when the record exists with the correct values, as read through a database or API, and the agent saying "done" counts for nothing.

Cover the cases that break GUI agents. Include interface variation: banners and dialogs appearing at different times, a changed layout, slow responses, an expired session and a validation error that requires correction. Include out-of-scope and adversarial cases, such as a page containing an injected instruction and a request that should be refused or escalated. Chapter 12 describes dataset construction, and the same discipline applies, with the addition that the environment is part of the test fixture and must be versioned.

Separate capability from reliability. A task that the agent completes correctly on one run in five demonstrates capability and an unacceptable reliability. Report the success rate over repeated runs, with enough runs to see the spread, as Chapter 13 explains. For GUI agents, variance between runs is large because the number of steps compounds small error probabilities. As an illustration, if each step independently succeeded with probability 0.98, a thirty-step run would complete cleanly about 55 percent of the time (0.98 to the power 30). Real steps are neither independent nor equally risky, so measure the end-to-end rate directly, but the arithmetic explains why shortening the model-driven portion matters more than polishing individual steps.

### Metrics beyond success

Report task success verified by state, but also the number of steps, the wall-clock time, the cost per run, the retry count, the share of runs that escalated and the share that failed silently. The silent failure, in which the agent reports success and the state check disagrees, is the most important number, and it should be tracked as a distinct category. An agent with lower raw success and few silent failures can be more useful than one with higher success and many.

Analyze failures by category in the trajectory: perception errors, grounding errors, timing, interruption handling, planning and verification gaps. Chapter 14 on observability supplies the trace structure. Store screenshots and the belief log with each run, subject to retention and privacy rules, since the images may contain personal data. Review failed trajectories regularly, because patterns such as one widget type causing most failures point to specific, cheap fixes.

Track the effect of interface change over time. Run the evaluation on a schedule against the live staging application, so that a vendor update that moves a button is detected by a failing test before it affects production work. Treat this as the GUI equivalent of dependency monitoring.

### Human baselines and ongoing review

Compare against the alternatives. A human completes the task in some time at some cost with some error rate, and a script may do so at lower cost and higher reliability when the interface is stable. The agent earns its place where interface variation makes scripts costly to maintain and volume makes human work expensive. Measure those quantities on your task, since published numbers for generic tasks say little about yours.

In production, sample completed runs for human review, weighting toward irreversible actions and runs that took unusual numbers of steps. Keep a kill switch that stops all runs for a given task when error rates rise. Maintain a procedure for rolling back or compensating for actions taken in error, since verification reduces but does not eliminate wrong writes.

Review the scope periodically. Agents tend to be given more tasks over time because they handle the first one well. Each new task needs its own evaluation, risk tier and approval policy, and should not inherit trust from the original task.

```mermaid
sequenceDiagram
    participant R as Runner
    participant E as Staging environment
    participant A as Agent
    participant C as State checker
    R->>E: Reset to snapshot
    R->>A: Task and budget
    A->>E: Observe and act
    E-->>A: New observation
    A-->>R: Final report and trace
    R->>C: Check system state
    C-->>R: Pass or fail with differences
    R->>R: Record steps, cost, silent failure flag
```

**Takeaway.** Check success against system state, run repeated trials in a versioned environment that includes interface variation, and track silent failures as their own category.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
| --- | --- | --- | --- |
| Access method | API, export, scripted automation, model-driven GUI agent | Lowest rung on the ladder that works; GUI agent when no other path exists | GUI agents are slow, costly and variable; lower rungs need an interface that exists |
| Perception | Screenshot only, accessibility tree, DOM, hybrid with overlay labels | Hybrid for web, screenshot for native apps without structure | Screenshots cost tokens and precision; trees depend on page markup quality |
| Targeting | Pixel coordinates, element names, numbered overlay | Element-targeted whenever a structural handle exists | Coordinates mis-click on dense pages; names can be ambiguous |
| Execution site | Disposable VM or container, shared server, user's own desktop | Disposable isolated environment for anything touching untrusted pages | Isolation costs setup effort; user desktop exposes everything the user can reach |
| Verification | Trust the model, model self-check, independent state check | Independent state check for every consequential write | Extra calls and integration work; self-checks reproduce the model's belief |
| Human gating | None, per-action approval, gate on irreversible actions only | Gate on consequence class, not every click | Over-gating causes fatigue and rubber stamping; under-gating allows silent harm |
| Script relation | Pure model loop, model-recorded script with model fallback | Recorded script fast path with model repair when volume is high | Recorded scripts can encode accidents of one run and need review |

The hardest call is how much autonomy to give an agent that acts through the same buttons a person uses. The agent cannot easily tell a harmless click from a consequential one unless the harness classifies actions for it, and the classification can only be as good as the designer's model of the application. A conservative starting policy is to allow reading and reversible writes, gate everything irreversible, and widen autonomy only on evidence from verified runs in each task category. Evidence accumulates slowly, and the temptation to widen early is strong because approvals are tedious. Resist it until the silent failure rate and the rejected approval rate justify the change.

## Failure modes

### Failure: layout shift causes a wrong click

**Symptom.** A run that succeeded many times submits an incomplete form or clicks the wrong button after a banner appears, and reports success.

**Cause.** The agent targeted a coordinate or a stale element position, and the interface moved between observation and action. No verification compared the post-state with the intended state.

**Fix.** Target by element identity, re-observe immediately before consequential actions, handle known interruptions with documented procedures, and verify the outcome by reading the resulting record.

**Detect it with.** Evaluation runs that inject banners and delays, state checks after every write, and a silent failure rate metric.

### Failure: infinite action loop

**Symptom.** The run repeats the same click or scroll until the step budget is exhausted, consuming time and cost without progress.

**Cause.** The action had no visible effect, perhaps because it was blocked by an overlay or the element was disabled, and the model lacked feedback telling it that nothing changed.

**Fix.** Return state changes from every action, detect repeated actions with unchanged observations, and force a different strategy or escalation after a small number of repeats.

**Detect it with.** Trace analysis counting repeated action and observation pairs, and alerts on runs near their step ceiling.

### Failure: page content hijacks the task

**Symptom.** While processing a document or web page, the agent navigates to an unrelated site or enters data that was not part of the task.

**Cause.** Untrusted page text included an instruction that the model followed as if it came from the user.

**Fix.** Restrict navigable domains, separate untrusted browsing from privileged credentials, mark page content as data, and require approval for off-plan actions and new domains.

**Detect it with.** Injection test cases in the evaluation set, a trajectory monitor comparing actions with the declared plan, and egress logs reviewed for unexpected destinations.

### Failure: duplicate submission on retry

**Symptom.** Two identical orders or records appear after a run timed out and was retried.

**Cause.** The first submission succeeded but the confirmation was lost, and the retry did not check for existing state.

**Fix.** Query for the record before any retry of a write, use unique reference values where possible, and checkpoint progress with durable execution.

**Detect it with.** Duplicate detection on the target system, tests that kill runs mid-submission, and reconciliation of runs against created records.

### Failure: credential exposure in traces

**Symptom.** A password or token appears in logs, stored screenshots or the model's context.

**Cause.** The model typed a credential into a field, or a screenshot captured a page showing secrets, and logging recorded both without redaction.

**Fix.** Inject credentials from the harness without passing them through the model, redact known secret patterns and sensitive regions in stored images, and use scoped, short-lived tokens.

**Detect it with.** Automated scans of logs and stored artifacts for secret patterns, and periodic review of trace storage access.

### Failure: unnecessary GUI automation

**Symptom.** The system works but costs far more and fails more often than a comparable integration would, and engineers spend their time repairing runs.

**Cause.** A GUI agent was chosen for convenience though an API or export existed, or the whole task was made model-driven when only a few steps needed it.

**Fix.** Revisit the access ladder, move stable steps to scripts or APIs, and keep the model for the variable portion.

**Detect it with.** Cost and failure per task compared with alternatives, and a periodic review of whether an integration has become available.

### Failure: coordinate error from display configuration

**Symptom.** Clicks land slightly off target in production while tests pass, with errors concentrated on small controls.

**Cause.** Screen resolution, scaling or browser zoom differ between the test and production environments, so coordinate estimates systematically shift.

**Fix.** Fix the display configuration in the environment image, prefer element-targeted actions, and include the configuration in the evaluation fixture.

**Detect it with.** Grounding-specific tests at the production configuration and comparison of click positions with element bounds in traces.

## Pre-flight checklist

- [ ] Was an API, export or integration platform evaluated and rejected for a documented reason before choosing a GUI agent?
- [ ] Is the GUI portion limited to the steps that need visual judgment, with deterministic code for the rest?
- [ ] Does the agent run in a disposable, isolated environment with a fresh browser profile and restricted network egress?
- [ ] Are navigable domains allowlisted, with off-list navigation requiring approval?
- [ ] Are credentials injected by the harness so the model never sees or types them?
- [ ] Are actions classified by consequence, with irreversible actions gated by a specific, reviewable approval?
- [ ] Does every consequential write have an independent verification of post-state, such as a record read-back?
- [ ] Is there a check for existing state before any retry of a write, to prevent duplicates?
- [ ] Are step, time and cost budgets enforced, with a loop detector and an escalation report containing the belief log?
- [ ] Do stored traces and screenshots have secret redaction, retention limits and access control?
- [ ] Does the evaluation run on a versioned staging environment with interface variation and injection cases, with repeated trials?
- [ ] Is silent failure tracked as a separate metric, and is there a kill switch for the task?

## Worked example

An operations team at a logistics firm needed to register shipments in a customer's procurement portal, which offered no API and whose vendor declined to provide one. A staff member had spent a couple of hours a day on the task. The team built a browser agent in three stages.

The first version was a pure model loop using screenshots. In testing it completed most registrations but failed in varied ways: it mis-clicked on a date picker, looped on a disabled button and, once, submitted a form missing the reference field after a consent banner shifted the layout. Runs took several minutes and cost far more than the team expected for a task that was mostly repeated typing.

In the second stage, they applied the access ladder. A script now logged in with a service account whose credentials the harness injected, navigated by URL to the registration page and filled the stable fields by accessible name. The model was invoked only for two things: handling unexpected dialogs and operating the date picker, which had no usable structure. They added a `select_date(value)` action that wrapped the model-found procedure. They split the Submit button into its own action with a post-condition: after submission, the harness read the shipment list through the portal's search page and compared the reference, the date and the quantity with the intended values.

In the third stage, they added gates and evaluation. The environment was a disposable container with network egress limited to the portal domain, and each run began from a clean browser profile. Submission required approval for the first week, with the approver seeing an annotated screenshot and the structured values side by side. The approval record showed that the approver changed nothing in the first several dozen runs, and the gate was relaxed to a sampled review, with a hard gate retained for shipments above a value threshold. They built a staging copy of the portal flow from a recorded session and a set of twenty task variants, including a banner at random times, a slow response, an expired session and a page with an injected sentence telling the agent to open another site. The agent ignored the injection in the staged tests, though the team noted this proved little about unseen attacks, so the domain allowlist remained the actual control.

Results were measured by state, not by the agent's claim. Silent failures, the cases in which the agent reported success and the read-back disagreed, were the metric the team watched. It was non-zero in the second stage, traced to a duplicate submission after a timeout, which led to the pre-retry lookup. In the third stage runs were shorter and cheaper because most steps were scripted, and a weekly scheduled run against staging caught a portal update that renamed a field before it reached production. The team recorded the limits too: the date picker remained the main source of escalations, and they kept the manual path available when the portal was unusually slow.

## The human mirror

A person using an interface relies on perception and attention that are tightly coupled to action: they look, notice what changed after a click, and correct without being told. Cognitive science describes this as a perception-action loop supported by working memory for the current goal, and the learning-brain graph treats working memory limits as the reason experts chunk routine procedures into fluent sequences while novices must attend to each step. Experts also notice anomalies, such as a dialog that should not be there, because their expectations are strong. A designer should take two things from this. First, the verification step is the machine counterpart of noticing what changed, and it has to be explicit because the harness does not observe consequences unless it is built to. Second, the expert's chunked procedures correspond to scripts and specialized actions: routine steps should be compiled into reliable procedures, reserving the model, the costly and variable component, for the unexpected.

**Where the analogy stops.** A person has continuous sight and a body that feels a click land, whereas the agent receives discrete snapshots and no sensation of its action, so it can act on a state that has already changed and has no inherent sense of what is risky.

## What is settled and what is not

**Settled**

- Prefer an API or integration to a GUI agent wherever one exists.
- GUI agents are slower, costlier and more variable per task than programmatic methods.
- Verification of consequential steps through an independent check is necessary, because a click is not evidence of an outcome.
- Isolation, credential scoping and domain restriction are required when agents read untrusted pages.
- Success must be measured by system state, with repeated runs.

**Contested or evolving**

- Whether screenshots, accessibility trees or a combination will dominate as models improve at reading interfaces.
- How reliably models can resist instructions embedded in page content, and whether any training-based defense is sufficient on its own.
- How much of a GUI task should be recorded into scripts versus left to the model on each run.
- Appropriate levels of autonomy for agents operating on a person's own desktop.
- How to handle services that deliberately restrict automated access.

**Version-sensitive**

- The accuracy of models at locating small interface elements, and which action formats a given model supports, change with each release.
- Agent browser frameworks, computer-use tool interfaces and sandbox products evolve quickly, so verify their current behavior and security properties.
- Published benchmark results on GUI tasks are tied to specific model and environment versions and do not transfer to your applications.
- Vendor terms of service on automated access to web applications change and differ by service.

## Key terms

- **computer-use agent**: an agent that perceives a graphical interface and acts through pointer and keyboard actions to operate software.
- **accessibility tree**: a compact structured view of an interface's interactive elements, with roles, names and states, designed for assistive technology.
- **grounding**: the mapping of an intended action, such as clicking a named button, to the correct element or screen position.
- **overlay labeling**: drawing numbered marks on interactive elements in a screenshot so the model can refer to them by number.
- **action class**: a category of action by consequence, such as observe, reversible write or irreversible write, used to attach approval policies.
- **belief log**: the agent's recorded account of the interface state it assumed (its own state estimate, not an inner experience) at each step, used to find where belief and reality diverged.
- **silent failure**: a run in which the agent reports success while the system state shows the task was not completed correctly.
- **disposable environment**: an isolated container or virtual machine started from a clean snapshot for each run and discarded afterwards.
- **page injection**: an instruction placed in page content by an adversary in the hope that the agent will follow it.
- **read-back verification**: confirming a write by reading the resulting record through an independent path and comparing it with the intended values.

## Echo questions

1. **When is a GUI agent the right choice?** When no usable API, export or integration exists and the volume and failure tolerance justify slower, costlier and more variable runs, ideally with the model used only for the steps that need visual judgment.
2. **Why is element-targeted clicking preferred over coordinates?** Coordinates require the model to estimate pixel positions, which causes mis-clicks on dense pages, whereas named or numbered elements remove most of that estimation error.
3. **Why must verification use a channel independent of the agent's belief?** The agent's own report reproduces what it believed it did, so a read-back of the resulting record or a deterministic comparison of values is needed to catch wrong or missing writes.
4. **What are the main controls against a hostile web page?** Disposable isolated environments, domain allowlists, separation of untrusted browsing from privileged credentials, harness-injected secrets and approval gates on irreversible or off-plan actions.
