import type { Module } from '../types'

export const m11: Module = {
  id: 'patterns',
  num: 11,
  title: 'Design Patterns & Interview Toolkit',
  icon: '🧩',
  color: '#4ade80',
  tagline: 'The interview framework, napkin math, and the advanced patterns that tie it all together.',
  lessons: [
    {
      id: 'interview-framework',
      title: 'The System Design Interview Framework',
      minutes: 15,
      summary: 'A repeatable 45-minute structure — what interviewers actually evaluate.',
      sections: [
        {
          kind: 'theory',
          body: `
## What's actually being tested

Not whether you can recite Kafka configs. Interviewers evaluate: can you **turn vague requirements into a concrete design**, **reason in trade-offs**, **do arithmetic that shapes decisions**, and **communicate like a colleague**? The same design earns opposite scores depending on whether you *justified* it. Silence while drawing is the most common self-sabotage.

## The framework (45 minutes)

**1. Requirements (5–8 min) — do not skip.** Jumping straight to boxes is the #1 failure mode. Nail down: core features (pick 2–3 with the interviewer; explicitly defer the rest), scale (DAU, QPS, data size — ask or propose), and non-functional needs (latency targets, consistency needs, availability). The questions you ask ARE part of the evaluation.

**2. Estimation (5 min).** Napkin math (next lesson) for QPS, storage, bandwidth. Purpose: decide whether this is a one-database problem or a sharded-fleet problem — the design follows the numbers.

**3. High-level design (10–15 min).** Draw the request path: client → LB → services → data stores. Define core APIs and the data model early — vagueness here poisons everything after. Say the *why* out loud as you draw ("write volume says queue-then-process here").

**4. Deep dives (10–15 min).** The interviewer steers ("how does the feed stay fresh?", "what if this dies?"). This is where levels separate — via consistency choices, hot keys, failure modes, idempotency: the contents of Modules 4–8. Let them steer; depth-on-demand beats a rehearsed monologue.

**5. Wrap (5 min).** Bottlenecks you'd attack next, what you'd monitor, what you deliberately simplified. Ending with known-limitations is a strength signal, not a weakness.

## The moves that score

- **Trade-offs, always spoken:** "I'll take eventual consistency on the feed for latency; the payment path stays strongly consistent" beats a "correct" silent choice.
- **Numbers driving structure:** "500 writes/sec — one Postgres handles this; no sharding yet" is more impressive than gratuitous distributed machinery. **Overengineering is a negative signal**, not a flex.
- **Failure-mode fluency:** for each box you draw, know what happens when it dies. Interviewers click on boxes like the sims in this course do.
- **Explicit deferrals:** "Auth exists; I'll treat it as a solved box today" keeps scope sane and shows judgment.

### The anti-patterns

Buzzword archaeology ("we'll use Kafka" — for what, exactly?); designing for Google scale when the prompt says 50K users; ignoring interviewer hints (they're steering you toward the interesting part — follow); never committing to anything ("it depends" forever is as bad as never saying it).
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'The interviewer says "design Instagram". What is the strongest first move?',
              options: [
                'Draw client → LB → services immediately',
                'Scope it: "Photos feed + follow, defer stories/DMs? What scale — 10M or 500M users? Feed freshness in seconds okay?" — requirements and numbers first',
                'Choose the database stack',
                'Ask which company they’re from',
              ],
              answer: 1,
              explain: 'Scoping questions are evaluated as heavily as the design. They also make the design defensible: every later choice can point back to an agreed requirement or number.',
            },
            {
              q: 'Mid-interview, the interviewer asks "what happens if your cache cluster dies?" What are they doing?',
              options: [
                'Testing Redis trivia',
                'Steering you into failure-mode territory — they want the stampede/cold-cache analysis and your mitigation, which is exactly where senior signal lives',
                'Trying to run out the clock',
                'Indicating caches are the wrong choice',
              ],
              answer: 1,
              explain: 'Interviewer questions are gifts marking "the interesting part is here". Following them into depth (DB overload, warming, request coalescing) is the path to a strong score.',
            },
            {
              q: 'For a startup-scale prompt (50K DAU), a candidate designs multi-region active-active with Kafka, Cassandra, and a service mesh. How does this typically score?',
              options: [
                'Highly — it shows maximum knowledge',
                'Poorly — the numbers justify one database and a couple of services; unjustified complexity signals bad judgment, the exact thing being tested',
                'Neutral — complexity is free on whiteboards',
                'Highly, if drawn quickly',
              ],
              answer: 1,
              explain: 'Estimation exists to right-size the design. "A single Postgres handles this; here’s the sharding path when we 100×" demonstrates both knowledge AND judgment.',
            },
          ],
        },
      ],
    },
    {
      id: 'back-of-envelope',
      title: 'Back-of-Envelope Estimation',
      minutes: 13,
      summary: 'The napkin math that decides architectures — QPS, storage, bandwidth, servers.',
      sections: [
        {
          kind: 'theory',
          body: `
## Why estimate at all

Because architecture follows magnitude. 100 QPS and 100,000 QPS are different *shapes* of system, not different sizes of the same one. Estimation is a 3-minute investment that prevents both under-building and (more commonly in interviews) absurd over-building. Precision is irrelevant — **order of magnitude is everything**.

## The numbers to memorize

- **1 day ≈ 86,400s ≈ 10⁵ s.** The golden shortcut: "X million per day" ≈ "X × 10 per second". 100M requests/day ≈ 1,000 QPS average.
- **Peak ≈ 2–5× average** (know your domain: food delivery peaks harder).
- Powers of two: KB 10³, MB 10⁶, GB 10⁹, TB 10¹², PB 10¹⁵ (decimal is fine for napkins).
- Rough capacity anchors: an app server handles ~1K QPS of light requests; a tuned Postgres ~5–50K simple QPS on good hardware; Redis ~100K+ ops/s per node. Anchors, not gospel — say they're anchors.

## The worked pattern (learn the *shape*)

"Design a photo app: 50M DAU, each views 20 photos and uploads 0.5/day, photos ~500KB."

- **Read QPS:** 50M × 20 / 10⁵ = 10,000 avg → ~30K peak. CDN-dominated read path, cache hard.
- **Write QPS:** 50M × 0.5 / 10⁵ = 250 avg → ~750 peak. One good database handles the *metadata* writes fine — no exotic write path needed.
- **Storage:** 25M uploads/day × 500KB = 12.5TB/day ≈ 4.5PB/year → object storage, tiering, maybe compression; *this*, not QPS, is the hard axis.
- **Bandwidth:** 30K peak reads × 500KB = 15GB/s — confirms: CDN or death.

Notice what happened: four multiplications *chose the architecture* (CDN-centric reads, boring writes, object-storage-centric costs). That's the entire point of the exercise.
`,
        },
        {
          kind: 'interactive',
          component: 'capacity-calculator',
          title: 'Interactive Napkin',
          caption: 'Drag the sliders and watch conclusions flip: single DB vs sharded, Mbps vs Gbps. Magnitude changes architecture; precision doesn’t.',
        },
        {
          kind: 'theory',
          body: `
### Common mistakes

- Forgetting peak factor (designing for average = falling over daily at 8pm).
- Estimating requests but not **storage growth** (the photo example's real constraint).
- Chasing precision ("86,400 seconds so 1,157.4 QPS…") — say ~1K and keep moving; the interviewer hears confidence, not sloppiness.
- Not sanity-checking against anchors ("40K writes/sec into one Postgres" should trip an alarm).

### Interview insight

Narrate units and round aggressively: "100M/day over ~10⁵ seconds is ~1K QPS, call it 3K peak — comfortably one database". If the interviewer gives numbers, USE them; they were chosen to imply a specific design pressure. When they don't, propose numbers and ask — choosing sensible numbers is itself assessed.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: '200M requests/day. Roughly what average QPS, using the golden shortcut?',
              options: ['~200', '~2,000', '~20,000', '~2,300 exactly'],
              answer: 1,
              explain: '200M / 10⁵s ≈ 2,000 QPS. (The "exact" 2,314 earns nothing — the design decision is identical, and the shortcut keeps you moving.)',
            },
            {
              q: 'A chat app: 10M DAU × 40 messages/day × 100 bytes. Which axis is the design pressure?',
              options: [
                'Storage — 40GB/day is enormous',
                'QPS — 4,000 avg/12K peak message sends, plus the fan-out to recipients’ connections: the write/delivery path is the challenge, storage (~15TB/year) is trivial',
                'Bandwidth — 100-byte messages saturate links',
                'None — the app is trivial',
              ],
              answer: 1,
              explain: 'Tiny payloads make storage/bandwidth boring; per-message delivery (routing to live connections, offline queuing) is where the architecture lives. Estimation’s job is exactly this: finding WHICH axis is hard.',
            },
            {
              q: 'Your estimate says 300 writes/sec peak. The candidate next to you shards across 10 database nodes "for safety". What did the numbers actually say?',
              options: [
                'Sharding is always safer',
                '300 w/s is well within a single well-provisioned Postgres — the numbers said "no sharding"; unjustified sharding buys cross-shard pain for nothing',
                'Ten nodes are needed at exactly 300 w/s',
                'The numbers are irrelevant to sharding',
              ],
              answer: 1,
              explain: 'Estimation exists to be OBEYED. Sharding at 300 w/s imports Module 4’s hardest problems (cross-shard queries, resharding) with zero need. Say the number, choose the boring design, name the trigger for revisiting.',
            },
          ],
        },
      ],
    },
    {
      id: 'building-blocks',
      title: 'The Standard Building Blocks',
      minutes: 14,
      summary: 'The reusable component vocabulary — and the decision rules for when each earns its place.',
      sections: [
        {
          kind: 'theory',
          body: `
## Design as vocabulary

Most system designs are the same ~12 components in different arrangements. Fluency means knowing each block's *purpose, when it earns its place, and its cost* — because every block you add is complexity you must operate.

## The catalog (with decision rules)

| Block | Earns its place when | Costs |
|---|---|---|
| **CDN** | Global users, static/media content | Invalidation, cost per GB |
| **Load balancer** | >1 server (i.e., always) | Health-check tuning |
| **API gateway** | Many services needing shared auth/limits/routing | A hop; a choke point to keep thin |
| **Stateless app tier** | Always the goal | State must live somewhere else |
| **Cache (Redis)** | Skewed reads, tolerable staleness | Invalidation, stampedes, hot keys |
| **SQL DB** | Default for transactional truth | Vertical limits → replicas → sharding pain |
| **NoSQL** | A named access pattern at scale | Lost joins/transactions/ad-hoc queries |
| **Queue** | Work the user shouldn't wait for | Eventual consistency, idempotency duty |
| **Event log (Kafka)** | Many consumers, replay, streams | Operational weight, partition design |
| **Object storage** | Any blob | Latency; not a filesystem |
| **Search index (ES)** | Text/faceted search | Sync pipeline from source of truth |
| **WebSocket tier** | Server-push realtime | Stateful connections, registry/pub-sub |

Three composition patterns cover most interviews:

- **Read-heavy** (feeds, catalogs): CDN → cache → replicas; denormalize/precompute; async-update derived views. *Optimize the read path; move work to write time.*
- **Write-heavy** (telemetry, messaging, orders): accept-and-ack fast (queue/log), process async, partition by a well-chosen key, batch downstream. *Protect ingestion; make processing elastic.*
- **Read-modify-write correctness** (inventory, bookings, payments): transactions/atomic ops/idempotency keys; single-writer-per-entity partitioning where possible. *Correctness first; scale within it.*

## The meta-rule

Every block must be *pulled in by a requirement* ("30K read QPS with 100:1 skew → cache"), never pushed in by fashion ("we should probably have Kafka"). In interviews, attach the justifying number or requirement to each block as you draw it — one clause each is enough, and it's exactly what "strong communication" scores mean.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Which requirement legitimately pulls in an event log (Kafka) rather than a simple queue?',
              options: [
                '"We need emails sent asynchronously"',
                '"Order events feed billing, fraud, analytics, and search independently — and we need to replay history when downstream logic changes"',
                '"We need faster HTTP responses"',
                '"The database is slow"',
              ],
              answer: 1,
              explain: 'Multiple independent consumers + replay = the log’s exact value proposition (Module 7). A single email consumer is a queue job — Kafka there is fashion, not requirement.',
            },
            {
              q: 'A product listing page reads 50K QPS with heavy skew; listings change a few times daily. Compose the read path.',
              options: [
                'Bigger database',
                'CDN/edge for anonymous pages → Redis (cache-aside, hours TTL, jittered) → read replicas as the miss path — the read-heavy pattern end to end',
                'Kafka consumers building pages',
                'WebSockets pushing listings',
              ],
              answer: 1,
              explain: 'Rarely-changing + heavily-skewed + read-dominated is the perfect layered-cache workload. Each layer strips an order of magnitude off what reaches the database.',
            },
            {
              q: 'Full-text search over product descriptions is required. Why does this add BOTH a search index and a pipeline?',
              options: [
                'Elasticsearch requires two installs',
                'The index is a derived, denormalized copy of the source-of-truth DB — something (CDC/events/dual-write-with-outbox) must keep it in sync, and that pipeline is real design work with lag and failure modes',
                'Search needs its own load balancer',
                'It doesn’t — SQL LIKE suffices at any scale',
              ],
              answer: 1,
              explain: 'Every derived store (search, analytics, caches, feeds) drags in the sync problem: freshness lag, reindexing, and consistency. Naming the pipeline unprompted is a senior tell.',
            },
          ],
        },
      ],
    },
    {
      id: 'advanced-patterns',
      title: 'CQRS, Event Sourcing & Sagas',
      minutes: 16,
      summary: 'The patterns for when reads and writes disagree — and transactions span services.',
      sections: [
        {
          kind: 'theory',
          body: `
## CQRS: let reads and writes stop sharing a model

**Command Query Responsibility Segregation**: use different models — often different *stores* — for writing and reading. The write side stays normalized and enforces invariants; the read side is denormalized, precomputed, shaped exactly like the screens that read it, updated asynchronously from write-side events.

You've already met CQRS without the name: Twitter's precomputed timelines (write: tweet inserted; read: per-follower Redis lists) are CQRS at planetary scale. The trigger: read and write shapes diverge badly, or read:write ratio makes on-the-fly assembly untenable. The price, always: **the read model lags** — eventual consistency between your own models, and a projector pipeline to operate.

## Event sourcing: store the verbs, not the nouns

Instead of storing current state (balance = 120), store the **full sequence of events** (Deposited 100, Withdrew 30, Deposited 50); state is derived by replay. What this buys: a perfect audit log *by construction* (finance and compliance love it), time travel ("what was the state on March 3?"), retroactive new views (replay history into any new projection), and natural debugging ("which events led here?").

What it costs: querying requires projections (it pairs with CQRS almost mandatorily), events are **forever** (schema evolution of old events is the deep pain — versioning, upcasters), replay needs **snapshots** to stay fast, and the modeling discipline is unfamiliar to most teams. Verdict: superb for domains that *are* event-shaped (ledgers, orders, audit-heavy domains); overkill as a general default.

## Sagas: transactions across services

Order service, payment service, inventory service — no shared database, so no ACID transaction spans them (2PC exists but couples availability: any participant down blocks all — rarely used between microservices). A **saga** replaces the distributed transaction with a sequence of *local* transactions, each publishing an event triggering the next — plus **compensating actions** to semantically undo completed steps when a later one fails (payment succeeded, inventory failed → refund payment).

Two styles: **choreography** (each service reacts to events; no coordinator; simple until nobody can tell you what the workflow *is*) vs **orchestration** (an explicit coordinator/state machine directs steps; one place to see, monitor, and evolve the flow — the usual winner beyond ~3 steps; workflow engines like Temporal industrialize it).

The honest fine print: sagas give **eventual atomicity, not isolation** — intermediate states are visible ("order confirmed" before inventory settles), and compensations are *semantic* undo (a refund is not an un-charge; the customer's statement shows both). Design the intermediate states as real product states.

### Interview insight

The trigger question: "how do you handle an order that spans payments and inventory?" Weak answer: "distributed transaction". Strong answer: "Saga — orchestrated: charge, reserve, confirm; on reserve-failure compensate with refund; every step idempotent (Module 5's keys) because steps retry." Mentioning visible intermediate states as product decisions is the flourish.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'When does CQRS earn its complexity?',
              options: [
                'Whenever using microservices',
                'When read and write shapes diverge hard — e.g., normalized writes but screen-shaped, precomputed reads at 100:1 ratio — accepting read-model lag as the price',
                'When the database is slow',
                'It never does',
              ],
              answer: 1,
              explain: 'One model straining to serve both sides is the trigger. The cost is a projector pipeline and eventual consistency between your OWN models — worth it only when the divergence is real.',
            },
            {
              q: 'An event-sourced system is slow to load accounts with 100K+ events. Standard fix?',
              options: [
                'Delete old events',
                'Snapshots: persist the state as of event N periodically; load = latest snapshot + replay of the small tail',
                'Switch to CRUD',
                'Bigger servers',
              ],
              answer: 1,
              explain: 'Replay cost grows with history; snapshots cap it while preserving the full event log (audit/time-travel intact). Standard equipment in every event-sourced system.',
            },
            {
              q: 'In an order saga, payment succeeded but inventory reservation failed. What happens, and what must the customer-facing design acknowledge?',
              options: [
                'The database rolls both back invisibly',
                'A compensating action refunds the payment — but it’s semantic undo: the charge and refund both really happened and are visible; the intermediate state needs a product answer (e.g., "payment pending" status)',
                'Inventory is forced negative',
                'The saga retries forever until inventory succeeds',
              ],
              answer: 1,
              explain: 'Sagas trade isolation for availability: no global rollback exists. Compensation is forward-moving repair, and intermediate states leak — mature designs name them as legitimate order statuses.',
            },
          ],
        },
      ],
    },
  ],
}
