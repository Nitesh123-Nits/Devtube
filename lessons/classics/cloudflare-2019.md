## In one minute

- On **2 July 2019**, Cloudflare deployed a single new **WAF (Web Application Firewall) rule**. It contained a **regular expression that backtracked catastrophically**, pinning **every CPU core** that handles HTTP/HTTPS traffic across Cloudflare's entire global network at 100%. Traffic dropped by about 82% for **27 minutes**.
- The regex was only the trigger. The deeper causes: WAF rules were deployed **globally in seconds** (skipping staged rollout), a CPU safeguard had been **removed by mistake** in a refactor, and the regex engine had **no runtime guarantees**.
- It's widely considered the **gold standard** of public postmortems for its honesty and depth.

## What happened (timeline in short)

1. An engineer deployed a new WAF managed rule meant to improve blocking of inline JavaScript attacks (XSS).
2. WAF rules were pushed through Cloudflare's **global configuration system (Quicksilver)** to all machines within seconds. WAF rules deliberately skip the slow, staged rollout used for software, so customers can be protected against new threats fast.
3. Within moments, CPUs serving HTTP/HTTPS worldwide hit 100%. Users saw **502 errors**.
4. Engineers first suspected an attack. They then identified the WAF and used a **global kill switch** to disable WAF managed rules. Traffic recovered.
5. The rule was reverted, verified, and the WAF was re-enabled.

## The regex

The problematic part was `.*(?:.*=.*)`. With an engine that uses **backtracking** (PCRE), patterns with nested or adjacent `.*` can take **exponential or polynomial time** on inputs that almost match. The engine keeps trying every way to split the input between the `.*` groups before giving up. On real traffic, the matching cost exploded and consumed all CPU.

> **Key idea:** Backtracking regex engines can take wildly more time on certain inputs. Regexes on hot paths need engines with **linear-time guarantees** or strict limits.

## Why it took down everything: contributing factors

The postmortem lists many factors that combined:

1. **The regex** with pathological backtracking.
2. **No CPU protection**: a protection that would have limited excessive CPU use by a regex had been **removed by mistake** during a refactoring of the WAF weeks earlier.
3. **The regex engine** (PCRE) had no complexity guarantees.
4. **The test suite** didn't measure CPU consumption of rules.
5. **Global, instant deployment** for WAF rules: no gradual rollout to catch it on a few machines first.
6. **The rollback plan** required running the full WAF build twice, which took longer.
7. **Operational friction**: the outage affected Cloudflare's own internal tools and access paths, slowing the response (engineers had trouble reaching some internal systems because those also ran through Cloudflare).

## What Cloudflare changed

- **Re-introduced CPU limits** for regex execution.
- **Switch regex engines** to ones with **runtime guarantees** (RE2 or Rust's regex crate), which avoid catastrophic backtracking by design.
- **Staged rollout for WAF rules**, like software: gradual deployment with automatic checks, while keeping an emergency fast path for true threats.
- **CPU profiling of rules** in the test suite.
- **Improve emergency access** to internal tools during a global outage, and practise the kill switch.
- **Update status pages and communication** processes.

## Why the postmortem itself is a model

- Published in detail **within days**, written by the CTO.
- Clear **timeline**, **impact**, **root cause**, **contributing factors** and **action items**.
- **Blameless**: it focuses on systems and processes, not the engineer who wrote the rule.
- Includes **technical depth** (how regex backtracking works, with diagrams) so readers learn.

## Lessons

1. **Configuration and rules are code.** They need tests, staged rollouts and fast rollback.
2. **Fast global deployment is a loaded gun.** Keep it for real emergencies and protect it with automated checks.
3. **Guard against resource exhaustion** at the platform level (CPU and time limits).
4. **Refactors can silently remove safety nets**; test for protections, not just features.
5. **Your incident tooling must not depend on the system that's down.**
6. **Write blameless, detailed postmortems**; they build trust and learning.

## Use it in your Spring Boot services

1. **Beware regex on user input**: avoid nested quantifiers (`(a+)+`, `.*.*=.*`); for untrusted patterns use **RE2/J** (Google's linear-time regex for Java), or bound execution with a timeout (e.g. evaluate with a `CharSequence` wrapper that checks a deadline in `charAt`).
2. **Treat feature flags and config like deploys**: progressive rollout (percentage-based flags), monitoring and instant rollback.
3. **Load-test rule and config changes** for CPU impact, especially validation and parsing logic on hot paths.
4. **Keep a kill switch** for expensive optional features (filters, enrichment) that can be flipped without a deploy.
5. **Write postmortems** with timeline, impact, contributing factors and owned action items.

## Interview angle

**Q: What caused the Cloudflare 2019 outage?**
A WAF rule with a regex that backtracked catastrophically, deployed globally at once, on an engine without runtime guarantees, after a CPU safeguard had been accidentally removed. Every HTTP-serving CPU hit 100% for 27 minutes.

**Q: How do you prevent configuration changes from causing global outages?**
Validate and test configs (including performance), roll them out gradually with automated health checks, keep instant rollback or kill switches, and enforce resource limits at runtime.
