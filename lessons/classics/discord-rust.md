## In one minute

- Discord's **Read States** service tracks, for every user and every channel, **which messages they've read** (and mention counts). It's hit on every connect, every message sent and every message read, so it must be very fast.
- Written in **Go**, it showed **latency and CPU spikes about every 2 minutes**. The cause: Go's **garbage collector** was forced to run at least every two minutes and had to **scan a huge in-memory LRU cache**.
- Rewritten in **Rust** (no garbage collector, memory freed as soon as it's unused), the service beat the tuned Go version on **latency, CPU and memory**, and the spikes disappeared.

## The service

- Each **Read State** = (user, channel) → last read message, mention count.
- There are **billions** of Read States. Each service instance keeps a **large LRU cache** of them in memory and writes changes back to a database (Cassandra) with batching.
- Updates are extremely frequent: every message sent may update mention counts for many users.

## The problem: GC spikes

- Graphs showed **regular spikes** in CPU and response time **roughly every two minutes**.
- Discord's Go code was already efficient: it allocated very little, so GC shouldn't have needed to run often.
- Digging into Go's runtime source, they found that Go **forces a garbage collection at least every 2 minutes**, regardless of allocation rate.
- Each collection had to **scan the entire cache**, millions of objects, because GC must check whether anything is still referenced. That scan caused the spikes.

### What they tried in Go
- **Tuning GC percent**: no effect, because they weren't allocating fast enough to trigger GC sooner; the forced 2-minute cycle remained.
- **Making the cache smaller**: reduced spike size (less to scan) but increased latency at the 99th percentile because of more cache misses (more database loads).
- They balanced cache size against spikes, but couldn't remove them.

> **Key idea:** Tracing garbage collectors cost time proportional to the **live heap**. A huge, long-lived in-memory cache is the worst case.

## Why Rust fixed it

- Rust has **no garbage collector**. Memory is freed **deterministically** through **ownership**: when the last owner of a value goes out of scope (e.g. an entry is evicted from the LRU), the memory is released immediately.
- No periodic scans, so **no spikes**.
- Rust's safety guarantees (no data races, no use-after-free) gave confidence for a concurrent, high-performance service.
- Discord already used Rust elsewhere (the Go Live video pipeline, Elixir NIFs), so it wasn't a leap into the unknown.

## The rewrite

- Ported the service using Rust's async ecosystem (Tokio), which was maturing at the time, and the same LRU-plus-database design.
- **Out of the box**, the Rust version already performed as well as or better than Go.
- After profiling and **a few optimisations**, it **beat Go on every metric**: latency (no spikes), average and max response times, CPU and memory.
- With the GC constraint gone, they **increased the cache capacity**, improving hit rates further without latency penalties.
- Later upgrades to newer Tokio versions improved performance further for free.

## Fairness notes

- The post isn't "Go is bad". Go served them well for years; this was a **specific** workload (huge long-lived heap, latency-sensitive) that clashed with Go's GC design at the time.
- Many Go and Java services never hit this problem; it's about **heap shape**.

## Lessons

1. **Measure before rewriting**: they identified the exact cause (forced GC plus heap scanning) before acting.
2. **Large, long-lived in-memory data** is a GC worst case in any managed language.
3. **Trade-offs**: cache size vs GC cost vs latency.
4. **Language choice can be workload-specific**; pick per service where it really matters.
5. **Rewrite small, well-understood services**, not everything at once.

## Use it in your Spring Boot services (JVM equivalent)

1. **Watch GC pauses and allocation rates** with Micrometer JVM metrics or JFR (Java Flight Recorder).
2. **Use low-pause collectors** for latency-sensitive services with big heaps: **ZGC** (`-XX:+UseZGC`; generational in recent JDKs) or Shenandoah, which keep pauses tiny regardless of heap size.
3. **Move huge caches off-heap or out of process**: Redis, or off-heap caches (e.g. Chronicle Map), so GC doesn't scan them.
4. **Bound in-process caches** (Caffeine with `maximumSize` or `maximumWeight`) and size heaps deliberately.
5. **Reduce object count**: primitive collections (fastutil, Eclipse Collections), compact data classes and records.

## Interview angle

**Q: Why did Discord's Go service spike every two minutes?**
Go's runtime forced a GC at least every two minutes, and each GC had to scan a very large in-memory LRU cache, causing CPU and latency spikes.

**Q: How would you handle the same issue on the JVM?**
Use a low-pause collector like ZGC, keep the cache bounded, or move it off-heap or to Redis so the GC doesn't scan it; measure with JFR and GC logs first.
