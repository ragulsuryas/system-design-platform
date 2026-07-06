import React, { Suspense, lazy } from 'react'

const LatencyExplorer = lazy(() => import('./LatencyExplorer'))
const SchedulerSim = lazy(() => import('./SchedulerSim'))
const PacketJourney = lazy(() => import('./PacketJourney'))
const TcpHandshake = lazy(() => import('./TcpHandshake'))
const DnsResolver = lazy(() => import('./DnsResolver'))
const LoadBalancerSim = lazy(() => import('./LoadBalancerSim'))
const CacheSim = lazy(() => import('./CacheSim'))
const RateLimiterSim = lazy(() => import('./RateLimiterSim'))
const ReplicationSim = lazy(() => import('./ReplicationSim'))
const ShardingSim = lazy(() => import('./ShardingSim'))
const ConsistentHashRing = lazy(() => import('./ConsistentHashRing'))
const IndexRace = lazy(() => import('./IndexRace'))
const MessageQueueSim = lazy(() => import('./MessageQueueSim'))
const CapExplorer = lazy(() => import('./CapExplorer'))
const RaftElection = lazy(() => import('./RaftElection'))
const CircuitBreaker = lazy(() => import('./CircuitBreaker'))
const K8sScheduler = lazy(() => import('./K8sScheduler'))
const CapacityCalculator = lazy(() => import('./CapacityCalculator'))
const CaseStudyDiagram = lazy(() => import('./CaseStudyDiagram'))

const REGISTRY: Record<string, React.ComponentType<any>> = {
  'latency-explorer': LatencyExplorer,
  'scheduler-sim': SchedulerSim,
  'packet-journey': PacketJourney,
  'tcp-handshake': TcpHandshake,
  'dns-resolver': DnsResolver,
  'load-balancer': LoadBalancerSim,
  'cache-sim': CacheSim,
  'rate-limiter': RateLimiterSim,
  'replication-sim': ReplicationSim,
  'sharding-sim': ShardingSim,
  'consistent-hash': ConsistentHashRing,
  'index-race': IndexRace,
  'message-queue': MessageQueueSim,
  'cap-explorer': CapExplorer,
  'raft-election': RaftElection,
  'circuit-breaker': CircuitBreaker,
  'k8s-scheduler': K8sScheduler,
  'capacity-calculator': CapacityCalculator,
}

export function Interactive({ component }: { component: string }) {
  if (component.startsWith('diagram:')) {
    const which = component.split(':')[1]
    return (
      <Suspense fallback={<div style={{ padding: 20, color: 'var(--text-faint)' }}>Loading…</div>}>
        <CaseStudyDiagram diagram={which} />
      </Suspense>
    )
  }
  const Comp = REGISTRY[component]
  if (!Comp) return <div style={{ color: 'var(--red)' }}>Unknown interactive: {component}</div>
  return (
    <Suspense fallback={<div style={{ padding: 20, color: 'var(--text-faint)' }}>Loading simulation…</div>}>
      <Comp />
    </Suspense>
  )
}
