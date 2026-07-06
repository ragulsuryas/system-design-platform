import { useState } from 'react'
import { C } from './ui'

interface DNode {
  id: string
  x: number
  y: number
  w?: number
  label: string
  icon: string
  color?: string
  detail: string
}

interface DEdge {
  from: string
  to: string
  label?: string
  dashed?: boolean
}

export interface DiagramData {
  height: number
  nodes: DNode[]
  edges: DEdge[]
  defaultDetail: string
}

export const DIAGRAMS: Record<string, DiagramData> = {
  urlshortener: {
    height: 300,
    defaultDetail: 'Click any component to see why it exists and what breaks without it.',
    nodes: [
      { id: 'client', x: 20, y: 120, label: 'Client', icon: '💻', detail: 'Browsers and apps hitting short links. Read traffic (redirects) dwarfs write traffic (link creation) — often 100:1. This asymmetry drives the whole design.' },
      { id: 'lb', x: 170, y: 120, label: 'Load balancer', icon: '⚖️', detail: 'Spreads traffic across stateless app servers. Redirects must be fast (<50ms) — users notice slow links.' },
      { id: 'app', x: 320, y: 60, label: 'App servers', icon: '🖥️', detail: 'Stateless. Create: generate a unique 7-char base62 code (62⁷ ≈ 3.5 trillion combinations) from a counter or pre-generated key pool — never hash-and-pray, collisions hurt. Redirect: look up code → 301/302.' },
      { id: 'cache', x: 320, y: 180, label: 'Redis cache', icon: '⚡', color: C.pink, detail: 'Hot links follow a Zipf distribution — a tiny fraction of links get most clicks. Caching them serves ~90%+ of redirects without touching the DB. Cache-aside with a TTL is plenty.' },
      { id: 'db', x: 500, y: 120, label: 'Key-value DB', icon: '🗄️', color: C.green, detail: 'The mapping code → URL is a pure key-value lookup: no joins, no transactions across rows. DynamoDB/Cassandra shard naturally by code. 500M new links/month × ~500 bytes ≈ 250GB/month — modest.' },
      { id: 'analytics', x: 500, y: 220, label: 'Analytics (async)', icon: '📊', color: C.violet, detail: 'Click counting is written to a queue/stream (Kafka), not the hot path. Never make a user wait on analytics. Aggregate later in batch or a stream processor.' },
    ],
    edges: [
      { from: 'client', to: 'lb' },
      { from: 'lb', to: 'app' },
      { from: 'app', to: 'cache', label: 'read-through' },
      { from: 'cache', to: 'db', label: 'on miss' },
      { from: 'app', to: 'db', label: 'writes' },
      { from: 'app', to: 'analytics', label: 'click events', dashed: true },
    ],
  },
  whatsapp: {
    height: 360,
    defaultDetail: 'Click any component. The core challenge: billions of tiny messages, delivered in real time, to devices that are constantly going offline.',
    nodes: [
      { id: 'sender', x: 15, y: 60, label: 'Sender', icon: '📱', detail: 'Maintains ONE persistent WebSocket/custom-protocol connection to a chat server. No polling — battery and latency both forbid it.' },
      { id: 'gw', x: 170, y: 60, label: 'Chat gateway', icon: '🔌', detail: 'Holds millions of concurrent long-lived connections (WhatsApp famously ran ~2M+ per Erlang server). Its job: keep sockets open, authenticate, route inbound messages. Mostly memory-bound, not CPU-bound.' },
      { id: 'router', x: 340, y: 60, label: 'Message router', icon: '🔀', detail: 'The key lookup: which gateway holds the recipient’s connection right now? A session registry (user → gateway) answers this. If recipient online → push instantly. If offline → store for later.' },
      { id: 'session', x: 340, y: 170, label: 'Session registry', icon: '📇', color: C.cyan, detail: 'user_id → gateway mapping, updated on connect/disconnect. Must handle churn of millions of connects per minute. Usually a fast in-memory store (Redis-like).' },
      { id: 'inbox', x: 520, y: 170, label: 'Offline inbox', icon: '📥', color: C.green, detail: 'Messages for offline users queue here until the device reconnects, then drain and delete. WhatsApp deletes on delivery — servers are a relay, not an archive (end-to-end encryption means they couldn’t read them anyway).' },
      { id: 'recipient', x: 520, y: 60, label: 'Recipient', icon: '📱', detail: 'Receives push via its own gateway connection. Sends back delivery receipt (double tick ✓✓) — receipts are just tiny messages flowing the reverse path.' },
      { id: 'push', x: 170, y: 170, label: 'Push notifications', icon: '🔔', color: C.violet, detail: 'When the app is killed, the OS-level push service (APNs/FCM) wakes it: “you have a message”. The actual message content still flows through the chat pipeline after the app reconnects.' },
      { id: 'group', x: 15, y: 260, w: 660, label: 'Group messages: sender uploads once → server fans out to N members (small groups, fan-out on write). E2E encryption: sender encrypts per-member session keys.', icon: '👥', detail: 'Group fan-out happens server-side: one inbound message becomes N outbound deliveries. This is why group size is capped — a 100K-member group would turn every message into a broadcast storm.' },
    ],
    edges: [
      { from: 'sender', to: 'gw', label: 'websocket' },
      { from: 'gw', to: 'router' },
      { from: 'router', to: 'session', label: 'who? where?' },
      { from: 'router', to: 'recipient', label: 'online: push' },
      { from: 'router', to: 'inbox', label: 'offline: store', dashed: true },
      { from: 'inbox', to: 'recipient', label: 'on reconnect', dashed: true },
      { from: 'router', to: 'push', label: 'app killed', dashed: true },
    ],
  },
  youtube: {
    height: 400,
    defaultDetail: 'Click any component. Two nearly independent systems: the upload/processing pipeline (write path) and the serving pipeline (read path).',
    nodes: [
      { id: 'uploader', x: 15, y: 40, label: 'Creator', icon: '🎥', detail: 'Uploads raw video — possibly gigabytes. Upload goes directly to object storage via resumable, chunked upload (survive flaky connections), not through app servers.' },
      { id: 'raw', x: 180, y: 40, label: 'Raw storage (S3)', icon: '🪣', color: C.green, detail: 'Original files land in blob storage. Cheap, durable (11 nines), infinitely scalable. NEVER store video in a database — databases are for metadata.' },
      { id: 'queue', x: 350, y: 40, label: 'Processing queue', icon: '📬', color: C.amber, detail: 'Transcoding is slow (minutes) and bursty — a queue decouples upload (instant ack to creator) from processing. Workers scale on backlog depth.' },
      { id: 'transcode', x: 520, y: 40, label: 'Transcoding farm', icon: '⚙️', detail: 'Splits video into segments, encodes each into a ladder of resolutions/bitrates (144p→4K) in parallel across many workers. Output: HLS/DASH segments — thousands of small files per video.' },
      { id: 'cdn', x: 350, y: 160, label: 'CDN (edge)', icon: '🌍', color: C.pink, detail: 'THE most important component. Video is ~all of internet traffic; serving it from origin would melt any datacenter and be slow worldwide. Popular segments live in edge caches near users. Netflix goes further: racks inside ISPs (Open Connect).' },
      { id: 'viewer', x: 180, y: 160, label: 'Viewer', icon: '📺', detail: 'Player fetches a manifest, then pulls segments over plain HTTP, switching bitrate per segment based on measured bandwidth (adaptive bitrate). Buffering = the player fell behind the playhead.' },
      { id: 'meta', x: 520, y: 160, label: 'Metadata DB', icon: '🗄️', detail: 'Titles, descriptions, view counts, comments — sharded SQL/NoSQL. View counts are approximate + eventually consistent (counting exactly at this scale costs more than it’s worth).' },
      { id: 'search', x: 520, y: 260, label: 'Search + Recs', icon: '🔎', color: C.violet, detail: 'Search index (Elasticsearch-style) and recommendation pipeline consume metadata & watch events from a stream (Kafka). Fully async from the serving path.' },
      { id: 'abr', x: 15, y: 260, w: 460, label: 'Adaptive bitrate: player measures bandwidth each segment and requests 480p/1080p/4K accordingly — smooth playback beats resolution.', icon: '📶', detail: 'Each quality level is pre-encoded. The player switches between them seamlessly at segment boundaries (every 2–6s). This is why quality shifts mid-video on bad Wi-Fi.' },
    ],
    edges: [
      { from: 'uploader', to: 'raw', label: 'chunked upload' },
      { from: 'raw', to: 'queue' },
      { from: 'queue', to: 'transcode' },
      { from: 'transcode', to: 'cdn', label: 'segments' },
      { from: 'viewer', to: 'cdn', label: 'HTTP segments' },
      { from: 'viewer', to: 'meta', label: 'browse/API', dashed: true },
      { from: 'meta', to: 'search', dashed: true },
    ],
  },
  twitter: {
    height: 380,
    defaultDetail: 'Click any component. The famous problem: rendering a home timeline of 800 tweets from 1,000 followees in <200ms.',
    nodes: [
      { id: 'user', x: 15, y: 50, label: 'User', icon: '👤', detail: 'Two hot operations: post tweet (write) and load home timeline (read). Reads outnumber writes ~100:1 or more.' },
      { id: 'write', x: 180, y: 50, label: 'Tweet service', icon: '✍️', detail: 'Persists the tweet, then hands it to the fan-out service. Returns fast — fan-out is async.' },
      { id: 'fanout', x: 350, y: 50, label: 'Fan-out service', icon: '📮', color: C.amber, detail: 'THE core idea: on write, push the new tweet ID into the pre-computed timeline cache of every follower (fan-out-on-write). Average user: a few hundred followers = a few hundred cheap Redis inserts. Timeline reads become a single cache fetch.' },
      { id: 'tlcache', x: 520, y: 50, label: 'Timeline caches', icon: '⚡', color: C.pink, detail: 'Per-user Redis lists of recent tweet IDs (~800). Reading your home timeline = one Redis read + hydrating tweets by ID. This trades massive write amplification for O(1) reads — the right trade at 100:1 read:write.' },
      { id: 'celeb', x: 350, y: 175, label: 'Celebrity path', icon: '⭐', color: C.red, detail: 'A user with 100M followers would trigger 100M cache writes per tweet — impossible. Solution: DON’T fan out celebrities. Their tweets are fetched at read time and merged into your cached timeline. Hybrid push/pull, split by follower count.' },
      { id: 'tweetdb', x: 180, y: 175, label: 'Tweet store', icon: '🗄️', color: C.green, detail: 'Tweets sharded by ID (snowflake IDs encode timestamp — roughly time-ordered, no coordination). Social graph (who follows whom) is its own sharded service.' },
      { id: 'search2', x: 520, y: 175, label: 'Search / Trends', icon: '🔎', color: C.violet, detail: 'Tweets stream into a search index and streaming aggregations (trending topics) via Kafka. Seconds of lag is fine.' },
      { id: 'note', x: 15, y: 280, w: 660, label: 'Read path: timeline cache hit → hydrate tweet IDs → merge celebrity tweets → render. Miss (inactive user): rebuild from social graph — slow but rare.', icon: '📖', detail: 'Inactive users’ timelines aren’t maintained (why burn Redis memory on someone who hasn’t opened the app in a year?). Their first load is slow while the timeline rebuilds — a deliberate trade-off.' },
    ],
    edges: [
      { from: 'user', to: 'write', label: 'post' },
      { from: 'write', to: 'tweetdb', label: 'persist' },
      { from: 'write', to: 'fanout', label: 'async' },
      { from: 'fanout', to: 'tlcache', label: 'push to followers' },
      { from: 'fanout', to: 'celeb', label: '>1M followers?', dashed: true },
      { from: 'user', to: 'tlcache', label: 'read timeline' },
      { from: 'celeb', to: 'tlcache', label: 'merge at read', dashed: true },
      { from: 'tweetdb', to: 'search2', dashed: true },
    ],
  },
  uber: {
    height: 380,
    defaultDetail: 'Click any component. The core problem: match moving riders with moving drivers in real time, at city scale.',
    nodes: [
      { id: 'rider', x: 15, y: 40, label: 'Rider app', icon: '🙋', detail: 'Requests a ride; then receives live driver position updates over a persistent connection.' },
      { id: 'driver', x: 15, y: 150, label: 'Driver app', icon: '🚗', detail: 'Sends GPS location every ~4 seconds. Millions of drivers × every 4s = an enormous, constant write stream — this stream shapes the whole architecture.' },
      { id: 'loc', x: 200, y: 150, label: 'Location service', icon: '📍', color: C.amber, detail: 'Ingests the GPS firehose into MEMORY, not a durable DB — a location is worthless 30 seconds later, so durability is wasted cost. Sharded by city/region. Recent trail kept in a ring buffer.' },
      { id: 'geo', x: 390, y: 150, label: 'Geo index (H3)', icon: '🗺️', color: C.pink, detail: '“Drivers near me” on raw lat/long = scanning everything. Solution: divide the world into cells (Uber’s H3 hexagons, or geohash/S2). Drivers indexed by cell; a query checks your cell + neighbors. Hexagons avoid square-grid corner-distance distortion.' },
      { id: 'match', x: 390, y: 40, label: 'Matching service', icon: '🤝', detail: 'Pulls nearby candidates from the geo index, ranks by ETA (road network, not straight-line distance!), offers the ride to the best driver, handles decline→next-driver. A stateful workflow with timeouts.' },
      { id: 'trip', x: 570, y: 40, label: 'Trip service', icon: '🧾', color: C.green, detail: 'Once matched, the trip is REAL business data: state machine (requested→accepted→in-progress→completed), durably stored, driving payments. Note the split: ephemeral location data in RAM, trip records in durable DBs.' },
      { id: 'pricing', x: 570, y: 150, label: 'Pricing / surge', icon: '💹', color: C.violet, detail: 'Streaming job computes supply/demand per cell in near-real-time → surge multipliers. Both a price and an incentive system to pull drivers toward demand.' },
      { id: 'note2', x: 15, y: 270, w: 660, label: 'Key insight: two data planes — an ephemeral in-memory plane (locations, availability) and a durable transactional plane (trips, payments). Different guarantees, different stores.', icon: '💡', detail: 'Trying to use one database for both planes fails: durable stores can’t absorb the GPS write rate economically, and in-memory stores can’t be trusted with money.' },
    ],
    edges: [
      { from: 'driver', to: 'loc', label: 'GPS every 4s' },
      { from: 'loc', to: 'geo', label: 'index by cell' },
      { from: 'rider', to: 'match', label: 'request ride' },
      { from: 'match', to: 'geo', label: 'nearby drivers?' },
      { from: 'match', to: 'trip', label: 'matched' },
      { from: 'loc', to: 'pricing', dashed: true },
      { from: 'match', to: 'driver', label: 'offer ride', dashed: true },
    ],
  },
  netflix: {
    height: 340,
    defaultDetail: 'Click any component. Netflix ≈ YouTube’s serving path taken to the extreme, plus a masterclass in resilience engineering.',
    nodes: [
      { id: 'member', x: 15, y: 50, label: 'Member', icon: '👤', detail: 'Browsing/search/profiles hit AWS. The actual video never touches AWS at steady state — it streams from Open Connect boxes.' },
      { id: 'aws', x: 200, y: 50, label: 'Control plane (AWS)', icon: '☁️', detail: 'Hundreds of microservices: auth, profiles, recommendations, playback authorization. When you hit play, this plane picks WHICH Open Connect server will serve you, then gets out of the way.' },
      { id: 'oc', x: 420, y: 50, label: 'Open Connect (CDN)', icon: '📦', color: C.pink, detail: 'Netflix’s own CDN: storage appliances installed INSIDE ISP networks worldwide. New titles are pushed to boxes during off-peak hours (proactive caching — Netflix knows tomorrow’s catalog). Result: most traffic never crosses the internet backbone.' },
      { id: 'encode', x: 420, y: 160, label: 'Encoding pipeline', icon: '⚙️', detail: 'Every title pre-encoded into dozens of quality/codec variants — even per-scene optimized encodes. Massive batch compute, done once per title, amortized over millions of views.' },
      { id: 'chaos', x: 200, y: 160, label: 'Chaos engineering', icon: '🐒', color: C.red, detail: 'Chaos Monkey kills random production instances during business hours. If a service can’t survive that, it fails fast and gets fixed. Resilience is tested continuously, not assumed. Plus: circuit breakers (Hystrix), regional evacuation drills.' },
      { id: 'note3', x: 15, y: 260, w: 660, label: 'Every layer degrades gracefully: recommendations down → show generic rows; personalization down → default artwork. Playback is protected above all.', icon: '🛡️', detail: 'Fallbacks are a product decision encoded in architecture: it is always better to show something slightly worse than an error page. Ask “what CAN we still do?” when a dependency dies.' },
    ],
    edges: [
      { from: 'member', to: 'aws', label: 'browse, auth' },
      { from: 'aws', to: 'oc', label: 'steering' },
      { from: 'member', to: 'oc', label: 'video stream' },
      { from: 'encode', to: 'oc', label: 'push off-peak', dashed: true },
      { from: 'chaos', to: 'aws', label: 'kills instances', dashed: true },
    ],
  },
}

export default function CaseStudyDiagram({ diagram }: { diagram: string }) {
  const data = DIAGRAMS[diagram]
  const [sel, setSel] = useState<string | null>(null)
  if (!data) return <div>Unknown diagram: {diagram}</div>
  const selNode = data.nodes.find((n) => n.id === sel)

  const center = (n: DNode) => ({ cx: n.x + (n.w ?? 130) / 2, cy: n.y + 27 })

  return (
    <div>
      <svg className="sim-svg" viewBox={`0 0 700 ${data.height}`}>
        {data.edges.map((e, i) => {
          const a = center(data.nodes.find((n) => n.id === e.from)!)
          const b = center(data.nodes.find((n) => n.id === e.to)!)
          const mx = (a.cx + b.cx) / 2
          const my = (a.cy + b.cy) / 2
          return (
            <g key={i}>
              <line x1={a.cx} y1={a.cy} x2={b.cx} y2={b.cy}
                stroke={e.dashed ? '#3a4260' : '#404a68'} strokeWidth={1.5}
                strokeDasharray={e.dashed ? '4 4' : undefined} />
              {e.label && (
                <>
                  <rect x={mx - e.label.length * 2.7 - 4} y={my - 8} width={e.label.length * 5.4 + 8} height={15} rx={4} fill="#0b0d12" />
                  <text x={mx} y={my + 3.5} textAnchor="middle" fill="#7a86a3" fontSize={9} className="mono">{e.label}</text>
                </>
              )}
            </g>
          )
        })}
        {data.nodes.map((n) => {
          const w = n.w ?? 130
          const selected = sel === n.id
          const isNote = !!n.w
          return (
            <g key={n.id} className="cs-node" onClick={() => setSel(selected ? null : n.id)}>
              <rect x={n.x} y={n.y} width={w} height={isNote ? 46 : 54} rx={12}
                fill={selected ? 'rgba(124,140,255,0.15)' : isNote ? '#12151d' : '#171b26'}
                stroke={selected ? C.accent : n.color ?? '#333b52'}
                strokeWidth={selected ? 2 : 1.5}
              />
              {isNote ? (
                <foreignObject x={n.x + 10} y={n.y + 4} width={w - 20} height={40}>
                  <div style={{ fontSize: 9.5, color: '#9aa3b8', lineHeight: 1.35 }}>
                    {n.icon} {n.label}
                  </div>
                </foreignObject>
              ) : (
                <>
                  <text x={n.x + w / 2} y={n.y + 23} textAnchor="middle" fontSize={15}>{n.icon}</text>
                  <text x={n.x + w / 2} y={n.y + 42} textAnchor="middle" fill="#e8ebf4" fontSize={10.5} fontWeight={600}>{n.label}</text>
                </>
              )}
            </g>
          )
        })}
      </svg>
      <div className="cs-detail">
        {selNode ? (
          <><b>{selNode.icon} {selNode.label}.</b> {selNode.detail}</>
        ) : (
          data.defaultDetail
        )}
      </div>
    </div>
  )
}
