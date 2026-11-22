## In one minute

- When a **network partition** splits your nodes into groups that can't talk, each group must choose:
  - stay **Consistent** (refuse or delay requests that could return stale or conflicting data), or
  - stay **Available** (answer every request, accepting that some answers may be stale or conflict).
- You can't have both **during a partition**. Gilbert and Lynch turned Brewer's conjecture into a proof.
- Partitions *will* happen in any real network, so "CA" isn't a real option for distributed systems. The real question is **what you do when a partition happens**, and that can differ per feature.

## Why this paper matters

CAP gave the industry a shared vocabulary for the NoSQL era. When someone says "Cassandra is AP" or "etcd is CP", they are using this paper. It's also one of the most *misunderstood* results, and interviewers love testing whether you know its precise meaning.

## Precise definitions (this is where people go wrong)

- **Consistency (C)** here means **linearizability**: the system behaves as if there is a single copy of the data, and every read returns the most recent completed write. This is *not* the "C" of ACID.
- **Availability (A)**: every request received by a **non-failed node** must get a **non-error response**, eventually. Not "99.99% uptime", but every working node must answer.
- **Partition tolerance (P)**: the system continues to operate even when the network drops arbitrary messages between nodes.

## The proof in plain words

Take two nodes, N1 and N2, both holding value `x = 0`. A partition happens: no messages can pass between them.

1. A client writes `x = 1` to N1.
2. Another client reads `x` from N2.

N2 has two options:

- **Answer** with what it has, `x = 0`. That's a stale read, so **consistency is lost**.
- **Refuse or wait** until it can contact N1. Then **availability is lost**.

There's no third option, because N2 cannot learn about the write without communication. That's the whole proof.

> **Key idea:** CAP is not "pick any two of three". It is "**when** the network partitions, pick C or A".

## Why "CA" doesn't exist for distributed systems

A system that is consistent and available **only when there is no partition** is just a system that doesn't handle partitions. On a single machine that's fine (no network inside). But across machines, partitions (dropped packets, a switch failure, a GC pause that looks like a partition) happen. So every distributed system is really **CP or AP** in its partition behaviour.

## CP vs AP: real systems

| Behaviour during partition | Examples | What clients see |
|---|---|---|
| **CP**: minority side stops accepting writes (and possibly reads) | etcd, ZooKeeper, Consul, Spanner, HBase, Kafka with `acks=all` and `min.insync.replicas` | Errors or timeouts on the minority side; never conflicting data |
| **AP**: every side keeps accepting writes | Cassandra/Dynamo-style stores at low consistency levels, DNS, CDNs, many caches | Always an answer; maybe stale; conflicts merged later |

Many databases are **tunable**. Cassandra with `QUORUM` reads and writes behaves much more like CP; with `ONE` it is AP.

## PACELC: the part CAP leaves out

CAP only talks about partitions, which are rare. Daniel Abadi's **PACELC** adds the everyday trade-off:

- **P**artition → choose **A** or **C**;
- **E**lse (normal operation) → choose **L**atency or **C**onsistency.

Even with a healthy network, strong consistency costs round trips (waiting for a quorum, cross-region replication). For example, DynamoDB's default eventually consistent reads are faster and cheaper than strongly consistent reads, even with no partition.

## Common misconceptions

- *"MongoDB/Cassandra/Postgres is CA."* Not across a network. Ask what happens to writes on the minority side of a partition.
- *"AP means no consistency."* AP systems are usually **eventually consistent**: replicas converge once the partition heals.
- *"CAP is about choosing a database once."* You can choose per operation: strongly consistent for balance updates, eventually consistent for a "recently viewed" list.
- *"Availability means uptime."* In CAP it has a strict meaning: every non-failed node answers.

## Applying it as a Java / Spring Boot engineer

1. **Decide per use case.** Payments, inventory reservation, unique usernames: CP (prefer an error over a double-booking). Feeds, view counts, recommendations: AP (prefer a slightly stale answer over an error).
2. **Know your knobs:**
   - Kafka: `acks=all`, `min.insync.replicas=2`, replication factor 3 is CP-leaning for writes.
   - Cassandra: `LOCAL_QUORUM` read plus write gives read-your-writes within a region.
   - Redis replication is asynchronous; a failover can lose acknowledged writes (AP-leaning).
3. **Design the AP path explicitly.** If you accept writes on both sides, you need a merge rule: last-write-wins (lossy), CRDTs, or app-level reconciliation.
4. **Microservices are distributed systems too.** Two services with their own databases behave like an AP system unless you add coordination (saga, outbox). Plan for temporary inconsistency in the UI.

## Interview questions

**Q: Explain CAP precisely.**
During a network partition, a distributed system must choose between linearizable consistency and availability (every non-failed node responds). Since partitions are unavoidable, real systems are CP or AP in their partition behaviour.

**Q: Is Cassandra AP or CP?**
It's tunable: low consistency levels make it AP; QUORUM reads and writes give much stronger consistency at the cost of availability when a quorum isn't reachable.

**Q: What does PACELC add?**
Even without partitions, there's a trade-off between latency and consistency. Strong consistency means waiting for more replicas.
