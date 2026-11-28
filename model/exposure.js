// Classroom geometry. These integer coordinates are invented local metres, with no geographic origin.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NexusExposure = factory();
})(globalThis, function () {
  'use strict';

  const footprint = {
    volcano: [[20, 20], [40, 20], [40, 40], [20, 40]],
    road: [[8, 12], [12, 12], [12, 14], [8, 14]]
  };
  const locations = {
    'XS-01': [20, 90], 'L-02': [45, 90], 'L-03': [90, 80],
    'XS-04': [25, 30], 'L-05': [60, 30]
  };
  const southwest = ['XS-04', 'L-05'];
  const routes = [
    { id: 'SW-ACCESS', kind: 'road', points: [[0, 13], [18, 13], [30, 28], [55, 28], [62, 30]], users: southwest },
    { id: 'S1', kind: 'power', points: [[6, 24], [49, 24], [51, 28]], users: southwest },
    { id: 'SW-FIBRE-A', kind: 'fibre', points: [[4, 36], [54, 36], [60, 35]], users: southwest },
    { id: 'SW-FIBRE-B', kind: 'fibre', points: [[0, 50], [65, 50]], users: southwest }
  ];

  // With coordinates bounded to ±10^6 the integer cross products stay exact in a JS Number.
  function point(value) {
    if (!Array.isArray(value) || value.length !== 2 ||
        !value.every(n => Number.isSafeInteger(n) && Math.abs(n) <= 1000000)) {
      throw new TypeError('Expected a bounded two-dimensional exercise point');
    }
    return value;
  }
  function samePoint(a, b) { return a[0] === b[0] && a[1] === b[1]; }
  function cross(a, b, c) {
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  }
  function onSegment(a, b, p) {
    return cross(a, b, p) === 0 &&
      p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) &&
      p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
  }
  function intersects(a, b, c, d) {
    if (onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b)) return true;
    return Math.sign(cross(a, b, c)) * Math.sign(cross(a, b, d)) < 0 &&
      Math.sign(cross(c, d, a)) * Math.sign(cross(c, d, b)) < 0;
  }
  function polygonEdges(ring) {
    if (!Array.isArray(ring) || ring.length < 3 || ring.length > 256) throw new TypeError('Invalid exercise footprint');
    const vertices = ring.map(point);
    if (samePoint(vertices[0], vertices.at(-1))) vertices.pop();
    if (vertices.length < 3) throw new TypeError('Footprint needs three vertices');
    const edges = vertices.map((p, i) => [p, vertices[(i + 1) % vertices.length]]);
    for (const [i, [a, b]] of edges.entries()) {
      if (samePoint(a, b)) throw new TypeError('Zero-length footprint edge');
      const next = edges[(i + 1) % edges.length][1];
      if (onSegment(a, b, next) || onSegment(b, next, a)) throw new TypeError('Footprint doubles back');
      for (let j = i + 2; j < edges.length; j++) {
        if ((j + 1) % edges.length === i) continue;
        if (intersects(a, b, ...edges[j])) throw new TypeError('Self-intersecting footprint');
      }
    }
    if (vertices.every(p => cross(vertices[0], vertices[1], p) === 0)) throw new TypeError('Footprint has zero area');
    return edges;
  }
  function contains(edges, p) {
    let inside = false;
    for (const [a, b] of edges) {
      if (onSegment(a, b, p)) return true;
      if ((a[1] > p[1]) !== (b[1] > p[1]) && (cross(a, b, p) > 0) === (b[1] > a[1])) inside = !inside;
    }
    return inside;
  }
  function lineHit(edges, points) {
    if (points.some(p => contains(edges, p))) return true;
    return points.slice(1).some((p, i) => edges.some(([a, b]) => intersects(a, b, points[i], p)));
  }

  // A single coordinate pair represents a site. A sequence of pairs represents a route.
  function intersectsFootprint(ring, geometry) {
    const edges = polygonEdges(ring);
    if (Array.isArray(geometry) && Array.isArray(geometry[0])) {
      if (geometry.length < 2 || geometry.length > 256) throw new TypeError('Invalid route');
      return lineHit(edges, geometry.map(point));
    }
    return contains(edges, point(geometry));
  }

  function fixtureExposure(scenario = 'volcano') {
    if (!Object.hasOwn(footprint, scenario)) throw new TypeError('Unknown exposure exercise');
    const ring = footprint[scenario];
    const edges = polygonEdges(ring);
    const direct = Object.keys(locations).filter(id => contains(edges, locations[id])).sort();
    const hits = routes.filter(route => lineHit(edges, route.points));
    const effects = { power: 'shared power exposure', road: 'inspection access restricted', fibre: 'fibre path exposed' };
    const impacts = [];
    for (const podId of Object.keys(locations).sort()) {
      const reasons = direct.includes(podId) ? [{ assetId: podId, kind: 'site', effect: 'pod footprint exposed' }] : [];
      const dependencies = hits.filter(route => route.users.includes(podId));
      reasons.push(...dependencies.map(route => ({ assetId: route.id, kind: route.kind, effect: effects[route.kind] })));
      if (!reasons.length) continue;
      const affectedFibre = dependencies.filter(route => route.kind === 'fibre').length;
      const totalFibre = routes.filter(route => route.kind === 'fibre' && route.users.includes(podId)).length;
      impacts.push({
        podId, reasons, hold: direct.includes(podId) || dependencies.some(route => route.kind === 'power'),
        accessRestricted: dependencies.some(route => route.kind === 'road'),
        network: affectedFibre === 0 ? 'unaffected' : affectedFibre < totalFibre ? 'degraded' : 'unavailable'
      });
    }
    return {
      exercise: true, scenario, coordinates: 'synthetic local metres', footprint: ring.map(p => [...p]),
      intersectedAssets: [...direct.map(id => ({ id, kind: 'site' })), ...hits.map(({ id, kind }) => ({ id, kind }))],
      directlyExposedPodIds: direct, affectedPodIds: impacts.map(i => i.podId),
      holdPodIds: impacts.filter(i => i.hold).map(i => i.podId),
      accessRestrictedPodIds: impacts.filter(i => i.accessRestricted).map(i => i.podId),
      degradedNetworkPodIds: impacts.filter(i => i.network === 'degraded').map(i => i.podId), impacts
    };
  }
  return { intersectsFootprint, fixtureExposure };
});
