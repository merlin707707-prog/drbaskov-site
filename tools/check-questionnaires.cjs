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
assert.equal(files.length,46);
const listed=[...index.matchAll(/href: '\/tests\/([^/]+)\//g)].map(m=>m[1]);
assert.equal(new Set(listed).size,files.length);
for(const file of files) {
 assert(listed.includes(file),file+' is missing from catalog');
 const t=config(file),api=runtime(t),start=t.valueStart??1;
 const maxFor=it=>start+(it.opts||t.scaleLabels).length-1;
 for(const sc of Object.values(t.scales)) for(const n of sc.items)assert(n>=1&&n<=t.items.length,file+' invalid item');
 for(const mode of ['min','max','mixed']) {
  const a=t.items.map((it,i)=>mode==='min'?start:mode==='max'?maxFor(it):start+i%(maxFor(it)-start+1));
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
console.log('PASS: 46 configurations; regression checks for 43 existing tests; PEG mean and rounding; PCS total and item-to-subscale mapping; PSEQ direction and range; MSI, DERS, ITQ, grief/attachment checks.');

