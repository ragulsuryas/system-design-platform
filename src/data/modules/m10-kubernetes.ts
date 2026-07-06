import type { Module } from '../types'

export const m10: Module = {
  id: 'kubernetes',
  num: 10,
  title: 'Containers & Kubernetes',
  icon: '📦',
  color: '#a78bfa',
  tagline: 'From "works on my machine" to declarative, self-healing fleets.',
  lessons: [
    {
      id: 'containers',
      title: 'Containers: What They Actually Are',
      minutes: 13,
      summary: 'Not mini-VMs — isolated processes. Namespaces, cgroups, and images.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem containers solved

"Works on my machine" was a systems problem: apps depend on OS packages, libraries, config, and language runtimes, and every environment drifted. VMs fixed it by shipping an entire OS per app — minutes to boot, GBs each. Containers fixed it by shipping **just the app and its dependencies**, sharing the host kernel.

## A container is a process wearing a costume

There's no virtualization in a container. It's a **normal Linux process** with two kernel features applied:

- **Namespaces** — limit what it can *see*: its own process tree, network stack, filesystem mounts, hostname. Inside, your app believes it's alone on a machine.
- **cgroups** — limit what it can *use*: CPU shares, memory ceilings, I/O. Exceed the memory limit → OOM-killed (exit 137 — Module 2, as promised).

Because it's just a process, startup is **milliseconds**, density is high, and overhead ~zero. The trade against VMs: a shared kernel is a weaker isolation boundary — which is why multi-tenant platforms run containers *inside* VMs (or microVMs like Firecracker).

## Images: the shipping format

An **image** is a layered, immutable filesystem snapshot: base layer (distro) + dependencies layer + your code layer. Layers are content-addressed and shared — 50 services on one node might share the same base layers, downloaded once. Build once, run the *same bytes* in dev, CI, and prod: this killed most environment-drift bugs in one move.

Practical disciplines that matter at scale:

- **Immutability:** never patch a running container; build a new image and replace. This is the foundation of reliable rollbacks (previous image still exists) and of treating servers as cattle.
- **Small images** (slim/distroless bases): faster pulls (autoscaling speed! — Module 9's scale-out lag is partly image pull time) and a smaller attack surface.
- **One process per container**, logs to stdout, config via environment — conventions that exist so orchestrators can manage containers generically.

### Interview insight

"Container vs VM?" — the crisp answer: VMs virtualize hardware (own kernel, minutes, GBs, strong isolation); containers isolate processes on a shared kernel (milliseconds, MBs, weaker isolation). Bonus point: naming namespaces + cgroups as the actual mechanisms, and knowing why serverless platforms use microVMs for tenant isolation.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Why do containers start in milliseconds while VMs take minutes?',
              options: [
                'Containers use faster disks',
                'A container is just a process being started with namespace/cgroup settings — no kernel to boot, no hardware to virtualize',
                'VMs check licenses at boot',
                'Containers preload in RAM',
              ],
              answer: 1,
              explain: 'No guest OS exists. Starting a container ≈ fork/exec plus kernel bookkeeping. This speed is what makes autoscaling and dense packing practical.',
            },
            {
              q: 'Your container is repeatedly killed with exit code 137 under load. What is happening?',
              options: [
                'A segfault in the app',
                'The cgroup memory limit is being enforced — the kernel OOM-kills the process when it exceeds its ceiling; raise the limit or fix the usage',
                'Kubernetes is rebalancing',
                'The image is corrupted',
              ],
              answer: 1,
              explain: '137 = 128 + SIGKILL(9), and in containers that is the OOM killer enforcing limits. The Module 2 lesson, now in its natural habitat.',
            },
            {
              q: 'Why do multi-tenant cloud platforms run untrusted containers inside microVMs?',
              options: [
                'Billing granularity',
                'Containers share the host kernel — one kernel exploit escapes to everything on the node; a VM boundary restores hardware-level isolation between tenants',
                'MicroVMs are faster than containers',
                'Regulatory formality',
              ],
              answer: 1,
              explain: 'Namespace isolation is one kernel bug away from broken. For hostile multi-tenancy (Lambda, Fargate), Firecracker-style microVMs give VM isolation at near-container speed.',
            },
          ],
        },
      ],
    },
    {
      id: 'k8s-architecture',
      title: 'Kubernetes: Desired State & Self-Healing',
      minutes: 16,
      summary: 'The reconciliation loop that runs half the internet — scheduling, healing, scaling.',
      sections: [
        {
          kind: 'theory',
          body: `
## The one idea underneath everything

You have 200 services on 500 nodes. Which containers run where? What happens when node 47 dies at 3am? Kubernetes' answer is one idea applied everywhere: **declare desired state; controllers reconcile actual state toward it, forever.**

You never say "start a container on node 12". You say "6 replicas of this image should exist" — and a control loop watches actual vs desired and fixes the difference. Node dies → actual becomes 4 → controller starts 2 elsewhere. **Self-healing isn't a feature; it's what reconciliation does when reality drifts.** The same loop *is* deployment (change the image in desired state → rolling replacement), scaling (change the number), and rollback (change it back).

## The moving parts, minimally

- **Control plane:** the API server (all state flows through it) backed by **etcd** (the consensus store from Module 8 — this is where Raft lives in your stack), plus the scheduler (picks nodes for pods using resource requests, affinity, spread constraints) and controller managers (the reconciliation loops).
- **Nodes:** run the **kubelet** (agent that realizes pod specs) and your **pods** — the unit of scheduling, one or more tightly-coupled containers sharing network/storage.
- **Services & Ingress:** pods are mortal and their IPs churn, so a **Service** gives a stable virtual IP/DNS name that load-balances across current healthy pods (service discovery + LB built in). Ingress routes external HTTP in.
`,
        },
        {
          kind: 'interactive',
          component: 'k8s-scheduler',
          title: 'Reconciliation Sandbox',
          caption: 'Declare replicas, kill nodes, overflow capacity into Pending pods. Notice you never place a pod yourself — you only change desired state.',
        },
        {
          kind: 'theory',
          body: `
## The pieces people actually get burned by

- **Requests vs limits:** *requests* are what the scheduler reserves (drives bin-packing); *limits* are enforced ceilings (CPU → throttled, memory → OOM-kill). Requests set too low → nodes overcommit and neighbors suffer; too high → cluster "full" while actual usage idles. This tuning is half of real-world K8s pain.
- **Liveness vs readiness probes:** Module 8's lesson wired into the platform — readiness gates traffic, liveness triggers restarts. DB-down in a liveness probe = restart storm.
- **Rolling deploys:** surge a new pod, wait for readiness, retire an old one, repeat — zero downtime *if* readiness is honest and shutdown is graceful (SIGTERM handling — Module 2 again).
- **PodDisruptionBudgets, anti-affinity, topology spread:** the vocabulary of "don't let my replicas share a failure domain" and "don't evict them all at once".

## When Kubernetes is the wrong answer

K8s is a complexity purchase. A small team with three services will feel only the costs (YAML sprawl, upgrade toil, RBAC archaeology). Managed container platforms (Cloud Run, Fargate, Fly) deliver 80% of the value at 20% of the cognitive load. Adopt K8s when service count, team count, or portability needs justify a platform — ideally the managed flavor (EKS/GKE), because running your own control plane is a job.

### Interview insight

The question is rarely "explain Kubernetes"; it's "how does your design deploy, scale, and survive node failure?" The strong compact answer: "Declarative replicas with rolling updates gated on readiness; reconciliation replaces pods from failed nodes automatically; HPA scales on load; spread constraints keep replicas across AZs." Bonus credibility: requests/limits and PDBs.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'A node running 5 of your 20 replicas dies at 3am. Nobody is paged for placement. What restores capacity, mechanically?',
              options: [
                'The dead node reboots itself',
                'Reconciliation: controllers observe actual(15) ≠ desired(20) and create 5 pods; the scheduler places them on healthy nodes — the same loop that handles every drift',
                'The load balancer spawns pods',
                'A standby node activates',
              ],
              answer: 1,
              explain: 'Self-healing is not special-cased. Desired-state reconciliation treats "node died" identically to "someone lowered replicas by accident": converge actual to desired.',
            },
            {
              q: 'Pods deploy fine but the cluster reports "full" while nodes sit at 30% actual CPU. What is the usual cause?',
              options: [
                'Kubernetes overhead',
                'Resource REQUESTS are set far above real usage — the scheduler reserves by requests, so the cluster is fully "claimed" on paper while physically idle',
                'Too many namespaces',
                'etcd is slow',
              ],
              answer: 1,
              explain: 'Scheduling is by declared requests, not observed use. Oversized requests waste the cluster; undersized ones overcommit nodes. Right-sizing them is perpetual real-world toil.',
            },
            {
              q: 'During rolling deploys users see errors for a few seconds per pod replacement. Deployment config looks right. What two app-side contracts are probably missing?',
              options: [
                'Bigger pods and more nodes',
                'An honest readiness probe (don’t receive traffic before actually ready) and graceful SIGTERM handling (finish in-flight requests before exiting)',
                'A newer K8s version',
                'Sticky sessions',
              ],
              answer: 1,
              explain: 'Zero-downtime is a cooperation: the platform gates on readiness and sends SIGTERM before SIGKILL, but only the app can report readiness truthfully and drain connections on shutdown.',
            },
          ],
        },
      ],
    },
    {
      id: 'service-mesh-prod',
      title: 'Service Mesh & Production Kubernetes',
      minutes: 13,
      summary: 'Sidecars, mTLS, traffic shaping — and an honest cost/benefit on the mesh.',
      sections: [
        {
          kind: 'theory',
          body: `
## The problem after microservices

With 50 services calling each other, every service needs the same network features: retries with budgets, timeouts, circuit breaking, mutual TLS, metrics, traffic routing. Implementing these in 50 codebases across 5 languages means 50 slightly different, drifting implementations of Modules 5 and 8.

## The mesh move: lift it out of the app

A **service mesh** (Istio, Linkerd) runs a **sidecar proxy** (Envoy) next to every pod; all traffic in/out flows through it. The proxies collectively become a programmable network layer, centrally configured:

- **mTLS everywhere** — every service-to-service call encrypted and identity-authenticated, with certificate rotation handled for you. For zero-trust/compliance requirements, this alone can justify a mesh.
- **Uniform resilience** — retries, timeouts, circuit breakers, outlier ejection as *config*, consistent across languages.
- **Traffic shaping** — the killer app: route 1% → 10% → 50% of traffic to v2 (**canary deploys**), mirror production traffic to a shadow deployment, split by header for A/B. Progressive delivery becomes a config change, with automatic rollback on error-rate regression.
- **Uniform golden-signal telemetry** for every hop, no code changes.

## The honest costs

Every request now traverses two extra proxies (~1–5ms and real CPU/memory per pod), and you've adopted a *distributed system that manages your distributed system* — mesh upgrades, sidecar injection quirks, and debugging through an extra layer. The ecosystem's own response is telling: ambient/sidecar-less modes exist precisely because sidecar overhead hurt. **Adopt a mesh for a named requirement (mTLS mandate, canary automation, multi-language resilience uniformity), not by default.** Under ~15–20 services, a good HTTP client library + gateway usually wins.

## Production K8s rapid-fire

The checklist that separates toy clusters from production ones: resource requests/limits everywhere; PodDisruptionBudgets + topology spread across AZs; HPA on meaningful metrics; network policies (default-deny east-west); secrets in a real secret manager; GitOps (cluster state in git, reconciled automatically — desired-state thinking applied to itself); and cost visibility, because idle requested-but-unused capacity is the K8s bill silently doubling.

### Interview insight

Mesh questions are trade-off tests in disguise. The winning shape: "I'd get mTLS, canary routing, and uniform observability without touching app code — at the cost of per-hop latency and heavy operational machinery; at our service count I would/wouldn't take that trade." Naming canary + mTLS as the two real drivers reads as experience.
`,
        },
        {
          kind: 'quiz',
          questions: [
            {
              q: 'Security mandates encrypted, mutually-authenticated traffic between all 60 services (4 languages). Why does a mesh beat in-app implementation?',
              options: [
                'Meshes encrypt faster',
                'Sidecars enforce mTLS uniformly with automatic cert rotation, zero app changes, no per-language drift — the alternative is 4+ implementations that must never diverge',
                'In-app TLS is impossible in some languages',
                'Compliance only recognizes meshes',
              ],
              answer: 1,
              explain: 'Cross-cutting network concerns drift when reimplemented per codebase. Centralizing them in the proxy layer is the mesh’s core value — mTLS is its clearest instance.',
            },
            {
              q: 'What does canary deployment via mesh traffic-splitting protect you from, versus a normal rolling deploy?',
              options: [
                'Nothing — they are identical',
                'A rolling deploy sends full traffic shares to new pods immediately; a canary exposes only 1–5% of users to v2 while you compare error/latency metrics, auto-rolling back on regression',
                'Canaries skip readiness probes',
                'Canaries avoid image pulls',
              ],
              answer: 1,
              explain: 'Rolling updates verify "pods start healthy", not "the new logic is correct under real traffic". Canary + metrics-gated promotion bounds the blast radius of bad code, not just bad boots.',
            },
            {
              q: 'A 6-service startup asks if they should install Istio "to be ready for scale". Honest answer?',
              options: [
                'Yes — meshes are best practice',
                'Probably not: at 6 services the mesh’s operational weight and per-hop overhead exceed its benefits; a solid HTTP client + gateway covers retries/timeouts/TLS until service count grows',
                'Yes, but only for the database',
                'No — meshes are deprecated',
              ],
              answer: 1,
              explain: 'A mesh is infrastructure with real carrying costs. The trigger points are many services, many languages, mTLS mandates, or canary automation needs — not anticipation.',
            },
          ],
        },
      ],
    },
  ],
}
