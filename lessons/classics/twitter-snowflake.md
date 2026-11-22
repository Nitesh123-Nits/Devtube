## In one minute

- In 2010 Twitter was moving from MySQL to **Cassandra** and **horizontally sharded MySQL** (via Gizzard). Neither gave them a simple way to generate **unique, sequential IDs** for tweets.
- They built **Snowflake**: a service that generates **64-bit, roughly time-ordered IDs** at high rates **without coordination** per request.
- Format: **timestamp + worker id + sequence**. Snowflake IDs became the standard pattern (Discord, Instagram-like schemes, and countless system design interviews).

## The requirements

From the announcement:

- **Performance**: at least **tens of thousands of IDs per second per process**, with **very low latency** (a couple of milliseconds including the network).
- **Uncoordinated**: generators must not need to talk to each other for every ID, for availability and scale.
- **Roughly time-ordered** (they called it **k-sorted**): IDs created within about a second of each other may be slightly out of order, but generally sort by time. Exact global ordering wasn't required.
- **Directly sortable**: clients could sort tweets by ID instead of by timestamp.
- **Compact**: fit into **64 bits**, half the size of a UUID.

## The ID layout

| Bits | Purpose |
|---|---|
| 1 | Unused (sign bit, keeps IDs positive) |
| 41 | **Timestamp** in milliseconds since a custom epoch (about 69 years) |
| 10 | **Worker id** (originally 5 bits data centre + 5 bits machine): 1,024 generators |
| 12 | **Sequence** within the same millisecond: 4,096 IDs per worker per ms |

### How a worker generates an ID

1. Read the current time in milliseconds.
2. If it's the same millisecond as the last ID, increment the sequence. If the sequence overflows 4,096, **wait for the next millisecond**.
3. If it's a new millisecond, reset the sequence to 0.
4. If the clock **moved backwards**, refuse to generate (or wait), since that could produce duplicates.
5. Combine: `(timestamp << 22) | (workerId << 12) | sequence`.

Worker ids were assigned with the help of **ZooKeeper**, so no two workers shared an id.

> **Key idea:** Uniqueness comes from the worker id; ordering comes from the timestamp in the high bits; throughput comes from the per-millisecond sequence. No per-ID coordination needed.

## Consequences for API users

- Tweet IDs stopped being small sequential numbers and jumped to very large values.
- **JavaScript problem**: JSON numbers in JavaScript are IEEE-754 doubles with only **53 bits** of integer precision. 64-bit IDs lose precision when parsed. Twitter added **`id_str`** fields so clients could use string IDs. This is still a common bug today.

## Trade-offs

- **Depends on clocks**: NTP adjustments must be handled carefully (no backwards jumps).
- **Worker id management** needs some coordination (ZooKeeper or configuration).
- **Ordering is only rough** across workers (k-sorted), not strict.
- IDs reveal **creation time** (and roughly volume), which may matter for privacy or business reasons.

## Lessons

1. **Roughly sorted is usually enough**, and far cheaper than strict global ordering.
2. **Put time in the high bits** for natural sort order and B-tree-friendly inserts.
3. **Assign generator identity once**, then generate independently.
4. **Beware of 64-bit integers in JSON**; send IDs as strings to browsers.

## Use it in your Spring Boot services

1. **Implement a Snowflake generator** as a Spring bean: a synchronized `nextId()` method with the bit layout above; derive `workerId` from the Kubernetes StatefulSet ordinal or a DB-leased slot.
2. **Or use UUIDv7** (time-ordered, standardised) when 128 bits is fine and you don't want worker-id management.
3. **Serialize Long IDs as strings** in JSON for web clients:
   ```java
   @JsonSerialize(using = ToStringSerializer.class)
   private Long id;
   ```
4. **Handle clock rollback**: log, wait until the clock passes the last timestamp, and alert.

## Comparing ID strategies (interview favourite)

| Strategy | Size | Time-ordered | Coordination | Notes |
|---|---|---|---|---|
| DB auto-increment | 64-bit | Yes | Single DB | Bottleneck when sharded |
| Ticket server (Flickr) | 64-bit | Yes | Central DB(s) | Simple, potential SPOF |
| UUIDv4 | 128-bit | No | None | Random index inserts |
| UUIDv7 | 128-bit | Yes | None | Modern default |
| Snowflake | 64-bit | Roughly | Worker id only | Compact, fast, clock-dependent |

## Interview angle

**Q: Design a unique ID generator for a distributed system.**
Snowflake: 41-bit millisecond timestamp, 10-bit worker id, 12-bit sequence per millisecond; workers generate independently; handle clock rollback and sequence overflow; IDs are roughly time-sortable and fit in 64 bits.

**Q: Why did Twitter add `id_str`?**
JavaScript can't represent 64-bit integers exactly (53-bit precision), so large IDs got corrupted when parsed as numbers.
