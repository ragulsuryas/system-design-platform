import { useMemo, useState } from 'react'
import { C, Seg, Stat } from './ui'

type Strategy = 'hash' | 'range'

// deterministic "users" with skewed activity
const USERS = Array.from({ length: 48 }, (_, i) => ({
  id: i,
  name: `u${String(i).padStart(2, '0')}`,
  // celebrity users: first few are hot
  weight: i < 3 ? 20 : i < 8 ? 5 : 1,
}))

function hashKey(id: number, mod: number): number {
  // simple deterministic hash
  let h = id * 2654435761
  h = (h ^ (h >> 16)) >>> 0
  return h % mod
}

export default function ShardingSim() {
  const [strategy, setStrategy] = useState<Strategy>('hash')
  const [shards, setShards] = useState(4)

  const assignment = useMemo(() => {
    const map: number[][] = Array.from({ length: shards }, () => [])
    USERS.forEach((u) => {
      const s = strategy === 'hash' ? hashKey(u.id, shards) : Math.floor((u.id / USERS.length) * shards)
      map[s].push(u.id)
    })
    return map
  }, [strategy, shards])

  const prevAssignment = useMemo(() => {
    if (shards <= 2) return null
    const map = new Map<number, number>()
    USERS.forEach((u) => {
      const s = strategy === 'hash' ? hashKey(u.id, shards - 1) : Math.floor((u.id / USERS.length) * (shards - 1))
      map.set(u.id, s)
    })
    return map
  }, [strategy, shards])

  const moved = useMemo(() => {
    if (!prevAssignment) return 0
    let count = 0
    assignment.forEach((ids, s) => {
      ids.forEach((id) => {
        if (prevAssignment.get(id) !== s) count++
      })
    })
    return count
  }, [assignment, prevAssignment])

  const loads = assignment.map((ids) => ids.reduce((s, id) => s + USERS[id].weight, 0))
  const maxLoad = Math.max(...loads)
  const totalLoad = loads.reduce((a, b) => a + b, 0)
  const imbalance = maxLoad / (totalLoad / shards)

  const shardColors = [C.accent, C.green, C.pink, C.amber, C.cyan, C.violet, C.orange, '#8b9dc3']

  return (
    <div>
      <div className="sim-controls">
        <Seg
          options={[
            { id: 'hash', label: 'Hash sharding (user_id % N)' },
            { id: 'range', label: 'Range sharding (by id range)' },
          ]}
          value={strategy}
          onChange={setStrategy}
        />
        <div className="seg">
          {[2, 3, 4, 6, 8].map((n) => (
            <button key={n} className={shards === n ? 'on' : ''} onClick={() => setShards(n)}>
              {n} shards
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(shards, 4)}, 1fr)`, gap: 12 }}>
        {assignment.map((ids, s) => {
          const load = loads[s]
          const hot = load > (totalLoad / shards) * 1.5
          return (
            <div key={s} style={{
              background: '#171b26', borderRadius: 12, padding: 12,
              border: `1.5px solid ${hot ? C.red : '#262c3d'}`,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: shardColors[s] }}>🗄️ Shard {s}</span>
                <span style={{ fontSize: 10.5, fontFamily: 'var(--mono)', color: hot ? C.red : C.faint }}>
                  {Math.round((load / totalLoad) * 100)}% load{hot ? ' 🔥' : ''}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                {ids.map((id) => {
                  const u = USERS[id]
                  const isHot = u.weight >= 20
                  const isWarm = u.weight >= 5 && !isHot
                  return (
                    <span key={id} title={isHot ? 'celebrity user — very hot key' : undefined} style={{
                      fontSize: 9.5, fontFamily: 'var(--mono)', padding: '2px 5px',
                      borderRadius: 4,
                      background: isHot ? 'rgba(248,113,113,0.2)' : isWarm ? 'rgba(251,191,36,0.14)' : '#1d2230',
                      color: isHot ? C.red : isWarm ? C.amber : C.dim,
                      border: isHot ? `1px solid ${C.red}` : '1px solid transparent',
                    }}>
                      {u.name}{isHot ? '★' : ''}
                    </span>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <div className="sim-stats">
        <Stat k="Load imbalance" v={`${imbalance.toFixed(2)}×`} color={imbalance > 1.5 ? C.red : imbalance > 1.2 ? C.amber : C.green} />
        {prevAssignment && (
          <Stat
            k={`Keys moved (${shards - 1}→${shards} shards)`}
            v={`${moved} / ${USERS.length} (${Math.round((moved / USERS.length) * 100)}%)`}
            color={moved / USERS.length > 0.5 ? C.red : C.amber}
          />
        )}
        <Stat k="Hot keys (★)" v="u00–u02" color={C.red} />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        ★ marks celebrity users whose data gets 20× normal traffic — hot keys that no sharding
        strategy fixes automatically. Now change the shard count with <b>hash sharding</b>: nearly all
        keys move (resharding nightmare). With <b>range sharding</b>, few keys move, but sequential IDs
        make the newest range the hottest. Consistent hashing (next lesson) fixes the movement problem.
      </p>
    </div>
  )
}
