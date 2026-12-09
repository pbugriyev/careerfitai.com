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

const agpaMq = fs.readFileSync(path.join(__dirname, 'fixtures/mq-agpa.txt'), 'utf8');
const ssaMq = fs.readFileSync(path.join(__dirname, 'fixtures/mq-ssa.txt'), 'utf8');

test('parseMq reads AGPA pattern alternatives and does not treat the exam window as credit', () => {
  const parsed = CF.parseMq(agpaMq);
  assert.equal(parsed.manual, false);
  assert.equal(parsed.combinedFloorMonths, 30);
  assert.equal(parsed.educationMayNotReduceFloor, true);
  assert.deepEqual(parsed.patterns.map(p => p.id), ['I', 'II']);
  const first = parsed.patterns[0].requirements;
  const second = parsed.patterns[1].requirements;
  assert.equal(first.length, 1);
  assert.equal(first[0].months, 12);
  assert.equal(first[0].stateServiceOnly, false);
  assert.match(first[0].levelText, /Staff Services Analyst, Range C/);
  assert.equal(second.length, 1);
  assert.equal(second[0].months, 36);
  assert.match(second[0].dutyAreas, /budgeting/);
  assert.match(second[0].dutyAreas, /policy analysis/);
  assert.equal(parsed.patterns[1].substitutions.some(s => s.type === 'graduate-for-experience' && s.grantMonths === 6), true);
  assert.equal(parsed.patterns[1].educationRules.some(r => r.level === 'bachelor' && r.conditional && r.experienceMaySubstitute), true);
  assert.equal(parsed.patterns[0].requirements.some(r => r.months === 6), false);
  assert.ok(parsed.notes.some(n => /six months are not added as credit/i.test(n)));
  assert.ok(parsed.globalConfirms.some(c => /promotional class/i.test(c)));
  assert.equal(CF.suggestedEducationMonths(parsed.patterns[1], {collegeYears: 4, gradYears: 1}), 6);
  assert.equal(CF.suggestedEducationMonths(parsed.patterns[0], {collegeYears: 4, gradYears: 1}), 0);
});

test('parseMq reads the Staff Services Analyst education substitution', () => {
  const parsed = CF.parseMq(ssaMq);
  assert.equal(parsed.patterns.length, 1);
  assert.equal(parsed.patterns[0].requirements.length, 1);
  assert.equal(parsed.patterns[0].requirements[0].months, 48);
  assert.match(parsed.patterns[0].requirements[0].text, /analytical, technical, clerical/i);
  assert.equal(parsed.patterns[0].requirements.some(r => r.months === 6), false);
  assert.equal(parsed.patterns[0].educationRules.some(r => r.level === 'highschool' && !r.conditional), true);
  assert.equal(parsed.patterns[0].substitutions.some(s => s.type === 'education-for-experience' && s.rate === 'year'), true);
  assert.equal(CF.suggestedEducationMonths(parsed.patterns[0], {collegeYears: 4, gradYears: 0}), 48);
  assert.equal(CF.suggestedEducationMonths(parsed.patterns[0], {collegeYears: 0, gradYears: 0}), 0);
});

test('parseMq reads state-service minimums and Either/Or numbering', () => {
  const text = [
    'Either I',
    'One year of experience in the California state service performing the duties of a Staff Services Analyst, Range C.',
    'Or II',
    'Three years of professional analytical experience performing duties in budgeting or personnel. Experience in the California state service applied toward this pattern must include at least one year at a level of responsibility equivalent to Staff Services Analyst, Range C.',
    'Or 3',
    'Possession of a valid California driver license.'
  ].join('\n');
  const parsed = CF.parseMq(text);
  assert.deepEqual(parsed.patterns.map(p => p.id), ['I', 'II', '3']);
  const a = parsed.patterns[0].requirements[0];
  const b = parsed.patterns[1].requirements[0];
  assert.equal(a.months, 12);
  assert.equal(a.stateServiceOnly, true);
  assert.equal(a.stateMinimumMonths, null);
  assert.match(a.levelText, /Staff Services Analyst, Range C/);
  assert.equal(b.months, 36);
  assert.equal(b.stateServiceOnly, false);
  assert.equal(b.stateMinimumMonths, 12);
  assert.match(b.levelText, /Staff Services Analyst, Range C/);
  assert.equal(parsed.patterns[2].requirements.length, 0);
  assert.ok(parsed.patterns[2].confirms.some(c => /license/i.test(c)));
});

test('parseMq asks for months when a duration is not readable', () => {
  const parsed = CF.parseMq('Please see the class specification for the requirements.');
  assert.equal(parsed.manual, true);
  assert.equal(parsed.patterns[0].requirements.length, 0);
  assert.ok(parsed.notes.some(n => /Enter the required months yourself/i.test(n)));
});

test('evaluateMq prorates part-time work and caps overlapping months at full time', () => {
  const jobs = [
    {id: 'ssa', title: 'Staff Services Analyst', start: '2022-01', end: '2024-06', percent: 100, stateService: true, countsToward: ['I-e1', 'II-e1']},
    {id: 'county', title: 'Administrative Analyst', start: '2023-01', end: '2024-12', percent: 50, stateService: false, countsToward: ['II-e1']}
  ];
  const both = CF.sumFteMonths(jobs, '2026-01');
  assert.equal(both.total, 33);
  assert.equal(both.meta.ssa.credited, 24);
  assert.equal(both.meta.county.credited, 9);
  assert.ok(both.overlapMonths > 0);
  const doubled = CF.sumFteMonths([
    {id: 'a', title: 'A', start: '2020-01', end: '2020-12', percent: 100, countsToward: []},
    {id: 'b', title: 'B', start: '2020-01', end: '2020-12', percent: 100, countsToward: []}
  ], '2026-01');
  assert.equal(doubled.total, 12);
  const halves = CF.sumFteMonths([
    {id: 'a', title: 'A', start: '2020-01', end: '2020-12', percent: 50, countsToward: []},
    {id: 'b', title: 'B', start: '2020-01', end: '2020-12', percent: 50, countsToward: []}
  ], '2026-01');
  assert.equal(halves.total, 12);
  assert.equal(CF.sumFteMonths([{id: 'p', title: 'P', start: '2024-01', end: '2024-01', percent: 50}], '2026-01').total, 0.5);
  assert.equal(CF.sumFteMonths([{id: 'c', title: 'C', start: '2024-01', end: '', current: true, percent: 100}], '2024-03').total, 3);
  assert.match(CF.sumFteMonths([{id: 'bad', title: 'Bad', start: '2024-06', end: '2024-01', percent: 100}], '2026-01').meta.bad.error, /before the start/);
});

test('evaluateMq reports gaps, state-service filters, education, and hand-entered months', () => {
  const agpa = CF.parseMq(agpaMq);
  agpa.patterns[1].requirements[0].educationMonths = 6;
  const result = CF.evaluateMq({
    asOf: '2026-12',
    combinedFloorMonths: agpa.combinedFloorMonths,
    educationMayNotReduceFloor: true,
    education: {level: 'graduate', collegeYears: 4, gradYears: 1, field: 'public administration'},
    jobs: [
      {id: 'ssa', title: 'Staff Services Analyst', start: '2022-01', end: '2024-06', percent: 100, stateService: true, classTitle: 'Staff Services Analyst, Range C', countsToward: ['I-e1', 'II-e1']},
      {id: 'county', title: 'Administrative Analyst', start: '2023-01', end: '2024-12', percent: 50, stateService: false, countsToward: ['II-e1']}
    ],
    patterns: agpa.patterns
  });
  const patternI = result.patterns[0].requirements[0];
  const patternII = result.patterns[1].requirements[0];
  assert.equal(patternI.workMonths, 30);
  assert.equal(patternI.gapMonths, 0);
  assert.equal(patternI.status, 'covered');
  assert.equal(patternI.excluded.length, 0);
  assert.equal(result.patterns[0].education.some(r => r.applies), false);
  assert.equal(patternII.workMonths, 33);
  assert.equal(patternII.educationMonths, 6);
  assert.equal(patternII.gapMonths, 0);
  assert.equal(patternII.requiredMonths, 36);
  assert.equal(result.patterns[1].status, 'covered');
  assert.equal(result.combined.uniqueMonths, 33);
  assert.equal(result.combined.meetsFloor, true);
  assert.equal(result.combined.educationMayNotReduce, true);
  const thin = CF.evaluateMq({
    asOf: '2024-12',
    education: {level: 'some', collegeYears: 2, gradYears: 0},
    jobs: [
      {id: 'ssa', title: 'Staff Services Analyst', start: '2024-01', end: '2024-06', percent: 100, stateService: true, countsToward: ['II-e1']}
    ],
    patterns: [Object.assign({}, agpa.patterns[1], {requirements: [Object.assign({}, agpa.patterns[1].requirements[0], {educationMonths: 0})]})]
  });
  assert.equal(thin.patterns[0].requirements[0].gapMonths, 30);
  assert.equal(thin.patterns[0].status, 'short');
  assert.equal(thin.patterns[0].education[0].met, false);
  assert.equal(thin.patterns[0].education[0].applies, true);
  assert.equal(thin.patterns[0].education[0].yearsShort, 2);

  const stateSpec = CF.parseMq('Either I\nOne year of experience in the California state service performing the duties of a Staff Services Analyst, Range C.\nOr II\nThree years of professional analytical experience. Experience in the California state service applied toward this pattern must include at least one year at a level of responsibility equivalent to Staff Services Analyst, Range C.');
  const stateResult = CF.evaluateMq({
    asOf: '2026-01',
    jobs: [
      {id: 'state', title: 'Analyst', start: '2024-01', end: '2024-10', percent: 100, stateService: true, countsToward: ['I-e1', 'II-e1']},
      {id: 'out', title: 'Analyst', start: '2020-01', end: '2023-04', percent: 100, stateService: false, countsToward: ['I-e1', 'II-e1']}
    ],
    patterns: stateSpec.patterns.slice(0, 2)
  });
  assert.equal(stateResult.patterns[0].requirements[0].workMonths, 10);
  assert.equal(stateResult.patterns[0].requirements[0].gapMonths, 2);
  assert.equal(stateResult.patterns[0].requirements[0].excluded.length, 1);
  assert.equal(stateResult.patterns[1].requirements[0].workMonths, 50);
  assert.equal(stateResult.patterns[1].requirements[0].gapMonths, 0);
  assert.equal(stateResult.patterns[1].requirements[0].stateGapMonths, 2);
  assert.equal(stateResult.patterns[1].requirements[0].status, 'short');

  const hand = CF.evaluateMq({
    asOf: '2026-06',
    education: {level: 'highschool', collegeYears: 0, gradYears: 0},
    jobs: [{id: 'a', title: 'Clerk', start: '2024-01', end: '2024-12', percent: 50, stateService: false, countsToward: ['1-e1']}],
    patterns: [{id: '1', label: 'Minimum qualifications', requirements: [{id: '1-e1', text: 'Entered by hand', months: 24, educationMonths: 0, stateServiceOnly: false, stateMinimumMonths: null, confirms: []}], educationRules: []}]
  });
  assert.equal(hand.patterns[0].requirements[0].workMonths, 6);
  assert.equal(hand.patterns[0].requirements[0].gapMonths, 18);
  assert.equal(CF.formatMonths(33), '2 years 9 months (33 months)');
  assert.equal(CF.formatMonths(0.5), '0.5 months');
});

test('suggestMqMapping points at a named class and leaves unrelated jobs unchecked', () => {
  const req = {levelText: 'Staff Services Analyst, Range C', stateServiceOnly: false, text: 'performing the duties of a Staff Services Analyst, Range C'};
  const hit = CF.suggestMqMapping({title: 'Staff Services Analyst', classTitle: 'Staff Services Analyst, Range C', employer: 'State', stateService: true}, req);
  const miss = CF.suggestMqMapping({title: 'Administrative Analyst', classTitle: '', employer: 'County of Example', stateService: false}, req);
  const generic = CF.suggestMqMapping({title: 'Office clerk', classTitle: '', employer: 'City', stateService: false}, {levelText: '', stateServiceOnly: false, text: 'Four years of clerical experience'});
  assert.equal(hit.weak, false);
  assert.equal(miss, null);
  assert.equal(generic.weak, true);
});
