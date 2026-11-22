## In one minute

- **Consensus** = several processes must agree on one value (commit or abort, who is leader, what is the next log entry).
- FLP proves: in a **fully asynchronous** system (no limit on how long messages or processing take), **no deterministic algorithm can guarantee** reaching consensus if **even one** process may crash.
- The root reason: you can never tell a **crashed** process from a **slow** one.
- Real systems escape by assuming the network is *eventually* well-behaved (timeouts), or by using randomness. They stay **always safe**, but only **make progress when the network cooperates**.

## Why this paper matters

FLP explains why every consensus system you use (ZooKeeper, etcd, Kafka's KRaft, Raft in CockroachDB) is designed the way it is: they **never** give wrong answers, but they **can stall** during bad network conditions. It also explains why timeouts are always a guess, and why your distributed lock needs fencing.

## The setting

- Processes communicate only by messages.
- **Asynchronous**: messages always arrive eventually, but there is no upper bound on delay, and processes can be arbitrarily slow.
- At most **one** process may crash (stop silently). No lying or corrupt behaviour, just stopping.
- The algorithm is **deterministic**: same inputs and message order, same behaviour.

A correct consensus algorithm needs:

1. **Agreement**: all non-crashed processes decide the same value.
2. **Validity**: the decided value was proposed by someone.
3. **Termination**: every non-crashed process eventually decides.

## The intuition behind the proof

You don't need the formal proof. Here's the shape of it:

1. Call a system state **bivalent** if the final decision could still go either way (0 or 1), and **univalent** if the outcome is already fixed.
2. FLP shows there is always a **bivalent starting state**: some input mix where the outcome depends on message timing.
3. Then the key step: from any bivalent state, an adversary who controls **message delays** can always delay one critical message so the system moves to *another* bivalent state.
4. Repeat forever: the system never decides. Because delays are unbounded, the algorithm can't say "that process must have crashed, I'll move on". It might be wrong, and moving on could break agreement.

> **Key idea:** The algorithm must wait for a process that might be dead, or proceed without one that might be alive. In a fully asynchronous world, neither choice is always safe *and* live.

## What FLP does *not* say

- It does **not** say consensus is impossible in practice. Real networks are usually fast; consensus succeeds almost all the time.
- It's a statement about **guarantees** in the **worst case**, for **deterministic** algorithms in **pure asynchrony**.
- It applies even with just **one** crash, which is why it's so striking.

## The three escape hatches

| Escape | Idea | Used by |
|---|---|---|
| Partial synchrony | Assume that after some unknown time, messages arrive within a bound. Use timeouts and leader election. | Paxos, Raft, Zab (ZooKeeper), PBFT |
| Randomisation | Flip coins so the adversary can't steer forever; termination happens with probability 1. | Ben-Or, some blockchain protocols |
| Failure detectors | Give processes an (imperfect) oracle that eventually suspects crashed nodes correctly. | Theoretical basis for many protocols |

Raft is the clearest example: **safety** (no two leaders committing conflicting entries) never depends on timing. **Liveness** (electing a leader and making progress) relies on timeouts working "most of the time". During a long network storm Raft may elect no leader, and the cluster becomes unavailable but never inconsistent.

## Safety vs liveness: the lesson to carry

- **Safety** = nothing bad happens (no two different values decided, no double-spend).
- **Liveness** = something good eventually happens (a decision is reached, a request completes).

FLP forces a choice in the worst case. Good systems choose **safety always, liveness usually**.

## Where you see it today

- **etcd / ZooKeeper / KRaft** pause writes when they can't reach a quorum, rather than risk split-brain.
- **Kubernetes** leader election for controllers uses leases with timeouts. A slow-but-alive leader can lose its lease, so controllers must handle that.
- **Distributed locks** (Redis, ZooKeeper) can't know whether a lock holder has crashed or just paused (for example in a long GC). Hence **fencing tokens**.

## Applying it as a Java / Spring Boot engineer

1. **Timeouts are guesses.** A timeout means "I stopped waiting", not "it failed". The remote side may still complete the work, so make operations **idempotent**.
2. **Use fencing tokens with locks.** When you take a lock, get a monotonically increasing token; the storage layer rejects writes with an older token. A JVM that paused for 30 seconds in GC and wakes up still "holding" the lock can't corrupt data.
3. **Prefer pausing to guessing for money.** For payments and inventory, design for "unavailable for a moment" rather than "possibly double-processed".
4. **Expect your consensus dependencies to stall.** If ZooKeeper or etcd loses quorum, your app should degrade gracefully (cached config, read-only mode), not crash-loop.

## Interview questions

**Q: What does FLP prove?**
In an asynchronous system where even one process may crash, no deterministic algorithm can guarantee consensus terminates, because a crashed process is indistinguishable from a slow one.

**Q: So how do Raft and Paxos work?**
They assume partial synchrony: they are always safe, and they make progress once timeouts behave, using leader election with randomized timeouts.

**Q: Why do distributed locks need fencing tokens?**
Because a lock holder can't know it lost its lease (it may have paused), and others can't tell it apart from a crashed holder; the token lets storage reject stale writers.
