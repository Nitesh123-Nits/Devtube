## In one minute

- Paxos lets a group of machines **agree on one value**, even if some crash and messages are delayed, lost or duplicated, as long as a **majority** is alive and can talk.
- Two phases: **Prepare/Promise** (claim the right to propose, and learn what may already be chosen), then **Accept** (ask a majority to accept a value).
- Safety comes from one fact: **any two majorities overlap**, so a later proposer always learns about a value that might already be chosen and is forced to keep it.
- Run Paxos once per log slot with a stable leader, and you get **Multi-Paxos**: a replicated log, the core of replicated databases.

## Why this paper matters

Paxos was the first practical, proven-safe consensus algorithm, and for decades "consensus" basically meant "Paxos". Google's Chubby and Spanner use it, and Cassandra's lightweight transactions use it. Raft was created as an easier-to-understand version with the same guarantees. Understanding Paxos makes quorums, leader election and split-brain click.

## The roles

- **Proposers** suggest values.
- **Acceptors** vote. A value is **chosen** when a **majority** of acceptors have accepted it.
- **Learners** find out which value was chosen.

In real systems one server usually plays all three roles.

## The safety requirements

1. Only a proposed value can be chosen.
2. **Only one value is ever chosen.**
3. A process never learns a value was chosen unless it really was.

Requirement 2 is the hard part, because two proposers may run at the same time.

## The algorithm, step by step

Every proposal has a **proposal number** `n`, unique and increasing (for example `round * numServers + serverId`).

### Phase 1: Prepare / Promise

1. A proposer picks a new number `n` and sends **prepare(n)** to the acceptors.
2. Each acceptor that has **not** already promised a higher number replies with a **promise**:
   - "I will never accept a proposal numbered lower than `n`," and
   - "Here is the highest-numbered proposal I have already **accepted** (if any): its number and value."

### Phase 2: Accept

3. If the proposer gets promises from a **majority**, it chooses its value `v`:
   - if any acceptor reported a previously accepted value, `v` **must** be the value with the **highest** proposal number among those reports;
   - only if none reported anything may it use its own value.
4. It sends **accept(n, v)** to the acceptors.
5. Each acceptor accepts unless it has since promised a higher number.
6. Once a **majority** accepts `(n, v)`, the value `v` is **chosen**. Learners are told.

> **Key idea:** Phase 1 is "finding out whether something may already be chosen". The rule "adopt the highest previously accepted value" is what stops a second proposer from overwriting a decision.

## Why it's safe: the overlap argument

Suppose value `v` was chosen with proposal `n`: a majority M1 accepted it. Later, a proposer runs phase 1 with `n' > n` and gets promises from a majority M2. M1 and M2 **must share at least one acceptor** (two majorities of the same group always overlap). That acceptor reports it accepted `(n, v)`, so the new proposer is forced to propose `v` again. By induction, every later proposal carries `v`. Only one value is ever chosen.

## Walk through a conflict

Five acceptors A1 to A5. Proposer P1 uses n=1; P2 uses n=2.

1. P1: prepare(1) → A1, A2, A3 promise.
2. P1: accept(1, "X") reaches only A1 before P1 crashes.
3. P2: prepare(2) → A1, A4, A5 promise. A1 reports "I accepted (1, X)".
4. P2 must propose "X" (not its own value): accept(2, "X") → A1, A4, A5 accept. **X is chosen.**

Even though P2 wanted "Y", Paxos protects a value that *might* have been chosen.

## Liveness: duelling proposers

Two proposers can keep pre-empting each other: P1 prepares 1, P2 prepares 2 (P1's accepts now fail), P1 prepares 3 (P2's accepts fail), and so on forever. This is FLP in action. The fix is to elect a **distinguished leader** (one proposer at a time) with timeouts and randomised backoff. Safety never depends on this; only progress does.

## Multi-Paxos: from one value to a log

A database needs a sequence of decisions: log slot 1, 2, 3 and so on. Running full Paxos per slot costs two round trips each. **Multi-Paxos** optimisation:

- Elect a stable **leader** that runs phase 1 once for *all* future slots.
- Then each new command needs only phase 2: **one round trip to a majority**.
- If the leader fails, a new one runs phase 1 again and learns any partially accepted entries.

The paper sketches this but leaves out many practical pieces (leader election, membership changes, log compaction, client interaction), which is why implementing Paxos is famously hard, and why Raft specified them all.

## Quorum math you should know

| Cluster size | Majority | Failures tolerated |
|---|---|---|
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |
| 7 | 4 | 3 |

Even sizes add cost without adding tolerance, which is why clusters are 3 or 5 nodes.

## Where you see it today

Google Chubby and Spanner (one Paxos group per data split), Apache Cassandra lightweight transactions (`IF NOT EXISTS`), Microsoft and Amazon internal systems, and conceptually every Raft-based system (etcd, Consul, KRaft, CockroachDB).

## Applying it as a Java / Spring Boot engineer

1. **Don't implement consensus.** Use etcd, ZooKeeper, Consul, or a database's guarantees (unique constraints, `SELECT ... FOR UPDATE`, conditional writes).
2. **Size coordination clusters at 3 or 5** and spread them across failure zones.
3. **Understand minority behaviour.** If your service connects to the minority side of a partitioned etcd or ZooKeeper, writes fail. Handle that gracefully.
4. **Conditional writes are mini-consensus.** Cassandra `INSERT ... IF NOT EXISTS` or DynamoDB conditional puts give "only one wins" semantics for things like idempotency keys or unique usernames.

## Interview questions

**Q: How does Paxos guarantee only one value is chosen?**
A value is chosen when a majority accepts it; any later proposer must first get promises from a majority, which overlaps the earlier majority, so it learns the accepted value and must propose it again.

**Q: Why do Paxos systems use a leader?**
Without one, competing proposers can keep pre-empting each other and never finish. A stable leader also lets Multi-Paxos skip phase 1, making each write one round trip.

**Q: Why run 5 nodes instead of 4?**
Both tolerate only one failure with 4 (majority is 3); 5 tolerates two failures. Odd sizes give the best fault tolerance per node.
