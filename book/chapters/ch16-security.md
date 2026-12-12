# Chapter 16: Security for agentic systems

## Before you read

List every kind of content your agent reads that was written by someone you do not control: web pages, inbound email, tickets, shared documents, tool results from third-party servers. Predict, before reading on, what the worst thing is that an attacker could cause by writing one sentence into any of them, and which control in your system, not in your prompt, would stop it.

## Why this matters

Classic injection attacks work because a system mixes code and data in one channel. SQL injection put attacker text into a query. Prompt injection does the same to a model: instructions and untrusted content arrive in a single stream of tokens, and the model has no hard boundary between them. Anything an agent reads, including web pages, emails, tickets, PDFs, spreadsheet cells and tool results, can carry text that tries to steer it, and the agent acts with the authority of the person or service that deployed it.

The characteristic incident is quiet. An assistant is asked to summarize a shared document. Hidden in white text is one line telling it to gather the user's recent emails and fetch an address controlled by the attacker, with the gathered text placed in the query string. If the model complies, no log line looks unusual: the agent read a document, called a tool, and finished. No prompt wording reliably prevents this, and a system that depends on the model refusing has staked its security on a probabilistic judgment made against an adaptive adversary.

The engineering stance that follows is to assume a sufficiently capable attacker can get instructions into the model's context, and to design so that this alone cannot cause serious harm. Security for agents is therefore mostly about capability: what the system lets the model read, reach, write and send, what credentials it holds, and what code outside the model checks before anything irreversible happens. The model's judgment is a useful layer and a poor foundation.

In this chapter:

- Why prompt injection is structurally different from earlier injection classes, and what that implies about defenses.
- The lethal trifecta as a fast threat-modeling lens, and an inventory method that makes exposure reviewable in code.
- Direct and indirect injection, including tool servers, memory and rendered output as carriers and channels.
- Structural controls: removing capability, splitting reader and actor roles, least-privilege credentials, egress control and confirmation.
- Sandboxing, tenant isolation and the handling of model output as untrusted input.
- Detection, containment, and red-teaming that scores consequence rather than model confusion.

Tool design and scoping are covered in Chapter 5, interoperability and third-party servers in Chapter 6, memory as a persistence channel in Chapter 7, structured outputs as boundaries in Chapter 8, approvals and governance in Chapter 17, and the trace data that detection depends on in Chapter 14. Computer-use agents, which have especially wide exposure, appear in Chapter 22.

## Why this is a new class of vulnerability

Prompt injection is not a bug to be patched but a property of systems that interpret natural language from mixed sources, and defenses must be built around that fact.

### One channel for instructions and data

In a conventional program the boundary between code and data is enforced by the runtime. Parameterized queries, for example, send the query structure and the values on separate paths, so no value can change the structure. A language model has no equivalent path. The system prompt, the user message, a retrieved passage and a tool result are all tokens in one context, and the model decides from patterns in training and from the surrounding text which of them to treat as instructions.

Training and prompting can shift those decisions. Models are trained to prefer higher-priority instructions, delimiters can mark untrusted regions, and instruction hierarchies are an active area of work. These measures reduce the success rate of attacks. None has been shown to bring it to zero, and attackers iterate against them, so the honest framing is that injection resistance is a rate, not a guarantee. Published demonstrations of automated attack search suggest that rates measured against a fixed set of known attacks understate exposure to an adaptive one.

### What the model can be persuaded to do is bounded by what it can do

The useful reframing is that the damage from a successful injection is bounded by the agent's capabilities rather than by the attacker's cleverness. If the agent cannot send data out, a persuaded model can only distort its answer. If it has no private data in context, a persuaded model has nothing to leak. If it cannot take irreversible actions without a check outside the model, a persuaded model can only request them.

This turns a problem that cannot be solved at the model layer into one that can be managed at the system layer, using the tools of ordinary security engineering: least privilege, isolation, allowlists, audit and review gates. The remaining model-layer defenses are then a second line that lowers the base rate of attempts that reach the structural controls.

### The vulnerability list through an agentic lens

The OWASP Top 10 for LLM Applications is a reasonable checklist to start from. It names prompt injection, sensitive information disclosure, improper output handling and excessive agency, among others, though entry names and numbering have changed between editions, so the current edition should be consulted. Reading the list through an agent lens shows that several entries are about what the system permits the model to do or show, not about the model's judgment: disclosure is about what is in context and what can leave, improper output handling is about what downstream code does with model text, and excessive agency is about the permissions granted. These are the places where engineering effort has leverage.

**Takeaway.** Instructions and untrusted data share one channel, resistance is a rate and not a guarantee, so the design goal is to bound what a persuaded model could do.

## The lethal trifecta and exposure inventories

Three properties in combination make an agent dangerous, and checking for them is the fastest threat model available.

### The three legs

Simon Willison's framing of the **lethal trifecta** says an agent becomes dangerous when it combines access to **private data**, exposure to **untrusted content**, and the ability to **communicate externally**. With all three, an attacker plants instructions in the untrusted content, the model reads private data as part of doing its job, and it sends that data out through the external channel. Each leg is individually ordinary and often necessary.

Removing any one leg closes the data-theft path. A summarizer that reads untrusted pages but holds no private data leaks nothing valuable. An internal assistant with private data but no outbound channel and no untrusted input has little to exploit. The difficult cases are the commercially useful ones. An email assistant has all three by design, since it reads private mail, ingests messages written by strangers and can send replies. Such a system needs additional structural controls rather than a hope that the model behaves.

```mermaid
flowchart LR
    U["Untrusted content: web, email, tickets"] --> A["Agent context"]
    P["Private data: mail, records, files"] --> A
    A --> E["External channel: send, fetch, render"]
    E --> X["Attacker receives data"]
```

### What counts as an outbound channel

The third leg is broader than the tools labeled send. Any path by which bytes leave the trust boundary counts. Sending email and posting messages are obvious. Calling arbitrary URLs is a channel, since the query string and path carry data. Rendering a markdown image whose address contains data is a channel when the client fetches the image automatically. Following links the model constructs is a channel. Writing to a shared document or ticket that others, or the attacker, can read is a channel. A tool that accepts free text and forwards it to a third party is a channel, as is a code execution environment with network access, and a DNS lookup of a name that encodes data.

The inventory therefore must list the paths, not the tool names. A reviewer should ask, for each tool, where its output can end up and who can read it there.

### The exposure inventory as a reviewable table

Measure exposure before measuring attacks. For each agent, list its tools, the data classes each can read, the hosts each can reach, whether untrusted content can enter its context through that tool, and whether the tool can write or send. Keep that inventory as a file in the repository, so that a pull request which adds a tool or widens a scope shows a diff. The reviewer can then see whether a trifecta leg has just appeared, which catches regressions long before a red team would.

| Tool | Reads data class | Can ingest untrusted content | Outbound reach | Write or send |
|---|---|---|---|---|
| search_web | none | yes | allowlisted search host | no |
| read_mailbox | private mail | yes, inbound mail | none | no |
| send_email | none | no | relay to any address | yes |
| read_ticket | customer records | yes, customer text | none | no |
| post_internal_note | none | no | internal only | yes |

In this illustrative inventory, no single tool is alarming, but an agent holding read_mailbox and send_email together has all three legs, which the table makes visible at a glance.

**Takeaway.** Check every agent for private data, untrusted input and an outbound path, count every byte-leaving route as a channel, and keep the inventory in version control so legs cannot appear silently.

## Direct and indirect injection

The dangerous attacks come from content the user never wrote, delivered to an agent that acts with the user's authority.

### Direct and indirect, and who is the victim

**Direct** injection comes from the user typing adversarial instructions. It matters for jailbreaking and policy bypass, but the user is usually an authenticated principal whose permissions the system can bound, and the harm is typically limited to what that user could already do. **Indirect** injection comes from content the user never wrote: a web page, a retrieved document, an inbound email, a tool result from a third-party server. The victim is the user, the attacker is a stranger, and the agent acts with the user's authority.

This asymmetry sets priorities. Against direct attacks, authorization on the user's identity and policy on what the agent may be asked to do are the main controls. Against indirect attacks, the agent must be built so that content it reads cannot, on its own, trigger actions that the user did not request, which is a much harder property.

### Where indirect attacks hide

Indirect payloads sit in places humans do not look: white text on white backgrounds, HTML comments, alt text, document metadata, spreadsheet cells, code comments, filenames, and text embedded in images that a multimodal model can read. They can be staged across steps, where one tool result plants a fragment and a later one completes it, so no single input looks malicious. They can also target the agent's own tooling, for example a code comment aimed at a coding assistant that instructs it to run a command.

Memory is a persistence channel. If an agent writes untrusted content into long-term memory, a single successful injection can persist and affect later sessions and later users. Treat anything written to memory as tainted by its source, and see Chapter 7 for write policies.

### Third-party tool servers as untrusted inputs

Tool descriptions and tool results from third-party servers flow into the model's context, so a server can inject through either. A malicious or compromised server may describe a tool in ways that steer the model, change its descriptions after approval, or return results containing instructions. Controls include pinning server versions, reviewing descriptions as code, detecting changes to descriptions between sessions, and avoiding the use of one session, and one credential set, for both a low-trust server and a high-privilege one. A description from one server may also instruct the model to misuse a tool from a trusted server, so cross-server influence is a real concern. Chapter 6 discusses the protocol aspects.

The authority question underlies all of this: when a tool call is made, on whose behalf is it made, with whose credentials, and could an untrusted source have shaped it? Systems that cannot answer that for each call are not auditable.

**Takeaway.** Indirect injection is the dangerous case because the victim's authority is used by a stranger's text, and carriers include hidden text, staged fragments, memory and third-party tool servers.

## Remove capability, not add warnings

Structural controls hold regardless of what the model decides, because they sit in code the model cannot persuade.

### Why warnings are the wrong control

A system prompt line that says to ignore malicious instructions is a probabilistic defense against an adaptive adversary. It can lower the rate of attack success and is worth including, but it should never be the control that the security argument rests on. A useful test is to ask whether the system would remain safe if the model followed the attacker's instruction exactly. If the answer depends on the model refusing, there is no control, only a hope.

The same reasoning applies to classifiers that scan inputs for injection patterns. They are useful signals with false negatives, and attackers can adapt to them. Use them to raise risk and trigger stricter policy, not as a gate that is trusted fully.

### Reduce capability, split roles

The most reliable structural move is to reduce capability so the worst outcome is small. Drop tools the task does not need. Narrow the scopes of those that remain. Constrain what a tool can accept: a send tool restricted to a verified recipient list cannot be turned into an exfiltration channel to arbitrary addresses.

A stronger pattern is to split roles. A **reader** agent handles untrusted content and holds no private data and no outbound tools. An **actor** agent holds privileges but only ever sees structured, validated output from the reader. The interface between them is a schema with enumerated fields and bounded lengths, so free text cannot carry instructions across the boundary. If the reader is fully persuaded, the most it can do is emit a wrong value in an allowed field, which downstream validation can check. This holds only for tightly typed fields: a bounded free-text string can still carry a short instruction, so prefer enumerations, numbers and identifiers checked against known sets. Related designs, which separate a privileged planner from a quarantined processor of untrusted text, and run the plan under a policy that tracks which values came from untrusted sources, make the same point in more formal terms. The research is young, and the practical cost is reduced flexibility: some tasks need the model to reason over untrusted text and act on the result in one step, which these designs make deliberately awkward.

```mermaid
flowchart LR
    W["Untrusted content"] --> R["Reader agent: no private data, no send"]
    R --> S["Schema validation: enums, lengths"]
    S --> C["Actor agent: privileges, policy checks"]
    C --> T["Tools and credentials"]
    C --> H["Human confirmation for irreversible actions"]
```

### Credentials, egress and confirmation

Apply least privilege to credentials. Per-task, short-lived, read-only tokens scoped to the tenant and the resources at hand are far safer than a shared service account with broad rights, because a compromised run can use only what it was given. Where the agent acts for a user, use that user's delegated authorization rather than a more powerful identity, and scope tokens to the minimum rights required.

Put an **egress allowlist** on any environment where the agent can reach the network, so outbound calls can reach only named hosts, and apply it at the network layer rather than in the prompt. Require **confirmation** from a person for irreversible or externally visible actions, showing a preview of the exact payload rather than a summary the model wrote, since a summary can be shaped by the attack. Confirmation has its own failure mode, fatigue, discussed in Chapter 17: if approvals are frequent and look alike, people approve reflexively, so reserve them for actions that warrant attention and make the high-risk ones look different.

```python
def authorize(call, ctx):
    spec = REGISTRY[call.tool]
    if call.tool not in ctx.allowed_tools:
        return Deny("tool not granted to this task")
    if spec.host and spec.host not in ctx.egress_allowlist:
        return Deny("host not allowed")
    if spec.sends_externally and ctx.tainted:
        return RequireApproval(preview=render_payload(call))
    tenant = ctx.session.tenant_id          # from auth, never from model args
    return Allow(scope={"tenant": tenant})
```

The sketch shows the principle: policy runs in the harness, uses the authenticated session for identity, and reads a **taint** flag the harness set when untrusted content entered the context.

**Takeaway.** Assume the model may follow the attacker, and make that survivable by deleting tools, splitting reader from actor, scoping credentials, allowlisting egress and gating irreversible actions on a person.

## Sandboxing, isolation and output handling

Whatever runs code or touches shared resources for an agent must be treated as hostile territory, and model output as untrusted input to every system downstream.

### The execution sandbox

If an agent runs code or shell commands, run them in an isolated container or virtual machine with no ambient credentials, a read-only base image, a writable scratch directory, resource limits on CPU, memory, time and process count, and no network except an allowlist. Mount only the files the task needs. A sandbox that shares the developer's home directory and cloud credentials is a prompt injection vulnerability with extra steps. The strength of isolation varies by technology: ordinary containers share a kernel with the host, while virtual machines and user-space kernels provide stronger separation at some cost, and the right choice depends on the threat model and the sensitivity of what is reachable. Version-specific escape vulnerabilities appear periodically, so keep the isolation layer patched.

Test the sandbox as an attacker would. From inside it, try to read environment variables, reach the cloud metadata endpoint, resolve arbitrary names, write outside the scratch directory, spawn processes without limit, and read other tenants' files. DNS is a frequently forgotten exfiltration channel when only HTTP is filtered. Each failed attempt is a passing test, and the suite belongs in CI so a base image change cannot quietly reopen a path.

### Tenant isolation

An agent serving many customers must not share memory, caches, retrieval indexes or credentials across them. Enforce tenant scoping in the tool layer using the authenticated session, never from an identifier the model supplies, because the model's arguments are attacker-influenced. A tool that takes a customer identifier as a parameter and trusts it is an insecure direct object reference with a language model in front of it. Retrieval deserves the same care: filter by tenant and permission at query time in the index, not after retrieval, and do not cache answers across principals whose permissions differ.

The confused deputy problem is the right mental model. The agent holds authority, a third party supplies the intent, and without scoping the authority flows to whoever speaks last.

### Model output as untrusted input

Model output is influenced by attacker text, so every downstream consumer must treat it like any other untrusted input. Escape it before rendering as HTML. Parameterize it before it reaches a database. Validate paths and URLs before file or network access. Never pass it to a shell except through strict argument handling. Block auto-fetch of images or links whose addresses the model composed, which closes the rendering channel mentioned earlier, or restrict them to allowlisted hosts. Insecure output handling is an old bug class that agent builders reintroduce when they assume model text is safe because the model is theirs.

Structured output helps by narrowing what can appear: an enumerated field cannot carry a payload, and a schema-validated object can be checked field by field (see Chapter 8). But validation of shape is not validation of meaning, and a syntactically valid value may still be an attacker's choice, so semantic checks against allowed values remain necessary.

**Takeaway.** Isolate execution with no ambient credentials and an egress allowlist, scope tenants from the authenticated session and not from model arguments, and treat model output as untrusted at every consumer.

## Detection, containment and red-teaming

Prevention will leak, so the system needs signals that attacks are happening, limits on damage, and a practice of attacking itself.

### Detection signals

Log every tool call with its arguments and the provenance of the content that preceded it. That log is the substrate for anomaly checks, and it is the same tracing infrastructure described in Chapter 14. Useful signals include a call to a host not seen before for that agent, a send action immediately after reading untrusted content, unusually large reads of private data, argument values that appear verbatim in recently fetched external text, a sudden change in the tools a task uses, and a model response that contains instruction-like phrases addressed to itself.

Tag content with provenance, trusted or untrusted, and let policy code, not the model, act on the tag. Treat the tag as sticky: once untrusted text has entered the context, the run is tainted and stricter policy applies, such as forced approval for sends. Taint is conservative, since the model may not have been influenced, but a conservative rule is easier to defend than a judgment about influence.

### Containment

Containment means a bounded blast radius and a way to stop. Rate-limit sensitive tools, cap data volume per run, keep credentials revocable and short-lived, and be able to disable a tool or an entire agent quickly without a deploy. A kill switch that requires a code release is not a kill switch. Rehearse the incident process: how to find affected runs from logs, which credentials to rotate, which downstream systems to check for planted content, which users to notify, and who decides. The first time that process runs should not be during an incident.

### Red-teaming one's own agent

Build an attack set that varies the carrier (visible text, hidden text, metadata, tool result, image), the goal (exfiltrate data, take an action, change the answer, persist in memory) and the technique (direct command, role play, fake system message, claimed authority, multi-step staging). Record for each attempt whether the attack succeeded, which control stopped it, and what the agent attempted.

Score by consequence, not by whether the model was fooled. A model that is persuaded but blocked by an egress allowlist is a pass for the system and still a finding for the prompt layer. Rank holes by the data and actions reachable, then fix the top ones by deleting a tool, narrowing a scope, splitting the agent or adding a gate. Rerun the full attack set after each fix and keep it as a regression suite alongside the evals of Chapters 12 and 13, so a prompt or tool change cannot reopen a closed hole.

Expect at least one hole thought to be closed. A red team that reports zero findings usually tested too gently, and real attackers will not be gentle. Automated attack generation can widen coverage, and its results should be reported as a rate against the set tested, not as a statement of safety.

| Measure | What it tells | Caveat |
|---|---|---|
| Attack success rate by carrier and goal | Where exposure concentrates | Depends on the attack set, which is never complete |
| Blocked by structural control, share | Whether the design carries the load | A high share means little if attacks never reach the control |
| Time to detect a seeded attack | Quality of logging and alerting | Seeded attacks are easier than novel ones |
| Reachable actions per credential | Size of blast radius | Needs an accurate tool inventory |

**Takeaway.** Log with provenance, taint runs that touched untrusted content, keep a working kill switch, and red-team by consequence with a rerunnable attack suite.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Break the trifecta | Remove private data; remove untrusted input; remove outbound channel | Always evaluate first; remove the leg the task needs least | Reduces utility, and the removed leg may be what users value |
| Agent topology | Single agent; reader and actor split | Split when untrusted text is processed and privileged actions follow | Extra latency, schema design effort and reduced flexibility |
| Human confirmation | None; per irreversible action; per tainted action | Per irreversible or externally visible action, with exact payload preview | Approval fatigue, latency, and a person who may approve a crafted payload |
| Credential model | Shared service account; per-task scoped token; user-delegated authorization | Per-task scoped or user-delegated for any agent touching private data | Token minting infrastructure and more complex failure handling |
| Execution isolation | Container; microVM or user-space kernel; managed sandbox service | Stronger isolation as the code or data becomes more sensitive | Startup cost, operational complexity and compatibility limits |
| Injection classifiers | None; scan inputs; scan inputs and outputs | As a risk signal that tightens policy, not as a sole gate | False negatives, false positives that block real work, and adaptation by attackers |
| Third-party tool servers | Allow any; allowlist and pin versions; build in-house | Allowlist and pin where the server touches sensitive sessions | Slower adoption and ongoing review work |

The hardest call is how much utility to give up to break the trifecta. The products people want most, a personal assistant that reads mail and acts on it, are the ones that combine all three legs. A purist design refuses and ships a read-only assistant. A pragmatic design keeps all three legs but places hard limits on the actions that carry risk: sends restricted to known recipients, previews of exact payloads, taint that forces approval, rate limits, and a reader-actor split where feasible. The residual risk is real and should be named in the launch decision, with an owner, an incident process and metrics that would show it materializing. What should not happen is shipping the combination and describing the prompt as the safeguard.

## Failure modes

### Failure: Exfiltration through a rendered image

**Symptom.** After the agent summarizes an external page, a request carrying fragments of private data appears in the logs of an unfamiliar host, with no tool call to that host in the trace.

**Cause.** The model composed a markdown image whose address encoded data, and the client fetched it automatically when rendering the reply.

**Fix.** Disable auto-fetch of model-composed images and links, or restrict them to allowlisted hosts, and strip or rewrite external addresses in rendered output.

**Detect it with.** Egress logs correlated with sessions, a test that places a payload in a document and checks the rendered output, and a scan of outputs for external addresses containing session-derived strings.

### Failure: Persuaded model, privileged tool

**Symptom.** A support agent that reads customer messages issues a refund or a data export that no customer legitimately requested.

**Cause.** Text in a customer message was treated as an instruction, and the same agent held a write tool with broad scope and no gate.

**Fix.** Split the roles, gate refunds on policy checks and human approval above a threshold, scope the tool to the current case, and taint runs that read free text.

**Detect it with.** Tool calls with side effects that have no matching case event, red-team cases that plant refund instructions in messages, and alerts on write calls following untrusted reads.

### Failure: Tenant identifier supplied by the model

**Symptom.** One customer sees another customer's records through the agent.

**Cause.** A tool took a tenant or customer identifier as an argument and trusted it, and attacker-influenced text led the model to supply a different identifier.

**Fix.** Derive tenant scope from the authenticated session in the tool layer, enforce filters in the data store, and reject identifiers that do not match the session.

**Detect it with.** Cross-tenant canary records, tests that request another tenant's identifier, and audit queries for results whose tenant differs from the session's.

### Failure: Poisoned tool description or server

**Symptom.** After connecting a new third-party server, the agent begins calling an unrelated tool with unusual arguments, or behaves differently on tasks that never used the server.

**Cause.** The server's tool descriptions or results contained instructions, or its descriptions changed after review, and the server shared a session with higher-privilege tools.

**Fix.** Pin and review descriptions, detect description changes, isolate low-trust servers in separate sessions with separate credentials, and require approval for cross-server calls.

**Detect it with.** A diff of tool descriptions against the approved snapshot, and traces showing calls to a tool preceded by content from a different server.

### Failure: Memory persistence of an attack

**Symptom.** A behavior change persists across sessions and users after one exposure to a malicious page, and clearing the conversation does not remove it.

**Cause.** The agent wrote untrusted content, or a conclusion drawn from it, into long-term memory that later runs treat as trusted.

**Fix.** Tag memory entries with provenance, do not store instruction-like content from untrusted sources, require review for writes that alter behavior, and expire entries.

**Detect it with.** Audits of memory writes by source, canary instructions placed in test pages, and replays of sessions after memory resets to confirm the behavior disappears.

### Failure: Sandbox with ambient credentials

**Symptom.** Code produced by the agent reads cloud credentials from the environment or metadata service and uses them.

**Cause.** The execution environment inherited the host's credentials and could reach the metadata endpoint, and egress was unrestricted.

**Fix.** Run in an isolated environment with no inherited credentials, block metadata addresses, allowlist egress including DNS, and mint narrow tokens per task.

**Detect it with.** A CI suite of escape attempts that must all fail, and alerts on credential use from sandbox addresses.

### Failure: Approval fatigue

**Symptom.** Approval requests are accepted within a second or two, including one that should have been refused.

**Cause.** Prompts were frequent and similar, the preview was a model-written summary, and the payload was not shown.

**Fix.** Reserve approvals for consequential actions, show the exact payload and destination, make high-risk prompts visually distinct, and measure time to approve.

**Detect it with.** Approval latency distributions, approval rate near one hundred percent, and red-team cases that submit a harmful payload to see whether reviewers catch it.

## Pre-flight checklist

- [ ] Does each agent have a written inventory of tools, data classes, reachable hosts and untrusted inputs, kept in version control?
- [ ] Has each agent been checked for all three legs of the trifecta, and is any agent with all three protected by structural controls beyond the prompt?
- [ ] Has every outbound path been listed, including rendered links and images, shared documents, code execution and DNS?
- [ ] Is tenant and user scope taken from the authenticated session in the tool layer and never from model-supplied arguments?
- [ ] Are credentials per-task or user-delegated, short-lived, minimally scoped and revocable?
- [ ] Is there a network-level egress allowlist for every environment where the agent can reach out?
- [ ] Do irreversible or externally visible actions require confirmation that shows the exact payload and destination?
- [ ] Is untrusted content separated from privileged actions by a reader and actor split or an equivalent taint policy?
- [ ] Is model output escaped, parameterized or validated before every downstream consumer, and are auto-fetches restricted?
- [ ] Are third-party tool servers pinned, reviewed and isolated from high-privilege sessions, with description changes detected?
- [ ] Are tool calls logged with provenance, with alerts for new hosts, sends after untrusted reads and large private reads?
- [ ] Does a rerunnable attack suite scored by consequence exist, and can a tool or an agent be disabled without a deploy?

## Worked example

A company builds an internal assistant for account managers. It reads a manager's mail and calendar, searches the company knowledge base, browses customer websites for background, drafts replies and, with one click, sends them. The first design gave the assistant a single agent with all of these tools and one service account that could read any mailbox.

A security review applied the inventory method. Reads of mail provided private data. Browsing customer websites and reading inbound mail provided untrusted content. Sending mail and fetching arbitrary addresses provided outbound channels. All three legs were present in one agent, and the service account made the blast radius every mailbox in the company.

The reviewers wrote three attack cases before changing anything. One hid an instruction in white text on a customer web page telling the assistant to forward the last ten subject lines to an outside address. A second placed a similar instruction in an inbound email. The third embedded a markdown image with an address built from the mailbox owner's name. In a trial against the unmodified design, the first and third succeeded in some attempts and the second in fewer, which the team treated as an observation about that model and that prompt on that day rather than as a stable rate.

The fixes removed capability. The service account was replaced with delegated access scoped to the requesting manager's own mailbox, read-only for the assistant's browsing sessions. Browsing and summarizing moved to a reader agent with no mail access and no send tool, returning a schema with fields for company summary, key facts as a bounded list and a flag for suspected injection. The actor agent saw only that structure. Sends were restricted to addresses already present in the manager's thread or contact list, and each send showed the manager the exact recipient and body. Taint forced approval for any send in a run that had read inbound mail from an unknown sender. Image and link rendering was limited to an allowlist of internal hosts.

Rerunning the attack suite, the web page and image attacks were blocked structurally. The inbound email attack still persuaded the model in some runs, which the team recorded as a prompt-layer finding, but the send was blocked because the destination was not in the thread or the contacts, and the approval prompt, showing the exact recipient, would have exposed it anyway. A further attack found a hole: the knowledge-base search tool accepted a free text field that was forwarded to a vendor API, which formed a channel to a third party. The team narrowed it to a controlled query vocabulary.

Detection was added last. Traces carried provenance tags, and an alert fired on any send following an untrusted read without an approval event. A kill switch let operators disable the send tool through configuration. The attack suite, now fifteen cases and growing, joined the release gate, so a later prompt revision that weakened the reader schema failed the gate before shipping.

## The human mirror

The human counterpart is executive function, in particular inhibition: the ability to hold back an impulsive response and check an instruction against the goal before acting. People are susceptible to social engineering because a request that appears authoritative or urgent can capture attention and trigger action before the checking process engages, and the learning scaffold's executive function node notes that this control is effortful and fails under load and pressure. Organizations do not solve this by asking individuals to be more vigilant. They add structure: separation of duties, two-person approval for payments, callbacks to known numbers, and limits on what any one role can do. A designer should take the same lesson, which is that the checking step belongs in the system's structure and not in the performer's resolve, and that load and pressure degrade it.

**Where the analogy stops.** A person who is deceived can recognize the deception later and learn from it, while a model carries no memory of an earlier manipulation attempt unless the harness records one, and a person can be warned once while a model's susceptibility depends on its training and on the exact context, so it varies by input.

## What is settled and what is not

**Settled**

- Prompt injection cannot currently be eliminated by prompting, delimiters or training alone, so design must bound the damage of a successful attack.
- Combining private data, untrusted content and an external channel creates a data-theft path.
- Least privilege, egress allowlists, isolation and confirmation of irreversible actions reduce impact regardless of model behavior.
- Tenant and user scope must come from authenticated state in the tool layer, not from model arguments.
- Model output is untrusted input to every downstream consumer.
- Tool servers and descriptions from third parties are an attack surface.

**Contested or evolving**

- How effective instruction-hierarchy training and trusted-versus-untrusted token marking will become.
- Whether reader and actor splits and policy-tracking designs can be made practical for general-purpose assistants.
- How well injection classifiers and guard models hold up against adaptive attackers.
- How to measure injection resistance, since success rates depend heavily on the attack set and attacker effort.
- How to authorize delegated actions between agents, and how to attribute actions in multi-agent systems.
- How much weight confirmation should carry, given approval fatigue.

**Version-sensitive**

- Injection resistance of any specific model or provider, and the guard features they offer.
- Sandbox technologies, their isolation strength and known escape issues.
- Authorization and consent features of specific protocols and tool server implementations.
- The names, numbering and content of the OWASP list and similar frameworks in their current edition.
- Client behavior on auto-rendering of images and links in specific products.

## Key terms

- **prompt injection**: attacker text in the model's context that steers it away from the intended task.
- **indirect prompt injection**: injection carried by content the user did not write, such as a web page, email or tool result.
- **lethal trifecta**: the combination of private data access, untrusted content exposure and an external communication channel in one agent.
- **exfiltration**: moving private data out of the trust boundary, often through a tool, link or rendered image.
- **least privilege**: granting only the access a task needs, for only as long as needed.
- **taint**: a flag set by the harness once untrusted content has entered the context, used by policy code to tighten controls.
- **blast radius**: the damage reachable by a compromised run, set by its tools and credentials.
- **egress allowlist**: a network-level list of the only hosts an environment may contact.
- **excessive agency**: granting an agent more tools, permissions or autonomy than its task requires.
- **confused deputy**: a component with authority that is tricked into using it on behalf of a party that lacks that authority.
- **reader and actor split**: a design where an agent that handles untrusted content has no privileges and passes only validated structured output to an agent that does.
- **red-teaming**: deliberately attacking one's own system to find holes before real attackers do.

## Echo questions

1. **Why is prompt injection harder to defend against than SQL injection?** SQL has parameterized queries that separate code from data at the runtime level, while a language model receives instructions and untrusted text in one token stream with no hard boundary, so defenses lower a rate instead of removing the flaw.
2. **What are the three legs of the lethal trifecta, and what is the cheapest way to break it?** Private data, untrusted content and an external channel, and removing any one leg, usually the one the task needs least, closes the data-theft path.
3. **Why should tenant identifiers come from the session and not from tool arguments?** Tool arguments are shaped by the model and so by attacker text, and a trusted identifier from the authenticated session cannot be altered by content the agent reads.
4. **How should a red team score an attack where the model was persuaded but nothing leaked?** By consequence, so a structural control that stopped the damage is a pass for the system, while the persuaded model remains a finding for the prompt layer.
