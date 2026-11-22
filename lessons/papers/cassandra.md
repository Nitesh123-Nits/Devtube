## In one minute

- Facebook needed **Inbox Search**: huge write volume (every message indexed), replication across data centres, and **no single point of failure**.
- Cassandra combines **Dynamo's distribution** (masterless ring, replication, gossip, tunable consistency) with **Bigtable's data model and storage engine** (column families, commit log, memtable, SSTables, compaction).
- It's optimised for **very high write throughput** and **always-on** operation across data centres.
- Open-sourced in 2008, it became **Apache Cassandra**, used by Netflix, Apple, Discord (before ScyllaDB) and many others.

## Why this paper matters

The Cassandra paper is short, but it shows how two big ideas (Dynamo and Bigtable) fit together into a practical database. Cassandra is still one of the most common answers in system design interviews for "write-heavy, globally distributed data" such as messages, events, IoT readings and activity feeds.

## The data model

- A **table** (originally a column family) holds **rows** identified by a key.
- Each row has many **columns**; columns are grouped and sorted, and rows can be very wide.
- Operations on a single row key are **atomic** per replica.
- In modern CQL terms: the **partition key** decides which nodes store the data; **clustering columns** decide the sort order within the partition.

## Distribution (from Dynamo)

### Partitioning

- **Consistent hashing** places nodes and keys on a ring using an order-preserving or random hash.
- The paper describes **moving lightly loaded nodes** around the ring to balance load (Dynamo used virtual nodes instead; modern Cassandra also uses vnodes).

### Replication

- Each key is replicated to **N** nodes (the replication factor).
- Strategies: "Rack Unaware" (next N-1 nodes), "Rack Aware" and "Datacenter Aware" (spread replicas across racks and data centres).
- An elected **leader** (via ZooKeeper in the original design) assigns token ranges and ensures each node holds replicas for at most N-1 ranges. This is a coordination role, not a request bottleneck.

### Membership and failure detection

- **Gossip** (Scuttlebutt-based) spreads membership and state.
- **Phi accrual failure detector**: instead of "up/down", each node computes a **suspicion level φ** based on heartbeat arrival history. Higher φ means more likely dead. This adapts to network conditions and is far more robust than fixed timeouts.

## Storage engine (from Bigtable)

### Write path

1. Append to a **commit log** on a dedicated disk (sequential, durable).
2. Update the in-memory **memtable**.
3. When the memtable is full, flush it to disk as an immutable **SSTable** (data file plus index plus **Bloom filter**).

No reads are needed to write, and there are no in-place updates, which is why writes are so fast.

### Read path

1. Check the memtable.
2. Check SSTables newest to oldest, using **Bloom filters** to skip files that can't contain the key, and an index to jump to the right block.
3. Merge results (newest timestamp wins).

### Compaction

Background merging of SSTables keeps reads fast and removes overwritten and deleted data. Deletes are written as **tombstones** and only purged after a grace period during compaction.

## Tunable consistency

Each request chooses a consistency level:

| Level | Meaning |
|---|---|
| ONE | One replica responds: fastest, most available |
| QUORUM | Majority of all replicas |
| LOCAL_QUORUM | Majority in the local data centre: common for multi-DC |
| ALL | Every replica: strongest, least available |

With replication factor 3, **QUORUM write + QUORUM read** (2 + 2 > 3) gives read-your-writes. **Read repair** and **anti-entropy repair** (Merkle trees) bring stale replicas up to date.

> **Key idea:** Cassandra lets each query pick its own point on the consistency/availability/latency curve.

## The Inbox Search use case

- Two kinds of search: **term search** (row key = user id, columns = words, values = message ids) and **interactions** (row key = user id, columns = recipient ids).
- The paper describes how it handled Facebook's scale at the time with low read latencies (a few tens of milliseconds on average).

## Trade-offs and limits

- **Query flexibility is limited**: you design one table per query pattern; no joins; secondary indexes are limited.
- **Large partitions and tombstones** cause latency spikes and GC pressure (Discord's 2023 post is a real example).
- **Eventual consistency** at lower levels means stale reads are possible.
- **JVM garbage collection** affects tail latency (one reason ScyllaDB rewrote it in C++).

## Where you see it today

Apache Cassandra, DataStax Astra, ScyllaDB (C++ rewrite), Amazon Keyspaces (CQL-compatible), and the general "wide-column, write-optimised, multi-DC" pattern.

## Applying it as a Java / Spring Boot engineer

1. **Query-first modelling.** Write the queries, then create one table per query (Spring Data Cassandra, `@Table`, `@PrimaryKeyColumn`). Denormalise freely.
2. **Choose the partition key carefully.** It must spread load *and* keep partitions bounded. Add a time bucket (e.g. `(channel_id, bucket)`) for time-series data.
3. **Avoid delete-heavy patterns** (queues on Cassandra are a classic anti-pattern because of tombstones). Use TTLs and time-window compaction for time series.
4. **Use LOCAL_QUORUM** for reads and writes in multi-region setups; use idempotent writes so retries are safe.
5. **Monitor**: partition sizes, tombstone warnings, p99 read latency, pending compactions.

## Interview questions

**Q: What did Cassandra take from Dynamo and from Bigtable?**
From Dynamo: the masterless ring, replication, gossip and tunable consistency. From Bigtable: the column-family model and the LSM storage engine (commit log, memtable, SSTables, compaction).

**Q: Why are Cassandra writes fast?**
A write is a sequential commit-log append plus an in-memory update; no read-before-write and no random I/O.

**Q: What is the phi accrual failure detector?**
Instead of a fixed timeout, each node outputs a suspicion level based on the statistics of heartbeat arrivals, adapting to network conditions.
