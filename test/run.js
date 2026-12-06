const fs=require('fs'),vm=require('vm');
const ctx={console}; ctx.window=ctx; vm.createContext(ctx);
for(const f of ['logic','parts','sim','render','wave'].map(n=>'js/core/'+n+'.js').concat(['js/circuits/catalog.js','js/circuits/ch05.js']))
  vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});
const {Sim,CIRCUITS,Render,Wave,L}=ctx;
let fail=0;
for(const d of CIRCUITS){
  try{ const s=new Sim(d); Render.render(s,{showVals:true}); Render.bounds(s);
    if(s.auto) s.auto.on=true; for(let i=0;i<60;i++) s.step(); Wave.render(s,d.probes.map(p=>typeof p==='string'?{ref:p}:p),{px:10});
    console.log('ok',d.id, 'parts',s.parts.length,'t',s.t);
  }catch(e){fail++;console.log('FAIL',d.id,e.message);}
}
// 동작 확인
function get(id){return new Sim(CIRCUITS.find(c=>c.id===id));}
const str=L.str;
// SR latch: S=1
let s=get('c05-5.4'); s.setInput('S',1); s.step(); console.log('SR t1 P,Q',str(s.sig('g1.y')),str(s.sig('g2.y'))); s.step(); console.log('SR t2',str(s.sig('g1.y')),str(s.sig('g2.y')));
s.setInput('S',0); console.log('hold',JSON.stringify(s.runToStable()),str(s.sig('g2.y')));
s.setInput('S',1); s.setInput('R',1); s.runToStable(); console.log('S=R=1',str(s.sig('g1.y')),str(s.sig('g2.y')));
s.setInput('S',0); s.setInput('R',0); console.log('both->0',JSON.stringify(s.runToStable()));
// p4
s=get('c05-p4'); console.log('p4',JSON.stringify(s.runToStable()));
// D latch & MS FF
s=get('c05-p11'); s.setInput('Clk',1); s.setInput('D',1); console.log('Dlatch',JSON.stringify(s.runToStable()),str(s.sig('Lq.y')));
s=get('c05-5.9'); s.setInput('D',1); s.setInput('Clock',1); s.runToStable(); console.log('MS clk1 Qm,Qs',str(s.sig('Mq.y')),str(s.sig('Sq.y')));
s.setInput('Clock',0); s.runToStable(); console.log('MS clk0',str(s.sig('Mq.y')),str(s.sig('Sq.y')));
s=get('c05-5.11'); s.setInput('D',1); s.runToStable(); s.setInput('Clock',1); s.runToStable(); console.log('5.11 Q',str(s.sig('g5.y')));
s.setInput('D',0); s.runToStable(); console.log('5.11 D->0 while clk1 Q',str(s.sig('g5.y')));
// counters
function seq(id,bits,n){const s=get(id); s.auto.on=true; const out=[]; let last; for(let i=0;i<n;i++){s.step(); let v=0,x=false; bits.forEach((b,k)=>{const q=s.sig(b); if(q>1)x=true; v|=q<<k}); const c=x?'X':v; if(c!==last){out.push(c); last=c;}} return out.join(',');}
console.log('5.19',seq('c05-5.19',['f0.Q','f1.Q','f2.Q'],110));
console.log('5.20',seq('c05-5.20',['f0.Q','f1.Q','f2.Q'],110));
console.log('5.21',seq('c05-5.21',['f0.Q','f1.Q','f2.Q','f3.Q'],200));
console.log('5.25',seq('c05-5.25',['cnt.Q0','cnt.Q1','cnt.Q2'],110));
console.log('5.26',seq('c05-5.26',['f0.Q','f1.Q','f2.Q'],110));
process.exit(fail);
