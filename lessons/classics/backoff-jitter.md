## In one minute

- A short AWS Architecture Blog post by Marc Brooker that uses **simulations** to show a surprising result: **exponential backoff alone doesn't stop clients from colliding**. Adding **randomness (jitter)** does.
- It compares four strategies (**no jitter, full jitter, equal jitter, decorrelated jitter**) and finds that **full jitter** and **decorrelated jitter** complete the same work with **far fewer calls and less time**.
- Jittered backoff is now built into most AWS SDKs. After many years the post is still a reference for how Amazon builds resilient clients.

## The experiment

The scenario: many clients compete to write to the same resource using **optimistic concurrency control (OCC)**. Each client reads, tries a conditional write, and if another client won the race, it retries. More collisions mean more wasted calls and longer completion time.

The simulation measures, as the number of competing clients grows:

- **total calls** made (the work the server must do), and
- **time until all clients finish**.

## The strategies and their formulas

Let `base` be the initial delay, `cap` the maximum delay, and `attempt` the retry number.

### 1. Exponential backoff, no jitter
```
sleep = min(cap, base * 2^attempt)
```
Clients that collided at the same moment back off by **the same amount**, so they collide again in the next round. Backoff spreads retries out over time, but it doesn't **separate** the clients.

### 2. Full jitter
```
sleep = random_between(0, min(cap, base * 2^attempt))
```
Pick a random delay anywhere from zero up to the exponential limit. Clients spread out across the whole window.

### 3. Equal jitter
```
temp  = min(cap, base * 2^attempt)
sleep = temp / 2 + random_between(0, temp / 2)
```
Keep half of the backoff guaranteed and randomise the other half, which avoids very short sleeps.

### 4. Decorrelated jitter
```
sleep = min(cap, random_between(base, previous_sleep * 3))
```
Each sleep is random but grows based on the previous one, not strictly on the attempt number.

## Results

- **No jitter is the clear loser**: it takes more total calls *and* more time than any jittered approach.
- **Full jitter** and **decorrelated jitter** perform best and similarly well. Full jitter uses slightly less work in the simulation; decorrelated jitter can finish slightly faster in some cases.
- **Equal jitter** is better than no jitter but does more work than the other two.

The post's conclusion: the choice between full and decorrelated jitter matters little; **the important thing is to add jitter at all**.

> **Key idea:** Backoff reduces the *rate* of retries; jitter breaks the *synchronisation* between clients. You need both.

## Why this matters beyond OCC

The same "thundering herd" happens whenever many clients react to the same event at the same moment:

- a dependency recovers and every client retries at once;
- a cache entry expires and every request rebuilds it (cache stampede);
- a fleet restarts and every instance reconnects or warms up simultaneously;
- cron jobs all fire at `00:00`.

Randomising timing is the general fix.

## Lessons

1. **Always add jitter** to retry delays; prefer full jitter as a simple default.
2. **Cap** both the delay and the number of attempts.
3. **Apply the idea everywhere timing aligns**: TTLs (randomise expiry), schedulers (random start offset), reconnect loops.
4. **Prefer library implementations**: AWS SDKs, Resilience4j and gRPC already implement jittered backoff.

## Use it in your Spring Boot services

1. **Resilience4j** with randomised exponential backoff:
   ```java
   RetryConfig config = RetryConfig.custom()
       .maxAttempts(4)
       .intervalFunction(IntervalFunction.ofExponentialRandomBackoff(
           Duration.ofMillis(100), 2.0, 0.5))   // base, multiplier, randomization factor
       .build();
   ```
2. **Spring Retry**: `@Retryable(backoff = @Backoff(delay = 100, multiplier = 2, random = true, maxDelay = 2000))`.
3. **Spring Kafka**: `ExponentialBackOffWithMaxRetries` for consumer error handling, so a failing downstream isn't hammered.
4. **Cache TTL jitter** with Redis or Caffeine: `ttl = base + random(0, 10% of base)`, so popular keys don't expire together.
5. **Reconnect loops** (WebSocket, message brokers): jittered backoff so a broker restart isn't followed by every client reconnecting in the same millisecond.

## Interview angle

**Q: Why isn't exponential backoff enough?**
Clients that failed together back off by identical intervals and keep colliding; jitter randomises their delays so they spread out.

**Q: What's full jitter?**
Sleep a random time between 0 and min(cap, base × 2^attempt). Simulations show it minimises total work while finishing quickly.
