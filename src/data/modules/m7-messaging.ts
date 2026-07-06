import type { Module } from '../types'

export const m7: Module = {
  id: 'messaging',
  num: 7,
  title: 'Message Queues & Streaming',
  icon: '📬',
  color: '#fbbf24',
  tagline: 'Decoupling in time — queues, Kafka, and the delivery guarantees that shape correctness.',
  lessons: [
    {
      id: 'why-async',
      title: 'Why Asynchronous Processing Exists',
      minutes: 14,
      summary: 'Queues decouple producers from consumers — in time, in rate, and in failure.',
      sections: [
        {
          kind: 'theory',
          body: `
## The synchronous trap

A user places an order. Synchronously you: charge the card, update inventory, send the email, notify the warehouse, update analytics. Five calls, ~2 seconds, and if the *email service* is down, the *order fails*. Absurd — the user needs the order accepted; everything else can happen "soon".

**Async processing:** do the essential minimum synchronously (validate, persist, respond), enqueue the rest. A worker fleet processes the queue at its own pace. The user waits 100ms instead of 2s, and an email outage means delayed emails, not lost orders.

## The three decouplings a queue buys

1. **Time:** producer and consumer need not be up simultaneously. Consumer crashes → messages wait → consumer resumes. Deploys stop being scary.
2. **Rate:** producers burst (9am login rush, flash sale); consumers process steadily. The queue absorbs spikes — this is **load leveling**, and it means you provision workers for *average* load, not peak.
3. **Knowledge:** producers don't know who consumes. Adding a fraud-check consumer requires zero changes to the order service. This is how large systems grow without every team coordinating with every other.

## The law of queues

If arrival rate exceeds service rate *persistently*, the backlog — and the delay of every message in it — **grows without bound**. A queue is a shock absorber, not a capacity fix: it buys you time during spikes, it does not process anything. The metric that matters is **consumer lag / queue depth**, and its alert threshold belongs in every runbook. Scale consumers on it.
`,
        },
        {
          kind: 'interactive',
          component: 'message-queue',
          title: 'Queue Dynamics Simulator',
          caption: 'Fire a spike with enough consumers and the backlog absorbs it. Then drop consumers below the producer rate and watch the backlog — and everyone’s latency — grow forever.',
        },
        {
          kind: 'theory',
          body: `
## What belongs in a queue (and what doesn't)

Queue it: emails/notifications, media processing, report generation, webhooks, search-index updates, anything a user shouldn't wait for. Don't queue it: anything whose *result the user needs in the response* (auth checks, payment authorization for instant confirmation, availability checks).

## The failure vocabulary

- **At-least-once delivery** (the norm): a consumer that crashes mid-processing gets the message redelivered → consumers must be **idempotent** (Module 5's lesson, back again — it never leaves).
- **Poison messages:** one malformed message crashes the consumer, gets redelivered, crashes it again — forever, blocking everything behind it. Fix: retry cap + **dead-letter queue (DLQ)** for quarantined messages, with monitoring on the DLQ (a filling DLQ is a silent data-loss machine if unwatched).
- **Ordering:** most queues guarantee little across the fleet; if order matters, you need partition-level ordering (next lessons).

### Interview insight

"User uploads a video — walk me through it" *wants* the async answer: accept + store + enqueue, return 202 immediately, workers transcode, notify on completion. Then the follow-ups: what if the worker dies mid-job (redelivery + idempotency), what if the job always fails (DLQ), how do users learn of completion (push/poll). That's the full pattern.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Queue depth has been rising steadily for six hours. What does this tell you?',
              options: [
                'Traffic is bursty — normal',
                'Consumers are persistently slower than producers — this never self-heals; scale consumers or shed load, because every message’s wait time is growing',
                'The queue is broken',
                'Producers should pause at night',
              ],
              answer: 1,
              explain: 'Sustained growth means service rate < arrival rate. A queue only smooths temporary spikes; a persistent deficit needs more processing capacity, not more buffer.',
            },
            {
              q: 'A worker crashes after sending an email but before acknowledging the message. What happens, and what must you design for?',
              options: [
                'The email is lost',
                'The message is redelivered to another worker — the user may get a duplicate email unless processing is idempotent (dedupe on message ID)',
                'The queue detects the email was sent',
                'The crash rolls back the email',
              ],
              answer: 1,
              explain: 'At-least-once delivery means "possibly more than once". Consumers must tolerate replays: check-then-act on a processed-message record, or make the action naturally idempotent.',
            },
            {
              q: 'One malformed message crashes every consumer that receives it, and it keeps being redelivered. What is this and what is the standard fix?',
              options: [
                'A stampede; add caching',
                'A poison message; cap retries and route it to a dead-letter queue — and alert on DLQ growth',
                'A hot key; shard the queue',
                'Backpressure; slow the producer',
              ],
              answer: 1,
              explain: 'Without a retry cap + DLQ, one bad message can block a queue indefinitely while burning consumer restarts. The DLQ preserves it for debugging without holding up traffic.',
            },
          ],
        },
      ],
    },
    {
      id: 'kafka-streaming',
      title: 'Kafka & Event Streaming',
      minutes: 16,
      summary: 'The replayable log — how partitions, offsets, and consumer groups changed data architecture.',
      sections: [
        {
          kind: 'theory',
          body: `
## A different beast than a queue

A traditional queue (RabbitMQ, SQS) *deletes* messages once consumed — it's a task distributor. **Kafka is a log**: an append-only, durable, *replayable* record of events, retained for days or forever, that many independent consumers read at their own pace. This one design change — **consumers track their own position (offset) instead of the broker deleting messages** — reshaped data architecture:

- New consumer? Attach it; replay history from offset 0 if you want. The producer neither knows nor cares.
- Bug corrupted your downstream data? Fix the code, rewind the offset, reprocess. The log is a time machine.
- One order-placed event feeds billing, inventory, fraud, analytics, and search — five readers, zero coordination.

## The mechanics that matter

**Topics** are split into **partitions**. Each partition is an ordered log; messages with the same **key** (e.g., user_id) always land in the same partition — giving **per-key ordering**, the only ordering Kafka promises. Partitions are also the unit of parallelism: a **consumer group** divides partitions among its members, so max useful consumers = partition count (choose it generously; repartitioning is disruptive).

Why so fast? Everything from Module 2: sequential appends, OS page cache, zero-copy sends, batched compressed writes. Millions of messages/sec on modest hardware, because it never fights the disk.

**Skew warning:** partition-by-key inherits the hot-key problem — one whale customer can saturate a single partition, and that partition's consumer. (The hot-key lesson follows you everywhere.)

## Queues vs streams: when which

- **Task distribution** (send email, resize image — do once, forget): classic queue. Simpler, per-message ack/retry/DLQ ergonomics.
- **Event distribution** (order-placed — many systems care, history matters, replay matters): Kafka-style log.

## Event-driven architecture, honestly

Events as the system's connective tissue enable beautiful decoupling — and introduce **eventual consistency between services** (inventory heard the event; search hasn't yet), **debugging across hops** (invest in tracing), and design questions like exactly-once processing (next lesson). Two patterns to know by name: **event sourcing** (the event log IS the source of truth; state is derived) and **CDC — change data capture** (tail the database's WAL into Kafka; the DB stays authoritative while everyone else follows along). CDC is often the pragmatic middle path.

### Interview insight

Know the one-liner: "Queues distribute tasks and delete them; Kafka is a replayable log where consumers track offsets." Then the two follow-ups that always come: ordering (per-partition only — pick your key accordingly) and scaling consumers (bounded by partition count).
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'You need all events for a given user processed in order, but throughput across users must scale. How does Kafka give you both?',
              options: [
                'Global ordering with many consumers',
                'Partition by user_id: each user’s events hit one partition (ordered), while different users spread across many partitions (parallel)',
                'Timestamps sort it out downstream',
                'Kafka cannot do this',
              ],
              answer: 1,
              explain: 'Per-key partitioning is THE Kafka pattern: ordering where you need it (within a key), parallelism where you don’t (across keys). Global order would serialize everything through one partition.',
            },
            {
              q: 'A topic has 8 partitions and you deploy 16 consumers in one group. What happens?',
              options: [
                'Each partition is shared by 2 consumers',
                '8 consumers get one partition each; the other 8 sit idle — partition count caps consumer parallelism',
                'Kafka creates 8 more partitions',
                'Consumers alternate每 second',
              ],
              answer: 1,
              explain: 'A partition is consumed by at most one member of a group (that’s how per-partition ordering survives). Plan partition counts for future parallelism up front.',
            },
            {
              q: 'A bug in your analytics consumer wrote garbage for the last 3 days. With Kafka (7-day retention), what’s the recovery story?',
              options: [
                'The data is gone — restore from backups',
                'Fix the consumer, reset its offset to 3 days ago, and reprocess — the log retains events regardless of consumption',
                'Ask producers to resend',
                'Replay is only possible with exactly-once mode',
              ],
              answer: 1,
              explain: 'Replayability is the log’s superpower: consumption doesn’t destroy data, so consumer bugs are recoverable by rewinding. A traditional queue would have deleted the messages.',
            },
          ],
        },
      ],
    },
    {
      id: 'delivery-semantics',
      title: 'Delivery Semantics: At-Most, At-Least, Exactly-Once',
      minutes: 15,
      summary: 'The guarantee trilemma — and why "exactly-once" is really "effectively-once".',
      sections: [
        {
          kind: 'theory',
          body: `
## Why there's a choice at all

The ambiguous-failure problem (Module 5) reappears in messaging: a producer's send times out — did the broker get it? A consumer crashes after processing but before acking — the broker doesn't know processing finished. Every messaging system must pick what happens in these gaps:

**At-most-once** — fire and forget; never retry. No duplicates, but messages vanish in failures. Fine when the next data point supersedes (metrics, telemetry, live positions).

**At-least-once** — retry until acknowledged; ack only after processing completes. Nothing is lost, but retries create **duplicates**. This is the industry default — because you can *engineer around* duplicates, but a lost payment event is simply gone.

**Exactly-once** — every message affects state exactly once. Genuinely impossible as a *delivery* guarantee across arbitrary systems (you cannot make network + crash ambiguity disappear). What actually exists is **effectively-once processing**: at-least-once delivery + deduplication so duplicates *have no effect*.

## How effectively-once is really built

- **Idempotent consumers** — the workhorse. Every message carries a unique ID; the consumer records processed IDs (in the same database as its state) and skips replays. The subtle key: the "record the ID" and "apply the effect" must be **one atomic transaction** — otherwise there's a crash window between them and you're back to duplicates.
- **Idempotent producer + transactions (Kafka)** — sequence numbers dedupe producer retries; transactions make consume→process→produce atomic *within Kafka's world* (the basis of exactly-once in Kafka Streams). The moment a side effect leaves Kafka (an email! an HTTP call!), you're back to needing idempotency at that boundary.
- **The outbox pattern** — the everyday version of "atomically update my DB *and* publish an event": write the event into an outbox table **in the same DB transaction** as the state change; a relay publishes it (itself at-least-once — consumers still dedupe). Without an outbox, "save then publish" has a crash window that silently drops events; this bug ships in most first event-driven systems.

## The practical doctrine

Default to **at-least-once everywhere + idempotency everywhere**. Design every consumer assuming replays. Ask of any pipeline: "what happens if this message arrives twice?" — if the answer is "we charge twice", the design isn't done.

### Interview insight

"How do you guarantee exactly-once?" is often a trap. The strong answer: "True exactly-once *delivery* is impossible; I build effectively-once *processing* — at-least-once delivery, message IDs, and consumer-side dedup in the same transaction as the state change. Cross-system publishing uses the outbox pattern." Naming the atomicity requirements is what separates real answers from buzzwords.
`,
        },
        {
          kind: 'takeaway',
          points: [
            'At-least-once + idempotent consumers is the industry-standard combination — duplicates are engineered into no-ops.',
            'Dedup record and state change must commit in ONE transaction, or a crash between them reintroduces duplicates.',
            'Updating a database and publishing an event atomically requires the outbox pattern — "save then publish" silently drops events on crashes.',
          ],
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Your consumer processes a payment event, then crashes before acking. The broker redelivers. What prevents a double charge?',
              options: [
                'The broker detects the first attempt succeeded',
                'Consumer-side idempotency: the event ID was recorded in the same transaction as the charge, so the replay is recognized and skipped',
                'Exactly-once delivery mode',
                'Nothing — this always double-charges',
              ],
              answer: 1,
              explain: 'The broker cannot know processing finished — only the consumer’s own transactional record can. Atomicity of {apply effect + record ID} is the crux; separate writes leave a crash window.',
            },
            {
              q: 'Service saves an order to Postgres, then publishes "order-created" to Kafka. It crashes between the two. Consequence and fix?',
              options: [
                'Kafka replays the event',
                'The order exists but the event never fires — downstream systems silently never hear about it. Fix: outbox pattern (event written in the same DB transaction, relayed asynchronously)',
                'Postgres rolls back the order',
                'Consumers time out and query the DB',
              ],
              answer: 1,
              explain: 'Two systems, two writes, no shared transaction — the gap is inevitable without the outbox. This is among the most common real-world event-driven bugs.',
            },
            {
              q: 'For which workload is at-most-once delivery genuinely the right choice?',
              options: [
                'Order events',
                'Password reset emails',
                'Per-second sensor telemetry where the next reading supersedes the last — a lost point is cheaper than dedup machinery',
                'Financial ledger entries',
              ],
              answer: 2,
              explain: 'When data is dense and self-superseding, losses are harmless and duplicates are pointless — fire-and-forget maximizes throughput with zero bookkeeping.',
            },
          ],
        },
      ],
    },
  ],
}
