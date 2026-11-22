## In one minute

- Discord (2017) stored messages in a **single MongoDB replica set**. The data and indexes outgrew RAM, latency became unpredictable, and they needed something better.
- They chose **Cassandra** for linear scaling, automatic failover and low maintenance, and designed the schema around **one access pattern**: read recent messages in a channel.
- Partition key **(channel_id, time bucket)**, clustering by a **Snowflake message id**. Buckets of about 10 days keep partitions well under 100 MB.
- They also hit Cassandra's real-world surprises: **eventual consistency quirks** and **tombstones**.

## The growth

Discord was growing fast: in July they announced 40 million messages a day, in December 100 million, and by the post more than 120 million. Messages are stored **forever**, and users expect to scroll back instantly.

## Understanding the workload first

Before choosing a database, they studied how messages are read and written:

- Reads are **random** and the read/write ratio is roughly even.
- **Voice-heavy servers** send almost no messages; a few per year.
- **Private text-heavy servers** send a decent number: 100,000 to 1 million messages a year, but the data is rarely accessed.
- **Large public servers** send a lot: thousands of members, millions of messages a year, frequently read (mostly recent ones).
- Features like **jump to a message** and **pinned messages** need random access to old messages.
- Just returning 50 messages could cause **many random disk seeks**, evicting the disk cache.

## Requirements

- **Linear scalability**: add nodes, not re-shard manually.
- **Automatic failover**.
- **Low maintenance**: "it should just work once set up".
- **Proven** technology, **predictable performance**, not a blob store, and open source.

Cassandra was the only option fitting all of these.

## The schema

```sql
CREATE TABLE messages (
  channel_id bigint,
  bucket     int,
  message_id bigint,
  author_id  bigint,
  content    text,
  PRIMARY KEY ((channel_id, bucket), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);
```

- **message_id is a Snowflake**: time-ordered, so sorting by it sorts by time.
- **Partitioning by channel_id alone** would create giant partitions for busy channels (Cassandra partitions should stay small; very large ones hurt performance and GC).
- **Bucket = a time window** derived from the message id. They looked at the largest channels and chose about **10 days per bucket**, so even the busiest channels stay **under ~100 MB per partition**.
- To read recent messages, query the current bucket, then step backwards through older buckets until enough messages are found. For quiet channels this may mean checking several empty buckets, which is acceptable.

> **Key idea:** In Cassandra, start from the query, then choose a partition key that both **groups data you read together** and **bounds partition size**.

## Surprises in production

### Eventual consistency: the "ghost message"

Cassandra is AP and uses **last-write-wins per column**. If one user **edits** a message while another **deletes** it at the same time, the result can be a row with only some columns (e.g. no author or content), because the delete tombstoned most columns but the edit rewrote one. Discord handled this by detecting corrupt messages (missing a required column like author) and **deleting** them on read.

### Tombstones

Deletes in Cassandra write **tombstones**, markers that persist until compaction after a grace period (10 days by default). A public server had deleted most of its messages; reading its channel meant scanning **millions of tombstones**, triggering long GC pauses. Fixes: lower the tombstone lifetime where safe (with regular repairs), and avoid reading through huge deleted ranges.

### Writes as upserts

In Cassandra every write is an upsert. Writing `null` for unchanged columns creates tombstones. Discord made sure to only write non-null values.

## Results

The migration ran with **dual reads/writes** during the switch and went smoothly. They began with **12 nodes** and replication factor 3, and latencies became predictable and low. (Their 2023 follow-up describes how this cluster grew to 177 nodes and why they then moved to ScyllaDB.)

## Lessons

1. **Analyse access patterns before choosing a database.**
2. **Bound partition sizes** with time buckets in wide-column stores.
3. **Use time-sortable ids** (Snowflake) for ordering and bucketing.
4. **Eventual consistency has concrete edge cases**: design for concurrent edit and delete.
5. **Tombstones are a performance trap** for delete-heavy data.

## Use it in your Spring Boot services

1. With **Spring Data Cassandra**, model `(channelId, bucket)` as a composite partition key (`@PrimaryKeyClass`) and `messageId` as a descending clustering column.
2. **Compute buckets** from the Snowflake timestamp: `bucket = (epochMillis - discordEpoch) / TEN_DAYS_MS`.
3. **Avoid writing nulls**: use partial updates or skip null fields, to avoid tombstones.
4. **Paginate across buckets** in the repository layer, newest first, stopping when you have enough rows.
5. **Monitor partition sizes and tombstone warnings** (`tombstone_warn_threshold`).

## Interview angle

**Q: How would you store chat messages at scale?**
A wide-column store partitioned by (channel_id, time bucket), clustered by a time-sortable message id descending; buckets sized so partitions stay small; read recent buckets first.

**Q: Why not partition by channel_id alone?**
Busy channels would create huge, unbounded partitions that hurt read latency, compaction and GC.
