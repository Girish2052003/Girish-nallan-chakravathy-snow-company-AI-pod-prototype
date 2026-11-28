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

function currentPod() {
  return snapshot.pods.find((pod) => pod.id === byId('pod-select').value) || snapshot.pods[0];
}

function updateControls() {
  const disabled = pending || !(mode === 'standalone' || serviceReachable);
  for (const button of document.querySelectorAll('[data-action], [data-gateway], #refresh-advisories')) {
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
    ['Dedicated slots active', `${p.pinnedActive} / ${p.pinned}`],
    ['Portable jobs assigned', p.alloc.length],
    [
      'Last gateway job readback',
      dispatch?.received_at
        ? `${jobCount(dispatch.applied)} jobs · ${time(dispatch.received_at)}`
        : 'No readback',
    ],
    [
      'Acknowledgement of plan',
      mode === 'standalone'
        ? 'In-browser model'
        : dispatch?.confirmed &&
            gateway?.health === 'HEALTHY' &&
            snapshot.central &&
            p.links.some(Boolean) &&
            !p.trip &&
            JSON.stringify([...dispatch.applied].sort()) === JSON.stringify([...p.alloc].sort())
          ? 'Last acknowledgement matches the model plan'
          : 'Unconfirmed',
    ],
    [
      'Pending dispatch',
      dispatch?.pending
        ? `Revision ${dispatch.pending.revision}, ${jobCount(dispatch.pending.work)} jobs`
        : '—',
    ],
    ['Power allocation', `${number(p.power)} / ${number(p.cap)} kW`],
    ['Unconfirmed grid reservation', `${number(p.unconfirmedReservedKW ?? 0)} kW`],
    ['Direct / store out / backup / unmet', `${heatSources} kW`],
    ['Demand / heat rejected', `${number(heat.need)} / ${number(heat.rejected)} kW`],
    ['Uncaptured / recovery spill', `${number(heat.uncaptured)} / ${number(heat.recoverySpill)} kW`],
    ['Farm supply regime', heat.regime || '—'],
    [
      'Heat demand estimate',
      heat.demandSource === 'GATEWAY_INDOOR_AND_OUTDOOR_MODEL'
        ? 'Indoor gateway sample + outdoor model'
        : 'Outdoor model',
    ],
    [
      'Reserve at current discharge',
      heat.bufferHours == null ? 'No active discharge' : `${number(heat.bufferHours)} h`,
    ],
    ['Buffer', p.storeCap ? `${number(p.store)} / ${number(p.storeCap)} kWh` : 'No water store'],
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
    : 'Standalone twin. Start the distributed demo to read gateway samples and acknowledgements.';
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
    'Waiting for the signal registry.',
  );
}

function renderAdvisories(s) {
  const feed = s.advisories;
  byId('refresh-advisories').hidden = feed?.mode !== 'live';
  if (!feed) {
    byId('advisories').innerHTML = note(
      'No advisory feed in standalone mode. The risk groups above respond to local exercises.',
    );
    return;
  }
  const streams = Object.entries(feed.streams || {})
    .map(([name, stream]) => `${name.toUpperCase()} ${stream.state || 'unknown'}`)
    .join(' · ');
  const notices = (feed.notices || [])
    .slice(0, 12)
    .map((item) => {
      const isGround = item.kind === 'VALS';
      const classification = isGround
        ? `ground alert level ${item.level ?? 'unknown'}`
        : `aviation colour ${item.aviationColor ?? 'unknown'}`;
      // Advisory content is third-party data. Only link to the official HTTPS origin.
      let link = '';
      try {
        const url = new URL(item.sourceUrl);
        if (url.origin === 'https://api.vedur.is')
          link = ` · <a href="${escapeHtml(url.href)}" target="_blank" rel="noreferrer">Source</a>`;
      } catch {
        /* Embedded fixtures may omit links. */
      }
      return `<div class="notice"><strong>${escapeHtml(item.kind)} · ${escapeHtml(item.volcanoCode)}</strong> · ${escapeHtml(classification)}${link}<br><span class="sub">${item.exercise ? 'Exercise fixture' : 'Published notice'} · ${escapeHtml(time(item.publishedAt))}</span></div>`;
    })
    .join('');
  const exposure = feed.exerciseExposure;
  const geometry = exposure?.exercise
    ? '<h3>Exercise exposure preview</h3>' +
      table(
        ['Pod', 'Affected assets'],
        exposure.impacts.map((i) => [
          i.podId,
          i.reasons.map((r) => `${r.kind} · ${r.assetId}`).join(', '),
        ]),
        'No modeled intersections.',
      )
    : '';
  byId('advisories').innerHTML =
    `<p>${badge(feed.mode === 'fixture' ? 'Offline fixtures' : 'Official feed (read-only)')} ${badge(feed.status, ['replay', 'ok'].includes(feed.status) ? 'dim' : 'warn')}</p>${note(`${feed.attribution || 'Icelandic Meteorological Office'} · ${streams}`)}${note(`Last successful retrieval ${time(feed.lastSuccessAt)} · Last check ${time(feed.checkedAt)}.`)}${notices || note('No notices are available for display. Coverage is unknown.')} ${note('Advisories are informational. They neither set an exercise risk group nor issue a public warning.')}${geometry}`;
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
        ? 'Model control plane connected.'
        : 'Model control plane partitioned. Local protection remains active.',
    );
  if (s.exposure?.exercise) {
    byId('risk-groups').innerHTML += table(
      ['Pod', 'Exercise impact'],
      s.exposure.impacts.map((i) => [i.podId, i.reasons.map((r) => r.effect).join(', ')]),
      'No intersecting dependencies.',
    );
  }
  renderAdvisories(s);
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
    'No capacity report in this model snapshot.',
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
    'No gateway receipts.',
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

async function perform(button) {
  if (!button || button.disabled || pending) return;
  pending = true;
  ++pollVersion;
  updateControls();
  const before = snapshot;
  const action = button.dataset.action;
  const target = button.dataset.gateway;
  const site = currentPod()?.id;
  const label = target ? byId('gateway-status') : byId('action-status');
  label.textContent = 'Applying…';
  try {
    if (action === 'test') runChecks();
    else if (target) {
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
        ' The central view retains the last sample until its freshness window expires.';
  } catch (error) {
    label.textContent = `${button.textContent.trim()} · ${error.message}.`;
    if (mode === 'distributed')
      showError('The requested action could not be confirmed. Check the ledger before trying again.');
  } finally {
    pending = false;
    updateControls();
  }
}

document.addEventListener('click', (event) =>
  perform(event.target.closest('button[data-action],button[data-gateway],#refresh-advisories')),
);
byId('pod-select').addEventListener('change', () => {
  byId('gateway-status').textContent = '';
  renderPod();
});
updateControls();
refresh();
setInterval(refresh, 2000);
