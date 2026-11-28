'use strict';

const {requireThat} = require('./protocol');

function createWarnings(db, clock) {
  db.exec(`CREATE TABLE IF NOT EXISTS warnings (
    id INTEGER PRIMARY KEY, event_key TEXT UNIQUE, kind TEXT NOT NULL, scope TEXT NOT NULL,
    origin TEXT NOT NULL, audience TEXT NOT NULL, pod_id TEXT, summary TEXT NOT NULL,
    created_at_utc TEXT NOT NULL, delivered_at_utc TEXT, acknowledged_at_utc TEXT
  );
  CREATE TABLE IF NOT EXISTS warning_source_state (stream TEXT PRIMARY KEY, status TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS advisory_last_seen (
    product TEXT NOT NULL, system TEXT NOT NULL, notice_key TEXT NOT NULL, published TEXT NOT NULL,
    PRIMARY KEY(product,system)
  );
  CREATE INDEX IF NOT EXISTS warnings_mailbox ON warnings(pod_id,delivered_at_utc,id)`);
  const insert = db.prepare(`INSERT INTO warnings
    (event_key,kind,scope,origin,audience,pod_id,summary,created_at_utc)
    VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(event_key) DO NOTHING`);
  const timestamp = () => new Date(clock()).toISOString();
  const columns = 'id,kind,scope,origin,audience,pod_id,summary,created_at_utc,delivered_at_utc,acknowledged_at_utc';

  function observe(report) {
    if (report.mode !== 'live') return;
    db.exec('BEGIN');
    try {
      for (const [stream, info] of Object.entries(report.streams)) {
        if (!info.checkedAt) continue;
        const previous = db.prepare('SELECT status FROM warning_source_state WHERE stream=?').get(stream)?.status;
        if (info.state === previous) continue;
        const name = stream.toUpperCase();
        if (previous || info.state !== 'ok') {
          insert.run(null,'SOURCE_STATUS',name,'IMO_FEED_MONITOR','OPERATOR',null,
            name+' retrieval status: '+info.state+'. Equipment and access holds are unchanged.',timestamp());
        }
        db.prepare('INSERT INTO warning_source_state VALUES (?,?) ON CONFLICT(stream) DO UPDATE SET status=excluded.status')
          .run(stream,info.state);
      }
      for (const product of ['VALS','VONA']) {
        if (report.streams[product.toLowerCase()]?.state !== 'ok') continue;
        const initialized = db.prepare('SELECT 1 FROM advisory_last_seen WHERE product=? LIMIT 1').get(product);
        let neutral=0;
        for (const notice of report.notices.filter(n=>n.kind===product && !n.exercise)) {
          const value = product === 'VALS' ? 'ground level '+notice.level : 'aviation colour '+notice.aviationColor;
          const key = JSON.stringify([product,notice.volcanoCode,notice.id,notice.publishedAt,value,notice.noticeNumber ?? null]);
          const previous = db.prepare('SELECT notice_key,published FROM advisory_last_seen WHERE product=? AND system=?')
            .get(product,notice.volcanoCode);
          if (previous && (previous.notice_key===key || previous.published>notice.publishedAt)) continue;
          db.prepare(`INSERT INTO advisory_last_seen VALUES (?,?,?,?) ON CONFLICT(product,system)
            DO UPDATE SET notice_key=excluded.notice_key,published=excluded.published`).run(product,notice.volcanoCode,key,notice.publishedAt);
          const isNeutral = product==='VALS' ? notice.level===0 : notice.aviationColor==='GREEN';
          if (!initialized && isNeutral) {neutral++;continue;}
          insert.run(key,product,notice.volcanoCode,'ICELANDIC_MET_OFFICE','OPERATOR',null,
            product+' '+notice.volcanoCode+' · '+value+' · issued '+notice.publishedAt+'. Advisory for review.',timestamp());
        }
        if(neutral) insert.run('initial-baseline-'+product,'SOURCE_BASELINE',product,'IMO_FEED_MONITOR','OPERATOR',null,
          product+' initial inventory: '+neutral+' background records grouped. See the advisory panel for all systems.',timestamp());
      }
      db.exec('COMMIT');
    } catch (error) {db.exec('ROLLBACK');throw error;}
  }

  // Called inside the same SQLite transaction as the accepted exercise scenario.
  function exercise(action,before,after) {
    let affected, summary;
    const previousPods = new Map(before.pods.map(p => [p.id,p]));
    switch (action) {
      case 'volcano':
        affected = after.exposure.holdPodIds.filter(id => previousPods.get(id)?.hazard !== 'SEVERE');
        summary = 'Volcanic exercise: fictional footprint or shared feeder affects this site.';break;
      case 'road':
        affected = after.access.restrictedPodIds.filter(id => !before.access.restrictedPodIds.includes(id));
        summary = 'Road-closure exercise: technician access restricted.';break;
      case 'watch':
      case 'hazard_stale':
        affected = after.pods.filter(p => p.hazard !== previousPods.get(p.id)?.hazard).map(p => p.id);
        summary = action === 'watch' ? 'Volcanic watch exercise: new movable workloads restricted.' :
          'Source outage exercise: volcanic context is unknown.';break;
      case 'ash':
        affected = after.pods.filter(p => !p.cooling && previousPods.get(p.id)?.cooling).map(p => p.id);
        summary = 'Ash exercise: air cooling path unavailable.';break;
      default: return;
    }
    if (!affected.length) return;
    const kind='EXERCISE_'+action.toUpperCase(), at=timestamp();
    insert.run(null,kind,'SW','SYNTHETIC_EXERCISE','OPERATOR',null,
      summary+' Affected pods: '+affected.join(', ')+'.',at);
    for(const id of affected) {
      insert.run(null,kind,id,'SYNTHETIC_EXERCISE','FARM_CABINET',id,summary,at);
    }
  }

  function mailbox(pod) {
    return db.prepare(`SELECT id,pod_id,kind,summary,created_at_utc FROM warnings
      WHERE audience='FARM_CABINET' AND pod_id=? AND delivered_at_utc IS NULL ORDER BY id LIMIT 32`).all(pod);
  }
  function recordDelivery(pod,ids) {
    for(const id of ids || []) {
      const updated = db.prepare(`UPDATE warnings SET delivered_at_utc=coalesce(delivered_at_utc,?)
        WHERE id=? AND audience='FARM_CABINET' AND pod_id=?`).run(timestamp(),id,pod);
      requireThat(updated.changes === 1,'Cabinet receipt outside pod mailbox',403);
    }
  }
  function acknowledge(id) {
    requireThat(Number.isSafeInteger(id) && id>0,'Invalid warning ID');
    const result = db.prepare('UPDATE warnings SET acknowledged_at_utc=coalesce(acknowledged_at_utc,?) WHERE id=?')
      .run(timestamp(),id);
    requireThat(result.changes === 1,'Unknown warning',404);
  }
  function snapshot(before = null) {
    if (before === null) return db.prepare('SELECT '+columns+' FROM warnings ORDER BY id DESC LIMIT 250').all();
    requireThat(Number.isSafeInteger(before) && before>0,'Invalid warning history cursor');
    return db.prepare('SELECT '+columns+' FROM warnings WHERE id<? ORDER BY id DESC LIMIT 250').all(before);
  }
  return {observe,exercise,mailbox,recordDelivery,acknowledge,snapshot};
}

module.exports = {createWarnings};
