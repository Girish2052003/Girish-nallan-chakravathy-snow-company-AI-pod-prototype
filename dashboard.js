'use strict';

// UI reads the same model shape from a local service or the in-browser twin.
// Once a service is detected, connection loss always preserves its last snapshot.
const byId = (id) => document.getElementById(id);
const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const number = (value) =>
  Number.isFinite(value) ? value.toLocaleString('en', { maximumFractionDigits: 1 }) : '—';
const time = (value) =>
  value
    ? String(value)
        .replace('T', ' ')
        .replace(/\.\d{3}Z$/, 'Z')
    : '—';
const named = (value) => String(value).replaceAll('_', ' ').toLowerCase();
const labels = {
  CLEAR: 'Clear (exercise)',
  SEVERE: 'Severe (exercise)',
  UNKNOWN: 'Unknown',
  WATCH: 'Watch (exercise)',
};
const unitNames = { Cel: '°C', 'kW.h': 'kWh', 1: '' };
const badge = (label, tone = 'dim') => `<span class="pill ${tone}">${escapeHtml(label)}</span>`;
const facts = (rows) =>
  `<dl class="facts">${rows.map(([label, value]) => `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`).join('')}</dl>`;
const note = (text) => `<p class="note">${escapeHtml(text)}</p>`;
const table = (headers, rows, empty) =>
  rows.length
    ? `<table><thead><tr>${headers.map((h) => `<th scope="col">${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    : note(empty);
let snapshot,
  engine,
  mode = 'connecting',
  pending = false,
  polling = false,
  pollVersion = 0,
  serviceReachable = false;

let warningPage = null;
const warningCursors = [];
const actionButtons = '[data-action], [data-gateway], [data-warning-ack], #refresh-advisories, #earlier-warnings, #newer-warnings';

function currentPod() {
  return snapshot.pods.find((pod) => pod.id === byId('pod-select').value) || snapshot.pods[0];
}

function updateControls() {
  const disabled = pending || !(mode === 'standalone' || serviceReachable);
  for (const button of document.querySelectorAll(actionButtons)) {
    button.disabled = disabled;
  }
}

function showError(text) {
  byId('service-error').textContent = text;
  byId('service-error').hidden = !text;
}

function renderPod() {
  const p = currentPod();
  if (!p) return;
  const heat = p.heat;
  const gateway = (snapshot.gateways || []).find((g) => g.pod_id === p.id);
  const dispatch = (snapshot.dispatch || []).find((d) => d.pod_id === p.id);
  const devices = (snapshot.devices || []).filter((d) => d.pod_id === p.id);
  const jobCount = (value) => (Array.isArray(value) ? value.length : 'unknown');
  const heatSources = [heat.direct, heat.discharge, heat.backup, heat.unmet].map(number).join(' / ');
  byId('pod-detail').innerHTML = facts([
    ['Profile', p.kind === 'air' ? 'XS · air recovery' : '40 ft · liquid recovery'],
    ['Reserved server slots in use', `${p.pinnedActive} / ${p.pinned}`],
    ['Portable jobs assigned', p.alloc.length],
    [
      'Jobs last confirmed by the gateway',
      dispatch?.received_at
        ? `${jobCount(dispatch.applied)} jobs · ${time(dispatch.received_at)}`
        : 'No readback',
    ],
    [
      'Did the pod confirm the plan?',
      mode === 'standalone'
        ? 'In-browser model'
        : dispatch?.confirmed &&
            gateway?.health === 'HEALTHY' &&
            snapshot.central &&
            p.links.some(Boolean) &&
            !p.trip &&
            JSON.stringify([...dispatch.applied].sort()) === JSON.stringify([...p.alloc].sort())
          ? 'The pod confirmed this plan'
          : 'Unconfirmed',
    ],
    [
      'Jobs waiting to be sent',
      dispatch?.pending
        ? `Revision ${dispatch.pending.revision}, ${jobCount(dispatch.pending.work)} jobs`
        : '—',
    ],
    ['Power used / limit', `${number(p.power)} / ${number(p.cap)} kW`],
    ['Power set aside while a reply is missing', `${number(p.unconfirmedReservedKW ?? 0)} kW`],
    ['Heat from the pod / store / backup / still needed', `${heatSources} kW`],
    ['Heat the farm needs / heat released outside', `${number(heat.need)} / ${number(heat.rejected)} kW`],
    ['Heat missed at the pod / extra recovered heat released', `${number(heat.uncaptured)} / ${number(heat.recoverySpill)} kW`],
    ['Farm heating mode', heat.regime || '—'],
    [
      'Heat demand estimate',
      heat.demandSource === 'GATEWAY_INDOOR_AND_OUTDOOR_MODEL'
        ? 'Indoor reading and estimated outdoor temperature'
        : 'Estimated outdoor temperature',
    ],
    [
      'Time the stored heat will last at this rate',
      heat.bufferHours == null ? 'Stored heat is not being used' : `${number(heat.bufferHours)} h`,
    ],
    ['Stored heat / capacity', p.storeCap ? `${number(p.store)} / ${number(p.storeCap)} kWh` : 'No water store'],
    ['Outdoor / forecast', `${number(p.outside)} / ${number(p.forecast)} °C`],
    ['Farm heat target', `${number(p.target)} °C`],
    ['Model fibre routes', p.links.map((up, i) => `${i + 1} ${up ? 'up' : 'down'}`).join(' · ')],
    ['Protective state', p.trip ? `Latched · ${p.reason}` : 'No model latch'],
    ['Model risk group', `${p.risk} · ${labels[p.hazard] || p.hazard}`],
    [
      'Technician access',
      snapshot.access?.restrictedPodIds?.includes(p.id) ? 'Restricted in exercise' : 'Open in exercise',
    ],
  ]);
  const distributed = mode === 'distributed';
  byId('gateway-controls').hidden = !(distributed && snapshot.gatewayControls === true);
  byId('gateway-description').textContent = distributed
    ? `${gateway?.health || 'UNKNOWN'} · Last central receipt ${time(gateway?.received_at_utc)} · Sequence ${gateway?.sequence ?? '—'}.`
    : 'Browser-only model. Run node runtime/demo.js to see readings and replies from the five gateways.';
  const prettyValue = (d) => {
    if (d.value == null) return 'Unavailable';
    if (typeof d.value === 'boolean') return d.value ? 'Yes' : 'No';
    return `${number(d.value)} ${unitNames[d.unit] ?? d.unit}`.trim();
  };
  const featured = [
    'greenhouse_temperature',
    'regulator_request',
    'regulator_feedback',
    'local_cabinet_alarm',
    p.kind === 'air' ? 'extractor_running' : 'coolant_flow',
  ];
  const summaries = featured.map((id) => devices.find((d) => d.quantity === id)).filter(Boolean);
  byId('sensor-summary').innerHTML = summaries.length
    ? facts(summaries.map((d) => [named(d.quantity), `${prettyValue(d)} · ${d.quality}`]))
    : '';
  byId('all-sensors').hidden = !distributed;
  byId('sensor-data').innerHTML = table(
    ['Quantity / owner', 'Value', 'Quality', 'Observed UTC', 'Received UTC'],
    devices.map((d) => [
      `${named(d.quantity)} · ${d.owner || '—'}`,
      prettyValue(d),
      d.quality,
      time(d.observed_at_utc),
      time(d.received_at_utc),
    ]),
    'Waiting for the list of sensors and devices.',
  );
}

function noticeCell(item) {
  if (!item) return 'No record received';
  const isGround = item.kind === 'VALS';
  const classification = isGround ? `Level ${item.level}` : item.aviationColor;
  let link = '';
  if (!item.exercise && item.sourceUrl) {
    try {
      const url = new URL(item.sourceUrl);
      if (url.origin === 'https://api.vedur.is') {
        link = `<a class="sub" href="${escapeHtml(url.href)}" target="_blank" rel="noreferrer" aria-label="${escapeHtml(item.kind)} source for ${escapeHtml(item.volcanoCode)}">Source</a>`;
      }
    } catch {
      // Preserve the record even if the source link is unusable.
    }
  }
  return `<strong>${escapeHtml(classification)}</strong><span class="sub stamp">${escapeHtml(time(item.publishedAt))}</span>${link}`;
}

// Preserve keyboard focus and scroll position during polls that repeat a list.
function renderWhenChanged(id, html) {
  const element = byId(id);
  if (element.lastMarkup !== html) {
    element.innerHTML = html;
    element.lastMarkup = html;
  }
}

function renderAdvisories(s) {
  const feed = s.advisories;
  byId('refresh-advisories').hidden = feed?.mode !== 'live';
  const records = byId('advisory-records');
  records.hidden = !feed?.notices?.length;
  if (!feed) {
    byId('advisory-status').innerHTML = note(
      'No advisory feed in standalone mode. The risk groups above respond to local exercises.',
    );
    return;
  }
  const streams = Object.entries(feed.streams || {})
    .map(([name, stream]) => `${name.toUpperCase()} ${stream.state || 'unknown'}`)
    .join(' · ');
  byId('advisory-status').innerHTML =
    `<p>${badge(feed.mode === 'fixture' ? 'Offline fixtures' : 'Official feed (read-only)')} ${badge(feed.status, ['replay', 'ok'].includes(feed.status) ? 'dim' : 'warn')}</p>` +
    note(`${feed.attribution || 'Icelandic Meteorological Office'} · ${streams}`) +
    note(`Last successful update ${time(feed.lastSuccessAt)} · Last check ${time(feed.checkedAt)}.`);
  const bySystem = new Map();
  for (const notice of feed.notices || []) {
    if (!bySystem.has(notice.volcanoCode)) bySystem.set(notice.volcanoCode, {});
    bySystem.get(notice.volcanoCode)[notice.kind] = notice;
  }
  const rows = [...bySystem].sort(([a], [b]) => a.localeCompare(b))
    .map(([code, products]) => `<tr><th scope="row">${escapeHtml(code)}</th><td>${noticeCell(products.VALS)}</td><td>${noticeCell(products.VONA)}</td></tr>`);
  if (rows.length) {
    renderWhenChanged('advisory-records', `<table><caption>${feed.notices.length} records · ${rows.length} volcanic system${rows.length === 1 ? '' : 's'} · issue times in UTC</caption><thead><tr><th scope="col">System</th><th scope="col">VALS · ground level</th><th scope="col">VONA · aviation colour</th></tr></thead><tbody>${rows.join('')}</tbody></table>`);
  } else {
    byId('advisory-status').innerHTML += note('No notices are available. Coverage is unknown.');
  }
  const exposure = feed.exerciseExposure;
  renderWhenChanged('exposure-preview', note('The feed shows official notices. The exercise sets the site restrictions in this demo.') +
    (exposure?.exercise ? '<h3>What this exercise affects</h3>' +
      table(
        ['Pod', 'Affected assets'],
        exposure.impacts.map((i) => [i.podId, i.reasons.map((r) => `${r.kind} · ${r.assetId}`).join(', ')]),
        'This exercise reaches none of the listed sites or links.',
      ) : ''));
}

function renderWarnings(s) {
  byId('warning-inbox').hidden = !Array.isArray(s.warnings);
  if (!Array.isArray(s.warnings)) return;
  const page = warningPage ?? s.warnings;
  const unread = page.filter(w => !w.acknowledged_at_utc).length;
  const count = `${unread} awaiting acknowledgement · ${page.length} shown · ${warningPage ? 'history page ' + (warningCursors.length + 1) : 'latest warnings'}`;
  byId('earlier-warnings').hidden = page.length !== 250;
  byId('newer-warnings').hidden = !warningCursors.length;
  byId('warning-pages').hidden = page.length !== 250 && !warningCursors.length;
  if (byId('warning-count').textContent !== count) byId('warning-count').textContent = count;
  const rows = page.map(w => {
    const cabinet = w.audience === 'FARM_CABINET';
    const destination = cabinet ? `Farm cabinet · ${w.pod_id}` : 'Fleet operator';
    const delivery = cabinet ? w.delivered_at_utc ? `Gateway received ${time(w.delivered_at_utc)}` : 'Awaiting gateway receipt' : 'In operator inbox';
    const ack = w.acknowledged_at_utc ? `Acknowledged ${escapeHtml(time(w.acknowledged_at_utc))}`
      : `<button type="button" data-warning-ack="${escapeHtml(w.id)}" aria-label="Acknowledge ${escapeHtml(destination)} warning ${escapeHtml(w.id)}">Acknowledge</button>`;
    return `<tr data-warning-id="${escapeHtml(w.id)}"><td><strong>${escapeHtml(destination)}</strong><span class="sub stamp">${escapeHtml(delivery)}</span></td><td><strong>${escapeHtml(w.summary)}</strong><span class="sub stamp">${escapeHtml(w.origin)} · ${escapeHtml(w.kind)} · ${escapeHtml(w.scope)}</span></td><td>${escapeHtml(time(w.created_at_utc))}</td><td>${ack}</td></tr>`;
  });
  renderWhenChanged('warning-rows', rows.length ?
    `<table><thead><tr><th scope="col">Destination / delivery</th><th scope="col">Warning / source</th><th scope="col">Recorded UTC</th><th scope="col">Operator awareness</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
    : note('No warnings recorded.'));
}

function render(s) {
  snapshot = s;
  const gatewayByPod = new Map((s.gateways || []).map((g) => [g.pod_id, g]));
  const total = (field) => s.pods.reduce((sum, p) => sum + field(p), 0);
  byId('mode').textContent = mode === 'distributed' ? 'Distributed simulation' : 'Standalone simulation';
  byId('clock').textContent =
    `Model step ${s.step} · ${(s.step * s.dtHours).toFixed(2)} simulated hours`;
  const stats = [
    [
      'Portable jobs placed (model)',
      `${s.jobs.filter((j) => j.state === 'RUNNING').length} / ${s.jobs.length}`,
      `${s.queued} queued · ${s.held} held`,
    ],
    ['Electricity', `${number(total((p) => p.power))} kW`, 'Modeled pod draw'],
    ['Useful direct heat', `${number(total((p) => p.heat.direct))} kW`, 'Delivered to simulated farms'],
    [
      'Unmet heat',
      `${number(total((p) => p.heat.unmet))} kW`,
      `${number(total((p) => p.store))} kWh in water stores`,
    ],
  ];
  byId('stats').innerHTML = stats
    .map(
      ([title, value, detail]) =>
        `<div class="stat"><small>${escapeHtml(title)}</small><strong>${escapeHtml(value)}</strong><span>${escapeHtml(detail)}</span></div>`,
    )
    .join('');
  byId('pod-rows').innerHTML = s.pods
    .map(
      (p) =>
        `<tr><td><span class="pod-name">${escapeHtml(p.id)}</span><span class="sub">${escapeHtml(p.name)}</span></td><td>${badge(p.status, p.trip ? 'danger' : p.status === 'AVAILABLE' ? '' : 'warn')}</td><td>${p.alloc.length}</td><td>${number(p.heat.direct)} kW</td><td>${p.storeCap ? `${number(p.store)} kWh` : 'Air only'}</td><td>${escapeHtml(mode === 'distributed' ? (gatewayByPod.get(p.id)?.health ?? 'UNKNOWN') : 'Browser model')}</td></tr>`,
    )
    .join('');
  const select = byId('pod-select');
  const podIds = s.pods.map((p) => p.id).join(',');
  if (select.dataset.ids !== podIds) {
    const prior = select.value;
    select.replaceChildren(...s.pods.map((p) => new Option(`${p.id} · ${p.name}`, p.id)));
    select.dataset.ids = podIds;
    if (s.pods.some((p) => p.id === prior)) select.value = prior;
  }
  renderPod();
  byId('risk-groups').innerHTML =
    Object.entries(s.hazards)
      .map(
        ([id, status]) =>
          `<div class="group-row"><span>${escapeHtml(id)}</span>${badge(labels[status] || status, status === 'SEVERE' ? 'danger' : status === 'CLEAR' ? '' : 'warn')}</div>`,
      )
      .join('') +
    note(
      s.central
        ? 'The test fleet is connected to its central controller.'
        : 'The test fleet lost its link to the central controller. Local protection is still active.',
    );
  if (s.exposure?.exercise) {
    byId('risk-groups').innerHTML += table(
      ['Pod', 'Exercise impact'],
      s.exposure.impacts.map((i) => [i.podId, i.reasons.map((r) => r.effect).join(', ')]),
      'This exercise affects none of the listed sites or links.',
    );
  }
  renderAdvisories(s);
  renderWarnings(s);
  const resourceKind = (id) =>
    id === 'TX'
      ? 'transmission'
      : s.pods.some((p) => p.id === id)
        ? 'pod'
        : s.pods.some((p) => p.feeder === id)
          ? 'feeder'
          : 'substation';
  byId('grid').innerHTML = Object.entries(s.limits)
    .map(([id, limit]) => {
      const excess = s.inheritedExcessKW?.[id];
      const fraction = limit > 0 ? Math.max(0, Math.min(100, (s.used[id] / limit) * 100)) : 0;
      return `<div class="group-row"><span>${escapeHtml(id)} · ${resourceKind(id)}</span><strong>${number(s.used[id])} / ${number(limit)} kW</strong></div><div class="meter" aria-hidden="true"><span style="width:${fraction}%"></span></div>${excess ? note(`Outstanding reservations exceed this limit by ${number(excess)} kW.`) : ''}`;
    })
    .join('');
  const links = (s.network?.links || []).slice().sort((a, b) => a.availableMbps - b.availableMbps);
  byId('network').innerHTML = table(
    ['Link', 'State', 'Reserved / capacity (Mbps)', 'Free (Mbps)'],
    links.map((link) => [
      link.id,
      !link.up
        ? 'Down'
        : link.overcommittedMbps > 0
          ? `Overcommitted by ${number(link.overcommittedMbps)} Mbps`
          : 'Up',
      `${number(link.reservedMbps)} / ${number(link.capacityMbps)}`,
      number(link.availableMbps),
    ]),
    'Waiting for the link capacity report.',
  );
  byId('decisions').innerHTML = table(
    ['Step', 'Event / scope', 'Decision'],
    s.events.slice(0, 60).map((e) => [e.step, `${e.type} · ${e.site}`, e.detail]),
    'No decisions recorded.',
  );
  byId('jobs').innerHTML = table(
    ['Job / tenant', 'Class', 'Pod / server', 'State', 'Decision'],
    s.jobs.map((j) => [
      `${j.id} · ${j.tenant || '—'}`,
      j.kind,
      `${j.site || '—'} / ${j.server || '—'}`,
      j.state,
      j.reason || '—',
    ]),
    'No jobs.',
  );
  const noIncidents =
    mode === 'distributed'
      ? 'No gateway incidents reported.'
      : 'Gateway incidents require the distributed demo.';
  byId('incidents').innerHTML = table(
    ['Received UTC', 'Pod', 'Incident'],
    (s.incidents || [])
      .slice(0, 30)
      .map((i) => [time(i.received_at_utc), i.pod_id, `${i.type} · ${i.detail}`]),
    noIncidents,
  );
  byId('receipts').innerHTML = table(
    ['Received UTC', 'Pod', 'Sequence', 'Local hold'],
    (s.receipts || [])
      .slice(0, 30)
      .map((r) => [time(r.received_at_utc), r.pod_id, r.sequence, r.local_hold ? 'Latched' : 'Clear']),
    'No gateway messages received yet.',
  );
}

async function request(path, payload) {
  const options = { cache: 'no-store', signal: AbortSignal.timeout(12000) };
  if (payload !== undefined)
    Object.assign(options, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  const response = await fetch(path, options);
  if (!response.ok) throw Error(`Service returned HTTP ${response.status}`);
  return response.json();
}

function accept(s) {
  if (s.mode !== 'distributed-simulation' || !Array.isArray(s.pods))
    throw Error('Unexpected fleet response');
  serviceReachable = true;
  mode = 'distributed';
  render(s);
  showError('');
}

function standalone() {
  mode = 'standalone';
  engine = createNexus();
  render(engine.snapshot());
  showError('');
}

function unreachable(error) {
  serviceReachable = false;
  byId('mode').textContent = 'Central service unreachable';
  const note = snapshot
    ? 'Showing the last received snapshot.'
    : 'Waiting for the first service snapshot.';
  showError(`${note} Retrying the connection. ${error.message}`);
}

async function refresh() {
  if (mode === 'standalone' || pending || polling) return;
  polling = true;
  const generation = pollVersion;
  try {
    if (location.protocol === 'file:') {
      standalone();
      return;
    }
    if (mode === 'connecting') {
      const r = await fetch('/api/fleet', { cache: 'no-store', signal: AbortSignal.timeout(12000) });
      if (r.status === 404) {
        standalone();
        return;
      }
      if (!r.ok) throw Error(`Service returned HTTP ${r.status}`);
      const s = await r.json();
      if (generation === pollVersion) accept(s);
    } else {
      const s = await request('/api/fleet');
      if (generation === pollVersion) accept(s);
    }
  } catch (error) {
    if (generation === pollVersion) unreachable(error);
  } finally {
    polling = false;
    updateControls();
  }
}

function runChecks() {
  const results = runNexusTests();
  const passed = results.filter((r) => r.pass).length;
  byId('result').textContent =
    results
      .map((r) => `${r.pass ? 'PASS' : 'FAIL'} — ${r.name}${r.error ? ` · ${r.error}` : ''}`)
      .join('\n') + `\n\n${passed} / ${results.length} browser model checks passed.`;
  byId('result').hidden = false;
}

async function readWarningPage(before) {
  const history = await request('/api/warnings?before=' + encodeURIComponent(before));
  if (!Array.isArray(history.warnings)) throw Error('Unexpected warning history response');
  return history.warnings;
}

async function perform(button) {
  if (!button || button.disabled || pending) return;
  pending = true;
  ++pollVersion;
  updateControls();
  const before = snapshot;
  const action = button.dataset.action;
  const target = button.dataset.gateway;
  const site = currentPod()?.id;
  const warningId = button.dataset.warningAck;
  const paging = button.id === 'earlier-warnings' || button.id === 'newer-warnings';
  const label = byId(warningId !== undefined || paging ? 'warning-action-status' : target ? 'gateway-status' : 'action-status');
  label.textContent = 'Applying…';
  try {
    if (action === 'test') runChecks();
    else if (warningId !== undefined) {
      const warning = (warningPage ?? snapshot.warnings).find(w => String(w.id) === warningId);
      if (!warning) throw Error('Warning is no longer present.');
      const updated = await request('/api/warnings/ack', { id: warning.id });
      if (warningPage) warningPage = await readWarningPage(warningCursors.at(-1));
      accept(updated);
      label.textContent = `Warning ${warningId} acknowledged by the fleet operator.`;
      label.focus({preventScroll: true});
      return;
    } else if (paging) {
      if (button.id === 'earlier-warnings') {
        const before = (warningPage ?? snapshot.warnings).at(-1).id;
        warningPage = await readWarningPage(before);
        warningCursors.push(before);
      } else {
        const before = warningCursors.at(-2);
        warningPage = before === undefined ? null : await readWarningPage(before);
        warningCursors.pop();
      }
      renderWarnings(snapshot);
      label.textContent = byId('warning-count').textContent;
      label.focus({preventScroll: true});
      return;
    } else if (target) {
      accept(await request('/api/gateway', { pod_id: site, action: target }));
    } else if (button.id === 'refresh-advisories') {
      accept(await request('/api/advisories/refresh', {}));
    } else if (mode === 'distributed') {
      accept(await request('/api/scenario', { id: action }));
    } else {
      if (action === 'reset') engine.reset();
      else if (action === 'tick') engine.tick();
      else if (action === 'advance') for (let i = 0; i < 12; i++) engine.tick();
      else engine.scenario(action);
      render(engine.snapshot());
    }
    if (action === 'reset') byId('result').hidden = true;
    label.textContent = `${button.textContent.trim()} · ${target ? `${site}, gateway acknowledged` : 'complete'}.`;
    if (action === 'cold') {
      const easternCount = (s) => s.pods.find((p) => p.id === 'L-03').alloc.length;
      label.textContent += ` Eastern water pod L-03: ${easternCount(before)} → ${easternCount(snapshot)} portable jobs in the model plan.`;
    } else if (['volcano', 'clear_hazard', 'reopen_road', 'review'].includes(action)) {
      const held = snapshot.pods.filter((p) => p.trip).map((p) => p.id);
      label.textContent += ` Pods on protective hold: ${held.join(', ') || 'none'}. Portable jobs queued: ${snapshot.queued}.`;
    }
    if (target === 'disconnect')
      label.textContent +=
        ' The control room keeps the last reading and marks it stale once it is too old.';
  } catch (error) {
    label.textContent = `${button.textContent.trim()} · ${error.message}.`;
    if (mode === 'distributed')
      showError('The requested action could not be confirmed. Check Decisions before trying again.');
  } finally {
    pending = false;
    updateControls();
  }
}

document.addEventListener('click', (event) =>
  perform(event.target.closest(actionButtons)),
);
byId('pod-select').addEventListener('change', () => {
  byId('gateway-status').textContent = '';
  renderPod();
});
updateControls();
refresh();
setInterval(refresh, 2000);
