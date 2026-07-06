import type { Module } from '../types'

export const m12: Module = {
  id: 'case-studies',
  num: 12,
  title: 'Real-World Case Studies',
  icon: '🏛️',
  color: '#fb923c',
  tagline: 'Everything you learned, assembled — six canonical systems dissected end to end.',
  lessons: [
    {
      id: 'url-shortener',
      title: 'Design a URL Shortener',
      minutes: 15,
      summary: 'The classic warm-up — deceptively simple, secretly a tour of read-heavy design.',
      sections: [
        {
          kind: 'theory',
          body: `
## Requirements & numbers first (always)

Shorten URLs; redirect fast; links live for years. Scale assumption: 100M new links/month, 10B redirects/month. The napkin: writes ≈ 100M/2.6M s ≈ **40/s** (trivial); reads ≈ **4K/s average, ~12K peak** — a 100:1 read-heavy system where the whole game is the redirect path.

## The two design decisions that matter

**1. Generating the short code.** Requirements: unique, short (~7 chars), unguessable-ish. Base62 (a-zA-Z0-9), 62⁷ ≈ 3.5 trillion — plenty. Options:

- Hash the URL and truncate → collisions need retry loops; same URL dedupes for free. Workable, fiddly.
- **Counter → base62-encode** → guaranteed unique, no collision checks; but sequential (guessable, and range-shard-hot — Module 4's monotonic-key warning). Fix: per-server counter ranges from a coordinator (each app server leases a block of 100K IDs — coordination once per 100K, not per link).
- Pre-generated **key pool**: an offline job fills a table of random unused codes; creation just pops one. Simple, fast, random. A very defensible answer.

**2. Storage + the read path.** The data is a pure key→value mapping (code → URL, owner, expiry). ~500 bytes × 100M/month ≈ 50GB/month — a single Postgres holds *years*; at bigger dreams, any KV store shards perfectly by code. The read path is where design shows: redirects follow Zipf (viral links dominate), so **cache-aside Redis with TTL** absorbs 90%+, and the remaining misses are one indexed point lookup. Sub-10ms redirects, boring database.

Details that earn points: **301 vs 302** — 301 (permanent) lets browsers cache the redirect and skip you entirely (fast, but you lose click analytics and the ability to change/expire the target — most shorteners deliberately choose 302); **analytics off the hot path** (fire event to queue, aggregate async — Module 7); **negative caching + rate limits** for enumeration scans of nonexistent codes (Module 6's penetration lesson, verbatim).
`,
        },
        {
          kind: 'interactive',
          component: 'diagram:urlshortener',
          title: 'URL Shortener Architecture',
          caption: 'Click each component — every one exists because of a specific number or requirement above.',
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why do most real shorteners return 302 (temporary) instead of the "more efficient" 301 (permanent)?',
              options: [
                '302 is faster on the wire',
                'A 301 gets cached by browsers permanently — future clicks never reach the shortener, killing analytics and making the mapping uneditable/unexpirable',
                '301 is deprecated',
                'SEO penalties',
              ],
              answer: 1,
              explain: 'Permanent caching gives up control and visibility forever, for one saved round trip. The business (analytics, link editing, abuse takedowns) usually wins over the optimization.',
            },
            {
              q: 'What makes the key-pool approach (pre-generated random codes) attractive versus hash-and-truncate?',
              options: [
                'Shorter codes',
                'Zero collision handling on the hot path — creation is "pop an unused code"; uniqueness was guaranteed offline; codes are non-sequential for free',
                'It requires no storage',
                'It encrypts the URL',
              ],
              answer: 1,
              explain: 'Truncated hashes collide (birthday problem) and need check-and-retry loops under concurrency. Moving uniqueness work offline makes the online path trivial and fast.',
            },
            {
              q: 'An attacker requests millions of random nonexistent codes. What two defenses protect the database?',
              options: [
                'Bigger DB and more replicas',
                'Negative caching ("code not found", short TTL) and rate limiting per client — misses otherwise bypass the cache entirely and land on the DB',
                'Switching to 301s',
                'Captchas on redirects',
              ],
              answer: 1,
              explain: 'Cache penetration (Module 6): nonexistent keys are永-misses. Caching absence + throttling scanners keeps garbage traffic off the source of truth.',
            },
          ],
        },
      ],
    },
    {
      id: 'whatsapp',
      title: 'Design WhatsApp',
      minutes: 18,
      summary: 'Billions of tiny messages, real-time, to devices that are constantly offline.',
      sections: [
        {
          kind: 'theory',
          body: `
## The shape of the problem

Scale sketch: ~2B users, ~100B messages/day (~1M msg/s average, several× peak) — but each message is ~100 bytes. Storage and bandwidth are almost trivial; **the challenge is delivery**: routing each tiny message to a specific device within milliseconds, when devices drop offline constantly. This is a connections-and-routing problem, not a data problem (compare the estimation lesson's chat example — same conclusion).

## The core machinery

- **Persistent connections** (WebSocket/custom protocol): polling is impossible at this scale and battery-hostile; each online device holds one long-lived socket to a **chat gateway**. Gateways are connection-holding specialists — millions of mostly-idle sockets each (WhatsApp's Erlang servers famously held 2M+); memory-bound, deliberately dumb.
- **Session registry**: user → which-gateway, updated on connect/disconnect (Redis-ish, built for brutal churn). Message routing = one registry lookup + push down the recipient's socket. This registry is the heart of every chat design.
- **Offline path**: recipient not connected → message to their **inbox store**; OS push (APNs/FCM) wakes the app ("data available" — content rides your pipeline, not Apple's); reconnect drains the inbox. WhatsApp deletes on delivery — servers are a *relay*, not an archive (and E2E encryption means they hold ciphertext they can't read anyway).
- **Receipts** (✓ sent, ✓✓ delivered, blue read) are just tiny reverse-path messages — and a reminder that every "message" feature doubles as more delivery traffic.
- **Ordering**: per-conversation sequence numbers assigned by the server handling that conversation — per-conversation total order without any global coordination (Module 8: you almost never need global order, just per-key order). Groups: sender uploads once; the server fans out to N members' delivery paths — which is exactly why group sizes are capped.

## Failure modes worth naming

Gateway dies → thousands of clients reconnect at once (thundering herd — jittered backoff, and registry updates storm); message accepted but gateway crashes pre-delivery → at-least-once + client-side dedup by message ID (Module 7, always); a user's phone is offline for a month → inbox retention policies.
`,
        },
        {
          kind: 'interactive',
          component: 'diagram:whatsapp',
          title: 'WhatsApp Architecture',
          caption: 'Click through the delivery pipeline — gateway, registry, inbox. The registry lookup is the moment that makes chat work.',
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'User A (gateway 3) messages user B (gateway 17). Trace the delivery.',
              options: [
                'Gateway 3 broadcasts to all gateways',
                'A → gateway 3 → router asks the session registry "where is B?" → answer: gateway 17 → push down B’s socket. One lookup, one hop',
                'B polls gateway 3 periodically',
                'The message goes through B’s phone carrier',
              ],
              answer: 1,
              explain: 'The user→gateway registry converts "find one device among 2B users" into a single key lookup. Broadcast would melt at 1M msg/s; polling would melt batteries.',
            },
            {
              q: 'Why does WhatsApp delete messages from servers after delivery, and what does that make the server tier?',
              options: [
                'Storage is too expensive',
                'The server is a relay, not an archive: history lives on devices, E2E encryption means servers only ever held unreadable ciphertext, and the design goal is delivery, not storage',
                'Legal requirements mandate deletion',
                'To force users to buy backups',
              ],
              answer: 1,
              explain: 'This is a deliberate architectural identity: minimize server-side state to what delivery needs. (Contrast Slack/Telegram-style designs where server-side history IS the product — different requirement, different architecture.)',
            },
            {
              q: 'Why are group chats capped (e.g., hundreds/thousands of members) rather than unlimited?',
              options: [
                'UI limitations',
                'Server-side fan-out: one inbound message becomes N delivery operations — a 5M-member group would turn every message into a broadcast storm; huge audiences need a different primitive (channels, fan-out-on-read)',
                'Encryption keys expire',
                'Phone contacts have limits',
              ],
              answer: 1,
              explain: 'Fan-out cost scales with membership. Messaging (small N, push each) and broadcasting (huge N, pull/feed model) are different systems — the Twitter case study picks up exactly this thread.',
            },
          ],
        },
      ],
    },
    {
      id: 'youtube',
      title: 'Design YouTube',
      minutes: 18,
      summary: 'Two systems in a trenchcoat: an async processing pipeline and a CDN-shaped serving path.',
      sections: [
        {
          kind: 'theory',
          body: `
## Split the problem or drown

Video platforms decompose into two nearly independent systems: the **upload/processing pipeline** (write path: creators, ~500 hours uploaded/minute) and the **serving path** (read path: billions of watch-hours/day). They share almost nothing — different traffic, different guarantees, different hardware. Recognizing this split IS the design.

## Write path: the async pipeline (Module 7, industrialized)

Chunked **resumable upload** straight to object storage (never through app servers — Module 9); ack the creator immediately ("processing…"); enqueue. Worker fleets then **transcode**: split the video into segments, encode each segment into a *ladder* of resolutions/bitrates (144p→4K) **in parallel** (segments are independent — a 2-hour video transcodes in minutes across 200 workers), generate thumbnails, run content checks, then publish segments to CDN origin and flip metadata to "live". Every property of queues you learned applies verbatim: backlog absorbs upload spikes, workers scale on queue depth, failed jobs retry idempotently, poison videos go to a DLQ.

## Read path: HTTP files + physics

Modern streaming is not a special protocol — it's **small static files over HTTP** (HLS/DASH): a manifest lists segments at each quality; the player downloads segments, measures bandwidth per segment, and switches quality at boundaries (**adaptive bitrate** — why quality shifts on bad Wi-Fi). Segments being static files is the unlock: the entire read path becomes a **CDN problem** (Module 6). Popular content serves from edges near users; the long tail pulls through mid-tier caches with request coalescing. Netflix pushes this to the limit with appliances *inside ISPs*, preloaded during off-peak with tomorrow's predicted-popular titles (they know their catalog — proactive beats reactive caching).

Metadata (titles, comments, view counts) is a separate, ordinary read-heavy system: sharded DB + cache. View counts are the canonical "approximate is fine" case — counted eventually via streams, because exact real-time counts at billions/day cost more than they're worth. Search and recommendations consume watch events from a log (Kafka) fully async.
`,
        },
        {
          kind: 'interactive',
          component: 'diagram:youtube',
          title: 'YouTube Architecture',
          caption: 'Click through both paths — notice how little the upload pipeline and the serving path even touch each other.',
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why can a 2-hour video finish transcoding in minutes?',
              options: [
                'GPUs are simply that fast',
                'The video is split into independent segments, each transcoded in parallel across hundreds of workers — an embarrassingly parallel queue workload',
                'Only the first 10 minutes are processed initially',
                'Creators pre-encode everything',
              ],
              answer: 1,
              explain: 'Segmentation converts one long serial job into N independent small ones. It’s the same segments that later enable adaptive-bitrate streaming — one design choice serving both paths.',
            },
            {
              q: 'How does the player deliver smooth playback on a connection that fluctuates between 2 and 50 Mbps?',
              options: [
                'TCP handles it invisibly',
                'Adaptive bitrate: every quality level was pre-encoded; the player measures bandwidth per segment and requests higher/lower quality at segment boundaries',
                'The CDN compresses harder when networks slow',
                'Buffering 10 minutes ahead',
              ],
              answer: 1,
              explain: 'The intelligence is client-side, choosing among pre-encoded renditions. Smoothness beats resolution — a product decision baked into the encoding pipeline.',
            },
            {
              q: 'YouTube shows "301 views" on a video that clearly has millions. What design reality did this famously expose?',
              options: [
                'A database crash',
                'View counts are eventually consistent, aggregated asynchronously from event streams — exact real-time global counters at this scale would cost more than the number is worth',
                'Views are sampled randomly',
                'Fraud detection removes most views',
              ],
              answer: 1,
              explain: 'A globally-exact counter needs coordination on every increment (Module 8 economics). Batched async aggregation is the right trade for a vanity metric — knowing WHICH numbers deserve exactness is the design skill.',
            },
          ],
        },
      ],
    },
    {
      id: 'twitter',
      title: 'Design Twitter’s Timeline',
      minutes: 18,
      summary: 'The fan-out problem — precomputation, celebrities, and the hybrid that serves both.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem in one sentence

Home timeline = merged recent tweets from everyone you follow, loaded in <200ms, for hundreds of millions of users — with reads outnumbering writes ~100:1 or more.

## Pull vs push (compute-on-read vs compute-on-write)

**Pull (fan-out-on-read):** store tweets once; on timeline load, fetch every followee's recent tweets and merge. Writes are trivial; reads touch hundreds of partitions per load and re-do the merge on every refresh, billions of times daily. At a 100:1 read ratio, this is doing the expensive thing on the frequent operation. It collapses.

**Push (fan-out-on-write):** when someone tweets, insert the tweet ID into a **precomputed timeline cache** (Redis list, ~800 entries) for *every follower*. Timeline read = one cache fetch + hydration. Reads become O(1); the cost moves to writes — an average user's tweet = a few hundred cheap inserts. At 100:1, moving cost from reads to writes is exactly the right direction. This is CQRS (Module 11) at planetary scale: normalized write model, screen-shaped read model, async projector between.

## The celebrity problem — where push breaks

A 100M-follower account tweets → 100M cache inserts *per tweet*. Minutes of fan-out lag, storms of writes, all for one tweet. **No single strategy survives the skew** (the hot-key lesson wearing its most famous costume). The production answer is **hybrid**: fan out normal users on write; for accounts above a follower threshold, *don't* fan out — instead, merge their fresh tweets into follower timelines **at read time**. Each user's read = cached list + pull-merge of their few celebrity follows. Twitter ran exactly this split.

Completing the picture: **Snowflake IDs** (Module 8) give time-ordered tweet IDs so merging by ID ≈ merging by time, no coordination; inactive users' timelines aren't maintained (why burn Redis on someone gone for a year? — first load rebuilds slowly, a deliberate trade); the social graph (who-follows-whom) is its own sharded service, and the fan-out worker reading it is the busiest consumer at the company. Everything here is eventually consistent — a tweet appearing in followers' feeds over ~seconds is invisible; the same lag on the author's *own* profile is a bug (read-your-writes, Module 4 — route the author's reads around the lag).
`,
        },
        {
          kind: 'interactive',
          component: 'diagram:twitter',
          title: 'Timeline Fan-out Architecture',
          caption: 'Click the fan-out service and the celebrity path — the hybrid split is the whole interview.',
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why does fan-out-on-write beat fan-out-on-read for a normal social network workload?',
              options: [
                'Writes are easier to shard',
                'Reads outnumber writes ~100:1 — precomputing on write does the expensive merge once, making the frequent operation (read) a single cache fetch',
                'Redis lists are free',
                'It reduces storage',
              ],
              answer: 1,
              explain: 'Move cost to the rarer operation. A few hundred inserts per tweet buys billions of O(1) timeline reads — the asymmetry pays for everything.',
            },
            {
              q: 'Why do celebrity accounts get excluded from fan-out, and what happens instead?',
              options: [
                'Their tweets are less important',
                '100M followers × 1 insert each per tweet is an unabsorbable write storm — their tweets are instead merged into timelines at read time (each reader pulls their few celebrity follows)',
                'They use a separate database',
                'Their tweets go only to verified followers',
              ],
              answer: 1,
              explain: 'The hybrid inverts strategy exactly where the skew breaks the default: millions of readers each doing one small pull beats one write doing 100M inserts. Hot keys always get bespoke treatment.',
            },
            {
              q: 'A user tweets and immediately checks their own profile — the tweet must be there, though followers seeing it 5 seconds late is fine. What is this requirement called and how is it met?',
              options: [
                'Linearizability; use consensus on every tweet',
                'Read-your-writes consistency for the author only: route the author’s own reads to fresh data (leader/own-writes cache), while follower feeds stay happily eventual',
                'Strong consistency everywhere',
                'It cannot be done with caches',
              ],
              answer: 1,
              explain: 'Per-data-class consistency (Module 8): one user’s view of their OWN actions needs read-your-writes; everyone else’s view tolerates seconds of lag. Precision about WHO needs WHAT consistency is the senior answer.',
            },
          ],
        },
      ],
    },
    {
      id: 'uber',
      title: 'Design Uber',
      minutes: 18,
      summary: 'Matching moving riders with moving drivers — geo-indexing and the two-plane architecture.',
      sections: [
        {
          kind: 'theory',
          body: `
## Two data planes — the key insight

Uber's data splits into two planes with *opposite* requirements:

- **Ephemeral plane:** driver locations — millions of drivers × GPS ping every ~4s = a colossal write stream of data that is *worthless 30 seconds later*. Durability would be pure waste: this lives in **memory**, sharded by city/region, no fsync, no WAL. If a location server dies, drivers re-ping within seconds and the state rebuilds itself.
- **Durable plane:** trips, payments, ratings — real business records with money attached: transactional databases, ACID, audit trails (Module 4, fully applied).

Trying to serve both from one store fails in both directions: durable stores can't absorb the GPS firehose economically; memory stores can't be trusted with money. **Match guarantees to data, per class** — the recurring theme of this entire course, at its clearest.

## "Drivers near me": the geo-index

Raw lat/long can't answer proximity queries without scanning everything (a B-tree indexes one dimension; "nearby" is two). The fix: **divide the world into cells** — geohash, S2, or Uber's **H3 hexagons** — and index drivers by current cell (updated as they move). "Near me" = check my cell + neighbors: a handful of small set lookups. Hexagons specifically: all six neighbors are equidistant (squares' diagonal neighbors are √2 farther), making ring-expansion searches and surge zones cleaner. Cell size tunes the trade: coarse cells = fewer, bigger candidate sets; fine cells = more lookups; real systems mix resolutions (fine downtown, coarse rural).

## Matching and the trip

Matching pulls candidates from the geo-index, ranks by **road-network ETA** (not straight-line distance — the driver across the river is 40 minutes away), offers the ride, handles decline/timeout → next candidate: a small **stateful workflow** with locks so two riders can't be matched to one driver (a distributed-coordination problem — Module 8's locking, with fencing if you're fancy). Once accepted, the trip crosses into the durable plane: a state machine (requested → accepted → in-progress → completed) driving payments. **Surge pricing** is a streaming job (Module 7) aggregating supply/demand per cell in near-real-time — simultaneously a price and an incentive field pulling drivers toward demand.
`,
        },
        {
          kind: 'interactive',
          component: 'diagram:uber',
          title: 'Uber Architecture',
          caption: 'Click the location service and the trip service — same company, opposite storage philosophies, on purpose.',
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why are driver locations deliberately stored WITHOUT durability (RAM, no WAL)?',
              options: [
                'To save money on disks only',
                'A location is stale in seconds and re-reported every 4s anyway — durability buys nothing (the data outlives its usefulness before any disk failure matters), while the write rate makes durable storage brutally expensive',
                'GPS data is legally prohibited from storage',
                'It is a design mistake Uber later fixed',
              ],
              answer: 1,
              explain: 'Durability guarantees should match data lifetime. Self-refreshing ephemeral data + crash = seconds of rebuild from live pings. Paying WAL+fsync costs for it would be architecture malpractice.',
            },
            {
              q: 'Why can’t a regular B-tree index on (lat, long) answer "drivers within 1km" efficiently?',
              options: [
                'Coordinates are floats',
                'B-trees order ONE dimension: an index on lat finds the right latitude band, but matching drivers within it are scattered across all longitudes — 2D proximity needs space-filling cells (geohash/S2/H3) that make "nearby in space" ≈ "nearby in the index"',
                'Too many drivers exist',
                'GPS is too imprecise',
              ],
              answer: 1,
              explain: 'Spatial indexing’s core trick: map 2D space onto cell IDs so proximity becomes set membership in my-cell-plus-neighbors. Hexagons refine it with equidistant neighbors.',
            },
            {
              q: 'Two riders request simultaneously; the same driver is the best match for both. What must the matching service guarantee, and how?',
              options: [
                'Both get the driver; he chooses',
                'Exactly one match per driver: an atomic claim on the driver (lock/lease or atomic state transition) so the second match attempt sees "taken" and moves to the next candidate',
                'The closer rider wins automatically',
                'Surge pricing resolves it',
              ],
              answer: 1,
              explain: 'A driver is a contended resource — this is Module 4’s lost-update / Module 8’s locking problem in physical form. Atomic claim-then-offer (with timeout release on decline) is the standard shape.',
            },
          ],
        },
      ],
    },
    {
      id: 'netflix',
      title: 'Design Netflix',
      minutes: 15,
      summary: 'The serving path perfected — Open Connect, precomputation, and resilience as culture.',
      sections: [
        {
          kind: 'theory',
          body: `
## What makes Netflix architecturally distinct

YouTube's problem minus user uploads: a **known catalog** (thousands of titles, not billions) with heavy editorial curation. Every design choice downstream flows from that difference — when you know tonight's likely traffic *by title*, you can precompute almost everything.

- **Open Connect:** Netflix's private CDN — storage appliances installed *inside ISP networks*. New/predicted-popular titles are **pushed during off-peak hours** (proactive, not reactive caching — they know the catalog and the demand curves). Result: at peak, the vast majority of Netflix bits never touch the public internet backbone; they travel meters, not continents. This is the logical endpoint of "move data closer" (Module 6).
- **Encoding as batch compute:** each title is encoded *once* into dozens of codec/quality renditions — even per-scene-optimized encodes (complex action scenes get more bits than static dialogue) — amortized over millions of views. Compare the trade with YouTube: unlimited uploads force cheap-and-fast encoding; a curated catalog affords expensive-and-optimal.
- **Control plane vs data plane, cleanly split:** browsing, search, profiles, recommendations run as hundreds of microservices (on AWS); when you press play, the control plane authorizes and *steers* you to the best Open Connect appliance… and gets out of the way. Video bytes never flow through the microservices. When you draw this in an interview, that separation is the architecture.

## Resilience as a first-class product feature

Netflix's other legacy (Module 8, invented into culture): **Chaos Monkey** kills production instances during business hours, making "survives instance death" a continuously-tested invariant rather than a hope. Circuit breakers + **fallbacks at every layer**: recommendations down → un-personalized rows; personalization down → default artwork; ratings down → hide stars. Playback — the actual product — is protected above everything, and degraded modes are *designed product states*, not accidents. The exam question their architecture answers daily: "what CAN we still do when X is down?" — the single best question to ask of any design you draw.
`,
        },
        {
          kind: 'interactive',
          component: 'diagram:netflix',
          title: 'Netflix Architecture',
          caption: 'Click Open Connect and the chaos box — distribution and resilience are the two pillars.',
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why can Netflix push content to edge caches BEFORE anyone requests it, while YouTube mostly cannot?',
              options: [
                'Netflix has more servers',
                'A curated catalog with predictable demand: Netflix knows tonight’s likely titles per region and preloads them off-peak; YouTube’s billions of user uploads with unpredictable virality force reactive caching',
                'YouTube’s videos are larger',
                'ISPs only cooperate with Netflix',
              ],
              answer: 1,
              explain: 'Proactive vs reactive caching is determined by predictability. Known catalog + viewing patterns = push ahead of demand; infinite long-tail UGC = cache on first request.',
            },
            {
              q: 'The recommendation service is down. What does a Netflix-grade design show the user?',
              options: [
                'An error page — honesty first',
                'Generic/popular rows via a designed fallback — degraded but functional, because every non-core dependency has a pre-decided answer to "what if you’re gone?", and playback is never hostage to personalization',
                'An infinite spinner',
                'Cached recommendations from last year',
              ],
              answer: 1,
              explain: 'Graceful degradation as product design: core (playback) vs enhancement (personalization) was decided BEFORE the incident, and fallbacks are tested by chaos experiments, not discovered during outages.',
            },
            {
              q: 'What does running Chaos Monkey in production actually buy that staging tests cannot?',
              options: [
                'Cheaper testing infrastructure',
                'Continuous verification under REAL traffic, data, and dependency topology — resilience claims are exercised where they matter, so instance death becomes a routine non-event instead of a 3am theory test',
                'It automatically fixes weak services',
                'Compliance checkboxes',
              ],
              answer: 1,
              explain: 'Staging never faithfully reproduces production’s scale, traffic mix, and emergent interactions. Deliberately injecting failure where it counts converts "we think it fails over" into "it failed over 400 times this month".',
            },
          ],
        },
      ],
    },
  ],
}
