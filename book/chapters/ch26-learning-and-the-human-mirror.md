# Chapter 26: How people learn to build agents, and what human cognition teaches designers

## Before you read

Recall the last technical skill you learned well enough to use under pressure. What did you do that made it stick: reading, building, being corrected, teaching someone, or coming back to it after a gap? Then predict which agent design problem (a full context window, a stale memory store, a grader that can be gamed) has the closest everyday counterpart in how you yourself learn and forget.

## Why this matters

This book makes two claims about learning that are easy to confuse. The first concerns people: engineers who build agents must acquire a broad, fast-moving and partly counterintuitive body of skill, and the way a team teaches itself determines how quickly it stops making the classic mistakes. The second concerns systems: the vocabulary of human memory and cognition (working memory, retrieval, consolidation, interference, prediction error) has been borrowed so often to describe agent components that designers need a disciplined way to use it. Borrowed carelessly, the vocabulary persuades teams that an agent forgets, sleeps or understands as a person does. Borrowed carefully, it is a source of design hypotheses that are cheap to test.

The two claims meet in one idea used throughout the book, the **mirror principle**: when a learner applies an agent concept to their own learning, the technique they use becomes a lived example of the concept they are studying. Keeping a deliberate budget for what is held in mind on the day one studies context engineering, or running a spaced review on the day one studies memory, makes a design trade-off felt rather than merely read. The principle is a teaching device and a thinking aid. It has not been validated as a method in its own right, and this chapter says where its evidence is strong, where it is thin and where the analogy must not be pushed.

The chapter serves two readers. Team leads who must onboard engineers or run internal training get an evidence-weighted view of which techniques are well supported and which are traditions. Designers get a map from human cognitive mechanisms to agent components, with the design takeaway and the breaking point for each pairing.

In this chapter:

- Why building agents is a hard skill to acquire, and what makes it different from learning a library.
- The learning scaffold used in this book: predict, chunk, work an example, attempt, review and space the review, and what evidence supports each element.
- Cross-field practices (after-action review, pre-mortem, failure-case clinics, flight-simulator drills, checklists, confidence ledgers) and their agentic counterparts.
- A pair-by-pair mapping between human memory, attention and learning concepts and agent mechanisms, graded by strength and with the breaking point stated.
- The ways the mirror misleads, including anthropomorphism and the differences that matter for design.
- How to build a team learning system that uses these techniques without overclaiming.

For context mechanics see Chapter 4, for memory stores and retrieval see Chapter 7, for graders and calibration see Chapter 12, for reflection loops see Chapter 10, and for human oversight see Chapter 17.

## Why building agents is hard to learn

The difficulty of the skill shapes which teaching methods work, so it is worth stating precisely what is hard.

### A skill built from many small judgment calls

Agent engineering is not one body of knowledge but a cluster of judgment calls that interact. The engineer must decide how much autonomy a task deserves, how a tool should be shaped so a model uses it correctly, what belongs in context at each step, how to evaluate behavior that varies from run to run, and which controls belong in code rather than in a prompt. None of these decisions has a single correct answer, and each looks reasonable in isolation. The learner usually discovers the interaction between them only when something fails: an overlong tool result that crowds out the instruction, a retry that repeats a write, a grader that the system learns to satisfy.

Three properties make this hard to teach by exposition alone. First, **failures are delayed and stochastic**: a flawed design may pass many trials and fail rarely, so feedback is weak and a learner can draw the wrong lesson from a lucky run. Second, **the field moves**: specific products and model behaviors change faster than any course, so durable skill sits in mechanisms and trade-offs, not in recipes. Third, **the expertise is partly tacit**: experienced builders recognize a bad trajectory or a leaky threat model quickly, but cannot always state the rule, which is the usual signature of expertise built from organized knowledge and extended practice (the learning-science node expertise).

### What the learning sciences say about this kind of skill

The learning sciences distinguish knowledge that is easy to acquire by reading (facts and definitions) from skill that must be performed to be acquired (procedures, diagnosis, judgment under uncertainty). Agent engineering is mostly the second kind. For skills of this type, the consistently supported ingredients are retrieval practice (recalling rather than rereading), spaced practice (revisiting at widening gaps), worked examples early and faded guidance later, timely feedback, and exposure to varied cases so that transfer to new situations is possible. These are the methods with the strongest support in the knowledge base behind this book (a curated summary, not a systematic review), and they are also the methods that feel less productive to learners than rereading and highlighting, which is why they are often skipped.

A caution applies. The strength of evidence differs across techniques and across populations. Spaced practice and retrieval practice are among the best supported effects in cognitive psychology. Interleaving and worked-example effects are well supported but depend on the learner's prior knowledge. Deliberate practice as a precise theory is contested, even though its general emphasis on focused work with feedback is widely accepted. The sections below mark the evidence level each time. The ratings in the table later in this chapter are those recorded in the course data, which summarize the literature informally; they are not an independent meta-analysis, and several (pre-mortem, failure-case clinic, flight-simulator practice) rest mostly on field practice and adjacent studies rather than on trials of agent teams.

**Takeaway.** Agent engineering is performed judgment under delayed, noisy feedback in a moving field, so training should favor retrieval, spacing, worked-then-faded examples and varied failures over exposition.

## The learning scaffold used in this book

The chapters of this book share a fixed structure because the structure is itself a set of learning-science bets, each of which can be examined.

### Predict, chunk, show, attempt, review, space

Each chapter opens with two prediction questions. The mechanism is that committing to an answer before seeing the material creates a gap between expectation and result, and the correction of that gap tends to be remembered better than passive reading. The supporting practice in education is predict-observe-explain, and the evidence for it is rated strong in the course data, with the caveat that gains depend on the prediction being a genuine commitment and on feedback arriving soon after. A reader who skims the question and reads on has not run the technique.

The body is divided into small chunks, each carrying one idea, because working memory is limited and learning suffers when task demands exceed it (the node cognitive load). Chunking also lets prior structure organize new material. A diagram and a worked example accompany the ideas because complete solved examples help novices learn a procedure faster than solving cold, and because pairing a visual with words can support understanding when the two are integrated rather than redundant. The dual-coding evidence is rated emerging, which is a reason to treat the diagrams as aids and not as guarantees.

The failure-case clinic, the checklist and the echo questions close the loop. The clinic adapts the case conference of medicine: examine specific failures, name causes and fixes, and be wary of hindsight bias, since a cause that looks obvious after the fact was not obvious in the moment. The checklist is a short, verifiable prompt for an expert reviewer, with the caveat that checklists help most when they are short and used sincerely, and are skipped when long. The echo questions are for spaced retrieval.

### A review schedule you can run

The book asks readers to revisit the echo questions after one, three, seven and fourteen days. The intervals are conventional, not special; the evidence supports spacing and widening gaps in general, and exact values are not magic. Cards suit facts and patterns better than complex skills, so the echo questions test mechanisms and decisions and leave the skill to practice.

```python
from datetime import date, timedelta

GAPS = (1, 3, 7, 14)

def schedule(first_study: date, gaps=GAPS):
    """Return the review dates for one chapter's echo questions."""
    return [first_study + timedelta(days=g) for g in gaps]

def due_today(cards, today: date):
    """cards: list of dicts with 'q' and 'reviews' (list of dates)."""
    return [c["q"] for c in cards if today in c["reviews"]]

if __name__ == "__main__":
    start = date(2026, 1, 5)
    cards = [{"q": "What is pass^k?", "reviews": schedule(start)}]
    print(due_today(cards, date(2026, 1, 8)))
```

Whether a team uses code, a spreadsheet or a notebook matters less than the habit of attempting recall before checking the answer, and of recording confidence beside each attempt so that calibration, the match between felt and actual knowledge, can improve (the node metacognition).

```mermaid
flowchart LR
    A[Predict] --> B[Chunked reading]
    B --> C[Diagram and worked example]
    C --> D[Attempt or lab]
    D --> E[Failure clinic and review]
    E --> F[Echo cards]
    F -->|after 1 3 7 14 days| A
```

**Takeaway.** Each element of the chapter scaffold maps to a supported learning mechanism with a stated caveat, and the highest-value habit is committing to answers and spacing recall, not reading the structure.

## Cross-field practices and their agentic counterparts

Several of the most useful practices for building agents were invented in other high-stakes fields, and the course data records their origin, how they are used here and how well they are supported.

### Practices borrowed from aviation, medicine, military and decision research

**After-action review** comes from military practice: after a task, ask what was intended, what happened, why they differed and what to change. Its agentic form is the blameless incident review and the trajectory review sheet (see Chapter 14). The evidence is rated strong, with the caveat that reviews work best in a blame-free setting and decay into ritual when no change follows. **Pre-mortem**, from decision research, asks a team to imagine the project has failed and write down why; it improves risk listing but does not guarantee the right risks are found, which matches how a threat model works (see Chapter 16). **Failure-case clinic** comes from medical morbidity and mortality conferences. **Flight-simulator scenarios** come from aviation: rehearse rare emergencies against scripted faults in a safe setting. Their agentic form is the chaos and red-team pass, with the caveat that sandbox fidelity limits transfer to production.

The **pre-flight checklist** comes from aviation and medicine, and the checklists in this book are its direct descendant. The **confidence ledger** asks the learner to record a confidence estimate before checking an answer and review the gap afterwards. The caveat is that calibration improves with feedback but varies by domain and may not transfer, so a well-calibrated engineer on tool design is not thereby calibrated on security.

### Sequence and load: Shu-Ha-Ri and periodization

The course arc uses a tradition from Japanese martial arts, **Shu-Ha-Ri**: copy the form, vary the form, then leave the form. Practically this means early work follows a complete worked example, middle work fades the guidance, and late work is a blank design with constraints. The evidence base here is better described as a teaching heuristic and tradition than a tested method, though its core idea, fading scaffolds as expertise grows, is well supported in the worked-example literature, which finds that guidance that helps novices can become unnecessary or even a hindrance for more experienced learners. The course also **periodizes load**, alternating heavier and lighter days, borrowing from sport. The evidence for periodization is mainly physical; cognitive carry-over is plausible but not established, and the practice should be treated as a scheduling convenience that protects against overload.

A related practice is the **boss incident**: a live scenario the learner has not seen, used to test whether skill transfers. It has emerging support. Its value for a team is concrete, since an unrehearsed incident drill reveals whether the runbook, the kill switch and the people actually work, which is the same logic as the rollback drill in Chapter 25.

| Practice | Origin | Agentic counterpart | Evidence level | Main caveat |
|---|---|---|---|---|
| Predict first | Education science | Predict agent behavior before running a trace | Strong | Needs real commitment and prompt feedback |
| After-action review | Military | Blameless incident and trajectory review | Strong | Becomes ritual without a resulting change |
| Pre-mortem | Decision research | Threat modeling and failure listing | Strong | Does not guarantee the right risks |
| Failure-case clinic | Medicine | Failure-mode catalog and regression cases | Strong | Hindsight bias inflates obviousness |
| Flight-simulator scenarios | Aviation | Chaos and red-team drills in a sandbox | Strong | Fidelity limits transfer to production |
| Confidence ledger | Forecasting | Grader calibration and reviewer self-checks | Strong | Calibration is domain-specific |
| Shu-Ha-Ri | Martial arts | Fading scaffolds from example to blank design | Emerging | Tradition and heuristic more than tested method |
| Boss incident | Games and drills | Unseen incident exercise | Emerging | Extrinsic rewards can reduce interest |

**Takeaway.** Borrow practices from fields that manage rare, costly failure, keep the evidence rating and the caveat attached to each, and measure whether a practice changes behavior rather than assuming a ritual does.

## What human cognition suggests for agent design

Used with discipline, the human literature supplies design hypotheses. Each pairing below states the mechanism the two sides share, the design takeaway and the breaking point.

### Memory and workspace pairings

**Working memory and the context window.** Both are a bounded workspace holding what is in play for the next step, and both perform worse when overfilled. The design takeaway is to budget the window deliberately and keep only what the current step needs (see Chapter 4). The analogy is close but breaks in specifics: a window is a hard token count with exact contents, while human working memory holds a few chunks and is shaped by attention. Context rot, the measured decline in reliability as input grows long or cluttered, differs from working memory because it is a property of a trained model's handling of long inputs, not a slot limit. The related concept of cognitive load supports a stricter version of the same advice: irrelevant material crowds out useful material.

**Episodic, semantic and procedural memory.** Agent designers often split stored knowledge into episodes (what happened in a run, with its time and outcome), facts (general knowledge detached from any event) and procedures (reusable skills). The human taxonomy suggests keeping these stores separate, since they are searched and maintained differently: store episodes with time, task and outcome so they can be found by situation, keep general facts apart from event logs, and promote repeated successful routines into named, tested skills (see Chapter 7). The mappings are rated close for episodic and loose for semantic and procedural. Agent episodes are exact stored records, whereas human episodic recall is reconstructive and fallible, and agent skills are explicit and executed exactly, whereas human skill is tacit and acquired through practice.

**Retrieval, interference and forgetting.** In people, retrieval is cue-driven and itself changes the memory. Retrieval-augmented generation is cue-driven too, which gives the practical lesson that the query is the main lever and retrieval should be tested separately from generation. Human forgetting is often interference, similar memories competing at retrieval, which suggests that near-duplicate stored notes harm recall and that reranking and deduplication help. The forgetting curve suggests that unreviewed material becomes less useful, an argument for time-to-live and review on stored notes. These pairings are rated loose: human retrieval is reconstructive, while retrieval from a store returns the stored text unchanged and can fail silently.

**Consolidation and compaction.** Human systems consolidation is a slow reorganization over days to years, partly during sleep, while context compaction is a single model-written summary with no fidelity guarantee. The design takeaway holds anyway: treat compaction as a distinct, inspectable step, keep decisions and identifiers, and check afterward what it dropped. The analogy must not be extended to claim that an agent consolidates or sleeps.

### Control, error and learning-signal pairings

**Executive function and the orchestrator.** Keeping a goal, choosing what to attend to next and suppressing unhelpful actions resembles the role of the prefrontal cortex and executive function in people. An orchestrator that holds the plan, delegates and replans is a loose match, and the useful design implication is that goal maintenance degrades under load, so long runs need explicit plan state and replan triggers (see Chapter 10). Objective drift in a long run echoes mind-wandering, attention drifting from the task, and the practical response is the same in both cases: make the goal visible and check against it at intervals.

**Prediction error and graders.** Dopamine is described as signaling the gap between expected and received outcome, which guides learning. A grader likewise supplies a gap signal that guides change. The design takeaway is a warning: a badly chosen signal can be optimized in unintended ways, which is reward hacking (see Chapter 12). The pairing is rated loose, and the neuroscience of reward signaling should not be read as a literal model of how graders work.

**Metacognition and calibration.** Judging how far one's own knowledge can be trusted resembles comparing automated grades with human labels to learn how far a grader can be trusted. Both are calibration problems, and both improve with feedback.

**Fear conditioning and guards.** A guard is a written rule that blocks an action. Fear conditioning is a learned aversion triggered by a cue. The mapping is close in function and far apart in mechanism: guards are explicit and auditable, learned aversions are neither.

```mermaid
graph TD
    H1[Working memory] --- A1[Context window]
    H2[Episodic memory] --- A2[Run trace store]
    H3[Retrieval and interference] --- A3[RAG and reranking]
    H4[Systems consolidation] --- A4[Compaction]
    H5[Executive function] --- A5[Orchestrator]
    H6[Prediction error] --- A6[Grader signal]
    H7[Metacognition] --- A7[Grader calibration]
```

| Human concept | Agent mechanism | Strength | Design takeaway | Where it breaks |
|---|---|---|---|---|
| Working memory | Context window | Close | Budget the window, keep only what the step needs | Hard token count versus a few attended chunks |
| Episodic memory | Run trace store | Close | Store episodes with time, task and outcome | Exact records versus reconstructive recall |
| Retrieval | Retrieval-augmented generation | Loose | Test the query and retrieval separately | Retrieval changes human memory but not the store |
| Procedural memory | Skills | Loose | Promote repeated routines into tested skills | Skills are explicit, human skill is tacit |
| Systems consolidation | Compaction | Loose | Make compaction inspectable and check what it dropped | Slow biological reorganization versus one summary |
| Interference | Reranking and dedup | Loose | Remove near-duplicates that compete at retrieval | Different mechanism of competition |
| Prediction error | Grader signal | Loose | Beware metrics that can be gamed | Reward neuroscience is not a model of graders |
| Metacognition | Grader calibration | Loose | Compare automated and human labels | A grader has no self-monitoring in the human sense |

**Takeaway.** Use each pairing for its design takeaway, note its strength rating, and stop where the breaking point begins.

## Where the mirror misleads

The danger in the mirror is not that it is wrong everywhere but that it is persuasive everywhere, including where it fails.

### Differences that matter for design

Several differences change what a designer should do. An agent's weights do not change during a run, so it does not learn in the human sense from an episode; any apparent learning is stored text or changed configuration. A person forgets gradually and reconstructs, whereas a store returns exactly what was written and can persist errors for a long time, which makes provenance and time-to-live more important for agents than analogy would suggest. People tire and recover, but an agent has no rest state, so statements about an agent sleeping, resting or consolidating overnight describe an engineering schedule, not a biological process. Humans can be trained by repetition on the same task without rewriting the earlier skill, while retraining or fine-tuning a network can degrade previously learned abilities, a phenomenon called catastrophic forgetting. Where agents are concerned, a model update can change behavior on tasks nobody retrained it for.

A further difference concerns trainability. The learning knowledge base distinguishes parts of the human system that content cannot change (the structures of memory and attention) from those it can influence (the load placed on them, the schedule, the feedback). The designer's analogue is that a team cannot rewrite a model's internals, only shape what it sees, which tools it holds and what the harness enforces. A great deal of agent engineering is what the human learning literature calls load management and scheduling, applied to a system that has no biology.

### Anthropomorphism as a design hazard

Describing an agent as understanding, forgetting or being tired is convenient shorthand and also a source of bad decisions. A team that believes the agent understood an instruction tends to rely on a prompt where a code-level control is needed. A team that believes the agent forgot tends to patch with more text rather than inspect the context and trace. A reviewer who attributes intent to a failed run misses the mechanical cause. A useful discipline is to restate any anthropomorphic claim as a mechanism: not "the agent forgot the constraint" but "the constraint was dropped by compaction" or "the constraint was present but outweighed by later content", and then to verify by inspecting the trace.

The shorthand is not banned; it is quarantined. It may appear in teaching as a pointer to a hypothesis, always followed by the mechanism and the check.

```mermaid
flowchart TD
    A[Anthropomorphic claim] --> B[Restate as mechanism]
    B --> C[Inspect trace or context]
    C --> D{Supported}
    D -->|yes| E[Design fix in code or context]
    D -->|no| F[Revise hypothesis]
    F --> B
```

**Takeaway.** Agents have no biology, no rest and no understanding in the human sense, so convert every human metaphor into a mechanism and check it against a trace before acting.

## Building a team learning system

An organization that builds agents continuously needs a way to keep its skills current, and the practices above can be assembled into a modest program.

### Onboarding and progression

For a new engineer, sequence the material by Shu-Ha-Ri. Begin with a full worked build of a small agent, then a version with some guidance removed, then a blank design under constraints such as a token budget, an approval requirement and a threat model. Interleave earlier topics into later work, since mixing problem types exposes weaknesses that blocked practice hides, with the caveat that learners often feel interleaving works worse and gain less on very new material. Use short, single-objective review items spaced over weeks rather than a one-time training day, since the main benefit of spaced micro-lessons comes from the spacing and the retrieval, not from brevity.

Make failures the curriculum. Keep the team's failure catalog (the clinic entries across chapters are a starting point), and turn each production incident into both an evaluation case and a teaching case. Run a periodic unseen-incident exercise, a boss incident, with a real runbook and kill switch, and conduct an after-action review that ends in a changed control.

### Measuring whether learning happened

Attendance and course completion are not evidence of skill. Measure what you care about: whether engineers predict agent behavior accurately before running it, whether their confidence tracks their correctness over time, whether their designs pass review at a rising rate, and whether incident reviews yield changes that reduce repeats. The confidence ledger gives a cheap calibration measure. Seeded-error exercises, in which a reviewer inspects a trajectory containing a planted flaw, measure diagnostic skill directly and resemble the approval audits in Chapter 17.

Be modest about causal claims. Training programs are hard to evaluate, interventions that look effective in one cohort may not replicate, and the mirror principle itself, though plausible and well motivated, has not been tested as a method. Run small comparisons where possible and keep what the data support.

### Protecting the learner

Overload is a real risk. The course data uses periodized load and sleep-aware shutdown, with a caveat that sleep helps memory on average, individual needs differ and it cannot replace practice. A schedule that crams a two-day build into a night undermines the retention it is trying to buy. A team lead can protect learning time, keep notifications off during hands-on work, and treat a blameless culture as a precondition: a clinic or review that punishes the author teaches concealment.

**Takeaway.** Sequence from examples to blank designs, space and interleave review, make incidents the curriculum, measure prediction accuracy and calibration instead of attendance, and protect time and psychological safety.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Training format | One intensive course, or spaced micro-lessons over weeks | Skills must persist beyond the first month | Spacing needs scheduling discipline and ownership |
| Guidance level | Full worked examples, faded guidance, or blank design | Match to the learner's prior knowledge | Too much guidance hinders experts; too little overloads novices |
| Practice source | Synthetic exercises, or real incident cases | Sanitized real cases are available | Real cases need data scrubbing and a blame-free setting |
| Review practice | After-action review only, or add pre-mortem and seeded-error drills | The system has high-cost failure modes | Drills cost time and may become ritual without follow-through |
| Use of human analogies | Teaching shorthand, or mechanism-only language | Mixed audiences with beginners | Shorthand breeds anthropomorphic design errors |
| Skill measurement | Completion records, or calibration and seeded-error performance | Capability must be assured | Behavioral measures take more effort to build and interpret |
| Memory design from analogy | Adopt human-inspired stores, or design from requirements | Analogy suggests a testable hypothesis | Analogy is a hypothesis source, not evidence; test it |

The hardest call is how far to trust a human analogy when it suggests a design. The honest position is that an analogy supplies a hypothesis and the evaluation suite decides. If the human literature suggests that near-duplicates interfere at retrieval, deduplicate and measure retrieval quality before and after; if the data show no change, the analogy was not useful for that system. The reverse also holds: a design that works in evaluation does not become correct because it resembles a brain mechanism, and a team should resist adding a component to make the architecture look like cognition.

## Failure modes

### Failure: Passive training

**Symptom.** Engineers complete a course, report confidence, and repeat the classic mistakes within weeks: unbounded loops, prompt-only security controls, unevaluated launches.

**Cause.** The training relied on exposition and rereading, with no retrieval practice, spacing or hands-on failure, so the knowledge was never practiced under conditions resembling real work.

**Fix.** Replace one-off lectures with worked-then-faded exercises, spaced recall items, and lab work that includes injected faults and unseen incidents.

**Detect it with.** A delayed post-test several weeks later using unseen scenarios and seeded-flaw trajectories, compared with an immediate test.

### Failure: Anthropomorphic design

**Symptom.** The team fixes a failure by adding stronger wording to the prompt because the agent "did not understand", and the failure returns under rephrasing.

**Cause.** A human metaphor replaced a mechanism, so the real cause (a dropped constraint, a missing control in code, a poisoned context) was never examined.

**Fix.** Restate each claim as a mechanism, inspect the trace, and place the control where the mechanism is, usually in code or in the context assembly step.

**Detect it with.** Review of incident write-ups for unexplained mental-state language and a requirement that each names the trace step where the failure occurred.

### Failure: Analogy as evidence

**Symptom.** A design is justified by resemblance to human memory, a feature ships on that basis, and no evaluation shows it helps.

**Cause.** The pairing's strength rating and breaking point were ignored, and the analogy was treated as validation.

**Fix.** Record the analogy as a hypothesis with a measurable prediction, and keep or remove the component by evaluation result.

**Detect it with.** Design reviews that ask for the evaluation that would show the analogy-driven component helps, and for the result.

### Failure: Overconfident self-assessment

**Symptom.** Engineers rate their designs as ready and are surprised by review findings, or a team trusts an automated grader beyond its accuracy.

**Cause.** Confidence was never compared with outcomes, so neither people nor graders were calibrated.

**Fix.** Keep a confidence ledger for people and a calibration set comparing grader scores with human labels for the grader.

**Detect it with.** The gap between recorded confidence and actual correctness over time, and the grader-versus-human agreement rate on a labeled sample.

### Failure: Blame-driven reviews

**Symptom.** Reviews become defensive, authors omit awkward details, and the same incident recurs under a different name.

**Cause.** The review format punished disclosure, so the people who held the key facts withheld them.

**Fix.** Adopt a blameless format focused on mechanisms and changes, and require every review to end with a named change and owner.

**Detect it with.** The proportion of reviews that produce a tracked change, and whether repeat incidents share causes already reviewed.

### Failure: Overload and compression

**Symptom.** A cohort completes an intense program and retains little, while the team reports fatigue and skipped review.

**Cause.** Load was not paced, review time was cut to fit content, and recovery was ignored.

**Fix.** Pace heavy and light periods, protect review time, and trim content before trimming spacing.

**Detect it with.** Retention on delayed review items and the rate at which scheduled reviews are actually completed.

## Pre-flight checklist

- [ ] Does each training module include retrieval practice that requires recall before showing the answer?
- [ ] Are review items spaced over weeks, with scheduled dates and an owner who tracks completion?
- [ ] Do exercises move from worked examples to faded guidance to blank designs under constraints?
- [ ] Do labs include injected faults, poisoned inputs or unseen incident scenarios?
- [ ] Is each borrowed practice recorded with its origin, evidence level and caveat?
- [ ] Are anthropomorphic statements in design documents restated as mechanisms with a trace reference?
- [ ] Does each human-analogy design choice have a measurable prediction and an evaluation that can reject it?
- [ ] Is calibration measured for both people (confidence versus correctness) and graders (agreement with human labels)?
- [ ] Do incident reviews follow a blameless format and end with a named change and owner?
- [ ] Is skill measured by seeded-error or unseen-scenario performance rather than attendance?
- [ ] Is learning load paced, with protected time for review and hands-on work?
- [ ] Are claims about the effectiveness of the training program limited to what a comparison has shown?

## Worked example

A platform team at a logistics company onboarded eight engineers to build agents over a quarter. The first cohort had followed a two-day workshop. Six weeks later, an audit of their first internal agents found three recurring problems: a retrieval tool whose output filled most of the context, a security rule expressed only in the prompt, and no repeated-trial evaluation. The team lead, who owned learning for the group, treated the audit as a measurement and redesigned the program.

The new design followed the scaffold. Each week centered on one chapter-level topic. Before each session, engineers wrote predictions about a provided trace and attached a confidence number. The session used a full worked example in the first weeks, a faded example in the middle, and a blank design under a stated token budget, approval requirement and threat model in the last. Echo questions for each topic were scheduled for one, three, seven and fourteen days and distributed by a simple script like the one in this chapter. Earlier topics were interleaved into later labs, so a context-budget problem reappeared in a security lab.

The lead added a monthly unseen-incident exercise. In the first, an engineer was given a trace in which a retrieved document contained an instruction to forward private notes, and asked to find the cause. Most predicted the model had been fooled. The lead asked for the mechanism instead: the agent held private data access, read untrusted content and had an email tool, and no code-level control broke the path. The restatement redirected the discussion from the wording of the prompt to removing the outbound capability for runs that read untrusted content. Each exercise ended with an after-action review that required a named change, and the exercise itself became a regression case.

Measurement replaced attendance. The lead tracked the gap between confidence and correctness on the prediction task, which began wide and narrowed over two months for context topics but not for security topics, showing that calibration did not transfer between areas. The group then added a pre-mortem to design reviews for any agent with write tools. A second audit, using different agents built by the same engineers, found fewer instances of the three original problems. The lead reported the result with its limits: the cohorts differed, the agents were not identical, there was no control group, and the team had changed its review policy at the same time, so the improvement could not be attributed to any single practice. The practices stayed because they were cheap and plausible, and the lead scheduled a small comparison with the next cohort.

## The human mirror

The human counterpart is **metacognition**, the monitoring and judging of one's own knowledge. Learning research finds that people are often poorly calibrated about what they know, that rereading creates a false sense of mastery, and that comparing predictions with outcomes over time improves the match between confidence and accuracy. A designer should take from this that any component that judges quality, whether a human reviewer or an automated grader, needs calibration against ground truth: sample outputs, collect human labels, measure agreement, and track the gap over time. The same logic is why this chapter recommends the confidence ledger for engineers and a labeled calibration set for graders, and why the claim that a grader is accurate should always cite the agreement rate with human labels.

**Where the analogy stops.** A grader has no inner sense of its own uncertainty and no experience of being wrong, so calibrating it is an external measurement and not self-knowledge, and human calibration findings are a reason to measure rather than a quantitative model of grader error.

## What is settled and what is not

**Settled**

- Retrieval practice and spaced practice improve durable retention more than rereading, and are among the best supported findings in the learning sciences.
- Worked examples help novices, and guidance should fade as expertise grows.
- Timely feedback and varied practice support transfer to new situations.
- Agents have no biology, no rest state and no human-style understanding, and human terms must be converted into mechanisms for design.
- Calibration, whether of people or graders, requires comparison with outcomes.

**Contested or evolving**

- The precise theory of deliberate practice, and how much expert-guided structure is essential.
- How strongly interleaving helps for very new material and for complex professional skills.
- Whether the mirror principle improves outcomes beyond its component techniques; it has not been tested as a method.
- How far human memory taxonomies should guide agent memory architecture, versus requirements-driven design.
- The cognitive carry-over of sport-style periodization of load.

**Version-sensitive**

- Claims about how current models handle long contexts, including the severity of context rot, depend on model versions and must be re-measured.
- Specific memory and retrieval features of agent frameworks and vendor platforms change often and should be verified before adoption.
- Practices around teaching with AI assistants, including how much they help or hinder skill acquisition, are new and evolving, and local evidence should be gathered.

## Key terms

- **mirror principle**: the teaching idea that applying an agent concept to one's own learning makes the concept concrete.
- **retrieval practice**: actively recalling material from memory, which strengthens retention more than rereading.
- **spaced practice**: spreading review of the same material across separate sessions with widening gaps.
- **interleaving**: mixing different problem types within practice so that learners must choose the right approach.
- **worked example**: a fully solved problem shown step by step to help novices learn a procedure.
- **Shu-Ha-Ri**: a progression of copying a form, varying it, then leaving it, used here to fade guidance.
- **after-action review**: a structured review of intent, outcome, cause of difference and change.
- **pre-mortem**: imagining that a project has failed and writing down why, to surface risks early.
- **confidence ledger**: a record of confidence estimates compared with actual correctness to improve calibration.
- **metacognition**: monitoring and judging one's own knowledge and understanding.
- **cognitive load**: the demand a task places on limited working memory.
- **anthropomorphic claim**: a statement that attributes human mental states to an agent instead of naming a mechanism.

## Echo questions

1. **Why does the chapter scaffold open with prediction questions?** Committing to an answer before reading creates a gap between expectation and result, and correcting that gap tends to be remembered better than passive reading, provided the prediction is a real commitment and feedback follows.
2. **What should a designer do with a human memory analogy that suggests a design?** Treat it as a hypothesis with a measurable prediction, test it in the evaluation suite, and keep the component only if the result supports it.
3. **Why should "the agent forgot the constraint" be restated?** It hides the mechanism, so the claim should become something checkable in the trace, such as the constraint being dropped by compaction or outweighed by later content.
4. **What does calibration mean for people and for graders?** It is the match between stated confidence or score and actual correctness, measured against ground truth, and it must be checked per domain because it may not transfer.
