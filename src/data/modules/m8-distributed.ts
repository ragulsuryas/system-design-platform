import type { Module } from '../types'

export const m8: Module = {
  id: 'distributed-systems',
  num: 8,
  title: 'Distributed Systems',
  icon: '🕸️',
  color: '#f87171',
  tagline: 'CAP, consensus, consistent hashing, time, and resilience — the deep end of the pool.',
  lessons: [
    {
      id: 'cap-pacelc',
      title: 'CAP & PACELC',
      minutes: 15,
      summary: 'The theorem everyone quotes and most misstate — what it actually constrains.',
      sections: [
        {
          kind: 'theory',
          body: `
## What CAP actually says

In a distributed data system, when a **network partition** happens (nodes can't reach each other — and it *will* happen), you must choose between:

- **Consistency** — every read sees the latest write (linearizability).
- **Availability** — every request gets a non-error response.

That's it. **P is not a choice** — partitions are a fact of networks; "choosing CA" means "my system is correct until the first network incident". The real theorem is: *when* (not if) a partition occurs, do you refuse some requests (CP) or serve possibly-stale data (AP)?
`,
        },
        {
          kind: 'interactive',
          component: 'cap-explorer',
          title: 'CAP Playground',
          caption: 'Cut the network, then write and read in CP vs AP mode. The dilemma only exists during the partition — and healing reveals the AP conflict problem.',
        },
        {
          kind: 'theory',
          body: `
## PACELC: the better framework

CAP only speaks to partition behavior — a rare event. **PACELC** adds the everyday trade-off: **if Partition, then A vs C; Else, Latency vs Consistency.** Even on a healthy network, strong consistency costs latency: coordinating replicas (quorums, leader round trips) takes time that serving from the nearest replica doesn't. DynamoDB defaulting to eventually-consistent reads (they're half the price and faster) is PACELC's EL branch in production.

## Consistency is a spectrum, not a binary

- **Linearizable** — behaves like one copy. Costly; reserve for what needs it (locks, leader election, uniqueness, balances).
- **Read-your-writes / monotonic reads** — session guarantees; what users actually notice (Module 4's replication anomalies).
- **Eventual** — replicas converge, eventually. Fine for likes, views, feeds, profiles.

The senior move is **per-data-class choices**: in one system, account balances get linearizability, product listings get eventual, and a user's own recent actions get read-your-writes. "Which consistency does *this field* need?" beats "is the system CP or AP?" every time.

## Quorums in one paragraph

With N replicas, write to W and read from R: if **W + R > N**, read and write sets overlap, so reads see the latest write (e.g., N=3, W=2, R=2). Tune per operation: W=N,R=1 for read-heavy strong reads; W=1 for fast risky writes. This is the knob Cassandra/Dynamo-style systems expose directly — CAP as a per-query dial rather than a database identity.

### Interview insight

Misstating CAP ("pick two of three!") is a red flag interviewers watch for. The correct one-liner: "Partitions are mandatory; CAP is about what you sacrifice during them; PACELC covers the latency-vs-consistency trade the other 99.9% of the time." Then apply it per data class in your design.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why is "we choose CA — consistency and availability" a nonsensical position for a distributed system?',
              options: [
                'CA is patented',
                'Partitions aren’t optional — networks fail. Claiming CA means the system has no defined (correct) behavior during a real network incident',
                'CA requires quorums',
                'It is valid for any system with ≤3 nodes',
              ],
              answer: 1,
              explain: 'P is a fact of the environment, not a menu item. The theorem asks: WHEN a partition happens, what do you give up? Systems that never answered that question answer it by accident, in production.',
            },
            {
              q: 'N=3 replicas, W=2, R=2. Why do reads see the latest write?',
              options: [
                'All replicas are synchronous',
                'W+R > N guarantees the read set overlaps the write set in at least one replica that has the latest value',
                'The leader serves all reads',
                'They don’t — this needs W=3',
              ],
              answer: 1,
              explain: '2+2 > 3: any 2 replicas you read from must include at least one of the 2 that acknowledged the write. Version comparison resolves which value is newest.',
            },
            {
              q: 'Even with a perfectly healthy network, a strongly consistent multi-region database is slower than an eventually consistent one. Why?',
              options: [
                'Encryption overhead',
                'PACELC’s "else" branch: strong consistency requires cross-replica coordination (quorum/leader round trips) on the critical path; eventual consistency serves from the nearest replica',
                'Stronger consistency uses more disk',
                'It isn’t slower',
              ],
              answer: 1,
              explain: 'Consistency costs coordination, and coordination costs round trips — during partitions AND during normal operation. That everyday cost is what CAP omits and PACELC names.',
            },
          ],
        },
      ],
    },
    {
      id: 'consistent-hashing',
      title: 'Consistent Hashing',
      minutes: 13,
      summary: 'The ring that lets clusters grow and shrink without reshuffling the world.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem, precisely

Distribute keys across N nodes with hash(key) mod N, then change N: **nearly every key's assignment changes.** For a cache cluster, that's a ~100% miss storm (a self-inflicted stampede — Module 6). For a storage cluster, it's a near-total data migration. Elastic scaling is impossible if every resize is a catastrophe.

## The ring

**Consistent hashing** maps both nodes *and* keys onto a circle (hash space 0..2³²). Each key belongs to the **first node clockwise** from it. Now:

- **Add a node:** it claims a slice from its clockwise neighbor. Only ~1/N of keys move — the theoretical minimum.
- **Remove a node:** its keys slide to the next node clockwise. Everyone else: untouched.

Two refinements make it production-grade: **virtual nodes** (each physical node appears at many ring positions, fixing the lumpy-split problem and letting heterogeneous nodes take proportional load) and **replication along the ring** (store each key on the next R nodes clockwise — Dynamo/Cassandra's preference lists).
`,
        },
        {
          kind: 'interactive',
          component: 'consistent-hash',
          title: 'The Hash Ring',
          caption: 'Add and remove nodes; count how few keys move. Then toggle vnodes and watch balance improve.',
        },
        {
          kind: 'theory',
          body: `
## Where you'll meet it

- **Distributed caches** (Memcached/Redis clients): a node death invalidates ~1/N of the cache, not all of it.
- **Dynamo-style databases** (Cassandra, DynamoDB, Riak): the ring IS the data placement architecture.
- **Load balancers**: consistent-hash-by-key routing keeps a client/session/tenant on the same backend (warm local caches) while tolerating backend churn.
- Kafka's consumer rebalancing and many sharded systems use the same principle: minimize movement under membership change.

### Limits worth knowing

It balances *keys*, not *load* — a single hot key still lands on one node (hot keys haunt every module). And vnodes trade smoother balance for slightly costlier ring lookups and more failure-domain overlap — the defaults in real systems (e.g., 64–256 vnodes) are tuned compromises.

### Interview insight

The trigger phrase is "distributed cache" or "how does DynamoDB place data". Deliver: mod-N breaks on resize (all keys move) → ring fixes it (1/N move) → vnodes fix the balance. Whiteboarding the circle takes 20 seconds and reliably lands.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A 10-node cache cluster loses one node. Compare mod-N hashing vs consistent hashing on cache impact.',
              options: [
                'Both lose 10% of entries',
                'Mod-N remaps ~90%+ of keys (mass miss storm); consistent hashing loses only the dead node’s ~10%, which slides to its ring neighbor',
                'Both lose everything',
                'Consistent hashing loses nothing',
              ],
              answer: 1,
              explain: 'Changing modulus from 10 to 9 reassigns nearly every key. On the ring, only the dead node’s arc changes owners — the difference between an incident and a non-event.',
            },
            {
              q: 'With 3 nodes on a ring and no virtual nodes, one node ends up owning 60% of the keyspace. Why, and what fixes it?',
              options: [
                'The hash function is broken',
                'Random ring positions split the circle unevenly by chance; virtual nodes (many positions per physical node) average the slices out',
                'The node has more RAM',
                'Keys are naturally skewed',
              ],
              answer: 1,
              explain: 'Three random points rarely split a circle evenly. Hundreds of pseudo-random positions per node make each node’s total arc converge to its fair share — and let bigger nodes claim proportionally more.',
            },
            {
              q: 'How do Dynamo-style stores get replication from the ring almost for free?',
              options: [
                'A separate replication service',
                'Each key is stored on the next R nodes clockwise from its position — node failure means the next node in the walk already has the data',
                'Every node stores everything',
                'Clients write to random nodes',
              ],
              answer: 1,
              explain: 'The "preference list" (next R clockwise nodes) makes placement AND replication one mechanism, and failover is simply "continue the walk".',
            },
          ],
        },
      ],
    },
    {
      id: 'consensus',
      title: 'Consensus & Leader Election',
      minutes: 16,
      summary: 'How machines agree — Raft, quorums, and why majorities prevent split-brain.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem beneath the problem

So many distributed problems reduce to the same core: **getting machines to agree on one value despite crashes and partitions.** Who is the leader? Did this transaction commit? What's the current config? Get agreement wrong and you get **split-brain** — two nodes both believing they're leader, both accepting writes, data diverging irreconcilably (Module 4's nightmare, now with a solution).

The fundamental obstacle: **you cannot distinguish a crashed node from a slow one.** A missed heartbeat means dead, overloaded, GC-pausing, or a dropped packet. Any protocol that assumes it knows will eventually be wrong — so consensus protocols are built to be *safe even when wrong about liveness*.

## The majority trick

Why do quorums prevent split-brain? **Any two majorities of the same cluster must overlap.** If becoming leader requires votes from a majority (3 of 5), two simultaneous leaders would need two disjoint majorities — impossible. One insight, and it's the foundation of everything: ZooKeeper, etcd, Raft, Paxos, quorum replication. It's also why clusters have **odd sizes** (4 nodes tolerate 1 failure, same as 3 — the 4th adds cost, not resilience) and why a 5-node cluster losing 3 nodes *stops accepting writes on purpose* (choosing C over A, deliberately).

## Raft, in one screen

Raft (the understandable consensus protocol; Paxos walked so it could run) elects a **leader** for a numbered **term**; all writes flow through it into a **replicated log**:

1. Followers expect heartbeats. Silence past a **randomized timeout** → become candidate, increment term, request votes.
2. Majority of votes → leader. (Randomized timeouts prevent perpetual split votes; a candidate with a stale log is refused votes — so the new leader always has all committed entries.)
3. Leader replicates entries; an entry acknowledged by a **majority** is committed — a minority of failures can never lose it.
`,
        },
        {
          kind: 'interactive',
          component: 'raft-election',
          title: 'Raft Leader Election',
          caption: 'Kill the leader and watch timers race to elect a successor. Then kill 3 of 5 — no majority, no leader, no writes: consistency chosen over availability, live.',
        },
        {
          kind: 'theory',
          body: `
## How you'll actually use consensus

Almost never directly. You'll use systems that embed it — **etcd** (Kubernetes' brain), **ZooKeeper** (Kafka's former coordinator), Spanner, CockroachDB — for the small, critical coordination data: locks, leader election, service discovery, configuration. The architecture pattern: **consensus for coordination metadata (small, critical), simpler replication for bulk data (large, fast).** Running your own consensus math is like rolling your own crypto — recognize when it's needed and reach for etcd.

One more trap worth naming: a **distributed lock** from such a system still isn't magic — a client can acquire a lock, GC-pause past the lock's expiry, and act while another client holds it. **Fencing tokens** (monotonic numbers checked by the resource) close that hole. Interviewers adore this question.

### Interview insight

Expected fluency: why odd cluster sizes, why majorities prevent split-brain (overlap!), what happens when quorum is lost (unavailability, on purpose), and the fencing-token story for distributed locks. Those four cover 90% of consensus questions.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why does requiring a MAJORITY of votes to become leader make split-brain impossible?',
              options: [
                'Majorities elect the fastest node',
                'Two disjoint majorities of one cluster cannot exist — any two majorities share at least one node, and it votes once per term',
                'The network prevents dual leaders',
                'Leaders verify each other by heartbeat',
              ],
              answer: 1,
              explain: 'Overlap is the whole trick: ⌈(N+1)/2⌉ × 2 > N. The shared voter can’t vote for both candidates in the same term, so at most one leader per term exists.',
            },
            {
              q: 'A 5-node etcd cluster is partitioned 2/3. What happens on each side?',
              options: [
                'Both sides elect leaders',
                'The 3-node side keeps (or elects) a leader and serves writes; the 2-node side cannot reach a majority and refuses writes — consistency preserved',
                'Both sides go read-only',
                'The cluster shuts down entirely',
              ],
              answer: 1,
              explain: 'Only a side with a majority can commit. The minority side’s unavailability is not a bug — it is exactly the CP choice that prevents divergent writes.',
            },
            {
              q: 'Client A acquires a distributed lock, then stalls in a 40s GC pause; the lock (30s TTL) expires and client B acquires it. A wakes and writes. What saves the resource?',
              options: [
                'Nothing can',
                'Fencing tokens: each lock grant carries an increasing number; the resource rejects writes bearing a token older than the highest it has seen (A’s stale token loses)',
                'Longer TTLs',
                'GC-aware locks',
              ],
              answer: 1,
              explain: 'The lock service can’t control a paused client, but the protected resource can check tokens. Without fencing, every TTL-based lock has this hole — a classic Kleppmann interview question.',
            },
          ],
        },
      ],
    },
    {
      id: 'time-ordering',
      title: 'Time, Clocks & Ordering',
      minutes: 14,
      summary: 'Why "what happened first" is a hard question — clock skew, Lamport clocks, and IDs.',
      sections: [
        {
          kind: 'theory',
          body: `
## The uncomfortable truth about clocks

Every machine's clock drifts. NTP sync leaves real fleets with **millisecond-scale disagreement** (and worse during incidents: VM pauses, leap smearing, failed syncs). So when server A stamps an event 10:00:00.005 and server B stamps another 10:00:00.003, *you genuinely don't know which happened first.* Any design that compares timestamps from different machines to decide ordering or ownership is quietly gambling.

Casualties of this gamble: **last-write-wins conflict resolution** silently drops the "earlier" concurrent write chosen by clock luck; cross-machine timeout logic misfires; "sort by timestamp" mostly works until it precisely doesn't (audit logs, financial event ordering).

## Logical clocks: order without time

Lamport's insight: for correctness you rarely need *when* — you need **what could have caused what**.

- **Lamport clocks:** every node keeps a counter; increment on each event; attach to messages; receivers set counter = max(own, received) + 1. Guarantees: if A caused B, A's number < B's. (The reverse doesn't hold — smaller number doesn't prove causality.)
- **Vector clocks:** one counter per node, carried as a vector. Now you can distinguish "A happened before B" from "**A and B are concurrent**" — which is exactly what a store like Dynamo needs to detect true conflicts (concurrent siblings) versus supersession. Cost: vector size and merge complexity, so many systems retreat to LWW and accept silent loss.

**Hybrid logical clocks** (HLC) combine wall-clock readability with logical-clock causality — CockroachDB and friends use these. And Google's **TrueTime** (Spanner) attacks the hardware instead: GPS + atomic clocks bound uncertainty to ~ms, and Spanner *waits out the uncertainty window* before committing — buying linearizable global transactions with literal time.

## Unique IDs at scale (the practical face of this lesson)

Auto-increment needs a single coordinator — a bottleneck and SPOF. UUIDv4 is coordination-free but random — terrible as a B-tree key (random inserts scatter pages; Module 4). The production answer: **Snowflake-style IDs** — [timestamp | machine-id | sequence] — coordination-free, roughly time-ordered (index-friendly!), 64 bits. Used by Twitter, Discord, Instagram (their own variant). UUIDv7 standardizes the same trick. Caveat, on brand for this lesson: "roughly ordered" — clock skew between generators means near-simultaneous IDs can interleave. Fine for feeds; don't build financial ordering on it.

### Interview insight

Two reliable prompts: "How do you generate IDs across a distributed system?" (Snowflake structure + why time-prefix helps B-trees) and "Can you trust timestamps for ordering?" (no — clock skew; use logical clocks for causality or a single sequencer for total order). Knowing that LWW can silently drop writes is the differentiator.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A Dynamo-style store resolves concurrent writes by last-write-wins on wall-clock timestamps. What silently goes wrong?',
              options: [
                'Nothing — LWW is safe',
                'Clock skew decides the "winner": a genuinely later write from a slow-clocked node is discarded without any error or trace',
                'Writes get slower',
                'Vector clocks are stored anyway',
              ],
              answer: 1,
              explain: 'LWW turns clock skew into silent data loss. Vector clocks would surface the conflict (siblings) for real resolution — the cost/safety trade every AP store must pick.',
            },
            {
              q: 'Why are Snowflake IDs friendlier to B-tree indexes than UUIDv4?',
              options: [
                'They are shorter strings',
                'The leading timestamp makes IDs roughly increasing, so inserts append to the "right edge" of the index instead of splattering random pages',
                'They compress better in JSON',
                'Databases parse them natively',
              ],
              answer: 1,
              explain: 'Random keys mean random-page inserts (cache misses, page splits everywhere). Time-prefixed IDs cluster inserts on hot recent pages — sequential-ish I/O, the recurring theme.',
            },
            {
              q: 'What can vector clocks tell you that Lamport clocks cannot?',
              options: [
                'The exact wall-clock time of events',
                'That two events are CONCURRENT (neither caused the other) — Lamport totals order everything, hiding concurrency',
                'Which node is the leader',
                'Nothing — they are equivalent',
              ],
              answer: 1,
              explain: 'Lamport gives one number: comparable, but comparability doesn’t imply causality. Vectors preserve per-node history, so incomparable vectors = true concurrency = a real conflict needing resolution.',
            },
          ],
        },
      ],
    },
    {
      id: 'resilience',
      title: 'Resilience Patterns',
      minutes: 15,
      summary: 'Circuit breakers, bulkheads, chaos — designing for partial failure as the normal case.',
      sections: [
        {
          kind: 'theory',
          body: `
## The mindset shift

In a system of hundreds of services, *something is always failing*. The goal isn't preventing failure — it's **containing** it: one component's failure should degrade its feature, not cascade into an outage. The classic cascade: service B slows → A's calls to B pile up waiting → A's thread pool exhausts → A dies → everything calling A dies. B's slowness murdered A. Slow dependencies are *more* dangerous than dead ones — dead fails fast; slow holds your resources hostage. (Timeouts, Module 5, are the first defense. Here's the rest of the arsenal.)

## Circuit breakers

Wrap dependency calls in a state machine: **Closed** (normal; counting failures) → failure rate crosses threshold → **Open** (fail *instantly*, no call made — protecting your threads AND giving the dependency room to recover) → cooldown → **Half-open** (one probe; success closes, failure re-opens).
`,
        },
        {
          kind: 'interactive',
          component: 'circuit-breaker',
          title: 'Circuit Breaker Live',
          caption: 'Break the dependency, watch the breaker trip, fail fast, probe, and recover. Note the dependency’s load dropping to near zero while open — that’s the recovery gift.',
        },
        {
          kind: 'theory',
          body: `
## The rest of the toolkit

- **Bulkheads:** partition resources (thread pools, connection pools, instance groups) per dependency or tenant, like ship compartments. The recommendation service's pool drains? Checkout's pool is untouched. Most cascades travel through *shared pools* — bulkheads cut the transmission route.
- **Fallbacks & graceful degradation:** every non-core dependency call should have an answer to "and if this fails?" — cached response, default value, hidden widget. Netflix: personalization down → generic rows, playback unaffected. Core vs non-core is a *product* decision to make before the incident, not during.
- **Load shedding & backpressure** (Module 5's rate limiting, generalized): under overload, reject early and cheaply at the edge rather than degrading everyone. A fast 503 for 20% beats a slow failure for 100%.
- **Health-check nuance:** liveness ("restart me?") vs readiness ("send me traffic?") must differ. A service whose *dependency* is down should fail readiness (stop receiving traffic) but not liveness — or the orchestrator restart-loops healthy processes, amplifying the incident (a real and common production pathology).

## Chaos engineering

You don't know your fallbacks work until failure happens — so cause it on purpose, in production, on your schedule: kill instances (Chaos Monkey), inject latency (the crueler test — remember, slow > dead in danger), drop a dependency, evacuate a region. Start in staging, graduate to controlled prod experiments with a hypothesis each time ("checkout survives search being down"). Every experiment either builds confidence or finds a real bug before 3am does.

### Interview insight

The magic phrase is "blast radius". When asked "what if service X fails?", answer in layers: timeout (detect) → circuit breaker (stop hammering) → fallback (degrade gracefully) → bulkhead (contain) — and name what the user sees at each stage. That last part (user-visible behavior) is what most candidates forget and interviewers listen for.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why is a SLOW dependency more dangerous than a DEAD one?',
              options: [
                'Slow responses corrupt data',
                'Dead fails fast and frees resources; slow holds your threads/connections for full timeout durations, exhausting pools and cascading the failure to YOUR callers',
                'Monitoring only detects death',
                'It isn’t — dead is always worse',
              ],
              answer: 1,
              explain: 'Resource exhaustion via waiting is the cascade mechanism. This is why aggressive timeouts + circuit breakers matter more for latency degradation than for outright crashes.',
            },
            {
              q: 'What specific benefit does an OPEN circuit breaker give the failing dependency?',
              options: [
                'It alerts the on-call engineer',
                'Near-zero incoming load — instead of being hammered by timeouts and retries while struggling, it gets breathing room to actually recover',
                'It restarts the dependency',
                'It caches responses',
              ],
              answer: 1,
              explain: 'A struggling service under full (or retry-amplified) load rarely recovers. The breaker converts "everyone hammers it harder" into "everyone backs off" — recovery becomes possible.',
            },
            {
              q: 'Your service’s liveness probe checks its database connection. The DB has a 5-minute outage. What happens and why is it wrong?',
              options: [
                'Nothing — probes are advisory',
                'The orchestrator kills and restarts perfectly healthy instances in a loop, adding churn (cold caches, connection storms) to the DB incident — DB reachability belongs in readiness, not liveness',
                'The DB recovers faster',
                'Traffic is gracefully drained',
              ],
              answer: 1,
              explain: 'Liveness = "is this process wedged?" (restart helps). Readiness = "can it serve right now?" (stop routing, don’t kill). Conflating them turns dependency outages into restart storms.',
            },
          ],
        },
      ],
    },
  ],
}
