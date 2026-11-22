## In one minute

- Discord's Cassandra cluster grew from 12 nodes (2017) to **177 nodes** storing **trillions of messages**. It became a **high-toil** system with **unpredictable latency** and constant firefighting.
- Causes: **hot partitions** (popular channels), **JVM garbage-collection pauses**, and **compaction backlogs** that made maintenance expensive.
- They migrated to **ScyllaDB** (a C++ Cassandra-compatible database), added a **Rust "data services" layer** that **coalesces** duplicate requests, and moved trillions of messages with **no downtime**.
- Result: the cluster shrank from **177 to 72 nodes**, with much lower and steadier tail latency.

## What went wrong with Cassandra

### Hot partitions
Messages are partitioned by `(channel_id, bucket)`. When a big server has an announcement or a busy event, **huge numbers of users read the same channel** at once. All those reads hit the **same partition**, on the same few nodes. Those nodes slow down, and because the cluster uses quorum reads, the slowness spreads to queries that touch those nodes too.

### Garbage collection
Cassandra runs on the **JVM**. Under load, **GC pauses** caused big latency spikes. Discord's team spent a lot of time tuning GC, and still had nodes paused at bad moments.

### Compaction and maintenance
Cassandra must **compact** SSTables in the background. When nodes fell behind on compaction, reads got slower (more files to check), creating a vicious cycle. Operations like node repairs and rotations became painful and risky at 177 nodes.

They describe the cluster as their "most toilsome" system: lots of on-call work, manual intervention and fear of maintenance.

## Why ScyllaDB

- **Cassandra-compatible** (same data model and query language), so the application and schema could largely stay.
- Written in **C++**, so **no garbage collector**.
- A **shard-per-core** architecture that isolates workloads per CPU core.
- Discord had already migrated **every other database** to ScyllaDB by 2020 and gained operational experience. The message cluster was the last one.

## The key architectural addition: data services

Discord built an intermediary layer of **data services** in **Rust** between the API monolith and the database:

1. **Request coalescing**: if many users request the **same data at the same time** (the hot-partition scenario), the data service sends **one query** to the database and shares the result with all waiting requests.
2. **Consistent-hash routing**: requests for the same channel are routed to the **same data service instance**, which makes coalescing effective.
3. The API talks to data services over gRPC; the database is shielded from thundering herds.

> **Key idea:** Many identical concurrent reads should become one database query. Coalescing (single-flight) protects databases from hot keys.

## The migration

Requirements: migrate **trillions of messages**, **with no downtime**, **quickly** (Cassandra was getting worse).

1. **Dual-write**: new messages are written to both Cassandra and ScyllaDB from a cut-over point.
2. **Backfill** historical messages. Their first plan used a Spark-based migrator, estimated to take months. They instead wrote a **custom migrator in Rust** (reusing their data-services code), which read token ranges from Cassandra, checkpointed progress in SQLite, and wrote into ScyllaDB. Discord reported it ran at millions of messages per second and finished in about **9 days**.
3. **Validate** by comparing a sample of reads from both databases.
4. **Cut over** reads, then decommission Cassandra.

## Results

- **177 Cassandra nodes → 72 ScyllaDB nodes**, with much more disk per node.
- **Tail latencies dropped sharply and became stable** (Discord reported p99 reads around 15 ms versus 40 to 125 ms before, and inserts around 5 ms versus 5 to 70 ms).
- During a later huge traffic event (they cite the **World Cup final**), the system stayed healthy despite massive spikes in message activity.

## Lessons

1. **JVM GC is a real tail-latency risk** for large-heap, high-throughput storage systems.
2. **Hot keys need a layer of protection**: coalescing or caching in front of the database.
3. **Route by key** (consistent hashing) to make per-key optimisations possible.
4. **Migrations: dual-write → backfill → validate → cut over**, and invest in tooling (their custom migrator beat the generic plan by a huge margin).
5. **Operational toil is a valid reason to re-architect.**

## Use it in your Spring Boot services

1. **Coalesce concurrent loads** for hot keys. Caffeine's `AsyncLoadingCache` ensures only one load per key at a time:
   ```java
   AsyncLoadingCache<String, Channel> cache = Caffeine.newBuilder()
       .expireAfterWrite(Duration.ofSeconds(2))
       .buildAsync(id -> repository.loadChannel(id));  // concurrent gets share one load
   ```
2. **Route by key** to instances (Kafka partitioning, sticky routing) when you need per-key batching or caching.
3. **Watch GC metrics** (pause times via Micrometer); consider ZGC for large heaps; keep heaps reasonable.
4. **Plan migrations** with dual writes, idempotent backfill with checkpoints, and sampled verification.

## Interview angle

**Q: What is request coalescing and when do you need it?**
Merging concurrent identical requests into a single backend call and sharing the result. It's essential for hot keys, where many users request the same data at once.

**Q: How do you migrate a huge live database without downtime?**
Dual-write new data to both stores, backfill historical data with a resumable, idempotent migrator, verify consistency with sampled reads, then switch reads and retire the old store.
