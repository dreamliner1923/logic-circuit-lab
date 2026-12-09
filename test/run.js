const fs=require('fs'),vm=require('vm');
const ctx={console}; ctx.window=ctx; vm.createContext(ctx);
for(const f of ['logic','parts','sim','render','wave'].map(n=>'js/core/'+n+'.js').concat(['js/circuits/catalog.js','js/circuits/ch03.js','js/circuits/ch04.js','js/circuits/ch05.js','js/circuits/ch05b.js','js/circuits/ch06a.js','js/circuits/ch06b.js','js/circuits/ch07.js']))
  vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});
const {Sim,CIRCUITS,Render,Wave,L,SEG7}=ctx;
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

// ---- 06-1: 클럭 주기마다(다음 상승 에지 직전) 출력 표본 ----
function cycles(id, ref, n, seqOn){ const d=CIRCUITS.find(c=>c.id===id); const s=new Sim(d); if(seqOn!==undefined) s.setSeq(seqOn); s.auto={on:true,half:6};
  const out=[]; for(let i=0;i<n;i++){ const target=6+i*12-1; while(s.t<target) s.step(); out.push(str(s.sig(ref))); } return out.join(''); }
const st3 = id => cycles(id,'az.y',13,true);
console.log('6.75 z', st3('c06-6.75')); console.log('6.77 z', st3('c06-6.77')); console.log('6.79 z', st3('c06-6.79'));
console.log('6.8  z', cycles('c06-6.8','mf2.Q',11), '(교과서 6.2: 00000100110)');
console.log('6.26 z', cycles('c06-6.26','az.y',11), '(교과서 6.22: 00001001100)');
console.log('mm  Moore', cycles('c06-mm','mf2.Q',11), 'Mealy', cycles('c06-mm','ez.y',11));
console.log('6.17 z', cycles('c06-6.17','f2.Q',11)); console.log('6.20 z', cycles('c06-6.20','f3.Q',11));
{ const d=CIRCUITS.find(c=>c.id==='c06-6.15'); const s=new Sim(d); s.setSeq(true); s.auto={on:true,half:6}; const o=[];
  for(let i=0;i<11;i++){ const tg=6+i*12-1; while(s.t<tg) s.step(); o.push(''+s.sig('f2.Q')+s.sig('f1.Q')); } console.log('6.15 states', o.join(' ')); }
// ---- 06-2 ----
function cyc(id, fn, n, opt){ opt=opt||{}; const d=CIRCUITS.find(c=>c.id===id); const s=new Sim(d); if(opt.seq!==undefined) s.setSeq(opt.seq); const h=opt.half||6; s.auto={on:true,half:h};
  if(opt.init) opt.init(s); const out=[]; for(let i=0;i<n;i++){ const tg=h+i*2*h-1; while(s.t<tg) s.step(); out.push(fn(s)); } return out; }
{ const s=get('c06-p3'); const bad=[]; for(let k=0;k<8;k++){ const x=k>>2&1,y=k>>1&1,c=k&1; s.setInput('x',x); s.setInput('y',y); s.setInput('c',c); s.runToStable(); const n=x+y+c;
    if(s.sig('o.y')!==(n>>1)||s.sig('x3.y')!==(n&1)) bad.push(k); } console.log('p3 FA', bad.length?'FAIL '+bad:'ok 8/8'); }
const sumBits = s => [3,2,1,0].map(i=>str(s.sig('S.b'+i))).join('');
console.log('6.43 Sum', cyc('c06-6.43', sumBits, 6).join(' '), '(4클럭 뒤 1101)');
console.log('6.43 carry', cyc('c06-6.43', s=>str(s.sig('f.Q')), 6).join(''), ' s', cyc('c06-6.43', s=>str(s.sig('fa.s')), 6).join(''));
console.log('6.47 Sum', cyc('c06-6.47', sumBits, 7).join(' '), '(5클럭 뒤 1101)');
console.log('6.47 s', cyc('c06-6.47', s=>str(s.sig('fs.Q')), 7).join(''));
{ const s=get('c06-6.52'); const r=s.runToStable(); console.log('6.52 steps', JSON.stringify(r), 'k', s.st.mm.k); }
const cnt = s => ''+(s.sig('f0.Q')+2*s.sig('f1.Q')+4*s.sig('f2.Q'));
for (const id of ['c06-6.64','c06-6.67','c06-6.68']) console.log(id, 'w=1', cyc(id, cnt, 10, {half:8}).join(''), ' seq', cyc(id, cnt, 13, {half:8, seq:true}).join(''));
const gnt = s => s.sig('fI.Q')?'I':s.sig('f1.Q')?'1':s.sig('f2.Q')?'2':s.sig('f3.Q')?'3':'?';
console.log('6.72 states', cyc('c06-6.72', gnt, 12).join(''), '(기대 II22I1I33I1I)');
console.log('6.82 z', cyc('c06-6.82', s=>str(s.sig('mf2.Q')), 11).join(''), '(교과서 6.2: 00000100110)');
console.log('6.83 z', cyc('c06-6.83', s=>str(s.sig('az.y')), 11).join(''), '(교과서 6.22: 00001001100)');
// ---- 07 ----
{ const s=get('c07-7.1'); const o=[]; for(const [e,w] of [[0,0],[0,1],[1,0],[1,1]]){ s.setInput('e',e); s.setInput('w',w); s.runToStable(); o.push(`${e}${w}:`+['t1','t2','t3','t4','sw'].map(k=>str(s.sig(k+'.y'))).join('')); }
  console.log('7.1 e w: 기본 low 반전 반전low 스위치', o.join(' '), '(기대 00:Z0Z1Z 01:Z1Z0Z 10:0Z1Z0 11:1Z0Z1)'); }
{ const s=get('c07-p4'); let bad=0; for(let k=0;k<8;k++){ const a=k>>2&1,i0=k>>1&1,i1=k&1; s.setInput('A',a); s.setInput('I0',i0); s.setInput('I1',i1); s.runToStable(); const want=a?i1:i0; if(s.sig('n')!==want||s.sig('or.y')!==want) bad++; } console.log('p4 MUX', bad?'FAIL '+bad:'ok 8/8'); }
{ const s=get('c07-7.3'); const R=(r)=>str(s.sig('f'+r+'1.Q'))+str(s.sig('f'+r+'0.Q')); const bus=()=>str(s.sig('B1'))+str(s.sig('B0'));
  s.runToStable(); const z=bus(); s.setInput('R1out',1); s.setInput('R2in',1); s.runToStable(); const b1=bus();
  s.setInput('Clock',1); s.runToStable(); s.setInput('Clock',0); s.setInput('R1out',0); s.setInput('R2in',0); s.runToStable();
  const r2=R('R2'); const s2=get('c07-7.3'); s2.setInput('R1out',1); s2.setInput('R2out',1); s2.runToStable();
  const conf=str(s2.sig('B1'))+str(s2.sig('B0')), cf=Object.values(s2.conflict).filter(Boolean).length;
  console.log('7.3 bus idle', z, 'R1out', b1, 'R2 after copy', r2, '(기대 ZZ 01 01) / R1=01,R2=10 둘 다 out:', conf, 'conflict', cf, '(기대 XX 2)'); }
console.log('p7 R1R2R3', cyc('c07-p7', s=>''+str(s.sig('R1.Q0'))+str(s.sig('R2.Q0'))+str(s.sig('R3.Q0')), 11, {seq:true}).join(' '));
console.log('6.30 z', cyc('c07-6.30', s=>str(s.sig('t2.y')), 11).join(''), '(교과서 6.2: 00000100110)');
{ const s=get('c07-p11'); let bad=0; const f1=(a,b,c)=>(a&b)|(a&(1-c))|((1-a)&(1-b)&c), f2=(a,b,c)=>(a&b)|((1-a)&(1-b)&c)|(a&c);
  for(let m=0;m<8;m++){ const a=m>>2&1,b=m>>1&1,c=m&1; s.setInput('x1',a); s.setInput('x2',b); s.setInput('x3',c); s.runToStable();
    for(const id of ['rom','pal','pla']) if(s.sig(id+'.f0')!==f1(a,b,c)||s.sig(id+'.f1')!==f2(a,b,c)) bad++; } console.log('p11 ROM/PAL/PLA', bad?'FAIL '+bad:'ok 24/24'); }
// ---- 03-2 ----
function setv(s, pre, n, v){ for(let i=0;i<n;i++) s.setInput(pre+i, (v>>i)&1); }
function rd(s, refs){ let v=0; refs.forEach((r,i)=>{ v|=s.sig(r)<<i; }); return v; }
{ const s=get('c03-3.12'); let bad=0; const ss=['fa0.s','fa1.s','fa2.s','fa3.s'];
  for(let as=0;as<2;as++) for(let x=0;x<16;x++) for(let y=0;y<16;y++){ s.setInput('AS',as); setv(s,'x',4,x); setv(s,'y',4,y); s.runToStable();
    const sx=x>7?x-16:x, sy=y>7?y-16:y, r=as?sx-sy:sx+sy, want=r&15, ov=(r>7||r<-8)?1:0; if(rd(s,ss)!==want||s.sig('ov.y')!==ov) bad++; }
  console.log('3.12 가감산기 512가지', bad?'FAIL '+bad:'ok'); }
function delays(id, refs, setup, flip){ const s=get(id); setup(s); s.runToStable(); s.history=[s.snap()]; s.hi=0; const t0=s.t; flip(s);
  const at={}; for(let k=0;k<20;k++){ s.step(); for(const r of refs) if(at[r]===undefined && s.lastChanged.has(s.resolvePin(r,'out'))) at[r]=s.t-t0; } return refs.map(r=>at[r]).join(','); }
for (const id of ['c03-3.14','c03-3.15']) {
  const s=get(id); let bad=0; for(let k=0;k<32;k++){ ['x0','y0','x1','y1','c0'].forEach((n,i)=>s.setInput(n,(k>>i)&1)); s.runToStable(); const a=(k&1)+((k>>1)&1)+(k>>4&1), c1=a>>1, b=(k>>2&1)+(k>>3&1)+c1;
    if(s.sig('s0.y')!==(a&1)||s.sig('o0.y')!==c1||s.sig('s1.y')!==(b&1)||s.sig('o1.y')!==(b>>1)) bad++; }
  console.log(id, '32가지', bad?'FAIL '+bad:'ok', ' c0 0→1 지연 c1,c2 =', delays(id,['o0.y','o1.y'],s=>{s.setInput('x0',1);s.setInput('x1',1);s.setInput('y0',0);s.setInput('y1',0);s.setInput('c0',0);},s=>s.setInput('c0',1)),
    ' x0 0→1 지연 c1,c2 =', delays(id,['o0.y','o1.y'],s=>{s.setInput('x0',0);s.setInput('y0',1);s.setInput('x1',1);s.setInput('y1',0);s.setInput('c0',0);},s=>s.setInput('x0',1))); }
for (const [id,o] of [['c03-3.16','o'],['c03-3.17','O']]) {
  const s=get(id); let bad=0; for(let k=0;k<512;k++){ const G=[0,1,2,3].map(i=>k>>i&1), P=[0,1,2,3].map(i=>k>>(4+i)&1), c0=k>>8&1;
    G.forEach((v,i)=>s.setInput('G'+i,v)); P.forEach((v,i)=>s.setInput('P'+i,v)); s.setInput('c0',c0); s.runToStable(); let c=c0;
    for(let i=0;i<4;i++){ c=G[i]|(P[i]&c); if(s.sig(o+i+'.y')!==c) bad++; } }
  console.log(id, '512가지', bad?'FAIL '+bad:'ok', ' c0 0→1 지연 c8..c32 =', delays(id,[0,1,2,3].map(i=>o+i+'.y'),s=>{[0,1,2,3].forEach(i=>{s.setInput('G'+i,0);s.setInput('P'+i,1);}); s.setInput('c0',0);},s=>s.setInput('c0',1))); }
{ const s=get('c03-3.35'); let bad=0; const pR=['A00.y','F10.s','F20.s','F30.s','F31.s','F32.s','F33.s','F33.co'];
  for(let m=0;m<16;m++) for(let q=0;q<16;q++){ setv(s,'m',4,m); setv(s,'q',4,q); s.runToStable(); if(rd(s,pR)!==m*q) bad++; }
  setv(s,'m',4,14); setv(s,'q',4,11); s.runToStable(); console.log('3.35 곱셈기 256가지', bad?'FAIL '+bad:'ok', ' 14×11 =', rd(s,pR)); }
{ const s=get('c03-3.41'); let bad=0; const sR=['F0.s','H1.s','H2.s','h3.y'];
  for(let c=0;c<2;c++) for(let x=0;x<10;x++) for(let y=0;y<10;y++){ setv(s,'x',4,x); setv(s,'y',4,y); s.setInput('cin',c); s.runToStable(); const t=x+y+c;
    if(s.sig('dor.y')!==(t>9?1:0)||rd(s,sR)!==t%10) bad++; }
  setv(s,'x',4,8); setv(s,'y',4,9); s.setInput('cin',0); s.runToStable(); console.log('3.41 BCD 200가지', bad?'FAIL '+bad:'ok', ' 8+9 → carry', s.sig('dor.y'), 'S', rd(s,sR)); }
{ const s=get('c03-gray'); let bad=0; for(let b=0;b<16;b++){ setv(s,'b',4,b); s.runToStable(); if(rd(s,['x0.y','x1.y','x2.y','b3'])!==(b^(b>>1))) bad++; } console.log('Gray 16가지', bad?'FAIL '+bad:'ok'); }
// ---- 04: 입력 조합을 모두 넣어 기대값과 비교 ----
function exh(id, ins, fn){ const s=get(id); let bad=0, first=''; const n=ins.length;
  for(let k=0;k<(1<<n);k++){ const v={}; ins.forEach((x,i)=>{ v[x]=(k>>i)&1; s.setInput(x,v[x]); }); s.runToStable();
    const exp=fn(v); for(const [r,e] of Object.entries(exp)) if(s.sig(r)!==e){ bad++; if(!first) first=`${JSON.stringify(v)} ${r}=${s.sig(r)} 기대 ${e}`; } }
  console.log(id, (1<<n)+'가지', bad?'FAIL '+bad+' '+first:'ok'); if(bad) fail++; }
const mj=(a,b,c)=>(a&b)|(a&c)|(b&c);
exh('c04-4.1',['s','w0','w1'],v=>{const f=v.s?v.w1:v.w0; return {'o.y':f,'n':f};});
const mux4=v=>v['w'+(v.s1*2+v.s0)];
exh('c04-4.2',['s0','s1','w0','w1','w2','w3'],v=>({'o.y':mux4(v)}));
exh('c04-4.3',['s0','s1','w0','w1','w2','w3'],v=>({'m2.y':mux4(v)}));
{ const s=get('c04-4.4'); let bad=0; for(let sel=0;sel<16;sel++) for(let pat=0;pat<4;pat++){ for(let n=0;n<16;n++) s.setInput('w'+n,(n*7+pat*5+n*n)%3===0?1:0);
  [0,1,2,3].forEach(j=>s.setInput('s'+j,(sel>>j)&1)); s.runToStable(); const want=((sel*7+pat*5+sel*sel)%3===0)?1:0; if(s.sig('M.y')!==want) bad++; }
  console.log('c04-4.4 64가지', bad?'FAIL '+bad:'ok'); if(bad) fail++; }
exh('c04-4.5',['s','x1','x2'],v=>({'m1.y':v.s?v.x2:v.x1,'m2.y':v.s?v.x1:v.x2}));
exh('c04-4.6',['w1','w2'],v=>({'m.y':v.w1^v.w2,'m2.y':v.w1^v.w2}));
exh('c04-4.7',['a','b','c'],v=>({'m8.y':mj(v.a,v.b,v.c),'m4.y':mj(v.a,v.b,v.c)}));
exh('c04-4.8',['w1','w2','w3'],v=>({'m2.y':v.w1^v.w2^v.w3}));
exh('c04-4.9',['w1','w2','w3'],v=>({'m.y':v.w1^v.w2^v.w3}));
exh('c04-4.10',['w1','w2','w3'],v=>({'m.y':mj(v.w1,v.w2,v.w3)}));
exh('c04-4.11',['w1','w2','w3'],v=>{const f=((1-v.w1)&(1-v.w3))|(v.w1&v.w2)|(v.w1&v.w3); return {'m.y':f,'mb.y':f};});
exh('c04-4.12',['w1','w2','w3'],v=>({'mC.y':mj(v.w1,v.w2,v.w3)}));
exh('c04-4.13',['w0','w1'],v=>{const o={}; for(let k=0;k<4;k++) o['a'+k+'.y']=(v.w1*2+v.w0)===k?1:0; return o;});
exh('c04-4.14',['w0','w1','En'],v=>{const o={}; for(let k=0;k<4;k++) o['a'+k+'.y']=v.En&&(v.w1*2+v.w0)===k?1:0; return o;});
exh('c04-4.15',['w0','w1','w2','En'],v=>{const o={}, c=v.w2*4+v.w1*2+v.w0; for(let k=0;k<8;k++) o[(k<4?'D0':'D1')+'.y'+(k%4)]=v.En&&c===k?1:0; return o;});
exh('c04-4.16',['w0','w1','w2','w3','En'],v=>{const o={}, c=v.w3*8+v.w2*4+v.w1*2+v.w0; for(let k=0;k<16;k++) o['D'+(k>>2)+'.y'+(k&3)]=v.En&&c===k?1:0; return o;});
exh('c04-4.17',['s0','s1','w0','w1','w2','w3'],v=>({'o.y':mux4(v)}));
exh('c04-p29',['x','y','z'],v=>{const t=v.x+v.y+v.z; return {'oc.y':t>>1,'os.y':t&1};});
{ const s=get('c04-4.19'); let bad=0; [0,1,2,3].forEach(k=>{ [0,1,2,3].forEach(j=>s.setInput('w'+j,j===k?1:0)); s.runToStable(); if(s.sig('o0.y')!==(k&1)||s.sig('o1.y')!==(k>>1)) bad++; });
  console.log('c04-4.19 one-hot 4가지', bad?'FAIL '+bad:'ok'); if(bad) fail++; }
exh('c04-4.20',['w0','w1','w2','w3'],v=>{ const hi=v.w3?3:v.w2?2:v.w1?1:v.w0?0:-1, o={'z.y':hi>=0?1:0}; if(hi>=0){ o['o1.y']=hi>>1; o['o0.y']=hi&1; } return o; });
exh('c04-4.21',['w0','w1','w2','w3'],v=>{ const n=v.w3*8+v.w2*4+v.w1*2+v.w0, o={}; 'abcdefg'.split('').forEach((c,k)=>o['h.'+c]=+SEG7[n][k]); return o; });
exh('c04-4.22',['a0','a1','a2','a3','b0','b1','b2','b3'],v=>{ const A=v.a3*8+v.a2*4+v.a1*2+v.a0, B=v.b3*8+v.b2*4+v.b1*2+v.b0; return {'eq.y':A===B?1:0,'gt.y':A>B?1:0,'lt.y':A<B?1:0}; });
// ---- 05 나머지 ----
function mget(id){ const s=get(id); s.auto=null; return s; }
function pulse(s, ck){ ck=ck||'Clock'; s.runToStable(); s.setInput(ck,1); s.runToStable(); s.setInput(ck,0); s.runToStable(); }
function chk(name, ok, info){ console.log(name, ok?'ok':'FAIL', info||''); if(!ok) fail++; }
{ const s=mget('c05-p8'); s.setInput('J',1); s.runToStable(); const a=s.sig('nB.y'); s.setInput('J',0); s.setInput('K',1); s.runToStable(); const b=s.sig('nB.y');
  s.setInput('J',1); const r=s.runToStable(); chk('p8 JK latch set/reset/진동', a===1&&b===0&&!r.stable, `set ${a} reset ${b} J=K=1 ${JSON.stringify(r)}`); }
{ const s=mget('c05-p12'); s.setInput('D',1); s.setInput('Clock',1); s.step(); s.step(); const x=s.sig('f.Q');
  const s2=mget('c05-p12'); s2.setInput('D',1); for(let i=0;i<3;i++) s2.step(); s2.setInput('Clock',1); s2.runToStable(); chk('p12 setup 위반 X / 정상 1', x===2 && s2.sig('f.Q')===1, `위반 ${str(x)} 정상 ${str(s2.sig('f.Q'))}`); }
{ const s=mget('c05-5.12'); s.setInput('D',1); s.setInput('Clock',1); s.runToStable(); const a=s.sig('q.y'); s.setInput('Clock',0); s.runToStable(); const b=s.sig('q.y');
  s.setInput('Clr',0); s.runToStable(); const c=s.sig('q.y'); s.setInput('Clr',1); s.setInput('D',0); s.setInput('Pre',0); s.runToStable(); const d=s.sig('q.y');
  chk('5.12 MS(하강 에지)+clear/preset', a===0&&b===1&&c===0&&d===1, `clk1 ${a} clk0 ${b} clr ${c} pre ${d}`); }
{ const s=mget('c05-5.13'); s.setInput('D',1); s.runToStable(); s.setInput('Clock',1); s.runToStable(); const a=s.sig('g5.y'), a2=s.sig('f2.Q');
  s.setInput('D',0); s.runToStable(); const b=s.sig('g5.y'); s.setInput('Clock',0); s.runToStable(); s.setInput('Clr',0); s.runToStable(); const c=s.sig('g5.y'), c2=s.sig('f2.Q');
  s.setInput('Clock',1); s.runToStable(); const c3=s.sig('f2.Q'); s.setInput('Clock',0); s.setInput('Clr',1); s.setInput('Pre',0); s.runToStable(); const d=s.sig('g5.y');
  chk('5.13 에지 FF + 비동기/동기 clear', a===1&&a2===1&&b===1&&c===0&&c2===1&&c3===0&&d===1, `↑ ${a}/${a2}, D변화 ${b}, clr ${c}/동기 ${c2}→↑ ${c3}, pre ${d}`); }
{ const s=mget('c05-p32'); s.setInput('S',1); pulse(s); const a=s.sig('sQ.y'); s.setInput('S',0); s.setInput('R',1); s.setInput('Clock',1); s.runToStable(); const b=s.sig('sQ.y'); s.setInput('Clock',0); s.runToStable(); s.setInput('R',0); pulse(s); const c=s.sig('sQ.y');
  chk('p32 SR FF set/reset/hold', a===1&&b===0&&c===0, `set ${a} reset ${b} hold ${c}`); }
{ const s=mget('c05-p36'); pulse(s); chk('p36 레지스터 1101 저장', rd(s,['f0.Q','f1.Q','f2.Q','f3.Q'])===13); }
{ const s=mget('c05-5.18'); const Q=()=>[3,2,1,0].map(i=>s.sig('f'+i+'.Q')).join(''); s.setInput('SL',1); pulse(s); const a=Q(); s.setInput('SL',0); s.setInput('SI',0); pulse(s); const b=Q(); pulse(s); const c=Q();
  chk('5.18 load/shift', a==='1101'&&b==='0110'&&c==='0011', `${a} ${b} ${c}`); }
{ const s=mget('c05-5.22'); const n=()=>rd(s,['f0.Q','f1.Q','f2.Q','f3.Q']); const o=[]; for(let i=0;i<5;i++){ pulse(s); o.push(n()); } s.setInput('En',0); pulse(s); o.push(n()); s.setInput('Clr',0); s.runToStable(); o.push(n());
  chk('5.22 세기/멈춤/clear', o.join(',')==='1,2,3,4,5,5,0', o.join(',')); }
{ const s=mget('c05-p51'); const o=[]; for(let i=0;i<9;i++){ pulse(s); o.push(rd(s,['tA.Q','tB.Q','tC.Q'])+'/'+rd(s,['dA.Q','dB.Q','dC.Q'])+'/'+rd(s,['dC.Q','dB.Q','dA.Q'])); }
  chk('p51 T판/D판/6.71', o.join(' ')==='1/1/4 2/2/2 3/3/6 4/4/1 5/5/5 6/6/3 7/7/7 0/0/0 1/1/4', o.join(' ')); }
for (const id of ['c05-5.23','c05-5.24']) { const s=mget(id); const n=()=>rd(s,['f0.Q','f1.Q','f2.Q','f3.Q']); const o=[];
  if(id==='c05-5.24'){ s.setInput('Ld',1); pulse(s); o.push(n()); s.setInput('Ld',0); }
  for(let i=0;i<8;i++){ pulse(s); o.push(n()); } chk(id+' 세기', o.join(',')===(id==='c05-5.24'?'9,10,11,12,13,14,15,0,1':'1,2,3,4,5,6,7,8'), o.join(',')); }
{ const s=mget('c05-5.23'); const n=()=>rd(s,['f0.Q','f1.Q','f2.Q','f3.Q']); for(let i=0;i<15;i++) pulse(s); s.runToStable(); chk('5.23 15에서 Z=1', n()===15&&s.sig('a4.y')===1); }
{ const s=mget('c05-5.27'); const v=()=>rd(s,['B1.Q0','B1.Q1','B1.Q2','B1.Q3'])*10+rd(s,['B0.Q0','B0.Q1','B0.Q2','B0.Q3']); let bad=0, prev=v();
  for(let i=0;i<205;i++){ pulse(s); const c=v(); if(c!==(prev+1)%100) bad++; prev=c; } s.setInput('Clear',1); pulse(s); chk('5.27 BCD 00~99 반복(205클럭) + Clear', bad===0&&v()===0, `틀린 전이 ${bad}`); }
{ const s=mget('c05-5.28'); const q=()=>[0,1,2,3].map(k=>s.sig('f'+k+'.Q')).join(''), t=()=>[0,1,2,3].map(k=>s.sig('dec.y'+k)).join(''); const o=[q()+'|'+t()];
  for(let i=0;i<5;i++){ pulse(s); o.push(q()+'|'+t()); } chk('5.28 ring (a)|(b)', o.join(' ')==='1000|1000 0100|0100 0010|0010 0001|0001 1000|1000 0100|0100', o.join(' ')); }
{ const s=mget('c05-5.29'); const q=()=>[0,1,2,3].map(k=>s.sig('f'+k+'.Q')).join(''); const o=[q()]; for(let i=0;i<8;i++){ pulse(s); o.push(q()); }
  chk('5.29 Johnson', o.join(' ')==='0000 1000 1100 1110 1111 0111 0011 0001 0000', o.join(' ')); }
{ const s=mget('c05-5.68'); s.setInput('D',1); s.runToStable(); pulse(s); chk('5.68 skew: 한 에지에 Q2(skew)=1, 정상=0', s.sig('f2.Q')===1&&s.sig('f3.Q')===0, `skew ${s.sig('f2.Q')} 정상 ${s.sig('f3.Q')}`); }
{ const ids=['c05-p8','c05-p12','c05-5.12','c05-5.13','c05-p32','c05-p36','c05-5.18','c05-5.22','c05-p51','c05-5.23','c05-5.24','c05-5.27','c05-5.28','c05-5.29','c05-5.68']; const bad=[];
  for(const id of ids){ const s=mget(id); for(let i=0;i<12;i++) s.step(); const xs=Object.entries(s.out).filter(([k,v])=>v===2).map(([k])=>k); if(!s.isStable()||xs.length) bad.push(id+(xs.length?' X:'+xs.slice(0,3).join(','):' 진동')); }
  chk('05 새 회로 15개 처음 상태: 안정, X 없음', bad.length===0, bad.join(' / ')); }
// ---- Copilot 검토 반영 확인 ----
{ const s=mget('c04-4.21'); s.setInput('w3',0); s.setInput('w2',0); s.setInput('w1',0); s.st.w0.v=2; s.settleZero(); s.computePending(); s.runToStable();
  const seg=c=>s.sig('h.'+c); chk('HEX7 000X: b=c=1, g=0, a=X', seg('b')===1&&seg('c')===1&&seg('g')===0&&seg('a')===2, 'abcdefg='+'abcdefg'.split('').map(c=>str(seg(c))).join('')); }
{ const s=mget('c04-4.15'); s.setInput('En',1); s.setInput('w2',0); s.setInput('w1',1); s.st.w0.v=2; s.settleZero(); s.computePending(); s.runToStable();
  const y=[0,1,2,3].map(k=>str(s.sig('D0.y'+k))).join('')+[0,1,2,3].map(k=>str(s.sig('D1.y'+k))).join(''); chk('DEC w2w1w0=01X: y2,y3만 X', y==='00XX0000', y); }
{ const s=mget('c05-p12'); s.setInput('D',0); for(let i=0;i<3;i++) s.step(); s.setInput('Clock',1); s.setInput('D',1); s.step(); chk('p12 Q=D(0)인 에지와 같은 때 D 변경 → hold 위반 X', s.sig('f.Q')===2, str(s.sig('f.Q'))); }
process.exit(fail);
