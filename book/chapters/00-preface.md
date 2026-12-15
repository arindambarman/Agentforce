# Preface: how to use this book

## Who this book is for

This book is written for people who will design, build, review or govern agentic applications: software engineers and architects, security and risk leads, product owners and the executives who sponsor them. It assumes familiarity with distributed systems, APIs and the basics of calling a language model. It does not teach programming, and it does not try to persuade anyone that agents are the future. Its premise is narrower and more practical. Systems in which a language model uses tools in a loop and decides its own control flow are already being deployed, they fail in patterned ways, and the people responsible for them need a coherent body of engineering knowledge, stated with its limits.

The tone is that of a senior practitioner speaking to peers. Where practice is settled, the text says so and moves on. Where evidence is thin, the text says that as well, and avoids filling the gap with confident language. Readers will not find benchmark tables, price comparisons or product tutorials. Those age within months and would make the book wrong in ways that are hard to see. They will find mechanisms, trade-offs, failure modes and review questions, which age far more slowly.

A word on vocabulary, since the field is loose with it. In this book an agent is a language model using tools in a loop and deciding its own control flow to reach a goal. A workflow is a set of predefined code paths that call a model. The harness is the code and configuration around the model that runs the loop. A trajectory is the sequence of model and tool steps in a run. These definitions are used consistently, and Chapter 1 argues for them.

## The approach behind the chapters

Every chapter from 1 to 26 follows one scaffold, drawn from research on how people learn complex material. The scaffold is not decoration. It exists because a book that experts must absorb and then apply under pressure should be built so that the material sticks and can be used.

A chapter begins with a short prediction prompt, two questions that the reader answers from experience before reading on. Attempting an answer first, even a wrong one, primes attention and exposes what the reader already believes. The chapter then states why the topic matters and what it will let the reader do, followed by four to seven core sections. Each core section opens with a one-sentence claim, develops the mechanics in small chunks that each carry one idea, gives a concrete example or number where one is known, and ends with a one-line takeaway. Diagrams appear where a picture carries structure better than prose, and at least two appear in every chapter.

After the core sections comes a table of design decisions and trade-offs, with the options, when to choose each and what each costs. Then a failure-case clinic follows, in which each failure is described by its symptom, cause, fix and the means of detecting it. A pre-flight checklist turns the chapter into verifiable yes or no questions. A worked example traces one realistic scenario end to end, including what went wrong and what changed.

Each chapter also carries a box called the human mirror. It ties one idea to how people learn or think, naming the relevant concept from cognitive science, such as working memory, retrieval practice or cognitive load, and says what a designer should take from it. Every mirror ends with an explicit statement of where the analogy stops. This is a discipline as much as a teaching device. Agents do not have neurons, feelings, understanding or sleep, and analogies to human cognition are used here as design heuristics, not as claims about what models are. Chapter 26 gathers the idea in one place and examines how people learn to build agents.

The final sections are an evidence statement and a review aid. The section titled what is settled and what is not separates broadly agreed practice from contested questions and from claims that depend on current models or products, which the reader must re-verify. Key terms feed a generated glossary. Four echo questions, each with a short answer, are meant for spaced review: revisiting them after one, three, seven and fourteen days is far more effective for retention than rereading the chapter.

## How the book is organized

Part I, Foundations, defines the agent, maps the components of an agent system, dissects the loop and treats context engineering. Part II, Interfaces and knowledge, covers tool design, the Model Context Protocol and interoperability, memory and retrieval, and structured outputs and error recovery. Part III, Architectures, covers workflow patterns, planning and reflection, and multi-agent systems.

Part IV, Quality, safety and operation, is the longest and in many organizations the most neglected. It covers evaluation in two chapters, observability, reliability and durable execution, security, human oversight and governance, and cost and latency. Part V, Applications, applies the earlier material to coding agents, customer service and CRM agents, data analyst agents, computer-use agents, deep research agents and voice and ambient agents. Part VI, Practice, addresses organization and rollout, how people learn to build agents, and eight worked solutions that cross-reference the chapters.

Two appendices are written by hand: an evaluation starter kit with templates for cases, rubrics, release gates and trajectory review, and an annotated reading list restricted to works whose existence and content are well established. A glossary and a consolidated set of checklists are generated by script from the chapters themselves, so they stay consistent with the text.

The book can be read front to back, and the Parts are ordered so that later chapters build on earlier ones. Readers with specific responsibilities will find that a subset of chapters serves them, and a reading map at the end of this preface suggests one.

## The field-guide layer: appendices and tools

The chapters teach; the back of the book is for doing. Appendix C is an evaluation starter kit. Appendix E is an architecture decision guide with a simplicity ladder and ten decision tables. Appendix F gives twelve reference architectures with diagrams and control points. Appendix G holds copy-ready templates and worksheets. Appendix H is a code cookbook of twenty provider-neutral recipes, each tested against a fake model. Appendix I collects fourteen composite case files in incident form. Appendix J lists myths, rules of thumb with their failure conditions, and eighty review questions. Appendix K is a maturity model with a self-assessment and 90-day roadmaps.

Every chapter also has a scenario lab in the reader: a realistic composite situation, three decisions, four meters (quality, safety, efficiency, trust) and a before-and-after flow of the consequences. The scenarios are composites, not reports of real events, and their numbers are illustrative.

Each chapter opens with a field card that compresses it to rules, questions, red flags and misuses. In the reader, the architecture chooser, failure library, review queue, readiness assessment and cost model turn the same material into tools. When something is already going wrong, start with the failure library; when starting a project, start with the chooser and Appendix E.

## How to review a system with this book

The checklists are the part of the book most likely to be used in meetings. Each chapter's pre-flight checklist consists of eight to twelve questions, each of which can be answered yes or no by pointing at evidence: a document, a test, a trace, a configuration. They are written for an expert reviewer who is not the system's author, so that review does not depend on the builder's confidence.

A workable review proceeds in four passes. The first pass is classification. Using Chapter 1, list the decisions the model makes and place the system on the autonomy ladder. If the team cannot produce this list, the review has already found its first finding. The second pass is the component map of Chapter 2: for each property that must hold, name the component that enforces it, and reject any answer that is the prompt. The third pass walks the checklists that match the system's risk: the security, oversight and reliability checklists for anything with write or external-effect tools, the evaluation checklists for anything that will be changed after launch, and the cost checklist for anything with volume. The fourth pass examines the evidence: ask for the current measured success rate with its sample size, the largest observed cost per run, a trace of a failed run and the record of the last incident.

Findings should be recorded with the checklist item they violate and the evidence requested. A checklist item answered with an anecdote is an open finding. A system that passes every item is not thereby safe, since checklists capture known failure modes and the field is young. They raise the floor, and they make disagreement specific.

The failure-case clinics serve a second purpose. When an incident occurs, the symptom lines are a fast index: find the entry whose symptom matches, read the likely cause, and use the detection line to confirm before changing anything. Several clinics deliberately describe failures that look like model weaknesses and turn out to be harness defects, because misattribution is among the costliest habits in the field.

## The honest status of the field

Agentic applications are young engineering. The vocabulary is unsettled, the products change quickly, and the evidence base is thinner than the volume of discussion suggests. Several statements are worth making plainly.

First, much of what is known is craft knowledge: patterns that practitioners report working and failure modes that recur across teams. Some of it has been studied in controlled settings, and much has not. The book distinguishes these cases where it can, and where it cannot, it says the evidence is thin.

Second, model capabilities move. A design constraint that was binding for one model generation may disappear in the next, and capability gains can also make previously safe designs unsafe by granting more autonomy than the surrounding controls were built for. For this reason the book refuses to name model versions or price points, and each chapter lists version-sensitive claims separately. Readers should treat that list as a set of items to re-verify against current documentation and against their own measurements.

Third, standards and protocols are still forming. Interoperability protocols exist and are being adopted, but their details, security models and governance continue to evolve. The chapters explain the underlying problems and the stable ideas, and flag where specifics need checking.

Fourth, evaluation is harder than it looks, and most teams underinvest in it. A system whose success rate nobody has measured is a system whose quality nobody knows, and a demonstration is not a measurement. Chapters 12 and 13 are placed where they are because quality work should begin early and continue.

Fifth, the security properties of systems that mix instructions and data in one channel are not fully solved. Mitigation is possible and layered defenses help, but no known technique removes prompt injection as a class. A responsible design assumes it will occur and limits what it can achieve. The same candor applies to claims about reasoning, planning and reliability: demonstrations of impressive behavior say little about the rate of rare failures.

None of this is a counsel of despair. Many agentic applications deliver real value today, usually where the task is verifiable, the blast radius is bounded and the controls match the autonomy. The aim of this book is to help readers build and operate that kind of system, and to recognize quickly when a proposal is not that kind.

## A reading map by role

- Architect: Chapters 1 to 4 for foundations, then 9 to 11 for architectures, 15 for durable execution and 27 for worked solutions.
- Engineer: Chapters 2 to 8 for the loop, context, tools and structured outputs, then 12 to 14 for evaluation and observability, and the chapter for the relevant application in Part V.
- Security lead: Chapter 2 for the component map, then 5, 6 and 16 for tools, protocols and threats, followed by 17 for oversight and 14 for traces.
- Product owner: Chapters 1, 9 and 12, then 17, 18 and the relevant application chapter, closing with 25 on rollout and value.
- Executive: this preface, Chapter 1 for the decision framework, Chapters 17 and 25 for governance and organization, and the solution summaries in Chapter 27.

Whatever the role, the best first move is the same: take one system the reader's organization is considering or already runs, and apply the four review passes described above before reading further. The gaps found will determine which chapters matter most.
