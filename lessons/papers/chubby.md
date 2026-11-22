## In one minute

- Many Google systems (GFS, Bigtable and others) needed the same things: **elect a leader**, **store small config**, **coordinate** who owns what.
- Instead of each embedding Paxos, Google built **Chubby**: a highly available **lock service** with a **file-system-like API**, running Paxos underneath.
- Designed for **coarse-grained** locks (held for hours or days), with **client-side caching**, **sessions with KeepAlives**, and **sequencers** to protect against stale lock holders.
- Its success inspired **ZooKeeper** and **etcd**.

## Why this paper matters

Chubby is an engineering paper about **what developers actually need** rather than an algorithm. Its lessons (offer consensus as a service, make it look familiar, cache aggressively, protect against stale lock holders) are directly relevant whenever you use ZooKeeper, etcd, Consul or Kubernetes leases.

## Why a lock service instead of a Paxos library?

The paper's reasons:

1. **Developers don't design for high availability from day one.** Adding a lock call to existing code is easy; restructuring an app around a consensus library is not.
2. **Apps need to publish small results** (who is the master, a config value). A service that stores small files does both.
3. **Familiar interface.** Developers understand files and locks; they don't understand Paxos.
4. **Fewer servers.** A client of a lock service can make progress with just itself; a Paxos library needs a quorum of the app's own replicas.

## Architecture

- A **Chubby cell** is usually **5 replicas**. They use Paxos to elect a **master** (with a lease of several seconds that's renewed).
- **Only the master** serves reads and writes; writes are replicated via Paxos to a majority before acknowledging.
- Clients find the master through DNS and the replicas.
- If the master fails, the others elect a new one, typically within seconds.

## The interface

- A namespace like a simple file system: `/ls/cell/foo/bar`.
- Nodes can be **files or directories**, and each can act as a **reader/writer lock**.
- Nodes can be **permanent** or **ephemeral** (deleted when no client holds them open).
- Clients can subscribe to **events**: file contents changed, lock acquired, master failed over.
- Whole-file reads and writes only. Files are small (KBs).

## Leader election with Chubby

1. All candidates try to acquire the lock on a well-known file, e.g. `/ls/cell/myservice/master`.
2. The winner becomes leader and **writes its identity** into the file.
3. Others watch the file (events) to know who the leader is and to retry if the lock is released.
4. If the leader dies, its **session** expires, the lock is released, and another candidate wins.

## Sessions and KeepAlives

- A client keeps a **session** with the master using periodic **KeepAlive** RPCs, and the master extends a **lease**.
- If KeepAlives stop, the client enters **jeopardy**: it empties its cache and waits through a **grace period** (default 45 seconds) in case the master is failing over.
- If the session can't be re-established in time, the client's locks and ephemeral handles are released.

## Caching

Chubby became popular (also as a name service), so read load was a concern. Clients **cache file data and metadata**, and the master **invalidates** caches before allowing a modification. A write waits until all caches are invalidated, so clients never read stale data from cache while their session is valid. This made Chubby scale to tens of thousands of clients per cell.

## The stale lock holder problem and sequencers

The classic danger:

1. Client A holds a lock and starts a write to storage server S.
2. A pauses (long GC, network delay). Its session expires; the lock is released.
3. Client B gets the lock and writes to S.
4. A wakes up and its old, delayed write arrives at S, **overwriting B's** data.

Chubby's answer: when a client holds a lock, it can request a **sequencer**, an opaque string containing the lock name, mode and a **generation number**. It passes the sequencer with its requests to S, and S **checks it is still current** (or that its generation is not older than the latest seen) before acting. Delayed requests from the old holder are rejected.

> **Key idea:** A lock in a distributed system is a **lease**, not a guarantee. Any resource protected by it must reject requests from expired holders. This is what **fencing tokens** are.

## Lessons the paper reports from production

- **Developers misuse services in unexpected ways.** Chubby became a name service (DNS replacement) and a config store, far beyond locking.
- **Caching was essential**; so was limiting how often clients poll and how big files can be.
- **Abusive clients** needed quotas and review of new users.
- **Failover must be planned.** Clients going through a master failover must not see sessions disappear unnecessarily (hence the grace period).
- **Coarse-grained locks are the sweet spot.** Fine-grained locking (per request) would need far more throughput and different trade-offs.

## Where you see it today

- **ZooKeeper** (Yahoo, then Apache): similar goals but exposes primitives (znodes, ephemeral sequential nodes, watches) instead of locks.
- **etcd**: Raft-based key/value store with leases and watches, the brain of Kubernetes.
- **Kubernetes Lease objects**, **Spring Integration leader election**, **ShedLock** for scheduled jobs: all variations of "elect one leader with a lease".

## Applying it as a Java / Spring Boot engineer

1. **Don't build your own leader election.** Use Kubernetes leases, ZooKeeper/Curator recipes, etcd, or ShedLock (DB-backed) for "run this scheduled job on one instance only".
2. **Always add fencing.** Store a version or token with the resource and reject writes with an older token (an optimistic-locking `@Version` column is a simple form).
3. **Make lease timeouts longer than your worst GC pause**, and tune GC (G1/ZGC) for latency-sensitive leaders.
4. **Cache coordination data**, but understand when it's invalidated.
5. **Keep coordination data small.** etcd and ZooKeeper aren't databases; storing large blobs there is a common outage cause.

## Interview questions

**Q: Why did Google build a lock service instead of a Paxos library?**
It was easier for existing apps to adopt, let apps publish small results like the current master, offered a familiar file/lock interface, and didn't require each app to run its own quorum.

**Q: How does Chubby prevent a delayed request from an old lock holder from causing damage?**
Sequencers: the lock holder attaches a lock generation token to requests, and servers reject requests whose token is stale.

**Q: What are coarse-grained locks and why did Chubby target them?**
Locks held for long periods (like leadership), so lock traffic is low and brief Chubby unavailability doesn't stall clients. Fine-grained locks would need much higher throughput.
