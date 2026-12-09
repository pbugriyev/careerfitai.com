const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.html'), 'utf8');
const config = fs.readFileSync(path.join(root, 'config.js'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'worker/src/index.js'), 'utf8');
const workerReadme = fs.readFileSync(path.join(root, 'worker/README.md'), 'utf8');

test('landing page claims match what the static site can do today', () => {
  assert.equal(index.includes('formsubmit.co'), false);
  assert.equal(/contact@careerfit/i.test(index), false);
  assert.equal(index.includes('calculating the statistical likelihood'), false);
  assert.equal(/unfiltered/i.test(index), false);
  assert.match(index, /p\.bugriyev@gmail\.com/);
  assert.match(index, /weighted checklist/);
  assert.match(index, /not a statistical likelihood of long-term success/);
  assert.match(index, /AI assist is off until a Worker is connected/);
  assert.match(index, /illustrative/i);
  assert.match(index, /app\.html#intake/);
  assert.match(index, /app\.html#documents/);
  assert.match(index, /app\.html#interview/);
  assert.match(index, /app\.html#forecast/);
  assert.match(index, /app\.html#insights/);
  assert.match(index, /id="earlyForm"/);
  assert.match(index, /id="earlyThanks"/);
});

test('the app exposes every promised tool and does not ship an API key', () => {
  ['classify', 'intake', 'scorecard', 'reality', 'report', 'insights', 'documents', 'forecast', 'interview', 'settings'].forEach(id => {
    assert.match(app, new RegExp('id="' + id + '"'));
  });
  assert.match(app, /calcareers\.ca\.gov\/Core\/search\/classification\//);
  assert.match(app, /Not sure which classification fits you\? Start with CalCareers' Find my Classification/);
  assert.match(app, /Got your matches\? Bring them here/);
  assert.match(app, /not affiliated with or endorsed by CalHR or CalCareers/i);
  assert.match(index, /app\.html#classify/);
  assert.match(index, /not affiliated with or endorsed by CalHR or CalCareers/i);
  assert.equal(/calhr-logo|ca-seal|state-seal/i.test(index + app), false);
  assert.match(app, /swipe-hint/);
  assert.match(app, /print-hide/);
  assert.match(config, /workerUrl:\s*''/);
  assert.equal(/sk-[A-Za-z0-9]{10,}/.test(worker), false);
  assert.match(worker, /LLM_API_KEY/);
  assert.match(worker, /MODERATOR_KEY/);
  assert.match(workerReadme, /wrangler secret put LLM_API_KEY/);
  assert.match(workerReadme, /wrangler secret put MODERATOR_KEY/);
  assert.match(workerReadme, /wrangler d1 create careerfit/);
  assert.match(workerReadme, /d1 migrations apply careerfit --remote/);
});
