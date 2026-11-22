## In one minute

- Uber started with a Python monolith on **Postgres** (9.2 at the time) and later moved most storage to **MySQL** (including Schemaless). This post explains why, through a deep dive into **how each database stores and replicates data**.
- Main issues: **write amplification** on updates, **heavy physical replication**, a **table corruption** bug, poor **replica MVCC** behaviour, and **hard upgrades**.
- The real lesson isn't "MySQL beats Postgres". It's: **understand your database's internals**, because they decide how it behaves at scale.

## How Postgres stores data (in 9.2)

- Rows are stored as immutable **tuples**. Each tuple has a **ctid**: its physical location on disk (page + offset).
- **An UPDATE never modifies a row in place.** It writes a **new tuple** with a new ctid; the old one stays until vacuum removes it (that's how MVCC works in Postgres).
- **Every index**, primary and secondary, points directly at the **ctid** (the physical location).

### The consequence: write amplification

Update one column of a row in a table with 10 indexes, and Postgres must:

1. write a new tuple,
2. update **all 10 indexes** to point at the new ctid (even indexes on columns that didn't change),
3. write all of that to the **WAL** (write-ahead log).

(Postgres's HOT updates can avoid index updates in some cases, when the new tuple fits on the same page and no indexed column changed; Uber's workload often didn't qualify.)

## How MySQL/InnoDB stores data

- The table is stored **clustered by primary key** (rows live inside the primary key B-tree).
- **Secondary indexes point to the primary key**, not to a physical location.
- Updates are generally **in place**, with old versions kept in the **undo log** (rollback segment) for MVCC.

### The consequence

Update a non-indexed column and **only the primary key index** (the row itself) changes; secondary indexes stay untouched. The cost is that secondary-index lookups need a second lookup through the primary key.

> **Key idea:** "Index points to physical location" vs "index points to primary key" is a fundamental storage design choice, with opposite costs for reads and updates.

## Replication

- **Postgres** (at the time) used **physical replication**: shipping the **WAL**, which describes low-level disk changes (bytes on pages). With write amplification, that's a lot of data, which is expensive across data centres, as Uber needed.
- **MySQL** supports **logical replication** (row-based or statement-based binlog): "this row changed to these values". It's much more compact and works across versions.

## Other problems Uber hit

1. **Table corruption**: a Postgres 9.2 bug made replicas apply WAL incorrectly, leaving some rows with multiple versions visible. Because replication is physical, corruption propagated, and finding it was painful.
2. **Replica MVCC**: a replica applying WAL can't have long queries holding old versions without either delaying replication or **cancelling the query** (hot standby conflicts). Long analytics queries on replicas broke.
3. **Upgrades**: physical replication means the replicas must run the **same major version**; upgrading needed downtime or a complex migration (`pg_upgrade`) for huge datasets. Uber was stuck on old versions.
4. **Connection handling**: Postgres uses a **process per connection** (more memory, slower to create); MySQL uses a **thread per connection**. Uber needed pgbouncer and still had issues with many connections.
5. **Caching**: Postgres relies heavily on the **OS page cache**, plus its own shared buffers, so data can be cached twice; InnoDB manages its own **buffer pool**.

## Fairness notes

- The analysis is based on **Postgres 9.2**; Postgres has improved a lot since (logical replication from version 10, better upgrade tooling, many performance gains).
- Many argued Uber's issues came partly from their specific workload (update-heavy, many indexes, cross-DC replication). Postgres is excellent for many workloads.

## Lessons

1. **Know your storage engine**: tuple layout, index structure, MVCC implementation and replication format decide your performance profile.
2. **Updates aren't free**: count how many indexes each update touches.
3. **Logical replication** is more flexible (cross-version, cross-DC, CDC) than physical.
4. **Plan for upgrades** from day one; being stuck on an old version is a real risk.
5. **Match the database to the workload**, and benchmark *your* access pattern.

## Use it in your Spring Boot services

1. **Index only what you query.** Each extra index costs on every write (in Postgres especially).
2. **Avoid "update everything" ORM behaviour**: use `@DynamicUpdate` in Hibernate so only changed columns are written, and keep hot, frequently updated columns away from heavily indexed tables (or in a separate table).
3. **Use connection pools** (HikariCP; pgbouncer for Postgres at scale); never open a connection per request.
4. **Don't run long analytics queries on OLTP replicas** without understanding the replica conflict settings; use a separate analytics store.
5. **Design for upgrades**: logical replication or blue/green database deployment for major-version upgrades.

## Interview angle

**Q: Why are updates more expensive in Postgres than in InnoDB for heavily indexed tables?**
Postgres writes a new tuple version for every update, and (unless a HOT update applies) every index must point to the new physical location; InnoDB updates in place, and secondary indexes reference the primary key, so unchanged secondary indexes aren't touched.

**Q: Physical vs logical replication?**
Physical ships low-level page changes (WAL), compact to apply but version-bound and bandwidth-heavy; logical ships row-level changes, compact across versions and usable for CDC.
