## In one minute

- Airbnb's payments moved from a monolith to **microservices** (SOA). A single payment now spans several services and external processors, so there's **no single database transaction** to keep everything consistent.
- Requests fail mid-flight (timeouts, dropped connections, crashes), and naive retries risk **charging a guest twice** or **paying a host twice**.
- They built **Orpheus**, a generic **idempotency library**, that splits each request into **pre-RPC, RPC and post-RPC** phases, keeps database transactions **out of network calls**, and records whether each failure is **retryable or not**.

## The problem

- **Distributed transactions are hard**: two-phase commit across services (and external payment processors) is impractical.
- Failures are normal: a call to a payment processor can time out after the money moved.
- Retries are necessary for **eventual consistency**, but only safe if the operation is **idempotent**.

The blog lists three ways to reach consistency:

1. **Read repair**: clients retry until the system is consistent.
2. **Write repair**: every successful or failed call records enough to safely retry.
3. **Asynchronous repair**: background jobs (table scans, consistency checks, cron jobs) find and fix inconsistencies.

Airbnb uses all three in different places. Orpheus is their foundation for **safe retries**.

## How Orpheus structures a request

Each API request becomes three phases:

### 1. Pre-RPC
- Record the request details in the database (including the **idempotency key**).
- Validate input. **No network calls here.**

### 2. RPC
- Make the **network call** to the downstream service or payment processor.
- **No database writes** during this phase, so a slow network call never holds a database transaction or lock open.

### 3. Post-RPC
- Record the **result** in the database: success or failure, and crucially, **whether the failure is retryable**.
- Pre-RPC and post-RPC each run in their own database transaction.

> **Key idea:** Never mix network calls and database transactions. Persist intent, call out, persist outcome, each step recoverable.

Orpheus composes these phases using **Java lambdas**, so engineers write business logic as small functions and the library handles transactions, key management and retries.

## Retryable vs non-retryable errors

The most important decision in a payment flow: **can this failure be retried?**

- **Retryable**: network timeouts, 5xx from a downstream service, temporary unavailability. The client should retry with the same key.
- **Non-retryable**: validation errors, card declined, insufficient funds. Retrying won't help and could cause harm.
- Orpheus **records** the classification with the key, so every retry behaves consistently, and a request that definitively failed isn't re-attempted later.

Misclassification is dangerous in both directions: retrying a non-retryable failure can double-act; not retrying a retryable one leaves a payment stuck.

## Concurrency and correctness details

- **Row-level locks on the idempotency key** prevent two concurrent requests with the same key from both executing.
- **Leases with expiry**: a request "claims" a key for a period; if it crashes, the lease expires and a retry can take over.
- **Read from the primary database** (not a replica) for idempotency checks, because replication lag could hide a previous attempt.
- **Keys expire** after a defined period.
- **Responses are stored** so retries get the same answer.

## Lessons

1. **Idempotency is the backbone of correct distributed payments.**
2. **Separate persistence from network calls**; persist before and after.
3. **Classify every error** as retryable or not, and persist that decision.
4. **Prevent concurrent duplicates** with locks or unique constraints on the key.
5. **Use background repair jobs** as a safety net for anything that slips through.

## Use it in your Spring Boot services

1. **Don't call external APIs inside `@Transactional` methods.** Split into: transaction 1 (insert payment as `PENDING` with key) → external call (no transaction) → transaction 2 (update to `SUCCEEDED`/`FAILED` with `retryable` flag).
2. **Unique constraint** on `(idempotency_key)` in the payments table; catch `DataIntegrityViolationException` to detect duplicates.
3. **Pass your idempotency key to the payment processor** too (most support one), so their side is idempotent as well.
4. **Reconciliation job**: a `@Scheduled` job finds `PENDING` payments older than N minutes and checks their real status with the processor.
5. **Map exceptions** to retryable or non-retryable explicitly (a small enum or exception hierarchy), not by guessing in each caller.

## Interview angle

**Q: Why shouldn't you make a network call inside a database transaction?**
It holds locks and connections for the duration of an unpredictable network call, and if the call succeeds but the commit fails (or vice versa), the database and the external system disagree.

**Q: How do you avoid double payments in microservices?**
Idempotency keys stored atomically with the payment record, unique constraints or locks to block concurrent duplicates, separate pre-call and post-call transactions, retryable/non-retryable classification, and a reconciliation job.
