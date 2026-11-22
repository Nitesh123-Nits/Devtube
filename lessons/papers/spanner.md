## In one minute

- Google wanted a database that is **globally distributed** (data in many regions) **and** offers **strongly consistent SQL-style transactions**. Bigtable's eventual consistency was too hard for app developers.
- Data is split into shards, each replicated across zones by its own **Paxos group**. Multi-shard transactions use **two-phase commit** on top.
- The magic ingredient is **TrueTime**: an API that returns the current time **as an interval with bounded uncertainty**, backed by GPS and atomic clocks.
- With **commit wait** (waiting out the uncertainty before making a commit visible), Spanner guarantees **external consistency**: if T1 commits before T2 starts, T1's timestamp is smaller, worldwide.
- It started the **NewSQL** movement (Cloud Spanner, CockroachDB, YugabyteDB, TiDB).

## Why this paper matters

For years the industry believed "global scale means eventual consistency". Spanner showed you can have both, if you treat **clock uncertainty** as something to measure and manage. It's the best paper for understanding how distributed SQL databases provide transactions across regions, and what it costs.

## Architecture

- A **universe** (a Spanner deployment) has **zones** (roughly data centres).
- Each zone has **spanservers**; each spanserver manages 100 to 1000 **tablets** (similar to Bigtable tablets, stored in Colossus).
- Data is organised into **directories** (sets of rows sharing a key prefix) that can be moved between groups for load balancing or locality.
- Each set of replicas forms a **Paxos group**; one replica is the **leader** (with a long-lived lease, 10 seconds by default) and handles writes and locking.
- Applications define schemas with tables and **interleaving** (child rows stored with their parent, like `Users` → `Albums`) for locality.

## TrueTime

```
TT.now()     → [earliest, latest]   (the true time is guaranteed to be in this interval)
TT.after(t)  → true if t has definitely passed
TT.before(t) → true if t has definitely not arrived
```

- Each data centre has **time masters** with **GPS receivers** and some with **atomic clocks** (different failure modes, so they cross-check).
- Every machine polls several masters and computes a bound on its own clock error, **ε**. The paper reports ε typically between about 1 and 7 ms.

> **Key idea:** Every computer's clock is wrong. TrueTime's innovation is knowing **how wrong**, with a guaranteed bound.

## How a read-write transaction works

1. The client reads data, taking **read locks** at the leaders of the relevant Paxos groups (classic **two-phase locking**).
2. Writes are buffered in the client until commit.
3. At commit:
   - **Single group**: the leader picks a commit timestamp `s` ≥ `TT.now().latest`, logs the commit via Paxos, then **waits until `TT.after(s)` is true** (commit wait) before releasing locks and reporting success.
   - **Multiple groups**: **two-phase commit** coordinates the groups. One group's leader is the coordinator; each participant prepares (logged through Paxos, so the prepare survives failures); the coordinator picks the timestamp and also commit-waits.

**Why commit wait works**: after waiting, timestamp `s` is guaranteed to be in the past for *every* machine. Any transaction that starts afterwards gets a timestamp greater than `s`. So timestamp order matches real-time order: external consistency (linearizability).

The cost is that commit latency includes about 2ε of waiting, kept small by good clocks, and overlapped with Paxos replication.

## Reads without locks

- **Snapshot reads** at a timestamp `t`: read a consistent view of the database as of `t` from **any sufficiently up-to-date replica**, without locks.
- **Read-only transactions** pick a timestamp (e.g. `TT.now().latest`) and do a snapshot read. They never block writers.
- Each replica tracks a **safe time**: the timestamp up to which it's guaranteed to have all writes.

This is possible because Spanner keeps **multiple versions** of data, each with its commit timestamp (MVCC).

## Schema changes and other features

- **Atomic schema changes** across thousands of servers, scheduled at a future timestamp.
- **Placement control**: applications choose which regions hold replicas (latency vs durability vs cost).
- An SQL-based query language; F1 (Google's ads database) was migrated onto Spanner.

## Trade-offs and limits

- **Write latency**: Paxos across zones plus commit wait plus two-phase commit for multi-shard transactions. Cross-region writes cost tens of milliseconds or more.
- **Special hardware**: TrueTime depends on GPS and atomic clocks. Open-source systems use **hybrid logical clocks** (CockroachDB, YugabyteDB) with different guarantees and occasional read restarts.
- **Hot spots**: monotonically increasing primary keys concentrate writes on one split (the same advice as Bigtable).

## Where you see it today

- **Google Cloud Spanner** (managed service).
- **CockroachDB, YugabyteDB, TiDB**: Raft groups per range, MVCC, distributed transactions, and clock-uncertainty handling inspired by Spanner.
- The ideas of **MVCC snapshot reads at a timestamp** and **Paxos/Raft per shard** are now standard for distributed SQL.

## Applying it as a Java / Spring Boot engineer

1. **Strong consistency costs latency.** Use it for money, inventory and identity, and consider eventual consistency (caches, read replicas, events) elsewhere.
2. **Avoid sequential primary keys** in distributed SQL (Spanner, CockroachDB): use UUIDs or bit-reversed sequences to spread writes.
3. **Keep transactions short and local.** Co-locate data that's updated together (interleaving or shared partition prefix) to avoid multi-shard two-phase commit.
4. **Use stale reads where acceptable.** Many distributed databases offer "read as of N seconds ago", which is much cheaper and lock-free.
5. **Never trust raw timestamps across machines** for ordering. That's the problem TrueTime solves with special hardware.

## Interview questions

**Q: What is TrueTime and why does Spanner need it?**
An API giving current time as an interval with bounded error; by waiting out that uncertainty before committing, Spanner ensures timestamp order matches real-time order, giving external consistency globally.

**Q: How does Spanner do transactions across shards?**
Each shard is a Paxos group; two-phase commit runs across group leaders, with prepare and commit records replicated through Paxos so the protocol survives failures.

**Q: Why can Spanner serve read-only transactions without locks?**
Data is multi-versioned with commit timestamps, so a read at a chosen timestamp sees a consistent snapshot from any replica that's caught up to that time.
