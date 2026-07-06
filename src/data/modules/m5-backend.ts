import type { Module } from '../types'

export const m5: Module = {
  id: 'backend',
  num: 5,
  title: 'Backend Engineering',
  icon: '🛠️',
  color: '#fb923c',
  tagline: 'APIs, load balancing, statelessness, rate limiting, retries — the craft of services that scale.',
  lessons: [
    {
      id: 'api-design',
      title: 'API Design: REST, gRPC, GraphQL',
      minutes: 15,
      summary: 'The contract layer — three styles, their fits, and the versioning problem.',
      sections: [
        {
          kind: 'theory',
          body: `
## APIs are contracts, not plumbing

An API outlives the code behind it. Handlers get rewritten yearly; a public API endpoint, once shipped, is nearly permanent — clients you don't control depend on its exact behavior. Design accordingly: the API is a product surface, and breaking it breaks *other people's* software.

## REST: resources over HTTP

Model your domain as **resources** (nouns) manipulated with HTTP methods: GET /orders/42, POST /orders, DELETE /orders/42. Its genius is riding HTTP's semantics for free: caching (GET), idempotency (PUT/DELETE), status codes, and universal tooling. Design notes that pay off:

- Nouns, not verbs (POST /orders, not /createOrder). Filtering/pagination via query params — and **always paginate lists** (cursor-based beats offset at scale; offset 1000000 makes databases cry).
- Return proper status codes: clients' retry logic is only as smart as your codes (4xx don't retry, 5xx retry with backoff, 429 back off).
- REST's weakness: fixed response shapes → over-fetching (mobile gets 40 fields, needs 4) and under-fetching (N+1 requests to assemble a screen).

## gRPC: typed calls between services

gRPC = **Protobuf** schemas + HTTP/2. You define services and messages in .proto files; codegen produces typed clients/servers in every language. Binary encoding is ~5–10× smaller than JSON, parsing is far cheaper, and streaming is built in. This is the modern default for **service-to-service** traffic inside a backend.

Costs: not browser-native (needs a gateway/proxy for web clients), payloads aren't human-readable, and the schema discipline it enforces is friction (that friction is the feature).

## GraphQL: queries from the client

Clients declare exactly the data they need in one request; the server resolves it across sources. Kills over-fetching and lets frontend teams iterate without backend deploys — its sweet spot is **many diverse clients over a complex data graph** (why Facebook built it).

Costs are real: server complexity (resolvers hide N+1 explosions — dataloader/batching is mandatory), caching is harder (everything is POST /graphql; HTTP caching semantics gone), and arbitrary client queries mean you must guard against pathological ones (depth/cost limits).

## Choosing + versioning

| Situation | Default |
|---|---|
| Public API | REST (ubiquity, tooling, caching) |
| Internal service-to-service | gRPC (types, perf) |
| Many client shapes on rich data | GraphQL (with guardrails) |

Versioning: prefer **additive, backward-compatible evolution** (new optional fields) over v2 URLs. When you must break, version explicitly and run both — and accept that deprecating a public API takes years, not sprints.

### Interview insight

"REST vs gRPC vs GraphQL?" is asked constantly. The winning shape: match each to a traffic pattern (public / internal / client-driven), name one concrete cost of each, and mention pagination + idempotency unprompted — those two show production scars.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Internal microservices exchange millions of typed calls/sec. Which choice best fits and why?',
              options: [
                'REST with JSON — human readable',
                'gRPC — Protobuf’s binary encoding and codegen’d types cut latency, bandwidth, and integration bugs between services',
                'GraphQL — flexible queries',
                'SOAP',
              ],
              answer: 1,
              explain: 'Between services you control, human-readability matters little and efficiency/type-safety matter a lot. gRPC is purpose-built for this; REST remains better for public surfaces.',
            },
            {
              q: 'Your mobile team complains each screen needs 5 REST calls and gets 10× the data it needs. Which technology directly targets this?',
              options: [
                'HTTP/2',
                'GraphQL — the client asks for exactly the fields and relations one screen needs, in one request',
                'gRPC streaming',
                'WebSockets',
              ],
              answer: 1,
              explain: 'Over-fetching + request fan-out is GraphQL’s founding problem. The trade: resolver complexity, N+1 risks, and harder caching on the server side.',
            },
            {
              q: 'Why is offset-based pagination (page=5000) a scaling hazard?',
              options: [
                'URLs get long',
                'The database must scan and discard all skipped rows — cost grows linearly with offset; cursor-based pagination seeks directly instead',
                'Browsers cap query params',
                'It breaks caching',
              ],
              answer: 1,
              explain: 'OFFSET 100000 reads 100000 rows to throw them away. A cursor (WHERE id > last_seen ORDER BY id) uses the index to start exactly where the previous page ended.',
            },
          ],
        },
      ],
    },
    {
      id: 'load-balancing',
      title: 'Load Balancing',
      minutes: 15,
      summary: 'Distributing traffic across servers — algorithms, health checks, and the L4/L7 split.',
      sections: [
        {
          kind: 'theory',
          body: `
## The first scaling move

One server can't handle your traffic (or you can't tolerate it dying). You add servers — and now something must decide where each request goes. The **load balancer** is that something, and it quietly becomes the most important component you own: it's the front door, the health authority, and the failover mechanism all at once.

## The algorithms

- **Round robin** — rotate through servers. Fine when servers and requests are uniform.
- **Least connections** — send to whoever has the fewest in-flight requests. Adapts to slow servers and uneven request costs automatically.
- **Weighted** variants — bigger boxes get proportionally more traffic. Weights encode *assumed* capacity; wrong weights actively hurt.
- **Consistent hashing on some key** — same client/session/tenant lands on the same server (good for connection reuse and local caches; see Module 8).
`,
        },
        {
          kind: 'interactive',
          component: 'load-balancer',
          title: 'Load Balancer Playground',
          caption: 'Server 1 is deliberately slow. Compare how each algorithm treats it, and click servers to simulate failures.',
        },
        {
          kind: 'theory',
          body: `
## Health checks: the load balancer's real power

The LB probes each server (an HTTP /healthz, or TCP connect) and stops routing to failures — **this is where your automatic failover actually lives**. Two design points teams get wrong:

- A health check should verify the server can *do work* (dependencies reachable), not just that the process accepts TCP. But make it too deep and a hiccup in one dependency marks your whole fleet unhealthy at once — taking you from degraded to down. Shallow-but-meaningful is the art.
- **Slow start / connection draining:** new servers should ramp traffic gradually (cold caches!), and deregistering servers should finish in-flight requests. Both are checkboxes in most cloud LBs that people forget until a deploy causes an error spike.

## L4 vs L7

- **L4 (transport)** balancers route TCP/UDP connections by IP/port. They can't see HTTP — but they're blazing fast and protocol-agnostic (databases, game servers, anything).
- **L7 (application)** balancers terminate HTTP: they can route /api/video/* to the video service, do TLS termination, retries, compression, and per-route policies. This is nginx/Envoy/ALB territory — and the foundation API gateways and service meshes build on.

Real architectures stack them: DNS → L4 → L7 → services.

### Common mistakes

- Session state on servers + naive balancing = logged-out users. Fix the state (externalize to Redis), don't fix the balancing (sticky sessions are a crutch that fights autoscaling).
- Forgetting the LB itself can die — real deployments run redundant pairs (or use the cloud's managed, inherently redundant LBs).

### Interview insight

Every design you draw starts with an LB — be ready for "what does it do exactly?" Strong answer: algorithm (+why), health checks as the failover mechanism, L4 vs L7 choice for this workload, and "it's managed/redundant, not a single box."
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'One server develops a slow disk and takes 5× longer per request. Which algorithm handles this best without configuration?',
              options: [
                'Round robin',
                'Least connections — the slow server accumulates in-flight requests, so it automatically receives fewer new ones',
                'Random',
                'Weighted round robin',
              ],
              answer: 1,
              explain: 'In-flight connection count is a live signal of server speed. Round robin keeps feeding the slow server equally; least-connections backs off automatically.',
            },
            {
              q: 'You need /video/* routed to the video service and /api/* to the API service, with TLS termination. What must the balancer be?',
              options: [
                'L4 — faster is better',
                'L7 — path-based routing and TLS termination require reading HTTP, which only an application-layer balancer does',
                'DNS round robin',
                'Any of these',
              ],
              answer: 1,
              explain: 'L4 sees only IPs and ports. Content-aware routing, header manipulation, retries, and TLS termination are L7 features.',
            },
            {
              q: 'After each deploy, error rates spike for ~30 seconds then recover. The LB health check passes instantly on new instances. Likely issue?',
              options: [
                'DNS caching',
                'New instances receive full traffic with cold caches/connection pools — you need slow-start ramping and/or a warmup phase before full weight',
                'TLS renegotiation',
                'The health check is too strict',
              ],
              answer: 1,
              explain: '“Healthy” ≠ “warmed up”. Cold JIT, empty local caches, and unopened DB connections make the first seconds slow/error-prone. Slow-start (gradual weight ramp) is the standard fix.',
            },
          ],
        },
      ],
    },
    {
      id: 'stateless-scaling',
      title: 'Stateless Services & Horizontal Scaling',
      minutes: 13,
      summary: 'The architectural decision that makes "just add more servers" actually work.',
      sections: [
        {
          kind: 'theory',
          body: `
## Vertical vs horizontal

**Vertical scaling** (bigger machine) is genuinely underrated: zero code changes, no distributed systems problems, and modern boxes go to hundreds of cores and terabytes of RAM. Its limits: a hard ceiling, super-linear cost near the top, and it's still one failure domain.

**Horizontal scaling** (more machines) has no ceiling and buys fault tolerance — but only if your services are built for it. The single property that decides whether it works: **statelessness**.

## What stateless really means

A stateless service keeps **nothing request-relevant in process memory between requests**. Session data, user uploads, job progress — all externalized (Redis, database, object storage). Any server can then handle any request, which unlocks everything:

- Load balancing needs no affinity tricks.
- Autoscaling: new instances are useful the second they boot.
- Deploys/crashes: kill any instance anytime; nothing is lost. Servers become **cattle, not pets**.

The moment one bit of state hides in one server's memory, all of this quietly breaks: the LB needs sticky sessions, scaling in loses data, deploys log users out.

## Where the state goes

State doesn't disappear — it moves to layers *designed* to hold it: sessions → Redis (or signed tokens like JWT — with the trade-off that server-side revocation gets harder); files → object storage; long work → job queues; caches → shared cache tier (or accept per-instance cache misses). The standard web architecture — stateless app tier, stateful data tier — is precisely "concentrate the hard problem where specialists solve it."

## Scaling honestly: the bottleneck moves

Doubling servers doesn't double throughput forever — the bottleneck relocates, usually to the database (20 servers × 50 connections = 1000 DB connections; hello connection poolers like PgBouncer). Amdahl's law in ops clothing: scaling the parallel part exposes the serial part. Every scaling story eventually arrives at the data layer, which is why Modules 4, 6, and 7 exist.

### Interview insight

When you say "we scale the app tier horizontally", the follow-ups are scripted: "where do sessions live?" (Redis/JWT), "what breaks first as you add servers?" (DB connections/QPS — pooling, replicas, caching). Preempt both and the interviewer relaxes visibly.
`,
        },
        {
          kind: 'takeaway',
          points: [
            'Statelessness is what makes horizontal scaling, autoscaling, and painless deploys possible — any server can serve any request.',
            'State is externalized, not eliminated: sessions to Redis/JWTs, files to object storage, work to queues.',
            'Scaling out moves the bottleneck — almost always to the database. Expect it and have the next move ready (pooling, replicas, caching).',
          ],
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Users get logged out whenever you deploy or autoscale. What is the architectural smell?',
              options: [
                'JWT expiry too short',
                'Sessions live in individual servers’ memory — state in the app tier. Externalize sessions (Redis) or use signed tokens',
                'The LB health check is broken',
                'Cookies are disabled',
              ],
              answer: 1,
              explain: 'In-memory sessions die with instances. Sticky sessions merely hide it (and break on scale-in anyway). Move the state out of the app tier.',
            },
            {
              q: 'You scale from 5 to 40 app servers and throughput barely improves while DB CPU pins at 100%. What happened?',
              options: [
                'The new servers are misconfigured',
                'The bottleneck moved: the app tier now generates more load than the single database can absorb — you scaled the wrong layer',
                'Docker overhead',
                'Network saturation',
              ],
              answer: 1,
              explain: 'Horizontal app scaling multiplies pressure on shared downstream systems. Next moves live in the data layer: caching, read replicas, pooling, and eventually sharding.',
            },
            {
              q: 'Why do JWTs make logout/revocation harder than server-side sessions?',
              options: [
                'JWTs are unencrypted',
                'A JWT is valid until expiry by construction — the server keeps no record to delete, so revocation needs a denylist or short expiries with refresh tokens',
                'Browsers cache them',
                'They don’t — logout is identical',
              ],
              answer: 1,
              explain: 'Statelessness cuts both ways: no session store to consult per request, but also no session store to delete from. Short-lived access tokens + refresh rotation is the common compromise.',
            },
          ],
        },
      ],
    },
    {
      id: 'rate-limiting',
      title: 'Rate Limiting & Backpressure',
      minutes: 14,
      summary: 'Protecting your system from overload — algorithms, placement, and saying no gracefully.',
      sections: [
        {
          kind: 'theory',
          body: `
## Why systems must say no

Every system has finite capacity. Without limits, one aggressive client, a buggy retry loop, or a scraper consumes everything and *everyone's* requests degrade. Rate limiting converts "everyone suffers" into "the over-consumer is told to slow down" — it's fairness enforcement and overload protection in one mechanism. It's also your first line against brute-force auth attacks and accidental self-DDoS from your own retry logic.

## The algorithms

- **Fixed window** — "100 req/min per key", counter resets each minute. Trivial (one Redis INCR + EXPIRE)… and famously allows 2× bursts straddling the boundary (100 at 0:59, 100 more at 1:01).
- **Sliding window** — count over a rolling window; fixes the boundary; slightly costlier.
- **Token bucket** — the production favorite. Tokens drip in at rate R up to capacity C; each request spends one. Allows **bursts up to C** while enforcing average R — matching real traffic, which is bursty by nature.
- **Leaky bucket** — requests drain at exactly fixed rate; smooths output completely (good when a downstream needs strictly paced traffic).
`,
        },
        {
          kind: 'interactive',
          component: 'rate-limiter',
          title: 'Token Bucket Simulator',
          caption: 'Tune capacity vs refill and fire bursts. Notice how capacity forgives bursts while refill rate caps the sustained average.',
        },
        {
          kind: 'theory',
          body: `
## Production realities

- **Placement:** limit at the edge (API gateway) so junk never reaches your services; distributed limiters share counters in Redis (with Lua for atomicity). Accept small inaccuracy for speed — a limiter that adds 10ms to every request is a self-inflicted wound.
- **Respond well:** 429 + Retry-After + rate-limit headers. Well-behaved clients back off exactly as much as you tell them to. Silently dropping requests trains clients to retry harder — the opposite of what you want.
- **Key choice matters:** per-API-key for B2B, per-user for products, per-IP only as a fallback (NATs share IPs; attackers rotate them).

## Backpressure: the deeper principle

Rate limiting is one instance of a universal law: **when a downstream can't keep up, the upstream must find out and slow down.** Bounded queues (that reject when full), TCP flow control, and 429s are all the same idea at different layers. The alternative — buffering unboundedly — turns overload into memory exhaustion and cascading collapse. A fast "no" beats a slow "maybe": **load shedding** (rejecting excess early, keeping the system healthy for what it accepts) is how mature systems survive traffic spikes. Graceful degradation is its gentler sibling: serve cached/simplified responses under stress instead of failing entirely.

### Interview insight

"Design a rate limiter" is a full interview question: pick token bucket, put counters in Redis (atomic via Lua), discuss the per-what key, the 429 contract, and fail-open vs fail-closed if Redis dies (usually fail-open for availability — say it explicitly, it shows judgment).
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A client sends 100 requests at 0:59 and 100 more at 1:01 under a "100/minute" fixed-window limiter. What happens?',
              options: [
                'The second batch is rejected',
                'All 200 pass — 200 requests in ~2 seconds, despite the "limit". The window-boundary flaw; sliding windows or token buckets fix it',
                'The limiter crashes',
                'Half of each batch passes',
              ],
              answer: 1,
              explain: 'Each batch lands in a different fixed window, both under 100. This burst-at-the-boundary problem is the standard argument for token bucket / sliding window.',
            },
            {
              q: 'Why do rejected requests need 429 + Retry-After rather than silent drops or generic 500s?',
              options: [
                'HTTP spec police',
                'Clients’ behavior is driven by your signals: 429 + Retry-After produces coordinated backoff; drops and 500s trigger aggressive retries that worsen the overload',
                'Monitoring tools require it',
                '429 is cheaper to serve',
              ],
              answer: 1,
              explain: 'A rate limiter is a communication protocol with clients. Clear signals recruit clients into load management; unclear ones recruit them into the attack.',
            },
            {
              q: 'Your Redis-backed rate limiter’s Redis cluster goes down. What should requests do?',
              options: [
                'Reject everything — safety first',
                'Usually fail open (allow traffic, alert loudly): temporarily unlimited traffic is less harmful than a total outage caused by your own protection layer',
                'Queue until Redis returns',
                'Switch to per-IP limits in the LB automatically',
              ],
              answer: 1,
              explain: 'The limiter exists to protect availability; letting it destroy availability inverts its purpose. (Fail-closed can be right for abuse-sensitive endpoints like login — stating the exception is the senior answer.)',
            },
          ],
        },
      ],
    },
    {
      id: 'idempotency-retries',
      title: 'Idempotency, Retries & Timeouts',
      minutes: 15,
      summary: 'The failure-handling trinity — how to retry safely in a world of ambiguous failures.',
      sections: [
        {
          kind: 'theory',
          body: `
## The ambiguity at the heart of distributed systems

You call the payment service. No response. Three possibilities: the request never arrived; it arrived and failed; **it arrived, succeeded, and the response was lost.** You cannot distinguish them. This tiny ambiguity is the root of an enormous amount of system design — because the obvious move (retry) just charged your customer twice in case #3.

## Idempotency: making retries safe

An operation is **idempotent** if doing it twice equals doing it once. Some operations are naturally so (set status='shipped', DELETE). The ones that aren't (charge $50, append item, send email) get *engineered* idempotency:

**Idempotency keys.** Client generates a unique key per logical operation and sends it with the request (and the *same* key on retries). Server checks: seen before → return the stored prior response; new → execute, store result keyed by it. Stripe's API works exactly this way, and every payment/order system needs the equivalent. Implementation detail that matters: the "check + execute + store" must itself be atomic (unique constraint on the key), or two concurrent retries race straight through the check.

## Retries: powerful, dangerous

Retries are how transient failures get absorbed — and how minor incidents become major ones. A degraded service serving 10K rps that clients retry 3× now faces 40K rps. **The retry storm.** Rules of civilization:

- **Exponential backoff with jitter.** Backoff spreads retries over time; jitter (randomization) prevents synchronized retry waves. Both, always.
- **Cap attempts** (2–3), and only retry retryable things (5xx/timeouts, not 4xx).
- **Retry budgets:** cap retries as a fraction of total traffic (e.g. 10%) so retries can never multiply load catastrophically.
- Beware **retry amplification** in call chains: 3 retries at each of 3 layers = up to 27 attempts at the bottom. Retry at *one* layer (usually the edge), not every layer.

## Timeouts: the deadline nobody sets

No timeout = a hung dependency holds your threads/connections forever = *your* service dies from *their* problem. Every network call needs a timeout. Set them from the callee's observed p99 (plus headroom), not vibes. Better: **deadline propagation** — the edge sets a total budget (say 2s) that flows down the call chain, so a request with 50ms left doesn't launch a 500ms subquery for a client that already gave up.

The trinity works as a unit: **timeouts** detect, **retries** recover, **idempotency** makes recovery safe. Remove any leg and the stool falls: no timeout → nothing to retry from; no retry → every blip is an error; no idempotency → retries cause duplicates.

### Interview insight

Interviewers probe this with "what if the call fails midway?" The complete answer names all three legs and where the idempotency key lives (client-generated, server-deduplicated, atomically). Mentioning retry budgets or deadline propagation is instant senior signal.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Client charges a card, times out, retries — customer charged twice. What is the correct systemic fix?',
              options: [
                'Never retry payments',
                'Client sends the same idempotency key on the retry; the server deduplicates (atomic check via unique constraint) and returns the original result',
                'Longer timeouts',
                'Queue all payments',
              ],
              answer: 1,
              explain: 'The timeout was ambiguous — the charge may have succeeded. Idempotency keys make the retry safe regardless of which of the three failure cases actually happened.',
            },
            {
              q: 'Why add jitter to exponential backoff?',
              options: [
                'It shortens average wait',
                'Without it, all clients that failed together retry together — synchronized waves that re-overwhelm the recovering service',
                'It is required by HTTP',
                'It helps logging',
              ],
              answer: 1,
              explain: 'Deterministic backoff synchronizes clients into pulses (1s… 2s… 4s… all at once). Randomization spreads the load so the service can actually recover.',
            },
            {
              q: 'Service A retries 3×, calls B which retries 3×, which calls C. C degrades briefly. How many attempts can C see per original request, and what’s the lesson?',
              options: [
                '3 — retries don’t compose',
                'Up to 9 — retry amplification through layers; retry at one layer only (typically the edge) and use retry budgets',
                '6 — they add',
                '27 — impossible to fix',
              ],
              answer: 1,
              explain: '3 attempts at A × 3 attempts at B each = 9 hits on C (with another layer it would be 27). Multiplicative amplification is why retry policy is an architectural decision, not a per-client default.',
            },
          ],
        },
      ],
    },
  ],
}
