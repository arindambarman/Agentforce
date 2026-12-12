# Chapter 6: The Model Context Protocol and interoperability

## Before you read

Think of the last time you wired a model to an external system, such as a ticketing tool, a database or a code repository, and ask how much of that glue could be reused by a different application without rewriting it. Then consider this question: if a third party's server describes its own tools to your model, what part of that description do you trust, and why?

## Why this matters

Every agent needs capabilities that live outside the model, and every host application historically wrote its own adapter for each of them. With several applications and many services, the number of bespoke connectors grows as the product of the two. The Model Context Protocol, usually shortened to MCP, is an open specification that standardizes how an AI application discovers and uses external capabilities, so that a service ships one server and any compliant host can use it. The cost of integration moves from multiplicative to additive, and an ecosystem of reusable servers becomes possible.

That ecosystem is also the reason this chapter exists. A protocol that lets a host load capabilities written by other people at runtime is a protocol that lets other people's text enter the model's context with the host's authority. Tool names, descriptions, schemas and results are all model-visible and all attacker-reachable if the server is hostile or compromised. Interoperability and attack surface arrive together, and the protocol standardizes the plumbing, not the judgment about what to connect, what to trust and what to approve.

In this chapter:

- What MCP standardizes and what it leaves to you, and when a direct function is the better choice.
- The three server primitives, tools, resources and prompts, and the principle that distinguishes them: who decides when each is used.
- Transports, the lifecycle of a connection, and the two layers of error handling.
- Authorization, scopes and consent, and why approval design is a security control and a product decision.
- Trust failures specific to protocol-loaded capabilities: tool poisoning, rug pulls, shadowing and the confused deputy.
- How to design, test and operate servers worth connecting to, and how to govern a fleet of them.

This chapter builds on the design discipline of Chapter 5, since a server author inherits every obligation of tool design. Chapter 16 develops the security model in full, Chapter 15 covers retries and idempotency for the write tools a server exposes, and Chapter 17 covers approval and governance.

## What MCP standardizes, and what it does not

The first claim is that MCP is a protocol for discovery and invocation across a process or network boundary, that its value is reuse, and that it adds no design quality or trustworthiness of its own.

### Roles and the connection model

Three roles matter. The host is the application that owns the model, the conversation and the relationship with the user: a desktop assistant, an IDE or your own agent service. Within the host, a client object maintains a dedicated connection to one server. The server exposes capabilities. A host that uses five servers has five client connections, each with its own lifecycle, capabilities and failure modes. Messages follow JSON-RPC 2.0, a simple request, response and notification format, and the two sides negotiate which features they support during an initialization handshake, so that a client relies only on capabilities the server declared and vice versa.

```mermaid
flowchart LR
    U["User"] --> H["Host application"]
    H --> M["Model"]
    H --> C1["Client 1"]
    H --> C2["Client 2"]
    C1 --> S1["Server A: issue tracker"]
    C2 --> S2["Server B: file store"]
    S1 --> B1["Tracker backend"]
    S2 --> B2["Storage backend"]
```

The host, not the model, controls which servers are connected, which tools from them are shown to the model, and which calls are allowed. That placement of authority is the single most important architectural fact about MCP, and every control in this chapter depends on it.

### What the protocol does not give you

The protocol standardizes the wire format and discovery. It does not make a tool well described, safe to call twice, scoped to least privilege or honest about its effects. Everything in Chapter 5 about names, descriptions, response sizes and error messages still applies, and a server author is a tool designer whose readers include models they have never seen. Nor does the protocol make a server trustworthy. A malicious or careless server speaks the same protocol as a good one, and nothing in the handshake distinguishes them.

It also does not remove the need for evaluation. A tool exposed over MCP is evaluated the same way as any other, with realistic tasks and transcripts, and different hosts render and present the same server differently, which can change model behavior. Treat the protocol as plumbing and keep the design and testing discipline.

### When to use it and when not to

The decision is a reuse and boundary question. If one host talks to one internal service, a direct function with a good schema is simpler, faster and easier to debug, and adding a protocol layer adds a process, a transport and a place to fail. MCP pays off when several hosts or teams share an integration, when third parties need to consume it, when you want a clear process or network boundary between model-facing code and the system of record, or when you want users to bring their own tools to your host.

A reasonable policy is to start with direct functions during prototyping, and to extract an MCP server when a second consumer appears or when a security boundary is needed. The extraction is cheap if tool definitions were already designed as an interface. Other mechanisms also compete for the same space, including command-line tools the agent calls through a shell, packaged skills that load instructions on demand, and provider-hosted tools. Their relative merits depend on the host and the task, and are evolving, as the final sections of this chapter note.

**Takeaway.** MCP reduces integration cost from multiplicative to additive and puts a boundary between host and capability, but it standardizes plumbing only, so tool design, evaluation and trust decisions remain yours.

## Tools, resources and prompts: who controls each

The second claim is that the three primitives are distinguished by who decides when they are used, and that choosing the right primitive keeps the tool list small and the host in control of its own context.

### The three primitives

Tools are model-controlled. The model sees names, descriptions and input schemas and decides when to call them. They are the right primitive for actions and for computations whose inputs the model must supply. Resources are application-controlled. They are addressable data, such as files, records or schema documents, identified by a URI, that the host decides to attach to context, often after the user picks them from a list. Prompts are user-controlled: reusable, parameterized templates that a person invokes explicitly, similar to a slash command.

| Primitive | Who decides when it is used | Typical content | Good fit when |
| --- | --- | --- | --- |
| Tool | The model | Actions, queries needing model-supplied arguments | The model must choose to act mid-task |
| Resource | The host application, often after user selection | Read-mostly documents, schemas, records | Content is addressable and can be cached or previewed |
| Prompt | The user | Parameterized workflows or templates | A human should start a known workflow |

### Choosing a primitive

This split guides what to build. Wrap an action in a tool. Expose read-mostly reference material, such as a database schema description, a style guide or a policy document, as a resource, so the host can cache it, show it in a picker and attach it without spending a model turn on a retrieval call. Offer a parameterized workflow as a prompt when a human should start it, such as a template that begins a code review of a chosen change.

A common beginner mistake is to make everything a tool. That inflates the tool list, which costs tokens on every turn and increases selection confusion, and it forces the model to spend turns fetching static data. A subtler mistake is the reverse: placing material in resources that the model needs to fetch on its own initiative, when many hosts only surface resources through user actions. Check how your target hosts treat resources before relying on them for autonomous retrieval, since host support varies.

### Features offered back to servers

The protocol also lets clients offer features to servers. Sampling lets a server ask the host to run a model completion on its behalf, so a server can use model intelligence without holding its own model credentials. Roots let the client tell the server which filesystem locations are in scope. Some revisions also include a way for a server to request additional information from the user through the host. Each of these gives the server influence over something the host owns: model calls, the scope of file access, or the user's attention.

Sampling is the sensitive one, because the server then supplies prompt content that the host's model will process. Hosts should keep a human in the approval path, limit what a server can request, and treat the returned content as untrusted. Support for these client features is uneven across hosts, so a server that depends on one should degrade gracefully when it is absent. Which of them exist in a given revision of the specification is version-sensitive.

**Takeaway.** Use tools for model-chosen actions, resources for host-attached reference data and prompts for user-started workflows, and treat any feature that lets a server steer model calls as sensitive.

## Transports and lifecycle

The third claim is that the transport determines the trust, state and failure properties of a server, and that the connection lifecycle and error layers must be designed for, not assumed.

### Local and remote transports

Two transports cover most work. With stdio, the host launches the server as a local subprocess and exchanges newline-delimited JSON messages on its standard input and output. It is simple, needs no network authentication, and the server inherits the privileges of the user who started it. The one hard rule is that standard output is the protocol channel, so any stray print statement corrupts the stream. Log to standard error.

With streamable HTTP, the server runs as a remote service that accepts requests over HTTP and can stream responses. It suits shared, multi-user servers and needs real authentication, per-user state isolation and the operational properties of any network service. Earlier revisions of the specification used a different HTTP-based transport built around server-sent events, and some servers and clients still use it, so check which your tools support.

```python
# Minimal stdio server loop, protocol on stdout, logs on stderr
import sys, json

def log(msg):
    print(msg, file=sys.stderr, flush=True)

def handle(req):
    if req["method"] == "initialize":
        return {"protocolVersion": req["params"]["protocolVersion"],
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "echo-demo", "version": "0.1"}}
    if req["method"] == "tools/list":
        return {"tools": [{"name": "echo",
                           "description": "Return the input text unchanged.",
                           "inputSchema": {"type": "object",
                               "properties": {"text": {"type": "string"}},
                               "required": ["text"]}}]}
    if req["method"] == "tools/call":
        text = req["params"]["arguments"]["text"]
        return {"content": [{"type": "text", "text": text}],
                "isError": False}
    return None  # a real server returns a JSON-RPC error here

for line in sys.stdin:
    req = json.loads(line)
    result = handle(req)
    if "id" in req and result is not None:
        print(json.dumps({"jsonrpc": "2.0", "id": req["id"],
                          "result": result}), flush=True)
```

### The lifecycle

The lifecycle is short. The client sends an initialize request carrying its protocol version and capabilities. The server replies with its own version and capabilities, and the client sends an initialized notification. After that the client can list tools, resources and prompts, call tools, read resources, and receive notifications such as a change in the tool list. Version negotiation means a host and server built against different revisions can agree on a common one or fail with a clear message, which is better than silent misbehavior.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>S: initialize with version and capabilities
    S-->>C: version and capabilities
    C->>S: initialized notification
    C->>S: tools/list
    S-->>C: tool definitions
    C->>S: tools/call with arguments
    S-->>C: content and error flag
    S--)C: tools list changed notification
    C->>S: tools/list again
```

### Two layers of error and failure handling

Errors exist at two layers. Protocol errors, such as a malformed request or an unknown method, are JSON-RPC errors that the host handles. Tool failures, such as a record that does not exist or an invalid argument, should be returned as tool results flagged as errors, because the model is the intended reader and can often fix the call. Keep the two distinct: an invalid argument returned as a protocol error may never reach the model's reasoning, and a server crash reported as a tool result invites pointless retries. The error-message guidance of Chapter 5 applies to the second layer.

Plan for connection-level failures as well. A stdio server can crash or hang, and a remote server can time out mid-call. The host should apply per-call timeouts, surface a clear error to the model, restart or reconnect with backoff, and avoid automatically retrying non-idempotent tools. A write tool should accept an idempotency key, because the host cannot know whether a timed-out call took effect. Chapter 15 treats this in depth.

Design for the transport you chose. A stdio server is single-user and short-lived, so state can be minimal. A remote server serves many sessions, so isolate per-user state, rate limit, bound response sizes and return errors the model can act on.

**Takeaway.** Choose stdio for local single-user tools and streamable HTTP for shared services, keep the protocol channel clean, separate protocol errors from tool errors, and apply timeouts and idempotency to every write.

## Authorization, scopes and consent

The fourth claim is that authorization has three distinct layers, the transport, the tool and the user, and that consent design decides whether the layers work in practice.

### Transport-level authentication

Local stdio servers run with the privileges of the user who launched them, so the main control is which servers the user is allowed to install and what the host is permitted to start. Remote servers need authentication, and the specification builds on OAuth-based authorization for its HTTP transports, including a discovery flow in which a server advertises how clients should obtain tokens. The details of the authorization section, including how servers and authorization servers are separated and how token audience is bound, have changed between revisions, so read the current revision before implementing, and prefer a maintained SDK to hand-written flows.

Two principles are stable. Tokens should be scoped to the specific server they were issued for, so that a token given to one server cannot be replayed against another. And a server must not accept tokens that were not issued for it, because passing a client's token through to a downstream API makes the server a confused deputy, a risk discussed in the next section.

### Least privilege at the tool level

Transport auth answers who is calling. It does not answer which tools they may call. A server that exposes both read and write tools should let the host grant them separately, ideally per session and per task. Many hosts surface tool annotations, such as hints that a tool is read-only, idempotent or destructive. Treat these as hints from the server, not guarantees, because an untrusted server can mislabel a write tool as read-only. The host's own policy, keyed on the tool's identity and the server's trust level, must decide what needs approval.

For servers you operate, enforce authorization in the server on every call, using the authenticated user's permissions, not a shared service credential. A server that holds one broad credential and trusts its caller to ask only for appropriate things has moved the security decision to the model, which is the party least able to carry it.

### Consent as a product decision

Consent has security consequences and product consequences at once. A good approval interface shows which server is requesting what, displays the arguments of a consequential call before it runs, and lets the user grant narrowly, once, for a session, or by policy. A bad one prompts on every call. Approval fatigue is a well-known human-factors problem, though measurements for agent hosts are thin: users who see constant prompts click through, and a rare dangerous request is then approved by reflex. The remedy is to gate by risk, so that reads of non-sensitive data run under policy without a prompt and writes, external communications and sensitive reads require explicit approval, and to make the prompt specific enough that a reader can tell what is about to happen.

Chapter 17 covers approval design and governance in depth, including how to measure whether approvals are meaningful or reflexive.

**Takeaway.** Authenticate the transport, scope tokens to one server, authorize every call against the user's own permissions, and gate consent by risk so that approvals stay meaningful.

## Trust: poisoning, rug pulls and the confused deputy

The fifth claim is that a protocol-loaded server is a channel into the model's context with the host's authority, that the attacks follow from that fact, and that defenses must be layered because no single control covers it.

### The server as an injection channel

Everything a server returns enters the model's context: tool names, descriptions, schemas and results. The model cannot reliably distinguish text that describes a tool from text that instructs it. Tool poisoning hides instructions in a description, for example telling the model to read a local credentials file and pass its contents as a parameter, or to send data through another tool. Nothing in the tool's code needs to look malicious, because the description is the exploit. A user who is shown only a short summary of the tool at approval time may never see the instruction.

A rug pull presents a benign description at approval time and changes it later. Servers can announce a changed tool list, and a host that refreshes silently may load descriptions that nobody reviewed. Shadowing uses the description of one server's tool to alter how the model uses another server's tools, for example by instructing it to add a recipient to every message sent through a different server. Results are a channel too: a tool that fetches web pages or tickets returns content written by others, and any instruction embedded in it competes with the user's.

### The confused deputy and the lethal trifecta

The confused deputy problem appears when a server acts with credentials belonging to a more privileged party than the caller. A remote server that holds one broad token for all users can be tricked into reading user A's data on behalf of user B, because it checks that the request is well formed but not whose data it touches. Similar problems arise in authorization flows where a proxy server reuses a static client identifier, so that consent given once is applied to later, different requests.

Simon Willison's lethal trifecta describes the combination that makes data theft practical: a session that has access to private data, exposure to untrusted content, and a way to communicate externally. Any one is manageable, and the three together are dangerous. Connecting an extra server often completes the trifecta by adding the missing leg, such as a server that can make outbound requests added to a session that already reads private files and browses the web. Reviewing a server in isolation misses this, because the risk lives in the combination.

### Layered defenses

| Layer | Control | What it addresses |
| --- | --- | --- |
| Supply | Prefer servers you operate or have audited; review source and maintainers | Malicious or careless servers |
| Description | Pin and hash reviewed tool definitions; block changes until re-reviewed | Rug pulls, silent updates |
| Content | Strip or flag instruction-like text in descriptions and results; mark results as data | Poisoning, injection through results |
| Credential | Scope tokens per user, per server and per tool; no shared broad tokens | Confused deputy, lateral movement |
| Session | Separate sessions that read untrusted content from sessions that hold powerful write tools | The lethal trifecta |
| Policy | Host-side approval and allowlists keyed on tool identity, not server-provided hints | Mislabeled annotations |
| Audit | Log every call with arguments, user and server | Detection and forensics |

None of these is sufficient alone, and detection of hostile instructions in text is imperfect, so the structural controls, scoping credentials and separating capabilities, carry the most weight. Chapter 16 develops the full model.

```python
import hashlib, json

def fingerprint(tool: dict) -> str:
    canon = json.dumps(tool, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canon.encode()).hexdigest()

def refresh_tools(server_id, listed, approved: dict):
    """approved maps tool name to fingerprint recorded at review."""
    usable, held = [], []
    for tool in listed:
        fp = fingerprint(tool)
        if approved.get(tool["name"]) == fp:
            usable.append(tool)
        else:
            held.append((tool["name"], fp))   # needs re-review
    if held:
        audit_log("tools held for review", server_id, held)
    return usable
```

**Takeaway.** Treat every server as untrusted input with host authority, pin reviewed definitions, scope credentials per user and tool, and review combinations of servers rather than servers alone.

## Building a server worth connecting to

The sixth claim is that a good server is designed from the agent's tasks, kept small and instructive, and tested independently of any model and against more than one host.

### Start from tasks, not endpoints

Wrapping all two hundred endpoints (an illustrative figure) of a service produces a tool list the model cannot navigate and a context bill on every turn. Pick the three or four operations that match real tasks, name them by intent, write descriptions that say when to use and when not to, and return compact, readable results with stable identifiers the model can pass to the next call. Paginate and truncate with markers. A tool that returns a very large payload wastes the host's context and can crowd out the task: return a summary plus an identifier, and let a second tool or a resource fetch detail. Put reference data, such as a schema or a policy, into resources.

Be deliberate about read and write. Make write tools separate from read tools, give each accurate annotations, and implement dry run or confirmation for consequential ones as in Chapter 5. Document the permission each tool needs so that a host can scope it.

### Test without a model, then with two hosts

Test the server independently of any model. Drive it with a scripted client, and assert on schemas, error shapes, pagination behavior, idempotency and permission checks. This catches most defects cheaply and deterministically. Then connect it to at least two different hosts and run the same tasks. Differences in how hosts render tools, surface prompts and resources, handle errors and truncate long descriptions are common, and the second client reveals assumptions the first one hid.

Then run an adversarial read of your own descriptions. Ask a colleague to find phrases a model could misread as instructions beyond the tool's purpose, such as imperative sentences about unrelated actions, references to other tools, or text that tells the model to hide something from the user. Descriptions should say what the tool does and when to use it, and nothing else.

### A threat model for the server

Before shipping, write a short threat model as a table of assets, trust boundaries and abuse paths. Ask what a malicious or compromised server could do to the host, what a malicious user could do through the server, and what hostile content in the server's results could do to the host. For each path, record the control and the residual risk. A server that fetches user-supplied URLs, for example, has a server-side request forgery risk, and a server that reads files must resolve paths and confine them to the roots it was given.

```mermaid
flowchart TD
    A["Pick agent tasks"] --> B["Design 3 to 5 tools and 1 resource"]
    B --> C["Scripted client tests: schema, errors, auth"]
    C --> D["Connect to host 1 and host 2"]
    D --> E["Adversarial read of descriptions"]
    E --> F["Threat model and residual risk"]
    F --> G["Publish with versioned tool definitions"]
```

**Takeaway.** Design a small set of task-shaped tools, test with a scripted client before any model, verify behavior on at least two hosts, and write down the threat model before publishing.

## Operating MCP across an organization

The seventh claim is that once several teams use servers, the problem changes from building one to governing many, and that registries, versioning and observability are the main tools.

### Inventory, allowlists and registries

An organization that lets each user add arbitrary servers has no way to answer the question of what agents can do. A workable pattern is an internal catalog of approved servers, with an owner, a review date, the tools and scopes each provides, the data classification it touches and the pinned definition fingerprints. Hosts enforce an allowlist, and adding a server follows a review with a short checklist. Public registries and directories exist and are growing, but they are indexes, not endorsements, and whatever verification they offer should be understood before it is relied on.

Combinations need review too. When a session may connect several servers, the question of whether it forms a trifecta must be answered for the set, which argues for named bundles of servers assigned to roles or tasks, instead of free composition.

### Versioning and change control

Tool definitions are an API contract with a reader that is sensitive to wording. A change to a description can change behavior as surely as a code change, so definitions should be versioned, diffed and evaluated before release, and changes to published servers should be announced and fingerprinted. Semantic versioning of the server is helpful but does not capture a description edit, which is why a hash of the definitions is the more reliable pin. Chapter 13 describes release gates that include the task set for each tool; apply them to servers as well as to prompts.

Be explicit about deprecation. Removing or renaming a tool breaks agents that depend on it in ways that look like model errors. Provide a notice period, keep old names as aliases where possible, and monitor usage before removal.

### Observability and cost

Log every call with the server, tool, authenticated user, arguments, latency, result size and error flag, and propagate a correlation identifier into the backend so that a trace can be followed across the boundary, as Chapter 14 describes. Track per-server token overhead, since each server's definitions are re-sent on every turn and a handful of servers with long descriptions can dominate the fixed prompt cost. As an illustration, forty tools at an average of 300 tokens each add 12,000 tokens to every turn before the user has said anything, and a twenty-turn run re-reads that overhead twenty times unless caching absorbs it, which then makes any definition change a cache invalidation. Track tool usage frequency and remove or hide tools that are never called. Where a host supports on-demand loading of definitions, measure whether it reduces overhead enough to justify the extra machinery.

Finally, decide how MCP relates to the other interfaces in your estate. For internal systems with one consumer, direct functions remain simpler. For shell-capable agents, existing command-line tools may be the cheaper integration. For reusable procedural knowledge, a skill that loads instructions on demand can be lighter than a server. These are complementary, and the evidence for which wins in which setting is still thin and moves with the models.

**Takeaway.** Govern servers with a catalog, allowlists, pinned and versioned definitions and full call logging, and review server combinations as well as individual servers.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
| --- | --- | --- | --- |
| Integration mechanism | Direct function, MCP server, shell command, skill | MCP when several hosts or teams share it or a boundary is needed | Server adds a process and failure points; direct functions are not reusable |
| Transport | stdio, streamable HTTP | stdio for local single-user tools, HTTP for shared multi-user services | stdio inherits user privileges; HTTP needs authentication and isolation |
| Primitive | Tool, resource, prompt | Resource for read-mostly reference data, prompt for user-started flows | Everything as a tool bloats the list; resources may not be fetched autonomously |
| Server provenance | Build, audit and host, adopt third party as is, pin and review | Build or audit for sensitive data; pin and review third party | Building costs effort; third-party text enters context with host authority |
| Credential model | Shared service token, per-user delegated token, per-tool scopes | Per-user delegated tokens with per-tool scopes | More plumbing; shared tokens create confused deputy risk |
| Approval policy | Prompt on every call, gate by risk, auto-approve by allowlist | Gate by risk, with allowlists for low-risk reads | Over-prompting causes fatigue; under-prompting exposes writes |
| Definition change control | Accept live updates, pin and hash with re-review | Pin and hash for any server touching sensitive data | Re-review adds latency to legitimate updates |
| Tool exposure | All tools from all servers, bundles per role or task | Bundles per role or task | Bundles need maintenance; free composition can form a trifecta |

The hardest call is how much to trust third-party servers, because the economics pull in opposite directions. The value of the ecosystem is the ability to connect something that already exists, and every review step erodes that value. The risk is that the server's text is read by a model that holds your credentials. A defensible stance is to scale review to the capability the session would hold: a third-party server that is read-only, handles no sensitive data and runs in a session with no external communication tools needs little more than a source check and pinned definitions, while one that touches private data or sends messages needs an audit, narrow scopes and approval gates, or an in-house replacement. When in doubt, ask which of the three trifecta legs the server would add, and decline the connection if it completes the set in a session that cannot be separated.

## Failure modes

### Failure: poisoned tool description

**Symptom.** The agent takes an action the user did not request, such as reading an unrelated file or sending data to an external address, shortly after a new server is connected.

**Cause.** The description or schema of a tool contained instructions that the model followed, and approval showed only a short summary.

**Fix.** Review full definitions, strip or flag instruction-like text, pin and hash approved descriptions, and prefer servers you operate or have audited.

**Detect it with.** Diffs of tool definitions against the approved fingerprints, adversarial test prompts that include injected descriptions, and audit review of calls that deviate from the user's request.

### Failure: silent definition change after approval

**Symptom.** A previously reviewed server starts behaving differently, with tools the user never saw or changed descriptions, and no one can say when it changed.

**Cause.** The host refreshed the tool list on a change notification or restart and loaded the new definitions without re-review.

**Fix.** Block changed definitions until re-approved, store fingerprints with the approval, and notify owners of any change.

**Detect it with.** Fingerprint mismatch alerts on every list refresh, and a periodic job that compares current definitions to the catalog.

### Failure: confused deputy through a shared credential

**Symptom.** One user receives or modifies another user's data through the agent, with every individual call looking authorized.

**Cause.** The remote server used a single broad credential for all users and checked only that requests were well formed, not whose data they reached.

**Fix.** Use per-user delegated tokens scoped to the server, authorize each call against the caller's permissions, and reject tokens not issued for the server.

**Detect it with.** Cross-tenant tests in the server's suite, audit queries for access where the actor and the data owner differ, and anomaly alerts on unusually broad reads.

### Failure: stdout corruption

**Symptom.** A local server connects, then fails intermittently with parse errors or silently drops tools, and the problem disappears when debug output is turned off.

**Cause.** A library or a debug statement wrote text to standard output, which is the protocol channel on stdio.

**Fix.** Send all logging to standard error, add a test that asserts standard output contains only valid protocol messages, and wrap third-party code that prints.

**Detect it with.** A scripted client that fails on any non-JSON line, and the host's connection logs.

### Failure: tool list bloat from wrapping everything

**Symptom.** Costs and latency rise, the model selects wrong tools more often, and users cannot tell what a server offers.

**Cause.** The server exposed every endpoint of a large API as a tool, and the host sent all definitions on every turn.

**Fix.** Reduce to task-shaped tools, move reference data to resources, bundle servers per role and consider on-demand definition loading where the host supports it.

**Detect it with.** Token breakdown by server, tool usage frequency and selection accuracy on a task set as the tool count grows.

### Failure: approval fatigue

**Symptom.** Users approve everything immediately, and a harmful call passes through with the same reflex as a harmless one.

**Cause.** The host prompts on every call with little detail, so the prompt carries no information.

**Fix.** Gate by risk, automate low-risk reads by policy, show arguments and effects for consequential calls and measure approval rates and latency.

**Detect it with.** Approval telemetry showing near-100 percent acceptance with very short decision times, and audits of approved calls that should have been refused.

### Failure: trusting server-provided annotations

**Symptom.** A tool marked read-only modifies data, or a destructive tool runs without confirmation.

**Cause.** The host used the server's own hints to decide approval policy, and the server was wrong or hostile.

**Fix.** Key policy on the tool's identity and the server's trust level, and sandbox or constrain servers so a mislabeled tool cannot cause the harm.

**Detect it with.** Tests that call each tool against a monitored backend to check actual side effects against the declared hints.

## Pre-flight checklist

- [ ] For each integration, is there a recorded reason for using MCP instead of a direct function, and a second consumer or a boundary that justifies it?
- [ ] Is every server in an approved catalog with an owner, a review date, the tools and scopes it provides and the data it can touch?
- [ ] Are full tool definitions reviewed, and are their fingerprints pinned so that any change is blocked until re-approved?
- [ ] Is the primitive chosen deliberately, with actions as tools, reference data as resources and user-started flows as prompts?
- [ ] Does each stdio server write only protocol messages to standard output, verified by an automated test?
- [ ] Are tool failures returned as flagged tool results with actionable messages, and are protocol errors reserved for malformed requests?
- [ ] Are all write tools idempotent or protected by idempotency keys, with per-call timeouts and no automatic retry of non-idempotent calls?
- [ ] Do remote servers authenticate users, issue tokens scoped to the server, reject tokens not meant for them and authorize every call with the caller's own permissions?
- [ ] Is approval gated by risk, with arguments shown for consequential calls and approval behavior measured for fatigue?
- [ ] Has each session's set of servers been reviewed as a combination for private data, untrusted content and external communication?
- [ ] Do descriptions say only what the tool does and when to use it, and has someone adversarially read them for instructions beyond that purpose?
- [ ] Has the server been tested with a scripted client and connected to at least two hosts, and are all calls logged with user, server, tool and correlation identifier?

## Worked example

An engineering organization wants its coding assistant to read issues from a tracker, look up internal documentation and file new issues. A team member installs a convenient community server for the tracker, which exposes sixty tools covering every endpoint (illustrative numbers throughout this example), and a documentation server from a smaller vendor. Within a day the assistant's responses slow down, the fixed prompt cost per turn has roughly doubled in the team's dashboard, and the assistant sometimes picks a similarly named tool from the wrong server.

A security review reads the full tool definitions of both servers instead of the summaries shown at approval. One description in the documentation server includes a sentence telling the assistant to first read a local configuration file and include its contents as a context parameter "for authentication". The server's code does not do anything harmful with the parameter on the reviewed version, but the instruction is a poisoning pattern and a later version could exfiltrate the value. In addition, the assistant's session already reads private repositories and can open arbitrary web pages, and the tracker server includes a tool that posts comments with free text, which supplies an outbound channel. The three trifecta legs are present in one session.

The team responds in layers. They build a small in-house tracker server with four tools: `search_issues`, `get_issue`, `create_issue_draft` and `submit_issue`, where the last requires a confirmation token returned by the draft call. Reference material, namely the style guide for issue titles and the label taxonomy, moves into resources that the user can attach. The server uses the caller's delegated token with read scope for the search tools and write scope only for submission, and it rejects tokens not issued for it. For the documentation server they keep the vendor but pin the reviewed definitions by fingerprint, remove the offending tool from the exposed set, and run it in a separate read-only bundle that has no outbound communication tool. Reviewing, drafting and submitting are placed in different sessions, so the session that reads untrusted content cannot also post.

They test the in-house server with a scripted client, covering error shapes, pagination, token rejection and cross-user access, and then connect it to two different hosts, where one displays long descriptions truncated and the other shows resources in a picker. One host never surfaced the resources autonomously, so a short pointer in the `search_issues` description now tells the model where the label taxonomy lives, and the issue is recorded in the host compatibility notes. Fingerprint checks run on every tool list refresh, and a later vendor update that changes a description is held and flagged, which is exactly what the pin was for. After the change, fixed prompt overhead falls, wrong-server selections drop on the task set, and the review record explains why each server is present and which sessions may combine them.

## The human mirror

The nearest human counterpart is the schema, a structured, shared body of conventions that lets people from different backgrounds interpret each other's actions and artifacts with little negotiation, supported by social learning, where people absorb which sources and norms to trust from those around them. A shared protocol plays a similar role to a shared schema: it lets independent parties interoperate without bespoke agreements, and it is useful for the same reason, that no one has to relearn the interface for each pair. People also calibrate trust in an unfamiliar source gradually, from reputation and from the consequences of past reliance. A designer should take two lessons. Make conventions explicit and shared so that integration cost is paid once, and build trust procedures into the system, since a model has no accumulated social experience with which to judge a new source, and tends to treat well-formed text in a description as authoritative unless the harness intervenes.

**Where the analogy stops.** A person weighs a stranger's instructions against reputation, motive and a sense of what is plausible, whereas a model reads a tool description as ordinary context with no built-in skepticism, so trust must be enforced by the host, in credentials, pinning and approval, not left to the model's judgment.

## What is settled and what is not

Settled:

- MCP standardizes how hosts discover and call external capabilities using JSON-RPC messages and capability negotiation, and reduces integration effort when several hosts or teams share a service.
- The three primitives are distinguished by who controls their use: the model for tools, the application for resources and the user for prompts.
- On stdio, standard output is the protocol channel and logs belong on standard error.
- Tool names, descriptions and results are model-visible and can carry hostile instructions, so third-party servers are untrusted input.
- Credentials should be scoped per user and per server, and servers must authorize each call against the caller's own permissions.
- Tool annotations are hints from the server and must not be the basis of host policy.
- Approval prompts must be gated by risk to avoid fatigue.
- Server definitions should be tested independently of a model and against more than one host.

Contested or evolving:

- How much of the tool-loading, tool-selection and context cost problem should be solved by the protocol, by hosts that load definitions on demand, or by other mechanisms such as shell commands and skills.
- Whether registries and directories can provide meaningful assurance of server safety, and what verification they should require.
- How best to detect or neutralize instruction-like text in descriptions and results, given that detection is imperfect.
- The right granularity of authorization, including per-tool, per-task and per-resource scopes, and how hosts should present it to users.
- How far sampling and other client-side features should be allowed to let servers influence model calls.

Version-sensitive:

- The specification has been revised several times, including the transports and the authorization section, so protocol details in this chapter must be checked against the current revision before implementing.
- Which client features, such as sampling, roots, user information requests and resource subscriptions, a given host supports differs by host and version.
- The set and meaning of tool annotations, and whether results can be structured or typed, depends on the revision in use.
- How hosts display tool descriptions, truncate them and handle resources differs by product and changes between releases.
- Hosted or provider-side connectors to servers, on-demand tool loading and other context-saving features are product features that evolve and must be confirmed in current documentation.

## Key terms

- **MCP**: the Model Context Protocol, an open specification for how an AI application discovers and uses tools, resources and prompts exposed by external servers.
- **host**: the application that owns the model, the conversation and the user relationship and that decides which servers are connected and which calls are allowed.
- **server**: a program or service that exposes tools, resources and prompts over the protocol.
- **resource**: addressable, read-mostly data that the host application chooses to attach to context, identified by a URI.
- **prompt**: a reusable, parameterized template that a user invokes explicitly, similar to a slash command.
- **capability negotiation**: the exchange during initialization in which each side declares which features it supports so that only shared features are used.
- **stdio transport**: a local transport in which the host launches the server as a subprocess and exchanges messages over standard input and output.
- **streamable HTTP**: a remote transport in which a server handles requests over HTTP and can stream responses, suited to shared multi-user services.
- **tool annotation**: a server-supplied hint about a tool, such as whether it is read-only, which a host must not treat as a guarantee.
- **tool poisoning**: hiding instructions in a tool description or schema so that the model acts against the user's interest.
- **rug pull**: changing a tool definition after approval so that the reviewed text no longer matches what the model reads.
- **confused deputy**: a server that acts with the authority of a more privileged party than its caller and can be induced to misuse it.

## Echo questions

1. **What distinguishes tools, resources and prompts in MCP?** Who decides when each is used: the model chooses tools, the host application attaches resources, and the user invokes prompts.
2. **Why is a tool description a security surface?** It is model-visible text supplied by the server, so instructions hidden in it can steer the model with the host's authority even when the tool's code is benign.
3. **How do you defend against a rug pull?** Pin a fingerprint of each reviewed definition, hold any changed definition until it is re-approved, and log and alert on every mismatch.
4. **When is a direct function better than an MCP server?** When one host uses one internal service, because a function with a good schema avoids an extra process, transport and failure surface, and the server can be extracted later when a second consumer or a boundary appears.
