import type { Module } from '../types'

export const m4: Module = {
  id: 'databases',
  num: 4,
  title: 'Databases',
  icon: '🗄️',
  color: '#4ade80',
  tagline: 'Where the truth lives — storage engines, indexes, replication, sharding, and the SQL/NoSQL decision.',
  lessons: [
    {
      id: 'relational-acid',
      title: 'Relational Databases & ACID',
      minutes: 15,
      summary: 'Why SQL databases earned four decades of trust — and what each ACID letter really buys.',
      sections: [
        {
          kind: 'theory',
          body: `
## Why relational won (for 40 years)

Relational databases model data as tables with enforced schemas, related by keys, queried with SQL. Their staying power comes from two things: a **declarative query language** (you say *what*, the optimizer figures out *how*) and **transactions** — the ability to group operations into all-or-nothing units.

## ACID, honestly explained

- **Atomicity** — a transaction either fully happens or fully doesn't. Transfer $100: debit A and credit B both commit or both vanish. Implemented via the write-ahead log — on crash, incomplete transactions roll back. Without it, every failure leaves half-finished state you must clean up by hand.
- **Consistency** — the database enforces your declared invariants (constraints, foreign keys, uniqueness). Note: the "C" is really about *your rules* being upheld; it's the least "systems-y" letter.
- **Isolation** — concurrent transactions don't see each other's half-done work. The deep one — it gets its own lesson (isolation levels).
- **Durability** — once committed, it survives power loss. fsync + WAL, exactly as covered in the OS module.

The magic of ACID is what it lets you *not think about*. Money doesn't vanish mid-transfer; a unique email constraint can't be raced past; a crash can't leave an order half-created. Every guarantee you give up, you re-implement (badly) in application code.

## What a query actually does

SQL goes through a **planner/optimizer** that picks join order, index usage, and algorithms based on table statistics. This is why the same query can be 1ms or 10s: the plan changed. EXPLAIN shows the plan — learning to read it is the single highest-ROI database skill. Common realities: a query is slow because stats went stale, an index isn't used because of a function on the column, or a join explodes because the optimizer misestimated row counts.

## When relational is the right default

Start with PostgreSQL unless you have a specific reason not to. Seriously — this is the strongest default in system design:

- Transactions and constraints protect you while your product (and schema) evolve fast.
- A single beefy Postgres handles **tens of thousands of QPS** — most products never outgrow it.
- Modern Postgres does JSON columns, full-text search, and pub/sub — covering many "we need a specialized store" cases.

The honest limits: write scaling beyond one machine requires sharding (painful for relational), and globally distributed writes fight physics. That's when the NoSQL lesson becomes relevant — as a *response to specific limits*, not a lifestyle.

### Interview insight

When you pick a database in an interview, say why in trade-off language: "Orders and payments need atomic multi-row updates and constraints → relational. The activity feed is append-heavy, huge, and per-user → that part gets a wide-column store." Component-by-component justification beats a single global choice.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A crash happens between the debit and credit of a money transfer. Why doesn’t money disappear?',
              options: [
                'The bank reconciles manually',
                'Atomicity via the WAL: on restart, the incomplete transaction is rolled back — both operations vanish together',
                'RAM survives crashes',
                'Credits always run first',
              ],
              answer: 1,
              explain: 'Transactions are all-or-nothing. The write-ahead log records intent; recovery replays committed transactions and rolls back incomplete ones.',
            },
            {
              q: 'Two requests simultaneously register the same email. A UNIQUE constraint exists. What happens?',
              options: [
                'Both succeed; you get duplicates',
                'One commits; the other fails with a constraint violation — the database serializes the conflict for you',
                'The database deadlocks',
                'Both fail',
              ],
              answer: 1,
              explain: 'This is ACID working: an application-level check-then-insert has a race window, but the database’s constraint is enforced atomically. Let the DB do this job.',
            },
            {
              q: 'The same SQL query is 2ms in staging and 8 seconds in production. Most likely cause?',
              options: [
                'Production hardware is slower',
                'The optimizer chose a different plan (stale statistics, different data distribution, unused index) — read EXPLAIN',
                'SQL is nondeterministic',
                'Network jitter',
              ],
              answer: 1,
              explain: 'Declarative queries mean the plan is chosen at runtime from statistics. Different data → different plan → wildly different cost. EXPLAIN ANALYZE is the diagnostic tool.',
            },
          ],
        },
      ],
    },
    {
      id: 'indexes',
      title: 'Indexes & B-Trees',
      minutes: 15,
      summary: 'The data structure that makes databases usable — and the write cost nobody mentions.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem

Without an index, WHERE email = '…' scans every row: O(n). At a million rows, that's a full read of the table for every lookup. An **index** is a separate, sorted structure mapping column values → row locations, turning the scan into an O(log n) descent.

## Why B-trees specifically

Databases store data in fixed-size **pages** (~8KB) and disk/SSD reads happen page-at-a-time. A **B-tree** is a search tree redesigned around this fact: each node is one page holding *hundreds* of sorted keys and child pointers. Fanout of ~200+ means the tree is incredibly shallow — a billion rows in 4–5 levels. And the top levels are hot, so they live in RAM: a "logarithmic" lookup is typically **1–2 actual disk reads**.

B-trees also keep keys sorted, so they accelerate range queries (BETWEEN, ORDER BY, prefix LIKE) — a hash index can't do that.
`,
        },
        {
          kind: 'interactive',
          component: 'index-race',
          title: 'Full Scan vs Index — The Race',
          caption: 'Crank the table size and race a scan against a B-tree descent. Notice the index cost barely grows.',
        },
        {
          kind: 'theory',
          body: `
## What indexes cost

Every index must be updated **on every write** to the indexed columns. Five indexes on a table ≈ every INSERT does six writes. Indexes also consume storage and cache space. The discipline: index what your queries need, audit for unused indexes, and be suspicious of "index everything" instincts on write-heavy tables.

## The details that separate seniors

- **Composite indexes have column order.** An index on (user_id, created_at) accelerates "WHERE user_id = ? ORDER BY created_at" beautifully — but does nothing for a query filtering only on created_at. Leftmost-prefix rule.
- **Covering indexes:** if the index contains every column the query needs, the table is never touched at all (index-only scan). Massive win for hot queries.
- **Functions kill index usage:** WHERE lower(email) = '…' can't use a plain index on email. Use expression indexes or store normalized values.
- **Selectivity matters:** an index on a boolean column rarely helps — half the table matches, and the DB rightly prefers scanning.

## LSM-trees: the other storage engine

Write-heavy systems (Cassandra, RocksDB, ClickHouse's cousin structures) use **Log-Structured Merge trees**: writes go to an in-memory buffer, then flush as sorted immutable files that background jobs merge (compaction). Writes become sequential appends — enormously faster — while reads may consult several files (mitigated by Bloom filters). The rule of thumb: **B-trees favor reads, LSM favors writes.** When someone says "Cassandra handles huge write volumes", LSM-trees are the reason.

### Interview insight

"The query is slow, what do you do?" → EXPLAIN first, then check: is there an index matching the filter + sort? Composite order right? Is a function preventing usage? Suggesting "add an index" without mentioning write amplification is a junior tell.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Index on (user_id, created_at). Which query can NOT use it effectively?',
              options: [
                'WHERE user_id = 5 ORDER BY created_at DESC',
                'WHERE user_id = 5 AND created_at > yesterday',
                'WHERE created_at > yesterday (no user_id filter)',
                'WHERE user_id = 5',
              ],
              answer: 2,
              explain: 'Composite B-tree indexes sort by the first column, then the second. Without a user_id predicate, entries for a created_at range are scattered across the whole index — the leftmost-prefix rule.',
            },
            {
              q: 'A table gets heavy INSERT traffic. Someone adds 8 indexes "to make all reads fast". What happens to writes?',
              options: [
                'Nothing — indexes only affect reads',
                'Every insert now updates 8 additional structures — write amplification can slash insert throughput',
                'Inserts fail',
                'The table locks permanently',
              ],
              answer: 1,
              explain: 'Each index is a separate sorted structure that must be maintained synchronously with the row. Indexes are a read-vs-write trade, not a free win.',
            },
            {
              q: 'Why does Cassandra (LSM-based) sustain much higher write throughput than a classic B-tree database?',
              options: [
                'It skips durability',
                'LSM-trees turn random writes into sequential appends (memtable → sorted flushes), deferring merge work to background compaction',
                'It has no indexes',
                'It writes to RAM only',
              ],
              answer: 1,
              explain: 'Sequential I/O is the fast kind. LSM engines batch and append; the cost surfaces later as compaction and multi-file reads (helped by Bloom filters).',
            },
          ],
        },
      ],
    },
    {
      id: 'replication',
      title: 'Replication',
      minutes: 16,
      summary: 'Copies of your data on multiple machines — for survival and read scale. Lag included.',
      sections: [
        {
          kind: 'theory',
          body: `
## Why replicate

Three reasons, often all at once: **durability** (a dead disk shouldn't mean lost data), **availability** (a dead server shouldn't mean downtime), and **read scaling** (spread reads across copies). The standard pattern is **leader-follower**: all writes go to the leader, which streams its WAL to followers; reads can go anywhere.

## The one decision that matters: sync vs async

- **Asynchronous:** leader acks the write immediately, followers catch up "soon". Fast writes — but if the leader dies before followers received recent writes, **acknowledged data is lost** on failover.
- **Synchronous:** leader waits for follower confirmation before acking. Nothing is lost — but every write pays a network round trip, and a slow/dead follower stalls all writes.
- **Middle grounds** dominate production: one sync follower + several async ones ("semi-sync"), or **quorum** writes (wait for majority) — the foundation of Dynamo-style systems.
`,
        },
        {
          kind: 'interactive',
          component: 'replication-sim',
          title: 'Replication Lab',
          caption: 'Write in async mode with high lag, read a stale follower, then kill the leader and watch acked writes vanish. Repeat in sync mode.',
        },
        {
          kind: 'theory',
          body: `
## Replication lag: the everyday problem

Failover data loss is rare; **stale reads happen every second of every day**. A user updates their profile (write → leader), the page reloads (read → follower, 200ms behind), and the change is "gone". Classic anomalies and their fixes:

- **Read-your-writes:** after a user writes, serve *that user's* reads from the leader (or a caught-up replica) for a short window — often via a session timestamp.
- **Monotonic reads:** pin a user to one replica so they never see time move backwards between requests.

These aren't exotic — every read-replica architecture must decide what it promises users.

## Failover: harder than it looks

Promote-a-follower sounds simple. In practice: how do you *know* the leader is dead vs slow (see failure detection, Module 8)? Promote too eagerly and you get **split-brain** — two leaders accepting conflicting writes, the worst outcome in databases. Promote the *most caught-up* follower or lose data. Fencing tokens, quorums, and consensus protocols exist precisely to make this safe. Managed databases (RDS, Cloud SQL) earn their price mostly here.

**Multi-leader** (accept writes in several regions) buys local write latency at the price of **write conflicts** needing resolution (last-write-wins drops data silently; CRDTs merge automatically for special data types). Reserve it for genuinely multi-region write problems.

### Interview insight

Say "read replicas" and a good interviewer will immediately ask about lag. Have the two-liner ready: "async replication means stale reads; I'd route this user's own reads to the leader briefly after writes (read-your-writes), and accept eventual consistency elsewhere." Precision about *which reads can be stale* is the senior move.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'User saves a new avatar, page reloads, old avatar shows. Refresh again — new one appears. What happened?',
              options: [
                'Browser cache',
                'The write hit the leader; the next read hit a lagging follower — a read-your-writes violation from async replication',
                'The write failed initially',
                'CDN propagation',
              ],
              answer: 1,
              explain: 'Textbook replication lag. Fix by routing the writing user’s subsequent reads to the leader (or a replica confirmed past their write) for a short window.',
            },
            {
              q: 'Async-replicated Postgres. Leader dies; the freshest follower is 3 writes behind and gets promoted. Those 3 writes were acked to clients. Result?',
              options: [
                'They replay automatically later',
                'They are permanently lost — clients believe data exists that no longer does',
                'The old leader restores them on reboot',
                'Postgres refuses to promote',
              ],
              answer: 1,
              explain: 'This is THE async replication risk: the ack outran replication. If those writes matter (payments!), you need sync/semi-sync replication or quorum acknowledgment.',
            },
            {
              q: 'What is split-brain and why is it so feared?',
              options: [
                'A replica with corrupted memory',
                'Two nodes both believing they are leader, both accepting writes — data diverges irreconcilably',
                'A network switch failure',
                'Reads split across replicas',
              ],
              answer: 1,
              explain: 'A false leader-death diagnosis plus eager promotion creates two write streams with no merge story. Quorums and fencing tokens exist to make this impossible.',
            },
          ],
        },
      ],
    },
    {
      id: 'sharding',
      title: 'Sharding & Partitioning',
      minutes: 15,
      summary: 'When one machine can’t hold the data or the writes — split it. Carefully.',
      sections: [
        {
          kind: 'theory',
          body: `
## The last resort that scales forever

Replication scales *reads*; every replica still holds *all* data and takes *all* writes. When the dataset or write volume outgrows one machine, you **shard**: split data across machines by a **partition key**, each shard owning a subset.

Sharding is powerful and expensive-to-operate. The two big strategies:

- **Hash sharding** — shard = hash(key) mod N. Even distribution, but *range queries die* (adjacent keys scatter) and naive resharding moves nearly everything.
- **Range sharding** — contiguous key ranges per shard. Range scans stay efficient and shards can split where they're hot — but sequential keys (timestamps!) make the newest shard take *all* the writes.
`,
        },
        {
          kind: 'interactive',
          component: 'sharding-sim',
          title: 'Sharding Strategy Visualizer',
          caption: 'Switch strategies and shard counts. Watch how many keys move on reshard, and where the celebrity hot keys (★) land.',
        },
        {
          kind: 'theory',
          body: `
## Choosing the partition key — the whole game

The partition key decides everything downstream:

- **Queries that include the key** hit one shard: fast. Queries that don't must **scatter-gather** across all shards: slow, and it gets worse with every shard you add.
- Pick the key that matches your dominant access pattern. Multi-tenant SaaS → tenant_id. Chat → conversation_id. Twitter's canonical dilemma: shard tweets by user_id and building a home timeline touches many shards; shard by tweet_id and a user's profile page does. (Their answer — precomputed timelines — is in the case studies.)

## The pain list (know these cold)

- **Hot shards:** one huge tenant or celebrity key overloads its shard while others idle. Mitigations: further split the hot key (append a suffix), cache aggressively in front, or isolate whales onto dedicated shards.
- **Cross-shard transactions:** atomic updates across shards need two-phase commit (slow, fragile) or sagas (Module 11). Best answer: choose keys so related data co-lives.
- **Cross-shard joins:** mostly you denormalize or join in the application.
- **Resharding:** moving data while serving traffic is a months-long project in DIY systems. Consistent hashing (Module 8) and systems with built-in splitting (DynamoDB, Vitess, CockroachDB) exist to soften this.

**The meta-advice:** delay sharding as long as possible — bigger boxes, read replicas, caching, and archiving cold data are all cheaper. But choose your *future* partition key early and put it in every table; retrofitting one into a live system is misery.

### Interview insight

The examiner wants three sentences: the partition key and why it matches access patterns; what happens to queries that cross shards; and your hot-key story. "Shard by user_id" without addressing celebrities is the most common half-answer in system design interviews.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Chat app sharded by conversation_id. Which query becomes expensive?',
              options: [
                'Fetch messages in one conversation',
                'Append a message to a conversation',
                '"All conversations user X participates in" — user X’s conversations are scattered across every shard (scatter-gather)',
                'Delete one conversation',
              ],
              answer: 2,
              explain: 'Queries not containing the partition key must fan out to all shards. Real systems keep a separate user→conversations index table (sharded by user_id) to answer this — denormalization.',
            },
            {
              q: 'You range-shard events by timestamp. What predictable disaster follows?',
              options: [
                'Old shards get overloaded',
                'ALL new writes hit the latest shard — one machine takes 100% of write traffic while others idle',
                'Range queries stop working',
                'Timestamps collide',
              ],
              answer: 1,
              explain: 'Monotonic keys + range sharding = permanent hot tail. Fixes: hash-prefix the key, or shard by something else and index by time within shards.',
            },
            {
              q: 'Why is "just add shard #5" painful with naive hash(key) mod 4 → mod 5?',
              options: [
                'Hash functions can’t change modulus',
                'Almost every key’s assignment changes — a near-total data migration under live traffic',
                'The fifth shard stays empty',
                'It breaks replication',
              ],
              answer: 1,
              explain: 'Changing the modulus remaps ~all keys. Consistent hashing bounds movement to ~1/N of keys — which is exactly why it was invented.',
            },
          ],
        },
      ],
    },
    {
      id: 'nosql',
      title: 'NoSQL: Types, Trade-offs, and When',
      minutes: 15,
      summary: 'Key-value, document, wide-column, graph — what each shape buys you, and what it takes away.',
      sections: [
        {
          kind: 'theory',
          body: `
## Why NoSQL exists

Around 2005–2010, web giants hit walls: datasets too big for one machine, global low-latency requirements, and relational sharding misery. Papers from Google (Bigtable) and Amazon (Dynamo) birthed a generation of stores that traded away joins, constraints, and sometimes strong consistency — to get **horizontal scale as a built-in** rather than a retrofit.

That history matters: NoSQL is a *response to specific limits*, not an upgrade. If your data fits in Postgres, most NoSQL migrations are a downgrade with extra steps.

## The four shapes

**Key-value (Redis, DynamoDB).** get/put by key; the value is opaque. The simplest possible contract — which is exactly why it shards and scales so predictably. If every access is "by ID", nothing beats it. No secondary queries without extra indexes.

**Document (MongoDB, Firestore).** Values are JSON-ish documents you can query into. The unit of thinking: store an aggregate (order + items + address) as **one document** — reads need no joins, and updates to one document are atomic. Flexible schema helps fast-moving products (and quietly moves validation into your app code). Weakness: relationships *between* documents — many-to-many in a document store is swimming upstream.

**Wide-column (Cassandra, HBase, Bigtable).** Rows grouped by partition key, sorted by clustering key within the partition — physically laid out so "all events for device X in time order" is one sequential read. LSM storage → huge write throughput. The catch: **you design tables per query**, denormalizing freely; ad-hoc queries you didn't plan for basically don't exist. Sweet spot: time-series, feeds, IoT, messaging at scale.

**Graph (Neo4j).** Nodes + edges as first-class citizens; traversals ("friends-of-friends who like X") that would be recursive join hell in SQL run naturally. Niche but irreplaceable in that niche: social graphs, fraud rings, recommendations, dependency analysis.

## The honest decision procedure

1. Default to **Postgres**.
2. Access is purely key→value at massive scale or with strict latency SLOs? **KV store.**
3. Write-heavy time-ordered data at scale, known queries? **Wide-column.**
4. Deep relationship traversal is the product? **Graph.**
5. Different components can use different stores (polyglot persistence) — orders in Postgres, sessions in Redis, events in Cassandra is a perfectly normal architecture.

And remember what you're giving up: multi-record transactions (usually), foreign keys, ad-hoc queries, and decades of tooling. Someone must now enforce integrity — that someone is your application code, forever.

### Interview insight

Never say "NoSQL scales better" unqualified — it invites the follow-up you don't want. Say *which* type, *why it matches the access pattern*, and *what you lose*: "Feed entries: append-heavy, read by user in time order, no cross-entity transactions needed → wide-column store, denormalized per query."
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Session storage: get/set by session ID, 200K ops/sec, sub-ms latency, data expires. Best fit?',
              options: [
                'PostgreSQL table',
                'Key-value store (Redis) — pure by-key access with TTLs is its exact design center',
                'Document DB',
                'Graph DB',
              ],
              answer: 1,
              explain: 'No queries, no relationships, hot and ephemeral — the key-value contract exactly. Using Postgres here spends its powers (transactions, joins) on nothing.',
            },
            {
              q: 'Why do wide-column stores like Cassandra require "design your tables around your queries"?',
              options: [
                'Their query language is limited by licensing',
                'Data is physically laid out by partition + clustering key; queries following that layout are one sequential read, everything else is a cluster-wide scan',
                'They lack indexes entirely',
                'It is just convention',
              ],
              answer: 1,
              explain: 'The layout IS the index. You denormalize the same data into multiple tables, one per access pattern — trading storage and write fan-out for predictable fast reads.',
            },
            {
              q: 'Your startup stores orders (payments, inventory, refunds) in MongoDB and keeps hitting bugs where totals don’t match items after partial failures. What’s the root cause?',
              options: [
                'MongoDB is buggy',
                'Multi-document operations lack the transactional guarantees this domain needs — the integrity SQL would enforce now rests on application code',
                'JSON is lossy',
                'Missing indexes',
              ],
              answer: 1,
              explain: 'Orders/payments are the canonical ACID domain: multi-entity invariants under concurrency. Document atomicity covers one document; cross-document consistency is on you. Relational is the right tool here.',
            },
          ],
        },
      ],
    },
    {
      id: 'transactions-isolation',
      title: 'Transactions & Isolation Levels',
      minutes: 16,
      summary: 'What happens when transactions run at the same time — anomalies, levels, and locks.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem isolation solves

Hundreds of transactions run concurrently. Perfect isolation ("serializable" — as if they ran one at a time) is expensive, so databases offer **isolation levels** trading correctness for speed. Most engineers never chose one — they inherited a default (usually Read Committed) and with it, a specific set of bugs that appear only under concurrency, only in production.

## The anomalies, by example

- **Dirty read:** seeing another transaction's *uncommitted* data (it might roll back!). Prevented everywhere above Read Uncommitted.
- **Non-repeatable read:** read a row twice within one transaction, get different values because someone committed in between. Allowed at Read Committed.
- **Phantom read:** re-run a *query*, new rows appear.
- **Lost update:** two transactions read balance=100, both compute +50, both write 150. One update silently vanishes. **The most common real-world concurrency bug** — and Read Committed does not prevent it.
- **Write skew:** two transactions each check a condition ("at least 2 doctors on call"), both see it satisfied, both act (each doctor leaves) — combined effect violates the rule. Only Serializable prevents it.

## The levels

| Level | Prevents | Notes |
|---|---|---|
| Read Committed | dirty reads | common default (Postgres) |
| Repeatable Read / Snapshot | + non-repeatable reads | reads see a consistent snapshot (MVCC) |
| Serializable | everything, incl. write skew | retry logic required |

Modern databases implement snapshots via **MVCC** (multi-version concurrency control): writers create new row versions instead of overwriting, readers see the version current at their snapshot — so **readers never block writers**. This is why Postgres feels so smooth under mixed load (and why it needs VACUUM to clean old versions).

## Fixing the lost update (do this at work)

- **Atomic write:** UPDATE accounts SET balance = balance - 50 WHERE id=1 — the read-modify-write happens inside the database. First choice when possible.
- **Pessimistic locking:** SELECT … FOR UPDATE locks the row; others wait. Safe; can bottleneck hot rows.
- **Optimistic locking:** add a version column; UPDATE … WHERE id=1 AND version=7. Zero rows updated → someone beat you; re-read and retry. Best under low contention, and the only option across HTTP request boundaries (e.g., two admins editing the same record).

### Interview insight

Concurrency questions hide in product features: "prevent double-booking a seat", "inventory can't go negative", "two users editing one document". The expected shape: name the anomaly (lost update / write skew), then pick atomic update, FOR UPDATE, optimistic versioning, or a unique constraint — with a sentence on contention behavior.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Ticket site: two users buy the last seat simultaneously. Both requests read seats_left=1, both decrement, both succeed. Which anomaly, and the simplest robust fix?',
              options: [
                'Phantom read; use Serializable',
                'Lost update; use an atomic conditional write — UPDATE … SET seats=seats-1 WHERE seats > 0 — and check affected rows',
                'Dirty read; add caching',
                'Write skew; shard the table',
              ],
              answer: 1,
              explain: 'Read-then-write races are lost updates. Pushing the decrement + condition into a single atomic statement makes the database serialize the conflict; the loser sees 0 rows affected.',
            },
            {
              q: 'Under MVCC (e.g., Postgres), a long-running analytics SELECT is scanning while writes continue. What blocking occurs?',
              options: [
                'Writers wait for the read to finish',
                'None between them — the reader sees its snapshot’s row versions while writers create new versions',
                'Readers get dirty data',
                'The database queues everything',
              ],
              answer: 1,
              explain: 'MVCC’s core win: readers never block writers and vice versa. The cost is version cleanup (VACUUM) and snapshot bookkeeping.',
            },
            {
              q: 'Hospital rule: ≥1 doctor on call. Alice and Bob (both on call) each open a transaction, see "2 on call", and each sign off. Both commit at Snapshot isolation. Now 0 are on call. Why didn’t isolation stop this?',
              options: [
                'The transactions were dirty reads',
                'This is write skew: each transaction wrote a DIFFERENT row, so snapshots saw no conflict — only Serializable detects the combined violation',
                'MVCC failed',
                'It would be prevented by Read Committed',
              ],
              answer: 1,
              explain: 'No single row was contended — the invariant spans rows. Snapshot isolation misses it; Serializable (or an explicit lock/constraint) is required. This exact scenario is the textbook write-skew example.',
            },
          ],
        },
      ],
    },
  ],
}
