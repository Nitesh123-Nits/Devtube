## In one minute

- Figma built **real-time collaborative editing** ("multiplayer") for design files and decided **not** to use the standard approaches as-is (**Operational Transforms** like Google Docs, or fully decentralised **CRDTs**).
- Because Figma has a **central server**, it could use a **simpler system inspired by CRDTs**: documents are trees of objects; changes are per **property**; the server decides the order; the **last write to a property wins**.
- Lessons: **simplicity is a feature**, and **prototype in isolation** before touching production.

## The setup

- **Client/server architecture**: Figma clients (web pages) talk to a cluster of servers over **WebSockets**. Each document has a server process that is the authority for it.
- When a client opens a document, it downloads a copy; afterwards, **changes stream both ways**.
- Multiplayer is used **only for syncing document changes**, not for everything (comments, users, etc. use normal systems).

## Why not OT or pure CRDTs?

- **Operational Transforms (OT)** are designed for text editing (characters at positions). They're powerful but very complex: many transformation cases, hard to implement correctly, and overkill for Figma's data model.
- **CRDTs** (Conflict-free Replicated Data Types) are designed for **decentralised** systems where peers merge without a central authority. That generality brings overhead and complexity Figma didn't need, because **Figma has a server** that can decide the final order.

> **Key idea:** A central authority makes collaboration much simpler. Use the least complex algorithm your architecture allows.

## The data model

- A Figma document is a **tree of objects**, similar to the HTML DOM: a root document, pages, then frames, shapes, text and so on.
- Each object has an **ID** and a set of **properties** (fill colour, position, text, parent, etc.).
- The document is effectively a map: `ObjectID → (Property → Value)`.

## How syncing works

### Last-writer-wins per property
- If two people change **different properties** (one changes colour, the other changes position) of the same object, **both changes apply**. There's no conflict.
- If two people change the **same property** of the same object at the same time, the **server's order decides**: the last value it receives wins.

### Server as the authority
- Clients send changes to the server; the server applies them in the order received and **broadcasts** them to other clients.
- A client applies its **own changes immediately** (so the UI feels instant), but it **ignores incoming server updates for properties that have unacknowledged local changes**, so the user's own edit doesn't "flicker" back to an old value. Once the server acknowledges, things converge.

### Creating objects
- Clients create objects with **unique IDs that include a client identifier**, so two clients never generate the same ID, with no round trip to the server needed.
- Deleting an object removes its data from the server. Undo keeps what's needed to restore it.

### Tree structure: parents and ordering
- **Parent links** are stored as a property of the child (each object stores its parent). Concurrent reparenting could create a **cycle** (A inside B inside A); the server **rejects** changes that would create cycles, and clients handle that.
- **Ordering children**: instead of array indexes (which conflict when two people insert at once), Figma uses **fractional indexing**: each child has a position like a number between 0 and 1; inserting between two items picks a value between their positions. Two inserts at the same spot rarely conflict, and if they tie, a tie-breaker resolves it.

### Undo/redo
- In multiplayer, **undo should only undo your own changes**, and it shouldn't overwrite someone else's later edits. Figma designed undo so that undoing and then redoing leaves the document unchanged, even with others editing.

## How they built it

They first built a **prototype "playground"** separate from the main codebase, where they could simulate multiple clients, network delays and conflicts, and quickly try different algorithms. Once the design was proven, grafting it onto the real codebase was straightforward.

## Lessons

1. **Pick the simplest consistency mechanism your architecture allows.** A central server means no need for full peer-to-peer CRDTs.
2. **Fine-grained conflict units** (per property) make most "conflicts" disappear.
3. **Optimistic local updates + server authority** give instant UI and eventual convergence.
4. **Fractional indexing** for collaborative ordering.
5. **Prototype tricky algorithms in isolation** with simulated concurrency.

## Use it in your Spring Boot services

1. **Collaborative features over WebSocket** (Spring WebSocket/STOMP): make the server the authority, broadcasting ordered updates per document.
2. **Patch per field**, not whole objects (JSON Patch or field-level updates), so concurrent edits to different fields don't conflict; use a version per field or object for last-writer-wins.
3. **Optimistic UI**: apply locally, then reconcile with the server's acknowledgement.
4. **Fractional indexes** for drag-and-drop ordering in lists stored in a database (a `position` column with decimal or string ranks, like LexoRank) to avoid renumbering rows.

## Interview angle

**Q: How would you design real-time collaborative editing for structured documents?**
A server-authoritative model over WebSockets; documents as trees of objects with per-property last-writer-wins; client-generated unique IDs; optimistic local updates that ignore stale server echoes; fractional indexing for ordering; cycle checks for reparenting.

**Q: OT vs CRDT vs Figma's approach?**
OT transforms concurrent operations (complex, text-oriented); CRDTs merge without coordination (needed for peer-to-peer); Figma used a simpler CRDT-inspired, server-ordered model because it has a central authority.
