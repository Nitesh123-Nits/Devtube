## In one minute

- On **4 January 2021**, the first working day of the year for many, Slack had a major global outage.
- Traffic surged as people returned from holidays (with cold client caches pulling more data). Part of Slack's AWS networking, **AWS Transit Gateways (TGWs)**, became **saturated** and dropped packets, though TGWs are supposed to scale transparently.
- Packet loss made Slack's web tier **look idle** (threads were stuck waiting on the network, so CPU was low), so **autoscaling removed servers**. Then, as things got worse, it tried to add **1,200 servers** at once, which overwhelmed Slack's provisioning systems.
- AWS later confirmed the TGW scaling issue and said it was reviewing its TGW scaling algorithms.

## Slack's network setup

- Slack runs on AWS with many **VPCs** across many AWS accounts.
- VPCs are connected through **AWS Transit Gateways**, managed hubs that route traffic between them. TGWs are designed to **scale automatically** with traffic.

## What happened

1. **The traffic pattern**: after the holidays, millions of clients reconnected around the same time. Clients had **stale caches**, so they loaded more data than usual on startup, creating a **bigger surge** than a normal Monday.
2. **TGW saturation**: one of the Transit Gateways didn't scale fast enough and became **overloaded**, dropping packets between Slack's VPCs (web tier to backends).
3. **Symptoms**: errors and latency grew. Around 7:00 AM PST, Slack became unusable for many users.
4. **Monitoring trouble**: some of Slack's own dashboards and tooling were affected by the same network problems, slowing diagnosis.

## The autoscaling feedback loop

This is the most instructive part:

1. With packets dropping, web servers spent their time **waiting on network calls** to backends.
2. Waiting threads use **little CPU**, so the web tier's **CPU utilisation dropped**.
3. Slack's autoscaling used CPU utilisation, so it decided the tier was **over-provisioned** and **scaled it down**, removing capacity during an incident.
4. Then, as the number of open connections and threads hit limits, other signals triggered a **huge scale-up**: Slack attempted to add **about 1,200 servers**.
5. Provisioning that many instances at once hit limits in Slack's own **provisioning service** (for example, open file limits and quotas), so many new instances weren't usable quickly. Recovery slowed further.

> **Key idea:** Autoscaling signals can lie during incidents. Low CPU can mean "idle", or it can mean "stuck waiting". Scale on signals that reflect real demand, and bound how fast you scale in either direction.

## Recovery

- Slack engineers stabilised the web tier by manually managing capacity and fixing provisioning issues.
- AWS engineers found and mitigated the TGW saturation, increasing capacity.
- Slack was mostly usable again by mid-morning PST, with full recovery later in the day.

## What changed

- **AWS**: reviewed TGW scaling algorithms for sudden traffic spikes, and Slack worked with AWS on pre-scaling TGWs ahead of expected peaks.
- **Slack**: improved autoscaling rules, made the provisioning service robust to large scale-ups, and continued redesigning its network to reduce reliance on shared chokepoints (Slack's later posts describe its cloud network evolution).
- **Observability**: ensure monitoring doesn't share failure domains with what it monitors.

## Lessons

1. **Managed services have hidden limits**: "auto-scales" doesn't mean "instantly, for any spike". Know quotas and pre-warm for known peaks (Monday after holidays, product launches, sales).
2. **Autoscaling on CPU alone is risky.** During network or dependency problems, CPU drops while demand rises.
3. **Limit scale-in during incidents**, and cap scale-out step sizes so provisioning systems can keep up.
4. **Test large scale-ups**: can your provisioning, configuration management and service discovery handle hundreds of new instances at once?
5. **Cold caches amplify traffic**; plan for "everyone comes back at once" days.

## Use it in your Spring Boot services

1. **Kubernetes HPA**: scale on **request rate, in-flight requests or queue depth** (custom metrics via Prometheus Adapter or KEDA), not only CPU. Set `minReplicas` high enough for peak days.
2. **Scale-down protection**: HPA `behavior.scaleDown.stabilizationWindowSeconds` and policies limiting how fast pods are removed.
3. **Scale-up policies**: cap the percentage or number of pods added per period, so image pulls, database connections and config servers aren't overwhelmed.
4. **Connection limits**: many new pods each opening a full Hikari pool can exhaust the database; size pools with total replica count in mind.
5. **Pre-scale for known events** with scheduled scaling (KEDA cron scaler or scheduled jobs).
6. **Client caching and jittered reconnects**: spread the post-outage or Monday-morning surge.

## Interview angle

**Q: Why did Slack's autoscaler remove servers during an outage?**
Network packet loss left web servers waiting idle on I/O, so CPU utilisation fell; the CPU-based autoscaler interpreted that as low demand and scaled down.

**Q: How would you design safer autoscaling?**
Scale on demand-related metrics (request rate, latency, queue depth), add scale-down stabilisation and limits, cap scale-up steps, pre-scale for known peaks, and test large scale-ups end to end.
