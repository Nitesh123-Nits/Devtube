## In one minute

- Distributed apps need **coordination**: configuration, group membership, leader election, locks. Building each one correctly is hard.
- ZooKeeper offers a small, **replicated, ordered data tree** (like a tiny file system) plus **watches**, and lets you build those primitives yourself as **recipes**.
- Guarantees: **linearizable writes** and **FIFO order per client**. **Reads are served locally** by any server: fast, but possibly a little stale.
- Writes go through a **leader** using the **Zab** atomic broadcast protocol.
- It coordinated Hadoop, HBase, Kafka (before KRaft), Solr and countless others.

## Why this paper matters

ZooKeeper made coordination a reusable building block. Its design choices (wait-free API, local reads, watches instead of polling, ephemeral and sequential nodes) explain how etcd, Consul and Kubernetes leases work too. And its failure modes (session expiry during GC pauses) are classic production issues.

## The data model: znodes

- A hierarchy of nodes called **znodes**, e.g. `/app/config`, `/app/election/n_0000000007`.
- Each znode holds **small data** (KBs; configuration, not files) plus metadata such as a **version** number.
- Types:
  - **Regular** (persistent): live until deleted.
  - **Ephemeral**: deleted automatically when the client's **session** ends. They can't have children.
  - **Sequential** flag: ZooKeeper appends a monotonically increasing counter to the name (`n_0000000007`).
- Conditional updates: `setData(path, data, expectedVersion)` succeeds only if the version matches, a **compare-and-swap** built in.

## The API is wait-free

Operations don't block on other clients (there's no "acquire lock" call that waits). Clients build blocking behaviour themselves using **watches**: one-time notifications that a znode changed. This keeps the server simple and fast, and slow clients can't hold up others.

## Guarantees

1. **Linearizable writes**: all updates are applied in one global order.
2. **FIFO client order**: each client's requests (reads and writes) are executed in the order it sent them.
3. **Reads are local**: a server answers from its own copy, so reads scale with the number of servers but may lag behind the latest write. Call **sync** before a read if you need the latest value.
4. A client that sees a watch event for a change will see the change before any newer change.

> **Key idea:** ZooKeeper trades perfectly fresh reads for massive read throughput, then gives you `sync` for the cases that need freshness.

## How replication works: Zab

- An ensemble of servers (3 or 5) elects a **leader**.
- **Writes** are forwarded to the leader, which turns each request into an idempotent state change (a transaction), assigns it a **zxid** (epoch + counter), and broadcasts it with **Zab**.
- A write commits once a **majority** acknowledges it; every server applies transactions in zxid order.
- State is kept **in memory** with a write-ahead log and periodic **fuzzy snapshots** for recovery.
- If the leader fails, a new one is elected with a higher **epoch** and synchronises followers before serving.

## Recipes built on primitives

### Configuration
Store config in `/app/config`; clients read it with a watch, and re-read when notified.

### Group membership
Each member creates an **ephemeral** child under `/app/members`. List the children to see who's alive; when a member dies, its session expires and its node vanishes.

### Leader election (without a herd effect)
1. Each candidate creates `/app/election/n_` as **ephemeral + sequential**.
2. The candidate with the **lowest** sequence number is leader.
3. Every other candidate watches **only the node just before its own**, not the leader. When that node disappears, it checks whether it's now the lowest.
This avoids the **herd effect** (everyone waking up when the leader dies).

### Locks
The same pattern: lowest sequential ephemeral node holds the lock; others watch their predecessor. Read/write locks and barriers follow similar recipes.

## Sessions: the source of most production surprises

- A client keeps a session alive with heartbeats within a **session timeout**.
- If the client can't reach the ensemble for longer than the timeout (network blip or **long JVM GC pause**), the session **expires**: its ephemeral nodes are deleted and its locks or leadership are gone.
- The client may not know immediately, so it can briefly act as if it's still leader. That's why **fencing** still matters.

## Performance

Because reads are local and writes need a majority, ZooKeeper is built for **read-dominant** workloads: read throughput grows with more servers; write throughput drops slightly as servers are added. The paper reports tens to hundreds of thousands of operations per second depending on the read/write ratio.

## Trade-offs and limits

- Not a database: small data only; writes don't scale horizontally.
- Session timeouts are a balancing act: short means false failovers (GC pauses); long means slow detection of real failures.
- Watches are one-time triggers; clients must re-register them and handle missed intermediate changes.

## Where you see it today

- **Kafka** used ZooKeeper for controller election and metadata until **KRaft** replaced it.
- **HBase, Hadoop HDFS HA, Solr, Pulsar (BookKeeper)** use it.
- **Apache Curator** is the standard Java client library with ready-made recipes.
- **etcd** (Raft, used by Kubernetes) provides the same kind of service with leases and watches.

## Applying it as a Java / Spring Boot engineer

1. **Use Curator recipes** (LeaderLatch, LeaderSelector, InterProcessMutex), or Spring Integration's Zookeeper leader initiator, instead of raw ZooKeeper calls.
2. **Tune session timeout against GC pauses.** Monitor GC; use G1 or ZGC; never set a timeout shorter than your worst pause.
3. **Handle "lost leadership" events.** Stop work immediately and use fencing tokens (for example the znode's version or zxid) when writing to external systems.
4. **Don't store big data in ZooKeeper or etcd.** Store pointers, not payloads.

## Interview questions

**Q: How does leader election work in ZooKeeper?**
Candidates create ephemeral sequential znodes; the lowest number is leader; each watches its predecessor, so when a leader's session dies its node disappears and the next candidate takes over.

**Q: Are ZooKeeper reads strongly consistent?**
No. Writes are linearizable, but reads are served locally and can be stale; a client can call sync before reading to get the latest state.

**Q: Why are ephemeral nodes useful?**
They're deleted automatically when the creating client's session ends, giving automatic failure detection for membership, locks and leadership.
