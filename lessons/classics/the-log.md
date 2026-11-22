## In one minute

- Jay Kreps (who co-created Kafka at LinkedIn) argues that the humble **log**, an **append-only, totally ordered sequence of records**, is the **unifying abstraction** behind databases, replication, data integration and stream processing.
- **Databases** use logs internally (WAL); **distributed systems** use logs to keep replicas identical (state machine replication); **companies** can use a central log to connect all their data systems.
- **Tables and streams are two views of the same thing**: a table is a snapshot of a log; a log is the change history of a table.
- This essay is the **mental model behind Kafka, CDC, event sourcing and stream processing**.

## Part 1: What is a log?

A log is the simplest storage abstraction:

- records are **appended** at the end;
- each record gets a **sequential number** (offset), a logical timestamp;
- records are **read in order**, from any position.

It's not the "application log" of text messages for humans. It's a **data structure** for machines: "what happened, in what order".

### Logs in databases

Databases write changes to a **write-ahead log** (WAL, redo log, commit log) **before** changing tables. If they crash, they replay the log. Replicas are kept in sync by **shipping the log** to them. The log is the true record; tables are derived.

### Logs in distributed systems

The **state machine replication principle**: if two identical, deterministic processes start in the same state and receive the **same inputs in the same order**, they end in the same state. So the problem of keeping replicas consistent becomes: **agree on an ordered log** (which is what Paxos, Raft and Zab do), then apply it.

Two styles:

- **Active-active (state machine)**: send the *commands* (log of operations) to every replica.
- **Primary-backup**: the primary executes and logs the *results* (state changes) for replicas to apply.

## Part 2: Data integration

> **Key idea:** "Take all the organization's data and put it into a central log for real-time subscription."

LinkedIn had many systems (databases, search indexes, caches, Hadoop, monitoring, recommendation engines) that needed each other's data. Point-to-point pipelines meant **N × M** connections, each fragile and custom.

With a **central log**:

- every source system **publishes** its changes to the log once;
- every destination system **subscribes** and reads at its own pace;
- connections drop to **N + M**;
- new consumers can be added without touching producers;
- slow consumers (Hadoop batch loads) and fast ones (search index updates) read the same data, each at its own position.

The log acts as a **buffer** that decouples producers from consumers in time and speed.

### Why ETL and data warehousing fit here

Kreps argues the warehouse is just one consumer. Cleaning and transforming data should happen in real time as the data flows, close to its source, not in a big nightly batch at the end.

## Part 3: Logs and stream processing

- Stream processing is **continuous computation over logs**: read input logs, compute, write output logs.
- Because logs are **ordered and durable**, a processor can crash and resume from its last offset, or reprocess from the beginning after a bug fix.
- **Stateful processing** (joins, aggregates) keeps local state, and that state can itself be backed up as a log (a **changelog**), so it can be rebuilt after a failure. This is how Kafka Streams and Samza work.
- **Log compaction**: keep only the latest record per key, so a log can represent a table forever without growing without bound.

## Part 4: Tables and streams (duality)

- A **table** = the result of applying all changes in a log (current state).
- A **log/stream** = the history of changes to a table.
- You can always turn one into the other. This duality underlies **CDC** (stream a database's changes), **materialized views** and **event sourcing**.

## Part 5: Building systems around a log

Kreps suggests a future where systems are "unbundled": the **log** handles ordering, durability and replication, while specialised **serving layers** (key-value stores, search indexes, graph stores) consume the log and build query-optimised views. Many modern data architectures look exactly like this.

## Lessons

1. **The log is the source of truth**; tables, caches and indexes are derived views.
2. **A central log decouples systems**: N + M integrations instead of N × M.
3. **Ordered, replayable data** makes recovery and reprocessing easy.
4. **Tables and streams are interchangeable views**, the basis of CDC and event sourcing.
5. **Agreeing on order is the core of consistency** in distributed systems.

## Use it in your Spring Boot services

1. **Publish domain events to Kafka** with the **outbox pattern**: write the event in the same DB transaction as the state change, and relay it to Kafka (Debezium or a poller). Never "update DB then send event" without it.
2. **Build read models from logs**: a service consumes `order-events` and maintains its own query-optimised table (CQRS).
3. **Use compacted topics** for "latest state per key" data (e.g. product catalogue, customer profile), so new services can bootstrap by reading the whole topic.
4. **Keep consumers replayable**: idempotent processing plus offset management, so you can reset offsets to reprocess after a bug.
5. **Use Kafka Streams** for stateful processing with changelog-backed state stores.

## Interview angle

**Q: What does "the log is the unifying abstraction" mean?**
An append-only, ordered record of changes underlies database durability (WAL), replica consistency (state machine replication), data integration (a central pub/sub log) and stream processing. Other data structures are views derived from it.

**Q: What is the stream–table duality?**
A table is the materialisation of a change stream, and a stream is the changelog of a table. You can convert one into the other, which enables CDC, materialized views and event sourcing.
