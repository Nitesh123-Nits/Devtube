## In one minute

- In the cloud, the bottleneck for a relational database isn't CPU or disk speed but the **network**. A traditional MySQL write turns into many network I/Os once storage is replicated.
- Aurora's big idea: **"the log is the database."** The database instance sends **only redo log records** to a smart, distributed **storage service**, which builds data pages itself.
- Storage is split into **10 GB segments**, each replicated **6 ways across 3 Availability Zones**, with **write quorum 4/6** and **read quorum 3/6**.
- Results: much higher write throughput than mirrored MySQL, near-instant crash recovery, and read replicas that share the same storage with only milliseconds of lag.

## Why this paper matters

Aurora is the clearest example of **separating compute from storage** for a relational database, a pattern now used by Azure SQL Hyperscale, Google AlloyDB, Neon and others. It also teaches quorum design from first principles: picking quorum sizes from the failures you must survive.

## The problem with traditional databases in the cloud

A standard MySQL write involves writing:

1. the **redo log** (WAL),
2. the **binlog** (for replication),
3. the modified **data pages**,
4. the **double-write buffer** (protection against torn pages),
5. metadata files.

If storage is mirrored across zones (for example EBS volumes mirrored, plus a standby instance), each of these writes is **amplified** across the network, and many happen **synchronously**, adding latency at every step. The paper's mirrored-MySQL comparison shows how much I/O this creates.

## The key idea: offload redo processing to storage

In Aurora:

- The database instance writes **only redo log records** to storage. **No data pages, no double-write buffer, no binlog** needed for storage replication (binlog only if you replicate to external MySQL).
- Each storage node receives log records, persists them, and **applies them to data pages in the background** (or on demand when a page is read).
- The paper reports dramatically fewer I/Os per transaction than mirrored MySQL (on the order of tens of times fewer), and much higher throughput.

> **Key idea:** Ship the smallest thing that captures the change (the log record), and let storage do the rest close to the data.

## Durability at scale: why 6 copies and 4/6 quorums

Aurora wants to survive:

- the loss of an **entire Availability Zone (AZ)** **plus one more node** without losing data, and
- the loss of an **entire AZ** without losing **write** availability.

With 2 copies per AZ across 3 AZs (6 total):

- **Write quorum Vw = 4**: lose an AZ (2 copies) and 4 remain, so writes continue.
- **Read quorum Vr = 3**: lose an AZ plus one more node (3 copies) and 3 remain, enough to read and rebuild.
- Vr + Vw > V (3 + 4 > 6), so reads and writes always overlap; Vw > V/2 so two writes can't both succeed independently.

### Segmented storage for fast repair

Storage is divided into **10 GB segments**; each segment's six copies form a **Protection Group**. A 10 GB segment can be re-replicated in seconds over a fast network, making the window of vulnerability (when a second failure could cause loss) tiny. This also lets AWS do maintenance (patching, heat management) by marking nodes as failed and letting repair handle it.

## The write path in detail

1. The database receives a transaction; it generates **redo log records**, each with a **Log Sequence Number (LSN)**.
2. Log records are batched and sent to the six storage nodes for the relevant segments.
3. A storage node: receives the record and adds it to an in-memory queue → **persists** it and **acknowledges** → then, asynchronously, sorts and fills gaps with peers (**gossip**), coalesces records into data pages, backs up to S3, garbage-collects old versions, and validates checksums.
4. The database tracks the **Volume Durable LSN (VDL)**: the highest LSN below which all records are durable on a write quorum. A transaction commit is acknowledged once its commit LSN is ≤ VDL.

Only steps up to "persist and acknowledge" are on the critical path, keeping latency low.

## Reads and replicas

- Normally the database reads pages from its **buffer cache**; on a miss it reads from a storage node that's known to be up to date (no read quorum needed in the normal case, because the database tracks which nodes have which LSNs).
- **Read replicas** (up to 15) attach to the **same storage volume**. The writer streams log records to replicas so they update their caches; there's no separate storage copy. Replica lag is typically milliseconds.

## Crash recovery

In traditional databases, recovery **replays the redo log** from the last checkpoint before opening, which can take minutes. In Aurora, storage nodes **continuously apply** log records, so after a crash the database only needs to find the durable point (VDL) and discard records beyond it. Recovery takes **seconds**, independent of write volume.

## Trade-offs and limits

- The original design has a **single writer** instance; write scaling is vertical. (Aurora later added multi-master variants with limits.)
- **Tightly coupled to AWS infrastructure**: AZs, S3 backups, its internal storage fleet.
- Storage I/O is a separately billed cost dimension, which surprises teams with heavy write workloads.

## Where you see it today

Amazon Aurora (MySQL and PostgreSQL compatible), Azure SQL Hyperscale, Google AlloyDB, Neon (serverless Postgres), and in general the trend of **log-shipping, disaggregated storage** for cloud databases.

## Applying it as a Java / Spring Boot engineer

1. **Use the reader endpoint** for read-heavy queries and the writer endpoint for writes (Spring's `AbstractRoutingDataSource` or separate DataSources with `@Transactional(readOnly = true)` routing).
2. **Expect fast failover, but still a blip**: configure HikariCP timeouts, retries and the AWS JDBC wrapper, which can reconnect quickly after failover.
3. **Batch writes**: fewer, larger transactions reduce log records and cost.
4. **Design quorums from failure scenarios**, as Aurora did, when configuring Kafka (`min.insync.replicas`), Cassandra (RF/CL) or any replicated store: decide which failures you must survive, then size.
5. **Reduce what you send over the network**: the same thinking applies to APIs and events (send deltas, compress, avoid chatty calls).

## Interview questions

**Q: What does "the log is the database" mean in Aurora?**
The compute node sends only redo log records to storage; storage nodes persist them and construct data pages themselves, eliminating most network I/O from page writes.

**Q: Why 6 copies across 3 AZs with 4/6 write and 3/6 read quorums?**
It lets Aurora keep writing after losing a whole AZ, and keep reading and repairing after losing an AZ plus one more node, while quorums still overlap.

**Q: Why is Aurora's crash recovery fast?**
Storage nodes apply log records continuously in the background, so the database doesn't replay the log at startup. It just determines the durable LSN and continues.
