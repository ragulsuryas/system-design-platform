import type { Module } from '../types'

export const m1: Module = {
  id: 'foundations',
  num: 1,
  title: 'Computer Fundamentals',
  icon: '🧠',
  color: '#7c8cff',
  tagline: 'How machines actually execute your code — the physics under every system.',
  lessons: [
    {
      id: 'how-code-runs',
      title: 'What Happens When Code Runs',
      minutes: 12,
      summary: 'CPU, RAM, instructions — the mental model everything else builds on.',
      sections: [
        {
          kind: 'theory',
          body: `
## Why start here?

Every system design decision — caching, sharding, async processing — is ultimately about working around **physical limits of computers**: how fast a CPU can compute, how fast memory can be read, how fast bytes move over a wire. If you understand the machine, the "rules" of system design stop being folklore and become obvious consequences.

## The three players

A running program involves three main characters:

- **CPU** — executes instructions, one basic operation at a time (add, compare, load, store). A modern core runs ~3 billion cycles per second and can retire several instructions per cycle.
- **RAM (main memory)** — the working space. Every variable, object, and buffer your program touches lives here. Fast, but *volatile*: power off, data gone.
- **Disk (SSD/HDD)** — durable storage. Survives restarts, but thousands to millions of times slower than the CPU.

## From source code to execution

1. Your source code is compiled (or interpreted/JIT-compiled) into **machine instructions**.
2. The OS loads the program into RAM as a **process** — code, stack, heap.
3. The CPU runs a relentless loop: **fetch** the next instruction, **decode** it, **execute** it, repeat — billions of times per second.

The key asymmetry: the CPU is *starved*. It can execute an instruction in ~0.3 nanoseconds, but fetching data from RAM takes ~100ns. **The CPU spends most of its life waiting for data.** This single fact explains why caches exist at every layer of computing.

## Why it matters for system design

When a web request "takes 200ms", almost none of that is computation. It's waiting: for the disk, for the network, for a database on another machine. System design is largely the art of **arranging waits** — avoiding them (caching), overlapping them (concurrency), or moving them off the critical path (async processing).

### Common beginner mistake

Assuming "the server is slow, so we need a faster CPU". In real systems, the CPU is rarely the bottleneck for typical web workloads — I/O is. Profile before you scale.

### Interview insight

Interviewers love asking "where does the time go in this request?" Being able to decompose latency into CPU vs memory vs disk vs network — and knowing the rough magnitude of each — instantly signals seniority.
`,
        },
        {
          kind: 'takeaway',
          points: [
            'A CPU executes billions of simple instructions per second but waits ~100ns for each RAM access — it is usually starved for data, not compute.',
            'RAM is fast but volatile; disk is durable but slow. Every storage decision trades speed against durability.',
            'In web systems, most latency is waiting on I/O, not computing. System design is the art of avoiding, hiding, or deferring waits.',
          ],
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A typical web request takes 200ms. Where does most of that time usually go?',
              options: [
                'CPU computation in the application code',
                'Waiting on I/O: network hops, disk reads, database queries',
                'Compiling the code before execution',
                'Rendering HTML templates',
              ],
              answer: 1,
              explain: 'Web workloads are overwhelmingly I/O-bound. A CPU does ~600 million cycles in 200ms — the request is almost entirely waiting on network and storage, which is why caching and async design matter so much.',
            },
            {
              q: 'Why does data in RAM disappear when a server crashes?',
              options: [
                'The OS deletes it for security',
                'RAM is volatile — it needs power to hold data',
                'RAM is too small to persist anything',
                'It doesn’t — RAM survives restarts',
              ],
              answer: 1,
              explain: 'RAM is volatile memory. This is exactly why databases must write to disk (or replicate to other machines) before confirming a write — anything only in RAM can vanish.',
            },
            {
              q: 'Which is the correct speed ordering, fastest to slowest?',
              options: [
                'RAM → CPU cache → SSD → network round trip across continents',
                'CPU cache → RAM → SSD → cross-continent network round trip',
                'SSD → RAM → CPU cache → network',
                'They are all within 10× of each other',
              ],
              answer: 1,
              explain: 'CPU cache (~1ns) → RAM (~100ns) → SSD (~100µs) → intercontinental round trip (~150ms). Each step is orders of magnitude slower — the ratios span 8 orders of magnitude.',
            },
          ],
        },
      ],
    },
    {
      id: 'latency-numbers',
      title: 'The Latency Numbers That Rule Everything',
      minutes: 15,
      summary: 'Interactive tour of the latency hierarchy — the numbers every engineer should feel in their bones.',
      sections: [
        {
          kind: 'theory',
          body: `
## Why these numbers exist

In 2010, Jeff Dean (Google) published a list of "Latency Numbers Every Programmer Should Know". They've been updated over the years, but the *ratios* — which are what matter — have stayed remarkably stable. These ratios are the physics of system design: they decide when caching is worth it, when a network hop is affordable, and why databases are built the way they are.

## The hierarchy

Think in **orders of magnitude**, not exact values:

| Operation | Time | Mental bucket |
|---|---|---|
| L1 cache hit | ~1 ns | free |
| RAM access | ~100 ns | cheap |
| SSD random read | ~16 µs | noticeable |
| Datacenter round trip | ~500 µs | a real cost |
| HDD seek | ~2 ms | expensive |
| Cross-continent round trip | ~150 ms | very expensive |

Three consequences worth internalizing:

1. **RAM is ~100,000× faster than a cross-datacenter hop.** This is why in-memory caches (Redis, Memcached) are transformative: replacing a DB query with a cache hit can remove 99% of a request's latency.
2. **Sequential beats random, everywhere.** Reading 1MB sequentially from disk is faster than doing a handful of random seeks. Databases exploit this constantly — write-ahead logs, LSM trees, and Kafka are all "turn random writes into sequential ones" machines.
3. **The speed of light is a hard floor.** A photon takes ~40ms one-way from New York to Paris in fiber. No engineering removes that. The only fix is moving data closer to users — which is the entire reason CDNs and multi-region deployments exist.
`,
        },
        {
          kind: 'interactive',
          component: 'latency-explorer',
          title: 'Latency Explorer',
          caption: 'Click operations to compare them. The "humanized" scale (1ns = 1 second) is the fastest way to make these ratios stick.',
        },
        {
          kind: 'theory',
          body: `
## Using the numbers in practice

**Back-of-envelope reasoning.** A page load that needs 30 sequential database queries at 1ms each has a 30ms floor before any other work. Batch them into 2 queries and you've saved 28ms without touching hardware. Counting round trips is the highest-leverage performance skill.

**The N+1 query problem** is this lesson in disguise: fetching a list of 100 items, then making one query per item, turns 1 round trip into 101. ORMs make this mistake easy to write and latency numbers make it easy to see why it hurts.

### Common mistakes

- Treating all "fast" things as equal: a Redis hit (~0.5ms including network) is still ~5,000× slower than reading local RAM. In ultra-hot paths, even a cache server is too slow — hence in-process caches.
- Optimizing computation when the request spends 95% of its time in I/O waits.

### Interview insight

You don't need exact numbers — you need ratios. Saying "a datacenter round trip is roughly 100× slower than an SSD read, so I'd batch these calls" is exactly the reasoning interviews reward.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A service makes 20 sequential calls to another service in the same datacenter (~0.5ms each). Roughly what latency floor does this add?',
              options: ['0.5 ms', '2 ms', '10 ms', '100 ms'],
              answer: 2,
              explain: '20 × 0.5ms = 10ms minimum, purely from network round trips, before any actual work. Batching or parallelizing calls is often the single biggest latency win.',
            },
            {
              q: 'Why do CDNs exist, fundamentally?',
              options: [
                'Origin servers cannot store large files',
                'The speed of light makes cross-continent round trips ~150ms — data must physically move closer to users',
                'HTTP requires edge servers',
                'They are cheaper than S3',
              ],
              answer: 1,
              explain: 'No amount of engineering makes light travel faster. If your users are in Sydney and your server is in Virginia, every request pays ~200ms unless the content is physically cached near Sydney.',
            },
            {
              q: 'Why are sequential disk writes so much faster than random writes?',
              options: [
                'The OS compresses sequential data',
                'No seeking/jumping between positions — the device streams data continuously, which is why databases use append-only logs',
                'Sequential writes skip the filesystem',
                'They are not — it is a myth',
              ],
              answer: 1,
              explain: 'Random access pays a positioning cost each time (physical head movement on HDDs; read-modify-write cycles on SSDs). Append-only structures (WALs, LSM trees, Kafka logs) exist precisely to convert random writes into sequential ones.',
            },
          ],
        },
      ],
    },
    {
      id: 'concurrency-parallelism',
      title: 'Concurrency vs Parallelism',
      minutes: 14,
      summary: 'Dealing with many things at once vs doing many things at once — and why servers can handle thousands of connections.',
      sections: [
        {
          kind: 'theory',
          body: `
## Two words people mix up

- **Concurrency** = *structuring* a program to make progress on multiple tasks in overlapping time periods. One barista juggling five orders.
- **Parallelism** = literally executing multiple tasks at the same instant on multiple CPU cores. Five baristas.

A single-core machine can be highly concurrent (interleaving tasks) but never parallel. This distinction matters because **web servers are concurrency machines, not parallelism machines**: a request spends ~99% of its time waiting on I/O, so one core can happily serve hundreds of requests by working on request B while request A waits for the database.

## The three server models

**1. Thread per request (classic Java, Ruby).** Each connection gets an OS thread. Simple mental model, but threads cost ~1MB of stack each and context switches burn CPU. 10,000 connections = 10GB of stacks. This ceiling was called the **C10K problem**.

**2. Event loop (Node.js, Nginx, Redis).** One thread, an event loop, and non-blocking I/O. Instead of a thread blocking on a read, the runtime registers a callback and moves on. One thread can juggle tens of thousands of connections — because it never sleeps on any one of them. The catch: any *CPU-heavy* work blocks everyone (the classic "don't block the event loop").

**3. Lightweight threads (Go goroutines, Java virtual threads, Erlang processes).** The runtime multiplexes millions of cheap (~KB) user-space threads onto a few OS threads. You write simple blocking-style code; the runtime does event-loop magic underneath. This is why Go became a systems-language darling.

## The dark side: shared state

Once two threads touch the same data, you enter race-condition territory. The classic bug: two threads read balance=100, both add 50, both write 150 — one update lost. Fixes: **locks** (correct but can deadlock and serialize), **atomic operations**, or the architectural fix — **don't share mutable state at all** (message passing, immutable data, or pushing shared state into a database that handles concurrency for you).

That last option is exactly what stateless web architecture does: every app server is a share-nothing worker, and all contention is delegated to the database layer. This is not laziness — it's one of the most successful concurrency strategies ever deployed.

### Interview insight

"How does Node handle 10K connections with one thread?" is a classic screen. The answer: non-blocking I/O + event loop; the thread never waits on any single connection. Follow-up trap: "when is that model bad?" — CPU-bound work (image processing, crypto), which starves the loop.
`,
        },
        {
          kind: 'takeaway',
          points: [
            'Concurrency is juggling many tasks; parallelism is multiple cores executing simultaneously. Web servers mostly need the former because requests are I/O-bound.',
            'Thread-per-request is simple but memory-heavy; event loops scale connections but hate CPU-bound work; lightweight threads (Go) give you both.',
            'Shared mutable state is where concurrency bugs live. Stateless services push that problem to the database — a deliberate, powerful pattern.',
          ],
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A Node.js API endpoint starts doing heavy image resizing in-process. What happens?',
              options: [
                'Nothing — Node spawns threads automatically',
                'Only that request slows down',
                'The event loop blocks: ALL other requests stall until the resize finishes',
                'Node rejects CPU-heavy code',
              ],
              answer: 2,
              explain: 'The event loop is one thread. While it crunches pixels it cannot process any other callbacks, so every connection freezes. CPU-heavy work belongs in worker threads or a separate service/queue.',
            },
            {
              q: 'Two threads concurrently execute read-increment-write on a shared counter without locks. What is the risk?',
              options: [
                'Deadlock',
                'A lost update: both read the same value and one increment disappears',
                'The program crashes',
                'Nothing — increments are always atomic',
              ],
              answer: 1,
              explain: 'This is the textbook race condition. Read-modify-write is three steps; interleaving them loses updates. Fixes: atomic instructions, locks, or serializing through a single writer.',
            },
            {
              q: 'Why can one server core handle hundreds of simultaneous web requests?',
              options: [
                'Modern cores are just that fast',
                'Requests spend ~99% of their time waiting on I/O, so the core interleaves work on many requests',
                'The OS parallelizes them secretly',
                'It cannot — you need one core per request',
              ],
              answer: 1,
              explain: 'Since each request is mostly waiting (DB, network), the CPU can service request B during request A’s waits. This is concurrency without parallelism — and it is the foundation of all server scaling.',
            },
          ],
        },
      ],
    },
  ],
}
