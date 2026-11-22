## In one minute

- Raft is a **consensus algorithm for managing a replicated log**, giving the same safety and efficiency as Multi-Paxos but designed **first for understandability**.
- It splits the problem into three parts: **leader election**, **log replication** and **safety**.
- One **strong leader** per **term** accepts all writes and replicates log entries to followers; an entry is **committed** once stored on a **majority**.
- **Randomised election timeouts** make split votes rare; the **election restriction** guarantees a new leader always has every committed entry.
- Used in **etcd (Kubernetes), Consul, CockroachDB, TiKV and Kafka KRaft**.

## Why this paper matters

Raft is the consensus algorithm you are most likely to run in production (every Kubernetes cluster runs etcd). It's also the standard way to explain consensus in interviews, because it's describable step by step. The authors even ran a user study: students understood Raft significantly better than Paxos.

## Replicated state machines

Each server holds a **log** of commands and a **state machine** (e.g. a key/value store). If every server applies the same commands in the same order, they all have the same state. Raft's job is to keep the **logs identical**, even when servers crash and messages are lost.

## Server states and terms

- Every server is a **follower**, **candidate** or **leader**.
- Time is divided into **terms** (1, 2, 3 and so on), each starting with an election. There is **at most one leader per term**.
- Every message carries the sender's term. If a server sees a **higher** term, it updates its own term and becomes a follower. Requests with a **stale** term are rejected. Terms act as a **logical clock** that detects outdated leaders.

## Part 1: Leader election

1. Followers expect regular **heartbeats** (empty AppendEntries messages) from the leader.
2. If a follower hears nothing for its **election timeout** (randomised, e.g. 150 to 300 ms), it becomes a **candidate**: it increments the term, votes for itself and sends **RequestVote** to everyone.
3. Each server votes for **at most one candidate per term** (first come, first served), subject to the election restriction below.
4. A candidate with votes from a **majority** becomes leader and starts sending heartbeats.
5. If it hears from a valid leader with an equal or higher term, it steps down. If nobody wins (split vote), candidates time out and try again with new random timeouts.

> **Key idea:** Randomised timeouts mean one server usually times out first and wins before others even start. Elections are fast and rarely collide.

## Part 2: Log replication

Each log entry has a **command**, the **term** when it was created, and an **index**.

1. A client sends a command to the leader (followers redirect clients to the leader).
2. The leader appends it to its log and sends **AppendEntries** to followers, in parallel.
3. Once a **majority** have stored the entry, the leader marks it **committed**, applies it to its state machine and replies to the client.
4. Followers learn the commit index in later messages and apply committed entries in order.

### The consistency check

Every AppendEntries includes the **index and term of the entry just before** the new ones. A follower rejects the request if its log doesn't contain a matching entry there. On rejection, the leader steps back (decrements `nextIndex` for that follower) and retries until logs match, then **overwrites** the follower's conflicting entries with its own.

This guarantees the **Log Matching Property**: if two logs have an entry with the same index and term, the logs are identical up to that point.

## Part 3: Safety

### The election restriction

A voter **refuses** to vote for a candidate whose log is **less up-to-date** than its own (compare the last entry's term, then log length). Since a committed entry is on a majority, and a winner needs a majority of votes, at least one voter has the entry, and it won't vote for a candidate missing it. So **every new leader already has all committed entries** (Leader Completeness).

### Committing entries from previous terms

A subtle rule: a leader only counts replicas to commit entries **from its own current term**. Older entries become committed indirectly when a newer entry after them commits. (The paper's Figure 8 shows how counting replicas for old-term entries could otherwise lose a "committed" entry.)

## Cluster membership changes

Changing from one configuration to another (e.g. 3 → 5 servers) can't happen atomically on all servers. Raft uses **joint consensus**: a transitional configuration in which decisions need majorities of **both** old and new configurations, so two leaders can never be elected for the same term. (Many implementations use the simpler one-server-at-a-time change from Ongaro's thesis.)

## Log compaction

Logs can't grow forever. Each server takes **snapshots** of its state machine and discards log entries before the snapshot. Leaders send snapshots (**InstallSnapshot**) to followers that are far behind.

## Client interaction

- Clients attach unique serial numbers to commands so the state machine can **ignore duplicates** after retries (exactly-once semantics).
- For **linearizable reads**, a leader must confirm it's still leader (e.g. exchange heartbeats with a majority) before answering, or a deposed leader could return stale data.

## Trade-offs and limits

- **All writes go through one leader**: throughput is bounded by one node. Scale by **sharding** into many Raft groups (CockroachDB, TiKV).
- **Unavailable without a majority**: a minority partition can't write.
- **Elections pause writes** briefly (typically well under a second).

## Where you see it today

etcd (Kubernetes' brain), Consul, CockroachDB and TiKV (Raft per range), Kafka **KRaft** controllers (replacing ZooKeeper), RabbitMQ quorum queues, NATS JetStream, Hashicorp Vault integrated storage.

## Applying it as a Java / Spring Boot engineer

1. **Run 3 or 5 nodes** of etcd, Consul or KRaft controllers across zones; 3 tolerate 1 failure, 5 tolerate 2.
2. **Understand failover pauses.** During a leader election, writes fail for a moment; clients need retries with backoff and idempotency.
3. **Watch disk latency.** Raft followers must persist entries before acknowledging; slow disks cause leader churn (a common etcd problem in Kubernetes).
4. **The term number pattern** (epoch/fencing token) is reusable: any single-leader job should carry a monotonically increasing generation number.

## Interview questions

**Q: How does Raft elect a leader?**
A follower that misses heartbeats for a randomised timeout becomes a candidate, increments its term and requests votes; a majority makes it leader. Voters reject candidates with less up-to-date logs.

**Q: When is a log entry committed?**
When the leader has replicated an entry from its current term to a majority of servers; earlier entries are committed along with it.

**Q: How does Raft guarantee a new leader doesn't lose committed data?**
The election restriction: committed entries are on a majority, and voters only vote for candidates whose logs are at least as up-to-date, so any winner has all committed entries.
