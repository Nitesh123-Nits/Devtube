## In one minute

- Amazon's CTO Werner Vogels explains, in plain language, why large distributed systems must sometimes give up **strong consistency**, and what **eventual consistency** and its useful variants actually mean.
- At scale, partitions happen, so (by CAP) you choose between consistency and availability. Amazon often chooses availability.
- He defines **client-side** consistency models (strong, weak, eventual, causal, read-your-writes, session, monotonic reads/writes) and **server-side** knobs: **N** replicas, **W** write acks, **R** read replicas. **R + W > N** gives overlapping quorums.

## Why consistency gets relaxed

- Amazon runs systems at a scale where **failures are constant** and **availability** directly affects revenue and customer trust.
- Replication across machines and data centres is needed for durability and availability, but keeping replicas perfectly in sync costs latency and availability (especially during partitions).
- Vogels connects this to **CAP**: you can only have two of consistency, availability and partition tolerance, and since partitions are a given in large systems, you choose between C and A.

## Client-side consistency: what the developer sees

Imagine a storage system and processes A, B and C. A writes a value.

- **Strong consistency**: after the write completes, **any** later read (by A, B or C) returns the updated value.
- **Weak consistency**: later reads are **not guaranteed** to return the new value. There's an **inconsistency window**.
- **Eventual consistency**: a form of weak consistency. **If no new updates are made**, eventually all reads return the last updated value. The window depends on communication delays, load and number of replicas. **DNS** is the classic example.

### Useful variations of eventual consistency

| Model | Guarantee |
|---|---|
| **Causal consistency** | If A tells B it updated a value, B sees the update; unrelated process C has no guarantee |
| **Read-your-writes** | After A writes, A always sees its own write |
| **Session consistency** | Read-your-writes within a session; if the session ends, the guarantee resets |
| **Monotonic reads** | Once a process sees a value, it never sees an older one later |
| **Monotonic writes** | A process's writes are applied in the order it issued them |

> **Key idea:** "Eventual consistency" isn't one thing. Read-your-writes and monotonic reads remove most user-visible weirdness at low cost.

## Server-side consistency: N, W, R

- **N** = number of replicas storing the data.
- **W** = number of replicas that must acknowledge a write before it's considered complete.
- **R** = number of replicas contacted for a read.

Rules of thumb from the article:

- **W + R > N**: read and write sets **overlap**, so reads see the latest write (strong consistency).
- **W + R ≤ N**: weaker; reads might miss the latest write.
- **R = 1, W = N**: optimised for **fast reads**, but writes fail if any replica is down.
- **W = 1, R = N**: optimised for **fast writes**, with reads paying the cost.
- **W = 1**: high write availability, but durability risk if that one node fails before replicating.
- Typical fault-tolerant setups use **N = 3**, with W and R tuned per application (e.g. W = 2, R = 2).

He also notes that eventual consistency is often a **conscious, necessary trade-off**, and that many applications can handle it if they're designed for it.

## Practical considerations

- **Inconsistency windows are usually short** in practice (when nothing is failing).
- **Conflicts** must be handled if concurrent writes can happen on different replicas (Dynamo-style systems use versioning and app-level reconciliation).
- **Users notice some anomalies more than others**: not seeing your own update ("I just changed my address, where is it?") is the worst. Read-your-writes fixes that.

## Lessons

1. **Consistency is a spectrum**; pick the weakest model that still gives correct behaviour.
2. **Read-your-writes and monotonic reads** are cheap wins for user experience.
3. **N, W, R are explicit knobs**; know your database's equivalents.
4. **Design for the inconsistency window**: UI hints, idempotent operations, reconciliation.
5. **Availability is a business requirement**, and consistency choices should come from it.

## Use it in your Spring Boot services

1. **Read-your-writes with read replicas**: route a user's reads to the primary for a short time after they write (or use session stickiness), otherwise read from replicas.
2. **CQRS read models** built from Kafka events are eventually consistent: return the write result directly to the user, and show "processing" states in the UI.
3. **Cassandra**: `LOCAL_QUORUM` for both reads and writes with RF = 3 gives overlapping quorums.
4. **Kafka**: `acks=all` + `min.insync.replicas=2` is effectively W = 2 of N = 3 for durability.
5. **Caches**: define TTLs and invalidation deliberately; a cache is an eventually consistent replica.

## Interview angle

**Q: Explain eventual consistency and some stronger variants.**
If updates stop, all replicas eventually converge. Variants like read-your-writes, session, monotonic reads and causal consistency add guarantees that remove common anomalies without full strong consistency.

**Q: What does R + W > N mean?**
With N replicas, if writes wait for W acknowledgements and reads query R replicas, and R + W > N, every read set overlaps every write set, so reads see the latest committed write.
