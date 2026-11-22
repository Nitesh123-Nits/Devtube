## In one minute

- Amazon's engineers rely on three tools for resilient remote calls: **timeouts, retries, and backoff with jitter**.
- Each tool helps in isolation but can **make an outage worse** if used naively: retries add load exactly when a system is struggling, and synchronised retries create traffic spikes.
- Rules of thumb: **time out every remote call** (chosen from measured latency), **retry at one layer only**, **cap retries** with a budget, **back off exponentially with jitter**, and **only retry idempotent operations**.

## Why failures need these tools

Calls fail for many reasons: overloaded servers, network blips, deployments, bugs, bad hosts. Many failures show up as **requests taking too long**. If a client waits forever, it holds resources (threads, connections, memory) and can exhaust them, spreading the failure.

## Timeouts

**Amazon's practice: set a timeout on every remote call** (and every cross-process call, even on the same box), covering both **connection** and **request** timeouts.

### How to choose the value
- Too high: clients hold resources and the timeout doesn't protect anything.
- Too low: you time out healthy-but-slow requests, which adds retries and load.
- Amazon's approach: pick an **acceptable rate of false timeouts** (e.g. 0.1%), then set the timeout at the corresponding **latency percentile** of the downstream service (here p99.9).

### Real story from the article
A system saw a small number of timeouts right after deployments, with a very low timeout (around 20 ms). Investigation showed new hosts were doing an expensive **TLS handshake** on the first connection. The fix was to account for connection setup and warm-up, not just steady-state latency.

### Watch out
- Downstream latency percentiles may not reflect reality if the client's own environment adds latency (network distance, packet loss).
- Prefer the timeout features of well-tested clients (HTTP client libraries) over hand-built ones.

## Retries

Retries are useful because many failures are **transient**. But:

1. **Retries are selfish.** They spend more of the server's resources to raise this client's chance of success. If the server is overloaded, retries deepen the overload.
2. **Retries multiply across layers.** If 5 layers each retry 3 times, one user request can become 3^5 = **243** calls to the bottom layer.

Amazon's guidance:

- **Retry at a single point** in the stack, usually the edge or the client closest to the user.
- **Use a token-bucket retry budget**: each retry spends a token, tokens refill slowly. Retries proceed freely when failures are rare and stop automatically during widespread failures. Modern AWS SDKs implement this.
- **Retry only when it can help** (timeouts, throttling, 5xx), not on client errors like validation failures.
- **Make the operation safe to retry**: an idempotent API (see the companion article on idempotency).

## Backoff

Instead of retrying immediately, wait longer between each attempt: **exponential backoff** (e.g. 100 ms, 200 ms, 400 ms…), **capped** at a maximum delay and a maximum number of attempts. This gives the dependency time to recover and spreads load.

## Jitter

If many clients fail at the same moment (for example a dependency blipped), they all back off by the **same** amounts and retry in synchronised waves. **Jitter** adds randomness to each delay so retries spread out in time.

Amazon also uses jitter beyond retries: for **periodic jobs and timers** (so thousands of hosts don't all run a cron at 00:00) and for **initial work after startup**. A practical tip from the article: use **consistent jitter per host** for scheduled work, which makes behaviour reproducible and easier to debug.

> **Key idea:** Load arriving at once is the enemy. Timeouts bound waiting, backoff spreads retries over time, jitter de-synchronises clients, and budgets cap the total.

## Lessons

1. Every remote call needs **a connect timeout and a request timeout**, chosen from data.
2. **One layer retries**; everything else fails fast.
3. **Cap retries** with a per-client budget so a full outage doesn't become a retry storm.
4. **Exponential backoff + jitter**, always.
5. **Retry only idempotent operations**, or make them idempotent.

## Use it in your Spring Boot services

1. **Set HTTP timeouts explicitly** (Spring's defaults are not protective):
   ```java
   HttpClient http = HttpClient.create()
       .option(ChannelOption.CONNECT_TIMEOUT_MILLIS, 1000)
       .responseTimeout(Duration.ofMillis(800));   // ~p99.9 of the downstream
   WebClient client = WebClient.builder()
       .clientConnector(new ReactorClientHttpConnector(http)).build();
   ```
2. **Retry with Resilience4j**, exponential plus random backoff:
   ```yaml
   resilience4j.retry.instances.payments:
     max-attempts: 3
     wait-duration: 200ms
     enable-exponential-backoff: true
     exponential-backoff-multiplier: 2
     enable-randomized-wait: true
     retry-exceptions: [java.io.IOException, java.util.concurrent.TimeoutException]
   ```
3. **Audit retry layers**: Feign/Spring Retry in code + service mesh (Istio/Envoy) retries + gateway retries = multiplication. Pick one.
4. **Database and Kafka clients have timeouts too**: HikariCP `connectionTimeout`, JDBC query timeouts, Kafka `delivery.timeout.ms`.
5. **Jitter your schedulers**: add a random initial delay to `@Scheduled` jobs across instances, or use ShedLock to run them once.

## Interview angle

**Q: How do you pick a timeout value?**
From the downstream's latency distribution: choose an acceptable false-timeout rate (say 0.1%) and set the timeout near that percentile (p99.9), including connection setup costs.

**Q: Why should only one layer retry?**
Because retries multiply across layers (3 retries at 5 layers is 243 calls), turning a small failure into a massive overload.
