## In one minute

- Computers in a distributed system have **no shared clock**. Their clocks drift, so you cannot trust timestamps from two machines to tell which event happened first.
- Lamport defines **happened-before (→)**: the only orderings you can be *sure* of are the ones forced by causality: events in the same process, and "send" before "receive".
- He gives a simple algorithm, **logical clocks**, that assigns numbers to events so that if `a → b` then `C(a) < C(b)`.
- Add a tie-breaker (process id) and every node can agree on **one total order** of all events. With that order, identical replicas can process the same commands in the same order: the birth of **state machine replication**.

## Why this paper matters

This is the most cited paper in distributed systems. Every time you hear "replicated log", "consensus", "vector clocks", "causal consistency" or "last write wins is dangerous", you are standing on this paper. Kafka partitions, Raft logs, database WALs replicated to followers: they are all "agree on an order, then apply in that order".

## The problem

Imagine two servers:

- Server A logs `debit account 42` at 10:00:00.120 (by A's clock).
- Server B logs `credit account 42` at 10:00:00.118 (by B's clock).

Which happened first? You **cannot know**. B's clock might be 50 ms ahead of A's. NTP keeps clocks *close*, not *equal*; skew of milliseconds (sometimes seconds, after a VM pause or a bad NTP sync) is normal.

So we need a way to order events that does not depend on physical time.

## The big ideas

### 1. Happened-before (→)

Lamport says event `a` happened before event `b` (`a → b`) if:

1. `a` and `b` are in the **same process** and `a` comes first, or
2. `a` is **sending** a message and `b` is **receiving** that same message, or
3. there is a chain: `a → c` and `c → b` (transitivity).

If neither `a → b` nor `b → a`, the events are **concurrent**. Neither could have influenced the other. That's not a bug; it is the honest truth about distributed systems.

> **Key idea:** "Before" in a distributed system means "could have caused", not "had an earlier timestamp".

### 2. Logical clocks (Lamport timestamps)

Each process keeps an integer counter `C`:

1. Before each local event, do `C = C + 1`.
2. When sending a message, attach the current `C`.
3. When receiving a message with timestamp `T`, set `C = max(C, T) + 1`.

This guarantees the **clock condition**: if `a → b` then `C(a) < C(b)`.

### 3. A total order everyone agrees on

Two events in different processes can get the same number. Break ties by process id: order by `(C, processId)`. Now every node, looking at the same events, sorts them **identically**. That is a *total order*, not "the true order" but **an order everyone agrees on**, and it respects causality.

### 4. State machine replication

Lamport's example builds a distributed lock using this order, but the deeper idea is: if every replica starts in the same state and applies the same commands in the same total order, every replica ends in the same state. That one sentence is the foundation of Paxos, Raft, ZooKeeper, etcd and replicated databases.

## Walk through an example

Three processes P1, P2, P3, all clocks start at 0.

| Step | What happens | Clocks after |
|---|---|---|
| 1 | P1 does a local event | P1 = 1 |
| 2 | P1 sends message m1 (ts 2) to P2 | P1 = 2 |
| 3 | P2 does a local event | P2 = 1 |
| 4 | P2 receives m1: max(1, 2) + 1 | P2 = 3 |
| 5 | P3 does a local event | P3 = 1 |

P3's event (clock 1) and P1's first event (clock 1) are **concurrent**: no message links them. Tie-break by process id puts P1's first. P2's receive (3) is definitely after P1's send (2), and the clocks reflect that.

## The limit you must remember

The clock condition only works **one way**:

- If `a → b` then `C(a) < C(b)`. ✅
- If `C(a) < C(b)`, you **cannot** conclude `a → b`. They may be concurrent. ❌

So Lamport clocks cannot **detect** concurrent (conflicting) updates. For that, later systems use **vector clocks** (one counter per node). Amazon Dynamo used them to find conflicting shopping-cart versions.

## Physical clocks

The paper's second half deals with a real issue: a user might see event X happen in real time *before* Y, yet the logical order says Y first (because no message connected them). Lamport shows that if physical clocks are synchronised within a known bound, you can keep logical order consistent with what humans observe. This idea returns 34 years later in Google Spanner's **TrueTime**.

## Where you see it today

- **Kafka**: each partition is a totally ordered log; offsets are logical clocks.
- **Raft / Paxos**: agree on a log order, then every replica applies it (state machine replication).
- **Vector clocks** in Dynamo and Riak; **hybrid logical clocks** in CockroachDB and MongoDB.
- **Distributed tracing** reconstructs causality across services the same way.

## Common misconceptions

- *"NTP solves this."* No. NTP reduces skew but never removes it, and clocks can even jump backwards.
- *"Last-write-wins by timestamp is safe."* Only if clocks are perfect. With skew, a write that happened later can lose to an older one, silently dropping data.
- *"Lamport clocks give the real order."* They give *a* consistent order that respects causality, not the wall-clock truth.

## Applying it as a Java / Spring Boot engineer

1. **Never order events from different services by `Instant.now()`.** If order matters, get it from a single ordered source: a database sequence, a Kafka partition offset, or a version column.
2. **Order per entity, not globally.** Use the entity id (orderId, accountId) as the Kafka key so all events for one entity land in one partition, in order.
3. **Use optimistic locking (`@Version`) instead of timestamps** to detect concurrent updates in JPA. A version number is a tiny logical clock for one row.
4. **Carry causality in events.** Include a sequence number or the version the event was based on, so consumers can detect gaps and reordering.

## Interview questions

**Q: Why can't we use timestamps to order events across servers?**
Clocks drift and are only loosely synchronised; skew of milliseconds or more is normal, so an event that happened later can carry an earlier timestamp.

**Q: What does a Lamport clock guarantee?**
If a happened before b (causally), a's timestamp is smaller. The reverse doesn't hold, so it cannot detect concurrency; vector clocks can.

**Q: What is state machine replication?**
Replicas start in the same state and apply the same deterministic commands in the same order, so they stay identical. Consensus protocols exist to agree on that order.
