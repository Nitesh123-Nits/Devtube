## In one minute

- In early 2014 Uber was **running out of database capacity**: trip data lived in a single Postgres instance, and growth meant it would fail by year end.
- They listed five requirements (linear scaling, write availability, change notifications, secondary indexes, **operational trust**), found no off-the-shelf system meeting all of them in time, and built **Schemaless**: an **append-only, sharded datastore on top of MySQL**.
- Data is stored as immutable JSON **cells**, addressed by **row key, column name and ref key**, with **buffered writes** for availability and **triggers** to notify downstream systems.

## The requirements

1. **Linear scaling**: add servers to add storage *and* reduce latency.
2. **Write availability**: a trip must never be lost, even when a database master fails. (Their previous workaround buffered failed writes in Redis, but buffered trips couldn't be read, breaking billing.)
3. **Downstream notifications**: billing, analytics and other steps should be triggered by data changes, independently, so one failing step doesn't force re-running all others.
4. **Secondary indexes**, like the ones they had in Postgres.
5. **Operational trust**: "If we get paged at 3 am when the datastore is not answering queries and takes down the business, would we have the operational knowledge to quickly fix it?"

They evaluated Cassandra, Riak, MongoDB and others. Requirement 5, plus the deadline, favoured building a simple layer on **MySQL**, which the team knew deeply. (The post notes Uber later adopted Cassandra and Riak successfully for other use cases.)

> **Key idea:** Your team's ability to operate a technology at 3 am is a real requirement, not a soft preference.

## The data model

- A **cell** is the unit of data: an immutable **JSON blob** identified by:
  - **row key**: a UUID (e.g. the trip id),
  - **column name**: a string (e.g. `BASE`, `STATUS`, `NOTES`),
  - **ref key**: an integer version.
- Think of it as a **sparse 3-D hash map**: `(row key, column name, ref key) → JSON`.
- Cells are **never updated in place**. To change data, write a **new cell with a higher ref key**. The latest version is the cell with the highest ref key.
- Deletes are just writes too (marking as deleted).

### Modelling a trip

A trip row has columns for each stage:

- `BASE`: core trip info (rider, driver, times, distance), written when the trip ends.
- `STATUS`: billing status, updated with new versions as billing attempts happen.
- `NOTES`/other columns: adjustments, fare changes, and so on.

Different services write different columns, so they don't overwrite each other.

## Architecture

- **Worker nodes** receive requests and route them to the right **storage nodes**.
- **Storage nodes** are MySQL databases, each holding many **shards**. Data is partitioned by row key into a fixed number of shards decided up front, and shards (not rows) are moved between machines.
- Each shard is replicated: a **master** and **minions** (replicas).

### Buffered writes (write availability)

When writing a cell, the worker writes to the **master of the target shard** *and* to a **secondary "buffer" master** of another cluster. If the primary master is down, the data is safe in the buffer and is later replayed. Reads may briefly miss buffered data until replay, a trade of read-your-write consistency for **write availability**.

### Triggers (change notifications)

Schemaless provides **triggers**: consumers tail the stream of new cells (like a change log) and react. For example, a billing service watches the `BASE` column and starts billing when a trip completes. Each consumer tracks its own position, so a failed step can be retried independently.

### Secondary indexes

Indexes are maintained in separate tables (also sharded), allowing lookups like "all trips for a driver", eventually consistent with the main data.

## Lessons

1. **Write requirements down** and score options against them, including operational familiarity.
2. **Append-only, immutable data** simplifies replication, caching, auditing and triggers.
3. **Favour write availability** for business-critical events (a trip must not be lost) and accept short read delays.
4. **Decouple downstream processing** with change streams, not chained synchronous calls.
5. **Shard up front with a fixed number of logical shards** so you move shards, not rows.

## Use it in your Spring Boot services

1. **Event/append tables**: model important state changes as inserts (`trip_events`) rather than updates, and derive current state via a view or projection.
2. **Change data capture**: use **Debezium** on MySQL/Postgres, or the **outbox pattern**, to give downstream services "triggers" without coupling.
3. **Versioned rows**: a `version` column plus inserts (or JPA `@Version` for optimistic locking) makes concurrent writers safe.
4. **Logical shards**: if you shard manually, map `hash(key) % 4096` to logical shards and logical shards to physical databases, so rebalancing moves whole shards.

## Interview angle

**Q: Why did Uber build Schemaless on MySQL instead of adopting Cassandra?**
None of the options met all their requirements (including write availability with notifications and secondary indexes) in the timeframe, and they had deep MySQL operational expertise, so a thin, simple layer on MySQL was lowest risk.

**Q: How does Schemaless keep writes available when a MySQL master fails?**
Buffered writes: each write also goes to a secondary master elsewhere, and is replayed to the primary later, at the cost of reads briefly not seeing that data.
