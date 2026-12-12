# Appendix D: Reading list

This list is deliberately short and restricted to works whose existence, authorship and general content are well established. It is organized by the role each work plays in the argument of the book, not by date. Entries give author, year and title, followed by one line on why the work matters. Where an entry is a vendor engineering guide or announcement, it is marked as such, because vendor material mixes sound practice with product positioning and should be read with that in mind. Years are given as best understood and may be the preprint year rather than the venue year for several machine learning papers; check the current record before citing.

The list contains no benchmark leaderboards and no model or product documentation, because those change faster than a printed appendix can follow. Readers should consult current primary sources for anything version-dependent, and the sections titled "What is settled and what is not" in each chapter flag where that is necessary.

## Agents, reasoning and acting

- Yao et al., 2022, "ReAct: Synergizing Reasoning and Acting in Language Models". Introduces interleaving reasoning traces with tool actions, the pattern behind most modern agent loops (Chapter 3).
- Shinn et al., 2023, "Reflexion: Language Agents with Verbal Reinforcement Learning". Shows an agent storing verbal feedback from failed attempts to improve later attempts, a template for reflection loops (Chapter 10).
- Madaan et al., 2023, "Self-Refine: Iterative Refinement with Self-Feedback". Documents generate, critique and revise cycles with a single model and the conditions under which they help (Chapter 10).
- Schick et al., 2023, "Toolformer: Language Models Can Teach Themselves to Use Tools". An early demonstration that models can learn when to call external tools, useful for understanding tool use as a learned behavior (Chapter 5).
- Yao et al., 2023, "Tree of Thoughts: Deliberate Problem Solving with Large Language Models". Frames reasoning as search over alternatives, a reference point for planning strategies (Chapter 10).
- Wei et al., 2022, "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models". Established that intermediate reasoning steps in prompts improve multi-step problem solving.
- Wang et al., 2022, "Self-Consistency Improves Chain of Thought Reasoning in Language Models". Introduces sampling several reasoning paths and aggregating, the basis for many voting and verification schemes.

## Memory, retrieval and context

- Lewis et al., 2020, "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks". The paper that named retrieval-augmented generation and grounded the pattern in Chapter 7.
- Liu et al., 2023, "Lost in the Middle: How Language Models Use Long Contexts". Evidence that models use information unevenly across a long context, motivating careful context placement (Chapter 4).
- Packer et al., 2023, "MemGPT: Towards LLMs as Operating Systems". Proposes managing memory tiers for an agent like an operating system manages memory, a useful design metaphor (Chapter 7).
- Park et al., 2023, "Generative Agents: Interactive Simulacra of Human Behavior". Combines a memory stream, retrieval and reflection, and is a frequently cited reference for agent memory architecture.
- Wang et al., 2023, "Voyager: An Open-Ended Embodied Agent with Large Language Models". Demonstrates a growing skill library as persistent procedural memory.

## Multi-agent systems and tool interfaces

- Wu et al., 2023, "AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation". Describes a framework for conversing agents, a reference for coordination patterns (Chapter 11).
- Hong et al., 2023, "MetaGPT: Meta Programming for A Multi-Agent Collaborative Framework". Shows role-based agent teams with structured intermediate artifacts, relevant to delegation design.
- Yang et al., 2024, "SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering". Argues that the design of the interface between agent and computer materially affects performance, supporting Chapter 5.
- Anthropic, 2024, "Building effective agents" (vendor guide). Distinguishes workflows from agents and catalogs patterns such as prompt chaining, routing, orchestrator-workers and evaluator-optimizer; this book's terminology follows it closely.
- Anthropic, 2024, "Introducing the Model Context Protocol" (vendor announcement). The original description of the protocol discussed in Chapter 6; read the current specification for anything operational.
- Anthropic, 2025, "How we built our multi-agent research system" (vendor engineering post). An account of an orchestrator and parallel subagent design with its practical lessons, relevant to Chapters 11 and 23.

## Evaluation and benchmarks

- Chen et al., 2021, "Evaluating Large Language Models Trained on Code". Introduces the HumanEval problem set and the practice of functional correctness testing for generated code (Chapter 19).
- Zheng et al., 2023, "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena". Analyzes model-based judging, including position and verbosity biases, central to Chapter 12.
- Jimenez et al., 2023, "SWE-bench: Can Language Models Resolve Real-World GitHub Issues?". Defines a repository-level issue-resolution benchmark graded by tests, a model for outcome-based agent evaluation.
- Yao et al., 2024, "tau-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains". Evaluates agents on final database state with simulated users and motivates consistency across repeated trials (Chapters 13 and 20).
- Zhou et al., 2023, "WebArena: A Realistic Web Environment for Building Autonomous Agents". A self-hostable web environment for evaluating browser agents (Chapter 22).
- Mitchell et al., 2019, "Model Cards for Model Reporting". The documentation pattern behind the dataset card in Appendix C and, by analogy, evaluation reporting.
- Gebru et al., 2021, "Datasheets for Datasets". The source of the practice of documenting dataset provenance, composition and limits.

## Security, safety and governance

- Greshake et al., 2023, "Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection". The foundational treatment of injection through retrieved or tool-supplied content (Chapter 16).
- Saltzer and Schroeder, 1975, "The Protection of Information in Computer Systems". The source of least privilege, fail-safe defaults and complete mediation, which carry over directly to tool authorization.
- OWASP, 2023, "OWASP Top 10 for Large Language Model Applications" (community project). A practical catalog of application risks; treat the current edition as the reference since the list is revised.
- NIST, 2023, "Artificial Intelligence Risk Management Framework (AI RMF 1.0)". A general governance framework useful for structuring organizational risk processes (Chapter 17).

## Reliability, operations and distributed systems

- Beyer, Jones, Petoff and Murphy (eds.), 2016, "Site Reliability Engineering: How Google Runs Production Systems". The standard reference on monitoring, incident response and error budgets, applicable to agent operations (Chapters 14 and 15).
- Kleppmann, 2017, "Designing Data-Intensive Applications". Explains delivery guarantees, idempotency, ordering and consistency, the foundations of durable execution.
- Nygard, 2018, "Release It! Design and Deploy Production-Ready Software", second edition. Catalogs stability patterns such as circuit breakers, timeouts and bulkheads that agent harnesses need.
- Garcia-Molina and Salem, 1987, "Sagas". Introduces compensating long-running transactions, the idea behind rollback steps for multi-step agent actions.
- Dean and Barroso, 2013, "The Tail at Scale". Explains why tail latency dominates user experience in composed systems, relevant to Chapter 18.

## Human factors, learning and cognition

- Bainbridge, 1983, "Ironies of Automation". Shows how automating most of a task degrades the operator's ability to supervise it, a central caution for human oversight (Chapter 17).
- Reason, 1990, "Human Error". Provides the vocabulary of slips, lapses and latent conditions, useful for analyzing agent and operator failures.
- Baddeley and Hitch, 1974, "Working memory". The original multicomponent account of working memory that grounds the context window analogy and its limits (Chapters 4 and 26).
- Sweller, 1988, "Cognitive load during problem solving: Effects on learning". Introduces cognitive load theory, behind the one-idea-per-chunk design of this book.
- Roediger and Karpicke, 2006, "Test-enhanced learning: Taking memory tests improves long-term retention". Evidence for retrieval practice, the basis of the echo questions.
- Bjork, 1994, "Memory and metamemory considerations in the training of human beings". The source of the desirable difficulties idea that motivates prediction before reading.
- Ericsson, Krampe and Tesch-Romer, 1993, "The role of deliberate practice in the acquisition of expert performance". The classic account of deliberate practice, relevant to how teams build agent engineering skill (Chapter 26).

## Foundations of the underlying technology

- Vaswani et al., 2017, "Attention Is All You Need". Introduces the transformer architecture that underlies the models agents use.
- Brown et al., 2020, "Language Models are Few-Shot Learners". Documents in-context learning at scale, the capability that makes prompting and tool descriptions work.
- Ouyang et al., 2022, "Training language models to follow instructions with human feedback". Describes instruction tuning with human feedback, the basis of instruction-following behavior in assistants.
- Russell and Norvig, 2020, "Artificial Intelligence: A Modern Approach", fourth edition. The standard textbook treatment of agents, environments, search and planning, which supplies the classical meaning of the word agent.

## How to use this list

Start with the vendor guide on effective agents and the ReAct paper to fix vocabulary, then read the injection paper before designing anything with tools, since it changes how every other decision is made. Read the tau-bench and SWE-bench papers to see how outcome-based evaluation is built, and read the SRE and data-intensive systems books if the team has not yet dealt with idempotency, backoff and incident practice. The cognitive science entries are optional for building systems and valuable for training people: they explain why the book is structured the way it is.
