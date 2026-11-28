# Per-pass bandwidth reservations

Snow's distributed design calls for two fibres over different ground and explains why one trench can defeat apparent redundancy. It also places tightly coupled jobs in one suitable computing location. The prototype models access routes, shared regional corridors and the traffic quota available to the fleet. All capacities and dependencies are illustrative. [Snow's distributed architecture](https://snowpod.eu/blog/lessons-from-life-on-earth/)

## Admission steps

1. Build a fresh graph from each pod's two link states and current limits. Each allowed path identifies its last-mile segment, regional corridor and shared upstream quota. Links can belong to multiple common-risk groups. The northern fixture illustrates a shared civil-works hazard. Alternate routes elsewhere use separate modeled ground corridors. The common service quota limits both routes without implying shared physical cabling.
2. Reapply disconnected jobs' previous reservations to their **exact original paths**. A lost link has zero available capacity. A reduced limit can leave a historical reservation above the new quota. The snapshot reports this deficit and new grants can only use remaining capacity. An unknown prior path freezes new network admissions pending reconciliation.
3. Probe admissible candidate destinations without changing the graph. Reserve one intact path for the selected job. All affected links debit together. If a path's last mile, corridor or shared quota cannot supply the whole rate, try the next eligible path. When all options are exhausted the job waits. The model performs no multipath striping.
4. The snapshot reports per-link capacity, reserved rate, remaining rate, overcommit, route availability, failure domains and per-job path selections in Mbit/s. A zero-capacity route cannot transport a nonempty checkpoint. Merely relabeling a disconnected job as elsewhere would lose its ownership and reservation evidence.

## Transfer example

A 1 MiB checkpoint contains 1,048,576 bytes. At eight bits per byte it contains 8.388608 megabits. To deliver those bits in four seconds the model needs at least **2.097152 Mbit/s**. A new 1 Mbit/s application flow at the destination needs **3.097152 Mbit/s** on its incoming path during the transfer. When a source pod is specified, its path also needs 2.097152 Mbit/s. Shared physical segments debit each traversal conservatively. A shared service quota accounts for the transfer once. A missing deadline or endpoint, a closed path, or insufficient bandwidth rejects the request.

The ordinary fleet workload consists of synthetic restartable jobs. The transfer test exercises the optional two-ended admission API with an assumed ready checkpoint. Actual checkpoint generation, storage, transfer, release, retransmission overhead, queueing latency, GPU compatibility and tenant consent must be independently verified before moving a real job. Throughput in this model expresses reserved traffic in one scheduling pass. Production would need measurements and durable, fenced reservations across controllers, authenticated topology updates and failure-domain surveys.

```sh
node --test tests/network.js
```

The tests exercise cross-pod contention, path diversity, shared hazards, alternate choice, unsplittable traffic, two-ended transfer rate, deadline failure, held leases, cap reductions, unknown history and input validation. These provide bounded evidence for R05 and R10.
