## In one minute

- A client calls `CreateResource`, the network times out, and the client **doesn't know** whether the resource was created. Retrying could create a **duplicate**; not retrying could leave **nothing** created.
- Amazon's solution: clients include a unique **client request token** (an idempotency key). The service records the token with the result of the first request; a retry with the same token returns the **same result** instead of doing the work again.
- A retry with the same token but **different parameters** is rejected as a client error. This is how retries become safe.

## The problem

Distributed calls can fail at three points:

1. before the request reaches the server (safe to retry),
2. while the server is processing (unknown state),
3. after the server finished but before the response reached the client (work done, client unaware).

From the client's side, cases 2 and 3 look identical: a timeout. For **read** operations, retrying is harmless. For **create** or **mutate** operations, a blind retry can create duplicates: two EC2 instances, two charges, two orders.

## The idea: idempotency

An operation is **idempotent** if doing it several times has the same effect as doing it once. Some operations are naturally idempotent ("set the value to 5", "delete X"). "Create a resource" is not, unless we make it so.

## How Amazon designs idempotent APIs

### 1. The caller supplies a unique token

Every mutating request includes a **client request token** (EC2 calls it `ClientToken`), unique per **intent**. A UUID generated once and reused on every retry of the same logical operation.

### 2. The service records the token atomically with the work

When the first request arrives, the service records the token **in the same atomic step** as creating the resource (for example, in the same database transaction). That way it can't end up with a resource but no record of the token, or a token with no resource.

### 3. Repeated tokens return the original outcome

If the same token arrives again with the **same parameters**, the service returns a response **semantically equivalent** to the first one (the same resource id, the same success) without doing the work again. The caller can't tell whether its retry or its original request did the work, which is the point.

### 4. Same token, different parameters → error

If a token is reused with **different** parameters, that's not a retry; it's a client bug (or a collision). The service rejects it with an error, rather than silently returning the old result, which could hide mistakes.

### 5. Tokens expire

The service keeps tokens for a limited time (long enough to cover realistic retry windows). After that, the token can be forgotten.

> **Key idea:** "Retry with the same token" is safe by construction: at most one resource is ever created per token.

## Subtle cases the article covers

- **Late-arriving duplicates**: a retry can arrive *after* the resource changed state (even after it was deleted). The service still answers based on the original request's outcome, so the caller isn't confused by a different response to the same intent.
- **Asynchronous creation**: if creation is a long-running workflow, the first response returns the resource id in a "pending" state; retries return the same id rather than starting a new workflow.
- **What to return**: aim for "semantically equivalent" responses: the same identifiers and the same success or failure, even if fields like current state differ.

## Lessons

1. **Every mutating API that might be retried needs an idempotency key.**
2. **Store the key with the result atomically** with the side effect.
3. **Reject parameter mismatches** for the same key.
4. **Expire keys** after a window that covers client retry policies.
5. Idempotency is what makes **timeouts and retries safe**, so design it in from the start.

## Use it in your Spring Boot services

1. **Accept an `Idempotency-Key` header** on POST endpoints.
2. **Create an idempotency table**:
   ```sql
   CREATE TABLE idempotency_keys (
     key           VARCHAR(64) PRIMARY KEY,
     request_hash  CHAR(64)    NOT NULL,   -- detect parameter mismatch
     status        VARCHAR(16) NOT NULL,   -- IN_PROGRESS / COMPLETED
     response_code INT,
     response_body JSONB,
     created_at    TIMESTAMP   NOT NULL
   );
   ```
3. **In one transaction**: insert the key (a unique constraint protects against concurrent duplicates), do the business write, and store the response. On conflict, return the stored response, or `409 Conflict` if the request hash differs or it's still in progress.
4. **Clean up** old keys with a scheduled job or a TTL (Redis `SET key value NX EX 86400` works for simpler cases).
5. **Kafka consumers**: the same idea, using the event id as the key, so redelivered events don't double-process.

## Interview angle

**Q: How do you make "create order" safe to retry?**
Have the client send a unique idempotency key; atomically store the key with the order and its response; on a repeat with the same key and parameters, return the stored response; reject reuse with different parameters.

**Q: Why store the key in the same transaction as the write?**
Otherwise a crash between the two steps could leave an order without a key (so a retry creates a duplicate) or a key without an order.
