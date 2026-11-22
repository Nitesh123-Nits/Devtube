## In one minute

- Networks are unreliable, so any API call can fail in a way where the client **doesn't know if the work happened**.
- Stripe's answer, now an industry standard: clients send an **`Idempotency-Key`** header on mutating requests; the server **saves the result of the first request** for that key and returns it for any retry.
- Clients retry using **exponential backoff with jitter**, which avoids a thundering herd.
- Together, client retries plus server idempotency let a distributed integration **converge to a correct state** despite failures.

## The problem: three ways a request can fail

When a client calls `POST /v1/charges`:

1. **The connection fails before reaching the server.** Nothing happened, so retrying is safe.
2. **The server fails midway.** Maybe part of the work happened.
3. **The server succeeds, but the response is lost.** The work happened; the client thinks it failed.

Charging a customer twice is unacceptable, and never charging them is bad too. The client needs a way to retry **safely**.

## Naturally idempotent vs not

- `GET`, `PUT` (replace with this value) and `DELETE` are **idempotent by HTTP semantics**: repeating them has the same effect.
- `POST` (create a charge, create a payment) is **not**: each call creates something new.

## The idempotency key

1. The client generates a **unique key** (e.g. a random V4 UUID) for each logical operation.
2. It sends the key with the request: `Idempotency-Key: 9b1deb4d-...`.
3. If it has to retry (timeout, connection error, 5xx), it sends the **same key** again.
4. The server, on first sight of the key, does the work and **stores the response** against the key.
5. On a repeat of the key, the server **returns the stored response** without doing the work again.

> **Key idea:** The key represents the client's *intent*. One intent, one effect, no matter how many times the request is sent.

Details from Stripe's implementation (as described in their docs):

- All `POST` requests accept idempotency keys; sending them with `GET` and `DELETE` has no effect, since those are already idempotent.
- Stripe saves the **status code and body of the first request** for a key, **including failures** (e.g. a 500 is replayed, not re-attempted), so behaviour is predictable.
- Keys can be removed after a period (at least 24 hours), so retries should happen within that window.
- Reusing a key with **different parameters** returns an error.

## Client-side retry rules

Stripe's client libraries follow principles any API client should:

1. **Make sure failures are handled consistently**: retry on network errors and on server errors that indicate a transient issue.
2. **Use idempotency keys** for every mutating call, so retries are safe.
3. **Back off exponentially with random jitter**: e.g. delay = min(maxDelay, initialDelay × 2^attempt), then randomise between half and full of that value. Without jitter, after an outage every client retries at the same instant (a thundering herd) and knocks the recovering server down again.

## Why this matters for distributed systems

The blog's broader point: "Even the Stripe API and just one other server that's making requests to it comprise a distributed system." Any integration where two machines talk over a network must plan for partial failure. Retries plus idempotency is the simplest reliable recipe.

## Lessons

1. **Every create/charge/transfer API needs idempotency keys.**
2. **Clients own the key**: generated once per intent and reused on retry.
3. **Store the full response** (including errors) and replay it.
4. **Retry with exponential backoff plus jitter**, and only for retriable errors.
5. **Reject the same key with different parameters**; it indicates a bug.

## Use it in your Spring Boot services

1. **Server side**: a filter or aspect that reads `Idempotency-Key`, looks it up in Redis or a DB table, returns the cached response if present, and otherwise processes and stores the response. Use a **unique constraint or `SET NX`** so two concurrent identical requests can't both proceed.
   ```java
   Boolean first = redis.opsForValue().setIfAbsent("idem:" + key, "IN_PROGRESS", Duration.ofHours(24));
   if (Boolean.FALSE.equals(first)) return replayOrConflict(key); // stored response, or 409 if still running
   ```
2. **Client side**: when calling payment providers, generate the key **before** the first attempt and persist it with the order, so a crash-and-restart retries with the same key.
3. **Kafka**: carry an event id and dedupe in consumers; it's the same principle.
4. **Hash the request body** with the key to detect parameter mismatch.

## Interview angle

**Q: How would you design a payment API that clients can safely retry?**
Require an idempotency key per payment intent; store key → (request hash, status, response) atomically with the charge; replay the stored response on retries; reject reuse with different parameters; expire keys after 24 hours or more; clients retry with exponential backoff and jitter.
