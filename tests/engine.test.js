const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const CF = require('../engine.js');

const resume = fs.readFileSync(path.join(__dirname, 'fixtures/resume.txt'), 'utf8');
const postingText = fs.readFileSync(path.join(__dirname, 'fixtures/posting.txt'), 'utf8');

function profile() {
  const parsed = CF.parsePosting(postingText);
  return Object.assign({resumeText: resume, postingText, name: 'Alex Rivera', email: '', phone: ''}, parsed);
}

test('parsePosting reads classification, department, duties, KSAs, and MQs', () => {
  const p = CF.parsePosting(postingText);
  assert.equal(p.title, 'IT Supervisor II');
  assert.equal(p.department, 'Sample Department A (fictional)');
  assert.equal(p.duties.length, 3);
  assert.match(p.duties[1], /budget reports/);
  assert.equal(p.ksas.length, 2);
  assert.equal(p.mqs.length, 1);
  assert.equal(p.soqPrompts.length, 0);
});

test('parsePosting uses SOQ prompts when that section exists', () => {
  const text = postingText + '\nStatement of Qualifications\n- Describe your experience leading a technical team.\n';
  const p = CF.parsePosting(text);
  assert.equal(p.soqPrompts.length, 1);
  assert.match(p.soqPrompts[0], /leading a technical team/);
});

test('match is a word overlap, not a perfect score, and quotes the resume', () => {
  const p = CF.parsePosting(postingText);
  const m = CF.matchPosting(resume, p);
  assert.equal(m.supported, 2);
  assert.equal(m.total, 5);
  assert.equal(m.overall, 40);
  const budget = m.duties.find(d => /budget reports/.test(d.item));
  const recruit = m.duties.find(d => /recruitment/.test(d.item));
  assert.equal(budget.supported, true);
  assert.ok(resume.includes(budget.quotes[0]));
  assert.equal(recruit.supported, false);
  assert.deepEqual(recruit.quotes, []);
});

test('SOQ, cover letter, and resume drafts quote only the resume and leave gaps', () => {
  const p = profile();
  for (const kind of ['soq', 'cover', 'resume']) {
    const doc = CF.buildDocument(kind, p);
    assert.match(doc.text, /DRAFT — review before you submit/);
    const quotes = CF.quotedLines(doc.text);
    assert.ok(quotes.length >= 1, kind + ' should quote the resume');
    quotes.forEach(q => assert.ok(resume.includes(q), 'quote missing from resume: ' + q));
    assert.ok(!quotes.some(q => /recruitment/i.test(q)));
    assert.ok(doc.gaps.some(g => /recruitment/i.test(g)));
    assert.equal(doc.text.includes('Department of Finance'), false);
    assert.equal(/bachelor|mba|ph\.?d/i.test(doc.text), false);
    const claims = CF.unknownClaims(doc.text, CF.sourceCorpus(p));
    assert.deepEqual(claims.unknownYears, []);
    assert.deepEqual(claims.unknownDegrees, []);
  }
  const soq = CF.buildSoq(p);
  assert.equal(soq.text.split(CF.PLACEHOLDER).length - 1, 3);
  assert.match(soq.text, /Prepare budget reports for a 12-person unit/);
  assert.match(CF.buildResume(p).text, /Gap — write this yourself: .*recruitment/);
  const cover = CF.buildCover(p).text;
  assert.match(cover, /Name: Alex Rivera/);
  assert.equal(/Email:/.test(cover), false);
  const unnamed = CF.buildCover(Object.assign({}, p, {name: ''}));
  assert.match(unnamed.text, /\[Add your name, email, and phone/);
});

test('unknown years and degrees in an AI draft are flagged', () => {
  const flagged = CF.unknownClaims('I earned a bachelor degree in 2015 at Department of Finance.', resume);
  assert.deepEqual(flagged.unknownYears, ['2015']);
  assert.ok(flagged.unknownDegrees.includes('bachelor'));
  const clean = CF.unknownClaims('I prepared budget reports in 2019.', resume);
  assert.deepEqual(clean.unknownYears, []);
});

test('interview questions come from duties and do not invent culture', () => {
  const p = CF.parsePosting(postingText);
  const empty = CF.interviewQuestions(p, CF.cultureLines(p.department, [], true));
  assert.ok(empty.questions.some(q => q.question.includes(p.duties[0])));
  assert.ok(empty.questions.every(q => q.star.length === 4));
  assert.match(empty.culture[0], /will not invent/);
  const filled = CF.cultureLines(p.department, [{label: 'Work-life balance', value: '2.0'}], true);
  assert.match(filled[0], /fictional sample/);
  assert.match(filled[1], /2\.0 out of 5/);
  assert.match(filled[1], /Do not describe the workplace beyond this number/);
});

test('CareerFit Score is the documented weighted checklist', () => {
  const best = {move: 0, mq: 0, skills: 0, lead: 0, why: 0, life: 0, culture: 0, stress: 0};
  assert.equal(CF.careerFitScore(best, null).score, 100);
  const thinLead = Object.assign({}, best, {lead: 2});
  assert.equal(CF.careerFitScore(thinLead, null).score, 81);
  assert.equal(CF.careerFitScore(thinLead, 50).score, 72);
  assert.match(CF.SCORE_EXPLAIN, /not a statistical likelihood of long-term success/);
  assert.match(CF.fitVerdict(81), /Strong fit/);
  assert.equal(CF.fitRecommendations(thinLead, null, null).some(r => /Reality Index/.test(r)), true);
});

test('promotion and health scores show their weights', () => {
  const promo = CF.promotionScore({years: '4plus', mq: 'yes', list: 'on', lead: 'formal', support: 'yes', evidence: 'list', capacity: 'high'});
  assert.equal(promo.score, 100);
  assert.equal(promo.earned, promo.max);
  const mixed = CF.promotionScore({years: '2to3', mq: 'unsure', list: 'scheduled', lead: 'project', support: 'unsure', evidence: 'some', capacity: 'mid'});
  assert.equal(mixed.earned, 58);
  assert.equal(mixed.max, 112);
  assert.equal(mixed.score, 52);
  assert.equal(CF.promotionScore({years: '4plus'}).error, 'Answer every question.');
  const health = CF.healthScore({training: 'some', postings: 'once', conversations: 'one', applications: 'planning', energy: 'mixed', next: 'vague'});
  assert.equal(health.earned, 32);
  assert.equal(health.max, 64);
  assert.equal(health.score, 50);
});

test('reality index is a priority-weighted average', () => {
  const dims = [{id: 'a'}, {id: 'b'}];
  assert.equal(CF.realityIndex(dims, {a: {r: 10, p: 10}, b: {r: 10, p: 10}}), 100);
  assert.equal(CF.realityIndex(dims, {a: {r: 0, p: 10}, b: {r: 0, p: 0}}), 0);
  assert.equal(CF.realityTone(dims, {a: {r: 2, p: 9}, b: {r: 8, p: 8}}), 'r');
});
