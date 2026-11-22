## In one minute

- Uber adopted microservices around 2012 to 2013 to escape monolith pain, and it worked: independent deployments, clear ownership, team autonomy.
- But at about **2,200 critical microservices**, new problems appeared: finding the root cause of failures, changes needing to touch dozens of services, teams modifying each other's services, unclear dependencies.
- **DOMA (Domain-Oriented Microservice Architecture)** adds structure on top: group services into **domains**, put domains into **layers** with strict dependency rules, give each domain a single **gateway**, and provide **extension points** so other teams don't modify a domain's core.

## Why microservices first

Uber's early monoliths had: risky, expensive deployments; poor separation of concerns; and teams blocked on each other. Microservices brought:

- **System reliability**: a regression in one service doesn't bring everything down.
- **Separation of concerns** and **clear ownership**.
- **Autonomous execution**: teams deploy at their own pace.

The post states Uber couldn't have reached its scale and execution speed without microservices.

## The new problems at thousands of services

- **Complexity**: understanding a request means tracing it through many services. The post shows a dependency graph so dense it's unreadable.
- **Feature work touches many services**: one product change could require changes across many teams.
- **Ownership erodes**: teams write code inside other teams' services, modify their data models, even deploy on their behalf.
- **Debugging and migrations** become slow and painful.

> **Key idea:** Microservices solve monolith coupling, but at large scale you need **architecture between services** too, or you get a tangled network.

## DOMA's core ideas

### 1. Domains
A **domain** is a collection of one or more microservices tied to a logical business capability (e.g. Rider, Driver, Payments, Maps). Some domains have tens of services, some just one. Services are grouped by **what they do**, not by team org chart.

### 2. Layers
Domains are organised into layers, where a layer may depend only on layers **below** it:

1. **Infrastructure**: functionality any engineering organisation could use (storage, networking).
2. **Business**: functionality Uber as a company uses, not specific to one product line.
3. **Product**: functionality for a specific line of business (Rides, Eats, Freight), independent of the app.
4. **Presentation**: features that map to the consumer-facing apps.
5. **Edge**: safely exposing Uber's services to the outside world (including mobile-aware logic).

Layers define **blast radius** (lower layers affect more of the company) and make dependencies predictable.

### 3. Gateways
Each domain exposes a **single entry point**, its gateway API. Other domains call the gateway, not the domain's internal services. Internals can be refactored, split or merged without affecting callers.

### 4. Extensions
Instead of other teams adding code inside a domain's services, domains provide **extension points**:

- **Logic extensions**: plug-in interfaces (e.g. a provider pattern) where other teams register custom behaviour.
- **Data extensions**: a way to attach extra data (e.g. Protobuf `Any`-style fields) to a domain's models without changing the core schema.

## Benefits Uber reported

- **Simpler platform integration**: fewer touch points for new features.
- **Faster onboarding** of new product lines.
- **Clearer ownership** and reduced coordination.
- Easier **migrations** (behind a gateway).

## Advice from the post

- **Don't adopt microservices too early.** For small organisations, a well-modularised monolith may be better.
- DOMA is most valuable for **large organisations** with many teams and services.
- Introduce it **incrementally**: define domains and gateways for new work first.

## Lessons

1. **Group services into domains** with one owner and one entry point.
2. **Layer domains** and only allow downward dependencies.
3. **Gateways hide internals**, so you can refactor behind them.
4. **Extension points** instead of cross-team code changes.
5. **Architecture is needed between services**, not only inside them.

## Use it in your Spring Boot services

1. **Domain gateway services**: expose one well-designed API per domain (REST/gRPC); internal services are private (network policies or internal-only ingress).
2. **Dependency rules**: document layers and enforce them in design reviews, service-mesh authorization policies, or dependency checks in CI.
3. **Extension via events or SPI**: let other teams react to domain events (Kafka) or register strategies through well-defined interfaces rather than editing your service.
4. **Contract tests** (Spring Cloud Contract, Pact) on gateway APIs so internals can change safely.

## Interview angle

**Q: What problems appear when a company has thousands of microservices?**
Tangled dependency graphs, features needing changes across many services, eroding ownership, and hard debugging and migrations.

**Q: How does DOMA address them?**
Groups services into domains with single gateways, organises domains into layers with downward-only dependencies, and offers extension points so teams don't modify each other's services.
