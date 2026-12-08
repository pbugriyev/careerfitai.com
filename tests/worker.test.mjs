import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {stateEmailDomain} from '../worker/src/index.js';

class MemoryDb {
  constructor() {
    this.insights = [];
    this.early = [];
    this.rates = [];
  }
  prepare(sql) {
    const text = sql.replace(/\s+/g, ' ').trim();
    const self = this;
    return {
      bind(...args) {
        return {
          async run() { return self.exec(text, args).run; },
          async first() { return self.exec(text, args).first; },
          async all() { return {results: self.exec(text, args).all}; }
        };
      }
    };
  }
  exec(sql, args) {
    const empty = {run: {success: true}, first: null, all: []};
    if (sql.startsWith('INSERT INTO insights')) {
      this.insights.push({
        id: args[0], created_at: args[1], department: args[2], tenure: args[3],
        role_band: args[4], ratings_json: args[5], comment: args[6],
        verified_domain: args[7], status: args[8]
      });
      return empty;
    }
    if (sql.startsWith('INSERT INTO early_access')) {
      this.early.push({id: args[0], created_at: args[1], name: args[2], email: args[3], department: args[4]});
      return empty;
    }
    if (sql.startsWith('INSERT INTO rate_limit')) {
      this.rates.push({ip: args[0], route: args[1], window_start: args[2], count: 1});
      return empty;
    }
    if (sql.startsWith('SELECT count, window_start')) {
      const row = this.rates.find(r => r.ip === args[0] && r.route === args[1]) || null;
      return {run: empty.run, first: row, all: row ? [row] : []};
    }
    if (sql.startsWith('UPDATE rate_limit SET window_start')) {
      const row = this.rates.find(r => r.ip === args[1] && r.route === args[2]);
      if (row) { row.window_start = args[0]; row.count = 1; }
      return empty;
    }
    if (sql.startsWith('UPDATE rate_limit SET count')) {
      const row = this.rates.find(r => r.ip === args[0] && r.route === args[1]);
      if (row) row.count += 1;
      return empty;
    }
    if (sql.includes('FROM insights WHERE status')) {
      const rows = this.insights.filter(r => r.status === args[0]).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      return {run: empty.run, first: rows[0] || null, all: rows};
    }
    if (sql.startsWith('UPDATE insights SET status')) {
      const row = this.insights.find(r => r.id === args[1]);
      if (row) row.status = args[0];
      return empty;
    }
    throw new Error('Unexpected SQL: ' + sql);
  }
}

function env(extra = {}) {
  return {DB: new MemoryDb(), ALLOWED_ORIGINS: 'https://careerfitai.com', LLM_BASE_URL: 'https://api.openai.com/v1', LLM_MODEL: 'gpt-4o-mini', ...extra};
}

async function call(path, options = {}, e = env()) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const res = await worker.fetch(new Request('https://worker.test' + path, {...options, headers}), e);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (err) { json = null; }
  return {status: res.status, json, text, headers: res.headers, env: e};
}

test('state email keeps only a ca.gov domain', () => {
  assert.deepEqual(stateEmailDomain(''), {ok: true, domain: null});
  assert.deepEqual(stateEmailDomain('Person@DDS.CA.GOV'), {ok: true, domain: 'dds.ca.gov'});
  assert.equal(stateEmailDomain('person@gmail.com').ok, false);
  assert.equal(stateEmailDomain('person@notca.gov').ok, false);
});

test('health, cors, and missing routes', async () => {
  const e = env();
  const health = await call('/api/health', {headers: {Origin: 'https://careerfitai.com'}}, e);
  assert.equal(health.status, 200);
  assert.equal(health.json.ai, false);
  assert.equal(health.headers.get('access-control-allow-origin'), 'https://careerfitai.com');
  const evil = await call('/api/health', {headers: {Origin: 'https://evil.example'}}, e);
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  const local = await call('/api/health', {headers: {Origin: 'http://127.0.0.1:8765'}}, e);
  assert.equal(local.headers.get('access-control-allow-origin'), 'http://127.0.0.1:8765');
  const missing = await call('/api/nope', {}, e);
  assert.equal(missing.status, 404);
});

test('insights stay pending until moderated and never store the email local-part', async () => {
  const e = env();
  const secret = 'secretlocal-pending-note about workload spikes';
  const posted = await call('/api/insights', {
    method: 'POST',
    body: JSON.stringify({
      department: 'Sample Department A (fictional)',
      comment: secret,
      tenure: '1-3 years',
      roleBand: 'IT Specialist II',
      stateEmail: 'secretlocal@ca.gov',
      ratings: {wlb: 2, trust: 9, nope: 3},
      website: ''
    })
  }, e);
  assert.equal(posted.status, 200);
  assert.equal(posted.json.status, 'pending');
  const row = e.DB.insights[0];
  assert.equal(row.verified_domain, 'ca.gov');
  assert.equal(JSON.stringify(row).includes('secretlocal@'), false);
  assert.equal(JSON.parse(row.ratings_json).trust, undefined);
  assert.equal(JSON.parse(row.ratings_json).wlb, 2);
  const pub = await call('/api/insights', {}, e);
  assert.equal(pub.json.count, 0);
  assert.equal(pub.text.includes(secret), false);
  const hidden = await call('/api/moderate', {}, e);
  assert.equal(hidden.status, 503);
  e.MODERATOR_KEY = 'mod-test-key';
  const denied = await call('/api/moderate', {headers: {'X-Moderator-Key': 'wrong'}}, e);
  assert.equal(denied.status, 401);
  const queued = await call('/api/moderate', {headers: {'X-Moderator-Key': 'mod-test-key'}}, e);
  assert.equal(queued.status, 200);
  assert.equal(queued.json.insights.length, 1);
  assert.equal(queued.json.insights[0].verifiedDomain, 'ca.gov');
  const published = await call('/api/moderate', {
    method: 'POST',
    headers: {'X-Moderator-Key': 'mod-test-key'},
    body: JSON.stringify({id: row.id, status: 'published'})
  }, e);
  assert.equal(published.status, 200);
  const live = await call('/api/insights', {}, e);
  assert.equal(live.json.count, 1);
  assert.equal(live.json.insights[0].comment, secret);
  assert.equal(live.json.insights[0].verifiedDomain, 'ca.gov');
  assert.equal(Object.hasOwn(live.json.insights[0], 'email'), false);
  const rejected = await call('/api/insights', {
    method: 'POST',
    body: JSON.stringify({department: 'Other', comment: 'This rejected note should stay hidden from the public list.'})
  }, e);
  await call('/api/moderate', {
    method: 'POST',
    headers: {'X-Moderator-Key': 'mod-test-key'},
    body: JSON.stringify({id: rejected.json.id, status: 'rejected'})
  }, e);
  const again = await call('/api/insights', {}, e);
  assert.equal(again.json.count, 1);
  assert.equal(again.text.includes('rejected note'), false);
});

test('bad insight input is rejected', async () => {
  const e = env();
  const badEmail = await call('/api/insights', {
    method: 'POST',
    body: JSON.stringify({department: 'X', comment: 'long enough comment', stateEmail: 'a@gmail.com'})
  }, e);
  assert.equal(badEmail.status, 400);
  assert.equal(e.DB.insights.length, 0);
  const short = await call('/api/insights', {
    method: 'POST',
    body: JSON.stringify({department: 'X', comment: 'too short'})
  }, e);
  assert.equal(short.status, 400);
});

test('early access stores a real address and ignores the honeypot', async () => {
  const e = env();
  const ok = await call('/api/early-access', {
    method: 'POST',
    body: JSON.stringify({name: 'Pavel', email: 'p.bugriyev@gmail.com', department: 'Sample'})
  }, e);
  assert.equal(ok.status, 200);
  assert.equal(ok.json.stored, true);
  assert.equal(e.DB.early[0].email, 'p.bugriyev@gmail.com');
  assert.equal(ok.text.includes('p.bugriyev@gmail.com'), false);
  const honey = await call('/api/early-access', {
    method: 'POST',
    body: JSON.stringify({name: 'Bot', email: 'bot@example.com', website: 'http://spam.test'})
  }, e);
  assert.equal(honey.json.stored, false);
  assert.equal(e.DB.early.length, 1);
  const bad = await call('/api/early-access', {
    method: 'POST',
    body: JSON.stringify({name: '', email: 'nope'})
  }, e);
  assert.equal(bad.status, 400);
});

test('AI proxy requires consent, hides a missing key, and rate limits', async () => {
  const e = env();
  const noConsent = await call('/api/ai', {method: 'POST', body: JSON.stringify({task: 'analyze', payload: {}})}, e);
  assert.equal(noConsent.status, 400);
  const bad = await call('/api/ai', {method: 'POST', body: 'nope'}, e);
  assert.equal(bad.status, 400);
  for (let i = 0; i < 15; i++) {
    const res = await call('/api/ai', {
      method: 'POST',
      headers: {'CF-Connecting-IP': '203.0.113.9'},
      body: JSON.stringify({consent: true, task: 'analyze', payload: {resumeText: 'budget reports'}})
    }, e);
    assert.equal(res.status, 503, 'call ' + i);
    assert.match(res.json.error, /rule-based/);
    assert.equal(res.text.includes('sk-'), false);
  }
  const blocked = await call('/api/ai', {
    method: 'POST',
    headers: {'CF-Connecting-IP': '203.0.113.9'},
    body: JSON.stringify({consent: true, task: 'documents', payload: {kind: 'soq'}})
  }, e);
  assert.equal(blocked.status, 429);
  assert.ok(blocked.headers.get('retry-after'));
});

test('oversized bodies are refused', async () => {
  const e = env();
  const res = await call('/api/early-access', {method: 'POST', body: JSON.stringify({name: 'A', email: 'a@b.co', pad: 'x'.repeat(120000)})}, e);
  assert.equal(res.status, 413);
  assert.equal(e.DB.early.length, 0);
});
