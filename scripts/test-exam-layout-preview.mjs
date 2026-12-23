import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import navigation from '../server/membership-exam-navigation.json' with {type:'json'};
const app=fs.readFileSync('web/app.js','utf8'),helper=fs.readFileSync('web/exam-layout.js','utf8');
const excerpt=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let enabled=false,ownerPreview=false;
const fixture=vm.createContext({esc,icon:()=>'',ARCAccess:{examLayoutPreview:()=>enabled},ownerRevieweeMode:()=>ownerPreview,
 p:()=>({}),Core:{findAttempt:()=>null,completedAttempt:()=>null,canGrade:()=>true}});
const layouts=vm.runInContext(helper+'\n'+excerpt('function reviewAreaRows(','function areaCards(')+excerpt('function extraBank(','function completedImportCards(')+'\n({reviewAreaRows,subjectCard,compactPastBoardTile,ARCExamLayout})',fixture);
const a=navigation[0],s=a.subjects.find(s=>s.banks.length>1&&s.banks[0].count>0);
assert(s);
const initial=layouts.subjectCard(s,true);
assert.doesNotMatch(initial,/arc-exam-tile|arc-review-pass/);
const oldRows=layouts.reviewAreaRows(navigation);
assert.equal((oldRows.match(/review-area-row/g)||[]).length,6);
assert.doesNotMatch(oldRows,/arc-review-pass/);
enabled=true;
const cards=layouts.subjectCard(s,true);
assert.match(cards,/arc-compact-exam-grid/);
assert.equal((cards.match(/data-arc-exam-kind=/g)||[]).length,s.banks.filter(b=>b.count>0).length);
assert.doesNotMatch(cards,/data-action="start"|\/api\//);
for(const b of s.banks){assert(cards.includes('<small>'+b.count+' question'+(b.count===1?'':'s')+'</small>'));}
const passes=layouts.reviewAreaRows(navigation);
assert.equal((passes.match(/class="panel list-item review-area-row arc-review-pass"/g)||[]).length,6);
assert.equal((passes.match(/arc-review-pass-stub/g)||[]).length,6);
const unlocked=layouts.compactPastBoardTile({id:'fixture'},'exam2',100);
assert.match(unlocked,/data-action="start" data-id="fixture" data-kind="exam2"/);
assert.match(unlocked,/100 questions/,'Count remains in the accessible label');assert.doesNotMatch(unlocked,/<small>100 questions<\/small>/,'Repeated standard counts stay hidden visually');const shorter=layouts.compactPastBoardTile({id:'fixture'},'exam3',87);assert.match(shorter,/87 questions/,'Actual count retained in accessible label');assert.doesNotMatch(shorter,/<small>87 questions<\/small>/,'Shorter counts are hidden visually too');assert.match(unlocked,/0% answered/);
assert.equal(layouts.ARCExamLayout.progress({ids:['a','b'],answers:{a:1}},2),50);
ownerPreview=true;
assert.equal(layouts.subjectCard(s,true),cards,'Owner preview must mirror the locked reviewee experience');
assert.equal(layouts.reviewAreaRows(navigation),passes);
for(const area of navigation)for(const subject of area.subjects){const view=layouts.subjectCard(subject,true);assert.equal((view.match(/data-arc-exam-kind=/g)||[]).length,subject.banks.filter(b=>b.count>0).length);for(const bank of subject.banks)assert(view.includes('<small>'+bank.count+' question'+(bank.count===1?'':'s')+'</small>'));assert.doesNotMatch(view,/data-action="start"|\/api\//);}
enabled=false;
assert.match(fs.readFileSync('web/exam-layout.css','utf8'),/#app\.arc-exam-ui-preview .*\.title-row\{\s*position:absolute!important;[\s\S]*?clip-path:inset\(50%\)/);assert.match(app,/class="arc-question-area"/);
assert.doesNotMatch(app,/ARCExamLayout.indexButton/);assert.doesNotMatch(fs.readFileSync('web/preboard.js','utf8'),/ARCExamLayout.indexButton/);assert.doesNotMatch(helper,/data-arc-exam-index/);const css=fs.readFileSync('web/exam-layout.css','utf8');assert.match(css,/question-actions\{\s*display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);assert.doesNotMatch(css,/question-actions[^}]*grid-column:1\/-1/,'Previous and Next must share one row');
console.log('PASS: all authenticated layouts preserve every exam number and locked count, owner reviewee preview matches.');

assert.match(css,/\.question\.panel\{\s*padding-inline:\.3rem;border:0;box-shadow:none;background:transparent/,'Question surface matches mobile and desktop');

const buttons='<button>1</button><button>2</button>';
assert.equal(layouts.ARCExamLayout.questionIndex('fixture',buttons),'<h3>Questions</h3><div class="qnums">'+buttons+'</div>');
ownerPreview=false;enabled=true;
assert.match(layouts.ARCExamLayout.questionIndex('fixture',buttons),/<details class="arc-question-index" data-attempt="fixture"><summary>Questions<\/summary>/);
fixture.document={querySelector:()=>({dataset:{attempt:'fixture'},open:true})};
assert.match(layouts.ARCExamLayout.questionIndex('fixture',buttons),/data-attempt="fixture" open>/);
assert.doesNotMatch(layouts.ARCExamLayout.questionIndex('new-exam',buttons),/ open>/);
fixture.rationale=()=>'<div class="rationalization">Rule 11 refers to Rule 5.</div>';
const feedback=vm.runInContext(excerpt('function feedback(','function attemptQuestion(')+'\nfeedback',fixture);
const question={answer:1,options:['Rule 3','Rule 5','Rule 6','Rule 7']};
assert.match(feedback(question,0),/Incorrect\.[\s\S]*Correct answer:[\s\S]*Rule 5/);
assert.doesNotMatch(feedback(question,0,true),/Incorrect\.|Correct answer:/);
assert.match(feedback(question,0,true),/Rule 11 refers to Rule 5/);
assert.match(app,/feedback\(q,selection,ARCExamLayout.enabled\(\)\)/);
console.log('PASS: owner index is collapsed by default, stays open within an attempt, legacy markup and compact feedback are scoped.');

const choiceCSS=css.slice(css.indexOf('/* Selected 04 + 06 study:'),css.indexOf('/* Compact index'));
assert.match(choiceCSS,/background:rgba\(36,36,36,\.25\)/);
assert.match(choiceCSS,/border:1px solid rgba\(56,54,52,\.25\)/);
assert.match(choiceCSS,/\.option-letter\{[\s\S]*background:rgba\(48,48,46,\.25\)/);
assert.match(choiceCSS,/\.question-actions>.btn:nth-child\(2\)\{\s*background:transparent;color:var\(--gold\);border:0;justify-content:flex-end/);
assert.doesNotMatch(choiceCSS,/\.option[^{}]*::after/);
for(const selector of ['.exam-attempt .question','.arc-lec-attempt .question','.hy-exam-question','.reading .question:has([data-action="single-answer"])'])assert(choiceCSS.includes(selector));
assert.match(choiceCSS,/\.option.correct\{[\s\S]*rgba\(33,54,39,\.25\)/);
assert.match(choiceCSS,/\.option.wrong\{[\s\S]*rgba\(65,35,41,\.25\)/);
const choices=vm.runInContext(excerpt('function choiceButtons(','function feedback(')+'\nchoiceButtons',fixture);
const qFixture={answer:2,options:['disposition','depository','placement','layering']};
assert.match(choices(qFixture,0,'answer','fixture'),/aria-label="A\. disposition, incorrect answer"/);
assert.match(choices(qFixture,0,'answer','fixture'),/aria-label="C\. placement, correct answer"/);
enabled=false;
assert.doesNotMatch(choices(qFixture,0,'answer','fixture'),/aria-label="A\. disposition/);
console.log('PASS: selected design covers all active multiple-choice sections with 25% surfaces, one indicator, and accessible grading.');

// Both live exam routes render the report exactly once, outside the top row.
// Check the reported question remains correct after navigating and the legacy
// branch still works when the new layout flag is disabled.
const example={id:'q43',options:['A','B','C','D'],answer:1,stem:'Example question'};
const attempt={id:'fixture',subject:'subject',area:'CDI',kind:'exam1',ids:['q43','q44'],index:0,answers:{}};
Object.assign(fixture,{subjects:{subject:{id:'subject',name:'Example subject',area:'CDI'}},questions:{q43:example,q44:{...example,id:'q44'}},
 Core:{savedAttempts:()=>[attempt],canGrade:()=>true,answerComplete:(a,id)=>Number.isInteger(a.answers[id])},
 examLabel:()=> 'Exam 1',ARCCompanion:{question(){}},ARCQuestionText:{format:s=>s},ARCHighYield:{blockHTML:()=>''},
 ARCExamTimer:{html:()=>'<span data-exam-seconds>00:43</span>',switchHTML:()=>'<label class="exam-timer-switch">Timer</label>',expired:()=>false},
 ARCReports:{questionButton:(q,exam)=>'<button data-question-report="'+q.id+'" data-report-exam="'+exam+'">Report</button>'},
 ARCCloud:{label:()=> 'Saved online'}});
const quiz=vm.runInContext(excerpt('function choiceButtons(','function finish(')+'\nquizView',fixture);
const headerAndFooter=html=>{
 const header=html.slice(html.indexOf('<div class="question-header">'),html.indexOf('<div class="progress"'));
 const footer=html.slice(html.indexOf('<div class="arc-question-report-footer">'),html.indexOf('</article>'));
 assert.match(header,/QUESTION 1 OF 2/);assert.match(header,/Timer/);assert.match(header,/00:43/);
 assert.doesNotMatch(header,/data-question-report/);
 assert.match(footer,/data-question-report="q43"/);
 assert.equal((html.match(/data-question-report="/g)||[]).length,1);
 assert(html.indexOf('question-actions')<html.indexOf('arc-question-report-footer'));
};
enabled=true;
headerAndFooter(quiz('fixture'));
attempt.answers.q43=1;
const answered=quiz('fixture');
headerAndFooter(answered);
assert(answered.indexOf('answer-feedback')<answered.indexOf('arc-question-report-footer'));
attempt.index=1;
assert.match(quiz('fixture'),/arc-question-report-footer"><button data-question-report="q44"/);
enabled=false;
const legacy=quiz('fixture');assert.doesNotMatch(legacy,/arc-question-report-footer/);
assert.match(legacy.slice(0,legacy.indexOf('<div class="progress"')),/data-question-report="q44"/);
const pb=fs.readFileSync('web/preboard.js','utf8');
assert.match(pb,/ARCExamLayout.enabled\(\)\?'':ARCReports.questionButton\(q,'preboard'\)/);
assert.match(pb,/arc-question-report-footer">\$\{ARCReports.questionButton\(q,'preboard'\)/);
assert.match(css,/\.exam-attempt \.question-header\{\s*display:grid;grid-template-columns:minmax\(0,1fr\) auto;align-items:center/);
assert.match(css,/\.question-header-controls\{\s*display:flex;align-items:center;gap:\.35rem;flex:none;\s*width:auto;max-width:100%;min-width:0;flex-wrap:nowrap/);
console.log('PASS: current question/report identity, timer alignment, report below navigation and rationale, legacy and preboard layout.');

assert.match(css,/\.arc-question-report-footer\{\s*display:flex;justify-content:flex-start;/);

// The same surface theme applies to all signed-in learner accounts, paid
// and locked, including the owner-view mirror; admin and auth are untouched.
const mutedCSS=fs.readFileSync('web/owner-muted-surfaces.css','utf8');
fixture.location={hash:'#dashboard'};
let allowed=true,admin=true,browse=false;
fixture.ARCAccess.allowed=()=>allowed;fixture.ARCAccess.isAdmin=()=>admin;fixture.ARCAccess.membershipBrowse=()=>browse;
for(const account of [{allowed:true,admin:true,browse:false,mirror:false},{allowed:true,admin:false,browse:false,mirror:false},{allowed:false,admin:false,browse:true,mirror:false},{allowed:true,admin:true,browse:false,mirror:true}]){
 ({allowed,admin,browse,mirror:ownerPreview}=account);
 for(const hash of ['','#dashboard','#areas','#exam/fixture','#preboard','#august-2027-lec','#progress-tracker','#materials','#lectures','#lecture-videos','#final-coaching','#high-yield','#flashcards','#profile','#membership']){
  fixture.location.hash=hash;assert.equal(layouts.ARCExamLayout.mutedSurfaces(),true,JSON.stringify({account,hash}));
 }
 for(const hash of ['#admin/payments','#admin/settings','#signin','#register','#verify-email','#home-edit']){
  fixture.location.hash=hash;assert.equal(layouts.ARCExamLayout.mutedSurfaces(),false,JSON.stringify({account,hash}));
 }
}
fixture.location.hash='#dashboard';allowed=false;admin=false;browse=false;ownerPreview=false;
assert.equal(layouts.ARCExamLayout.mutedSurfaces(),false,'Anonymous visitor remains unchanged');
assert.match(app,/classList.toggle\('arc-muted-surfaces',ARCExamLayout.mutedSurfaces\(\)\)/);
assert.match(mutedCSS,/--card:rgba\(36,36,36,\.25\)/);
assert.doesNotMatch(mutedCSS,/(?:\{|;)\s*opacity\s*:/,'Never reduce text or element opacity');
for(const match of mutedCSS.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{/g))assert(match[1].trim().startsWith('#app.arc-muted-surfaces'),'Every rule must be account scoped');
console.log('PASS: selective surfaces shared by owner, paid, locked, and owner reviewee mirror; anonymous/admin/auth unchanged.');

// The two requested dashboard highlights keep their original style rules.
// The remaining card hierarchy has several deliberate surface strengths.
assert.match(mutedCSS,/:is\(\.hero,\.rating-panel\)\{\s*--card:#242424;/);
for(const m of mutedCSS.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{([^{}]+)\}/g)){
 if(/\.(?:hero|rating-panel|rating-score|rating-detail|weight-list)(?:[,)>\s]|$)/.test(m[1]))assert.doesNotMatch(m[2],/background(?:-color)?\s*:/);
}
assert.match(mutedCSS,/--arc-muted-feature:rgba\(36,36,36,\.50\)/);
assert.match(mutedCSS,/--arc-muted-focus:rgba\(36,36,36,\.40\)/);
assert.match(mutedCSS,/\.tracker-summary,\.lecture-last-card,\.flashcard/);
console.log('PASS: original dashboard welcome and rating backgrounds; selective emphasis for summary, resume, flashcards and question index.');
