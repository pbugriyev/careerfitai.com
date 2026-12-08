const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LS={get:(k,d)=>{try{return JSON.parse(localStorage.getItem('cf_'+k))??d}catch(e){return d}},set:(k,v)=>localStorage.setItem('cf_'+k,JSON.stringify(v))};
let DEPT,REAL;
function tab(){let t=(location.hash||'#scorecard').slice(1);if(!['scorecard','reality','report'].includes(t))t='scorecard';document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('on',p.id===t));document.querySelectorAll('.tabs a').forEach(a=>a.classList.toggle('on',a.dataset.t===t));}
window.addEventListener('hashchange',tab);
/* ---- Layer 1 ---- */
function scData(){return LS.get('depts',DEPT.departments)}
function renderSc(){const F=DEPT.factors,D=scData();$('#deptList').innerHTML=D.map(d=>`<option value="${esc(d.name)}">`).join('');
 const rows=D.map(d=>{const av=F.map(f=>d.ratings.reduce((s,r)=>s+(+r[f.id]||0),0)/d.ratings.length);const ov=av.reduce((a,b)=>a+b,0)/av.length;return{d,av,ov}}).sort((a,b)=>b.ov-a.ov);
 $('#scoreTable').innerHTML=`<div class="card sc-wrap"><h3>Aggregated scores</h3><table class="sc"><tr><th>Department</th>${F.map(f=>`<th>${esc(f.label.replace(/ \(.*/,''))}</th>`).join('')}<th>Overall</th></tr>${rows.map(r=>`<tr><td>${esc(r.d.name)}<br><small class="muted">${r.d.ratings.length} rating(s)</small></td>${r.av.map(v=>`<td>${v.toFixed(1)}</td>`).join('')}<td>${r.ov.toFixed(1)} / 5<div class="bar"><i style="width:${r.ov*20}%"></i></div></td></tr>`).join('')}</table><p class="ex-note">Fictional sample ratings plus any you add. Aggregate themes only, not a ranking of real departments.</p></div>`;}
function initSc(){$('#factorInputs').innerHTML=DEPT.factors.map(f=>`<label>${esc(f.label)}<select name="${f.id}">${[1,2,3,4,5].map(n=>`<option ${n==3?'selected':''}>${n}</option>`).join('')}</select></label>`).join('');
 $('#rateForm').onsubmit=e=>{e.preventDefault();const name=$('#deptName').value.trim();if(!name)return;const D=scData();let d=D.find(x=>x.name.toLowerCase()===name.toLowerCase());if(!d){d={id:'u'+Date.now(),name,ratings:[]};D.push(d)}
  const r={};DEPT.factors.forEach(f=>r[f.id]=+e.target.elements[f.id].value);d.ratings.push(r);LS.set('depts',D);renderSc();e.target.reset();};
 $('#resetSc').onclick=()=>{localStorage.removeItem('cf_depts');renderSc()};renderSc();}
/* ---- Layer 2 ---- */
function initRi(){const s=LS.get('ri',{});$('#riRole').value=s.role||'';
 $('#riRows').innerHTML=`<div class="ri-row"><b>Dimension</b><b>Reality of the role (0–10)</b><b>How much it matters to you (0–10)</b></div>`+REAL.dimensions.map(d=>`<div class="ri-row"><div>${esc(d.label)}<small>0 = ${esc(d.lo)} · 10 = ${esc(d.hi)}</small></div><label>Reality: <output>${s[d.id]?.r??5}</output><input type="range" min="0" max="10" name="r_${d.id}" value="${s[d.id]?.r??5}"></label><label>Priority: <output>${s[d.id]?.p??5}</output><input type="range" min="0" max="10" name="p_${d.id}" value="${s[d.id]?.p??5}"></label></div>`).join('');
 $('#riRows').oninput=e=>{if(e.target.type==='range')e.target.previousElementSibling.textContent=e.target.value};
 $('#riForm').onsubmit=e=>{e.preventDefault();const el=e.target.elements,o={role:$('#riRole').value};REAL.dimensions.forEach(d=>o[d.id]={r:+el['r_'+d.id].value,p:+el['p_'+d.id].value});o.index=riIndex(o);LS.set('ri',o);renderRi(o)};
 if(s.index!=null)renderRi(s);}
function riIndex(o){let w=0,t=0;REAL.dimensions.forEach(d=>{w+=o[d.id].p;t+=o[d.id].p*o[d.id].r});return w?Math.round(t/w*10):50}
function renderRi(o){const gaps=REAL.dimensions.map(d=>({d,g:(o[d.id].p-o[d.id].r)*o[d.id].p})).sort((a,b)=>b.g-a.g);const st=gaps.map(x=>{const r=o[x.d.id].r,p=o[x.d.id].p;return p>=7&&r<=4?'r':(p-r>=3?'y':'g')});
 $('#riOut').innerHTML=`<div class="card result"><div class="sc-top"><div><small>Reality Index</small><h3>${esc(o.role||'Target role')}</h3></div><div class="ring" style="--p:${o.index}"><span>${o.index}</span></div></div>
 <p class="sc-label">${st.includes('r')?`Significant gap${st.filter(c=>c=='r').length>1?'s':''} between this role’s reality and your priorities.`:st.includes('y')?'Mixed fit: some important needs are only partly met.':'The role’s reality lines up with what matters to you.'}</p>
 <ul class="signals">${gaps.map((x,i)=>{const c=st[i];return`<li>${esc(x.d.label)}<b class="${c}">${c=='r'?'Big gap':c=='y'?'Watch':'OK'}</b></li>`}).join('')}</ul></div>`;}
function riStat(o){if(!o||o.index==null)return null;const st=REAL.dimensions.map(d=>{const x=o[d.id];if(!x)return 'g';return x.p>=7&&x.r<=4?'r':(x.p-x.r>=3?'y':'g')});return st.includes('r')?'r':st.includes('y')?'y':'g'}
/* ---- Layer 3 ---- */
const Q=[
{id:'move',q:'What kind of move is this?',o:['Promotion to a supervisory/manager role','Lateral transfer to another department','Promotion within my current department','Moving into a new classification series']},
{id:'mq',q:'Do you meet the minimum qualifications on the job posting / class specification?',o:['Yes, clearly','I think so, but not sure','Not yet']},
{id:'skills',q:'How closely does your recent work match the duty statement?',o:['Very closely','Partly','Not much']},
{id:'lead',q:'Leadership experience (leading people, projects or teams)?',o:['Formal supervisor experience','Lead / project lead, no formal supervision','Little or none']},
{id:'why',q:'Main reason for the move?',o:['Growth and new challenge','Higher pay','Escape a bad situation','Better work-life balance / telework']},
{id:'life',q:'Life-stage capacity for a demanding transition in the next year?',o:['High, ready for more','Moderate','Low, a lot going on']},
{id:'culture',q:'How much do you know about the target team’s culture and manager?',o:['Talked to people there','Some second-hand info','Nothing yet']},
{id:'stress',q:'How do you handle high workload spikes?',o:['Well, I like pace','Okay in short bursts','They wear me down']}];
const PTS={move:[0,0,0,0],mq:[20,10,0],skills:[18,10,2],lead:[14,9,3],why:[12,6,2,8],life:[12,8,3],culture:[12,7,2],stress:[12,8,3]};
function initTr(){const s=LS.get('tr',{});$('#trForm').innerHTML=`<label>Target role<input name="role" value="${esc(s.role||LS.get('ri',{}).role||'')}" placeholder="e.g. IT Supervisor II"></label>`+Q.map(q=>`<div class="q"><label>${esc(q.q)}<select name="${q.id}">${q.o.map((o,i)=>`<option value="${i}" ${s[q.id]==i?'selected':''}>${esc(o)}</option>`).join('')}</select></label></div>`).join('')+`<button class="btn">Generate my Transfer Report</button>`;
 $('#trForm').onsubmit=e=>{e.preventDefault();const el=e.target.elements,a={role:el.role.value};Q.forEach(q=>a[q.id]=+el[q.id].value);LS.set('tr',a);renderTr(a)};if(s.role!=null)renderTr(s);}
function score(a){let max=0,t=0;Object.keys(PTS).forEach(k=>{max+=Math.max(...PTS[k]);t+=PTS[k][a[k]]});let base=t/max*100;const ri=LS.get('ri',{}).index;
 if(a.move===0&&a.lead===2)base-=8;if(a.why===2)base-=4;return{s:Math.max(0,Math.min(100,Math.round(ri!=null?base*.7+ri*.3:base))),ri};}
function renderTr(a){const {s,ri}=score(a),sig=[];
 sig.push(['Qualifications',a.mq==0?'g':a.mq==1?'y':'r',['Meets MQs','Confirm MQs','Gap'][a.mq]]);
 sig.push(['Skills match',['g','y','r'][a.skills],['Strong','Partial','Weak'][a.skills]]);
 sig.push(['Leadership readiness',a.move==0?['g','y','r'][a.lead]:'g',a.move==0?['Ready','Developing','Not yet'][a.lead]:'N/A for this move']);
 sig.push(['Culture insight',['g','y','r'][a.culture],['Informed','Partial','Unknown'][a.culture]]);
 sig.push(['Life-stage capacity',['g','y','r'][a.life],['High','Moderate','Low'][a.life]]);
 if(ri!=null)sig.push(['Reality Index',riStat(LS.get('ri',{}))||(ri>=75?'g':ri>=55?'y':'r'),ri+' / 100']);
 const verdict=s>=75?'Strong fit — worth pursuing.':s>=55?'Promising fit with gaps to close first.':'Proceed with caution — this move may not improve your situation yet.';
 const recs=[];
 if(a.mq>0)recs.push('Re-read the classification specification on CalHR and the posting on CalCareers line by line, and confirm the minimum qualifications (or ask the hiring unit’s HR contact) before investing in the application.');
 if(a.skills>0)recs.push('Map each duty statement item to a concrete example from your work. Where there is no example, plan a stretch assignment, training, or volunteer project to build one.');
 if(a.move==0&&a.lead>0)recs.push('For a supervisory move, build evidence of leading people: lead a project, mentor a colleague, or take supervisory training, and ask your manager for feedback on readiness.');
 if(a.culture>0)recs.push('Ask for informational conversations with people on the target team. Ask about leadership stability, decision speed, workload spikes, and telework in practice.');
 if(a.why==2)recs.push('Your main driver is leaving a bad situation. Make sure the new role is a move toward something, not just away, so the same issues don’t follow you.');
 if(a.life==2)recs.push('Your capacity is limited right now. Consider timing the move for a calmer period, or look for a lateral move with lower ramp-up demands.');
 if(a.stress==2)recs.push('Ask specifically about seasonal peaks and overtime expectations; check this against your Reality Index workload rating.');
 if(ri==null)recs.push('Complete the Reality Index (Layer 2) to factor the role’s real demands into this score.');else if((riStat(LS.get('ri',{}))||(ri<55?'r':'g'))=='r')recs.push('Your Reality Index shows significant gaps between what you need and what the role offers. Review the red items before deciding.');
 if(!recs.length)recs.push('You look well positioned. Tailor your application and Statement of Qualifications to the duty statement and prepare examples for the interview.');
 const date=new Date().toLocaleDateString();
 $('#trOut').innerHTML=`<div class="card result report" id="reportCard"><div class="sc-top"><div><small>CareerFit Score · ${esc(date)}</small><h3>${esc(a.role||'Target role')}</h3></div><div class="ring" style="--p:${s}"><span>${s}%</span></div></div>
 <p class="sc-label">${verdict}</p><ul class="signals">${sig.map(x=>`<li>${x[0]}<b class="${x[1]}">${esc(x[2])}</b></li>`).join('')}</ul>
 <div class="insight"><b>Mr. Fit’s summary</b><p>For a ${esc(Q[0].o[a.move].toLowerCase())} into “${esc(a.role||'this role')}”, your CareerFit Score is ${s}%. ${verdict}</p></div>
 <h3>Recommendations</h3><ol>${recs.map(r=>`<li>${esc(r)}</li>`).join('')}</ol>
 <p class="ex-note">Rule-based decision support from your own answers. Not an official assessment, and it does not replace your judgment or HR guidance.</p>
 <div class="actions"><button class="btn" onclick="print()">Print / Save as PDF</button><button class="btn ghost" id="dl">Download report (.txt)</button></div></div>`;
 $('#dl').onclick=()=>{const txt=`CareerFit AI — Transfer Report from Mr. Fit\n${date}\nTarget role: ${a.role}\nCareerFit Score: ${s}%\n${verdict}\n\nSignals:\n${sig.map(x=>'- '+x[0]+': '+x[2]).join('\n')}\n\nRecommendations:\n${recs.map((r,i)=>(i+1)+'. '+r).join('\n')}\n\nRule-based decision support; not an official assessment.\n`;const u=URL.createObjectURL(new Blob([txt],{type:'text/plain'}));const l=document.createElement('a');l.href=u;l.download='careerfit-transfer-report.txt';l.click();};}
Promise.all(['data/departments.json','data/reality.json'].map(u=>fetch(u).then(r=>r.json()))).then(([d,r])=>{DEPT=d;REAL=r;initSc();initRi();initTr();tab()}).catch(()=>{document.querySelector('main').innerHTML='<p class="card">Could not load data files. Open via a local web server (see README).</p>'});
