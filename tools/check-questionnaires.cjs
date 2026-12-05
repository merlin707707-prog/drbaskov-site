const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'src/pages/tests');
const current = fs.readFileSync(path.join(root,'public/test-engine.js'),'utf8');
const previous = execFileSync('git',['show','HEAD:public/test-engine.js'],{cwd:root,encoding:'utf8'});
const index = fs.readFileSync(path.join(dir,'index.astro'),'utf8');
function config(file) {
 const text=fs.readFileSync(path.join(dir,file+'.astro'),'utf8');
 const code=[...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('window.TEST_CONFIG'));
 const ctx={window:{}};vm.createContext(ctx);vm.runInContext(code,ctx);
 return ctx.window.TEST_CONFIG;
}
function runtime(t, source=current) {
 const ctx={window:{TEST_CONFIG:t},document:{getElementById:()=>null}};
 vm.createContext(ctx);
 const exposed=source.replace(/loadProgress\(\);\s*startScreen\(\);\s*\}\)\(\);\s*$/,
  'window.api={ score:function(a){answers=a;return computeScales();},band:band,progressKey:LS_PROG,historyKey:LS_HIST};})();');
 assert.notEqual(exposed,source,'Engine test hook must match initialization');
 vm.runInContext(exposed,ctx); return ctx.window.api;
}
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.astro')&&f!=='index.astro').map(f=>f.slice(0,-6));
assert.equal(files.length,52);
const listed=[...index.matchAll(/href: '\/tests\/([^/]+)\//g)].map(m=>m[1]);
assert.equal(new Set(listed).size,files.length);
for(const file of files) {
 assert(listed.includes(file),file+' is missing from catalog');
 const t=config(file),api=runtime(t),start=t.valueStart??1;
 const maxFor=it=>it.values ? Math.max(...it.values) : start+(it.opts||t.scaleLabels).length-1;
 for(const sc of Object.values(t.scales)) for(const n of sc.items)assert(n>=1&&n<=t.items.length,file+' invalid item');
 for(const mode of ['min','max','mixed']) {
  const a=t.items.map((it,i)=>mode==='min'?start:mode==='max'?maxFor(it):it.values?it.values[i%it.values.length]:start+i%(maxFor(it)-start+1));
  for(const s of api.score(a)) {
   assert(Number.isFinite(s.mean),file+' NaN');assert(s.mean>=s.min&&s.mean<=s.max,file+' score range');
  }
  if(!['peg','pcs','pseq'].includes(file)) {
   const old=runtime(t,previous);
   assert.equal(JSON.stringify(api.score(a)),JSON.stringify(old.score(a)),file+' numerical regression');
   for(const s of api.score(a))assert.equal(JSON.stringify(api.band(s.mean,s.positive,s.bands,s.min,s.max)),JSON.stringify(old.band(s.mean,s.positive,s.bands,s.min,s.max)),file+' interpretation regression');
   assert.equal(api.historyKey,old.historyKey,file+' storage regression');
  }
 }
}
const msi=config('msi-bpd'),ma=runtime(msi);
for(const n of [0,6,7,10]) {
 const a=Array.from({length:10},(_,i)=>i<n?1:0);const s=ma.score(a)[0];
 assert.equal(s.mean,n);
 assert.match(ma.band(s.mean,s.positive,s.bands,s.min,s.max).label,n<7?/ниже/:/достигнут/);
}
assert.equal(msi.flags[0].item,2);assert.equal(msi.flags[0].min,1);
const ders=config('ders16'),da=runtime(ders);
for(const value of [1,3,5]) {
 const scores=da.score(Array(16).fill(value));assert.equal(scores[0].mean,16*value);
 assert.equal(scores.slice(1).reduce((n,s)=>n+s.mean,0),scores[0].mean);
 for(const s of scores)assert.match(da.band(s.mean,s.positive,s.bands,s.min,s.max).label,/без диагностического/);
}
const itq=config('itq'),ia=runtime(itq);
const clusters=[[1,2],[3,4],[5,6],[7,8,9],[10,11],[12,13],[14,15],[16,17,18]];
for(let mask=0;mask<256;mask++) {
 const a=Array(18).fill(0);
 clusters.forEach((group,i)=>{if(mask&(1<<i))a[group[0]-1]=2;});
 const ptsd=(mask&15)===15,dso=(mask&240)===240;
 const result=itq.summary(a);
 assert.match(result,ptsd&&dso?/профилю комплексного ПТСР/:ptsd?/профилю ПТСР/:dso?/не является положительным скринингом КПТСР/:/Полного сочетания признаков/);
}
assert.match(itq.summary(Array(18).fill(1)),/Полного сочетания/);
assert.match(itq.summary(Array(18).fill(2)),/профилю комплексного/);
const noImpairment=Array(18).fill(4);[7,8,9,16,17,18].forEach(n=>noImpairment[n-1]=0);
assert.match(itq.summary(noImpairment),/Полного сочетания/);
assert.deepEqual(Array.from(ia.score(noImpairment),s=>s.mean),[24,24]);
for(const item of itq.items)assert(item.prompt);
const att=config('attachment'),aa=runtime(att);
for(const level of [1,4,6]) {
 const a=att.items.map((_,i)=>att.reverse.includes(i+1)?7-level:level);
 for(const s of aa.score(a)){assert.equal(s.mean,level);assert.match(aa.band(s.mean,s.positive,s.bands,s.min,s.max).label,/без диагностического/);}
}
assert.notEqual(aa.historyKey,'test_ecrr_history');
const grief=config('grief'),ga=runtime(grief);
assert.equal(ga.score(Array(13).fill(0))[0].mean,0);
assert.equal(ga.score(Array(13).fill(4))[0].mean,52);
assert.match(ga.band(52,false,null,0,52).label,/без диагностического/);
assert.notEqual(ga.historyKey,'test_grief_history');
assert(!grief.title.includes('PG-13'));
assert.equal(grief.flags[0].item,13);
const peg=config('peg'),pa=runtime(peg);
assert.equal(peg.items.length,3);assert.equal(peg.scaleLabels.length,11);
for(const [answers,expected] of [[[0,0,0],0],[[10,10,10],10],[[2,5,8],5],[[1,2,2],1.67]]) {
 const scores=pa.score(answers);
 assert.equal(scores[0].mean,expected);
 assert.deepEqual(Array.from(scores.slice(1),s=>s.mean),answers);
 assert.equal(scores[0].min,0);assert.equal(scores[0].max,10);
 assert.match(peg.summary(answers),new RegExp('до целого: '+Math.round(answers.reduce((s,n)=>s+n,0)/3)+' из 10'));
}
const pcs=config('pcs'),pc=runtime(pcs);
assert.equal(pcs.items.length,13);assert.equal(pcs.scaleLabels.length,5);
assert.deepEqual(Array.from(pc.score(Array(13).fill(4)),s=>s.mean),[52,16,12,24]);
assert.deepEqual(Array.from(pc.score(Array(13).fill(0)),s=>s.mean),[0,0,0,0]);
assert.deepEqual(Array.from(pc.score([0,1,2,3,4,0,1,2,3,4,0,1,2]),s=>s.mean),[23,9,3,11]);
const pcsKeys=[[8,9,10,11],[6,7,13],[1,2,3,4,5,12]];
for(let n=1;n<=13;n++) {
 const a=Array(13).fill(0);a[n-1]=1;
 assert.deepEqual(Array.from(pc.score(a),s=>s.mean),[1,...pcsKeys.map(key=>key.includes(n)?1:0)]);
}
for(const item of pcs.items)assert.equal(item.prompt,'Когда я испытываю боль…');
const pseq=config('pseq'),ps=runtime(pseq);
assert.equal(pseq.items.length,10);assert.equal(pseq.scaleLabels.length,7);
for(const value of [0,3,6]) {
 const s=ps.score(Array(10).fill(value))[0];
 assert.equal(s.mean,10*value);assert.equal(s.min,0);assert.equal(s.max,60);assert(s.positive);
}
assert.equal(ps.score([0,1,2,3,4,5,6,0,1,2])[0].mean,24);
assert.match(pseq.items[6].prompt,/Не нужно отменять лекарства/);
for(const [t,api,max] of [[peg,pa,10],[pcs,pc,4],[pseq,ps,6]]) {
 assert(t.descriptive);assert(t.eligibility);assert.equal(t.storageVersion,1);
 for(const s of api.score(Array(t.items.length).fill(max)))assert.match(api.band(s.mean,s.positive,s.bands,s.min,s.max).label,/без диагностического/);
}
const shai=config('shai'),sh=runtime(shai);
assert.equal(shai.items.length,18);
for(const it of shai.items)assert.equal(it.opts.length,4);
assert.deepEqual(Array.from(sh.score(Array(18).fill(3)),s=>s.mean),[54,42,12]);
assert.deepEqual(Array.from(sh.score(Array(18).fill(0)),s=>s.mean),[0,0,0]);
const spin=config('spin'),sp=runtime(spin);
assert.equal(spin.items.length,17);
assert.equal(sp.score(Array(17).fill(4))[0].mean,68);
assert.equal(sp.score(Array(17).fill(0))[0].mean,0);
assert.equal(sp.score(Array(17).fill(2))[0].mean,34);
const who=config('who5'),wh=runtime(who);
assert.equal(who.items.length,5);
for(const [answers,total] of [[Array(5).fill(0),0],[Array(5).fill(5),100],[[1,2,3,4,5],60],[[2,2,2,3,3],48],[[2,2,3,3,3],52]]){
 const s=wh.score(answers)[0];assert.equal(s.mean,total);assert.equal(s.max,100);assert(s.positive);
 assert.match(wh.band(s.mean,s.positive,s.bands,s.min,s.max).label,total<50?/сниженное/:/выше порога/);
 assert.match(who.summary(answers),new RegExp(total+' из 100'));
}
const pss=config('pss10'),pp=runtime(pss);
const tsk=config('tsk17'),tk=runtime(tsk);
assert.deepEqual(Array.from(pss.reverse),[4,5,7,8]);
assert.deepEqual(Array.from(tsk.reverse),[4,8,12,16]);
for(const [t,api,low,high,reverse,min,max] of [[pss,pp,0,4,[4,5,7,8],0,40],[tsk,tk,1,4,[4,8,12,16],17,68]]) {
 const a=t.items.map((_,i)=>reverse.includes(i+1)?high:low);
 assert.equal(api.score(a)[0].mean,min);
 assert.equal(api.score(a.map(v=>low+high-v))[0].mean,max);
 for(let i=0;i<a.length;i++){
  const b=a.slice();b[i]+=reverse.includes(i+1)?-1:1;
  assert.equal(api.score(b)[0].mean,min+1,t.id+' independent reverse key item '+(i+1));
 }
}
const audit=config('rus-audit'),au=runtime(audit);
assert.equal(audit.items.length,10);
for(const n of [8,9])assert.deepEqual(Array.from(audit.items[n].values),[0,2,4]);
assert.equal(au.score(Array(10).fill(4))[0].mean,40);
assert.equal(au.score(Array(10).fill(0))[0].mean,0);
for(const [n,w,m] of [[4,'I','I'],[5,'II','I'],[8,'II','I'],[9,'II','II'],[10,'III','II'],[11,'IV','II'],[13,'IV','II'],[14,'IV','III'],[16,'IV','III'],[17,'IV','IV']]) {
 const a=Array(10).fill(0);let remaining=n;
 for(let i=0;i<8;i++){a[i]=Math.min(4,remaining);remaining-=a[i];}
 assert.equal(au.score(a)[0].mean,n);
 const summary=audit.summary(a);
 assert.match(summary,new RegExp('Для женщин: зона '+w+' —'));
 assert.match(summary,new RegExp('Для мужчин: зона '+m+' —'));
}
for(const n of [8,9])for(const value of [0,2,4]){
 const a=Array(10).fill(0);a[n]=value;assert.equal(au.score(a)[0].mean,value);
}
assert.match(audit.items[7].text,/вспомнить/,'RUS-AUDIT item 8 must not duplicate guilt item 7');
assert.match(audit.items[2].text,/24 часов/);
assert.equal(audit.flags[0].item,6);
for(const t of [shai,spin,pss,tsk,audit])assert(t.descriptive);
console.log('PASS: 52 configurations; existing scoring regression; SHAI 18/14/4; SPIN 0–68; WHO-5 conversion and 48/52 boundary; PSS and TSK independently verified reverse keys; RUS-AUDIT 0/2/4 values and sex-specific boundaries; existing PEG/PCS/PSEQ/MSI/DERS/ITQ checks.');

