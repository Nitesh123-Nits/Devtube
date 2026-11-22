## In one minute

- James Lewis and Martin Fowler's 2014 article defined **microservices**: an application built as a **suite of small services**, each running in its own process, communicating through lightweight mechanisms (often HTTP APIs), built around **business capabilities**, **independently deployable**, with **decentralised** data and governance.
- They describe **nine common characteristics** rather than a strict definition.
- They also warn: microservices bring **distributed-system costs**, and need mature automation and a "design for failure" mindset.

## The definition

> The microservice architectural style is an approach to developing a single application as a suite of small services, each running in its own process and communicating with lightweight mechanisms, built around business capabilities and independently deployable by fully automated deployment machinery.

Contrast with a **monolith**: one deployable unit, where any change means rebuilding and redeploying everything, and scaling means scaling the whole application.

## The nine characteristics

### 1. Componentization via services
Components are **services** (out-of-process) rather than libraries (in-process). Services are **independently deployable**, and their interfaces are explicit, making boundaries harder to violate. The cost: remote calls are slower and can fail.

### 2. Organized around business capabilities
Teams and services align with **business capabilities** (orders, shipping, billing), not technical layers (UI team, DB team). This follows **Conway's Law**: systems mirror the communication structure of the organisations that build them, so design teams to get the architecture you want.

### 3. Products, not projects
A team **owns a service for its whole life** ("you build it, you run it", as Amazon puts it), not a project handed to operations at the end.

### 4. Smart endpoints and dumb pipes
Put the business logic **in the services**, and keep communication simple (REST over HTTP, lightweight messaging). Avoid heavy middleware like an **Enterprise Service Bus** full of routing, transformation and business rules.

### 5. Decentralized governance
Teams choose the right tool for the job: languages, frameworks and databases, within reason. Shared standards emerge from useful tools and patterns (often open-sourced internally), not mandates.

### 6. Decentralized data management
Each service **owns its data** and database (**polyglot persistence**). No shared database integration. Consequence: you can't use distributed transactions easily; you accept **eventual consistency** and use compensating actions.

### 7. Infrastructure automation
Continuous integration, continuous delivery and automated infrastructure are essential: many services means many deployments, which is impossible manually.

### 8. Design for failure
Any service call can fail. Services must tolerate failures of their dependencies, and teams need **real-time monitoring** of both technical metrics and business metrics, plus practices like chaos testing (Netflix's Simian Army is cited).

### 9. Evolutionary design
Services make it easier to replace parts of the system. Design boundaries around what changes together; expect to rewrite or retire services rather than evolve them forever.

> **Key idea:** Microservices are about **independent deployability and ownership around business capabilities**, not about service size.

## The warnings

- The article stresses that microservices aren't automatically better; whether they're the future was still unknown.
- **Distribution costs**: remote calls, latency, partial failure, eventual consistency, operational complexity.
- **Getting boundaries wrong** is costly: moving responsibilities between services is much harder than moving code inside a monolith.
- A related Fowler piece, "MonolithFirst", argues most successful microservice systems started as monoliths and were split once the domain was understood.

## Lessons

1. **Align services with business capabilities** and teams (Conway's Law).
2. **Each service owns its data**; integrate through APIs and events, not shared tables.
3. **Keep the pipes dumb**; logic belongs in services.
4. **Automation and monitoring are prerequisites**, not nice-to-haves.
5. **Design for failure** from day one.
6. **Microservices are a trade-off**; start with a modular monolith if the domain isn't clear yet.

## Use it in your Spring Boot services

1. **One service, one database schema**; no other service reads its tables directly.
2. **Integrate via REST/gRPC for queries and Kafka events for state changes**; use the outbox pattern for reliable publishing.
3. **Sagas** (orchestrated or choreographed) instead of distributed transactions, with compensating actions.
4. **Platform basics first**: CI/CD pipelines, containerisation, centralised logging and tracing (OpenTelemetry), health checks, and resilience patterns (Resilience4j) before splitting further.
5. **Spring Cloud** pieces where they help: Gateway, Config, OpenFeign, CircuitBreaker.

## Interview angle

**Q: What defines a microservice architecture?**
Independently deployable services organised around business capabilities, each owning its data, communicating through lightweight mechanisms, with decentralised governance, heavy automation and a design-for-failure mindset.

**Q: What does "smart endpoints and dumb pipes" mean?**
Business logic lives in the services; the communication layer (HTTP, simple message brokers) just moves messages, unlike an ESB that contains routing and business rules.
