## In one minute

- At Netflix, one API request could depend on **dozens of backend services**. When one became **slow** (not down, just slow), callers' threads piled up waiting, and within seconds the **whole API ran out of threads** and went down.
- **Hystrix** wrapped every remote call in a "command" with **timeouts, bulkheads (isolated thread pools), circuit breakers and fallbacks**, plus real-time metrics.
- The lesson outlived the library: Hystrix is in maintenance mode, and its ideas live on in **Resilience4j** and **Spring Cloud CircuitBreaker**.

## The problem: latency cascades

Imagine a service with 200 request threads calling 30 dependencies. Each dependency is 99.99% reliable, so with 30 of them about 0.3% of requests hit a failure. Now one dependency gets slow: each call takes 5 seconds instead of 50 ms. Requests that touch it hold a thread for 5 seconds. At high traffic, **all 200 threads are soon stuck** on that one dependency, and requests for perfectly healthy features fail too.

> **Key idea:** A slow dependency is more dangerous than a dead one, because it **holds resources** while it fails.

## How a Hystrix command runs

1. Wrap the call in a `HystrixCommand` (or observable command).
2. If **request caching** is enabled and the result is cached for this request, return it.
3. Check the **circuit breaker**. If it's **open**, skip the call and go straight to the fallback.
4. Check the **thread pool / semaphore**. If it's **full** (bulkhead saturated), **reject** immediately and use the fallback.
5. Execute the call on the dependency's thread pool with a **timeout**.
6. Report success, failure, timeout or rejection to the **metrics**, which feed the circuit breaker.
7. On any failure, run the **fallback** (or throw if none).

## The four mechanisms

### 1. Timeouts
Every call has a timeout (Hystrix defaulted to 1 second). The caller never waits indefinitely.

### 2. Bulkheads (isolation)
Each dependency gets **its own small thread pool** (default size 10) or a **semaphore** limit. If dependency A hangs, it can only use up A's pool. Calls to B, C and D keep their own threads. The name comes from ship compartments: one flooded compartment doesn't sink the ship.

- **Thread pool isolation**: strongest (the caller can time out and walk away), small overhead per call.
- **Semaphore isolation**: cheaper, for very high-volume, low-latency calls, but it can't enforce a timeout on a call that won't return.

### 3. Circuit breaker
Over a rolling window (default 10 seconds):

- If there are at least **20 requests** and the **error percentage is ≥ 50%**, the circuit **opens**: calls fail fast without touching the dependency.
- After a **sleep window** (default 5 seconds), it lets **one trial request** through (**half-open**). Success closes the circuit; failure keeps it open.

This gives the failing dependency room to recover and stops the caller wasting threads.

### 4. Fallbacks
What to return when the call can't succeed:

- a **cached or stale** value,
- a **default** (empty recommendations, a generic page),
- a **degraded** experience (hide a feature),
- or **fail fast** with a clear error when there's no sensible fallback (e.g. a payment).

## Extras

- **Request collapsing**: batch many concurrent calls for single items into one bulk call.
- **Request caching**: de-duplicate identical calls within a single request.
- **Real-time metrics and dashboards** (Hystrix Dashboard, Turbine) showed every circuit's health live; this visibility was as important as the mechanisms.

## Lessons

1. **Wrap every network call** with a timeout, an isolation limit, a circuit breaker and a fallback.
2. **Isolate dependencies from each other** so one bad dependency can't take everything down.
3. **Fail fast and degrade gracefully** instead of queueing and hoping.
4. **Measure per dependency in real time**; you can't tune what you can't see.
5. **Fallbacks need testing.** An untested fallback often fails exactly when you need it.

## Use it in your Spring Boot services

Resilience4j is the modern equivalent:

```java
@CircuitBreaker(name = "inventory", fallbackMethod = "inventoryFallback")
@Bulkhead(name = "inventory", type = Bulkhead.Type.THREADPOOL)
@TimeLimiter(name = "inventory")
public CompletableFuture<Stock> getStock(String sku) {
    return CompletableFuture.supplyAsync(() -> inventoryClient.stock(sku));
}

private CompletableFuture<Stock> inventoryFallback(String sku, Throwable t) {
    return CompletableFuture.completedFuture(Stock.unknown(sku)); // degrade, don't fail the page
}
```

```yaml
resilience4j.circuitbreaker.instances.inventory:
  sliding-window-size: 20
  failure-rate-threshold: 50
  slow-call-duration-threshold: 2s   # slow calls count as failures, which Hystrix's lesson needs
  wait-duration-in-open-state: 5s
```

Also: set **HTTP client timeouts** (connect and read) on WebClient/RestClient/Feign, export circuit-breaker metrics via Micrometer to Grafana, and alert when circuits open.

## Interview angle

**Q: What's the difference between a circuit breaker and a bulkhead?**
A bulkhead limits how many resources (threads, connections) a dependency can consume so failures don't spread; a circuit breaker stops calling a dependency that's failing, failing fast until it recovers.

**Q: Why is a slow dependency worse than a failed one?**
Slow calls hold threads and connections while waiting, so they exhaust shared resources and take down unrelated functionality; failed calls return quickly.
