// Curated interesting facts — computing / software history and mathematics —
// plus "On this day in tech" from Wikipedia's public feed (no key, CORS-enabled).
const W = (t) => 'https://en.wikipedia.org/wiki/' + t;

export const FACT_CATS = [
  { id: 'law', name: 'Laws of software', short: 'Laws', icon: '', color: 'var(--accent)' },
  { id: 'math', name: 'Math for engineers', short: 'Math', icon: '', color: 'var(--accent)' },
  { id: 'cap', name: 'Capacity estimation', short: 'Capacity', icon: '', color: 'var(--accent)' },
  { id: 'dist', name: 'Distributed systems', short: 'Distributed', icon: '', color: 'var(--accent)' },
  { id: 'myth', name: 'Myths vs reality', short: 'Myths', icon: '', color: 'var(--accent)' },
  { id: 'challenge', name: 'Hard problems', short: 'Challenges', icon: '', color: 'var(--accent)' },
  { id: 'dev', name: 'Software & programming', short: 'Software', icon: '', color: 'var(--accent)' },
]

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

const HL = (a) => 'https://github.com/dwmkerr/hacker-laws#' + a;

// [title, statement, in practice, source]
const LAWS = [
  ['Conway’s law', 'Organisations design systems that mirror their own communication structure.', 'Team boundaries become service boundaries. The "inverse Conway manoeuvre" shapes teams first to get the architecture you want.', W('Conway%27s_law')],
  ['Brooks’s law', 'Adding people to a late software project makes it later.', 'Communication paths grow as n(n − 1)/2: 5 people have 10 paths, 10 people have 45. Ramp-up costs come first, output later.', W('Brooks%27s_law')],
  ['Hofstadter’s law', 'It always takes longer than you expect, even when you take into account Hofstadter’s law.', 'Track estimate vs actual and plan with ranges, not single dates.', W('Hofstadter%27s_law')],
  ['Murphy’s law', 'Anything that can go wrong will go wrong.', 'At scale, "rare" means "daily". Design for failure: timeouts, retries with backoff, circuit breakers, redundancy.', W('Murphy%27s_law')],
  ['Hyrum’s law', 'With enough users of an API, every observable behaviour of your system will be depended on by somebody.', 'Even undocumented details — field order, error text, timing — become contracts. Version APIs and change behaviour deliberately.', 'https://www.hyrumslaw.com/'],
  ['Gall’s law', 'A complex system that works is invariably found to have evolved from a simple system that worked.', 'Start with a well-structured monolith and split services out when real pressure appears — not on day one.', HL('galls-law')],
  ['Postel’s law (robustness principle)', 'Be conservative in what you send, be liberal in what you accept.', 'Tolerant readers make API evolution easier — but over-liberal parsing has caused security bugs, so validate strictly at trust boundaries.', W('Robustness_principle')],
  ['Goodhart’s law', 'When a measure becomes a target, it ceases to be a good measure.', 'Coverage %, story points or "tickets closed" as targets get gamed. Watch outcomes: incidents, lead time, user impact.', W('Goodhart%27s_law')],
  ['Lehman’s laws of software evolution', 'A system in use must keep adapting or it becomes less useful; and its complexity grows unless work is done to reduce it.', 'Budget time for refactoring and dependency upgrades every sprint — entropy is the default.', W('Lehman%27s_laws_of_software_evolution')],
  ['Kernighan’s law', 'Debugging is twice as hard as writing the code. So if you write the code as cleverly as possible, you are by definition not smart enough to debug it.', 'Prefer boring, readable code. Clever one-liners cost 3 a.m. debugging time.', W('Brian_Kernighan')],
  ['Linus’s law', 'Given enough eyeballs, all bugs are shallow.', 'Code review and open source catch bugs — but Heartbleed showed eyeballs are not automatic; critical code needs focused review and fuzzing.', W('Linus%27s_law')],
  ['Wirth’s law', 'Software is getting slower more rapidly than hardware is getting faster.', 'Faster machines hide waste. Profile regularly — heavy frameworks and layers add up.', W('Wirth%27s_law')],
  ['Moore’s law', 'The number of transistors on a chip doubles about every two years.', 'Single-core speed stopped scaling around 2005; performance now comes from more cores — so concurrency matters.', W('Moore%27s_law')],
  ['Amdahl’s law', 'Speed-up = 1 / ((1 − p) + p / n), where p is the parallel part and n the number of processors.', 'The serial part dominates: with 95% parallel work, even infinite cores give at most 20×. Find and shrink the serial bottleneck.', W('Amdahl%27s_law')],
  ['Gustafson’s law', 'With more processors, we usually solve bigger problems in the same time — so the parallel part grows.', 'The optimistic counterpart to Amdahl: scale-out pays off when the workload grows with the cluster (more users, more data).', W('Gustafson%27s_law')],
  ['Little’s law', 'L = λ × W: items in the system = arrival rate × time each spends there.', 'Sizes thread pools, connection pools and queues: 500 req/s × 0.1 s = 50 concurrent requests.', W('Little%27s_law')],
  ['Universal Scalability Law', 'Throughput is limited by contention (waiting for shared resources) and coherency (keeping nodes in sync); past a peak, adding nodes reduces throughput.', 'Explains "retrograde scaling": the 10th node makes things slower because of locks and cross-talk. Measure before you scale out.', W('Neil_J._Gunther')],
  ['Kingman’s formula', 'Queue waiting time ≈ (utilisation / (1 − utilisation)) × variability × service time.', 'Both high load and bursty traffic blow up latency. Running servers at 95% CPU guarantees long queues.', W('Kingman%27s_formula')],
  ['Metcalfe’s law', 'The value of a network grows roughly with the square of its users (n²).', 'Why platforms and network effects win — and why connections between n services grow as n² too.', W('Metcalfe%27s_law')],
  ['The law of leaky abstractions', 'All non-trivial abstractions, to some degree, are leaky.', 'ORMs leak SQL (N+1 queries), TCP leaks network failures, cloud leaks regions. Learn one layer below the one you use.', 'https://www.joelonsoftware.com/2002/11/11/the-law-of-leaky-abstractions/'],
  ['Tesler’s law (conservation of complexity)', 'Every system has an amount of complexity that cannot be removed — only moved.', 'A simple API often means complex internals. Decide deliberately who carries the complexity: users or engineers.', W('Law_of_conservation_of_complexity')],
  ['The ninety-ninety rule', 'The first 90% of the code takes the first 90% of the time. The remaining 10% takes the other 90%.', 'Edge cases, error handling, observability and rollout are the "last 10%". Estimate them explicitly.', W('Ninety%E2%80%93ninety_rule')],
  ['Parkinson’s law', 'Work expands to fill the time available for its completion.', 'Short iterations and clear "definition of done" keep scope in check.', W('Parkinson%27s_law')],
  ['Pareto principle (80/20)', 'Roughly 80% of effects come from 20% of causes.', 'A few endpoints carry most traffic, a few queries most DB load, a few bugs most crashes. Profile and fix the top offenders first.', W('Pareto_principle')],
  ['Zawinski’s law', 'Every program attempts to expand until it can read mail.', 'Feature creep is natural. Keep services focused on one responsibility.', W('Jamie_Zawinski')],
  ['Greenspun’s tenth rule', 'Any sufficiently complicated C or Fortran program contains an ad hoc, informally-specified, bug-ridden, slow implementation of half of Common Lisp.', 'Home-grown rule engines, workflow engines and config languages usually end up as worse versions of existing tools.', W('Greenspun%27s_tenth_rule')],
  ['Atwood’s law', 'Any application that can be written in JavaScript will eventually be written in JavaScript.', 'Coined by Jeff Atwood in 2007 — and since proven by editors, desktop apps and servers in JS.', W('Jeff_Atwood')],
  ['Cunningham’s law', 'The best way to get the right answer on the internet is not to ask a question; it is to post the wrong answer.', 'In design docs, a concrete (even imperfect) proposal gets better feedback than an open question.', W('Ward_Cunningham')],
  ['Knuth’s optimisation principle', 'Premature optimisation is the root of all evil — yet we should not pass up our opportunities in that critical 3%.', 'Measure first (profilers, flame graphs), then optimise the hot path.', W('Program_optimization')],
  ['Law of Demeter', 'A method should only talk to its immediate friends — not to friends of friends.', 'order.getCustomer().getAddress().getCity() couples you to three classes. Ask, don’t navigate.', W('Law_of_Demeter')],
  ['Kerckhoffs’s principle', 'A system should stay secure even if everything about it except the key is public.', 'No security through obscurity: use standard, reviewed crypto and protect the keys.', W('Kerckhoffs%27s_principle')],
  ['Chesterton’s fence', 'Do not remove a fence until you know why it was put up.', 'That odd retry, flag or sleep in legacy code may be fixing an incident. Check git blame and history before deleting.', HL('chestertons-fence')],
  ['Hanlon’s razor', 'Never attribute to malice that which is adequately explained by mistakes.', 'The basis of blameless post-mortems: fix the system that allowed the mistake, not the person.', W('Hanlon%27s_razor')],
  ['Occam’s razor', 'The simplest explanation is usually the right one.', 'In an incident, check the last deploy, config change or certificate expiry before exotic theories.', W('Occam%27s_razor')],
  ['Sturgeon’s law', 'Ninety percent of everything is crud.', 'Most libraries, blog posts and Stack Overflow answers are mediocre. Prefer primary sources and well-maintained projects.', W('Sturgeon%27s_law')],
  ['Peter principle', 'People in a hierarchy tend to rise to their level of incompetence.', 'Great engineers are not automatically great managers — which is why staff/principal engineer tracks exist.', W('Peter_principle')],
  ['Broken windows (software entropy)', 'Unrepaired small problems invite more problems.', 'One ignored flaky test or hack makes the next one acceptable. Fix small rot early (from "The Pragmatic Programmer").', W('Broken_windows_theory')],
  ['YAGNI', '"You aren’t gonna need it": don’t build functionality until it is actually needed.', 'Speculative abstractions and config options cost maintenance forever, even if never used.', W('You_aren%27t_gonna_need_it')],
  ['KISS', 'Keep it simple: most systems work best if they are kept simple rather than made complicated.', 'Every extra moving part — a queue, a cache, a service — is another thing that can fail at night.', W('KISS_principle')],
  ['DRY', '"Don’t repeat yourself": every piece of knowledge should have a single, authoritative representation.', 'Duplicate business rules drift apart. But don’t over-apply it — similar-looking code is not always the same knowledge.', W('Don%27t_repeat_yourself')],
  ['Bus factor', 'The number of people who would have to disappear before a project stalls.', 'A bus factor of 1 is a risk: pair, document and rotate on-call knowledge.', W('Bus_factor')],
  ['CAP theorem', 'During a network partition, a distributed data store must choose between consistency and availability.', 'Banking balances lean to CP; shopping carts and feeds lean to AP. Decide per feature, not per company.', W('CAP_theorem')],
  ['PACELC theorem', 'If there is a Partition, choose Availability or Consistency; Else, choose Latency or Consistency.', 'Even with no failures, synchronous replication (consistency) costs latency. DynamoDB and Cassandra let you tune this per request.', W('PACELC_theorem')],
];

// Capacity estimation — worked examples: [title, steps[], result, source]
const CAPS = [
  ['From daily users to requests per second', ['100 M daily active users × 10 requests each = 1 billion requests/day', '1 day ≈ 86,400 s (≈ 10⁵ s for quick maths)', '1,000,000,000 ÷ 86,400 ≈ 11,600 requests/s on average', 'Traffic is not flat: plan for a 2–3× peak'], 'Design for ≈ 25,000–35,000 requests/s at peak.', W('Back-of-the-envelope_calculation')],
  ['URL shortener: write and read rate', ['100 M new short URLs per month', '1 month ≈ 2.6 M seconds → 100 M ÷ 2.6 M ≈ 40 writes/s', 'Read-heavy: assume 100 reads for every write', '40 × 100 = 4,000 redirects/s'], '≈ 40 writes/s and ≈ 4,000 reads/s — a read-optimised, cache-friendly system.', W('URL_shortening')],
  ['URL shortener: storage for 5 years', ['100 M URLs/month × 12 months × 5 years = 6 billion records', 'Each record ≈ 500 bytes (short code, long URL, owner, timestamps)', '6 × 10⁹ × 500 B = 3 × 10¹² B'], '≈ 3 TB of data (≈ 9 TB with 3× replication).', W('URL_shortening')],
  ['How long must a short code be?', ['Base62 alphabet: a–z, A–Z, 0–9 = 62 characters', '62⁶ ≈ 56.8 billion combinations', '62⁷ ≈ 3.5 trillion combinations', 'We need 6 billion codes (with room to grow)'], '7 characters is plenty: 3.5 trillion codes.', W('Base62')],
  ['Cache size with the 80/20 rule', ['4,000 reads/s × 86,400 s ≈ 350 M reads/day', '80/20: cache the hottest 20% of daily requests', '350 M × 0.2 × 500 B ≈ 35 GB'], 'A ~35 GB cache (one or two Redis nodes) absorbs most reads.', W('Pareto_principle')],
  ['Upload bandwidth for a photo app', ['10 M photo uploads/day × 2 MB = 20 TB/day', '20 × 10¹² B ÷ 86,400 s ≈ 230 MB/s', '230 MB/s × 8 bits ≈ 1.85 Gbit/s average ingress'], '≈ 2 Gbit/s average, ~5 Gbit/s at peak — before thumbnails and replication.', W('Bandwidth_(computing)')],
  ['Video storage per day', ['Suppose 500 hours of video are uploaded every minute', '500 × 60 × 24 = 720,000 hours/day', 'At ~1 GB per hour of video (per rendition)'], '≈ 720 TB/day for one rendition — multiply by renditions and replicas.', W('YouTube')],
  ['How many app servers?', ['Peak load: 30,000 requests/s', 'One instance handles ~1,000 requests/s at a safe 60% CPU → 30 instances', 'Spread over 3 availability zones; any 2 zones must carry the peak', '30 ÷ 2 = 15 per zone × 3 zones'], '45 instances (15 per zone) to survive losing a whole zone.', W('Availability_zone')],
  ['Database connection pool size', ['2,000 queries/s, each holding a connection for 5 ms on average', 'Little’s law: 2,000 × 0.005 s = 10 connections busy on average', 'Add headroom for bursts and slow queries'], '≈ 20 connections per service instance is enough — bigger pools often make the DB slower.', 'https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing'],
  ['How many Kafka partitions?', ['Target throughput: 100 MB/s on the topic', 'One consumer instance can process ~10 MB/s', 'Consumers in a group ≤ partitions → need at least 100 ÷ 10 = 10', 'Leave room to grow (partitions are hard to reduce later)'], 'Start with 12–24 partitions.', W('Apache_Kafka')],
  ['Storage with replication', ['3 TB of raw data', 'Replication factor 3 → 9 TB', '+30% headroom for compaction, indexes and growth'], 'Provision ≈ 12 TB of disk.', W('Replication_(computing)')],
  ['Log volume for 1,000 servers', ['1,000 instances × 100 log lines/s × 200 bytes = 20 MB/s', '20 MB/s × 86,400 s ≈ 1.7 TB/day', 'Keep 30 days'], '≈ 52 TB of logs — which is why sampling and log levels matter.', W('Log_management')],
  ['Group chat delivery rate', ['10 M group messages/day, average group size 50', '10 M × 50 = 500 M deliveries/day', '500 M ÷ 86,400 ≈ 5,800 deliveries/s'], '≈ 6,000 deliveries/s on average — fan-out multiplies load.', W('Instant_messaging')],
  ['Why celebrities break fan-out on write', ['A user with 10 M followers posts once', 'Fan-out on write = 10 M timeline inserts', 'At 100,000 inserts/s that takes 100 seconds per post'], 'Use a hybrid: push for normal users, pull at read time for celebrities.', W('Fan-out_(software)')],
  ['Rate limiter memory in Redis', ['10 M active users', 'Per user: counter (8 B) + timestamp (8 B) + key and overhead (~34 B) ≈ 50 B', '10 M × 50 B = 500 MB'], 'About 0.5 GB — fits in a single Redis node.', W('Rate_limiting')],
  ['Monthly error budget', ['SLO 99.95% availability', 'Allowed failure = 0.05% of a 30-day month', '0.0005 × 30 × 24 × 60 minutes'], '≈ 21.6 minutes of downtime per month. Spend it on releases and experiments.', W('Service-level_objective')],
  ['How long do Snowflake IDs last?', ['41 bits of millisecond timestamp', '2⁴¹ ms ≈ 2.2 × 10¹² ms', '÷ 1000 ÷ 86,400 ÷ 365 ≈ 69.7 years', 'Per machine: 4,096 IDs/ms ≈ 4 M IDs/s'], '≈ 70 years from your custom epoch.', W('Snowflake_ID')],
  ['Physics floor for cross-continent latency', ['Light in fibre travels ≈ 200,000 km/s', 'Mumbai → London ≈ 7,200 km straight line', '7,200 ÷ 200,000 ≈ 36 ms one way → ≈ 72 ms round trip', 'Real routes are longer than straight lines'], 'No code can beat ≈ 72 ms RTT; real-world is ~110–130 ms. Put data near users.', W('Optical_fiber')],
  ['Bloom filter for 1 billion keys', ['Target false-positive rate: 1%', '≈ 9.6 bits per key', '10⁹ × 9.6 bits ≈ 1.2 GB'], 'A 1.2 GB Bloom filter can skip disk lookups for keys that don’t exist.', W('Bloom_filter')],
  ['How long to read 1 TB?', ['Sequential read at 500 MB/s (SATA SSD): 10¹² ÷ 5 × 10⁸ = 2,000 s', 'At 3 GB/s (NVMe): ≈ 333 s', 'Random 4 KB reads at 100,000 IOPS ≈ 400 MB/s'], '≈ 33 min on SATA, ≈ 5.5 min on NVMe. Sequential access wins.', W('Solid-state_drive')],
];

// Hardest problems: [title, why it is hard, how teams tackle it, source]
const CHALLENGES = [
  ['Cache invalidation', '"There are only two hard things in computer science: cache invalidation and naming things" (Phil Karlton). Concurrent writes and refills race: a stale value can be written back right after you delete it.', 'TTLs as a safety net, versioned keys, delete-after-commit, CDC-driven invalidation, and leases to stop stale refills.', W('Cache_invalidation')],
  ['Exactly-once processing', 'A consumer can crash after doing the work but before committing its offset — so the message is processed twice. Or it commits first and crashes — so it is lost.', 'At-least-once delivery + idempotent consumers (dedupe on message ID), or transactional writes of result and offset together.', W('Idempotence')],
  ['Dual writes', 'Writing to the database and publishing to Kafka cannot be one atomic step. If either fails, the systems disagree forever.', 'Transactional outbox + change data capture (e.g. Debezium); sagas for multi-service workflows.', 'https://microservices.io/patterns/data/transactional-outbox.html'],
  ['Ordering without a global clock', 'Servers’ clocks drift; network delays reorder messages. "Which happened first?" has no free answer.', 'Single writer per key (partition by key), sequence numbers, Lamport/vector clocks, hybrid logical clocks.', W('Lamport_timestamp')],
  ['Leader election', 'A paused or partitioned leader may not know it has been replaced — two leaders write at once (split brain).', 'Raft / ZooKeeper / etcd for election, leases, and fencing tokens checked on every write.', W('Leader_election')],
  ['Distributed locks', 'A lock can expire while its holder is paused (GC, network), so two clients both think they own it.', 'Use fencing tokens, or avoid locks with idempotent operations. Read Kleppmann’s critique of Redis Redlock.', 'https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html'],
  ['Hot partitions and hot keys', 'Traffic is skewed: one celebrity, one flash-sale item or one tenant can overload a single shard while others idle.', 'Salt or split hot keys, add local caches, coalesce identical requests, and rebalance adaptively.', W('Shard_(database_architecture)')],
  ['Cascading failures', 'One slow dependency ties up threads everywhere; callers time out and retry, multiplying load on the struggling service.', 'Tight timeouts, circuit breakers, bulkheads, load shedding and retry budgets.', W('Cascading_failure')],
  ['Metastable failures', 'The trigger (a spike, a slow deploy) goes away, but the system stays down — retries and cache misses keep it overloaded.', 'Retry budgets, jittered backoff, admission control, and the ability to shed load fast.', 'https://sigops.org/s/conferences/hotos/2021/papers/hotos21-s11-bronson.pdf'],
  ['Zero-downtime schema changes', 'During a rolling deploy, old and new code run at the same time against the same database.', 'Expand/contract: add the new column, dual-write, backfill, switch reads, then drop the old one — across several releases.', W('Schema_migration')],
  ['Backpressure', 'A fast producer can drown a slow consumer, growing queues and memory until something crashes.', 'Bounded queues, reactive streams, consumer-lag alerts and rate limits at the edge.', W('Back_pressure')],
  ['Poison messages', 'One message that always fails can block a whole partition behind it.', 'Retry topics with backoff, a dead-letter queue, and alerts — never retry forever in place.', W('Dead_letter_queue')],
  ['Kafka ordering with retries', 'With retries and several in-flight requests, a failed batch can land after a later one, reordering messages.', 'Enable the idempotent producer (enable.idempotence=true), which keeps order with up to 5 in-flight requests.', 'https://kafka.apache.org/documentation/#producerconfigs_enable.idempotence'],
  ['Race conditions (Heisenbugs)', 'Timing-dependent bugs vanish under the debugger and appear only under production load.', 'Immutability, thread-safe collections, optimistic locking with a version column, and stress tests such as jcstress.', W('Race_condition')],
  ['Memory visibility in Java', 'Without proper synchronisation, one thread may never see another thread’s write — CPU caches and reordering are allowed.', 'Use volatile, atomics, locks or concurrent collections to create happens-before relationships.', W('Java_memory_model')],
  ['Deadlocks', 'Two threads or transactions each hold a lock the other needs; both wait forever.', 'Always acquire locks in a global order, use timeouts, keep transactions short; databases detect and kill one side.', W('Deadlock_(computer_science)')],
  ['Garbage-collection pauses', 'A long stop-the-world pause can exceed a lease or heartbeat timeout — the node is declared dead while it is still running.', 'Low-pause collectors (ZGC, Shenandoah), right-sized heaps and fencing for leaders.', W('Garbage_collection_(computer_science)')],
  ['Tail latency in fan-out', 'A page that calls 100 services is as slow as the slowest one; rare slowness becomes common.', 'Hedged requests (send a backup after the p95 time), tight timeouts, and partial responses.', 'https://research.google/pubs/the-tail-at-scale/'],
  ['Multi-region consistency', 'The speed of light forces asynchronous replication between continents, so concurrent writes can conflict.', 'Home each record in one region, use CRDTs or explicit conflict resolution, and route users to their home region.', W('Multi-master_replication')],
  ['Resharding live data', 'Moving data between shards while serving traffic without losing writes or doubling reads.', 'Consistent hashing with virtual nodes, dual writes during migration, verification, then cut over.', W('Consistent_hashing')],
  ['Debugging across services', 'One request crosses dozens of services, queues and threads; logs alone cannot tell the story.', 'Distributed tracing (OpenTelemetry), correlation IDs in every log line, and exemplars linking metrics to traces.', W('Tracing_(software)')],
  ['N+1 queries', 'ORM lazy loading turns one page view into hundreds of small queries that look fine in development.', 'Fetch joins, batch fetching, @EntityGraph, and query counting in tests.', 'https://vladmihalcea.com/n-plus-1-query-problem/'],
  ['API idempotency for payments', 'The client times out and retries — did the first charge succeed? Without care, the customer pays twice.', 'Idempotency keys stored with the result, so retries return the original response.', 'https://stripe.com/docs/api/idempotent_requests'],
  ['Connection pool exhaustion', 'A few slow queries hold all connections; every other request queues behind them and the service looks dead.', 'Query timeouts, pool sizing from Little’s law, and separate pools (bulkheads) for slow work.', 'https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing'],
  ['Time zones and daylight saving', 'A job scheduled at 2:30 a.m. runs twice or not at all on DST days; local timestamps are ambiguous.', 'Store UTC (Instant), convert at the edges, and use zone-aware schedulers.', W('Daylight_saving_time')],
];

const MORE_MYTHS = [
  ['The network is reliable. (Fallacy #1)', 'Packets drop, links fail and partitions happen every day at scale. Every remote call needs a timeout, a retry policy and an idempotent design.', W('Fallacies_of_distributed_computing')],
  ['Latency is zero. (Fallacy #2)', 'Each remote call costs milliseconds; a chatty API with 50 calls feels slow. Batch requests, cache, and keep services that talk a lot close together.', W('Fallacies_of_distributed_computing')],
  ['Bandwidth is infinite. (Fallacy #3)', 'Big payloads, replication and backups saturate links. Paginate, compress and stream.', W('Fallacies_of_distributed_computing')],
  ['The network is secure. (Fallacy #4)', 'Assume the network is hostile, even inside the data centre: mTLS, least privilege, zero-trust networking.', W('Fallacies_of_distributed_computing')],
  ['Topology doesn’t change. (Fallacy #5)', 'Pods, IPs and routes change constantly in the cloud. Use service discovery, never hard-code IPs, and mind DNS caching (the JVM caches DNS lookups).', W('Fallacies_of_distributed_computing')],
  ['There is one administrator. (Fallacy #6)', 'Many teams, vendors and cloud accounts change things independently. Expect config drift and uncoordinated changes.', W('Fallacies_of_distributed_computing')],
  ['Transport cost is zero. (Fallacy #7)', 'Serialisation burns CPU, and cloud egress costs real money — cross-region and internet traffic is billed per GB.', W('Fallacies_of_distributed_computing')],
  ['The network is homogeneous. (Fallacy #8)', 'Mixed hardware, protocols, versions and clients. Design for backward compatibility and graceful degradation.', W('Fallacies_of_distributed_computing')],
  ['Every feature needs strong consistency.', 'Like counts, view counts and feeds tolerate seconds of staleness. Pay for strong consistency only where money or correctness needs it.', W('Eventual_consistency')],
  ['Eventual consistency means the data will be wrong.', 'Replicas converge. With read-your-writes and bounded staleness, users rarely notice.', W('Eventual_consistency')],
  ['Shard the database from day one.', 'Sharding adds cross-shard queries, rebalancing and operational pain. Scale vertically and add read replicas first.', W('Shard_(database_architecture)')],
  ['Message queues always preserve order.', 'Only within one partition or queue with a single consumer. Parallel consumers and retries reorder messages.', W('Message_queue')],
  ['DNS changes take effect immediately.', 'TTLs and client caches keep old answers for minutes to hours — the JVM may cache lookups much longer. Lower TTLs before a migration.', W('Time_to_live')],
  ['Auto-scaling handles any spike instantly.', 'New instances take minutes to boot and warm up. Keep headroom and pre-scale for known events.', W('Autoscaling')],
  ['Random UUIDs make great primary keys everywhere.', 'Random UUIDv4 inserts land all over a B-tree index, causing page splits and cache misses. Time-ordered IDs (UUIDv7, ULID, Snowflake) insert sequentially.', W('Universally_unique_identifier')],
  ['A health check that returns 200 means the service is healthy.', 'A shallow check passes while the database is unreachable. Separate liveness from readiness, and check critical dependencies carefully.', W('Health_check_(computing)')],
  ['Longer timeouts are safer.', 'Long timeouts hold threads while a dependency is down, spreading the failure. Set timeouts from the dependency’s p99 plus a margin.', W('Timeout_(computing)')],
  ['Load testing at average traffic is enough.', 'Failures show up at peaks, during failover and with cold caches. Test 2–3× peak and kill instances during the test.', W('Load_testing')],
];

export const FACTS = [
  ...RAW.map((r) => r[0] === 'myth'
    ? { cat: 'myth', myth: r[1], text: r[2], src: r[3] }
    : { cat: r[0], text: r[1], src: r[2] }),
  ...MORE_MYTHS.map(([myth, text, src]) => ({ cat: 'myth', myth, text, src })),
  ...LAWS.map(([title, text, note, src]) => ({ cat: 'law', title, text, note, noteLabel: 'In practice', src })),
  ...CAPS.map(([title, steps, text, src]) => ({ cat: 'cap', title, steps, text, src })),
  ...CHALLENGES.map(([title, text, note, src]) => ({ cat: 'challenge', title, text, note, noteLabel: 'How teams tackle it', src })),
].map((f) => ({ ...f, id: 'f' + hash((f.title || f.myth || f.text).slice(0, 60)) }));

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

/* ───────── Endless capacity-estimation drills (generated, worked answers) ───────── */
const pick = (r, a) => a[Math.floor(r() * a.length)];
function human(n, unit = '') {
  const abs = Math.abs(n);
  const f = (x) => (x >= 100 ? Math.round(x) : x >= 10 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100).toLocaleString('en-US');
  if (abs >= 1e12) return f(n / 1e12) + ' T' + unit;
  if (abs >= 1e9) return f(n / 1e9) + ' B' + unit;
  if (abs >= 1e6) return f(n / 1e6) + ' M' + unit;
  if (abs >= 1e3 && !unit) return f(n / 1e3) + ' K';
  return f(n) + (unit ? ' ' + unit : '');
}
function bytes(b) {
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']; let i = 0;
  while (b >= 1000 && i < u.length - 1) { b /= 1000; i++; }
  return (b >= 100 ? Math.round(b) : Math.round(b * 10) / 10).toLocaleString('en-US') + ' ' + u[i];
}
const DAY = 86400;

const DRILLS = [
  (r) => {
    const dau = pick(r, [5, 10, 20, 50, 100, 200, 500]), per = pick(r, [5, 10, 20, 30, 50]), peak = pick(r, [2, 3]);
    const avg = (dau * 1e6 * per) / DAY;
    return { title: 'Requests per second', q: `${dau} M daily users each make ${per} requests a day. What average and peak QPS (peak = ${peak}× average) should you plan for?`,
      steps: [`${dau} M × ${per} = ${human(dau * 1e6 * per)} requests/day`, `÷ 86,400 s ≈ ${human(avg)} req/s average`, `× ${peak} for peak`], a: `≈ ${human(avg)} req/s average, ≈ ${human(avg * peak)} req/s peak.` };
  },
  (r) => {
    const n = pick(r, [1, 2, 5, 10, 20, 50]), kb = pick(r, [0.5, 1, 2, 5, 10, 100]), yrs = pick(r, [1, 3, 5]), rf = pick(r, [2, 3]);
    const raw = n * 1e6 * kb * 1e3 * 365 * yrs;
    return { title: 'Storage over the years', q: `${n} M new records per day, ${kb} KB each, kept for ${yrs} year${yrs > 1 ? 's' : ''} with replication factor ${rf}. How much disk?`,
      steps: [`${n} M × ${kb} KB = ${bytes(n * 1e6 * kb * 1e3)}/day`, `× 365 × ${yrs} = ${bytes(raw)} raw`, `× ${rf} replicas = ${bytes(raw * rf)}`, `+30% headroom`], a: `≈ ${bytes(raw * rf * 1.3)} of provisioned storage.` };
  },
  (r) => {
    const reads = pick(r, [10, 50, 100, 300, 500, 1000]), kb = pick(r, [0.5, 1, 2, 5]), hot = pick(r, [10, 20]);
    const mem = reads * 1e6 * (hot / 100) * kb * 1e3;
    return { title: 'Cache sizing', q: `${reads} M reads a day, objects of ${kb} KB, and the hottest ${hot}% of requests should be cached. How much cache memory?`,
      steps: [`${reads} M × ${hot}% = ${human(reads * 1e6 * hot / 100)} objects`, `× ${kb} KB each`], a: `≈ ${bytes(mem)} of cache.` };
  },
  (r) => {
    const n = pick(r, [1, 2, 5, 10, 20, 50]), mb = pick(r, [0.5, 1, 2, 5, 10, 50]);
    const perDay = n * 1e6 * mb * 1e6, bps = perDay / DAY;
    return { title: 'Bandwidth', q: `Users upload ${n} M files a day, ${mb} MB each. What is the average ingress bandwidth?`,
      steps: [`${n} M × ${mb} MB = ${bytes(perDay)}/day`, `÷ 86,400 s = ${bytes(bps)}/s`, `× 8 bits per byte`], a: `≈ ${bytes(bps)}/s ≈ ${human((bps * 8) / 1e9)} Gbit/s average (plan 2–3× for peak).` };
  },
  (r) => {
    const peak = pick(r, [5, 10, 20, 50, 100]) * 1000, cap = pick(r, [500, 1000, 2000, 5000]), azs = 3;
    const need = Math.ceil(peak / cap), perAz = Math.ceil(need / (azs - 1));
    return { title: 'Servers for zone failure', q: `Peak is ${human(peak)} req/s and one instance safely handles ${human(cap)} req/s. Across ${azs} availability zones, how many instances survive losing a zone?`,
      steps: [`${human(peak)} ÷ ${human(cap)} = ${need} instances needed at peak`, `Any ${azs - 1} zones must carry the peak → ${need} ÷ ${azs - 1} = ${perAz} per zone`, `× ${azs} zones`], a: `${perAz * azs} instances (${perAz} per zone).` };
  },
  (r) => {
    const rps = pick(r, [100, 500, 1000, 2000, 5000, 10000]), ms = pick(r, [5, 10, 20, 50, 100, 200, 500]);
    const L = (rps * ms) / 1000;
    return { title: 'Little’s law', q: `A service receives ${human(rps)} requests/s and each takes ${ms} ms on average. How many requests are in flight?`,
      steps: [`L = λ × W`, `${human(rps)}/s × ${ms / 1000} s`], a: `≈ ${human(L)} concurrent requests — size threads and connection pools from this.` };
  },
  (r) => {
    const k = pick(r, [2, 3, 4, 5, 8, 10]), a = pick(r, [99, 99.5, 99.9, 99.95, 99.99]);
    const tot = Math.pow(a / 100, k) * 100, down = (1 - tot / 100) * 30 * 24 * 60;
    return { title: 'Availability in series', q: `A request needs ${k} services, each ${a}% available. What is the end-to-end availability?`,
      steps: [`Multiply: (${a / 100})^${k}`, `= ${tot.toFixed(3)}%`, `Downtime per 30-day month = (1 − ${(tot / 100).toFixed(5)}) × 43,200 min`], a: `≈ ${tot.toFixed(2)}% → about ${down >= 60 ? (down / 60).toFixed(1) + ' hours' : Math.round(down) + ' minutes'} of downtime a month.` };
  },
  (r) => {
    const n = pick(r, [2, 3]), a = pick(r, [90, 95, 99, 99.5]);
    const tot = (1 - Math.pow(1 - a / 100, n)) * 100;
    return { title: 'Redundancy', q: `You run ${n} independent replicas, each ${a}% available. If any one can serve, what is the availability?`,
      steps: [`Chance all fail = (1 − ${a / 100})^${n} = ${Math.pow(1 - a / 100, n).toExponential(1)}`, `Availability = 1 − that`], a: `≈ ${tot.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}%.` };
  },
  (r) => {
    const mb = pick(r, [20, 50, 100, 200, 500]), per = pick(r, [5, 10, 20, 25]);
    const p = Math.ceil(mb / per);
    return { title: 'Kafka partitions', q: `A topic must sustain ${mb} MB/s and one consumer processes ${per} MB/s. How many partitions?`,
      steps: [`Consumers in a group ≤ partitions`, `${mb} ÷ ${per} = ${p} consumers needed`, `Add room for growth — partitions are hard to reduce`], a: `At least ${p}; start with about ${Math.ceil((p * 1.5) / 6) * 6}.` };
  },
  (r) => {
    const items = pick(r, [1e6, 1e8, 1e9, 1e10, 1e11, 1e12]);
    let len = 1; while (Math.pow(62, len) < items * 10) len++;
    return { title: 'Short ID length', q: `You need unique base62 IDs for ${human(items)} items, with 10× headroom. How many characters?`,
      steps: [`Need ≥ ${human(items * 10)} combinations`, `62^${len - 1} ≈ ${human(Math.pow(62, len - 1))}`, `62^${len} ≈ ${human(Math.pow(62, len))}`], a: `${len} characters.` };
  },
  (r) => {
    const n = pick(r, [10, 20, 50, 100, 200]), p = pick(r, [1, 0.5, 0.1]);
    const slow = (1 - Math.pow(1 - p / 100, n)) * 100;
    return { title: 'Tail latency at fan-out', q: `A request fans out to ${n} servers. Each server is slow ${p}% of the time. How often is the whole request slow?`,
      steps: [`Chance none is slow = (1 − ${p / 100})^${n}`, `= ${(100 - slow).toFixed(1)}%`, `So at least one slow = 100% − that`], a: `≈ ${slow.toFixed(1)}% of requests — that is why p99 matters.` };
  },
  (r) => {
    const bits = pick(r, [32, 48, 64]);
    const n = 1.1774 * Math.sqrt(Math.pow(2, bits));
    return { title: 'Hash collisions (birthday bound)', q: `With a ${bits}-bit random hash, after how many keys is there a 50% chance of at least one collision?`,
      steps: [`Birthday bound ≈ 1.18 × √(2^${bits})`, `√(2^${bits}) = 2^${bits / 2} ≈ ${human(Math.pow(2, bits / 2))}`], a: `≈ ${human(n)} keys.` };
  },
  (r) => {
    const rho = pick(r, [50, 70, 80, 90, 95, 99]), svc = pick(r, [10, 20, 50]);
    const w = (rho / (100 - rho)) * svc;
    return { title: 'Queueing delay', q: `A server (M/M/1) runs at ${rho}% utilisation and each request takes ${svc} ms to serve. How long does a request wait in the queue on average?`,
      steps: [`Wait ≈ ρ / (1 − ρ) × service time`, `= ${rho / 100} / ${(1 - rho / 100).toFixed(2)} × ${svc} ms`], a: `≈ ${human(w)} ms of waiting (plus ${svc} ms of service).` };
  },
  (r) => {
    const ms = pick(r, [5, 20, 50, 100]), rps = pick(r, [1000, 5000, 20000]), cores = pick(r, [4, 8, 16]);
    const perCore = 1000 / ms, need = Math.ceil(rps / perCore);
    return { title: 'CPU cores needed', q: `Each request needs ${ms} ms of CPU time. How many cores for ${human(rps)} req/s, and how many ${cores}-core machines at 60% target CPU?`,
      steps: [`One core does 1000 ÷ ${ms} = ${human(perCore)} req/s`, `${human(rps)} ÷ ${human(perCore)} = ${need} cores at 100%`, `At 60%: ${Math.ceil(need / 0.6)} cores ÷ ${cores} per machine`], a: `≈ ${Math.ceil(need / 0.6 / cores)} machines.` };
  },
];

// A deterministic generator so the same scroll position shows the same drills.
export function drillGenerator(seed = Date.now()) {
  let s = seed >>> 0;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  let i = 0;
  return () => { const d = pick(r, DRILLS)(r); return { ...d, cat: 'drill', id: 'd' + (++i) + '_' + seed }; };
}
