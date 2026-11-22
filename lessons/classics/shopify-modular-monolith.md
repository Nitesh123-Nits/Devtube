## In one minute

- Shopify's core is one of the largest **Ruby on Rails monoliths** in the world. As hundreds of developers worked in it, it became hard to change: code was entangled and changes had unexpected side effects.
- Instead of splitting into **microservices**, they chose a **modular monolith**: keep **one deployable app**, but reorganise the code into **components by business domain**, with **clear public interfaces** and **enforced boundaries**.
- The goal: the developer productivity and isolation people want from microservices, **without** the operational and network complexity.

## Monolith vs microservices: the trade-off they weighed

**Monolith benefits:** one codebase to search and refactor, one deployment, one test suite, no network calls between parts, simple local development, easy cross-cutting changes.

**Monolith problems at scale:** low **cohesion** and high **coupling**. Code for one domain spreads across the app; a change in one place breaks something unrelated; ownership is unclear; onboarding is slow.

**Microservices fix coupling** by forcing boundaries through the network, but add **distributed-system costs**: network latency and failures, data consistency across services, deployment orchestration, observability and debugging across services, versioning APIs.

> **Key idea:** What developers usually need is **boundaries**, not **networks**. A modular monolith gives you boundaries without paying network costs.

## What they did

### 1. Reorganise by domain, not by technical layer

Rails apps are traditionally organised by **layer**: `models/`, `controllers/`, `views/`. Shopify reorganised code into **components** by **business domain**, such as orders, billing, taxes, shipping and inventory, each containing its own models, controllers and so on.

### 2. Define public interfaces

Each component exposes a small **public API** (entry points other components may call) and hides its internals. Other components must not reach into private classes or another component's database tables.

### 3. Enforce boundaries with tooling

Rules only work if they're checked. Shopify built tooling to **detect boundary violations** (calls to another component's private code, cross-component data access) and track them over time, so teams could see how "componentised" their code was and fix violations incrementally. (They later open-sourced **Packwerk** for this.)

### 4. Clear ownership

Each component has an **owning team**, which makes reviews, on-call and long-term maintenance clearer.

## Why not just do microservices?

- Shopify's scaling problems were mostly about **developer productivity and code organisation**, not independent scaling or language diversity.
- A modular monolith keeps the **option** to extract a component into a service later, and extraction is much easier once boundaries are clean.
- Many microservice migrations fail because teams split along the wrong boundaries and end up with a **distributed monolith** (services that must change and deploy together). Fixing boundaries inside the monolith first avoids that.

## Lessons

1. **Organise code by business domain.**
2. **Public interfaces + hidden internals** per module.
3. **Automate boundary enforcement**; conventions alone decay.
4. **Microservices are a deployment and operational decision**; modularity is a design decision. You can have the second without the first.
5. **Extract services only when there's a clear reason** (independent scaling, different reliability needs, team autonomy at scale).

## Use it in your Spring Boot services

1. **Package by feature/domain**: `com.shop.orders`, `com.shop.billing`, `com.shop.inventory`, not `controllers/services/repositories` at the top level.
2. **Expose one facade per module** (e.g. `OrdersApi`) and keep everything else package-private.
3. **Use Spring Modulith** to define modules, verify dependencies in tests (`ApplicationModules.of(App.class).verify()`), and communicate between modules with application events.
4. **ArchUnit tests** to forbid one module importing another's internals or repositories.
5. **Separate schemas per module** (or at least table ownership) so data boundaries match code boundaries, which makes later extraction possible.

## Interview angle

**Q: When would you choose a modular monolith over microservices?**
When the main pain is code organisation and team productivity rather than independent scaling or deployment. A modular monolith gives strong boundaries and ownership without distributed-system overhead, and keeps extraction possible later.

**Q: What is a distributed monolith?**
A set of services that are tightly coupled (they must change and deploy together, share databases or make chatty synchronous calls), giving the costs of microservices without the benefits.
