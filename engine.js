/* CareerFit engine. Runs in the browser and in Node tests. No network. */
const CF = (() => {
  const STOP = new Set('a an the and or of to for in on with from by at as is are was were be been being this that those these your you we our their its it not no nor but if then so such into over under per via about within without during before after above below can may will would should could must shall do does did done have has had having also other another any all each every both few more most some only own same too very just than'.split(' '));
  const WEAK = new Set('experience including ability knowledge skills duties duty state california department employee employees work working team staff role roles job jobs using use used able provide provides provided ensure ensures required requirements perform performs performing related based upon across through make makes making within ability responsibilities responsibility including'.split(' '));

  const DRAFT_NOTE = 'DRAFT — review before you submit. Lines that start with "> " are copied from your resume. Other lines are a fixed template, a gap you still have to write, or text you pasted from the posting. This draft does not add jobs, dates, degrees, or credentials. Delete every placeholder before you use it.';
  const PLACEHOLDER = '[Add a specific example from your own experience for this item before you submit.]';

  const Q = [
    {id:'move',q:'What kind of move is this?',o:['Promotion to a supervisory/manager role','Lateral transfer to another department','Promotion within my current department','Moving into a new classification series']},
    {id:'mq',q:'Do you meet the minimum qualifications on the job posting / class specification?',o:['Yes, clearly','I think so, but not sure','Not yet']},
    {id:'skills',q:'How closely does your recent work match the duty statement?',o:['Very closely','Partly','Not much']},
    {id:'lead',q:'Leadership experience (leading people, projects or teams)?',o:['Formal supervisor experience','Lead / project lead, no formal supervision','Little or none']},
    {id:'why',q:'Main reason for the move?',o:['Growth and new challenge','Higher pay','Escape a bad situation','Better work-life balance / telework']},
    {id:'life',q:'Life-stage capacity for a demanding transition in the next year?',o:['High, ready for more','Moderate','Low, a lot going on']},
    {id:'culture',q:'How much do you know about the target team’s culture and manager?',o:['Talked to people there','Some second-hand info','Nothing yet']},
    {id:'stress',q:'How do you handle high workload spikes?',o:['Well, I like pace','Okay in short bursts','They wear me down']}
  ];
  const PTS = {move:[0,0,0,0],mq:[20,10,0],skills:[18,10,2],lead:[14,9,3],why:[12,6,2,8],life:[12,8,3],culture:[12,7,2],stress:[12,8,3]};

  const PROMOTION = [
    {id:'years',label:'Years in your current classification',options:[
      {id:'lt2',label:'Under 2 years',points:4},
      {id:'2to3',label:'2–3 years',points:10},
      {id:'4plus',label:'4 years or more',points:16}]},
    {id:'mq',label:'Minimum qualifications for the target classification',options:[
      {id:'no',label:'Not yet',points:0},
      {id:'unsure',label:'I think so, but I have not checked the spec',points:12},
      {id:'yes',label:'Yes, I meet them on the class specification',points:28}]},
    {id:'list',label:'Exam or eligibility list',options:[
      {id:'none',label:'Not on a list and no exam planned',points:0},
      {id:'scheduled',label:'Exam scheduled or application in process',points:10},
      {id:'on',label:'On a reachable list',points:22}]},
    {id:'lead',label:'Experience leading people',options:[
      {id:'none',label:'Little or none',points:2},
      {id:'project',label:'Project lead, no formal supervision',points:8},
      {id:'formal',label:'Formal supervisor',points:14}]},
    {id:'support',label:'Manager support for this promotion',options:[
      {id:'no',label:'No',points:2},
      {id:'unsure',label:'Not sure',points:6},
      {id:'yes',label:'Yes',points:10}]},
    {id:'evidence',label:'Achievements you can cite in your own words',options:[
      {id:'none',label:'None yet',points:0},
      {id:'some',label:'A few examples',points:6},
      {id:'list',label:'A written list',points:12}]},
    {id:'capacity',label:'Capacity to take this on in the next year',options:[
      {id:'low',label:'Low',points:2},
      {id:'mid',label:'Moderate',points:6},
      {id:'high',label:'High',points:10}]}
  ];

  const HEALTH = [
    {id:'training',label:'Training or structured learning in the last 12 months',options:[
      {id:'no',label:'None',points:0},
      {id:'some',label:'Some',points:6},
      {id:'yes',label:'Yes',points:12}]},
    {id:'postings',label:'CalCareers postings reviewed this quarter',options:[
      {id:'no',label:'None',points:0},
      {id:'once',label:'Once',points:5},
      {id:'more',label:'More than once',points:10}]},
    {id:'conversations',label:'Informational conversations in the last 6 months',options:[
      {id:'none',label:'None',points:0},
      {id:'one',label:'One',points:6},
      {id:'two',label:'Two or more',points:10}]},
    {id:'applications',label:'Applications',options:[
      {id:'none',label:'None',points:0},
      {id:'planning',label:'Planning one',points:5},
      {id:'submitted',label:'Submitted at least one',points:10}]},
    {id:'energy',label:'Energy for a search right now',options:[
      {id:'drained',label:'Drained',points:2},
      {id:'mixed',label:'Mixed',points:6},
      {id:'steady',label:'Steady',points:12}]},
    {id:'next',label:'A written next step with a date',options:[
      {id:'no',label:'No',points:0},
      {id:'vague',label:'Vague idea, no date',points:4},
      {id:'yes',label:'Yes',points:10}]}
  ];

  function tokens(s) {
    return (String(s || '').toLowerCase().match(/[a-z][a-z0-9+]{3,}/g) || []).filter(t => !STOP.has(t));
  }
  function strongTokens(s) {
    return [...new Set(tokens(s).filter(t => !WEAK.has(t)))];
  }
  function strongHits(item, sentence) {
    const have = new Set(tokens(sentence));
    return strongTokens(item).filter(t => have.has(t));
  }
  function sentences(text) {
    const out = [];
    String(text || '').replace(/\r/g, '').split('\n').forEach(line => {
      const cleaned = line.trim().replace(/^(?:[-*•–]|\d+[.)])\s+/, '').trim();
      if (!cleaned) return;
      cleaned.split(/(?<=[.!?])\s+/).forEach(bit => {
        const s = bit.trim();
        if (s.length >= 12) out.push(s);
      });
    });
    return out;
  }
  function sentenceSupports(item, hits) {
    const strong = strongTokens(item);
    if (!strong.length || !hits.length) return false;
    const ratio = hits.length / strong.length;
    if (hits.length >= 2 && ratio >= 0.5) return true;
    if (hits.length === 1 && hits[0].length >= 8 && strong.length <= 2) return true;
    return false;
  }
  function supportFor(item, resumeText) {
    const ranked = sentences(resumeText).map(s => ({s, hits: strongHits(item, s)}))
      .filter(x => sentenceSupports(item, x.hits))
      .sort((a, b) => b.hits.length - a.hits.length);
    const quotes = [];
    ranked.forEach(x => { if (quotes.length < 2 && !quotes.includes(x.s)) quotes.push(x.s); });
    return {quotes, hits: ranked[0] ? ranked[0].hits : []};
  }
  function matchItem(resumeText, item) {
    const sup = supportFor(item, resumeText);
    return {item, supported: sup.quotes.length > 0, quotes: sup.quotes, hits: sup.hits};
  }
  function uniqueItems(list) {
    const seen = new Set();
    const out = [];
    (list || []).forEach(raw => {
      const item = String(raw || '').trim();
      const key = item.toLowerCase();
      if (item.length < 8 || seen.has(key)) return;
      seen.add(key);
      out.push(item);
    });
    return out;
  }
  function cleanBullet(line) {
    return String(line || '').trim().replace(/^(?:[-*•–]|\d+[.)])\s+/, '').trim();
  }
  function bulletsFrom(block) {
    const lines = String(block || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
    const bulleted = lines.filter(l => /^(?:[-*•–]|\d+[.)])\s+\S/.test(l)).map(cleanBullet);
    if (bulleted.length) return uniqueItems(bulleted);
    return uniqueItems(sentences(block));
  }
  function lineField(text, labels) {
    const re = new RegExp('^(?:' + labels.join('|') + ')\\s*:\\s*(.+)$', 'im');
    const m = String(text || '').match(re);
    return m ? m[1].trim() : '';
  }
  function sectionBlocks(text) {
    const defs = [
      ['duties', /^(?:duties|duty statement|job description|description of duties|essential functions|position description)\s*:?\s*$/i],
      ['ksa', /^(?:knowledge and abilities|knowledge, skills,? and abilities|ksas?|desirable qualifications|skills and abilities)\s*:?\s*$/i],
      ['mq', /^(?:minimum qualifications|minimum requirements)\s*:?\s*$/i],
      ['soq', /^(?:statement of qualifications|soq prompts?|supplemental questions?)\s*:?\s*$/i]
    ];
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const marks = [];
    lines.forEach((line, i) => {
      const t = line.trim();
      defs.forEach(([id, re]) => { if (re.test(t)) marks.push({id, i}); });
    });
    const blocks = {};
    marks.forEach((m, idx) => {
      const end = marks[idx + 1] ? marks[idx + 1].i : lines.length;
      blocks[m.id] = lines.slice(m.i + 1, end).join('\n');
    });
    return blocks;
  }
  function parsePosting(text) {
    const raw = String(text || '').replace(/\r/g, '').trim();
    const blocks = sectionBlocks(raw);
    const title = lineField(raw, ['classification', 'job title', 'working title', 'position title']) ||
      (raw.split('\n').map(l => l.trim()).find(l => l && l.length < 90 && !/[:.]$/.test(l) && !/^(duties|knowledge|minimum)/i.test(l)) || '');
    const department = lineField(raw, ['department', 'agency', 'hiring department', 'organization']);
    let duties = bulletsFrom(blocks.duties || '');
    const ksas = bulletsFrom(blocks.ksa || '');
    const mqs = bulletsFrom(blocks.mq || '');
    const soqPrompts = bulletsFrom(blocks.soq || '');
    if (!duties.length) {
      const skip = new Set([...ksas, ...mqs, ...soqPrompts].map(s => s.toLowerCase()));
      duties = bulletsFrom(raw).filter(d => !skip.has(d.toLowerCase()));
    }
    return {title, department, duties, ksas, mqs, soqPrompts, raw};
  }
  function linesToItems(text) {
    return uniqueItems(String(text || '').split('\n').map(cleanBullet));
  }
  function matchPosting(resumeText, posting) {
    const duties = (posting.duties || []).map(item => matchItem(resumeText, item));
    const ksas = (posting.ksas || []).map(item => matchItem(resumeText, item));
    const all = duties.concat(ksas);
    const supported = all.filter(x => x.supported).length;
    const overall = all.length ? Math.round(supported / all.length * 100) : 0;
    return {duties, ksas, overall, supported, total: all.length};
  }
  function coverItems(profile) {
    const prompts = uniqueItems(profile.soqPrompts || []);
    const items = prompts.length ? prompts : uniqueItems([...(profile.duties || []), ...(profile.ksas || [])]);
    return {items: items.slice(0, 12), truncated: items.length > 12, fromPrompts: prompts.length > 0};
  }
  function contactBlock(profile) {
    const lines = [];
    if (profile.name) lines.push('Name: ' + profile.name);
    if (profile.email) lines.push('Email: ' + profile.email);
    if (profile.phone) lines.push('Phone: ' + profile.phone);
    if (!lines.length) lines.push('Contact: [Add your name, email, and phone. None were entered.]');
    return lines.join('\n');
  }
  function itemSections(profile) {
    const pack = coverItems(profile);
    const sections = pack.items.map(item => {
      const sup = supportFor(item, profile.resumeText || '');
      if (sup.quotes.length) {
        return {item, supported: true, quotes: sup.quotes, text: item + '\nYour words (copied from your resume):\n' + sup.quotes.map(q => '> ' + q).join('\n')};
      }
      return {item, supported: false, quotes: [], text: item + '\n' + PLACEHOLDER};
    });
    return {pack, sections};
  }
  function mqBlock(profile) {
    const mqs = uniqueItems(profile.mqs || []);
    if (!mqs.length) return '';
    return '\nMinimum qualifications pasted from the posting (not checked against a class specification):\n' + mqs.map(m => '- ' + m).join('\n');
  }
  function buildSoq(profile) {
    const {pack, sections} = itemSections(profile);
    const lines = [
      DRAFT_NOTE,
      '',
      'Statement of Qualifications',
      'Role: ' + (profile.title || '[Role from the posting]'),
      'Department: ' + (profile.department || '[Department from the posting]'),
      contactBlock(profile),
      '',
      pack.fromPrompts
        ? 'Outline follows the Statement of Qualifications prompts you pasted.'
        : 'Outline follows the duties and knowledge/ability lines you pasted. CalCareers may ask a different SOQ question — replace this outline if it does.',
      ''
    ];
    sections.forEach((sec, i) => {
      lines.push((i + 1) + '. ' + sec.text, '');
    });
    if (pack.truncated) lines.push('Only the first 12 items are drafted. Add the rest yourself.', '');
    lines.push(mqBlock(profile).trim());
    const quotes = sections.flatMap(s => s.quotes);
    const gaps = sections.filter(s => !s.supported).map(s => s.item);
    return {kind: 'soq', text: lines.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n').trim() + '\n', quotes, gaps};
  }
  function buildCover(profile) {
    const {sections} = itemSections(profile);
    const quotes = [];
    sections.forEach(s => s.quotes.forEach(q => { if (quotes.length < 4 && !quotes.includes(q)) quotes.push(q); }));
    const gaps = sections.filter(s => !s.supported).map(s => s.item);
    const lines = [
      DRAFT_NOTE,
      '',
      'Cover letter',
      contactBlock(profile),
      '',
      'Dear Hiring Manager,',
      '',
      'I am applying for ' + (profile.title || '[the role named in the posting]') + (profile.department ? ' with ' + profile.department : '') + '.',
      'The lines marked as my words are copied from my resume. I have not added experience beyond them.',
      ''
    ];
    if (quotes.length) {
      lines.push('Your words (copied from your resume):');
      quotes.forEach(q => lines.push('> ' + q));
      lines.push('');
    } else {
      lines.push('Your words: none of the posting items had a close sentence in the resume text, so none are quoted.', '');
    }
    if (gaps.length) {
      lines.push('Gaps — do not claim these until you add your own example:');
      gaps.forEach(g => lines.push('- ' + g));
      lines.push('');
    }
    lines.push('Sincerely,', profile.name || '[Your name]');
    return {kind: 'cover', text: lines.join('\n').trim() + '\n', quotes, gaps};
  }
  function buildResume(profile) {
    const {sections} = itemSections(profile);
    const quotes = [];
    sections.forEach(s => s.quotes.forEach(q => { if (!quotes.includes(q)) quotes.push(q); }));
    const gaps = sections.filter(s => !s.supported).map(s => s.item);
    const lines = [
      DRAFT_NOTE,
      '',
      'Resume draft (reordered from your text)',
      contactBlock(profile),
      'Target role: ' + (profile.title || '[Role from the posting]'),
      'Department: ' + (profile.department || '[Department from the posting]'),
      '',
      'Experience copied from your resume:'
    ];
    if (quotes.length) quotes.forEach(q => lines.push('> ' + q));
    else lines.push('None of the posting items had a close sentence in the resume text.');
    lines.push('', 'Gaps — write these yourself or leave them off. They are not resume bullets:');
    if (gaps.length) gaps.forEach(g => lines.push('Gap — write this yourself: ' + g));
    else lines.push('No unmatched duties or knowledge lines in the items used for this draft.');
    return {kind: 'resume', text: lines.join('\n').trim() + '\n', quotes, gaps};
  }
  function buildDocument(kind, profile) {
    if (kind === 'cover') return buildCover(profile);
    if (kind === 'resume') return buildResume(profile);
    return buildSoq(profile);
  }
  function quotedLines(text) {
    return String(text || '').split('\n').filter(l => l.startsWith('> ')).map(l => l.slice(2));
  }
  function unknownClaims(draft, corpus) {
    const years = [...new Set(String(draft || '').match(/\b(?:19|20)\d{2}\b/g) || [])];
    const unknownYears = years.filter(y => !String(corpus || '').includes(y));
    const degrees = ['bachelor', 'b.s.', 'b.a.', 'master of', 'm.s.', 'm.a.', 'mba', 'ph.d', 'phd', 'doctorate'];
    const c = String(corpus || '').toLowerCase();
    const d = String(draft || '').toLowerCase();
    const unknownDegrees = degrees.filter(x => d.includes(x) && !c.includes(x));
    return {unknownYears, unknownDegrees};
  }
  function sourceCorpus(profile) {
    return [profile.resumeText, profile.postingText, profile.title, profile.department, profile.name, profile.email, profile.phone, ...(profile.duties || []), ...(profile.ksas || []), ...(profile.mqs || []), ...(profile.soqPrompts || [])].join('\n');
  }
  function interviewQuestions(posting, cultureLines) {
    const items = uniqueItems([...(posting.duties || []), ...(posting.ksas || [])]).slice(0, 8);
    const star = [
      'Situation — where and when, from your own history',
      'Task — what you were responsible for',
      'Action — what you personally did',
      'Result — what changed. Include a number only if it is already in your notes'
    ];
    const questions = items.map(item => ({
      source: item,
      question: 'Tell me about a time you did this, using your own example: ' + item,
      star
    }));
    questions.push({
      source: 'general',
      question: 'Why this role, and what have you actually learned about the team? If you have not spoken with anyone there, say that plainly.',
      star
    });
    const culture = (cultureLines && cultureLines.length)
      ? cultureLines
      : ['No department ratings yet. Add ratings on the Scorecard if you want prompts. This tool will not invent a department culture.'];
    return {questions, culture};
  }
  function cultureLines(department, averages, fictional) {
    if (!averages || !averages.length) return [];
    const name = department || 'this department';
    const head = fictional
      ? name + ' is labeled as a fictional sample. Numbers below include sample ratings stored in this app, not verified employee feedback.'
      : 'Ratings stored for ' + name + '. They are averages of what was entered on this device (and any sample rows). They are not verified employee insights.';
    return [head].concat(averages.map(f => 'Stored rating for ' + f.label + ': ' + f.value + ' out of 5. Prepare a question you could ask. Do not describe the workplace beyond this number.'));
  }
  function realityIndex(dimensions, values) {
    let w = 0, t = 0;
    (dimensions || []).forEach(d => {
      const x = values[d.id] || {r: 0, p: 0};
      w += +x.p || 0;
      t += (+x.p || 0) * (+x.r || 0);
    });
    return w ? Math.round(t / w * 10) : 50;
  }
  function realityTone(dimensions, o) {
    if (!o) return null;
    const st = (dimensions || []).map(d => {
      const x = o[d.id];
      if (!x) return 'g';
      return x.p >= 7 && x.r <= 4 ? 'r' : (x.p - x.r >= 3 ? 'y' : 'g');
    });
    return st.includes('r') ? 'r' : st.includes('y') ? 'y' : 'g';
  }
  function careerFitScore(a, ri) {
    let max = 0, earned = 0;
    Object.keys(PTS).forEach(k => {
      max += Math.max(...PTS[k]);
      const idx = a ? a[k] : undefined;
      earned += PTS[k][idx] != null ? PTS[k][idx] : 0;
    });
    let base = max ? earned / max * 100 : 0;
    const penalties = [];
    if (a && a.move === 0 && a.lead === 2) {
      base -= 8;
      penalties.push({label: 'Supervisory move with little or no leadership experience', points: -8});
    }
    if (a && a.why === 2) {
      base -= 4;
      penalties.push({label: 'Main reason is leaving a bad situation', points: -4});
    }
    const useRi = ri != null && ri !== '' && !Number.isNaN(+ri);
    const blended = useRi ? base * 0.7 + (+ri) * 0.3 : base;
    const score = Math.max(0, Math.min(100, Math.round(blended)));
    return {score, base: Math.round(Math.max(0, Math.min(100, base))), ri: useRi ? +ri : null, earned, max, penalties};
  }
  function fitVerdict(score) {
    if (score >= 75) return 'Strong fit — worth pursuing.';
    if (score >= 55) return 'Promising fit with gaps to close first.';
    return 'Proceed with caution — this move may not improve your situation yet.';
  }
  function fitSignals(a, ri, tone) {
    const sig = [
      {label: 'Qualifications', tone: a.mq === 0 ? 'g' : a.mq === 1 ? 'y' : 'r', value: ['Meets MQs', 'Confirm MQs', 'Gap'][a.mq] || '—'},
      {label: 'Skills match', tone: ['g', 'y', 'r'][a.skills] || 'y', value: ['Strong', 'Partial', 'Weak'][a.skills] || '—'},
      {label: 'Leadership readiness', tone: a.move === 0 ? (['g', 'y', 'r'][a.lead] || 'y') : 'g', value: a.move === 0 ? (['Ready', 'Developing', 'Not yet'][a.lead] || '—') : 'N/A for this move'},
      {label: 'Culture insight', tone: ['g', 'y', 'r'][a.culture] || 'y', value: ['Informed', 'Partial', 'Unknown'][a.culture] || '—'},
      {label: 'Life-stage capacity', tone: ['g', 'y', 'r'][a.life] || 'y', value: ['High', 'Moderate', 'Low'][a.life] || '—'}
    ];
    if (ri != null) sig.push({label: 'Reality Index', tone: tone || (ri >= 75 ? 'g' : ri >= 55 ? 'y' : 'r'), value: ri + ' / 100'});
    return sig;
  }
  function fitRecommendations(a, ri, tone) {
    const recs = [];
    if (a.mq > 0) recs.push('Re-read the classification specification on CalHR and the posting on CalCareers line by line, and confirm the minimum qualifications (or ask the hiring unit’s HR contact) before investing in the application. The qualifications page can add up months from jobs you enter against the specification you paste. That total is a planning estimate, not a determination.');
    if (a.skills > 0) recs.push('Map each duty statement item to a concrete example from your work. Where there is no example, plan a stretch assignment, training, or volunteer project to build one.');
    if (a.move === 0 && a.lead > 0) recs.push('For a supervisory move, build evidence of leading people: lead a project, mentor a colleague, or take supervisory training, and ask your manager for feedback on readiness.');
    if (a.culture > 0) recs.push('Ask for informational conversations with people on the target team. Ask about leadership stability, decision speed, workload spikes, and telework in practice.');
    if (a.why === 2) recs.push('Your main driver is leaving a bad situation. Make sure the new role is a move toward something, not just away, so the same issues don’t follow you.');
    if (a.life === 2) recs.push('Your capacity is limited right now. Consider timing the move for a calmer period, or look for a lateral move with lower ramp-up demands.');
    if (a.stress === 2) recs.push('Ask specifically about seasonal peaks and overtime expectations; check this against your Reality Index workload rating.');
    if (ri == null) recs.push('Complete the Reality Index (Layer 2) to factor the role’s real demands into this score.');
    else if (tone === 'r') recs.push('Your Reality Index shows significant gaps between what you need and what the role offers. Review the red items before deciding.');
    if (!recs.length) recs.push('You look well positioned. Tailor your application and Statement of Qualifications to the duty statement and prepare examples for the interview.');
    return recs;
  }
  function careerFitBreakdown(a) {
    return Q.map(q => {
      const idx = a[q.id];
      const points = PTS[q.id][idx] != null ? PTS[q.id][idx] : 0;
      return {id: q.id, label: q.q, answer: q.o[idx] || '—', points, max: Math.max(...PTS[q.id])};
    });
  }
  const SCORE_EXPLAIN = 'CareerFit Score is a weighted checklist of the answers on this form. Each answer has the points shown in the breakdown. Two answers can subtract points. If you completed a Reality Index, the score is 70% checklist and 30% Reality Index. It is not a statistical likelihood of long-term success, and it was not fit to hiring outcomes.';
  function checklistScore(schema, answers) {
    if (!answers) return {error: 'Answer every question.'};
    const missing = schema.filter(q => !q.options.some(o => o.id === answers[q.id]));
    if (missing.length) return {error: 'Answer every question.'};
    const rows = schema.map(q => {
      const opt = q.options.find(o => o.id === answers[q.id]);
      const max = Math.max(...q.options.map(o => o.points));
      return {id: q.id, label: q.label, answer: opt.label, points: opt.points, max};
    });
    const earned = rows.reduce((s, r) => s + r.points, 0);
    const max = rows.reduce((s, r) => s + r.max, 0);
    return {earned, max, score: max ? Math.round(earned / max * 100) : 0, rows};
  }
  function promotionScore(answers) { return checklistScore(PROMOTION, answers); }
  function healthScore(answers) { return checklistScore(HEALTH, answers); }

  const MQ_NUM_WORD = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, fifteen: 15, eighteen: 18, twenty: 20, thirty: 30,
    'twenty-four': 24, 'twenty four': 24, 'twenty-five': 25, 'thirty-six': 36, 'thirty six': 36
  };
  const MQ_NUM = '(?:\\d+(?:\\.\\d+)?|twenty-four|twenty four|twenty-five|thirty-six|thirty six|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|eighteen|twenty|thirty)';

  function mqRound(n) {
    return Math.round((Number(n) + Number.EPSILON) * 10) / 10;
  }
  function mqNum(raw) {
    const s = String(raw || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (/^\d/.test(s)) return parseFloat(s);
    return Object.prototype.hasOwnProperty.call(MQ_NUM_WORD, s) ? MQ_NUM_WORD[s] : null;
  }
  function formatNum(n) {
    const r = mqRound(n);
    return Number.isInteger(r) ? String(r) : r.toFixed(1);
  }
  function formatMonths(n) {
    if (n == null || n === '' || Number.isNaN(+n)) return '—';
    const neg = +n < -1e-9;
    const v = mqRound(Math.abs(+n));
    const whole = Math.floor(v + 1e-9);
    const frac = mqRound(v - whole);
    const years = Math.floor(whole / 12);
    const months = mqRound((whole % 12) + frac);
    const bits = [];
    if (frac && years) return (neg ? '−' : '') + formatNum(v) + ' months';
    if (years) bits.push(years + (years === 1 ? ' year' : ' years'));
    if (months || !years) bits.push(formatNum(months) + (months === 1 ? ' month' : ' months'));
    const pretty = bits.join(' ');
    const count = formatNum(v) + (v === 1 ? ' month' : ' months');
    const text = pretty === count ? count : pretty + ' (' + count + ')';
    return (neg ? '−' : '') + text;
  }
  function cleanMqText(text) {
    return String(text || '')
      .replace(/\r/g, '')
      .replace(/[\u2010-\u2015]/g, '-')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .trim();
  }
  function findDurations(sentence) {
    const src = String(sentence || '');
    const specs = [
      { re: new RegExp('\\b(' + MQ_NUM + ')\\s+years?\\s+and\\s+(' + MQ_NUM + ')\\s+months?\\b', 'gi'), kind: 'combo' },
      { re: new RegExp('\\b(' + MQ_NUM + ')\\s+and\\s+a\\s+half\\s+years?\\b', 'gi'), kind: 'half' },
      { re: new RegExp('\\b(' + MQ_NUM + ')\\s+years?\\b', 'gi'), kind: 'years' },
      { re: new RegExp('\\b(' + MQ_NUM + ')\\s+months?\\b', 'gi'), kind: 'months' }
    ];
    const found = [];
    specs.forEach(spec => {
      let m;
      while ((m = spec.re.exec(src))) {
        let months = null;
        if (spec.kind === 'combo') months = mqNum(m[1]) * 12 + mqNum(m[2]);
        else if (spec.kind === 'half') months = mqNum(m[1]) * 12 + 6;
        else if (spec.kind === 'years') months = mqNum(m[1]) * 12;
        else months = mqNum(m[1]);
        if (months == null || Number.isNaN(months)) continue;
        found.push({ months: mqRound(months), index: m.index, end: m.index + m[0].length, raw: m[0] });
      }
    });
    found.sort((a, b) => (a.index - b.index) || (b.end - b.index) - (a.end - a.index));
    const kept = [];
    found.forEach(d => {
      if (kept.some(k => d.index < k.end && d.end > k.index)) return;
      kept.push(d);
    });
    return kept;
  }
  function splitStatements(text) {
    const out = [];
    String(text || '').replace(/\r/g, '').split('\n').forEach(line => {
      line.replace(/\s+/g, ' ').trim().split(';').forEach(part => {
        const src = part.trim();
        if (!src) return;
        let i = 0;
        while (i < src.length) {
          if (src[i] === '(') {
            const end = src.indexOf(')', i + 1);
            if (end === -1) {
              out.push(src.slice(i + 1).trim());
              i = src.length;
              break;
            }
            out.push(src.slice(i + 1, end).trim());
            i = end + 1;
            continue;
          }
          let j = i;
          while (j < src.length && src[j] !== '.' && src[j] !== '(') j++;
          out.push(src.slice(i, j).trim());
          i = src[j] === '.' ? j + 1 : j;
        }
      });
    });
    return out.map(s => s.replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim())
      .filter(s => /[a-z]{3,}/i.test(s) && !/^(and|or|either)$/i.test(s));
  }
  function splitPatterns(text) {
    const src = cleanMqText(text);
    const re = /\b(Either|Or|Pattern)\s+([IVX]{1,4}|\d{1,2})\b(?!\s*(?:year|years|month|months|semester|quarter|unit|units)\b)/gi;
    const marks = [];
    let m;
    while ((m = re.exec(src))) marks.push({ index: m.index, end: m.index + m[0].length, id: m[2].toUpperCase() });
    if (!marks.length) {
      return { preamble: '', patterns: [{ id: '1', label: 'Minimum qualifications', raw: src }] };
    }
    return {
      preamble: src.slice(0, marks[0].index).trim(),
      patterns: marks.map((mark, i) => ({
        id: mark.id,
        label: 'Pattern ' + mark.id,
        raw: src.slice(mark.end, i + 1 < marks.length ? marks[i + 1].index : src.length).trim()
      }))
    };
  }
  function isExamNote(s) {
    return /within\s+\w+\s+months\s+of\s+satisfying/i.test(s) || /admitted to the examination/i.test(s);
  }
  function isCombinationSentence(s) {
    return /combined on a proportional|combined qualifying experience|may be combined/i.test(s);
  }
  function parseSubstitution(sentence) {
    if (!/substitut/i.test(sentence)) return null;
    const grad = new RegExp('(' + MQ_NUM + ')\\s+years?\\s+of\\s+graduate[\\s\\S]{0,320}?substitut\\w*\\s+for\\s+(' + MQ_NUM + ')\\s+(years?|months?)', 'i').exec(sentence);
    if (grad) {
      const perYears = mqNum(grad[1]) || 1;
      let grant = mqNum(grad[2]) || 0;
      if (!/month/i.test(grad[3])) grant *= 12;
      return { type: 'graduate-for-experience', perYears, grantMonths: mqRound(grant), text: sentence };
    }
    const eduForExp = /(?:education|college|academic|university)[\s\S]{0,180}substitut[\s\S]{0,180}experience/i.test(sentence);
    const expForEdu = /experience[\s\S]{0,180}substitut[\s\S]{0,140}education/i.test(sentence);
    const year = /year-for-year|year for year/i.test(sentence);
    if (expForEdu && !eduForExp) return { type: 'experience-for-education', rate: year ? 'year' : 'unspecified', text: sentence };
    if (eduForExp) return { type: 'education-for-experience', rate: year ? 'year' : 'unspecified', text: sentence };
    if (expForEdu) return { type: 'experience-for-education', rate: year ? 'year' : 'unspecified', text: sentence };
    return { type: 'unspecified', rate: year ? 'year' : 'unspecified', text: sentence };
  }
  function educationFrom(sentence) {
    if (/substitut/i.test(sentence)) return null;
    if (/may not be used to reduce/i.test(sentence)) return null;
    let level = '';
    if (/12th grade|twelfth grade|high school/i.test(sentence)) level = 'highschool';
    else if (/graduation from college|bachelor/i.test(sentence)) level = 'bachelor';
    else if (/graduate work|master'?s degree|doctorate/i.test(sentence)) level = 'graduate';
    else if (/education is required|education\s*:/i.test(sentence)) level = 'other';
    else return null;
    return {
      level,
      text: sentence,
      conditional: /when general experience is used/i.test(sentence),
      experienceMaySubstitute: false
    };
  }
  function levelTextFrom(sentence) {
    const patterns = [
      /level of responsibility equivalent to(?: that of)?(?: the class of)?\s+(.+)$/i,
      /performing the duties of (?:a |an )?(.+)$/i
    ];
    for (let i = 0; i < patterns.length; i++) {
      const m = patterns[i].exec(sentence);
      if (!m) continue;
      return m[1].replace(/\s+/g, ' ').replace(/[.,;:\s]+$/, '').replace(/\s+\bor\b\s*$/i, '').trim();
    }
    return '';
  }
  function dutyAreasFrom(sentence) {
    const m = /areas:\s*(.+)$/i.exec(sentence);
    return m ? m[1].replace(/[.\s]+$/, '').trim() : '';
  }
  function analyzeExperience(sentence) {
    if (isExamNote(sentence) || isCombinationSentence(sentence) || /substitut/i.test(sentence)) return null;
    if (!/\b(experience|state service)\b/i.test(sentence)) return null;
    const durs = findDurations(sentence);
    if (!durs.length) return null;
    const mustAt = sentence.search(/must include at least/i);
    const state = /california state service/i.test(sentence);
    const levelText = levelTextFrom(sentence);
    const dutyAreas = dutyAreasFrom(sentence);
    if (mustAt >= 0 && durs.length >= 2) {
      const before = durs.filter(d => d.index < mustAt);
      const after = durs.filter(d => d.index >= mustAt);
      const main = before[0] || durs[0];
      return {
        minimumOnly: false,
        months: main.months,
        stateMinimumMonths: after[0] ? after[0].months : null,
        stateServiceOnly: false,
        levelText, dutyAreas, text: sentence
      };
    }
    if (mustAt >= 0) {
      return {
        minimumOnly: true,
        months: null,
        stateMinimumMonths: durs[0].months,
        stateServiceOnly: false,
        levelText, dutyAreas, text: sentence
      };
    }
    return {
      minimumOnly: false,
      months: durs[0].months,
      stateMinimumMonths: null,
      stateServiceOnly: state,
      levelText, dutyAreas, text: sentence
    };
  }
  function experienceConfirms(row) {
    const confirms = ['Confirm the duties match this sentence. This page cannot tell whether the work was the kind the specification counts.'];
    if (row.levelText) confirms.push('Confirm the level of responsibility. The specification names: ' + row.levelText + '.');
    if (row.stateServiceOnly) confirms.push('Confirm this was California state service. City, county, contractor, and student work stays out unless the specification says otherwise.');
    if (row.stateMinimumMonths) confirms.push('At least ' + formatMonths(row.stateMinimumMonths) + ' of the time counted on this line has to be California state service at the level named. Confirm that level yourself.');
    if (row.dutyAreas) confirms.push('Confirm the work was in one of these areas, or work the specification treats as closely related: ' + row.dutyAreas + '.');
    return confirms;
  }
  function scanChunk(raw) {
    const notes = [];
    const confirms = [];
    const substitutions = [];
    const educationRules = [];
    const experience = [];
    let sawExam = false;
    splitStatements(raw).forEach(sentence => {
      if (isExamNote(sentence)) {
        sawExam = true;
        return;
      }
      const sub = parseSubstitution(sentence);
      if (sub) {
        substitutions.push(sub);
        return;
      }
      if (isCombinationSentence(sentence)) return;
      const edu = educationFrom(sentence);
      if (edu) {
        educationRules.push(edu);
        return;
      }
      const exp = analyzeExperience(sentence);
      if (exp) experience.push(exp);
      else if (/\b(licen[cs]e|certification|certificate|credential)\b/i.test(sentence)) {
        confirms.push('This text mentions a license, certificate, or credential. Confirm you hold what it names. This page does not check licenses.');
      }
    });
    if (sawExam) notes.push('The specification says people within six months of the experience may be admitted to an exam and still have to meet it before appointment. Those six months are not added as credit.');
    return { notes, confirms, substitutions, educationRules, experience };
  }
  function rowsFromExperience(patternId, experience) {
    const rows = [];
    experience.forEach(exp => {
      if (exp.minimumOnly && rows.length) {
        const prev = rows[rows.length - 1];
        prev.stateMinimumMonths = exp.stateMinimumMonths;
        if (exp.levelText && !prev.levelText) prev.levelText = exp.levelText;
        prev.confirms = experienceConfirms(prev);
        return;
      }
      const row = {
        id: patternId + '-e' + (rows.length + 1),
        kind: 'experience',
        text: exp.text,
        months: exp.minimumOnly ? exp.stateMinimumMonths : exp.months,
        stateServiceOnly: exp.minimumOnly ? /california state service/i.test(exp.text) : !!exp.stateServiceOnly,
        stateMinimumMonths: exp.minimumOnly ? null : exp.stateMinimumMonths,
        levelText: exp.levelText || '',
        dutyAreas: exp.dutyAreas || ''
      };
      row.confirms = experienceConfirms(row);
      rows.push(row);
    });
    return rows;
  }
  function readFloor(preamble) {
    const src = String(preamble || '');
    if (!/combined/i.test(src)) return { combinedFloorMonths: null, educationMayNotReduceFloor: false };
    const m = /at least\s+(\d+)\s+months/i.exec(src) || /(\d+)\s*-month limit/i.exec(src);
    return {
      combinedFloorMonths: m ? +m[1] : null,
      educationMayNotReduceFloor: /education may not be used to reduce/i.test(src)
    };
  }
  function parseMq(text) {
    const cleaned = cleanMqText(text);
    if (!cleaned) {
      return {
        empty: true, manual: true, preamble: '', patterns: [], notes: [], globalConfirms: [],
        combinedFloorMonths: null, educationMayNotReduceFloor: false
      };
    }
    const split = splitPatterns(cleaned);
    const shared = scanChunk(split.preamble);
    const floor = readFloor(split.preamble);
    shared.educationRules.forEach(rule => {
      rule.experienceMaySubstitute = shared.substitutions.some(s => s.type === 'experience-for-education');
    });
    if (shared.experience.length) {
      shared.experience.forEach(exp => {
        const bit = exp.levelText
          ? 'The text above the patterns says state experience has to include time at a level equivalent to ' + exp.levelText + '.'
          : 'The text above the patterns puts a condition on how state experience is counted.';
        shared.confirms.push(bit + ' Confirm it yourself. This page does not decide which class is the promotional class.');
      });
    }
    const patterns = split.patterns.map(p => {
      const local = scanChunk(p.raw);
      local.educationRules.forEach(rule => {
        rule.experienceMaySubstitute = local.substitutions.concat(shared.substitutions).some(s => s.type === 'experience-for-education');
      });
      const requirements = rowsFromExperience(p.id, local.experience);
      return {
        id: p.id,
        label: p.label,
        raw: p.raw,
        requirements,
        substitutions: shared.substitutions.map(s => Object.assign({}, s)).concat(local.substitutions),
        educationRules: shared.educationRules.map(r => Object.assign({}, r)).concat(local.educationRules),
        confirms: local.confirms,
        notes: local.notes
      };
    });
    const notes = shared.notes.concat(patterns.flatMap(p => p.notes));
    if (floor.combinedFloorMonths) {
      notes.unshift('The text says experience from more than one pattern may be combined' +
        (floor.combinedFloorMonths ? ', and it names a floor of ' + formatMonths(floor.combinedFloorMonths) + '.' : '.') +
        (floor.educationMayNotReduceFloor ? ' It also says education may not be used to reduce that floor. The combined figure counts jobs you marked, each calendar month once, and does not add education.' : ' The combined figure counts jobs you marked, each calendar month once.'));
    }
    const manual = patterns.every(p => !p.requirements.length);
    if (manual) notes.push('No experience duration was read. Enter the required months yourself. The wording you pasted stays so you can check it.');
    return {
      empty: false,
      manual,
      preamble: split.preamble,
      patterns,
      notes: [...new Set(notes)],
      globalConfirms: shared.confirms,
      combinedFloorMonths: floor.combinedFloorMonths,
      educationMayNotReduceFloor: floor.educationMayNotReduceFloor
    };
  }
  function normMonth(value) {
    const m = /^(\d{4})-(\d{1,2})$/.exec(String(value || '').trim());
    if (!m) return null;
    const month = +m[2];
    if (month < 1 || month > 12) return null;
    return (+m[1]) * 12 + (month - 1);
  }
  function monthList(start, end) {
    const out = [];
    for (let k = start; k <= end; k++) out.push(k);
    return out;
  }
  function clampPercent(p) {
    if (p == null || p === '') return 100;
    const n = Number(p);
    if (!Number.isFinite(n)) return 100;
    return Math.min(100, Math.max(0, n));
  }
  function sumFteMonths(jobs, asOf) {
    const monthMap = new Map();
    const meta = {};
    (jobs || []).forEach(job => {
      const id = job.id;
      const start = normMonth(job.start);
      const end = job.current || !job.end ? normMonth(asOf) : normMonth(job.end);
      const percent = clampPercent(job.percent);
      if (start == null || end == null) {
        meta[id] = { error: 'Enter a start month and an end month, or mark the job as current.', credited: 0, calendar: 0, percent, title: job.title || '' };
        return;
      }
      if (end < start) {
        meta[id] = { error: 'The end month is before the start month, so these dates were not counted.', credited: 0, calendar: 0, percent, title: job.title || '' };
        return;
      }
      const keys = monthList(start, end);
      if (keys.length > 12 * 60) {
        meta[id] = { error: 'This range is longer than 60 years. Shorten it and try again.', credited: 0, calendar: 0, percent, title: job.title || '' };
        return;
      }
      meta[id] = { error: '', credited: 0, calendar: keys.length, percent, title: job.title || '' };
      keys.forEach(k => {
        if (!monthMap.has(k)) monthMap.set(k, []);
        monthMap.get(k).push({ id, frac: percent / 100 });
      });
    });
    let total = 0;
    let overlapMonths = 0;
    monthMap.forEach(list => {
      const raw = list.reduce((s, x) => s + x.frac, 0);
      const capped = Math.min(1, raw);
      total += capped;
      if (raw > 1 + 1e-9) overlapMonths += 1;
      list.forEach(x => {
        const share = raw > 0 ? (x.frac / raw) * capped : 0;
        if (meta[x.id]) meta[x.id].credited += share;
      });
    });
    Object.keys(meta).forEach(id => { meta[id].credited = mqRound(meta[id].credited); });
    return { total: mqRound(total), meta, overlapMonths };
  }
  function suggestedEducationMonths(pattern, education) {
    const edu = education || {};
    const college = Math.max(0, +edu.collegeYears || 0);
    const grad = Math.max(0, +edu.gradYears || 0);
    let months = 0;
    (pattern && pattern.substitutions || []).forEach(sub => {
      if (sub.type === 'education-for-experience' && sub.rate === 'year') months += (college + grad) * 12;
      if (sub.type === 'graduate-for-experience') {
        const per = sub.perYears || 1;
        months += (grad / per) * sub.grantMonths;
      }
    });
    return mqRound(months);
  }
  function mqEducationStatus(rules, education, workMonths, requiredMonths) {
    const edu = education || {};
    const rank = { none: 0, highschool: 1, some: 2, associate: 2, bachelor: 3, graduate: 4 }[edu.level] ?? 0;
    const collegeYears = Math.max(0, +edu.collegeYears || 0);
    const work = Math.max(0, +workMonths || 0);
    const required = Math.max(0, +requiredMonths || 0);
    return (rules || []).map(rule => {
      let met = false;
      let yearsShort = 0;
      if (rule.level === 'highschool') met = rank >= 1;
      else if (rule.level === 'bachelor') {
        met = rank >= 3 || collegeYears >= 4;
        yearsShort = met ? 0 : Math.max(0, 4 - collegeYears);
      } else if (rule.level === 'graduate') {
        met = rank >= 4 || (+edu.gradYears || 0) > 0;
        yearsShort = met ? 0 : 1;
      } else met = false;
      const extra = mqRound(Math.max(0, work - required));
      const subMonths = rule.experienceMaySubstitute ? yearsShort * 12 : 0;
      const substitutionCovers = !!(rule.experienceMaySubstitute && !met && subMonths > 0 && extra + 1e-9 >= subMonths);
      return Object.assign({}, rule, { met, yearsShort, extraExperienceMonths: extra, substitutionCovers, substitutionMonths: subMonths });
    });
  }
  function requirementJobs(requirement, jobs) {
    const selected = (jobs || []).filter(job => (job.countsToward || []).indexOf(requirement.id) >= 0);
    if (!requirement.stateServiceOnly) return { eligible: selected, excluded: [] };
    return {
      eligible: selected.filter(job => job.stateService),
      excluded: selected.filter(job => !job.stateService)
    };
  }
  function evaluateRequirement(requirement, jobs, asOf) {
    const picked = requirementJobs(requirement, jobs);
    const credit = sumFteMonths(picked.eligible, asOf);
    const stateJobs = picked.eligible.filter(job => job.stateService);
    const stateCredit = sumFteMonths(stateJobs, asOf);
    const required = requirement.months == null || requirement.months === '' ? null : mqRound(+requirement.months);
    const edu = mqRound(Math.max(0, +requirement.educationMonths || 0));
    const work = credit.total;
    const gap = required == null ? null : mqRound(Math.max(0, required - work - edu));
    const stateMin = requirement.stateMinimumMonths == null || requirement.stateMinimumMonths === '' ? null : mqRound(+requirement.stateMinimumMonths);
    const stateGap = stateMin == null ? null : mqRound(Math.max(0, stateMin - stateCredit.total));
    let status = 'unset';
    if (required == null) status = 'unset';
    else if ((gap || 0) > 0 || (stateGap || 0) > 0) status = 'short';
    else status = 'covered';
    const jobRows = [];
    Object.keys(credit.meta).forEach(id => {
      const meta = credit.meta[id];
      jobRows.push({ id, title: meta.title, credited: meta.credited, calendar: meta.calendar, percent: meta.percent, error: meta.error });
    });
    return {
      id: requirement.id,
      text: requirement.text || '',
      requiredMonths: required,
      workMonths: work,
      educationMonths: edu,
      gapMonths: gap,
      stateMonths: stateCredit.total,
      stateMinimumMonths: stateMin,
      stateGapMonths: stateGap,
      status,
      overlapMonths: credit.overlapMonths,
      jobs: jobRows,
      excluded: picked.excluded.map(job => ({ id: job.id, title: job.title || '' })),
      confirms: requirement.confirms || [],
      levelText: requirement.levelText || '',
      stateServiceOnly: !!requirement.stateServiceOnly,
      dutyAreas: requirement.dutyAreas || ''
    };
  }
  function looksLikeStateClassPattern(pattern) {
    const reqs = pattern.requirements || [];
    if (!reqs.length) return false;
    return reqs.every(r => r.stateServiceOnly || (r.levelText && /performing the duties of/i.test(r.text || '') && (r.months == null || +r.months <= 18)));
  }
  function evaluateMq(input) {
    const src = input || {};
    const asOf = src.asOf || '';
    const jobs = src.jobs || [];
    const patterns = (src.patterns || []).map(pattern => {
      const requirements = (pattern.requirements || []).map(req => evaluateRequirement(req, jobs, asOf));
      const educationWork = requirements.reduce((best, row) => (best == null || (row.workMonths || 0) > best.workMonths ? row : best), null);
      const stateClass = looksLikeStateClassPattern(pattern);
      const education = mqEducationStatus(
        pattern.educationRules || [],
        src.education,
        educationWork ? educationWork.workMonths : 0,
        educationWork && educationWork.requiredMonths != null ? educationWork.requiredMonths : 0
      ).map(rule => Object.assign({}, rule, { applies: !rule.conditional || !stateClass }));
      const educationBlocks = education.some(rule => rule.applies && rule.level !== 'other' && !rule.met && !rule.substitutionCovers);
      let status = 'unset';
      if (requirements.some(row => row.status === 'short') || educationBlocks) status = 'short';
      else if (requirements.some(row => row.status === 'covered')) status = 'covered';
      else if (!requirements.length) status = 'unset';
      return {
        id: pattern.id,
        label: pattern.label,
        requirements,
        education,
        status,
        confirms: pattern.confirms || []
      };
    });
    let combined = null;
    if (src.combinedFloorMonths) {
      const ids = new Set();
      (src.patterns || []).forEach(pattern => (pattern.requirements || []).forEach(req => ids.add(req.id)));
      const used = jobs.filter(job => (job.countsToward || []).some(id => ids.has(id)));
      const credit = sumFteMonths(used, asOf);
      const floor = mqRound(+src.combinedFloorMonths);
      combined = {
        floorMonths: floor,
        uniqueMonths: credit.total,
        meetsFloor: credit.total + 1e-9 >= floor,
        overlapMonths: credit.overlapMonths,
        educationMayNotReduce: !!src.educationMayNotReduceFloor
      };
    }
    return { asOf, patterns, combined };
  }
  function suggestMqMapping(job, requirement) {
    if (!job || !requirement) return null;
    if (requirement.stateServiceOnly && !job.stateService) return null;
    const hay = [job.title, job.classTitle, job.employer].join(' ').toLowerCase();
    const reasons = [];
    let strong = false;
    if (requirement.levelText) {
      const phrase = requirement.levelText.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (phrase.length > 8 && hay.includes(phrase)) {
        strong = true;
        reasons.push('The title or class includes “' + requirement.levelText + '”.');
      } else {
        const tokens = (phrase.match(/[a-z]{5,}/g) || []).filter(t => ['level', 'responsibility', 'equivalent', 'class', 'range', 'performing', 'duties'].indexOf(t) < 0);
        const hits = [...new Set(tokens.filter(t => hay.includes(t)))];
        if (hits.length >= 2) {
          strong = true;
          reasons.push('The title or class shares words with “' + requirement.levelText + '” (' + hits.slice(0, 4).join(', ') + ').');
        }
      }
    }
    if (requirement.stateServiceOnly && job.stateService && (strong || !requirement.levelText)) {
      strong = true;
      reasons.push('You marked this job as California state service, and this line asks for state service.');
    }
    if (!strong && !requirement.levelText && !requirement.stateServiceOnly) {
      return {
        suggest: true,
        weak: true,
        reasons: ['This line does not name a class. Count the job only if the duties match the sentence.']
      };
    }
    if (!strong) return null;
    return { suggest: true, weak: false, reasons };
  }
  function yearMonthNow(date) {
    const d = date || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  return {
    Q, PTS, PROMOTION, HEALTH, DRAFT_NOTE, PLACEHOLDER, SCORE_EXPLAIN,
    tokens, sentences, parsePosting, linesToItems, matchPosting, matchItem,
    buildSoq, buildCover, buildResume, buildDocument, quotedLines, unknownClaims, sourceCorpus,
    interviewQuestions, cultureLines, realityIndex, realityTone,
    careerFitScore, fitVerdict, fitSignals, fitRecommendations, careerFitBreakdown,
    promotionScore, healthScore, checklistScore,
    parseMq, evaluateMq, suggestMqMapping, suggestedEducationMonths, mqEducationStatus,
    formatMonths, sumFteMonths, yearMonthNow, findDurations
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CF;
