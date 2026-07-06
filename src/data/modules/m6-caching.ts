import type { Module } from '../types'

export const m6: Module = {
  id: 'caching',
  num: 6,
  title: 'Caching',
  icon: '⚡',
  color: '#f472b6',
  tagline: 'The highest-leverage performance tool in computing — and its two famously hard problems.',
  lessons: [
    {
      id: 'caching-fundamentals',
      title: 'Caching Fundamentals & Eviction',
      minutes: 15,
      summary: 'Why caches work, when they don’t, and how LRU/LFU decide who lives.',
      sections: [
        {
          kind: 'theory',
          body: `
## Why caching works at all

Caching works because real access patterns are **wildly skewed**. Traffic follows Zipf-like distributions: a tiny fraction of items receive most requests (the hot 1% of tweets, products, videos). Store just that hot fraction in fast storage and most requests never touch the slow path. This is **locality** — temporal (recently used → soon used again) and popularity-based — and it appears at every layer: CPU caches, page cache, Redis, CDNs, browser cache. Same idea, eight orders of magnitude apart.

The arithmetic is brutal and beautiful: with 1ms cache hits and 30ms DB queries, a 95% hit ratio gives an effective latency of 0.95×1 + 0.05×30 ≈ **2.5ms** — a 12× speedup — while removing 95% of database load. That second effect is often the bigger deal: caches are *load shields*, not just latency tools.

## Eviction: deciding who dies

Caches are finite; something must go. The policies:

- **LRU (Least Recently Used)** — evict the longest-untouched item. Matches temporal locality; the industry default.
- **LFU (Least Frequently Used)** — evict the least-popular. Protects stable hot items that LRU would evict during a burst of one-off reads; needs aging so yesterday's star fades.
- **FIFO** — evict oldest-inserted. Simple, ignores usage, generally worse.
- **TTL** — not eviction but expiry: every entry gets a lifetime. Your bluntest freshness tool and the backbone of most real invalidation strategies.

A classic failure worth knowing: a full **table scan** (analytics job) sweeps through an LRU cache touching everything once — flushing your entire hot set for data nobody reads twice. Postgres and production LRU variants use scan-resistant tweaks (e.g., probationary segments, LRU-K) for exactly this reason.
`,
        },
        {
          kind: 'interactive',
          component: 'cache-sim',
          title: 'Cache Policy Simulator',
          caption: 'Zipf traffic against LRU/LFU/FIFO. Slide skew to "uniform" and watch caching stop working — skew is the whole ballgame.',
        },
        {
          kind: 'theory',
          body: `
## When caching does NOT work

- **Uniform access** — no hot set to hold (you saw it in the sim).
- **Write-heavy data** — every write invalidates; the cache churns without paying rent.
- **Long-tail-dominated reads** — 10M items each read once/day: hit ratios stay dismal regardless of size.

Measure hit ratio before celebrating a cache. A 30%-hit cache adds a network hop and an invalidation problem for marginal benefit.

### Common mistakes

- Caching without measuring the hit ratio (the only number that matters).
- No TTL "because we invalidate carefully" — until one code path forgets, and stale data lives forever. **Always set a TTL as a backstop.**
- Ignoring memory limits until the cache OOMs or silently evicts your hottest keys under pressure.

### Interview insight

When you add "a cache" to your whiteboard, expect: "what's the hit ratio, what's evicted, how does it get invalidated?" The next lesson is entirely about that third question — the famously hard one.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Cache hits: 1ms. DB: 40ms. Hit ratio: 90%. What is the effective average latency?',
              options: ['~1 ms', '~4.9 ms', '~20 ms', '~36 ms'],
              answer: 1,
              explain: '0.9×1 + 0.1×40 = 4.9ms — an 8× improvement, and the DB now sees only 10% of the read load. Note how the misses dominate the average: pushing 90%→99% would reach ~1.4ms.',
            },
            {
              q: 'A nightly analytics job scans every product row through the app’s LRU cache. Next morning, user latency is terrible for an hour. Why?',
              options: [
                'The job is still running',
                'The scan evicted the entire hot set (each scanned item looked "recently used"), so morning traffic faces a cold cache',
                'The DB is vacuuming',
                'TTLs expired at midnight',
              ],
              answer: 1,
              explain: 'Sequential scans poison LRU: a million one-time reads each claim a slot, flushing genuinely hot items. Fixes: bypass the cache for scans, or scan-resistant policies.',
            },
            {
              q: 'Which workload is a poor caching candidate?',
              options: [
                'Product pages with Zipf-distributed popularity',
                'A feed where each item is written once and read thousands of times',
                'A table receiving constant writes where reads are uniformly spread across all rows',
                'DNS lookups',
              ],
              answer: 2,
              explain: 'Uniform access means no hot set; constant writes mean constant invalidation. Both cache-killers at once — the cache would add complexity while rarely being hit.',
            },
          ],
        },
      ],
    },
    {
      id: 'caching-patterns',
      title: 'Caching Patterns & Invalidation',
      minutes: 16,
      summary: 'Cache-aside, write-through, write-behind — and the hard problem of keeping caches honest.',
      sections: [
        {
          kind: 'theory',
          body: `
## The patterns

**Cache-aside (lazy loading)** — the workhorse, used by ~90% of applications. App reads cache; on miss, reads DB and populates cache; **writes go to the DB and delete (not update) the cache key**. Simple, resilient (cache death = slower, not wrong), only requested data gets cached. Costs: miss latency (two hops), and a subtle race we'll meet below.

**Read-through / Write-through** — the cache library/service itself loads from and writes to the DB synchronously; the app talks only to the cache. Write-through keeps cache and DB always consistent, at the price of write latency and caching data that may never be read.

**Write-behind (write-back)** — writes hit the cache and are flushed to the DB asynchronously, batched. Spectacular write throughput; the trade is that **the cache now holds the only copy** for a window — a crash loses acknowledged writes. Use for tolerable-loss data (view counters, metrics), or with a persistent queue in front.

## Invalidation: the famously hard problem

"There are only two hard things in Computer Science: cache invalidation and naming things." Why hard? Because a cache is a **copy**, and every copy can disagree with the source. Your options:

- **TTL** — accept bounded staleness. By far the most robust: even if every other mechanism fails, wrongness self-heals in N seconds. Choose per data class: prices maybe 60s, usernames hours, sessions ∞-ish.
- **Explicit invalidation** — delete keys on write. Precise, but now *every* write path must know *every* cache key derived from that data (the product page, the search result, the category listing…). One forgotten path = indefinitely stale data. This coupling is the real cost.
- **Event-driven invalidation** — writes emit events (or CDC tails the DB's change log); a subscriber invalidates affected keys. Decouples writers from cache topology; adds infrastructure. This is where mature systems end up.

**Delete, don't update, on write.** Updating the cache on write invites a race: two concurrent writes can land in cache in a different order than in the DB, leaving the cache wrong *forever* (until TTL). Deleting forces the next read to fetch the truth.

**The cache-aside race** worth knowing for interviews: reader misses, reads DB (old value)… meanwhile a writer updates DB and deletes the key… then the reader populates the cache with its stale read. Rare but real; mitigations include short TTLs (the backstop again) and compare-and-set with versions.

### Interview insight

Say the pattern name and the failure story: "Cache-aside with delete-on-write and a TTL backstop; I accept up to 60s staleness for product data; payment-critical reads bypass the cache." Explicitly bounding staleness per data class is exactly what senior engineers do.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'In cache-aside, why is DELETE the recommended cache operation on write, rather than SET with the new value?',
              options: [
                'DELETE is faster',
                'Concurrent writes can SET the cache in a different order than they committed to the DB, wedging a wrong value in place; DELETE forces the next read to fetch the truth',
                'SET uses more memory',
                'Redis lacks a SET command',
              ],
              answer: 1,
              explain: 'Update-on-write turns the cache into a second writable copy with its own ordering — a consistency bug factory. Deletion keeps the DB as the single source of truth.',
            },
            {
              q: 'A metrics service takes 50K writes/sec of view-counts. Which pattern fits, and what is the accepted risk?',
              options: [
                'Write-through — consistency matters most',
                'Write-behind — absorb writes in cache, flush batches to the DB; risk: a cache crash loses the unflushed window, acceptable for counters',
                'Cache-aside — the default always wins',
                'No cache — databases love writes',
              ],
              answer: 1,
              explain: 'Counters tolerate small loss and love batching (+1 ×1000 becomes +1000). Write-behind converts write pressure into cheap batched flushes — the loss window is the explicit price.',
            },
            {
              q: 'Why does every serious cache deployment set TTLs even when explicit invalidation exists?',
              options: [
                'To save memory',
                'As the self-healing backstop: any missed/buggy/raced invalidation becomes bounded staleness instead of permanent wrongness',
                'Redis requires TTLs',
                'To make debugging harder',
              ],
              answer: 1,
              explain: 'Explicit invalidation depends on every write path knowing every derived key — someday one won’t. TTL converts that inevitable failure from "stale forever" to "stale for at most N seconds".',
            },
          ],
        },
      ],
    },
    {
      id: 'cdn',
      title: 'CDNs & Edge Caching',
      minutes: 13,
      summary: 'Caching at planetary scale — beating the speed of light by not racing it.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem CDNs solve

Physics: Sydney → Virginia is ~200ms round trip, forever. The only fix is not making the trip. A **CDN** operates thousands of edge locations (PoPs) near users; your content gets cached there, and users are routed (via DNS/anycast) to the nearest one. Result: 200ms → 10ms for cache hits, and your origin sees a small fraction of traffic — a CDN is simultaneously a latency tool, a load shield, and (bonus) a DDoS buffer, since attacks hit the distributed edge instead of your origin.

## What to serve from the edge

- **Immutable static assets** — the perfect case. Fingerprinted filenames (app.3f9c2.js) let you set Cache-Control: immutable, max-age=1year. Deploys ship new filenames; invalidation becomes *unnecessary by construction*. This is the single best caching trick in web engineering.
- **Media/video** — the majority of internet traffic. Video segments (HLS/DASH) are static files, ideal for edge caching. This is most of what YouTube/Netflix serving infrastructure does (see case studies).
- **Semi-dynamic content** — anonymous page views, API responses that tolerate seconds of staleness (s-maxage + stale-while-revalidate is a magnificent combo: serve slightly-old instantly while refreshing in the background).
- **Not cacheable:** personalized, authenticated, per-user responses — though edge *compute* (workers/functions) increasingly assembles personalized pages from cached fragments at the PoP.

## Mechanics worth knowing

Cache miss at the edge → fetch from origin (often via a mid-tier/shield cache that collapses many edge misses into one origin request — "request coalescing", which also prevents origin stampedes). HTTP headers are the control plane: Cache-Control (who may cache, how long), s-maxage (CDN-specific TTL), ETag (cheap revalidation), Vary (cache per encoding/language — misuse fragments your cache into uselessness).

Purges (explicit invalidation) exist but take seconds-to-minutes to propagate globally — design so you rarely need them (immutable URLs again).

### Common mistake

Setting long TTLs on *mutable* URLs (/logo.png) then needing an emergency purge when marketing changes the logo. Version the URL instead — mutable content with long TTLs is the CDN foot-gun.

### Interview insight

Any design with global users or media should have a CDN in the first diagram. Expect "what exactly do you cache and for how long?" — answer per content class: immutable assets forever, media segments long, API responses briefly-or-never. That taxonomy is the answer.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why does naming assets with content hashes (app.3f9c2.js) eliminate the invalidation problem?',
              options: [
                'Hashes compress better',
                'The URL changes whenever content changes, so each URL’s content is immutable — cache forever, deploy new names, nothing to purge',
                'CDNs index by hash internally',
                'It prevents hotlinking',
              ],
              answer: 1,
              explain: 'Invalidation is hard because content changes under a stable name. Content-addressed names remove that premise entirely — the cleanest solution to the hardest problem.',
            },
            {
              q: 'A popular uncached page expires from the edge and 5,000 requests arrive that second. What protects the origin?',
              options: [
                'Nothing — buy bigger origins',
                'Request coalescing: the CDN sends ONE revalidation request to origin and serves the other 4,999 from the single response (often with stale-while-revalidate)',
                'HTTP/3',
                'DNS round robin',
              ],
              answer: 1,
              explain: 'Collapsing concurrent misses into one origin fetch is a core CDN feature — the edge-scale version of the cache stampede protection you’ll meet in the next lesson.',
            },
            {
              q: 'Which content is fundamentally wrong to cache on a shared CDN edge?',
              options: [
                'Video segments',
                'Fingerprinted JS bundles',
                'Authenticated per-user API responses like /my/account — caching them risks serving one user’s data to another',
                'Product images',
              ],
              answer: 2,
              explain: 'Shared caches + personalized responses = data leaks (this exact misconfiguration has caused real incidents). Private data needs Cache-Control: private/no-store.',
            },
          ],
        },
      ],
    },
    {
      id: 'cache-pitfalls',
      title: 'Cache Stampedes, Hot Keys & Consistency',
      minutes: 14,
      summary: 'The production failure modes: thundering herds, celebrity keys, and penetration attacks.',
      sections: [
        {
          kind: 'theory',
          body: `
## Stampede (thundering herd)

A hot key expires. In the next 50ms, 10,000 requests all miss, and **all 10,000 hit the database with the same query**. The DB — sized for post-cache load — topples; its slowness causes more misses; the outage spreads. Caches make databases *under-provisioned by design*, so cache failures are amplified failures.

Defenses (use several):

- **Request coalescing / locking:** first miss takes a short lock and fetches; the other 9,999 wait briefly or serve the stale value. One DB query instead of 10,000.
- **Stale-while-revalidate:** serve the expired value immediately, refresh asynchronously. Users get slightly-old data; the DB gets one query; nobody waits.
- **TTL jitter:** randomize expiry (±10%) so keys cached together don't expire together — this one's free, always do it.
- **Probabilistic early refresh:** hot keys refresh themselves shortly *before* expiry.

The nuclear scenario — **the whole cache restarts empty** (deploy, crash, failover) — sends 100% of traffic to a DB sized for 10%. Mitigations: cache replication/persistence, gradual traffic ramp, cache warming before cutover. "What happens when Redis dies?" should have a rehearsed answer in every architecture doc.

## Hot keys

One key (celebrity profile, viral post, global config) gets so much traffic that *the one cache shard holding it* saturates — sharding can't help because a single key can't be split. Fixes: **local/in-process caches** in front of the distributed cache for the ultra-hot few (even 1–5s TTLs absorb enormous read volume), **key replication** (profile:lady_gaga:1..N, pick randomly), or dedicated handling for known whales.

## Penetration (caching nothing)

Requests for keys that *don't exist* (misspelled IDs, or an attacker iterating id=1..10M) always miss and always hit the DB — the cache is bypassed entirely. Fixes: **negative caching** (cache "not found" with a short TTL) and/or a **Bloom filter** of valid IDs in front (guaranteed correct "definitely absent" answers, tiny memory).

### Interview insight

These three failure modes ARE the senior-level caching interview. When you draw a cache, volunteer one sentence: "hot keys get a small in-process cache; expiry uses jitter + stale-while-revalidate to prevent stampedes; missing IDs are negative-cached." That sentence is the difference between "knows Redis" and "has operated Redis."
`,
        },
        {
          kind: 'takeaway',
          points: [
            'A cache outage is a database DDoS: the DB is sized assuming the cache works. Have a rehearsed answer for "what if the cache dies?"',
            'Stampedes: coalesce concurrent misses, serve stale while revalidating, and always jitter TTLs.',
            'Hot keys defeat sharding (one key can’t split) — absorb them with in-process caches or key replication. Nonexistent keys defeat caching — negative-cache them.',
          ],
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A viral product’s cache entry expires during peak traffic and the DB immediately falls over. What happened and what’s the elegant fix?',
              options: [
                'DDoS attack; add a WAF',
                'Cache stampede — thousands of concurrent misses became identical DB queries; fix with request coalescing or stale-while-revalidate (plus TTL jitter)',
                'Slow query; add an index',
                'Redis ran out of memory',
              ],
              answer: 1,
              explain: 'Simultaneous misses on a hot key multiply one query by the concurrency level. One flight to the DB (coalescing) or serving stale during refresh reduces it to a single query.',
            },
            {
              q: 'Your Redis cluster has 10 shards, but one shard runs at 95% CPU while others idle at 5%. Cause?',
              options: [
                'Bad Redis version on that shard',
                'A hot key: one celebrity-level key lives on that shard, and per-key traffic can’t be sharded away — use in-process caching or replicate the key',
                'Uneven shard sizes',
                'Network misconfiguration',
              ],
              answer: 1,
              explain: 'Sharding distributes keys, not the traffic of any single key. The hottest keys need their own strategy: client-local caches (even 1s TTL) or N replicated copies read randomly.',
            },
            {
              q: 'An attacker floods you with requests for random nonexistent user IDs. Your cache hit ratio drops to ~0 and the DB saturates. Why did the cache not help, and what fixes it?',
              options: [
                'The cache was too small; scale it up',
                'Nonexistent keys can never be cache hits — every request penetrates to the DB. Negative-cache "not found" results and/or screen IDs with a Bloom filter',
                'TTLs were too short',
                'Redis can’t store misses',
              ],
              answer: 1,
              explain: 'Caches only help for repeatable successful lookups unless you explicitly cache absence. A Bloom filter answers "definitely doesn’t exist" in memory, dropping garbage before the DB.',
            },
          ],
        },
      ],
    },
  ],
}
