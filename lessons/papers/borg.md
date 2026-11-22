## In one minute

- **Borg** is Google's cluster manager. It runs **hundreds of thousands of jobs** from thousands of applications across **clusters of tens of thousands of machines**.
- It runs **long-running services** (Gmail, Search) and **batch jobs** on the **same machines**, using **priorities**, **quotas** and **preemption**.
- It achieves **high utilisation** by packing tasks tightly and **reclaiming** resources that services reserved but don't use.
- Its design lessons (both good and bad) directly shaped **Kubernetes**.

## Why this paper matters

If you deploy to Kubernetes, you use Borg's ideas daily: declarative job specs, resource requests and limits, priorities and preemption, health checks, rolling updates, and IP-per-pod (a Borg mistake fixed in Kubernetes). This paper explains *why* Kubernetes works the way it does.

## The user's view

- Users submit **jobs**; each job has one or more **tasks** (identical processes), described in a declarative config language (BCL).
- Each task specifies **resource requirements**: CPU, RAM, disk, ports.
- Workloads fall into two broad kinds:
  - **Production (prod)**: long-running, latency-sensitive services that should never go down.
  - **Non-production**: batch jobs that can tolerate delay and restarts.
- **Allocs** reserve resources on a machine for a set of tasks (like a Kubernetes pod).
- **Priority** decides who can preempt whom; **quota** decides who can be admitted at all (quota is effectively the capacity budget a team has bought).
- **BNS (Borg Name Service)** gives tasks stable names; Chubby stores endpoints for service discovery.
- Rich monitoring: every task exposes a health-check endpoint and metrics.

## Architecture

```
            Borgmaster (5 replicas, Paxos)
              │            │
         Scheduler     link shards
              │            │
   ┌──────────┴────────────┴──────────┐
 Borglet   Borglet   Borglet   ...   (one agent per machine)
```

- **Borgmaster**: a logically central controller, replicated **5 times** with Paxos. It holds the cell state and handles all API calls.
- **Scheduler**: a separate process that assigns pending tasks to machines.
- **Borglet**: the agent on each machine that starts and stops tasks, restarts failed ones, manages local resources and reports state.
- Machine state is polled by **link shards** so the master isn't overwhelmed by tens of thousands of reports.

## Scheduling

Two phases:

1. **Feasibility checking**: find machines that satisfy the task's constraints and have enough available resources (counting resources that could be freed by preempting lower-priority work).
2. **Scoring**: pick the best feasible machine, preferring ones that already have the task's packages, spreading tasks across failure domains, and packing to reduce fragmentation.

Optimisations kept scheduling fast at huge scale: **score caching**, treating identical tasks as an **equivalence class**, and **relaxed randomisation** (examine machines in random order until "enough" good candidates are found).

## High availability for applications

Borg reduces the impact of failures by:

- automatically **rescheduling** evicted or failed tasks;
- **spreading** a job's tasks across machines, racks and power domains;
- limiting how many tasks of a job can be down at once during maintenance or updates (the basis of Kubernetes **PodDisruptionBudgets**);
- keeping running tasks alive even if the Borgmaster or a Borglet goes down.

The paper reports Borgmaster availability around 99.99%.

## Utilisation: the money part

- **Mixing prod and batch on the same machines** avoids separate clusters, which the paper estimates would need **20 to 30% more machines**.
- **Resource reclamation**: services reserve resources for peaks but usually use less. Borg estimates actual usage (the **reservation**) and lets **batch** tasks use the gap. If a prod task needs the resources back, batch tasks are throttled or killed.
- Fine-grained resource requests (not fixed machine "slots") reduce waste.
- **Overcommit**: CPU is compressible (throttle), memory is not (kill), so they're treated differently.

> **Key idea:** Most reserved capacity is idle most of the time. Lending it to work that can be preempted is how Google gets high utilisation safely.

## Isolation

Tasks run in Linux **containers (cgroups)** for resource isolation; security isolation used chroot and later VMs for external workloads. Latency-sensitive tasks get priority access to CPU; batch tasks are throttled first.

## Lessons learned (the part Kubernetes took)

**The bad:**

1. **Jobs as the only grouping mechanism is restrictive** → Kubernetes uses **labels** and selectors.
2. **One IP address per machine** forced port management for every task → Kubernetes gives **an IP per pod**.
3. **Optimising for power users** created a complex API with many knobs → Kubernetes tries for simpler defaults.

**The good:**

1. **Allocs are useful** (helper processes alongside the main task) → Kubernetes **pods** (sidecars).
2. **Cluster management is more than task management**: naming, load balancing and service discovery matter → Kubernetes **Services**.
3. **Introspection is vital**: users need to debug their own jobs (logs, events, why something is pending).
4. **The master is the kernel of a distributed system**: a central store plus independent cooperating components → Kubernetes' API server plus controllers.

## Trade-offs and limits

- Mixing workloads increases the risk of interference (noisy neighbours); isolation and priorities must be good.
- Reclamation relies on accurate usage estimates; aggressive estimates cause more batch preemption.

## Applying it as a Java / Spring Boot engineer

1. **Set realistic requests and limits.** Requests drive scheduling and bin-packing; memory limits kill containers (OOMKilled), and CPU limits throttle them. For JVMs, set heap (`-XX:MaxRAMPercentage`) to leave room for metaspace, threads and direct buffers.
2. **Expose health checks properly.** Spring Boot Actuator liveness and readiness probes map directly to Borg-style health monitoring. Don't make liveness depend on downstream services.
3. **Use PodDisruptionBudgets and anti-affinity** to spread replicas across nodes and zones.
4. **Use PriorityClasses**: critical APIs above batch jobs, so batch gets preempted first.
5. **Make services restart-friendly**: fast startup, graceful shutdown (`server.shutdown=graceful`), no local state.

## Interview questions

**Q: How does Borg achieve high utilisation?**
By running prod and batch workloads on shared machines, packing tasks by fine-grained resource requests, and reclaiming reserved-but-unused resources for preemptible batch work.

**Q: What Kubernetes features come from Borg's lessons?**
Pods (from allocs), labels and selectors (instead of rigid jobs), IP-per-pod (instead of shared machine IPs with port allocation), Services for discovery, and an API server plus controllers architecture.

**Q: Why are CPU and memory treated differently when overcommitting?**
CPU is compressible (a task can be throttled), while memory is not (the task must be killed if the machine runs out), so memory overcommit is much riskier.
