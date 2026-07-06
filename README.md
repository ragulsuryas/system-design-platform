# ⬡ SystemCraft — Interactive System Design Academy

A complete interactive learning platform that teaches system design from computer fundamentals to planet-scale architectures — through deep theory, live simulations, quizzes, progress tracking, and an architecture playground.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build (type-checked)
```

## What's inside

**12 modules · 51 lessons · ~13 hours of content · 24 interactive labs**

1. **Computer Fundamentals** — how code runs, latency numbers, concurrency
2. **Operating Systems** — processes/threads, CPU scheduling, virtual memory, I/O & fsync
3. **Networking** — packet journey, TCP/UDP/QUIC, DNS, HTTP 1.1→3, real-time (WS/SSE)
4. **Databases** — ACID, B-tree indexes, replication, sharding, NoSQL, isolation levels
5. **Backend Engineering** — API design, load balancing, statelessness, rate limiting, idempotency
6. **Caching** — eviction policies, invalidation patterns, CDNs, stampedes & hot keys
7. **Message Queues & Streaming** — queue dynamics, Kafka, delivery semantics
8. **Distributed Systems** — CAP/PACELC, consistent hashing, Raft consensus, clocks, resilience
9. **Cloud & Infrastructure** — regions/AZs, autoscaling, serverless, observability
10. **Containers & Kubernetes** — namespaces/cgroups, reconciliation, service mesh
11. **Design Patterns & Interview Toolkit** — interview framework, napkin math, CQRS/event sourcing/sagas
12. **Case Studies** — URL shortener, WhatsApp, YouTube, Twitter, Uber, Netflix (clickable architecture diagrams)

Every lesson covers: what it is, why it exists, how it works internally, trade-offs, common mistakes, real-world applications, and interview insights — with a quiz (explanations for every answer) and, for most topics, a purpose-built live simulation.

### Interactive labs

CPU scheduler Gantt races · latency-scale explorer · TCP/TLS/QUIC handshake stepper · DNS resolution walker · load balancer with failure injection · LRU/LFU/FIFO cache sim on Zipf traffic · token-bucket rate limiter · sync/async replication with leader kills · sharding strategy visualizer · consistent-hash ring · index-vs-scan race · queue backlog dynamics · CAP partition playground · Raft leader election · circuit breaker state machine · Kubernetes reconciliation sandbox · capacity calculator · six clickable case-study architecture diagrams.

### 🎛️ Architecture Playground

Design your own system: drag components (LB, services, caches, DBs, queues, CDN…) onto a canvas, wire them together, and run live traffic through the graph. Scale instances, inject failures, watch utilization/error/latency respond, get single-point-of-failure detection — and beat 5 built-in challenges ("serve 5K RPS with ≤2 DB instances", "kill-proof it", …). Designs persist in localStorage.

## Stack

React 18 + TypeScript + Vite, react-router, marked. No UI framework — hand-rolled design system in `src/styles.css`. All simulations are dependency-free SVG + requestAnimationFrame. Progress and playground state persist in localStorage.

```
src/
  data/modules/     # curriculum content (one file per module)
  interactives/     # 19 simulation components + registry
  playground/       # traffic-flow engine + canvas UI
  pages/            # dashboard, module, lesson
  components/       # sidebar, quiz engine
  state/            # progress store (localStorage)
```
