// Curated interesting facts — computing / software history and mathematics —
// plus "On this day in tech" from Wikipedia's public feed (no key, CORS-enabled).
const W = (t) => 'https://en.wikipedia.org/wiki/' + t;

export const FACT_CATS = [
  { id: 'dev', name: 'Software & programming', short: 'Software', icon: '💻', color: '#38BDF8' },
  { id: 'dist', name: 'Distributed systems', short: 'Distributed', icon: '🕸️', color: '#34D399' },
  { id: 'math', name: 'Math for engineers', short: 'Math', icon: '🧮', color: '#A78BFA' },
  { id: 'myth', name: 'Myths vs reality', short: 'Myths', icon: '🧨', color: '#F87171' },
];

// [cat, text, source]  — myths: [ 'myth', myth, reality, source ]
const RAW = [
  // ── software & programming
  ['dev', 'The first logged computer "bug" was a real moth, found in a relay of Harvard’s Mark II in 1947. The logbook page — "First actual case of bug being found" — is at the Smithsonian.', W('Software_bug')],
  ['dev', 'Ada Lovelace published what is considered the first algorithm meant for a machine in 1843: a method for Babbage’s Analytical Engine to compute Bernoulli numbers.', W('Ada_Lovelace')],
  ['dev', 'Java was originally called Oak, after a tree outside James Gosling’s office. It was renamed because "Oak" was already trademarked.', W('Java_(programming_language)')],
  ['dev', 'Python is named after the comedy show Monty Python’s Flying Circus, not the snake.', W('Python_(programming_language)')],
  ['dev', 'Brendan Eich wrote the first version of JavaScript in about 10 days in May 1995 at Netscape.', W('JavaScript')],
  ['dev', 'Linus Torvalds announced Linux on 25 August 1991 as "just a hobby, won’t be big and professional like gnu".', W('History_of_Linux')],
  ['dev', 'Linus Torvalds wrote Git in 2005, after the Linux kernel project lost free access to the BitKeeper version-control system.', W('Git')],
  ['dev', 'Unix time counts seconds from 1 January 1970 UTC. Signed 32-bit timestamps overflow at 03:14:07 UTC on 19 January 2038 — the "Year 2038 problem".', W('Year_2038_problem')],
  ['dev', 'The Spring Framework grew out of the code in Rod Johnson’s 2002 book "Expert One-on-One J2EE Design and Development". Spring Boot 1.0 followed in 2014.', W('Spring_Framework')],
  ['dev', 'Java 21 (2023) made virtual threads final (JEP 444): millions of lightweight threads multiplexed onto a few OS threads, so blocking I/O code can scale like async code.', 'https://openjdk.org/jeps/444'],
  ['dev', 'The JVM’s JIT compiler (HotSpot) watches which methods run hot and compiles them to optimised native code while the program runs — which is why Java services get faster after warm-up.', W('HotSpot_(virtual_machine)')],
  ['dev', 'Since Java 8, a HashMap bucket with 8 or more colliding keys turns into a red-black tree (when the table has at least 64 slots), so worst-case lookups become O(log n) instead of O(n).', 'https://openjdk.org/jeps/180'],
  ['dev', 'Integer.valueOf caches −128 to 127. So `Integer a = 127, b = 127; a == b` is true, but with 128 it is false — always compare boxed numbers with equals().', 'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html#valueOf(int)'],
  ['dev', 'Java’s String.hashCode() is s[0]·31ⁿ⁻¹ + s[1]·31ⁿ⁻² + … + s[n−1]. 31 is an odd prime, and 31·i can be computed as (i << 5) − i.', W('Java_hashCode()')],
  ['dev', 'In 2006 Joshua Bloch revealed that Java’s Arrays.binarySearch had a bug for nine years: (low + high) / 2 overflows for huge arrays. The fix: low + (high − low) / 2, or (low + high) >>> 1.', W('Binary_search_algorithm')],
  ['dev', 'Tony Hoare invented Quicksort in 1959. He later called inventing the null reference his "billion-dollar mistake".', W('Tony_Hoare')],
  ['dev', 'Edsger Dijkstra designed his shortest-path algorithm in about 20 minutes at a café in Amsterdam in 1956 — without pencil and paper.', W('Dijkstra%27s_algorithm')],
  ['dev', 'SQL was first called SEQUEL (Structured English Query Language) at IBM; the name was shortened because of a trademark clash.', W('SQL')],
  ['dev', 'Redis stands for REmote DIctionary Server. Salvatore Sanfilippo started it in 2009 to speed up a real-time analytics product.', W('Redis')],
  ['dev', 'Jay Kreps named Apache Kafka after the writer Franz Kafka, because it is "a system optimized for writing".', W('Apache_Kafka')],
  ['dev', '"Kubernetes" is Greek for helmsman or pilot; "K8s" means K + 8 letters + s. Google open-sourced it in 2014, building on its internal Borg system.', W('Kubernetes')],
  ['dev', 'Margaret Hamilton led the team that wrote the Apollo flight software and helped popularise the term "software engineering".', W('Margaret_Hamilton_(software_engineer)')],
  ['dev', 'The Apollo Guidance Computer had about 4 KB of erasable memory and about 72 KB of read-only "rope" memory — woven by hand.', W('Apollo_Guidance_Computer')],
  ['dev', 'Ken Thompson and Rob Pike designed UTF-8 in 1992 — reportedly sketched on a placemat in a New Jersey diner. It is backward-compatible with ASCII.', W('UTF-8')],
  ['dev', 'HTTP 418 "I’m a teapot" comes from an April Fools’ RFC (2324, from 1998) about controlling coffee pots.', W('Hyper_Text_Coffee_Pot_Control_Protocol')],
  ['dev', 'Rubber-duck debugging — explaining your code line by line to a rubber duck — comes from "The Pragmatic Programmer" (1999).', W('Rubber_duck_debugging')],
  ['dev', 'COBOL was designed in 1959 and still runs core systems at many banks and governments today.', W('COBOL')],
  ['dev', 'The "Hello, World!" tradition comes from Brian Kernighan: his 1972 B tutorial and "The C Programming Language" (1978).', W('%22Hello,_World!%22_program')],
  ['dev', 'Turing proved in 1936 that no program can decide, for every program and input, whether it will halt. That is why perfect static analysis tools cannot exist.', W('Halting_problem')],
  ['dev', 'Log4Shell (CVE-2021-44228): getting a string like ${jndi:ldap://…} logged by Log4j 2 could make the server load and run remote code. It affected a huge share of Java applications.', W('Log4Shell')],
  ['dev', 'Knight Capital lost about $440 million in 45 minutes in 2012 when a deployment missed one server and a reused feature flag woke up old, dead trading code.', W('Knight_Capital_Group')],
  ['dev', 'Ariane 5’s first flight (1996) self-destructed about 37 seconds after launch: converting a 64-bit float to a 16-bit integer overflowed in reused Ariane 4 code.', W('Ariane_flight_V88')],
  ['dev', 'NASA lost the Mars Climate Orbiter in 1999 because one team’s software produced pound-force seconds while another expected newton-seconds.', W('Mars_Climate_Orbiter')],
  ['dev', 'The 2016 left-pad incident: unpublishing an 11-line npm package broke builds across thousands of JavaScript projects.', W('Npm_left-pad_incident')],
  ['dev', 'The leap second on 30 June 2012 triggered a Linux kernel bug that sent CPUs to 100% and took down sites like Reddit and Mozilla.', W('Leap_second')],
  ['dev', 'CrowdStrike’s faulty Falcon update in July 2024 crashed about 8.5 million Windows machines, grounding flights and stopping hospitals and banks.', W('2024_CrowdStrike-related_IT_outages')],
  ['dev', 'The Transformer architecture behind today’s LLMs was introduced in the 2017 Google paper "Attention Is All You Need".', W('Attention_Is_All_You_Need')],

  // ── distributed systems
  ['dist', 'Leslie Lamport’s 1978 paper "Time, Clocks, and the Ordering of Events" introduced logical clocks: you can order events correctly without trusting wall-clock time.', W('Lamport_timestamp')],
  ['dist', 'Lamport first presented Paxos as the story of a fictional Greek parliament ("The Part-Time Parliament"). Submitted in 1990, it was only published in 1998.', W('Paxos_(computer_science)')],
  ['dist', 'Raft (2014) was designed with understandability as its main goal: leader election, log replication and safety as separate, easy-to-follow pieces. etcd and Consul use it.', W('Raft_(algorithm)')],
  ['dist', 'FLP impossibility (1985): in a fully asynchronous system, no deterministic consensus algorithm can guarantee it finishes if even one process can crash. Real systems use timeouts to get around it.', 'https://en.wikipedia.org/wiki/Consensus_(computer_science)'],
  ['dist', 'CAP theorem: Eric Brewer conjectured it in 2000; Seth Gilbert and Nancy Lynch proved it in 2002.', W('CAP_theorem')],
  ['dist', 'The "fallacies of distributed computing" start with "the network is reliable", "latency is zero" and "bandwidth is infinite". They were listed at Sun Microsystems in the 1990s.', W('Fallacies_of_distributed_computing')],
  ['dist', 'Two Generals’ Problem: over an unreliable link, no protocol can guarantee both sides are sure they agree. It is the root reason "exactly-once delivery" is impossible.', W('Two_Generals%27_Problem')],
  ['dist', 'Byzantine fault tolerance: to survive f nodes that may lie or act maliciously, you need at least 3f + 1 nodes.', W('Byzantine_fault')],
  ['dist', 'Amazon’s Dynamo paper (2007) popularised consistent hashing, vector clocks, sloppy quorums and hinted handoff — and inspired Cassandra and Riak.', W('Dynamo_(storage_system)')],
  ['dist', 'Google Spanner’s TrueTime uses GPS receivers and atomic clocks to expose time as an interval with bounded uncertainty. Waiting out that uncertainty gives globally consistent transactions.', W('Spanner_(database)')],
  ['dist', 'Google’s GFS (2003) and MapReduce (2004) papers inspired Hadoop; Bigtable (2006) inspired HBase and much of Cassandra’s data model.', W('MapReduce')],
  ['dist', 'Kafka was built at LinkedIn and open-sourced in 2011. Each partition is an append-only log, so ordering is guaranteed within a partition — not across a whole topic.', W('Apache_Kafka')],
  ['dist', 'Kafka’s "exactly-once" (since 0.11, 2017) combines idempotent producers with transactions. End to end, your consumer’s side effects still need to be idempotent or transactional.', 'https://www.confluent.io/blog/exactly-once-semantics-are-possible-heres-how-apache-kafka-does-it/'],
  ['dist', 'Twitter’s Snowflake IDs are 64 bits: a 41-bit millisecond timestamp, a 10-bit machine ID and a 12-bit sequence — up to 4,096 unique, time-sortable IDs per millisecond per machine.', W('Snowflake_ID')],
  ['dist', 'Vector clocks can tell when two updates happened concurrently; plain Lamport timestamps cannot, because they force every pair of events into an order.', W('Vector_clock')],
  ['dist', 'Gossip protocols spread an update to all N nodes in about O(log N) rounds — each node just tells a few random peers. Cassandra uses gossip for cluster membership.', W('Gossip_protocol')],
  ['dist', 'CRDTs (conflict-free replicated data types) let replicas update independently and always merge to the same state. Collaborative editors and offline-first apps use them.', W('Conflict-free_replicated_data_type')],
  ['dist', 'Split brain: two nodes both believe they are the leader. Fencing tokens — an increasing number checked by storage on every write — stop the stale leader from corrupting data.', W('Split-brain_(computing)')],
  ['dist', 'Outbox pattern: write the business row and the event to an outbox table in the same database transaction, then publish from the outbox. No more DB-vs-Kafka dual-write bugs.', 'https://microservices.io/patterns/data/transactional-outbox.html'],
  ['dist', 'The Saga pattern dates back to a 1987 paper by Garcia-Molina and Salem: a long transaction as a chain of local transactions, each with a compensating action.', 'https://microservices.io/patterns/data/saga.html'],
  ['dist', 'Cache stampede: when a hot key expires, thousands of requests hit the database at once. Fixes: request coalescing (single-flight), jittered TTLs and early refresh.', W('Cache_stampede')],
  ['dist', 'Netflix’s Chaos Monkey randomly kills production instances on purpose, to prove the system survives failures. It started the field of chaos engineering.', W('Chaos_engineering')],
  ['dist', 'Jepsen (Kyle Kingsbury) tests databases under network partitions and has found lost writes and broken consistency claims in many well-known systems.', 'https://jepsen.io/analyses'],
  ['dist', 'An AWS S3 outage in us-east-1 on 28 February 2017 started with a mistyped command during debugging that removed far more servers than intended.', 'https://aws.amazon.com/message/41926/'],
  ['dist', 'Facebook’s six-hour outage in October 2021 began with a backbone configuration change; its DNS servers withdrew their BGP routes, and engineers were locked out of their own tools.', W('2021_Facebook_outage')],

  // ── math for engineers
  ['math', 'Latency ladder (rough orders of magnitude): L1 cache ~1 ns, RAM ~100 ns, SSD random read ~100 µs, same-datacenter round trip ~0.5 ms, California → Europe ~150 ms.', 'https://gist.github.com/jboner/2841832'],
  ['math', 'Availability "nines" per year: 99.9% ≈ 8.8 hours of downtime, 99.99% ≈ 53 minutes, 99.999% ≈ 5.3 minutes.', W('High_availability')],
  ['math', 'Dependencies in series multiply: three services at 99.9% each, all needed for a request, give about 99.7% (0.999³) — worse than any one of them.', W('High_availability')],
  ['math', 'Redundancy multiplies failure chances: two independent replicas at 99% each give 1 − 0.01² = 99.99% availability.', W('High_availability')],
  ['math', 'Little’s law: L = λ × W. At 1,000 requests/s with 200 ms average latency, about 200 requests are in flight at any moment — size thread and connection pools from this.', W('Little%27s_law')],
  ['math', 'Amdahl’s law: if 5% of the work is serial, the maximum speed-up is 20×, no matter how many cores or servers you add.', W('Amdahl%27s_law')],
  ['math', 'Tail at scale: if 1 call in 100 is slow, a request that fans out to 100 servers is slow 63% of the time (1 − 0.99¹⁰⁰). That is why p99 matters more than the average.', 'https://research.google/pubs/the-tail-at-scale/'],
  ['math', 'Quorums: with N replicas, choosing R + W > N guarantees every read overlaps the latest write. The classic setting is N = 3, W = 2, R = 2.', W('Quorum_(distributed_computing)')],
  ['math', 'A Raft or Paxos cluster of 2f + 1 nodes survives f failures: 3 nodes tolerate 1, 5 tolerate 2. A 4-node cluster still tolerates only 1 — so use odd sizes.', W('Raft_(algorithm)')],
  ['math', 'hash(key) mod N is fragile: going from 10 to 11 servers moves about 91% of keys. Consistent hashing moves only about 1/N of them.', W('Consistent_hashing')],
  ['math', 'Birthday bound: collisions become likely after about √N values. A 32-bit hash has a 50% chance of a collision after only ~77,000 keys.', W('Birthday_attack')],
  ['math', 'A random UUID (v4) has 122 random bits. You would need about 2.7 × 10¹⁸ of them for a 50% chance of a single collision.', W('Universally_unique_identifier')],
  ['math', 'Bloom filters: about 9.6 bits per element (with ~7 hash functions) gives a 1% false-positive rate — and never a false negative.', W('Bloom_filter')],
  ['math', 'Powers of two to remember: 2¹⁰ ≈ 1 thousand, 2²⁰ ≈ 1 million, 2³⁰ ≈ 1 billion, 2³² ≈ 4.3 billion (all IPv4 addresses), 2⁶³ − 1 ≈ 9.2 × 10¹⁸ (Long.MAX_VALUE).', W('Power_of_two')],
  ['math', 'Binary search over 1 billion sorted items needs at most about 30 comparisons, because log₂(10⁹) ≈ 30.', W('Binary_search_algorithm')],
  ['math', 'A B-tree with a fan-out of a few hundred reaches billions of rows in 3–4 levels. That is why an indexed lookup costs only a handful of page reads.', W('B-tree')],
  ['math', 'Queueing: as utilisation ρ approaches 100%, waiting time grows like ρ / (1 − ρ). At 50% load you wait 1× the service time, at 90% 9×, at 99% 99×. Keep headroom.', W('M/M/1_queue')],
  ['math', 'O(n²) on 1 million items is 10¹² operations — minutes to hours. O(n log n) is about 2 × 10⁷ — milliseconds.', W('Big_O_notation')],
  ['math', 'Any comparison-based sort needs at least about n log₂ n comparisons in the worst case. Merge sort and heapsort meet that bound.', W('Comparison_sort')],
  ['math', 'Back-of-envelope: 1 day = 86,400 s, so 1 million requests a day is only ~12 requests/s on average (plan for peaks of several times that).', W('Back-of-the-envelope_calculation')],
  ['math', 'Exponential backoff with full jitter — sleep = random(0, base × 2^attempt) — stops thousands of clients from retrying in lock-step and hammering a recovering service.', 'https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/'],
  ['math', 'Token bucket rate limiting: tokens refill at rate r into a bucket of size b. Clients can burst up to b requests, but the long-run average stays at r.', W('Token_bucket')],
  ['math', 'Pigeonhole principle: put n + 1 items into n boxes and some box holds two. That is why every hash function must have collisions.', W('Pigeonhole_principle')],
  ['math', 'In Java, Math.abs(Integer.MIN_VALUE) is still negative: −2,147,483,648 has no positive 32-bit counterpart in two’s complement.', W('Two%27s_complement')],
  ['math', '0.1 + 0.2 = 0.30000000000000004 in IEEE 754 floating point. Never store money in double — use BigDecimal or integer paise/cents.', W('Floating-point_arithmetic')],
  ['math', 'RSA rests on a simple asymmetry: multiplying two large primes is easy, but factoring the product back is extremely hard.', W('RSA_(cryptosystem)')],
  ['math', 'Load balancing with "power of two choices" — pick two servers at random and send to the less loaded — cuts the worst-case load dramatically compared with one random pick.', W('Load_balancing_(computing)')],

  // ── myths vs reality
  ['myth', 'CAP means you pick any two of consistency, availability and partition tolerance.', 'Partitions are not optional. When one happens you choose consistency or availability; when there is none, you still trade latency against consistency (PACELC).', W('PACELC_theorem')],
  ['myth', 'Adding more developers to a late project speeds it up.', 'Brooks’s law (1975): it usually makes it later. New people need ramp-up, and communication paths grow as n(n − 1)/2.', W('Brooks%27s_law')],
  ['myth', '100% code coverage means there are no bugs.', 'Coverage only shows which lines ran, not whether the behaviour was checked. Weak assertions can hit 100% and catch nothing.', W('Code_coverage')],
  ['myth', '"Premature optimization is the root of all evil" means never think about performance.', 'Knuth’s 1974 quote continues: "Yet we should not pass up our opportunities in that critical 3%." Measure, then optimise the hot paths.', W('Program_optimization')],
  ['myth', 'Microservices make a system faster.', 'They add network hops, serialisation and new failure modes. Their real benefits are independent deployment, scaling parts separately and team autonomy.', W('Microservices')],
  ['myth', 'Java is slow.', 'After JIT warm-up, long-running Java services compete with native code. The real costs are startup time and memory, which GraalVM native images and CDS reduce.', W('Java_performance')],
  ['myth', 'Garbage collection means Java cannot leak memory.', 'Anything still referenced is never collected: static maps, unbounded caches, listeners and ThreadLocals in thread pools are classic leaks.', W('Memory_leak')],
  ['myth', 'Retrying a failed request is always safe.', 'If the first attempt actually succeeded, a retry can charge twice or create duplicates. Make operations idempotent (idempotency keys) before adding retries.', W('Idempotence')],
  ['myth', 'Exactly-once delivery exists over a network.', 'Networks give at-most-once or at-least-once. "Exactly-once" in practice means at-least-once delivery plus idempotent or transactional processing.', W('Two_Generals%27_Problem')],
  ['myth', 'More threads always means more throughput.', 'For CPU-bound work, going beyond the core count adds context switches and lock contention. More threads help mainly for blocking I/O — where virtual threads shine.', W('Thread_(computing)')],
  ['myth', 'SQL databases don’t scale; NoSQL does.', 'Relational databases scale a long way with indexes, read replicas and sharding — YouTube built Vitess to shard MySQL. Pick by access patterns, not hype.', W('Vitess')],
  ['myth', 'Adding a cache always makes things faster.', 'A low hit ratio, stale data, invalidation bugs and stampedes can make things worse. Measure the hit ratio and the cost of a miss.', W('Cache_(computing)')],
  ['myth', 'Kafka is just a message queue.', 'It is a replicated, partitioned commit log. Messages are not deleted when read; consumers track offsets and can replay history.', W('Apache_Kafka')],
  ['myth', 'Average latency is a good SLO metric.', 'Averages hide the slow tail that users actually feel. Set SLOs on percentiles such as p95 and p99.', W('Service-level_objective')],
  ['myth', 'Rewriting from scratch is faster than refactoring.', 'Rewrites throw away years of bug fixes and edge cases. Joel Spolsky called it "the single worst strategic mistake" a software company can make (about Netscape, 2000).', 'https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/'],
  ['myth', 'Timestamps from different servers can order events reliably.', 'Clocks drift and skew, so last-write-wins can silently drop writes. Use logical clocks, sequence numbers or a single sequencer.', W('Clock_skew')],
  ['myth', 'Agile means no documentation and no planning.', 'The Agile Manifesto values working software over comprehensive documentation — and says explicitly that the items on the right still have value.', 'https://agilemanifesto.org/'],
  ['myth', 'Two-phase commit makes distributed transactions safe.', '2PC blocks if the coordinator dies after "prepare", leaving participants holding locks. Many systems prefer sagas or the outbox pattern.', W('Two-phase_commit_protocol')],
  ['myth', 'Horizontal scaling fixes any performance problem.', 'A shared bottleneck — one database, a global lock, a hot partition — caps throughput no matter how many app servers you add (Amdahl’s law).', W('Scalability')],
  ['myth', 'Round-robin load balancing spreads load evenly.', 'It ignores how expensive each request is. Least-connections or power-of-two-choices usually balance real traffic much better.', W('Load_balancing_(computing)')],
  ['myth', 'String += in a loop is fine in Java.', 'Strings are immutable, so each += builds a new String — O(n²) for long loops. Use StringBuilder inside loops.', W('String_(computer_science)')],
  ['myth', 'HTTPS hides which website you are visiting.', 'It encrypts the content, but the domain usually still leaks through DNS lookups and the TLS SNI field, unless encrypted DNS and ECH are used.', W('Server_Name_Indication')],
];

export const FACTS = RAW.map((r) => r[0] === 'myth'
  ? { id: 'f' + hash(r[1].slice(0, 60)), cat: 'myth', myth: r[1], text: r[2], src: r[3] }
  : { id: 'f' + hash(r[1].slice(0, 60)), cat: r[0], text: r[1], src: r[2] });

// stable id from the text, so saved facts survive adding/reordering facts
function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }

// Fact of the day: stable for a date, changes daily.
export function factOfDay(date = new Date()) {
  const n = Number(date.toISOString().slice(0, 10).replace(/-/g, ''));
  return FACTS[(n * 2654435761 >>> 0) % FACTS.length];
}

// "On this day" from Wikipedia — keep tech, computing, maths and space events only.
const TECH = /\b(computer|computing|software|internet|web ?site|world wide web|web browser|programming|programmer|programming language|algorithm|microsoft|apple inc|ibm|google|intel|amd|nvidia|unix|linux|e-?mail|transistor|microprocessor|semiconductor|integrated circuit|database|operating system|open[- ]source|encryption|cryptograph|hacker|cyber|smartphone|iphone|android|wikipedia|amazon|facebook|twitter|youtube|netflix|java|python|arpanet|server|data cent(er|re)|artificial intelligence|machine learning|chatbot|video game console|personal computer|laptop|bitcoin|blockchain)s?\b/i;
export async function onThisDay(date = new Date()) {
  const mm = String(date.getMonth() + 1).padStart(2, '0'), dd = String(date.getDate()).padStart(2, '0');
  const key = `devtube:otd:${mm}${dd}`;
  try { const c = JSON.parse(localStorage.getItem(key)); if (c) return c; } catch {}
  const r = await fetch(`https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/events/${mm}/${dd}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('Wikipedia ' + r.status);
  const data = await r.json();
  const list = (data.events || []).filter((e) => TECH.test(e.text) || (e.pages || []).some((p) => TECH.test(p.description || '')))
    .map((e) => ({ year: e.year, text: e.text, url: e.pages?.[0]?.content_urls?.desktop?.page || '' }))
    .sort((a, b) => b.year - a.year);
  try { localStorage.setItem(key, JSON.stringify(list)); } catch {}
  return list;
}

// Saved facts (this device; included in backups)
const KEY = 'devtube:factsSaved';
const readSaved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const factSaved = {
  ids: () => readSaved(),
  has: (id) => readSaved().includes(id),
  toggle(id) {
    const s = readSaved(); const on = !s.includes(id);
    try { localStorage.setItem(KEY, JSON.stringify(on ? [id, ...s] : s.filter((x) => x !== id))); } catch {}
    return on;
  },
};
