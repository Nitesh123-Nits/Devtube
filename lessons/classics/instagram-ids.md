## In one minute

- Instagram (2011, then about 25 photos and 90 likes per second) needed to **shard** its PostgreSQL data, and with shards came a problem: **how to generate unique IDs** across all of them.
- Requirements: IDs **sortable by time**, **64 bits**, and **no new infrastructure** to operate.
- Their solution: thousands of **logical shards** (Postgres schemas) mapped to a few physical servers, and IDs generated **inside Postgres** with PL/pgSQL: **41 bits of time + 13 bits of shard id + 10 bits of sequence**.

## The requirements

1. **Time-sortable**: a list of photo IDs can be sorted by time without fetching the photos.
2. **64 bits**: smaller indexes, efficient storage (e.g. in Redis).
3. **As few moving parts as possible**: a small team (a handful of engineers) couldn't run lots of new systems.

## Options they rejected

| Option | Pros | Why rejected |
|---|---|---|
| **IDs generated in the app** (e.g. UUIDs) | Independent, no coordination | 128 bits; UUIDv4 isn't time-sortable |
| **Dedicated ID service** (e.g. **Twitter Snowflake**, a Thrift service with ZooKeeper) | 64-bit, time-ordered | Another service to run, and ZooKeeper too |
| **DB ticket servers** (Flickr's approach: auto-increment in a dedicated DB) | Simple, works with any DB | Can become a write bottleneck and a single point of failure; needing two servers alternating odd/even complicates things |

## Logical shards vs physical shards

- They created **several thousand logical shards**, each a **Postgres schema**, e.g. `shard_1342.likes`.
- Logical shards are mapped (in code) to **far fewer physical servers**.
- When a server gets full, **move some logical shards** to a new server. No re-sharding of data, no change to which shard a row belongs to. They could even copy shards using Postgres replication.
- Data is sharded by **user id**: `shard = user_id % 2000`, for example.

> **Key idea:** Pick a large, fixed number of logical shards up front and map them to physical machines. Scaling then means moving shards, never re-hashing data.

## The ID format

64 bits:

| Bits | Content |
|---|---|
| 41 | **Milliseconds since a custom epoch**: about 41 years of IDs |
| 13 | **Logical shard id**: up to 8,192 shards |
| 10 | **Auto-increment sequence mod 1024**: 1,024 IDs per shard per millisecond |

Example from the post: with a custom epoch at the start of 2011 and a user on shard 1341, the time component is shifted left by 23 bits, the shard id by 10 bits, and the sequence fills the last 10.

### Generated inside Postgres

Each shard schema has a **PL/pgSQL function** that combines `now()`, the shard id and a per-table sequence (`nextval`) into the 64-bit ID, used as the column's default value. No extra service, just database features they already ran.

## Why it works

- **Unique**: the shard id separates shards; the sequence separates IDs within a shard in the same millisecond.
- **Roughly time-sortable**: the timestamp is in the high bits, so numeric order ≈ time order (across shards, within clock-skew tolerance).
- **Self-describing**: you can extract the shard from an ID, so given a photo ID you know where to look.
- **Zero new infrastructure.**

## Trade-offs

- Relies on **server clocks**; a clock moving backwards could cause issues (they ran NTP carefully).
- Limited to 1,024 IDs per shard per millisecond, which was plenty for them.
- Postgres-specific implementation (the idea is portable).

## Lessons

1. **Logical vs physical sharding** is the most reusable idea here.
2. **Embed routing info in IDs** (the shard id) so lookups need no directory.
3. **Prefer features you already run** over new infrastructure when the team is small.
4. **Time-ordered IDs** are great for indexes (append-friendly) and sorting.

## Use it in your Spring Boot services

1. **Need distributed IDs?** Options: **UUIDv7** (time-ordered, standard, 128-bit), a **Snowflake-style generator** in the app (worker id from the pod ordinal or a DB lease), or DB sequences with large `allocationSize` in JPA (`@SequenceGenerator(allocationSize = 50)`) for single-database apps.
2. **Avoid random UUIDv4 primary keys** in B-tree-indexed tables at scale; random inserts fragment indexes. Time-ordered IDs insert at the end.
3. **If you shard**: route with `shardId = hash(userId) % LOGICAL_SHARDS`, map logical to physical in config, and use Spring's `AbstractRoutingDataSource` to pick the data source.

## Interview angle

**Q: How would you generate unique IDs across database shards?**
Compose a 64-bit ID from a millisecond timestamp (custom epoch), a shard or worker id, and a per-shard sequence, as Instagram and Twitter Snowflake do. That gives uniqueness, rough time ordering and embedded routing, with no central coordinator.

**Q: Why use thousands of logical shards on a few machines?**
So you can scale by moving logical shards to new machines, without changing how keys map to shards.
