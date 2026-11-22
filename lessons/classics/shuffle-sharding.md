## In one minute

- When Amazon built **Route 53** (DNS), they had a hard problem: DNS servers attract huge **DDoS attacks**, and an attack on one customer's domain shouldn't take down every other customer.
- **Regular sharding** limits damage to one shard. **Shuffle sharding** goes further: each customer gets a **random combination** of workers, so almost no two customers share the same set. A problem caused by one customer hurts **only that customer**, and others keep working on their non-overlapping workers.
- The math is powerful: Route 53 uses **2,048 virtual name servers** with **4 per customer**, giving about **730 billion** possible shuffle shards.

## The problem

Route 53 needed to host customers' domains (including at the root, like `amazon.com`) with **100% availability**. DNS servers are prime targets for floods of traffic. The traditional defence, expensive network appliances that "scrub" traffic, couldn't economically cover every server: attackers add fake traffic for pennies using botnets, while each defending server costs real money.

They needed a way for one targeted (or misbehaving, "poison") customer to affect as few others as possible.

## Step 1: No sharding

Imagine 8 workers serving all customers. A poison request that crashes workers (or a DDoS that overloads them) hits whichever worker receives it, then the next, and so on. Eventually **all 8 are down: 100% impact**.

## Step 2: Regular sharding

Split the 8 workers into **4 shards of 2**. Each customer is assigned to one shard. A poison customer can now only take down its own shard: **25% of customers affected**. Better, but a quarter of customers still suffer for one bad actor.

## Step 3: Shuffle sharding

Give **each customer its own random pair** of workers, chosen from all 8.

- With 8 workers and 2 per shard there are **28 unique combinations**.
- If customer A's pair is (1, 5) and customer B's is (1, 7), a problem with A takes down workers 1 and 5, but B still has worker 7.
- With enough combinations, **any two customers overlap in at most part of their shard**, and if clients **retry on the other workers of their shard**, they keep working.

> **Key idea:** A problem customer can only exhaust *its own* shuffle shard. Everyone else loses at most part of theirs, and with retries they don't notice.

## The math scales beautifully

The number of possible shards is "choose k of n" (n workers, k per shard). It grows explosively:

| Workers (n) | Per shard (k) | Unique shuffle shards |
|---|---|---|
| 8 | 2 | 28 |
| 100 | 5 | ~75 million |
| 2,048 | 4 | ~730 billion |

Unlike most scaling problems, **more workers and more customers make shuffle sharding work better**: with enough workers, there can be more shuffle shards than customers, so every customer can be **effectively isolated**.

## How Route 53 uses it

- Capacity is divided into **2,048 virtual name servers** (virtual, so they can be moved between physical servers).
- Each customer domain is assigned **4 virtual name servers**, the four `NS` records you see when you create a hosted zone.
- Route 53 goes further than random choice: it ensures **no customer domain shares more than two virtual name servers with any other domain**.
- DNS resolvers naturally **retry** across the listed name servers, which is the client behaviour shuffle sharding needs.
- During an attack on one domain, its four virtual servers can be isolated or moved, while other domains keep at least two healthy name servers.

## Requirements for it to work

1. **Clients must retry or fail over** across the workers in their shard. Without retries, a shared worker going down still hurts.
2. **Workers must be stateless** or replicated, so any worker in the shard can serve the customer.
3. **Assignment** can be stateless (hash the customer id to pick workers) or stateful (store assignments, as Route 53 does, to guarantee overlap limits).

## Lessons

1. **Blast radius is a design choice.** Decide how many customers one failure may affect, then design partitioning for it.
2. **Isolation beats capacity** against noisy neighbours and attacks.
3. **Combine with retries**: shuffle sharding plus client failover turns partial overlap into near-zero impact.
4. **Cells and shards are the standard way AWS limits blast radius**, from DNS to S3's index subsystem.

## Use it in your Spring Boot services

1. **Multi-tenant work queues**: instead of one shared consumer pool, give each tenant a subset of worker pools (hash the tenant id to pick 2 of N), so one tenant's flood can't starve all others.
2. **Bulkheads per tenant class**: separate thread pools or connection pools for premium versus free tiers (Resilience4j Bulkhead).
3. **Rate limit per tenant** (Bucket4j with Redis) so a single tenant can't consume shared capacity.
4. **Kafka**: avoid letting one hot tenant monopolise a partition every consumer depends on; consider dedicated topics or partitions for very large tenants.
5. **Cell-based deployment**: route tenants to independent stacks (cells) so a bad deploy or poison request hits one cell only.

## Interview angle

**Q: What's the difference between sharding and shuffle sharding?**
Sharding puts each customer in one fixed group, so a failure hits everyone in that group; shuffle sharding gives each customer a random combination of workers, so different customers rarely share their whole set and one customer's failure barely affects others.

**Q: What must clients do for shuffle sharding to help?**
Retry or fail over across the workers in their shard, so losing the overlapping worker doesn't cause errors.
