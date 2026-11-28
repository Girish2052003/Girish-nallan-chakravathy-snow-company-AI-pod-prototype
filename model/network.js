// Deterministic bandwidth model for one serialized, simulated scheduling pass.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NexusNetwork = factory();
})(globalThis, function () {
  'use strict';
  const label = x => typeof x === 'string' && x.length > 0;
  const nonnegative = x => Number.isFinite(x) && x >= 0;
  const deny = reason => ({ ok: false, reason });

  function createNetwork({ links, paths, blockedRiskGroups = [], heldReservations = [] }) {
    if (![links, paths, blockedRiskGroups, heldReservations].every(Array.isArray) ||
        !blockedRiskGroups.every(label)) throw new TypeError('Invalid network description');
    const byLink = new Map(), byPath = new Map(), byPod = new Map(), reservations = [];
    const blocked = new Set(blockedRiskGroups);
    let unreconciledHold = false;
    for (const { id, kind = 'fibre', capacityMbps, up = true, riskGroups = [] } of links) {
      if (!label(id) || byLink.has(id) || !nonnegative(capacityMbps) || typeof up !== 'boolean' ||
          !Array.isArray(riskGroups) || !riskGroups.every(label)) throw new TypeError('Invalid segment or quota');
      byLink.set(id, { id, kind, capacityMbps, reservedMbps: 0, riskGroups: [...riskGroups],
        up: up && !riskGroups.some(risk => blocked.has(risk)) });
    }
    for (const { id, podId, linkIds } of paths) {
      if (!label(id) || byPath.has(id) || !label(podId) || !Array.isArray(linkIds) || !linkIds.length ||
          new Set(linkIds).size !== linkIds.length || !linkIds.every(key => byLink.has(key))) throw new TypeError('Invalid network path');
      const path = { id, podId, linkIds: [...linkIds] };
      byPath.set(id, path);
      if (!byPod.has(podId)) byPod.set(podId, []);
      byPod.get(podId).push(path);
    }
    function available(link) { return link.up ? Math.max(0, link.capacityMbps - link.reservedMbps) : 0; }

    // Debit the destination access path for live traffic plus the incoming transfer.
    // An inter-pod transfer also crosses the source access path. A traffic quota counts it once.
    function costs(destination, rateMbps, source, transferMbps) {
      const debits = new Map(destination.linkIds.map(id => [id, rateMbps]));
      if (source) for (const id of source.linkIds) {
        if (byLink.get(id).kind === 'quota' && debits.has(id)) continue;
        debits.set(id, (debits.get(id) || 0) + transferMbps);
      }
      return debits;
    }
    function apply(record) {
      for (const { linkId, rateMbps } of record.linkDebits) byLink.get(linkId).reservedMbps += rateMbps;
      reservations.push(record);
    }
    function record(destination, rateMbps, source, checkpointMbps, reservationId, held) {
      const linkDebits = [...costs(destination, rateMbps, source, checkpointMbps)]
        .map(([linkId, rateMbps]) => ({ linkId, rateMbps }));
      return { ok: true, reason: held ? 'previous path held' : 'path capacity available',
        podId: destination.podId, pathId: destination.id, rateMbps, sourcePodId: source?.podId || null,
        sourcePathId: source?.id || null, checkpointMbps, reservationId, held, linkDebits };
    }
    // Preserve previous ownership across a partition. Never choose a fresh path for a held reservation.
    for (const held of heldReservations) {
      const dest = byPath.get(held?.pathId), source = byPath.get(held?.sourcePathId);
      const transfer = held?.checkpointMbps ?? 0;
      if (!dest || dest.podId !== held.podId || !nonnegative(held.rateMbps) || held.rateMbps === 0 ||
          !nonnegative(transfer) || transfer > held.rateMbps ||
          ((held.sourcePodId || held.sourcePathId) && (!source || source.podId !== held.sourcePodId || transfer === 0))) {
        unreconciledHold = true;
        continue;
      }
      apply(record(dest, held.rateMbps, source, transfer, held.reservationId || null, true));
    }

    function plan(podId, demandMbps, options = {}) {
      if (unreconciledHold) return deny('unreconciled prior network reservation');
      const { checkpointMiB = 0, maxTransferSeconds, sourcePodId, reservationId = null } = options;
      if (!nonnegative(demandMbps) || !nonnegative(checkpointMiB) ||
          (checkpointMiB > 0 && !(Number.isFinite(maxTransferSeconds) && maxTransferSeconds > 0)) ||
          (sourcePodId != null && (!label(sourcePodId) || sourcePodId === podId || checkpointMiB === 0))) {
        return deny('invalid bandwidth or checkpoint deadline');
      }
      const checkpointMbps = checkpointMiB > 0 ? checkpointMiB * 1048576 * 8 / 1000000 / maxTransferSeconds : 0;
      const rateMbps = demandMbps + checkpointMbps;
      if (!Number.isFinite(rateMbps) || rateMbps <= 0) return deny('positive reservable bandwidth required');
      const destinations = byPod.get(podId);
      const origins = sourcePodId ? byPod.get(sourcePodId) : [null];
      if (!destinations || !origins) return deny('unknown network endpoint');
      if (reservationId !== null && (!label(reservationId) || reservations.some(r => r.reservationId === reservationId))) {
        return deny('invalid or already reserved network identity');
      }
      for (const dest of destinations) for (const origin of origins) {
        const grant = record(dest, rateMbps, origin, checkpointMbps, reservationId, false);
        if (grant.linkDebits.every(d => available(byLink.get(d.linkId)) >= d.rateMbps)) return grant;
      }
      return deny('network path offline or insufficient shared bandwidth');
    }
    function reserve(podId, demandMbps, options) {
      const grant = plan(podId, demandMbps, options);
      if (grant.ok) apply(grant);
      return structuredClone(grant);
    }
    function snapshot() {
      return { units: 'Mbit/s', unreconciledHold, reservations: structuredClone(reservations),
        links: [...byLink.values()].map(link => ({ ...link, riskGroups: [...link.riskGroups],
          availableMbps: available(link), overcommittedMbps: Math.max(0, link.reservedMbps - link.capacityMbps) })),
        paths: [...byPath.values()].map(path => ({ ...path, linkIds: [...path.linkIds],
          up: path.linkIds.every(id => byLink.get(id).up),
          availableMbps: Math.min(...path.linkIds.map(id => available(byLink.get(id)))) })) };
    }
    return { canReserve: plan, reserve, snapshot };
  }

  function createFleetNetwork(pods, { linkCaps = {}, blockedRiskGroups = [], heldReservations = [] } = {}) {
    const links = [], paths = [], regions = new Set();
    function link(id, capacity, riskGroups, up = true, kind = 'fibre') {
      links.push({ id, kind, capacityMbps: Object.hasOwn(linkCaps, id) ? linkCaps[id] : capacity, riskGroups, up });
    }
    // The common quota is a service allotment, not a claim that all cables share a trench.
    link('uplink-core', 10000, [], true, 'quota');
    for (const pod of pods) {
      if (!label(pod.id) || !label(pod.region) || !Array.isArray(pod.links) || pod.links.length !== 2 ||
          !pod.links.every(value => typeof value === 'boolean')) throw new TypeError('Invalid simulated pod network');
      for (const [index, side] of ['A', 'B'].entries()) {
        const corridor = pod.region + '-corridor-' + side;
        const lastMile = pod.id + '-access-' + side;
        if (!regions.has(corridor)) {
          const risks = [corridor + '-ground'];
          if (pod.region === 'N') risks.push('north-common-works');
          link(corridor, index ? 1200 : 2400, risks);
          regions.add(corridor);
        }
        link(lastMile, index ? 650 : 1200, [lastMile + '-ground'], pod.links[index]);
        paths.push({ id: pod.id + '-' + side, podId: pod.id, linkIds: [lastMile, corridor, 'uplink-core'] });
      }
    }
    if (Object.keys(linkCaps).some(id => !links.some(link => link.id === id))) throw new TypeError('Unknown network limit');
    return createNetwork({ links, paths, blockedRiskGroups, heldReservations });
  }
  return { createNetwork, createFleetNetwork };
});
