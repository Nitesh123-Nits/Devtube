## In one minute

- Google needed to store **huge files** (many GB each) across **thousands of cheap machines** where disks, machines and networks fail every day.
- Design: **one master** keeps all the metadata in memory; many **chunkservers** store the data in **64 MB chunks**, each replicated **3 times**.
- Clients ask the master *where* data is, then read and write **directly** with chunkservers, so the master never becomes a data bottleneck.
- Built for **large sequential reads and appends**, not random overwrites, with a deliberately **relaxed consistency** model the applications are written to tolerate.
- It became the blueprint for **HDFS** and the whole Hadoop ecosystem.

## Why this paper matters

GFS shows how to design a storage system from **real workload observations** instead of textbook requirements. Its patterns are everywhere: separating metadata from data, big blocks, replication with leases, "failure is normal". If you understand GFS, HDFS, S3-style object stores and Kafka's log segments make much more sense.

## The assumptions that drove the design

1. **Component failures are the norm.** With thousands of commodity machines, something is always broken. Monitoring, replication and automatic recovery are mandatory.
2. **Files are huge.** Multi-GB files are common. Managing billions of tiny files is not the goal.
3. **Most writes are appends.** Data is written once (crawls, logs) and then read, usually sequentially. Random overwrites are rare.
4. **Throughput beats latency.** Batch jobs care about bandwidth, not single-request speed.
5. **Co-design with applications.** Google controlled both, so the file system could push some work (like handling duplicates) onto apps.

## Architecture

```
            metadata                     data
 Client  ───────────────►  Master       (never through master)
   │                       (in memory:
   │                        namespace,
   │                        file → chunks,
   │                        chunk → servers)
   └────────── read / write ──────────► Chunkservers (64 MB chunks, 3 replicas)
```

### The master

- Holds the **namespace** (directories and files), the **file → chunk handles** mapping, and **chunk locations**, all **in memory** for speed (about 64 bytes of metadata per chunk).
- Persists namespace and mapping changes to an **operation log**, replicated to remote machines, with periodic **checkpoints**.
- Does **not** persist chunk locations: it asks chunkservers at startup and via heartbeats. The chunkserver is the source of truth for what it stores.
- Handles background work: re-replication, rebalancing, garbage collection of deleted files.

### Chunks and chunkservers

- Files are split into fixed **64 MB chunks**, each with a globally unique handle.
- Each chunk is a plain Linux file on a chunkserver, replicated on **3** servers by default (placed across racks).
- Large chunks mean fewer master lookups, fewer metadata entries, and long-lived TCP connections for streaming.

## How a read works

1. The client converts (file name, byte offset) into a chunk index (offset ÷ 64 MB).
2. It asks the master for that chunk's handle and replica locations, and **caches** the answer.
3. It reads directly from the **nearest** replica. The master is out of the loop.

## How a write works: leases and the primary

1. The master grants a **lease** (60 seconds, renewable) for the chunk to one replica: the **primary**.
2. The client **pushes the data** to all replicas along a chain (each server forwards to the next closest), which uses each machine's full outbound bandwidth. Data sits in a buffer; nothing is applied yet.
3. The client sends the **write request** to the primary. The primary assigns a **serial order** to all mutations it has received and applies them.
4. The primary forwards the order to the secondaries, which apply mutations in the same order.
5. If all succeed, the client gets success; if some fail, the client retries.

> **Key idea:** Separate **data flow** (pipelined along a chain, network-efficient) from **control flow** (primary decides the order). The lease gives one replica authority without the master being involved in every write.

## Record append: many writers, one file

Producers (say, hundreds of crawlers) can **append** to the same file concurrently. The client says "append this record", and GFS chooses the offset. The guarantee is **at-least-once, atomically as a contiguous record**. If a replica fails mid-append, the client retries, so a record can appear **more than once**, and replicas may contain padding.

Applications handle this with **checksums** (skip corrupt or padded regions) and **unique record IDs** (drop duplicates). That's the co-design trade-off: a simpler, faster file system in exchange for smarter readers.

## Consistency model (simplified)

- Metadata operations (create, rename) are atomic, handled by the master.
- After a successful write with no concurrent writers, the region is **defined**: everyone sees the written data.
- With concurrent writers, the region is **consistent but undefined**: all replicas match, but data may be a mix of fragments.
- A failed write leaves the region **inconsistent**.

## Fault tolerance

- **Master**: operation log replicated; fast restart from checkpoint; "shadow masters" give read-only access if it's down.
- **Chunkservers**: heartbeats; the master re-replicates chunks whose replica count drops, prioritising chunks with the fewest replicas.
- **Data integrity**: each chunkserver checksums 64 KB blocks and verifies on read, since disks silently corrupt data.
- **Stale replicas**: chunk **version numbers** detect replicas that missed updates while down; they are garbage-collected.
- **Deletion**: lazy. Files are renamed to hidden names and removed later, which is simpler and safer.

## Trade-offs and limits

- **The single master** is simple and gives global knowledge for placement, but limits the number of files (memory) and is a bottleneck for metadata-heavy work. Google later replaced GFS with **Colossus** (distributed metadata).
- **64 MB chunks** are bad for small files (one small hot file = one hot chunkserver).
- **Relaxed consistency** pushes complexity to applications.

## Where you see it today

- **HDFS**: NameNode = master, DataNodes = chunkservers, blocks (128 MB by default) replicated 3×.
- **Kafka** log segments and **object stores** follow the "big immutable files, metadata separate" idea.
- **Leases + primary** is the standard way to give one replica temporary authority.

## Applying it as a Java / Spring Boot engineer

1. **Keep coordinators off the data path.** For example, a service that issues pre-signed S3 URLs lets clients upload directly instead of streaming files through your JVM.
2. **Design for failure as normal:** retries with idempotency, checksums for important payloads, and automatic recovery rather than manual runbooks.
3. **Prefer append-only data** where you can (event logs, audit tables). It's simpler to replicate and reason about.
4. **At-least-once + dedup is a valid design.** It's exactly how Kafka consumers should work: idempotent processing keyed by a unique event id.

## Interview questions

**Q: How does GFS avoid the master becoming a bottleneck?**
The master only serves metadata (cached by clients); all data flows directly between clients and chunkservers, and chunks are large so lookups are rare.

**Q: What is a lease used for?**
The master grants one replica a time-limited lease to be primary, which orders all mutations for that chunk without involving the master in each write.

**Q: Why can record append produce duplicates?**
If an append fails on some replica, the client retries; replicas that succeeded the first time now hold the record twice. Readers deduplicate with record IDs.
