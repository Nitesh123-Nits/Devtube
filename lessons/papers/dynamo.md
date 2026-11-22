## In one minute

- Amazon decided some services, like the **shopping cart**, must **always accept writes**, even during server failures and network partitions. A rejected "add to cart" costs money and trust.
- Dynamo is a **leaderless key-value store** that chooses **availability over consistency** and lets the **application resolve conflicts**.
- It combines a toolbox of techniques: **consistent hashing with virtual nodes**, **N/R/W quorums**, **vector clocks**, **sloppy quorums with hinted handoff**, **Merkle-tree anti-entropy**, and **gossip** membership.
- It inspired **Cassandra, Riak and Voldemort**, the whole AP NoSQL family.

## Why this paper matters

Dynamo is the best single paper for learning the **building blocks** of distributed databases. Almost every system design interview about a key-value store, cache cluster or distributed counter uses ideas from it, especially consistent hashing and quorums.

## Requirements that shaped it

- **Always writeable**: availability is the top priority.
- **Simple key/value API**: `get(key)` and `put(key, context, object)`; objects usually under 1 MB; no relational queries.
- **Tail latency SLAs**: Amazon measured at the **99.9th percentile**, not the average, because the slowest requests are often from the best customers (with the longest histories).
- **Incremental scalability**: add nodes one at a time, no downtime.
- **Symmetry and decentralisation**: no master, every node has the same responsibilities.
- Runs inside Amazon's trusted network, so no Byzantine (malicious node) concerns.

## Technique 1: Consistent hashing with virtual nodes

- Hash each key onto a **ring** (0 to 2^128). Each node owns positions on the ring; a key is stored on the first node clockwise from its hash.
- When a node joins or leaves, only keys in its neighbouring range move, not everything (unlike `hash(key) % N`).
- **Virtual nodes**: each physical node owns **many** positions (tokens). This spreads load evenly, lets a failed node's load spread across many others, and lets bigger machines take more tokens.

## Technique 2: Replication and the preference list

- Each key is stored on **N** nodes: its coordinator plus the next N-1 **distinct physical** nodes clockwise. This list is the key's **preference list**.
- Any node can receive a request; it's forwarded to a node from the preference list, which acts as **coordinator**.

## Technique 3: Quorums (N, R, W)

- **W** = how many replicas must acknowledge a write; **R** = how many must respond to a read.
- If **R + W > N**, read and write sets overlap, so a read sees at least one copy of the latest write.
- A typical configuration from the paper: **(N, R, W) = (3, 2, 2)**.
- Lower W gives faster, more available writes; lower R gives faster reads. Each service tunes its own trade-off.

## Technique 4: Vector clocks and conflict resolution

Because any replica can accept writes during a partition, **conflicting versions** can exist.

- Each version carries a **vector clock**: a list of `(node, counter)` pairs.
- If one clock is ≥ the other in every entry, it's a newer version and replaces the old one.
- If neither dominates, the versions are **concurrent** and both are kept.
- A `get` returns **all** conflicting versions; the **application merges** them and writes back the merged result.

**Shopping cart example**: during a partition, a customer adds a book on one side and a pen on the other. On read, Dynamo returns both carts; the cart service **unions** them, so nothing added is lost. The known downside: an item **deleted** on one side can **reappear** after the merge.

> **Key idea:** The application knows its data best, so Dynamo pushes conflict resolution to the application instead of silently picking a winner.

## Technique 5: Sloppy quorums and hinted handoff

If a node in the preference list is down, a write goes to the **next healthy node** on the ring instead, with a **hint** saying "this belongs to node X". When X recovers, the hint is **handed off** and deleted. Writes keep succeeding during failures; this is the "sloppy" part, since the quorum may not be the key's real home nodes.

## Technique 6: Anti-entropy with Merkle trees

To repair replicas that drifted apart (for example after long failures), nodes compare **Merkle trees**: hash trees over key ranges. Comparing root hashes shows instantly whether ranges match; if not, they descend only into differing branches. Very little data is exchanged to find what's out of sync.

## Technique 7: Gossip membership and failure detection

Nodes periodically exchange membership and token information with random peers, so the whole cluster converges on the same view without a central registry. Failure detection is **local**: if node A can't reach B, A routes around B. Admins explicitly add and remove nodes; temporary outages are not treated as permanent removals.

## Summary table: problem → technique

| Problem | Technique | Advantage |
|---|---|---|
| Partitioning | Consistent hashing + virtual nodes | Incremental scaling |
| High write availability | Vector clocks, reconcile on read | Writes never blocked by conflicts |
| Temporary failures | Sloppy quorum + hinted handoff | Available when replicas are down |
| Permanent failures | Merkle-tree anti-entropy | Efficient background repair |
| Membership | Gossip | No central registry |

## Trade-offs and limits

- **Eventual consistency**: reads can be stale; applications must handle conflicts (and deleted items can reappear).
- **Operational complexity**: tuning N/R/W, repair and hinted handoff is non-trivial.
- **Not DynamoDB**: Amazon DynamoDB (the AWS service, 2012) shares the name and some ideas but uses a different design (leader per partition with Paxos-based replication, conditional writes, strongly consistent read option).

## Where you see it today

- **Cassandra**: consistent hashing ring, vnodes, tunable consistency, hinted handoff, Merkle-tree repair, gossip.
- **Riak**: vector clocks and sibling resolution.
- **Load balancers and caches**: consistent hashing for sticky routing and distributed caches.

## Applying it as a Java / Spring Boot engineer

1. **Use consistent hashing** when sharding caches or routing requests to stateful workers, so adding a node doesn't remap every key.
2. **Choose consistency per feature.** A cart or "likes" can merge; a payment cannot.
3. **Design merge rules** if you accept concurrent writes: union sets, max counters, or CRDTs. Last-write-wins silently loses data.
4. **Measure p99/p99.9 latency**, not averages, and set SLOs on them.
5. **Cassandra settings are Dynamo's knobs**: replication factor = N, consistency level = R/W.

## Interview questions

**Q: Why consistent hashing instead of hash mod N?**
With mod N, changing N remaps almost every key; with a ring, only keys adjacent to the added or removed node move. Virtual nodes keep load balanced.

**Q: What does R + W > N give you?**
Overlapping read and write quorums, so every read contacts at least one replica that has the latest acknowledged write.

**Q: How does Dynamo stay writable when replicas are down?**
Sloppy quorums: writes go to the next healthy nodes with hints, which are handed back when the real owners recover.
