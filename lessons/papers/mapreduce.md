## In one minute

- Google had hundreds of jobs that processed terabytes: build the search index, count links, analyse logs. Each one re-solved the same hard problems: splitting work across machines, moving data, handling crashes.
- MapReduce lets you write just two functions, **map** and **reduce**. The framework handles **parallelism, data distribution, the shuffle, load balancing and fault tolerance**.
- Fault tolerance is simple and powerful: tasks are **deterministic**, so if a machine dies, just **run the task again** elsewhere.
- It powered Google's indexing and inspired **Hadoop**, and its ideas live on in **Spark, Flink and Beam**.

## Why this paper matters

MapReduce shows the power of a **restrictive programming model**: by limiting what users can express, the system can automatically do the hard distributed parts. That design move (constrain the API, gain automatic scaling and recovery) appears again in stream processing, serverless and workflow engines.

## The programming model

- `map(k1, v1) → list(k2, v2)`: process one input record, emit intermediate key/value pairs.
- `reduce(k2, list(v2)) → list(v3)`: receive **all** values for one intermediate key, emit results.

### The classic example: word count

```
map(docName, text):
  for each word in text:
    emit(word, 1)

reduce(word, counts):
  emit(word, sum(counts))
```

Other examples from the paper: distributed grep, URL access counts, reverse web-link graph, inverted index, distributed sort.

## How a job runs

1. **Split the input** into M pieces (typically 16 to 64 MB, matching GFS chunks).
2. A **master** assigns map tasks to idle workers, preferring workers **on or near the machine holding that input chunk** (data locality: move compute to data, not data to compute).
3. Each **map task** reads its split, calls `map`, and buffers output in memory. The output is periodically written to **local disk**, partitioned into **R regions** using `hash(key) mod R`.
4. **Reduce workers** fetch their region from *every* map worker's disk over the network. This is the **shuffle**.
5. Each reduce worker **sorts** its data by key (so all values for a key are together) and calls `reduce` once per key.
6. Output goes to R files in GFS. The job finishes when all reduce tasks finish.

> **Key idea:** The shuffle (group by key across the whole cluster) is the expensive, network-heavy heart of MapReduce. Most optimisations exist to make it smaller.

## Fault tolerance by re-execution

- The master pings workers. If a worker dies:
  - its **in-progress** tasks are rescheduled;
  - its **completed map tasks are re-run too**, because map output lived on its local disk, now unreachable;
  - completed reduce tasks are safe (output already in GFS).
- This works because map and reduce are **deterministic**: re-running gives the same result. Output is committed with **atomic renames**, so a duplicate task can't produce duplicate output.
- Master failure was rare (one machine), so the paper simply aborts the job and lets the client retry.

## Stragglers and backup tasks

A job is as slow as its slowest task. A machine with a bad disk or noisy neighbours can make one task take 10× longer. Near the end of a job, MapReduce launches **backup copies** of the remaining in-progress tasks; whichever finishes first wins. The paper reports this significantly cut total job time (a sort job ran much slower with backup tasks disabled).

This is the same idea as **hedged requests** in "The Tail at Scale".

## Useful refinements

- **Combiner**: a mini-reduce on the map side. For word count, sum `(the, 1)` × 1000 into `(the, 1000)` before the shuffle, which cuts network traffic massively.
- **Custom partitioner**: e.g. `hash(hostname(url))` so all URLs from one host go to the same output file.
- **Ordering guarantee**: keys within a partition are processed in sorted order, which gives sorted output files.
- **Skipping bad records**: if a record deterministically crashes `map`, the master tells workers to skip it after repeated failures.
- **Counters** for monitoring (e.g. number of documents processed).

## Trade-offs and limits

- **Batch only.** Minutes-to-hours latency; no real-time processing.
- **Disk-heavy.** Every stage writes to disk; chaining jobs (common for multi-step pipelines) means writing and re-reading everything. Iterative algorithms (machine learning, graph processing) suffer badly.
- **Awkward model.** Joins, multi-stage pipelines and iterations must be expressed as chains of jobs. Higher-level tools (Pig, Hive, FlumeJava) appeared to hide this.

## Where you see it today

- **Hadoop MapReduce** was the open-source clone that started the big-data era.
- **Spark** keeps data in memory between stages and builds a DAG of operations, but it still has map-like and reduce-like stages and a shuffle, and still recovers by **recomputing** lost partitions.
- **Flink, Beam/Dataflow, Kafka Streams**: `groupByKey` and repartitioning are the shuffle; deterministic re-execution remains the recovery model.

## Applying it as a Java / Spring Boot engineer

1. **Make jobs deterministic and idempotent.** A Spring Batch step or Kafka consumer that can be safely re-run is easy to recover.
2. **Partition by key to parallelise** (Kafka partitions, sharded batch jobs) and keep related data together.
3. **Pre-aggregate before sending over the network** (the combiner idea): batch metrics, compress, aggregate counts locally.
4. **Hedge or speculate against stragglers** in fan-out work: timeouts with fallback or duplicate requests for idempotent reads.
5. **Move compute to data**: push filters and aggregations into the database query instead of loading rows into the JVM.

## Interview questions

**Q: How does MapReduce handle worker failure?**
The master re-runs that worker's in-progress tasks and its completed map tasks (their output was on its local disk); determinism plus atomic output commits make re-execution safe.

**Q: What is the shuffle and why is it expensive?**
Moving all intermediate data so that every value for a key reaches the same reducer. It's an all-to-all network transfer plus a sort. Combiners shrink it.

**Q: How did MapReduce deal with stragglers?**
Backup tasks: near the end of a job it runs duplicate copies of slow tasks and takes whichever finishes first.
