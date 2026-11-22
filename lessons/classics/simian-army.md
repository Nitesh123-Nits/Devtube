## In one minute

- In 2011 Netflix had moved to AWS and accepted that **cloud instances fail without warning**. Their answer: **cause failures on purpose**, all the time, so systems are forced to survive them.
- **Chaos Monkey** randomly kills production instances during business hours. A whole "Simian Army" followed, each monkey injecting a different kind of failure or finding a different kind of problem.
- The real product was **culture**: every engineer builds services assuming any server, dependency or even data centre can disappear.
- This post is the origin of **chaos engineering**.

## The context

Netflix's 2008 database corruption (a three-day outage of DVD shipping) pushed them to the cloud and to a design rule: **no single point of failure**. On AWS, instances can be terminated or degraded at any time. Netflix reasoned that if failures are rare, teams never practise handling them, so when one happens it's a surprise at 3 am. If failures are **constant and expected**, resilience becomes routine.

> **Key idea:** "The best way to avoid failure is to fail constantly."

## The Simian Army

| Monkey | What it does | Problem it exposes |
|---|---|---|
| **Chaos Monkey** | Randomly terminates instances in production | Services that can't survive losing a node |
| **Latency Monkey** | Adds artificial delays to REST calls between services | Missing timeouts and fallbacks; it can simulate a service being down by delaying it hugely |
| **Conformity Monkey** | Finds instances that don't follow best practices (e.g. not in an auto-scaling group) and shuts them down | Configuration drift |
| **Doctor Monkey** | Uses health checks (e.g. CPU load) to find unhealthy instances and removes them | Sick-but-alive nodes |
| **Janitor Monkey** | Finds unused resources and cleans them up | Waste and clutter |
| **Security Monkey** | Finds security violations (bad security groups, expiring certificates) | Security drift |
| **10-18 Monkey** | Detects localisation and internationalisation problems across regions and languages | Region-specific bugs |
| **Chaos Gorilla** | Simulates the outage of an **entire AWS Availability Zone** | Services that only survive single-node loss |

Later Netflix added **Chaos Kong**, which evacuates an entire AWS **region**, and replaced the army with newer tools like ChAP (the Chaos Automation Platform) and Failure Injection Testing.

## How they ran it safely

- **Business hours only.** Failures happen when engineers are at their desks, watching, and can fix problems immediately.
- **Opt-out, not opt-in** (for Chaos Monkey). Being in the blast radius is the default.
- **Start small** (single instances) and grow the scope (zones, regions) only as confidence grows.
- **Learn, fix, repeat.** Every failure revealed by a monkey becomes a fix (redundancy, a timeout, a fallback).

## Why it worked

1. **Engineers design differently when failure is guaranteed.** Stateless services, auto-scaling groups, retries and fallbacks become non-negotiable.
2. **Production is the only realistic test environment.** Traffic mix, data, configuration and dependencies are impossible to fully replicate in staging.
3. **Small, frequent failures prevent big, rare ones.** When AWS had major outages (like the 2011 EBS event in US-East), Netflix rode through much better than many other companies.

## The principles that came out of it

The later "Principles of Chaos Engineering" formalised Netflix's approach:

1. Define **steady state** (e.g. stream starts per second): a business metric, not CPU.
2. Hypothesise that steady state continues during the experiment.
3. Introduce real-world events: kill instances, add latency, fail a dependency.
4. Try to **disprove** the hypothesis by comparing with a control group.
5. Minimise the **blast radius** and automate experiments to run continuously.

## Lessons

1. **Assume every component will fail**, and test that assumption continuously, not once.
2. **Latency is a failure too.** Latency Monkey showed that slow dependencies are often worse than dead ones.
3. **Measure business impact**, not machine metrics, to judge whether you survived.
4. **Control the blast radius**: start tiny, during working hours, with a kill switch.
5. **Culture beats tools.** The monkeys mattered because they changed how engineers thought.

## Use it in your Spring Boot services

1. **Start with a game day**: in staging, kill one pod of a service (`kubectl delete pod`) during a load test. Do retries, readiness probes and connection pools recover?
2. **Inject latency**: tools like Toxiproxy, or **Chaos Monkey for Spring Boot** (codecentric), can add latency or exceptions to `@Service` / `@Repository` beans by configuration.
3. **Verify fallbacks**: every Resilience4j circuit breaker should have a tested fallback path.
4. **Define steady state** with Micrometer metrics (orders placed per minute, successful payments) and watch it during experiments.
5. **Graduate to production** carefully: a small percentage of traffic, business hours, automatic abort if the steady-state metric drops.

## Interview angle

**Q: What is chaos engineering?**
Deliberately injecting failures (instance loss, latency, dependency outages) in a controlled way, ideally in production, to verify a system keeps its steady state and to find weaknesses before real incidents do.

**Q: How would you introduce it safely?**
Define a steady-state business metric, start in staging or with a tiny blast radius in production during working hours, have an abort switch, fix what you learn, then automate.
