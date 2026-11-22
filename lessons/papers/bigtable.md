## In one minute

- Bigtable is Google's distributed storage for **structured data at petabyte scale** (web index, Google Earth, Analytics).
- Its data model: a **sparse, sorted, multi-dimensional map**: `(row key, column, timestamp) → value`.
- Tables are split by row range into **tablets** spread across tablet servers. It runs on top of **GFS** (files) and **Chubby** (locks and master election).
- Its storage engine (**commit log + memtable + immutable SSTables + compaction**) is the famous **LSM tree** design used by HBase, Cassandra, RocksDB and LevelDB.

## Why this paper matters

If you've ever used HBase, Cassandra, ScyllaDB, Google Cloud Bigtable, RocksDB or Kafka Streams state stores, you've used Bigtable's ideas. Understanding the LSM tree (why writes are cheap, why reads may be slower, what compaction does) is essential for tuning any of these.

## The data model

```
(row: string, column: "family:qualifier", time: int64) → bytes
```

- **Row keys** are arbitrary strings, kept in **sorted order**. Reads and writes to a single row are **atomic**, which is the only transaction Bigtable offers.
- **Column families** group related columns (e.g. `anchor:`, `contents:`). They are declared up front, are few, and are the unit of access control and storage settings. Columns inside a family (`anchor:cnn.com`) can be created freely, with millions per row if needed.
- **Timestamps** keep multiple versions of a cell. Garbage collection keeps "last N versions" or "versions newer than X".
- **Sparse**: empty cells cost nothing.

### The famous Webtable example

Row key = reversed URL (`com.cnn.www`), so pages from the same domain sit next to each other in sort order.

| Row | contents: | anchor:cnnsi.com | anchor:my.look.ca |
|---|---|---|---|
| com.cnn.www | `<html>…` (3 versions) | "CNN" | "CNN.com" |

> **Key idea:** In Bigtable-style stores, **row key design is your schema design.** It decides locality, scan efficiency and hot spots.

## Architecture

- **Tablets**: a contiguous range of rows (roughly 100 to 200 MB). Tables start as one tablet and split as they grow.
- **Tablet servers** each serve many tablets (tens to a thousand) and handle reads and writes.
- **Master** assigns tablets to servers, balances load, handles splits and schema changes. Clients rarely talk to it.
- **Chubby** stores the root location, tracks live tablet servers (each holds a lock file) and ensures a single active master.
- **Finding a tablet**: a three-level hierarchy (Chubby file → root tablet → METADATA tablets → user tablet), with client-side caching so most lookups need no network trip.

## The storage engine: LSM tree

### Write path

1. Append the mutation to a **commit log** in GFS (durability).
2. Insert it into the **memtable**, a sorted in-memory buffer.
3. When the memtable is big enough, freeze it and write it to GFS as an **SSTable**: an immutable, sorted file of key/value pairs with a block index.

Writes are **sequential appends**: very fast, no random disk I/O.

### Read path

A read must merge the **memtable** and **all SSTables** for that tablet, because the latest value of a key can be anywhere. To make this fast:

- **Bloom filters** per SSTable answer "definitely not here" without touching disk.
- **Block cache** and **scan cache** keep hot data in memory.
- **Locality groups** store column families that are read together in separate SSTables, optionally in memory.

### Compaction

- **Minor compaction**: flush the memtable to a new SSTable.
- **Merging compaction**: merge a few SSTables plus the memtable into one.
- **Major compaction**: rewrite everything into a single SSTable and **physically drop deleted data**. Deletes are first written as markers (tombstones) and only disappear here.

> **Key idea:** LSM trees trade **read amplification** (check several files) and **background compaction work** for **very cheap writes**.

## Recovery

A tablet server's state is the memtable (lost on crash) plus SSTables and commit log (safe in GFS). A new server reloads SSTables and **replays the commit log** from the last flush point. Bigtable uses one commit log per tablet server (not per tablet) to keep writes sequential, then sorts the log on recovery so each tablet reads only its entries.

## Trade-offs and limits

- **No multi-row transactions** and no secondary indexes; applications design around this. Google later built Megastore and Spanner for transactions.
- **Hot spots**: sorted keys mean sequential keys (timestamps, increasing IDs) all hit the last tablet.
- **Compaction** costs disk and CPU and can affect latency.

## Where you see it today

- **HBase**: an open-source clone on HDFS + ZooKeeper (Region = tablet, RegionServer = tablet server).
- **Cassandra / ScyllaDB**: Bigtable's storage engine plus Dynamo's distribution.
- **LevelDB / RocksDB**: the SSTable/LSM engine as a library (used by Kafka Streams, CockroachDB, TiKV, MyRocks).
- **Google Cloud Bigtable**: the service itself.

## Applying it as a Java / Spring Boot engineer

1. **Design keys for your queries.** Put what you filter or scan by first; reverse domains or prefix by tenant for locality.
2. **Avoid monotonically increasing keys** in sorted stores: salt (`hash(id) % 16 + id`) or use reversed timestamps to spread writes.
3. **Know the LSM costs**: heavy deletes create tombstones (Cassandra read-time pain); compaction settings affect latency; Bloom filters are why point reads stay fast.
4. **Keep one-row atomicity in mind.** If two pieces of data must change atomically in Bigtable-style stores, put them in the same row.

## Interview questions

**Q: Explain the LSM tree write and read path.**
Writes go to a commit log and an in-memory memtable, flushed as immutable sorted SSTables; reads merge memtable and SSTables, using Bloom filters and caches; compaction merges files and purges deletes.

**Q: Why might a Bigtable/HBase table get a hot spot?**
Rows are sorted by key, so sequential keys like timestamps all go to the same tablet. Salting or hashing keys spreads load.

**Q: What does Chubby do for Bigtable?**
It ensures a single master, stores the bootstrap location of tablet metadata, and tracks live tablet servers through lock files.
