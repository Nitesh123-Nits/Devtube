## In one minute

- By **2015** Shopify could no longer keep buying bigger database servers. They sharded MySQL, but with many shards, shared components still connected everything, so one bad shard or flash sale could affect all merchants.
- In **2016** they reorganised the runtime into **pods**: each pod is a **fully isolated set of datastores** (MySQL, Redis, Memcached) holding a subset of shops. Shared, stateless workers can talk to **only one pod at a time**. Nothing reaches across pods.
- Pods became the unit of **scaling, failure isolation and disaster recovery**, and Shopify built tooling (Pod Mover) to move pods between data centres routinely.

## The problem

- Shopify is **multi-tenant**: hundreds of thousands of shops (now millions) share the same application.
- **Flash sales** (limited product drops) send enormous, unpredictable traffic to one shop.
- After sharding the database, other shared resources (Redis, Memcached, job queues) still served all shops. A single overloaded or failed component could take down **everyone**: a large blast radius.

## What a pod is

- A **pod** = a set of shops plus **all the stateful datastores** they need: their MySQL shard(s), Redis, Memcached and so on.
- Each shop lives in exactly **one pod**.
- Pods are **isolated**: they share nothing stateful with other pods.
- **Stateless** compute (web servers, job workers) can be shared across pods, but any single request or job **talks to only one pod**.

> **Key idea:** A failure inside a pod stays inside the pod. A bad flash sale, a broken Redis or a slow MySQL affects only that pod's shops.

## Routing requests to the right pod

- Each incoming request must be routed to the shop's pod. Shopify uses scriptable load balancers (Nginx with Lua/OpenResty, a component they call **Sorting Hat**) to look up which pod a shop belongs to and route accordingly.
- Shared workers pick up jobs scoped to a single pod.

## Moving pods

The post explains that Shopify wanted to **move pods between data centres daily**, for maintenance, load balancing and disaster-recovery practice. Doing this manually was stressful and error-prone, so they built automation (**Pod Mover**) to:

- fail over a pod's datastores to another region,
- re-route traffic,
- verify correctness,

so moving a pod became a routine operation instead of a risky project.

## What pods enabled

- **No more global outages from one component**: the company later said that since moving to pods they hadn't had a major outage affecting all of Shopify.
- **Horizontal scaling**: add more pods as shops grow.
- **Disaster recovery** by evacuating pods to another region.
- **Flash sale containment**: noisy shops can be placed in dedicated or less crowded pods.

## Trade-offs

- **Cross-pod operations are hard** (e.g. reports across all shops, moving a shop to another pod). These need special tooling or offline pipelines.
- **Balancing** shops across pods requires monitoring and moving data (Shopify later wrote about shard balancing at terabyte scale).
- More infrastructure to manage (many copies of each datastore).

## Lessons

1. **Partition the whole stack, not just the database**, to really contain failures.
2. **Shared stateless, isolated stateful** is a powerful pattern for multi-tenant systems.
3. **Never let one request touch two cells/pods**; it's what keeps isolation real.
4. **Make moving tenants and cells routine** with automation, and practise it.
5. This is the **cell-based architecture** that AWS and others also use to limit blast radius.

## Use it in your Spring Boot services

1. **Tenant-aware routing**: resolve tenant → cell at the edge (API gateway or a filter) and route to that cell's deployment or datasource.
2. **Per-cell datastores**: separate database, cache and queue per cell; use `AbstractRoutingDataSource` keyed by tenant if one app serves several cells.
3. **Forbid cross-cell calls** in request paths; do cross-tenant analytics asynchronously via CDC into a data warehouse.
4. **Isolate noisy tenants**: dedicated cells, per-tenant rate limits and bulkheads.

## Interview angle

**Q: What is a pod/cell architecture and why use it?**
Splitting a multi-tenant system into independent units, each with its own datastores and serving a subset of tenants, with shared stateless compute that touches one cell per request. It limits blast radius, scales horizontally, and enables per-cell failover.

**Q: What's the main downside?**
Cross-cell operations (global queries, moving tenants) become harder and need dedicated tooling or asynchronous pipelines.
