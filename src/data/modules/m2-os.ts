import type { Module } from '../types'

export const m2: Module = {
  id: 'operating-systems',
  num: 2,
  title: 'Operating Systems',
  icon: '⚙️',
  color: '#22d3ee',
  tagline: 'Processes, scheduling, memory, and I/O — the layer your services actually run on.',
  lessons: [
    {
      id: 'processes-threads',
      title: 'Processes & Threads',
      minutes: 13,
      summary: 'The units of execution, what isolation costs, and why context switches matter.',
      sections: [
        {
          kind: 'theory',
          body: `
## What they are

A **process** is a running program with its own private universe: its own virtual address space, file descriptors, and at least one thread. Processes are *isolated* — one crashing cannot corrupt another's memory. That isolation is enforced by hardware (the MMU) and is the foundation of all multi-tenant computing, from your laptop to containers.

A **thread** is an execution stream *inside* a process. Threads in the same process share the heap and globals but each has its own stack. Sharing makes communication trivial (just read the same variable) and dangerous (race conditions) at the same time.

## Why both exist

- Processes when you want **isolation**: browsers run each tab as a process so one crashed tab doesn't kill the browser; nginx runs worker processes; Chrome pays the memory cost happily for the safety.
- Threads when you want **cheap cooperation**: a web server handling requests that share a connection pool and an in-process cache.

Creating a process is expensive (new address space); creating a thread is cheaper; creating a goroutine/virtual thread is nearly free (a few KB). This cost ladder shapes server architecture.

## Context switches: the hidden tax

A CPU core runs one thread at a time. To switch, the kernel saves registers, swaps the memory context, and loads another thread — roughly 1–10µs of direct cost. The *indirect* cost is worse: the new thread finds the CPU caches full of the old thread's data, so it runs slow for a while. A server thrashing between thousands of runnable threads can spend a double-digit percentage of CPU purely on switching. This is why event loops and lightweight threads won: fewer OS threads, fewer switches.

## Inter-process communication (IPC)

Isolated processes still need to talk: **pipes** (shell |), **sockets** (including localhost networking — how your app talks to a local Redis), **shared memory** (fastest, scariest), and **signals** (SIGTERM asks a process to shut down; SIGKILL doesn't ask). Kubernetes gracefully stopping a pod = SIGTERM, wait for grace period, then SIGKILL — knowing this is exactly what makes graceful shutdown handlers make sense.

### Interview insight

"Process vs thread?" is a warm-up everywhere. The senior answer covers isolation vs sharing, relative creation cost, and *when you'd choose each* — plus the modern footnote that containers are processes with kernel-enforced isolation (namespaces + cgroups), not mini-VMs.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Chrome runs each tab as a separate process rather than a thread. Why?',
              options: [
                'Processes are faster than threads',
                'Isolation: a crashing or compromised tab cannot corrupt other tabs’ memory',
                'Threads cannot render web pages',
                'To use more RAM',
              ],
              answer: 1,
              explain: 'Process isolation is hardware-enforced. A tab crash (or exploit) is contained. The cost is higher memory usage — a classic isolation-vs-efficiency trade-off.',
            },
            {
              q: 'What is the biggest hidden cost of frequent context switching?',
              options: [
                'Disk usage',
                'CPU caches keep getting invalidated, so every thread runs "cold" after a switch',
                'Threads may be lost',
                'Network bandwidth',
              ],
              answer: 1,
              explain: 'The register save/restore is microseconds, but losing warm L1/L2 cache contents makes subsequent execution far slower. Systems minimize switches by using fewer, busier threads.',
            },
            {
              q: 'Kubernetes stops your pod. What does the OS-level sequence look like?',
              options: [
                'SIGKILL immediately',
                'SIGTERM (please shut down), a grace period, then SIGKILL if still alive',
                'The kernel deletes the container image',
                'The process gets SIGSTOP forever',
              ],
              answer: 1,
              explain: 'SIGTERM is catchable — your app should finish in-flight requests and close connections. SIGKILL is not catchable. This is why graceful-shutdown handlers hook SIGTERM.',
            },
          ],
        },
      ],
    },
    {
      id: 'cpu-scheduling',
      title: 'CPU Scheduling',
      minutes: 15,
      summary: 'How the OS decides who runs — and what fairness, latency, and throughput trade against.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem

There are always more runnable threads than CPU cores. The **scheduler** decides who runs next, and its policy directly shapes what "responsive" and "fair" mean on that machine. The same trade-offs reappear at every level of system design — load balancers, message queue consumers, and Kubernetes all schedule *something*.

## The classic algorithms

- **First-Come-First-Served (FCFS):** run each job to completion in arrival order. Simple, but a long job makes everyone behind it wait — the **convoy effect**.
- **Shortest Job First (SJF):** provably optimal average wait time — and impossible in pure form, because the OS can't know job lengths in advance. Real schedulers *estimate* by observing behavior.
- **Round Robin (RR):** give each thread a time slice (quantum), then preempt and rotate. Great responsiveness; the cost is context switches. Quantum too small → switching overhead dominates; too large → RR degrades into FCFS.

Real schedulers (Linux CFS/EEVDF) blend these ideas: they track how much CPU each thread has consumed and run whoever is furthest behind its fair share, with priorities and interactivity boosts layered on.
`,
        },
        {
          kind: 'interactive',
          component: 'scheduler-sim',
          title: 'CPU Scheduler Simulator',
          caption: 'Same five processes, three policies. Watch how average wait time and context-switch counts trade off — especially P4 (a tiny job) stuck behind P3 (a long one) under FCFS.',
        },
        {
          kind: 'theory',
          body: `
## Where you'll meet scheduling in system design

- **Head-of-line blocking** is the convoy effect wearing a different hat: one slow request at the front of a queue delays everything behind it. HTTP/1.1 pipelining died of it; HTTP/2 had it at the TCP layer; queues with a single slow consumer have it constantly.
- **Priority inversion:** a low-priority task holds a lock a high-priority task needs. Famous casualty: the Mars Pathfinder rover, which needed a priority-inheritance patch beamed to another planet.
- **Starvation:** any policy that always prefers "best" candidates can starve the rest (SJF starves long jobs). Production systems add aging — waiting increases priority.
- **CPU limits in Kubernetes** are scheduling: cgroups throttle your container after it uses its quota each period, which shows up as mysterious tail latency on "underutilized" machines. Many teams set memory limits and *requests* but misconfigure CPU limits without knowing this.

### Common mistake

Assuming more threads = more throughput. Beyond core count (for CPU-bound work), extra threads only add switching overhead and cache thrash. Sizing thread pools ≈ cores for CPU work and higher for I/O work is a direct application of this lesson.

### Interview insight

You will rarely be asked "explain SJF" directly. But "why does one slow endpoint degrade the whole service?" (shared thread pool + convoy effect) or "why is p99 latency bad despite low CPU usage?" (throttling, queueing) are scheduling questions in disguise.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A checkout API and a slow report-generation endpoint share one thread pool. Reports spike. Why does checkout latency explode?',
              options: [
                'Reports use more memory',
                'Convoy effect: report requests occupy the pool’s threads for long stretches, so short checkout requests queue behind them',
                'The database prioritizes reports',
                'TLS renegotiation',
              ],
              answer: 1,
              explain: 'Classic head-of-line blocking via a shared pool. Fixes: separate pools (bulkheads), timeouts, or moving slow work to async processing.',
            },
            {
              q: 'Round Robin with a very small quantum gives great responsiveness but poor throughput. Why?',
              options: [
                'Small quanta break program correctness',
                'Context-switch overhead and cache invalidation start consuming a large share of CPU time',
                'The scheduler runs out of memory',
                'Processes finish out of order',
              ],
              answer: 1,
              explain: 'Each switch costs microseconds directly plus cold-cache penalties. With a tiny quantum, overhead becomes a significant fraction of every slice.',
            },
            {
              q: 'Why can’t a real OS implement pure Shortest-Job-First?',
              options: [
                'It is patented',
                'The OS cannot know how long a job will run before running it',
                'It requires special hardware',
                'It causes deadlocks',
              ],
              answer: 1,
              explain: 'Job lengths are unknowable in advance. Real schedulers approximate: threads that historically used short bursts (interactive apps) get boosted, long CPU-burners get demoted.',
            },
          ],
        },
      ],
    },
    {
      id: 'virtual-memory',
      title: 'Memory Management & Virtual Memory',
      minutes: 14,
      summary: 'The illusion of infinite private memory — pages, faults, swapping, and the OOM killer.',
      sections: [
        {
          kind: 'theory',
          body: `
## The illusion

Every process believes it has a huge, private, contiguous memory space starting at address zero. This is a lie the OS and hardware maintain together, and it's one of the most successful abstractions in computing. **Virtual memory** maps each process's virtual addresses to physical RAM in fixed-size **pages** (typically 4KB), via per-process page tables the CPU's MMU consults on every access.

What the lie buys you:

- **Isolation** — no process can even *name* another's memory.
- **Simplicity** — every program links at the same addresses; no manual memory juggling.
- **Efficiency** — shared libraries map the same physical pages into many processes; memory is allocated lazily (touching a page for the first time triggers a page fault that allocates it).

## Page faults: the good, the bad, the fatal

A **page fault** happens when a process touches a page with no current physical mapping. Three flavors:

- **Minor fault** — the page just needs a mapping (lazy allocation, shared page already in RAM). Microseconds; totally routine.
- **Major fault** — the page is on disk (swapped out or a memory-mapped file). Milliseconds; this is where performance dies.
- **Segfault** — the address is simply invalid. The process is killed.

## When RAM runs out

The OS can evict pages to a **swap** area on disk. A little swapping of idle pages is fine. But when the *working set* (pages in active use) exceeds RAM, the system **thrashes**: every process constantly faults, the disk becomes the bottleneck, and throughput falls off a cliff — the machine is "up" but effectively dead.

Linux also plays a dangerous game: it **overcommits** memory (promises more than exists, betting processes won't use it all). When the bet fails, the **OOM killer** picks a process and kills it. If you've seen a database or JVM die with "Killed" in dmesg — that was it. In Kubernetes, a container exceeding its memory limit gets OOM-killed the same way (exit code 137).

## System design connections

- Databases like Postgres rely on the **page cache** — free RAM the OS uses to cache disk contents. "The database got slower after we added a memory-hungry sidecar" is often page-cache eviction.
- Redis persistence forks the process and relies on **copy-on-write** pages — a spike in writes during a save can double memory usage. Classic production surprise.
- Memory-mapped files (mmap) let programs treat files as memory — Kafka and many DBs use this to delegate caching to the OS.

### Interview insight

"What happens when a machine runs out of memory?" — the layered answer (page cache shrinks → swapping → thrashing → OOM killer) shows you've operated real systems. Mentioning exit code 137 in a Kubernetes context is a nice touch.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Your container was killed with exit code 137. What happened?',
              options: [
                'A segfault in your code',
                'The kernel OOM-killed it — it exceeded its memory limit (137 = 128 + SIGKILL(9))',
                'Kubernetes upgraded the node',
                'A disk failure',
              ],
              answer: 1,
              explain: 'Exit code 137 means SIGKILL, and in containers that is almost always the OOM killer enforcing the cgroup memory limit. Fix: raise the limit or fix the leak.',
            },
            {
              q: 'A server has plenty of CPU but everything is suddenly 100× slower, and disk I/O is pegged. Likely cause?',
              options: [
                'Network partition',
                'Thrashing: working set exceeds RAM, so the system pays a disk read for practically every memory access',
                'DNS failure',
                'Too many threads',
              ],
              answer: 1,
              explain: 'Thrashing turns memory speed (100ns) into disk speed (ms) across the board. The fix is more RAM or a smaller working set — not more CPU.',
            },
            {
              q: 'Why can 50 processes all use the same 20MB shared library without using 1GB of RAM?',
              options: [
                'The library is compressed',
                'Virtual memory maps the same physical pages into all 50 address spaces',
                'Each process loads only the functions it calls',
                'The kernel deduplicates after the fact',
              ],
              answer: 1,
              explain: 'Page tables let one physical copy appear at (possibly different) virtual addresses in many processes. Copy-on-write extends the trick to forked processes.',
            },
          ],
        },
      ],
    },
    {
      id: 'io-filesystems',
      title: 'I/O, File Systems & Why Databases Fsync',
      minutes: 13,
      summary: 'Buffered writes, fsync, and the write path that decides whether your data survives a crash.',
      sections: [
        {
          kind: 'theory',
          body: `
## The lie in write()

When your program calls write(), the data almost never goes to disk. It goes into the OS **page cache** in RAM, and the call returns immediately. The OS flushes dirty pages to disk later — seconds later. This makes writes feel fast and batches them efficiently.

The consequence: **if the machine loses power after write() returns, your data can be gone.** For a log line, who cares. For a bank transaction the app just confirmed to a user — catastrophe.

## fsync: the honesty instruction

**fsync()** forces the OS to actually flush data to durable storage and waits until the device confirms. It's the difference between "probably saved" and "saved". It's also *expensive* — it defeats write batching and waits on physical hardware.

This one syscall explains an enormous amount of database behavior:

- Every serious database writes a **write-ahead log (WAL)**: before changing any data structures, append the intent to a sequential log and fsync it. Crash mid-operation? Replay the log. This is *why* databases recover cleanly from power loss.
- The WAL is **sequential** on purpose — remember the latency lesson: sequential I/O is the fast kind. One fsync of an appended log beats fsyncing scattered pages all over the disk.
- **Group commit**: under load, the DB fsyncs once for a batch of transactions, amortizing the cost. This is why database throughput often *improves* with concurrency.
- Tunables like PostgreSQL synchronous_commit=off or Redis appendfsync everysec are all the same knob: **how much recent data are you willing to lose for speed?** There is no free option.

## File systems in one paragraph

A file system maps names to **inodes** (metadata: size, permissions, block locations) and inodes to disk blocks. Directories are just files listing name→inode pairs. Modern file systems are **journaled** — they write metadata changes to a log first (the WAL idea again) so a crash can't corrupt the structure. Notice the pattern: *the same durability techniques appear at every layer.*

## System design connections

Kafka's entire design is this lesson: append-only sequential log + OS page cache + zero-copy sendfile = millions of messages/sec on ordinary disks. LSM-tree storage engines (RocksDB, Cassandra) buffer writes in memory and flush sorted runs sequentially — again converting random writes into sequential ones.

### Interview insight

"How does a database not lose data on power failure?" → WAL + fsync before acknowledging. "Why are writes to Kafka so fast?" → sequential appends + page cache. If you can connect fsync, WALs, and sequential I/O, you understand storage engines better than most candidates.
`,
        },
        {
          kind: 'takeaway',
          points: [
            'write() puts data in RAM; only fsync() makes it durable. Everything between an ack and an fsync can be lost.',
            'Write-ahead logs turn scary random updates into one sequential, fsync-able append — the universal durability pattern (databases, filesystems, Kafka).',
            'Every "fast writes" setting in any datastore is secretly the same trade: durability window vs latency.',
          ],
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Your app calls write() and confirms success to the user. The server loses power 1 second later. Is the data safe?',
              options: [
                'Yes — write() guarantees durability',
                'Not necessarily — it was likely only in the OS page cache; without fsync it can be lost',
                'Yes, if using an SSD',
                'Only on Linux',
              ],
              answer: 1,
              explain: 'write() returns when data reaches the kernel’s page cache, not the disk. Durable acknowledgment requires fsync (or equivalent), which is exactly what databases do in their WAL before confirming commits.',
            },
            {
              q: 'Why do databases write a sequential WAL instead of just updating data pages directly?',
              options: [
                'WALs compress better',
                'Sequential append + single fsync is fast and atomic-enough to recover from; random in-place page updates interrupted by a crash would corrupt data',
                'Data pages are read-only',
                'Regulations require logs',
              ],
              answer: 1,
              explain: 'Log-then-apply gives crash recovery (replay the log) while paying only cheap sequential I/O on the critical path. The data pages can be updated lazily afterwards.',
            },
            {
              q: 'Redis with appendfsync everysec crashed. What did you lose?',
              options: [
                'Nothing',
                'Up to ~1 second of the most recent writes',
                'The whole dataset',
                'Only keys with TTLs',
              ],
              answer: 1,
              explain: 'That setting fsyncs the append-only file once per second — a deliberate trade of a ≤1s loss window for much higher throughput. Every datastore has this dial somewhere.',
            },
          ],
        },
      ],
    },
  ],
}
