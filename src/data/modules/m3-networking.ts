import type { Module } from '../types'

export const m3: Module = {
  id: 'networking',
  num: 3,
  title: 'Networking',
  icon: '🌐',
  color: '#a78bfa',
  tagline: 'How data moves between machines — the pipes every distributed system is built on.',
  lessons: [
    {
      id: 'how-internet-works',
      title: 'How the Internet Actually Works',
      minutes: 15,
      summary: 'Follow one request across layers, routers, and oceans.',
      sections: [
        {
          kind: 'theory',
          body: `
## Layers: the internet's greatest design decision

The internet works because responsibilities are split into **layers**, each solving one problem and trusting the layers beneath:

| Layer | Job | Examples |
|---|---|---|
| Application | What the data means | HTTP, DNS, gRPC |
| Transport | Reliable(ish) delivery between processes | TCP, UDP, QUIC |
| Network | Routing packets between machines | IP |
| Link/Physical | Moving frames over one hop | Ethernet, Wi-Fi, fiber |

Each layer **wraps** the one above like envelopes inside envelopes: your HTTP request rides inside TCP segments, inside IP packets, inside Ethernet frames. Routers in the middle only open the IP envelope — they neither know nor care what application data is inside. This separation is why you can invent a new protocol (QUIC!) without replacing a single router.

Two properties worth internalizing:

- **The network is dumb; the endpoints are smart.** IP just does best-effort packet forwarding — packets can be dropped, duplicated, or reordered. All the intelligence (reliability, ordering, congestion control) lives at the edges in TCP. This "end-to-end principle" is why the internet scaled.
- **Every hop is a queue.** Routers buffer packets; when buffers fill, they drop. Packet loss is not an anomaly — it's the congestion signal the whole system is built around.
`,
        },
        {
          kind: 'interactive',
          component: 'packet-journey',
          title: 'Journey of a Packet',
          caption: 'Step through what happens between hitting Enter and getting a response — encapsulation, hops, and reassembly.',
        },
        {
          kind: 'theory',
          body: `
## What this means for system design

- **Round trips are your currency.** Every request/response pays at least one RTT. Protocol designers obsess over "how many RTTs before first byte" — and so should you when chaining service calls.
- **Bandwidth vs latency**: bandwidth is how wide the pipe is; latency is how long the pipe is. You can buy more bandwidth; latency is bounded by distance and physics. Big file slow to a nearby user → bandwidth problem. Snappy API slow for Australian users → latency problem. The fixes are completely different.
- **Packet loss ≠ failure.** A few % loss is routine on mobile networks. TCP hides it (at a latency cost); protocols like QUIC handle it more gracefully. Systems that treat any loss as fatal are broken by design.

### Common mistake

Designing chat/gaming/streaming features assuming the network is reliable and fast. The network *will* drop, reorder, and delay. The classic list of wrong assumptions is literally titled "The Fallacies of Distributed Computing" — #1 is "the network is reliable."

### Interview insight

"What happens when you type a URL and press Enter?" remains a legendary interview question because it touches everything: DNS, TCP, TLS, HTTP, routing, rendering. Practice narrating it at increasing depth — a 1-minute version and a 10-minute version.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A router along the path handles your HTTPS request. Which layers does it actually process?',
              options: [
                'All of them, decrypting as needed',
                'Only up to the IP (network) layer — it forwards based on destination address and never sees your data',
                'TCP and below',
                'It depends on the router brand',
              ],
              answer: 1,
              explain: 'Routers open the IP envelope, look up the next hop, decrement TTL, and forward. TCP and TLS exist only at the endpoints — the end-to-end principle.',
            },
            {
              q: 'Users in Australia say your US-hosted API feels sluggish, though speed tests show high bandwidth. What’s wrong?',
              options: [
                'Their bandwidth is secretly low',
                'Latency: every request pays ~200ms of round trips regardless of bandwidth — you need edge presence or fewer round trips',
                'Australian ISPs block APIs',
                'TLS is slower in Australia',
              ],
              answer: 1,
              explain: 'Bandwidth and latency are independent. Distance dictates RTT; the fix is moving computation/data closer (CDN, regional deployment) or cutting the number of round trips per interaction.',
            },
            {
              q: 'Why was layering (each protocol wrapping the next) so important for the internet’s evolution?',
              options: [
                'It compresses data',
                'Layers can evolve independently — QUIC shipped globally without touching routers, because routers only read IP headers',
                'It makes packets smaller',
                'It was required by law',
              ],
              answer: 1,
              explain: 'Strict layering means innovation at one layer needs no changes elsewhere. HTTP/3 + QUIC replaced the transport layer for much of the web while the network layer stayed untouched.',
            },
          ],
        },
      ],
    },
    {
      id: 'tcp-udp',
      title: 'TCP, UDP & QUIC',
      minutes: 16,
      summary: 'Reliability is not free — handshakes, head-of-line blocking, and when to throw reliability away.',
      sections: [
        {
          kind: 'theory',
          body: `
## Two philosophies

**TCP** promises a reliable, ordered byte stream over an unreliable network. It numbers every byte, acknowledges receipt, retransmits losses, and paces itself via congestion control. Almost everything you use daily — HTTP, databases, SSH — rides on it.

**UDP** promises nothing. It's IP with port numbers: fire a datagram, maybe it arrives, maybe not, maybe twice, maybe out of order. In exchange: no handshake, no connection state, no forced ordering.

The key insight: **reliability has costs, and sometimes those costs are worse than the losses.** In a video call, a lost packet from 200ms ago is worthless — retransmitting it (as TCP would) just delays *fresh* audio behind stale audio. Games, voice, video, and DNS choose UDP and handle (or ignore) loss at the application level.

## What TCP actually costs

1. **Connection setup:** the 3-way handshake burns one RTT before any data. TLS adds more.
2. **Head-of-line blocking:** TCP delivers bytes *in order, no exceptions*. If packet #5 is lost, packets #6–#100 sit in the kernel buffer, invisible to your app, until #5 is retransmitted. One lost packet stalls the entire stream — even for data that has already arrived.
3. **Congestion control ramp-up:** connections start cautious (slow start) and probe for available bandwidth. Short connections never reach full speed — another reason to reuse connections.
`,
        },
        {
          kind: 'interactive',
          component: 'tcp-handshake',
          title: 'Handshake Latency Explorer',
          caption: 'Step through TCP, TCP+TLS 1.3, and QUIC connection setup. Count the round trips before the first byte of real data.',
        },
        {
          kind: 'theory',
          body: `
## QUIC: the modern synthesis

**QUIC** (the transport under HTTP/3) rebuilds TCP's ideas on top of UDP — in userspace, encrypted by default:

- Combines transport + TLS handshakes: **1 RTT** cold, **0 RTT** for resumed connections.
- **Independent streams**: one connection carries many streams, and a lost packet only stalls *its own* stream — head-of-line blocking solved at the transport level.
- **Connection migration**: connections survive switching from Wi-Fi to cellular (they're identified by connection ID, not IP/port 4-tuple).

## Practical system design rules

- **Reuse connections.** Connection pools to databases and keep-alive to services exist because handshakes and slow-start are expensive. Opening a fresh connection per request can double or triple effective latency.
- **Know your traffic**: request/response → TCP (or HTTP libraries that pool it). Real-time media → UDP-based (WebRTC). Public web at scale → HTTP/3 where possible, for the tail-latency wins on lossy mobile networks.
- Long-lived idle connections get silently killed by NATs and firewalls — that's why keepalives/heartbeats exist in every connection pool and websocket library.

### Interview insight

Classic: "Why does a video call use UDP when TCP is 'reliable'?" — because retransmitted stale audio is worse than a glitch; freshness beats completeness for real-time media. Also know why gRPC (HTTP/2) still suffers TCP head-of-line blocking, and what HTTP/3 fixes.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'In a TCP stream, packet #5 is lost but packets #6–20 arrive fine. What does your application see?',
              options: [
                'Bytes from #6–20 immediately, then #5 later',
                'Nothing until #5 is retransmitted and received — TCP delivers strictly in order (head-of-line blocking)',
                'An error',
                'Duplicate data',
              ],
              answer: 1,
              explain: 'TCP guarantees ordered delivery, so arrived-but-out-of-order data waits in the kernel. This is transport-level head-of-line blocking — the problem QUIC’s independent streams solve.',
            },
            {
              q: 'Why do multiplayer games send player positions over UDP?',
              options: [
                'UDP is more secure',
                'A retransmitted 300ms-old position is useless — better to drop it and send the current one; TCP would force the stale delivery',
                'TCP costs money',
                'UDP packets are larger',
              ],
              answer: 1,
              explain: 'For real-time state, freshness beats reliability. The next update supersedes the lost one anyway. TCP’s in-order retransmission would add lag exactly when the network is struggling.',
            },
            {
              q: 'Your service opens a new TCP+TLS connection to a dependency for every request. What overhead does each request pay?',
              options: [
                'None if the server is fast',
                '~2 RTTs of handshakes plus congestion-control slow start — connection pooling eliminates almost all of it',
                'Only extra CPU',
                'One DNS lookup',
              ],
              answer: 1,
              explain: 'TCP handshake (1 RTT) + TLS 1.3 (1 RTT) before the first byte, and a cold congestion window afterwards. This is why every serious client library pools and reuses connections.',
            },
          ],
        },
      ],
    },
    {
      id: 'dns',
      title: 'DNS: The Internet’s Phone Book',
      minutes: 12,
      summary: 'Hierarchical resolution, TTLs, and why DNS is a load-balancing and failover tool.',
      sections: [
        {
          kind: 'theory',
          body: `
## What DNS is

DNS translates names (api.example.com) into IP addresses. It's a **globally distributed, heavily cached, eventually consistent database** — arguably the largest one ever built — and its architecture is a masterclass in scaling reads: hierarchy + delegation + caching with TTLs.

Nobody owns the whole thing. The **root** servers know who runs each TLD (.com, .org). TLD servers know who runs each domain. Your domain's **authoritative** servers hold the actual records. Recursive **resolvers** (your ISP's, or 8.8.8.8) walk this chain on your behalf — and cache aggressively at every step.
`,
        },
        {
          kind: 'interactive',
          component: 'dns-resolver',
          title: 'DNS Resolution, Step by Step',
          caption: 'Walk a cold lookup through the full chain — and see why caches make the common case nearly free.',
        },
        {
          kind: 'theory',
          body: `
## Records you'll actually use

- **A / AAAA** — name → IPv4/IPv6 address.
- **CNAME** — name → another name (www → apex, app → CDN hostname).
- **NS** — who is authoritative for this zone.
- **MX / TXT** — mail routing; verification and policies (SPF/DKIM).

## DNS as a system design tool

- **TTL is a consistency dial.** A 24h TTL means resolvers may serve the old IP for a day after you change it. Before migrations, teams drop TTL to 60s in advance — a real change-management technique.
- **DNS load balancing:** return multiple IPs or different answers per query (round robin). Crude — DNS can't see server health or load, and caches disobey you — but it's the only way to balance across *entire datacenters* before any of your infrastructure is reached.
- **GeoDNS:** answer with the nearest region's IP based on resolver location. This is step one of how CDNs and multi-region apps route users.
- **Failover reality check:** "we'll just flip DNS if the region dies" is limited by TTLs and by resolvers that ignore them. Real failover plans measure how long the tail of clients keeps hitting the dead IP.

### Common mistakes

- Setting long TTLs on records you might need to change in an emergency.
- Forgetting that server-side services cache DNS too (JVMs famously cached forever by default) — your service can keep calling a dead IP long after you "fixed DNS".

### Interview insight

DNS shows up as the first step of "what happens when you type a URL", and as a failover/geo-routing tool in multi-region designs. Knowing that TTL bounds your failover time is the detail that lands.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'You change your API’s A record to a new IP, TTL was 24 hours. What happens over the next day?',
              options: [
                'All traffic moves instantly',
                'Resolvers worldwide keep serving the old IP until their cached record expires — traffic shifts gradually over up to 24h',
                'DNS pushes updates to all resolvers',
                'The old IP is blocked',
              ],
              answer: 1,
              explain: 'DNS is pull-based and cached. TTL is your propagation bound (and some resolvers stretch it). This is why you lower TTL before planned migrations.',
            },
            {
              q: 'Why is round-robin DNS a crude form of load balancing?',
              options: [
                'It only works with IPv6',
                'It can’t see server health or current load, and caching means clients stick to one IP — a dead server keeps receiving traffic',
                'It requires expensive hardware',
                'It doubles latency',
              ],
              answer: 1,
              explain: 'DNS answers are static and cached; there’s no health checking or feedback loop. It’s useful for coarse geo/datacenter distribution, with real load balancers behind it.',
            },
            {
              q: 'Why is a cold DNS lookup rare in practice?',
              options: [
                'Root servers are extremely fast',
                'Caching at every layer — browser, OS, and shared recursive resolvers — means popular names are almost always answered from cache',
                'Browsers skip DNS for known sites',
                'ISPs preload all domains',
              ],
              answer: 1,
              explain: 'A shared resolver serving millions of users has hot names permanently cached. Hierarchy + TTL caching is what lets ~thousands of authoritative servers serve the whole planet.',
            },
          ],
        },
      ],
    },
    {
      id: 'http-https',
      title: 'HTTP: 1.1 → 2 → 3, and HTTPS',
      minutes: 15,
      summary: 'The web’s protocol and its 30-year battle against latency.',
      sections: [
        {
          kind: 'theory',
          body: `
## HTTP's simple core

HTTP is a request/response protocol: method + path + headers (+ body) in, status + headers + body out. It is **stateless by design** — each request stands alone, which is precisely what makes horizontal scaling trivial: any server can answer any request. (State comes back via cookies/tokens, but the *protocol* stays stateless.)

The methods encode intent, and two properties matter more than the names: **safe** (GET doesn't change anything → cacheable, retryable, prefetchable) and **idempotent** (PUT/DELETE can be retried without double effects; POST cannot — which is why payment APIs need idempotency keys, covered in the Backend module).

## The evolution is a latency story

**HTTP/1.1**: one request at a time per TCP connection. A page with 50 assets → browsers opened ~6 parallel connections per host and *still* queued. Head-of-line blocking at the application layer. Workarounds became folklore: sprite sheets, bundling, domain sharding.

**HTTP/2**: multiplexes many concurrent streams over **one** TCP connection, with binary framing and header compression. Application-level HOL blocking solved… but all streams still share one TCP stream, so a single lost packet stalls *every* stream (transport-level HOL blocking). One layer down, same enemy.

**HTTP/3**: runs on QUIC (UDP). Streams are independent at the transport level — loss on one stream doesn't stall others. Plus 0–1 RTT setup and connection migration. On lossy mobile networks, tail latency improves dramatically.

## HTTPS in four sentences

TLS gives you **confidentiality** (encryption), **integrity** (no tampering), and **authentication** (certificates prove the server is who it claims, via the CA chain of trust). The handshake uses asymmetric crypto to establish a shared symmetric key; bulk data then uses fast symmetric encryption. TLS 1.3 cut the handshake to 1 RTT and removed obsolete ciphers. Everything is HTTPS now; design as if plaintext HTTP doesn't exist.

## Design guidance

- **Caching is HTTP's superpower**: Cache-Control, ETag/If-None-Match, and immutable content-hashed asset URLs. The fastest request is the one the browser never sends.
- Status code discipline matters more than people think: 4xx = client's fault (don't retry blindly), 5xx = server's fault (retry with backoff), 429 = slow down. Automated clients behave exactly as well as your status codes let them.

### Interview insight

"Why is HTTP being stateless important for scaling?" → any server can serve any request; load balancers stay simple; servers are disposable. And know the one-line difference between HTTP/2 and HTTP/3: *where* head-of-line blocking was killed.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'HTTP/2 multiplexes streams over one TCP connection. What problem remained that HTTP/3 fixed?',
              options: [
                'Header compression was missing',
                'A single lost TCP packet stalled ALL streams (transport-level head-of-line blocking); QUIC gives each stream independent loss recovery',
                'HTTP/2 couldn’t use TLS',
                'Server push was mandatory',
              ],
              answer: 1,
              explain: 'HTTP/2 fixed HOL blocking at the HTTP layer but inherited TCP’s ordered-stream constraint underneath. QUIC moves streams into the transport, isolating loss per stream.',
            },
            {
              q: 'Why must a payments endpoint NOT be a plain retried POST?',
              options: [
                'POST is too slow for payments',
                'POST is not idempotent — a retry after an ambiguous timeout could charge the customer twice',
                'Banks require PUT',
                'POST bodies are unencrypted',
              ],
              answer: 1,
              explain: 'If the client times out, it can’t know whether the charge happened. Safe retries require idempotency — typically an idempotency key the server deduplicates on.',
            },
            {
              q: 'What does the certificate in HTTPS actually prove?',
              options: [
                'The connection is fast',
                'That the server controls the domain, as attested by a certificate authority your device already trusts',
                'The server has no vulnerabilities',
                'The content is legal',
              ],
              answer: 1,
              explain: 'Encryption without authentication would still allow man-in-the-middle attacks. The CA chain of trust is what binds the key you’re encrypting to, to the domain you intended to reach.',
            },
          ],
        },
      ],
    },
    {
      id: 'realtime',
      title: 'Real-Time: Polling, SSE & WebSockets',
      minutes: 13,
      summary: 'Getting data to clients the moment it changes — four patterns and their costs.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem HTTP didn't solve

HTTP is client-initiated: servers can't say anything until asked. But chat messages, live scores, collaborative editing, and dashboards need **server → client push**. Four patterns evolved, each trading complexity against latency and efficiency:

**1. Short polling.** Client asks "anything new?" every N seconds. Trivially simple, works everywhere. Costs: average latency N/2, and at scale it's brutal — 100K clients polling every 5s = 20K req/s of mostly "no". Fine for slow-changing data (a dashboard refreshing each minute).

**2. Long polling.** Client asks; the server *holds the request open* until data exists (or a ~30s timeout), then responds; client immediately re-asks. Near-instant delivery using plain HTTP. Costs: connection churn, and each held request occupies server resources. This was the workhorse of pre-WebSocket chat.

**3. Server-Sent Events (SSE).** One long-lived HTTP response the server keeps appending events to. Native browser support (EventSource) with **automatic reconnection** built in. One direction only: server → client. Perfect for feeds, notifications, and AI token streaming — it's what most LLM chat UIs use.

**4. WebSockets.** A real **bidirectional** persistent connection, established by upgrading an HTTP request. Lowest latency, full duplex, per-message framing. The cost is architectural, not per-message:

- Your servers become **stateful** — each holds specific clients' connections. Deploys/restarts disconnect everyone at once (thundering-herd reconnects follow).
- Load balancers must support long-lived connections; scale-out needs a **pub/sub backplane** (e.g. Redis) so a message arriving at server A reaches a client connected to server B.
- You must implement heartbeats, because NATs and proxies silently kill idle connections.

## Choosing

| Need | Choice |
|---|---|
| Updates every minute-ish | Short polling |
| Server→client stream, simple ops | SSE |
| True bidirectional (chat, games, collab editing) | WebSockets |
| Just works everywhere, minimal infra | Long polling as fallback |

### Interview insight

In any chat/notification design: name the options, pick WebSockets or SSE deliberately, and *immediately* mention the scaling consequence — session registry or pub/sub layer for cross-server delivery, plus reconnect storms as a failure mode. That second sentence is what separates levels.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: '100,000 clients need near-instant notifications, server→client only. Best-fit primitive?',
              options: [
                'Short polling every second',
                'SSE — one long-lived connection per client, automatic reconnects, no bidirectional complexity needed',
                'WebSockets, always',
                'Email',
              ],
              answer: 1,
              explain: 'If you don’t need client→server push on the same channel, SSE gives you push with plain HTTP semantics and built-in reconnection — meaningfully less operational surface than WebSockets.',
            },
            {
              q: 'You deploy a new version of your WebSocket chat servers. What operational event should you expect?',
              options: [
                'Nothing unusual',
                'Every connected client disconnects and reconnects at once — a thundering herd your connection/auth path must absorb',
                'Messages get duplicated',
                'The LB converts connections to HTTP/2',
              ],
              answer: 1,
              explain: 'Stateful long-lived connections die with their server. Rolling deploys, jittered reconnect backoff, and connection draining exist to soften this.',
            },
            {
              q: 'User A is connected to chat server 1; user B to server 3. How does A’s message reach B?',
              options: [
                'It can’t — they must share a server',
                'Via a backplane: server 1 publishes to Redis pub/sub (or a session registry routes it), and server 3 delivers to B’s socket',
                'The load balancer forwards it',
                'B polls server 1',
              ],
              answer: 1,
              explain: 'Once you have >1 stateful server, you need cross-server message routing — pub/sub broadcast or a user→server registry. This is the core of every chat system design.',
            },
          ],
        },
      ],
    },
  ],
}
