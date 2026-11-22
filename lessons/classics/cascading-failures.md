## In one minute

- A **cascading failure** grows through positive feedback: one part fails, its load shifts to the rest, and they fail too, until the whole service is down.
- The most common cause is **overload**, and it shows up as exhaustion of **CPU, memory, threads or file descriptors**, which feed into each other.
- Defences, in priority order: **load test to find your limits**, **serve degraded results**, **reject requests early when overloaded**, rate limit at higher layers, and plan capacity. Plus small queues, **load shedding**, **disciplined retries**, and **deadline propagation**.
- During an incident: add capacity, stop health checks from killing servers, drop traffic sharply and ramp it back, and switch on degraded modes.

## How overload spreads

The chapter's example: a search service runs in several clusters. Losing one cluster shifts its traffic onto the others; in the example, a frontend that handled 1,000 QPS suddenly gets 1,200 and its successful throughput drops well below normal. Because load balancers react quickly, **overload can spread across clusters, even globally, within minutes**.

## Resource exhaustion: how each resource fails

**CPU**: requests slow down, so more are in flight at once, which consumes memory, threads and file descriptors. Queues grow. Health checks can fail from thread starvation, and slow responses **miss deadlines**, so the work is wasted while clients retry and add more load.

**Memory**: more in-flight requests means more RAM. In Java, heavy garbage collection eats CPU, slowing requests further: the **GC death spiral**. Less free RAM also shrinks caches, so more traffic hits backends.

**Threads**: starvation causes errors and failed health checks; threads created on demand can eat memory.

**File descriptors**: running out prevents new connections, which can also fail health checks.

### Resources depend on each other

The chapter walks a typical chain: poor GC tuning → CPU loss → slower requests → more RAM in use → smaller cache → more backend calls → backends exhausted → health checks fail. Mid-outage, the symptoms look like root causes, which makes diagnosis hard, especially across teams.

## Why crashed services struggle to come back

When overloaded servers crash, their load moves to the survivors, which crash too (crash-looping). Restarted servers get hit immediately. **Reducing load a little isn't enough**: if only 10% of servers are healthy, load may need to drop far below the level that caused the crash. Even load balancing that avoids servers recently returning errors can worsen the snowball.

## Preventing overload

In rough priority order:

1. **Load test** to find capacity limits and failure modes (most important, since real bottlenecks are hard to predict).
2. **Serve degraded results**: cheaper, lower-quality answers.
3. **Reject requests when overloaded**: fail early and cheaply.
4. **Reject at higher levels** with rate limiting at reverse proxies (by IP), load balancers (global, by priority) and individual tasks.
5. **Plan capacity** with performance testing. Example: a 5,000 QPS breaking point and a 19,000 QPS peak need about 4 clusters, or 6 for N+2. But capacity planning alone can't prevent cascades.

### Queue management

A queue ten times the thread count can turn a **100 ms request into 1.1 s** when full. For steady traffic, keep queues **small (about 50% of the thread count or less)** so servers reject early. Bursty traffic may need larger queues.

### Load shedding and graceful degradation

- **Load shedding**: drop a share of traffic as you near overload, based on CPU, memory or queue length, e.g. return **HTTP 503** when in-flight requests exceed a threshold.
- **LIFO or CoDel** instead of FIFO drops requests the user has probably already abandoned.
- **Graceful degradation**: do less work per request (search a subset, use a cheaper algorithm).
- Keep these paths **simple**, **exercise them regularly** (untested paths break), **alert** when many servers use them, and provide a **fast switch to disable** complex logic.

### Retries done right

The chapter's example: a client retrying up to 10 times without backoff against a backend limited to 10,000 QPS. At 10,100 QPS, 100 requests are rejected, retried, rejected again, and grow into a **retry storm**. Guidance:

- randomised **exponential backoff** with jitter;
- **cap retries** per request, plus a **server-wide retry budget** (e.g. 60 retries per minute per process);
- **don't stack retries across layers** (4 layers × 3 retries = **64 attempts** at the database);
- separate **retriable** from **non-retriable** errors;
- return a clear **overload status** so clients back off.

### Deadlines

- **Always set deadlines**; very long ones let stale work consume resources.
- **Check remaining time** at each stage; don't work on requests the client has given up on.
- **Propagate deadlines**: with a 30-second deadline and 7 seconds used, the downstream call gets **23 seconds**, minus a small margin. Hard-coded downstream timeouts defeat this.
- **Propagate cancellation** so downstream work stops when it's no longer needed.

### Bimodal latency

Example: 1,000 threads, 1,000 QPS, 100 ms requests. If **5% of requests hang** until a 100-second deadline, they tie up about **5,000 threads' worth** of capacity. Throughput collapses and the error rate approaches **80%**, far beyond the 5% directly affected. So: look at **latency distributions**, fail fast, avoid deadlines far above normal latency, and **limit in-flight requests per client** (e.g. cap any one client at 25% of threads).

## Slow startup and cold caches

New tasks are slow (connection setup, JIT, class loading) and cold caches make every request expensive. Distinguish **latency caches** (nice to have) from **capacity caches** (you can't handle load without them), ramp load slowly, overprovision, and be careful that a new cache doesn't become a hard dependency.

## Other important rules

- **Always go downward in the stack**: peers in the same layer shouldn't call each other, which risks distributed deadlock.
- **Triggers to watch**: process crashes, mass restarts from deploys, new rollouts (check recent changes during incidents), organic growth, planned drains and turndowns, changes in request mix, vanishing slack from overcommitted resources.

## Testing

Test **until failure and beyond**: gradual ramps *and* sudden spikes, recovery back to normal load, how much load must drop for a crash-looping system to stabilise, popular clients' retry behaviour, and **blackholing non-critical backends**, since frontends shouldn't degrade because of optional components.

## Immediate steps during a cascading failure

1. **Increase resources** (fastest, but not enough in a death spiral).
2. **Stop health-check-driven deaths**: separate process health (for the scheduler) from service health (for the load balancer).
3. **Restart servers** carefully, for GC spirals or deadlocks, after identifying the cause (restarts can worsen cold caches).
4. **Drop traffic** as a last resort: cut load sharply (maybe to 1%), let servers recover, then ramp slowly so caches warm. Drop less important traffic first.
5. **Enter degraded modes** (if built in advance), **stop batch load**, and **block bad traffic** (queries of death).

> **Key idea:** Past a breaking point, serving some errors or degraded results is better than trying to serve everything. And changes meant to help normal operation (retries, load shifting, auto-killing unhealthy tasks, new caches) can increase the risk of large failures.

## Use it in your Spring Boot services

1. **Bound everything**: Tomcat `server.tomcat.threads.max` and `accept-count` (keep the queue small), HikariCP pool size, executor queues (`ThreadPoolTaskExecutor` with bounded `queueCapacity` and a rejection policy).
2. **Shed load**: return `503` with `Retry-After` when in-flight requests or queue depth exceed a threshold (a filter with a semaphore, or Resilience4j Bulkhead at the edge).
3. **Separate liveness from readiness**: liveness should not depend on downstreams; readiness can fail to take a pod out of rotation without restarting it.
4. **Propagate deadlines**: pass a remaining-time header (gRPC does this natively) and use it to set downstream timeouts.
5. **Retry budgets**: Resilience4j Retry at one layer plus a circuit breaker; never retry 4xx.
6. **Warm up** before receiving traffic (readiness only after caches and connection pools are ready), and tune GC to avoid death spirals.

## Interview angle

**Q: What causes cascading failures and how do you prevent them?**
Usually overload: lost capacity shifts load to survivors, which exhaust CPU, memory or threads and fail too. Prevent with load testing, small queues, load shedding, graceful degradation, disciplined retries with budgets, and deadline propagation.

**Q: Why can a 5% hang rate cause an 80% error rate?**
Hanging requests hold threads until long deadlines expire, consuming most of the server's capacity, so healthy requests can't get threads. Bimodal latency needs fail-fast and per-client limits.
