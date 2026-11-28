// Synthetic admission controls. A grid instance belongs to one serialized planning pass.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NexusScheduling = factory();
})(typeof globalThis === "undefined" ? this : globalThis, function () {
  "use strict";

  const levels = ["transmission", "substation", "feeder", "pod"];
  const eea = new Set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO".split(" "));
  const nonnegative = value => Number.isFinite(value) && value >= 0;
  const natural = value => Number.isSafeInteger(value) && value >= 0;
  const label = value => typeof value === "string" && value.trim().length > 0;
  const labels = values => Array.isArray(values) && values.every(label);
  const deny = reason => ({ok: false, reason});

  function createGrid(nodes, {blockedRiskGroups = []} = {}) {
    if (!Array.isArray(nodes) || !nodes.length || !labels(blockedRiskGroups))
      throw new TypeError("Invalid grid or blocked risk groups");
    const grid = new Map();
    const blocked = new Set(blockedRiskGroups);
    for (const {id, kind, parent = null, capKW, baseKW = 0, reserveKW = 0, riskGroups = []} of nodes) {
      if (!label(id) || grid.has(id) || !levels.includes(kind) || !labels(riskGroups) ||
          ![capKW, baseKW, reserveKW].every(nonnegative) || reserveKW > capKW)
        throw new TypeError("Invalid grid node: " + id);
      grid.set(id, {id, kind, parent, limit: capKW - reserveKW, baseKW, used: 0,
        blocked: riskGroups.some(group => blocked.has(group))});
    }

    // A strict parent level prevents loops and missing intermediate limits.
    for (const node of grid.values()) {
      const level = levels.indexOf(node.kind);
      if (level === 0 ? node.parent !== null : grid.get(node.parent)?.kind !== levels[level - 1])
        throw new TypeError("Invalid upstream path: " + node.id);
    }

    const paths = new Map();
    for (const node of grid.values()) {
      const path = [];
      for (let upstream = node; upstream; upstream = grid.get(upstream.parent)) {
        upstream.used += node.baseKW;
        if (!Number.isFinite(upstream.used)) throw new TypeError("Unrepresentable base load");
        path.push(upstream);
      }
      if (node.kind === "pod") paths.set(node.id, path);
    }

    function canReserve(podId, kW) {
      const path = paths.get(podId);
      return Boolean(path && nonnegative(kW) &&
        path.every(node => !node.blocked && node.used + kW <= node.limit));
    }

    function reserve(podId, kW) {
      if (!canReserve(podId, kW)) return false;
      for (const node of paths.get(podId)) node.used += kW;
      return true;
    }

    function snapshot() {
      const values = metric => Object.fromEntries(Array.from(grid, ([id, node]) => [id, metric(node)]));
      return {
        used: values(node => node.used),
        limits: values(node => node.limit),
        headroom: values(node => node.limit - node.used)
      };
    }
    return {canReserve, reserve, snapshot};
  }

  // The time window refers to arriving demand. The machines stay at the permitted site.
  // Hours use UTC in [0,24). A range crossing midnight is supported; omit for 24 h.
  function windowOpen(window, hour) {
    if (window === undefined) return true;
    if (window === null || typeof window !== "object" || Array.isArray(window)) return false;
    const {startUTC, endUTC} = window;
    if (![startUTC, endUTC, hour].every(value => natural(value) && value < 24)) return false;
    return startUTC < endUTC ? startUTC <= hour && hour < endUTC :
      startUTC > endUTC && (hour >= startUTC || hour < endUTC);
  }

  // Each job is an atomic scheduling unit. Independent workloads may submit multiple such
  // units. A tightly coupled unit must fit on a single server in this reference model.
  function checkPlacement(job, site, context = {}) {
    if (!job || !site || !label(site.id) || !label(job.tenant)) return deny("IDENTITY");
    if (job.optIn !== true) return deny("CONSENT");
    if (site.eea !== true || !eea.has(site.country) ||
        !labels(job.allowedCountries) || !job.allowedCountries.includes(site.country)) return deny("RESIDENCY");
    if (!natural(job.gpus) || job.gpus === 0 || !["SLOTS", "WHOLE_SERVER"].includes(job.mode) ||
        !["INDEPENDENT", "TIGHT"].includes(job.coupling) ||
        !["RESTARTABLE", "CHECKPOINT", "PINNED"].includes(job.mobility)) return deny("WORKLOAD_PROFILE");
    if (!labels(site.riskGroups ?? []) || !labels(context.blockedRiskGroups ?? [])) return deny("RISK_UNKNOWN");
    const risks = new Set(context.blockedRiskGroups ?? []);
    if ((site.riskGroups ?? []).some(group => risks.has(group))) return deny("SHARED_RISK");
    if (job.mobility === "PINNED" && job.homeSite !== site.id) return deny("PINNED_SITE");

    if (context.previousSite != null && context.previousSite !== site.id) {
      if (job.mobility === "PINNED") return deny("PINNED_SITE");
      if (context.sourceReleased !== true) return deny("SOURCE_UNCONFIRMED");
      if (job.mobility === "CHECKPOINT" && context.checkpointReady !== true) return deny("CHECKPOINT_MISSING");
    }
    const step = context.step;
    const ready = job.readyStep ?? 0, duration = job.durationSteps ?? 1;
    if (![step, ready, duration].every(natural) || duration === 0 ||
        (job.deadlineStep != null && !natural(job.deadlineStep))) return deny("CLOCK_OR_DEADLINE");
    if (step < ready) return deny("NOT_RELEASED");
    if (job.deadlineStep != null && duration > job.deadlineStep - step) return deny("DEADLINE");
    if (!windowOpen(job.demandWindow, context.utcHour)) return deny("DEMAND_WINDOW");

    const servers = site.servers;
    if (!Array.isArray(servers) || !servers.every(server => server && label(server.id) &&
        natural(server.slots) && natural(server.used) && server.used <= server.slots &&
        (server.tenant === null || label(server.tenant)) &&
        (server.colocated === undefined || typeof server.colocated === "boolean")) ||
        new Set(servers.map(server => server.id)).size !== servers.length) return deny("INVENTORY");
    for (const server of servers) {
      if (server.tenant !== null && server.tenant !== job.tenant) continue;
      // Customer-owned hardware always requires both owner authorization and physical pinning.
      if (server.colocated && (server.tenant !== job.tenant || job.mobility !== "PINNED")) continue;
      if (server.slots - server.used < job.gpus) continue;
      if (job.mode === "WHOLE_SERVER" && server.used !== 0) continue;
      return {ok: true, reason: "ADMISSIBLE", serverId: server.id,
        slots: job.mode === "WHOLE_SERVER" ? server.slots : job.gpus};
    }
    return deny(job.coupling === "TIGHT" ? "NO_SINGLE_SERVER" : "NO_ELIGIBLE_SERVER");
  }

  return {createGrid, checkPlacement};
});
