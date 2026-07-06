import type { Module } from '../types'

export const m9: Module = {
  id: 'cloud',
  num: 9,
  title: 'Cloud & Infrastructure',
  icon: '☁️',
  color: '#22d3ee',
  tagline: 'Regions, autoscaling, serverless, and observability — running systems for real.',
  lessons: [
    {
      id: 'cloud-primitives',
      title: 'Cloud Primitives & Regions',
      minutes: 14,
      summary: 'The building blocks — compute, storage classes, and the region/AZ mental model.',
      sections: [
        {
          kind: 'theory',
          body: `
## The mental model: regions and AZs

A **region** is a geographic cluster of datacenters; an **availability zone (AZ)** is an isolated datacenter (power, network, cooling) within it, microseconds-to-milliseconds from its siblings. The design rules fall straight out:

- **Spread every tier across ≥2 AZs.** AZ failures are routine enough that single-AZ = planned downtime. Cross-AZ latency is low enough (~1–2ms) that this is nearly free architecturally (watch the data-transfer bill though).
- **Multi-region is a different sport.** Cross-region = tens-to-hundreds of ms — replication becomes async (hello, Module 4 lag), data residency laws appear, and failover becomes a *practiced procedure*, not a checkbox. Do multi-AZ always; do multi-region when the business case (latency to global users, DR requirements, compliance) actually demands it.

## Compute: a spectrum of abstraction

VMs (EC2) → containers on managed orchestrators (EKS/Cloud Run) → serverless functions (Lambda). Each step up trades control for less undifferentiated ops. The honest default for most teams: managed containers — enough control, little patching.

## Storage: match the class to the job

- **Object storage (S3)** — the cloud's superpower. Infinite, 11-nines durable, cheap, HTTP-addressed. All blobs (images, video, backups, data lakes) go here. It is *not* a filesystem — no partial updates, latency in tens of ms.
- **Block storage (EBS)** — network-attached virtual disks for databases and anything needing a filesystem.
- **Managed databases (RDS, DynamoDB, etc.)** — the replication/failover/backup lessons from Module 4, operated for you. Almost always worth it; DIY database ops is rarely your comparative advantage.

## The two clouds-bite-you facts

1. **Egress pricing:** data *into* the cloud is free; data *out* (and often cross-AZ/region) costs real money. Chatty cross-AZ microservices and "let's serve video from S3 directly" produce legendary bills. CDNs partly exist to absorb egress.
2. **Managed ≠ infallible:** managed services fail too (whole-AZ and even regional incidents happen) — you still own the architecture that tolerates it.

### Interview insight

Sprinkling "each tier spans multiple AZs; static/media assets in object storage behind a CDN; the database is managed with a cross-AZ standby" into any design is cheap, correct, and expected at mid-level+. Knowing egress costs exist separates people who've seen a cloud bill.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why is multi-AZ nearly mandatory while multi-region is a case-by-case decision?',
              options: [
                'Regions are less reliable than AZs',
                'Multi-AZ adds fault tolerance at ~1–2ms latency cost (sync replication still works); multi-region forces async replication, consistency compromises, and real operational complexity',
                'Multi-region is impossible on major clouds',
                'Compliance forbids multi-region',
              ],
              answer: 1,
              explain: 'The latency gap is the architectural cliff: within a region you keep strong consistency cheaply; across regions, physics forces the hard trade-offs of Modules 4 and 8.',
            },
            {
              q: 'Where should user-uploaded videos live?',
              options: [
                'The database as BLOBs',
                'Block storage attached to app servers',
                'Object storage (S3), served via CDN — durable, cheap, infinitely scalable, and egress is absorbed at the edge',
                'Instance local disks',
              ],
              answer: 2,
              explain: 'Blobs in databases bloat and slow them; instance disks die with instances. Object storage + CDN is THE pattern for media, full stop.',
            },
            {
              q: 'A team moves chatty microservices to separate AZs "for resilience" and the cloud bill jumps 40%. What did they miss?',
              options: [
                'AZs charge rent per service',
                'Cross-AZ data transfer is billed per GB — high-volume east-west traffic between AZs costs real money; resilience placement must weigh traffic patterns',
                'They needed bigger instances',
                'Nothing — bills vary randomly',
              ],
              answer: 1,
              explain: 'Data transfer pricing is the classic cloud surprise: free in, paid out and often paid across zones. Architecture reviews at scale include a traffic-flow cost pass.',
            },
          ],
        },
      ],
    },
    {
      id: 'autoscaling-serverless',
      title: 'Autoscaling & Serverless',
      minutes: 14,
      summary: 'Elastic capacity — how scaling policies actually behave, and when functions beat servers.',
      sections: [
        {
          kind: 'theory',
          body: `
## Autoscaling honestly

The pitch: capacity follows demand. The realities that separate working autoscaling from decorative autoscaling:

- **Scaling lags demand.** Detect (a minute of metrics) + provision (instance boot, image pull, warmup) = minutes. A traffic spike steeper than your scale-out speed WILL cause errors before help arrives. Mitigations: headroom (target 60% CPU, not 90%), predictive/scheduled scaling for known patterns (9am, Black Friday), and load shedding to survive the gap.
- **Pick the right metric.** CPU is a poor proxy for I/O-bound services (they saturate on connections/queues while CPU idles). Better: requests-per-instance, p95 latency, or queue depth for workers (the Module 7 pattern).
- **Scale down is the dangerous direction.** Aggressive scale-in kills warm instances, then the next wave hits cold ones — oscillation ("flapping"). Asymmetric policies (fast out, slow in) plus cooldowns are standard.
- **Statelessness is the precondition** (Module 5): instances must be safely disposable, with graceful shutdown (finish in-flight work, then exit).

## Serverless: the next abstraction

**Functions (Lambda):** upload code; the platform runs an instance per concurrent request, scales to zero, bills per invocation. Genuinely transformative for: spiky/unpredictable load, glue code, event handlers (S3 upload → thumbnail), and low-traffic services where idle servers waste money.

The costs, named precisely:

- **Cold starts:** a new instance pays init latency (~100ms–seconds; worse for heavy runtimes/VPC). Fine for async work; painful on latency-sensitive request paths (mitigations: provisioned concurrency, lighter runtimes).
- **Connection mismatch:** thousands of short-lived function instances × database connections = pool exhaustion. RDS Proxy / HTTP-based data APIs exist precisely for this.
- **Cost crossover:** per-invocation pricing is brilliant at low/spiky volume and *more expensive* than reserved servers at high steady volume. Run the numbers at scale.
- Execution limits (15 min), and local state that vanishes between invocations (statelessness enforced by platform).

The sane architecture mix: steady high-volume core on containers; spiky/event-driven edges on functions. Zealotry in either direction costs money.

### Interview insight

"How does your design handle a 10× traffic spike?" wants layers: autoscaling with headroom (and its lag acknowledged) + queue buffering for async paths + load shedding as the honest last line. Mentioning scale-in flapping or cold starts signals you've operated these, not just read about them.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A flash sale triples traffic in 30 seconds. Autoscaling is configured correctly. Why do users still see errors for a few minutes?',
              options: [
                'Autoscaling only works for gradual growth',
                'Scale-out takes minutes (metric detection + boot + warmup); traffic steeper than provisioning speed outruns capacity — headroom, pre-scaling, and load shedding cover the gap',
                'The load balancer needs restarting',
                'DNS caching',
              ],
              answer: 1,
              explain: 'Autoscaling is a follower, not a predictor. For known events you pre-scale; for unknown spikes you keep headroom and shed load gracefully while capacity catches up.',
            },
            {
              q: 'An I/O-bound API autoscales on CPU (target 70%). Under heavy load, latency explodes but no scaling happens. Why?',
              options: [
                'The CPU metric is broken',
                'I/O-bound services saturate connections/queues while CPU stays low — the scaling metric never triggers. Scale on requests-per-instance or latency instead',
                'Autoscaling doesn’t work for APIs',
                'The instances are too small',
              ],
              answer: 1,
              explain: 'A service can be drowning at 20% CPU. The scaling signal must reflect the actual bottleneck resource — for I/O-bound work, that is concurrency or queue time, not CPU.',
            },
            {
              q: 'Which workload is the WORST fit for serverless functions?',
              options: [
                'Thumbnail generation on image upload',
                'A steady 5,000 req/s latency-sensitive API core',
                'A nightly report job',
                'Webhook handlers with spiky traffic',
              ],
              answer: 1,
              explain: 'High steady volume erases the pay-per-use advantage (reserved containers are cheaper), and cold starts + connection limits hurt exactly this profile. Serverless shines at the spiky, event-driven edges.',
            },
          ],
        },
      ],
    },
    {
      id: 'observability',
      title: 'Observability: Logs, Metrics, Traces',
      minutes: 15,
      summary: 'You can’t fix what you can’t see — the three pillars and the alerts that matter.',
      sections: [
        {
          kind: 'theory',
          body: `
## Why this is a design topic

In a distributed system, "what is happening right now?" is a genuinely hard question — a single user request may cross 15 services. Observability isn't ops garnish; it's a **designed property**, and interviewers increasingly probe it ("how would you debug slow checkouts?").

## The three pillars

**Logs** — discrete events with context. The modern bar: **structured** (JSON, not prose), centralized, and carrying a **correlation/request ID** propagated through every hop — without which multi-service debugging is archaeology. Cost control matters (log levels, sampling); logging every request body at scale is a money fire.

**Metrics** — cheap numeric time series (request rate, error rate, latency histograms). Aggregable, alertable, dashboardable. The golden four for any service: **traffic, errors, latency, saturation**. One discipline above all: **percentiles, not averages.** An average of 50ms hides a p99 of 4 seconds — and your heaviest users (most requests) hit the p99 *constantly*. Tail latency is user experience.

**Traces** — the request's journey across services, as timed spans. The only tool that answers "*where* did this 3-second request spend its time?" — instantly exposing the sequential-calls-that-should-be-parallel, the N+1 query, the retry storm. Propagation headers (OpenTelemetry) must be wired through every service, which is why tracing is adopted "later" and regretted "earlier".

## Alerting that doesn't ruin lives

- **Alert on symptoms, not causes:** page on "checkout error rate 5%" (user pain), not "CPU 80%" (maybe fine). Cause-based alerts belong on dashboards, not pagers.
- **SLOs and error budgets** formalize it: define the target (99.9% of checkouts succeed), alert on *budget burn rate*. This converts vibes into arithmetic — and gives teams a principled answer to "can we ship this risky change?" (is there budget left?).
- Every page must be **actionable**. Non-actionable pages train responders to ignore pages — alert fatigue is how real outages get missed at 3am.

### Interview insight

When asked "how do you know your system is healthy?", the structured answer: golden-signal metrics with p95/p99 (not averages), SLO-based symptom alerts, structured logs with correlation IDs, distributed traces for the "where is it slow" question. Saying "percentiles, because averages hide tail pain" is a reliable senior marker.
`,
        },
        {
          kind: 'takeaway',
          points: [
            'Logs tell you what happened; metrics tell you how much/how fast; traces tell you WHERE across services. You need all three at scale.',
            'Always percentiles: p99 is what your busiest users experience; averages are marketing.',
            'Page on user-visible symptoms against SLOs; everything else goes to dashboards. Non-actionable pages destroy on-call.',
          ],
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Average latency is a healthy 60ms but users complain constantly. What number do you look at, and why does average lie?',
              options: [
                'Max latency — the worst request ever',
                'p95/p99 — a small fraction of very slow requests barely moves the mean, but heavy users hit the tail on nearly every session',
                'Median — it is more stable',
                'CPU utilization',
              ],
              answer: 1,
              explain: 'A 1% tail at 5s inside 99% at 50ms averages to ~100ms — looks fine, feels awful. Latency is a distribution; the tail is where user pain lives.',
            },
            {
              q: 'A request crosses 12 services and takes 4 seconds. Which pillar tells you WHERE the time went, and what must have been wired in advance?',
              options: [
                'Metrics — check every dashboard',
                'Distributed tracing — the span waterfall shows each hop’s timing; it requires trace-context headers propagated through every service beforehand',
                'Logs — grep all 12 services',
                'Health checks',
              ],
              answer: 1,
              explain: 'Only a trace reconstructs the cross-service timeline. And it only exists if propagation was instrumented before you needed it — observability is designed, not bolted on.',
            },
            {
              q: 'Which is the better page-worthy alert, and why?',
              options: [
                '"Node CPU > 85% for 5 minutes"',
                '"Checkout success rate below SLO, burning 5% of monthly error budget per hour" — it measures user pain and demands action; high CPU alone might be a perfectly healthy busy system',
                '"Disk 70% full"',
                '"Deployment completed"',
              ],
              answer: 1,
              explain: 'Symptom-based, SLO-anchored alerts page exactly when users hurt. Cause-based signals (CPU, disk) are dashboard/ticket material until they produce symptoms.',
            },
          ],
        },
      ],
    },
  ],
}
