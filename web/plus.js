(()=>{
'use strict';
/* MoneyTrack Plus: cash forecast, loans ledger, pay cycle, compare, find and edit, net worth, planner. Loaded before app.js; uses window.__mtx() lazily. */
const M=()=>{const x=window.__mtx();return Object.assign({},x,{compact:(n,c,sg)=>x.compact(Math.abs(n)>=100?Math.round(n):n,c,sg).replace(/\.00$/,'')})};
const D1=864e5;
const day0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
const med=a=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y);const h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};
const sum=a=>a.reduce((x,y)=>x+y,0);
const cap=s=>s?s[0].toUpperCase()+s.slice(1).toLowerCase():s;
const dFmt=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const dFmtY=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const dom=(y,m,d)=>new Date(y,m,Math.min(d,new Date(y,m+1,0).getDate())).getTime();
const NOBASE=new Set(['SV','BP','DL','AD','TX']);
const daily=()=>{const {rc}=M();return !rc()};

/* ---------- income and cycle model ---------- */
function incClass(code,minFrac){const {P}=M();let L=P().txns.filter(t=>t.k==='i'&&t.c===code).sort((a,b)=>a.t-b.t);if(!L.length)return null;
 const base=med(L.slice(-12).map(t=>t.a));L=L.filter(t=>t.a>=base*minFrac);if(L.length<2)return null;
 const seen=new Set(),U=[];for(const t of L){const d=new Date(t.t),k=d.getFullYear()*12+d.getMonth();if(!seen.has(k)){seen.add(k);U.push(t)}}
 const rec=U.slice(-6);return{code,list:U,amt:med(rec.map(t=>t.a)),dom:Math.round(med(rec.map(t=>new Date(t.t).getDate()))),last:U[U.length-1]}}
function pxCyc(off){const {P,sd,rc}=M();off=off||0;if(rc())return null;const s=incClass('SB',.6);
 if(!s)return null;const now=Date.now(),td=sd(now);const dates=s.list.map(t=>sd(t.t)).filter(d=>d<=td);if(!dates.length)return null;
 const i=dates.length-1-off;if(i<0)return null;const from=dates[i];
 const to=off?dates[i+1]:(()=>{const f=new Date(from);let c=dom(f.getFullYear(),f.getMonth()+1,s.dom);if(c-from<18*D1)c=dom(f.getFullYear(),f.getMonth()+2,s.dom);return c})();
 return{from,to,len:Math.max(1,Math.round((to-from)/D1)),left:Math.max(1,Math.ceil((to-td)/D1)),day:Math.floor((td-from)/D1)+1}}
function upcoming(horizon){const {P,sd,cat,rc}=M();const now=Date.now(),td=sd(now),end=td+horizon*D1,out=[];
 if(rc())return out;
 for(const [code,label] of [['SB','Salary'],['AS','Allowance']]){const c=incClass(code,code==='SB'?.6:.5);if(!c)continue;
  for(let k=0;k<4;k++){const b=new Date(td);const d=dom(b.getFullYear(),b.getMonth()+k,c.dom);if(d<=td||d>end)continue;
   const dd=new Date(d);const got=P().txns.some(t=>t.k==='i'&&t.c===code&&t.t>=new Date(dd.getFullYear(),dd.getMonth(),1).getTime()&&t.t<new Date(dd.getFullYear(),dd.getMonth()+1,1).getTime()&&t.a>=c.amt*.5);
   if(got)continue;out.push({t:d,k:'i',a:c.amt,n:label+' (expected)',c:code})}}
 for(const r of P().rec||[]){for(let k=0;k<3;k++){const b=new Date(td);const d=dom(b.getFullYear(),b.getMonth()+k,r.day)+9*36e5;if(d<=now||d>end)continue;
  out.push({t:day0(d),k:r.k,a:r.a,n:r.m||cat(r.c).name,c:r.c,rec:1})}}
 return out.sort((a,b)=>a.t-b.t)}
function baseline(){const {P,isSpend,sd}=M();const td=sd(Date.now()),from=td-89*D1;const by=Array(7).fill(0),cnt=Array(7).fill(0),dayTot={};
 for(const t of P().txns){if(t.t<from||t.t>=td+D1||!isSpend(t)||NOBASE.has(t.c))continue;const k=sd(t.t);dayTot[k]=(dayTot[k]||0)+t.a}
 const vals=[];for(let d=from;d<td;d+=D1){const v=dayTot[d]||0;const w=new Date(d).getDay();by[w]+=v;cnt[w]++;vals.push(v)}
 const mean=sum(vals)/Math.max(1,vals.length),sd2=Math.sqrt(sum(vals.map(v=>(v-mean)**2))/Math.max(1,vals.length-1));
 const wk=by.map((v,i)=>cnt[i]?v/cnt[i]:mean);return{mean,sd:sd2,wk}}
function walletsBal(){const {BAL,VW,cur}=M();const b=BAL();return sum(VW().filter(w=>w.cur===cur()).map(w=>b[w.id]))}
function todayNet(){const {P,isSpend,isEarn,sd}=M();const td=sd(Date.now());let n=0;for(const t of P().txns){if(t.t<td||t.t>=td+D1)continue;if(t.k==='e')n-=t.a;else if(t.k==='i')n+=t.a}return n}
function spentToday(){const {P,isSpend,sd}=M();const td=sd(Date.now());return sum(P().txns.filter(t=>t.t>=td&&t.t<td+D1&&isSpend(t)&&!NOBASE.has(t.c)).map(t=>t.a))}
function safe(){const bal=walletsBal(),up=upcoming(45),bl=baseline(),td=day0(Date.now());
 const nextInc=up.find(u=>u.k==='i'&&u.a>=300);const cyc=pxCyc();const nextT=nextInc?nextInc.t:(cyc?cyc.to:td+30*D1);
 const left=Math.max(1,Math.ceil((nextT-td)/D1));
 const bills=sum(up.filter(u=>u.k==='e'&&u.t<nextT).map(u=>u.a));const opening=bal-todayNet();
 const allowance=Math.max(0,(opening-bills)/left);const sp=spentToday();
 return{bal,bills,left,nextT,nextInc,allowance,sp,remain:allowance-sp,avg:bl.mean,runway:bl.mean>0?Math.max(0,(bal-bills)/bl.mean):99,opening}}
function forecast(H,perDay){const bl=baseline(),up=upcoming(H+1),td=day0(Date.now());let b=walletsBal();const mid=[b],lo=[b],hi=[b];let v=0;const ev=[];
 for(let i=1;i<=H;i++){const d=td+i*D1,w=new Date(d).getDay();const exp=perDay!=null?perDay:bl.wk[w];b-=exp;
  for(const u of up){if(u.t===d){b+=u.k==='i'?u.a:-u.a;ev.push({i,u})}}
  v=bl.sd*Math.sqrt(i)*.8;mid.push(b);lo.push(b-v);hi.push(b+v)}
 let min=Infinity,mi=0;mid.forEach((x,i)=>{if(x<min){min=x;mi=i}});const short=mid.findIndex(x=>x<0);
 return{mid,lo,hi,ev,min,mi,short,bl,td}}

/* ---------- loans ledger ---------- */
const STOP=/\b(loan|loans|from|repayment|repay|repaid|payback|pay|paid|payment|received|deposit|final|house|misc|to|for|of|the|and|back|owed|my|part|balance|installment|borrowed|money|me|1)\b|[0-9&()#.,?'"+\-:!]+/gi;
function lkey(m){const w=String(m||'').replace(STOP,' ').trim().split(/\s+/).filter(Boolean);return w.length?cap(w[0]):''}
const OWN=/^(savings|investment|rent|stanbic|hollard|prudential|fd|bank|emergency|school|world|annual|final|trust)$/i;
function ledger(){const {P,rc}=M();if(rc())return null;const L={};const un=[];
 const ent=P().txns.filter(t=>(t.k==='i'&&t.c==='LR')||(t.k==='e'&&t.c==='DL')).sort((a,b)=>a.t-b.t);
 for(const t of ent){let k=lkey(t.m);const borrow=t.k==='i';if(borrow&&!/loan|borrow|owed|credit|advance/i.test(t.m||''))k='Other';
  if(!k&&borrow)k='Other';
  if(!k){un.push(t);continue}
  const o=L[k]||(L[k]={k,b:0,r:0,n:0,last:0,first:0,ent:[]});o[borrow?'b':'r']+=t.a;o.n++;o.last=Math.max(o.last,t.t);o.first=o.first||t.t;o.ent.push(t)}
 // repayments with no name: apply oldest first
 let unT=0;for(const t of un){unT+=t.a;let rem=t.a;const order=Object.values(L).filter(o=>o.b-o.r>.005).sort((a,b)=>a.first-b.first);
  for(const o of order){if(rem<=0)break;const take=Math.min(rem,o.b-o.r);o.r+=take;rem-=take;o.ent.push({...t,a:take,m:(t.m||'Repayment')+' (applied)',t:t.t,k:'e',c:'DL'});o.last=Math.max(o.last,t.t)}}
 const now=Date.now(),from=now-90*D1;
 const rows=Object.values(L).map(o=>{const left=Math.max(0,Math.round((o.b-o.r)*100)/100);const rec=sum(o.ent.filter(t=>t.k==='e'&&t.t>=from).map(t=>t.a))/3;
  const open=o.ent.filter(t=>t.k==='i').sort((a,b)=>a.t-b.t);return{...o,left,own:OWN.test(o.k),rate:rec,age:left>0&&open.length?Math.floor((now-open[open.length-1].t)/D1):0,paid:left<=0.005}});
 const act=rows.filter(r=>!r.paid).sort((a,b)=>b.left-a.left),done=rows.filter(r=>r.paid).sort((a,b)=>b.last-a.last);
 return{act,done,people:sum(act.filter(r=>!r.own).map(r=>r.left)),pots:sum(act.filter(r=>r.own).map(r=>r.left)),total:sum(act.map(r=>r.left)),borrowed:sum(rows.map(r=>r.b)),repaid:sum(rows.map(r=>r.r))}}

/* ---------- small ui helpers ---------- */
const back=(to)=>`<button class="chip pxback" data-act="tab" data-v="${to||'today'}">${M().ico('back',14)} ${to==='settings'?'Settings':'Today'}</button>`;
const stat=(l,v,c)=>`<div><span>${l}</span><b class="${c||''}">${v}</b></div>`;
function ringSvg(f,col,id){const C=2*Math.PI*52,ff=Math.max(0,Math.min(1,f));return`<svg class="pxring" viewBox="0 0 120 120"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col[0]}"/><stop offset="1" stop-color="${col[1]}"/></linearGradient></defs><circle cx="60" cy="60" r="52" class="pxt"/><circle cx="60" cy="60" r="52" class="pxf" transform="rotate(-90 60 60)" stroke="url(#${id})" style="stroke-dasharray:${C.toFixed(1)};--to:${(C*(1-ff)).toFixed(1)}"/></svg>`}
function chartSvg(F,o){o=o||{};const W=320,Hh=150,pd=8,n=F.mid.length;const all=[...F.lo,...F.hi,0];const mx=Math.max(...all),mn=Math.min(...all);const r=(mx-mn)||1;
 const X=i=>pd+i/(n-1)*(W-2*pd),Y=v=>pd+(1-(v-mn)/r)*(Hh-2*pd);const pt=a=>a.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join('');
 const band=pt(F.hi)+F.lo.map((v,i)=>'L'+X(n-1-i).toFixed(1)+' '+Y(F.lo[n-1-i]).toFixed(1)).join('')+'Z';
 const zero=mn<0&&mx>0?`<line x1="${pd}" x2="${W-pd}" y1="${Y(0)}" y2="${Y(0)}" class="pxz"/>`:'';
 const evs=F.ev.map(e=>`<circle cx="${X(e.i).toFixed(1)}" cy="${Y(F.mid[e.i]).toFixed(1)}" r="4" class="${e.u.k==='i'?'pxei':'pxee'}"/>`).join('');
 const minp=F.min<F.mid[0]?`<circle cx="${X(F.mi)}" cy="${Y(F.min)}" r="5" class="pxmin"/>`:'';
 const id='pxg'+Math.random().toString(36).slice(2,6);
 return`<svg class="pxchart" viewBox="0 0 ${W} ${Hh}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--a1)" stop-opacity=".35"/><stop offset="1" stop-color="var(--a1)" stop-opacity="0"/></linearGradient></defs>${zero}<path d="${band}" class="pxband"/><path d="${pt(F.mid)}" class="pxline" pathLength="1"/>${evs}${minp}</svg>`}

/* ---------- Today cards ---------- */
function cash(){if(!daily())return'';const {card,money,compact,ico,P}=M();if(P().txns.length<20)return'';const s=safe();const f=s.allowance>0?s.sp/s.allowance:(s.sp>0?1.2:0);
 const over=s.remain<0,col=over?['#ff6b72','#f97316']:f>.75?['#f59e0b','#f97316']:['#34d399','#06b6d4'];
 const txt=over?`You are ${compact(-s.remain)} over today's safe amount.`:s.allowance<=0?'Your balance is already committed until payday.':`${compact(s.remain)} left of today's safe amount.`;
 return`<button class="g card rise pxcash" style="--i:2" data-act="tab" data-v="cash"><div class="pxrw"><div class="pxrg">${ringSvg(f,col,'pxr1')}<div class="pxmid"><small>Safe today</small><b data-cu="${Math.max(0,s.remain)}" data-mode="compact" data-cur="${M().cur()}">${compact(Math.round(Math.max(0,s.remain)))}</b></div></div><div class="pxtx"><b>${txt}</b><span>${s.left} ${s.left===1?'day':'days'} to ${s.nextInc?s.nextInc.n.replace(' (expected)','').toLowerCase():'next income'}, about ${dFmt(s.nextT)}.</span><span class="pxrun">${s.runway>=99?'':`Balance covers ~${Math.floor(s.runway)} days at your usual pace`}</span></div></div></button>`}
function tools(){const {ico,card,P}=M();const L=ledger();const cyc=pxCyc();
 const T=[['cash','bolt','#f59e0b','Cash','Safe to spend'],['loans','swap','#ef4444','Loans',L&&L.total>0?'Owe '+M().compact(L.total):'Who you owe'],['compare','chart','#6366f1','Compare','Year in review'],['find','search','#06b6d4','Find and edit','Bulk changes'],['worth','bank','#10b981','Net worth','All profiles'],['planner','target','#ec4899','Planner','Big purchases']];
 return card('Money tools',`<div class="stiles">${T.map(([v,i,c,t,s])=>`<button class="stile" data-act="tab" data-v="${v}" style="--c:${c}"><i>${ico(i,20)}</i><b>${t}</b><span>${s}</span></button>`).join('')}</div>`,{i:4})}
function settings(){const {SG,SR,S,rc,ico}=M();if(rc())return'';const cyc=pxCyc();const on=S().set.cyc==='pay';
 return SG('Pay cycle',`<div class="sblk"><div class="lbl"><span>Count my month from</span></div><div class="seg">${[['cal','1st of month'],['pay','Payday']].map(([k,v])=>`<button class="${(on?'pay':'cal')===k?'on':''}" data-act="pxcyc" data-v="${k}" ${k==='pay'&&!cyc?'disabled':''}>${v}</button>`).join('')}</div><p class="sm" style="margin-top:10px;line-height:1.45">${cyc?`Your pay usually lands around the ${ordinal(incClass('SB',.6).dom)}. With Payday on, budgets, Today and Insights run from each pay date to the next.`:'Log a few salary entries (category Salary) to unlock this.'}</p></div>`,2)}
const ordinal=n=>n+(['th','st','nd','rd'][((n%100)-20)%10]||['th','st','nd','rd'][n%100]||'th');

/* ---------- Cash screen ---------- */
let CASHD=null;
function vCash(){const {ttl,card,money,compact,ico,cur}=M();if(!daily())return ttl('Not for savings profiles','Cash')+card('','<p class="sm">Cash planning needs a daily spending profile.</p>',{i:1});
 const s=safe(),bl=baseline(),per=CASHD!=null?CASHD:Math.round(bl.mean);const F=forecast(30,per),up=upcoming(30);
 const f=s.allowance>0?s.sp/s.allowance:(s.sp>0?1.2:0),over=s.remain<0;const col=over?['#ff6b72','#f97316']:f>.75?['#f59e0b','#f97316']:['#34d399','#06b6d4'];
 const risk=F.short>=0?`At this pace you run out of money on <b>${dFmt(F.td+F.short*D1)}</b>, ${F.short} ${F.short===1?'day':'days'} from now.`:`At this pace your lowest point is <b>${money(Math.round(F.min))}</b> on ${dFmt(F.td+F.mi*D1)}.`;
 const endB=F.mid[F.mid.length-1];
 return back()+M().ttl('Plan the next 30 days','Cash')+
 `<section class="g card hero2 rise pxhero" style="--i:1;--fc:${col[0]}"><div class="pxrw"><div class="pxrg big">${ringSvg(f,col,'pxr2')}<div class="pxmid"><small>Safe to spend today</small><b data-cu="${Math.max(0,s.remain)}" data-mode="compact" data-cur="${cur()}">${compact(Math.max(0,s.remain))}</b></div></div></div>
  <p class="pxsay">${over?`You have spent ${money(s.sp)} today, ${money(-s.remain)} over the safe amount of ${money(s.allowance)}.`:`You can spend about <b>${money(s.allowance)}</b> a day until ${dFmt(s.nextT)}. You have used ${money(s.sp)} so far today.`}</p>
  <div class="pxst">${stat('Balance',compact(s.bal))}${stat('Bills due',compact(s.bills))}${stat('Days to pay',s.left)}</div></section>`+
 card('Next 30 days',`<div class="pxchartw">${chartSvg(F)}</div><div class="pxleg"><span><i class="l"></i>Expected</span><span><i class="b"></i>Range</span><span><i class="ei"></i>Income</span><span><i class="ee"></i>Bill</span></div>
  <p class="sm" style="margin:10px 0 4px;line-height:1.5">${risk} Balance in 30 days: <b>${money(Math.round(endB))}</b>.</p>
  <div class="lbl" style="margin-top:14px"><span>If I spend per day</span><b id="pxv">${money(per)}</b></div><input type="range" id="pxsl" class="pxsl" min="0" max="${Math.max(600,Math.round(bl.mean*3))}" step="5" value="${per}"><div class="pxsa"><button class="chip" data-act="pxper" data-v="${Math.round(bl.mean)}">My usual ${compact(bl.mean)}</button><button class="chip" data-act="pxper" data-v="${Math.max(0,Math.round(bl.mean*.8))}">Save 20%</button><button class="chip" data-act="pxper" data-v="${Math.round(s.allowance)}">Safe amount</button></div>`,{i:2})+
 card('Coming up',up.length?up.slice(0,9).map(u=>`<div class="row pxup"><div class="tile" style="--c:${u.k==='i'?'var(--inc)':'var(--exp)'};width:40px;height:40px;border-radius:14px;font-size:12px">${ico(u.k==='i'?'down':'up',16)}</div><div class="m"><b>${M().esc(u.n)}</b><span>${dFmt(u.t)} · in ${Math.max(0,Math.round((u.t-F.td)/D1))} days</span></div><div class="r ${u.k==='i'?'inc':''}">${money(u.k==='e'?-u.a:u.a,undefined,true)}</div></div>`).join(''):'<p class="sm" style="line-height:1.5">Nothing scheduled. Add repeating bills in Settings and your salary pattern is picked up automatically.</p>',{i:3})+
 card('How this works',`<p class="sm" style="line-height:1.55">Safe to spend is your balance minus bills due before your next income, shared over the days until it arrives. The forecast uses your own spending pattern for each weekday from the last 90 days and your usual salary and allowance dates. Savings moves and big purchases are left out, so plan those yourself. These are estimates.</p>`,{i:4})}
function bindCash(root){const sl=root.querySelector('#pxsl');if(!sl)return;sl.addEventListener('input',()=>{CASHD=+sl.value;const {money}=M();const F=forecast(30,CASHD);root.querySelector('#pxv').textContent=money(CASHD);root.querySelector('.pxchartw').innerHTML=chartSvg(F)})}

/* ---------- Loans screen ---------- */
function vLoans(){const {ttl,card,money,compact,ico,esc,rc}=M();if(rc())return ttl('Daily profiles only','Loans')+card('','<p class="sm">The loans ledger reads Loan Received and Debt and Loans entries.</p>',{i:1});
 const L=ledger();if(!L||(!L.act.length&&!L.done.length))return back()+ttl('From your own entries','Loans')+card('','<div class="empty"><h2>No loans yet</h2><p>Log borrowing as Loans Received and paying back as Debt and Loans. Put the lender in the note, like Mummy Loan or Rent Loan Repayment, and this page groups them for you.</p></div>',{i:1});
 const card1=r=>{const f=r.b?Math.min(1,r.r/r.b):0;const eta=r.rate>0&&r.left>0?Math.ceil(r.left/r.rate):0;const ed=eta?new Date(Date.now()+eta*30*D1):null;
  return`<button class="g card rise pxloan" style="--i:2" data-act="pxloan" data-v="${esc(r.k)}"><div class="pxlh"><div class="tile" style="--c:${r.own?'#6366f1':'#ef4444'};width:44px;height:44px;border-radius:15px">${esc(r.k.slice(0,2).toUpperCase())}</div><div class="m"><b>${esc(r.k)}</b><span>${r.own?'From your own pot':'From a person'} · ${r.n} entries${r.paid?'':`, last ${dFmt(r.last)}`}</span></div><div class="r ${r.paid?'inc':'exp'}">${r.paid?'Settled':money(r.left)}</div></div><div class="pxbar"><i style="--w:${(f*100).toFixed(1)}%"></i></div><div class="pxls"><span>Borrowed ${compact(r.b)}</span><span>Repaid ${compact(r.r)}</span>${ed?`<span>Clear by ~${ed.toLocaleDateString('en-GB',{month:'short',year:'numeric'})}</span>`:''}</div></button>`};
 return back()+ttl('Built from your entries','Loans')+
 `<section class="g card rise hsum pxhero" style="--i:1"><div class="hs3"><div><span>You owe</span><b class="exp">${compact(L.total)}</b></div><div><span>To people</span><b>${compact(L.people)}</b></div><div><span>To your pots</span><b>${compact(L.pots)}</b></div></div><p class="sm" style="line-height:1.5">Grouped by the name in your notes. Repayments with no name are applied to the oldest loan first. These figures are estimates and never change your balances.</p></section>`+
 (L.act.length?L.act.map(card1).join(''):'')+
 (L.done.length?`<div class="lbl rise" style="margin:6px 4px 10px"><span>Settled</span></div>`+L.done.slice(0,8).map(card1).join(''):'')}
function openLoan(k){const {sheet,esc,money,P}=M();const L=ledger();const r=[...L.act,...L.done].find(x=>x.k===k);if(!r)return;
 const rows=r.ent.slice().sort((a,b)=>b.t-a.t).slice(0,40).map(t=>`<div class="row"><div class="m"><b>${esc(t.m||(t.k==='i'?'Borrowed':'Repayment'))}</b><span>${dFmtY(t.t)}</span></div><div class="r ${t.k==='i'?'exp':'inc'}">${t.k==='i'?'+':'-'}${money(t.a).replace('-','')}</div></div>`).join('');
 sheet(`<h2>${esc(r.k)}</h2><div class="pxst" style="margin-bottom:14px">${stat('Borrowed',M().compact(r.b))}${stat('Repaid',M().compact(r.r))}${stat('Left',M().compact(r.left),r.left?'exp':'inc')}</div>${rows}<div class="pad"></div>`)}

/* ---------- Compare and year review ---------- */
let CMP={m:'cyc',y:new Date().getFullYear()};
function vCompare(){const {ttl,card,money,compact,ico,esc,cat,COLORS,analyze,P,MONTHS,hbars,donutHtml,barsHtml,cur}=M();if(!daily())return ttl('Daily profiles only','Compare')+card('','<p class="sm">Compare needs a daily spending profile.</p>',{i:1});
 const cyc=pxCyc(),now=new Date(),td=day0(now);let cr,pr,lab,plab;
 if(CMP.m==='cyc'&&cyc){const p=pxCyc(1);cr={from:cyc.from,to:td+D1};pr=p?{from:p.from,to:Math.min(p.to,p.from+(td+D1-cyc.from))}:null;lab='This pay cycle';plab='last cycle at this point'}
 else{if(CMP.m==='cyc')CMP.m='mon';if(CMP.m==='mon'){const a=new Date(now.getFullYear(),now.getMonth(),1).getTime(),pa=new Date(now.getFullYear(),now.getMonth()-1,1).getTime();cr={from:a,to:td+D1};pr={from:pa,to:pa+(td+D1-a)};lab='This month';plab='last month at this point'}
  else{const a=new Date(now.getFullYear(),0,1).getTime(),pa=new Date(now.getFullYear()-1,0,1).getTime();cr={from:a,to:td+D1};pr={from:pa,to:pa+(td+D1-a)};lab='This year';plab='last year at this point'}}
 const A=analyze(cr.from,cr.to),B=pr?analyze(pr.from,pr.to):null;
 const keys=new Set([...A.cats.map(c=>c.k),...(B?B.cats.map(c=>c.k):[])]);const am=Object.fromEntries(A.cats.map(c=>[c.k,c.v])),bm=B?Object.fromEntries(B.cats.map(c=>[c.k,c.v])):{};
 const rows=[...keys].map(k=>({k,a:am[k]||0,b:bm[k]||0})).map(r=>({...r,d:r.a-r.b})).sort((x,y)=>Math.abs(y.d)-Math.abs(x.d)).slice(0,8);const mx=Math.max(1,...rows.map(r=>Math.max(r.a,r.b)));
 const dTot=B&&B.spent?(A.spent-B.spent)/B.spent*100:null;const up=rows.filter(r=>r.d>0)[0],dn=rows.filter(r=>r.d<0)[0];
 const say=[];if(dTot!=null)say.push(`You have spent <b>${Math.abs(dTot).toFixed(0)}% ${dTot>0?'more':'less'}</b> than ${plab}.`);if(up&&up.d>0)say.push(`<b>${esc(cat(up.k).name)}</b> went up the most, by ${money(up.d)}.`);if(dn)say.push(`<b>${esc(cat(dn.k).name)}</b> came down by ${money(-dn.d)}.`);
 if(A.smallPct>45)say.push(`${Math.round(A.smallPct)}% of your spending entries are under GH₵100. Small amounts add up.`);
 const seg=`<div class="seg rise" style="margin-bottom:14px;--i:1">${[...(cyc?[['cyc','Pay cycle']]:[]),['mon','Month'],['yr','Year']].map(([k,v])=>`<button class="${CMP.m===k?'on':''}" data-act="pxcmp" data-v="${k}">${v}</button>`).join('')}</div>`;
 const bar=r=>`<div class="pxcr"><div class="pxcn"><span>${esc(cat(r.k).name)}</span><b class="${r.d>0?'exp':'inc'}">${r.d>0?'▲':'▼'} ${compact(Math.abs(r.d))}</b></div><div class="pxdb"><i class="p" style="--w:${(r.b/mx*100).toFixed(1)}%"></i></div><div class="pxdb"><i class="n" style="--w:${(r.a/mx*100).toFixed(1)}%;--c:${COLORS[r.k]||'var(--a1)'}"></i></div></div>`;
 const yrs=[...new Set(P().txns.map(t=>new Date(t.t).getFullYear()))].sort();if(!yrs.includes(CMP.y))CMP.y=yrs[yrs.length-1];
 return back()+ttl('How this period stacks up','Compare')+seg+
 `<section class="g card rise" style="--i:2"><div class="lbl"><span class="t">${lab}</span></div><div class="pxst">${stat('Spent',compact(A.spent))}${stat('Earned',compact(A.earned))}${stat(dTot==null?'Change':'vs before',dTot==null?'-':(dTot>0?'+':'')+dTot.toFixed(0)+'%',dTot==null?'':dTot>0?'exp':'inc')}</div>${say.length?`<div class="pxsayl">${say.map(x=>`<p>${x}</p>`).join('')}</div>`:''}</section>`+
 card('By category <span class="sm">pale: before, bold: now</span>',rows.length?rows.map(bar).join(''):'<p class="sm">Nothing to compare yet.</p>',{i:3})+
 yearReview(yrs)}
function yearReview(yrs){const {card,money,compact,esc,cat,COLORS,analyze,MONTHS,hbars,donutHtml,barsHtml,P,cur}=M();const y=CMP.y;const a=new Date(y,0,1).getTime(),b=new Date(y+1,0,1).getTime();const A=analyze(a,b);
 const tx=P().txns.filter(t=>t.t>=a&&t.t<b);const dl=sum(tx.filter(t=>t.k==='e'&&t.c==='DL').map(t=>t.a)),sv=A.saved,lr=A.borrowed;
 const mon=Array.from({length:12},(_,i)=>analyze(new Date(y,i,1).getTime(),new Date(y,i+1,1).getTime()));
 const best=mon.map((m,i)=>({i,v:m.earned-m.spent})).sort((p,q)=>q.v-p.v)[0];const busy=mon.map((m,i)=>({i,v:m.spent})).sort((p,q)=>q.v-p.v)[0];
 const top=A.cats.slice(0,6);const tm=top.length?top[0].v:1;const wd=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];const bw=A.wd.indexOf(Math.max(...A.wd));
 const items=mon.map((m,i)=>({l:MONTHS[i].slice(0,1),vals:[m.earned,m.spent],cols:['var(--inc)','var(--exp)'],hi:false}));
 const chips=yrs.map(v=>`<button class="chip ${v===y?'on':''}" data-act="pxyear" data-v="${v}">${v}</button>`).join('');
 return`<div class="lbl rise" style="margin:6px 4px 10px"><span>Year in review</span></div><div class="chips rise" style="margin-bottom:12px">${chips}</div>`+
 card('Your '+y,`<div class="pxst">${stat('Earned',compact(A.earned),'inc')}${stat('Spent',compact(A.spent),'exp')}${stat('Saved',compact(sv))}</div><div class="pxst" style="margin-top:8px">${stat('Borrowed',compact(lr))}${stat('Repaid',compact(dl))}${stat('Entries',tx.length.toLocaleString())}</div>`,{i:5})+
 card('Month by month',barsHtml(items,{h:130,w:12}),{i:6})+
 card('Highlights',`<div class="pxhl"><p>Best month: <b>${M().MONTHS[best.i]}</b>, ${money(best.v)} kept after spending.</p><p>Heaviest spending: <b>${M().MONTHS[busy.i]}</b>, ${money(busy.v)}.</p>${A.biggest?`<p>Biggest single expense: <b>${esc(A.biggest.m||cat(A.biggest.c).name)}</b>, ${money(A.biggest.a)}.</p>`:''}<p>You spend most on <b>${wd[bw]}days</b>.</p><p>${A.nospend} no-spend days.</p></div>`,{i:7})+
 card('Where it went',top.length?hbars(top.map(x=>({code:x.k,name:cat(x.k).name,v:x.v,c:COLORS[x.k]||'#8e8e93',val:compact(x.v)})),tm):'<p class="sm">No spending this year.</p>',{i:8})}

/* ---------- Find and edit ---------- */
let FD={q:'',k:'all',c:'',w:'',min:'',max:'',r:'all',sel:new Set()};
function fdList(){const {P,sd}=M();const q=FD.q.trim().toLowerCase();const now=new Date();let from=0;
 if(FD.r==='30')from=sd(now)-29*D1;else if(FD.r==='y')from=new Date(now.getFullYear(),0,1).getTime();
 const min=parseFloat(FD.min),max=parseFloat(FD.max);const ly=FD.r==='ly'?[new Date(now.getFullYear()-1,0,1).getTime(),new Date(now.getFullYear(),0,1).getTime()]:null;
 return P().txns.filter(t=>{if(t.k==='t')return false;if(FD.k!=='all'&&t.k!==FD.k)return false;if(FD.c&&t.c!==FD.c)return false;if(FD.w&&t.w!==FD.w)return false;
  if(ly?!(t.t>=ly[0]&&t.t<ly[1]):t.t<from)return false;if(!isNaN(min)&&t.a<min)return false;if(!isNaN(max)&&t.a>max)return false;
  if(q){const h=((t.m||'')+' '+M().cat(t.c).name+' '+t.a).toLowerCase();if(!h.includes(q))return false}return true}).sort((a,b)=>b.t-a.t)}
function fdRows(L){const {esc,cat,money,COLORS}=M();return L.slice(0,150).map(t=>{const on=FD.sel.has(t.id);return`<label class="pxfr ${on?'on':''}"><input type="checkbox" data-id="${t.id}" ${on?'checked':''}><i class="pxck"></i><div class="m"><b>${esc(t.m||cat(t.c).name)}</b><span>${esc(cat(t.c).name)} · ${dFmtY(t.t)}</span></div><div class="r ${t.k==='i'?'inc':''}">${money(t.k==='e'?-t.a:t.a,undefined,true)}</div></label>`}).join('')}
function fdHead(L){const {money}=M();const e=sum(L.filter(t=>t.k==='e').map(t=>t.a)),i=sum(L.filter(t=>t.k==='i').map(t=>t.a));return`<b>${L.length.toLocaleString()}</b> ${L.length===1?'entry':'entries'} · out ${money(e)} · in ${money(i)}`}
function fdBar(){const n=FD.sel.size;return n?`<div class="pxbulk g"><b>${n} selected</b><button data-act="pxbcat">Category</button><button data-act="pxbmemo">Rename</button><button data-act="pxbw">Wallet</button><button class="d" data-act="pxbdel">Delete</button></div>`:''}
function vFind(){const {ttl,ico,P,cat,esc,WM}=M();const cs=P().cats.filter(c=>c.code!=='TX'&&c.code!=='AD');const L=fdList();
 const chips=(arr,cur,a)=>arr.map(([v,l])=>`<button class="chip ${String(cur)===String(v)?'on':''}" data-act="${a}" data-v="${v}">${l}</button>`).join('');
 return back()+ttl('Search every entry, fix many at once','Find and edit')+
 `<div class="hbar rise" style="--i:1"><div class="search">${ico('search',18)}<input class="field" id="pxq" placeholder="Search notes, categories, amounts" value="${esc(FD.q)}"></div></div>
  <div class="chips rise" style="--i:2;margin-bottom:8px;flex-wrap:wrap;overflow:visible">${chips([['all','All'],['e','Expenses'],['i','Income']],FD.k,'pxfk')}<span class="pxsp"></span>${chips([['all','All time'],['30','30 days'],['y','This year'],['ly','Last year']],FD.r,'pxfr')}</div>
  <div class="pxfl rise" style="--i:3"><select class="field" id="pxc"><option value="">Any category</option>${cs.map(c=>`<option value="${esc(c.code)}" ${FD.c===c.code?'selected':''}>${esc(c.name)}</option>`).join('')}</select><select class="field" id="pxw"><option value="">Any wallet</option>${P().wallets.map(w=>`<option value="${w.id}" ${FD.w===w.id?'selected':''}>${esc(w.name)}</option>`).join('')}</select><input class="field" id="pxmin" inputmode="decimal" placeholder="Min" value="${esc(FD.min)}"><input class="field" id="pxmax" inputmode="decimal" placeholder="Max" value="${esc(FD.max)}"></div>
  <section class="g card pxres rise" style="--i:4"><div class="lbl"><span id="pxsum">${fdHead(L)}</span><b data-act="pxsall">${FD.sel.size?'Clear':'Select all'}</b></div><div id="pxfl">${fdRows(L)||'<p class="sm">Nothing matches.</p>'}</div>${L.length>150?`<p class="sm" style="margin-top:8px">Showing the first 150. Narrow the search to see more.</p>`:''}</section><div id="pxbk">${fdBar()}</div>`}
function fdUpdate(){const L=fdList();const a=document.querySelector('#pxfl'),s=document.querySelector('#pxsum');if(!a)return;a.innerHTML=fdRows(L)||'<p class="sm">Nothing matches.</p>';s.innerHTML=fdHead(L);
 const b=document.querySelector('#pxbk');if(b)b.innerHTML=fdBar();const sa=document.querySelector('[data-act=pxsall]');if(sa)sa.textContent=FD.sel.size?'Clear':'Select all'}
function bulkApply(fn,msg){const {P,dirty,render,toast}=M();const ids=[...FD.sel];const keep=P().txns.map(t=>({...t}));const n=ids.length;fn(ids);dirty();FD.sel.clear();M().closeSheet();render();
 toast(msg.replace('#',n),()=>{P().txns=keep;dirty();render()})}
function bulkCat(){const {P,sheet,esc,COLORS,cat}=M();const sel=P().txns.filter(t=>FD.sel.has(t.id));const kinds=new Set(sel.map(t=>t.k));if(kinds.size>1){M().toast('Select only expenses or only income');return}
 const inc=sel[0].k==='i';const cs=P().cats.filter(c=>c.inc===inc&&c.code!=='TX'&&c.code!=='AD');
 sheet(`<h2>Move ${sel.length} to</h2><div class="cg">${cs.map(c=>`<button class="o" data-pxcat="${esc(c.code)}" style="--c:${COLORS[c.code]||'#8e8e93'}"><i>${esc(c.code)}</i><span>${esc(c.name)}</span></button>`).join('')}</div><div class="pad"></div>`,sh=>sh.addEventListener('click',e=>{const b=e.target.closest('[data-pxcat]');if(!b)return;const code=b.dataset.pxcat;bulkApply(ids=>{P().txns.forEach(t=>{if(ids.includes(t.id))t.c=code})},'# entries moved')}))}
function bulkMemo(){const {P,sheet}=M();sheet(`<h2>Rename ${FD.sel.size} entries</h2><p class="sm" style="margin:-6px 0 12px">Sets the same note on all of them.</p><input class="field" id="pxm" maxlength="60" placeholder="New note"><button class="btn acc" id="pxmg" style="margin-top:14px">Rename</button><div class="pad"></div>`,sh=>{sh.querySelector('#pxmg').onclick=()=>{const v=sh.querySelector('#pxm').value.trim().slice(0,60);if(!v){M().toast('Type a note first');return}bulkApply(ids=>{P().txns.forEach(t=>{if(ids.includes(t.id))t.m=v})},'# notes changed')}})}
function bulkWallet(){const {P,sheet,esc}=M();sheet(`<h2>Move ${FD.sel.size} to wallet</h2><div class="pxwl">${P().wallets.map(w=>`<button class="btn soft" data-pxw="${w.id}">${esc(w.name)}</button>`).join('')}</div><div class="pad"></div>`,sh=>sh.addEventListener('click',e=>{const b=e.target.closest('[data-pxw]');if(!b)return;const id=b.dataset.pxw;bulkApply(ids=>{P().txns.forEach(t=>{if(ids.includes(t.id))t.w=id})},'# entries moved')}))}
function bulkDel(){const {P,sheet}=M();sheet(`<h2>Delete ${FD.sel.size} entries?</h2><p class="sm" style="margin:-6px 0 14px;line-height:1.5">Your balances will change. You can undo right after.</p><button class="btn red" id="pxdd">Delete ${FD.sel.size}</button><button class="btn soft" data-close>Keep them</button><div class="pad"></div>`,sh=>{sh.querySelector('#pxdd').onclick=()=>bulkApply(ids=>{const s=new Set(ids);P().txns=P().txns.filter(t=>!s.has(t.id))},'# entries deleted')})}

/* ---------- Net worth ---------- */
function profBal(p,upTo){let b=sum(p.wallets.map(w=>+w.open||0));for(const t of p.txns){if(t.t>upTo)continue;const w=p.wallets.find(x=>x.id===t.w);if(!w)continue;if(t.k==='i')b+=t.a;else if(t.k==='e')b-=t.a;else{b-=t.a;if(p.wallets.some(x=>x.id===t.to))b+=t.a}}return b}
function vWorth(){const {ttl,card,money,compact,esc,S,spark,donutHtml,cur,GC,BAL}=M();const profs=S().profiles;const c=cur();const same=profs.filter(p=>p.cur===c);const now=Date.now();
 const tot=sum(same.map(p=>profBal(p,now)));const ser=[];for(let i=11;i>=0;i--){const d=new Date();d.setMonth(d.getMonth()-i+1,0);d.setHours(23,59,59);const e=i===0?now:d.getTime();ser.push(sum(same.map(p=>profBal(p,e))))}
 const L=ledger();const owe=L?L.total:0,people=L?L.people:0;
 const segs=same.map((p,i)=>({n:p.name,v:Math.max(0,profBal(p,now)),c:GC[i%GC.length]})).filter(s=>s.v>0);const st=sum(segs.map(s=>s.v));
 const ch=ser[11]-ser[0];const mo=ser[11]-ser[10];
 const other=profs.filter(p=>p.cur!==c);
 return back()+ttl('Everything you own, in one place','Net worth')+
 `<section class="g card hero rise" style="--i:1"><div class="lbl"><span class="t">Across ${same.length} ${same.length===1?'profile':'profiles'}</span></div><div class="big fit"><small>${M().money(0).replace(/[0-9.,]/g,'')}</small><span data-cu="${tot}" data-mode="num">${M().nf(tot)}</span></div><div class="row2"><span class="pill ${mo>=0?'inc':'exp'}">${mo>=0?'▲':'▼'} ${compact(Math.abs(mo))} this month</span><span class="pill ${ch>=0?'inc':'exp'}">${ch>=0?'▲':'▼'} ${compact(Math.abs(ch))} in 12 months</span></div>${spark(ser,{h:80})}</section>`+
 card('After what you owe',`<div class="pxst">${stat('You hold',compact(tot))}${stat('Owe people',compact(people),people?'exp':'')}${stat('True net',compact(tot-people),tot-people>=0?'inc':'exp')}</div><p class="sm" style="margin-top:12px;line-height:1.5">${owe?`Of what you owe, ${compact(people)} is to people and ${compact(owe-people)} is money you borrowed from your own pots. Borrowing from your own pots does not change what you really have, so only the amount owed to people comes off your total.`:'You owe nothing right now.'}</p>`,{i:2})+
 card('Where it sits',st?`<div class="flex">${donutHtml(segs.map(s=>({v:s.v,c:s.c})),st,`<b>${compact(st)}</b><small>total</small>`)}<div class="rgl">${segs.map(s=>`<div style="--c:${s.c}"><i></i><p><span>${esc(s.n)}</span><b>${compact(s.v)}</b></p></div>`).join('')}</div></div>`:'<p class="sm">Nothing held yet.</p>',{i:3})+
 card('Profiles',same.map(p=>`<div class="row"><div class="tile" style="--c:var(--a1);width:40px;height:40px;border-radius:14px">${esc(p.name[0].toUpperCase())}</div><div class="m"><b>${esc(p.name)}</b><span>${p.wallets.length} ${p.wallets.length===1?'wallet':'wallets'} · ${p.txns.length.toLocaleString()} entries</span></div><div class="r">${money(profBal(p,now))}</div></div>`).join('')+(other.length?`<p class="sm" style="margin-top:10px">${other.length} ${other.length===1?'profile uses':'profiles use'} another currency and ${other.length===1?'is':'are'} not counted.</p>`:''),{i:4})}

/* ---------- Planner ---------- */
let PLD={};
function capacity(){const {analyze,sd}=M();const now=new Date();const rows=[];for(let i=1;i<=3;i++){const a=new Date(now.getFullYear(),now.getMonth()-i,1).getTime(),b=new Date(now.getFullYear(),now.getMonth()-i+1,1).getTime();rows.push(analyze(a,b))}
 const sv=sum(rows.map(r=>r.saved))/3,left=Math.max(0,sum(rows.map(r=>r.earned-r.spent))/3);return{sv,left,cap:Math.max(sv,left),spend:sum(rows.map(r=>r.spent))/3}}
function vPlanner(){const {ttl,card,money,compact,ico,esc,gOf,gBal,GC,rc}=M();if(rc())return ttl('Daily profiles only','Planner')+card('','<p class="sm">Planner is for daily profiles.</p>',{i:1});
 const cp=capacity(),G=gOf().filter(g=>!g.done||gBal(g)<g.target).sort((a,b)=>(a.date||9e15)-(b.date||9e15));
 const presets=[['Phone',8000],['Laptop',15000],['Emergency fund',Math.round(cp.spend*3/500)*500||3000],['Rent',12000],['Trip',6000]];
 const row=(g,i)=>{const b=Math.max(0,gBal(g)),rem=Math.max(0,g.target-b),f=Math.min(1,b/g.target);const ml=g.date?Math.max(.5,(g.date-Date.now())/(30.4*D1)):null;const need=ml?rem/ml:null;const slider=PLD[g.id]!=null?PLD[g.id]:Math.round(need||cp.sv/ (G.length||1));
  const eta=slider>0?Math.ceil(rem/slider):null;const ok=need!=null?(cp.cap>=need*1.0):true;const etaD=eta!=null?new Date(Date.now()+eta*30.4*D1):null;
  return`<section class="g card rise pxgoal" style="--i:${i+2};--c:${g.c||GC[i%GC.length]}"><div class="pxgh"><div class="pxjar"><i style="--h:${(f*100).toFixed(0)}%"></i><span>${Math.round(f*100)}%</span></div><div class="m"><b>${esc(g.name)}</b><span>${money(b)} of ${money(g.target)}${g.date?` · by ${dFmt(g.date)}`:''}</span></div></div>
  ${need!=null?`<div class="pxst">${stat('Save a month',compact(need),ok?'':'exp')}${stat('Months left',ml.toFixed(1))}${stat('Verdict',ok?'On track':'Stretch',ok?'inc':'exp')}</div>`:''}
  <div class="lbl" style="margin-top:14px"><span>If I save per month</span><b data-pxv="${g.id}">${money(slider)}</b></div><input type="range" class="pxsl" data-pxs="${g.id}" data-rem="${rem}" min="0" max="${Math.max(2000,Math.round((need||0)*2),Math.round(cp.cap*2))}" step="50" value="${slider}"><p class="sm" data-pxe="${g.id}" style="margin-top:6px">${etaD?`Done around <b>${etaD.toLocaleDateString('en-GB',{month:'short',year:'numeric'})}</b> (${eta} ${eta===1?'month':'months'}).`:'Set an amount to see a date.'}</p><button class="btn soft" data-act="goal" data-id="${g.id}" style="margin-top:12px">Open goal</button></section>`};
 return back()+ttl('Save for what matters','Planner')+
 `<section class="g card rise hsum" style="--i:1"><div class="pxst">${stat('Saved a month',compact(cp.sv))}${stat('Left over',compact(cp.left))}${stat('Spent a month',compact(cp.spend))}</div><p class="sm" style="margin-top:10px;line-height:1.5">Based on your last three full months. Goals count what you set aside, so the slider shows how fast each one gets there.</p></section>`+
 (G.length?G.map(row).join(''):'')+
 card('Start a plan',`<div class="chips" style="flex-wrap:wrap;overflow:visible">${presets.map(([n,t])=>`<button class="chip" data-act="pxnew" data-v="${esc(n)}" data-t="${t}">${esc(n)}</button>`).join('')}<button class="chip" data-act="pxnew" data-v="" data-t="">Something else</button></div>`,{i:G.length+3})}
function openNewPlan(name,target){const {sheet,esc,gOf,dirty,render,GC,toast,closeSheet}=M();const ms=[3,6,9,12,18,24];
 sheet(`<h2>New plan</h2><div class="lbl"><span>What is it</span></div><input class="field" id="pxn" maxlength="30" placeholder="e.g. New phone" value="${esc(name||'')}"><div class="lbl" style="margin-top:14px"><span>Target amount</span></div><input class="field" id="pxt" inputmode="decimal" placeholder="0.00" value="${target||''}"><div class="lbl" style="margin-top:14px"><span>I want it in</span></div><div class="seg wide" id="pxm">${ms.map((m,i)=>`<button class="${i===3?'on':''}" data-m="${m}">${m} mo</button>`).join('')}</div><button class="btn acc" id="pxs" style="margin-top:16px">Create plan</button><div class="pad"></div>`,sh=>{let m=12;sh.querySelector('#pxm').onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;m=+b.dataset.m;sh.querySelectorAll('#pxm button').forEach(x=>x.classList.toggle('on',x===b))};
  sh.querySelector('#pxs').onclick=()=>{const n=sh.querySelector('#pxn').value.trim().slice(0,30),t=parseFloat(sh.querySelector('#pxt').value);if(!n||!(t>0)){toast('Add a name and an amount');return}const d=new Date();d.setMonth(d.getMonth()+m);gOf().push({id:Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4),name:n,target:Math.round(t*100)/100,date:d.getTime(),c:GC[gOf().length%GC.length],created:Date.now(),done:null,log:[]});dirty();closeSheet();render();toast('Plan created')}})}
function bindPlanner(root){root.querySelectorAll('[data-pxs]').forEach(sl=>sl.addEventListener('input',()=>{const id=sl.dataset.pxs,v=+sl.value,rem=+sl.dataset.rem;PLD[id]=v;const {money}=M();const v2=root.querySelector(`[data-pxv="${id}"]`);if(v2)v2.textContent=money(v);const e=root.querySelector(`[data-pxe="${id}"]`);if(e){const n=v>0?Math.ceil(rem/v):null;e.innerHTML=n!=null?`Done around <b>${new Date(Date.now()+n*30.4*D1).toLocaleDateString('en-GB',{month:'short',year:'numeric'})}</b> (${n} ${n===1?'month':'months'}).`:'Set an amount to see a date.'}}))}


/* ---------- savings plans (start date, tenure, payment rhythm) ---------- */
const addM=(t,k)=>{const d=new Date(t);return dom(d.getFullYear(),d.getMonth()+k,d.getDate())};
const FREQ={m:['Monthly',1],q:['Quarterly',3],a:['Annual',12]};
function wplan(w){const p=w&&w.plan;if(!p||!(p.a>0)||!(p.n>0)||!p.s)return null;const {P}=M();const step=(FREQ[p.f]||FREQ.m)[1];const cnt=Math.max(1,Math.floor(p.n/step));
 const dates=Array.from({length:cnt},(_,k)=>addM(p.s,k*step));const amtAt=d=>{let a=p.a;for(const [t,v] of (p.steps||[]))if(t<=d)a=v;const e=p.e;if(e&&e.pct>0){let y=1;while(addM(p.s,12*y)<=d)y++;const k=Math.max(0,y-(e.from||2)+1);a=a*Math.pow(1+e.pct/100,k);a=e.r>0?Math.round(a/e.r)*e.r:Math.round(a*100)/100}return a};const amts=dates.map(amtAt);const now=Date.now();const due=dates.filter(d=>d<=now).length;const end=addM(p.s,p.n);
 let paid=0;for(const t of P().txns){if(t.c==='AD'||t.t<p.s-D1)continue;if(t.k==='i'&&t.w===w.id)paid+=t.a;else if(t.k==='t'&&t.to===w.id)paid+=t.a}
 const total=sum(amts),exp=sum(amts.slice(0,due)),behind=Math.max(0,exp-paid),ahead=Math.max(0,paid-exp),left=Math.max(0,total-paid),remaining=sum(amts.slice(due));const cur=amtAt(now);
 const nextI=dates.findIndex(d=>d>now);const done=now>=end&&due>=cnt;
 return{p,cur,amts,cnt,dates,due,end,paid,total,exp,behind,ahead,left,atEnd:paid+remaining,nextI,next:nextI>=0?dates[nextI]:null,done,started:p.s<=now,fp:Math.min(1,paid/total),days:Math.max(0,Math.ceil((end-now)/D1))}}
function planMini(w){const q=wplan(w);if(!q)return'';const {money,compact,esc}=M();const st=!q.started?`Starts ${dFmt(q.p.s)}`:q.done?'Completed':q.behind>0.5?`Behind ${compact(q.behind)}`:'On track';const cls=q.behind>0.5?'exp':q.started?'inc':'';
 return`<div class="pxplan"><div class="pxph"><span>${FREQ[q.p.f||'m'][0]} ${compact(q.cur)} · ends ${dFmtY(q.end)}</span><b class="${cls}">${st}</b></div><div class="pxbar"><i style="--w:${(q.fp*100).toFixed(1)}%"></i></div><div class="pxls"><span>Paid ${compact(q.paid)} of ${compact(q.total)}</span><span>${Math.min(q.due,q.cnt)} of ${q.cnt} due</span>${q.next?`<span>Next ${dFmt(q.next)}</span>`:''}</div></div>`}
function planForm(w){const {money,compact,esc}=M();const q=wplan(w),p=w.plan||{};const ds=p.s?new Date(p.s):new Date();const iso=`${ds.getFullYear()}-${String(ds.getMonth()+1).padStart(2,'0')}-${String(ds.getDate()).padStart(2,'0')}`;
 const yrs=p.n&&p.n%12===0;const sched=q?q.dates.slice(Math.max(0,q.due-2),q.due+6).map(d=>{const k=q.dates.indexOf(d);const covered=q.paid>=sum(q.amts.slice(0,k+1))-.5;const past=d<=Date.now();return`<div class="row pxsr"><div class="m"><b>${dFmtY(d)}</b><span>Payment ${k+1} of ${q.cnt}</span></div><div class="r ${past?(covered?'inc':'exp'):''}">${past?(covered?'Paid':'Missed'):compact(q.cur)}</div></div>`}).join(''):'';
 return`<div class="lbl" style="margin-top:20px"><span>Savings plan</span></div>${q?`<div class="g card pxsum"><div class="pxst">${stat('Paid so far',compact(q.paid),'inc')}${stat('Left to pay',compact(q.left))}${stat('At the end',compact(q.atEnd))}</div><p class="sm" style="margin-top:10px;line-height:1.5">${q.done?'This plan has finished.':`If you keep paying ${compact(q.cur)} ${FREQ[q.p.f||'m'][0].toLowerCase()}, you will have put in <b>${money(q.atEnd,w.cur)}</b> by ${dFmtY(q.end)} (${q.days} days away), before any profit or interest.`}${q.behind>0.5?` You are ${money(q.behind,w.cur)} behind schedule. Pay that to catch up and reach ${money(q.total,w.cur)}.`:q.ahead>0.5?` You are ${money(q.ahead,w.cur)} ahead of schedule.`:''}</p>${sched?`<div class="pxsch">${sched}</div>`:''}</div>`:'<p class="sm" style="margin:0 4px 10px;line-height:1.5">Add when it started, how long it runs and how much you pay. MoneyTrack works out what is left and what you will have at the end.</p>'}
  <div class="pxfm"><label>Started<input class="field" type="date" id="pps" value="${iso}"></label><label>Tenure<div class="pxtn"><input class="field" id="ppn" inputmode="decimal" placeholder="e.g. 3" value="${p.n?(yrs?p.n/12:p.n):''}"><select class="field" id="ppu"><option value="y" ${yrs||!p.n?'selected':''}>Years</option><option value="m" ${p.n&&!yrs?'selected':''}>Months</option></select></div></label></div>
  <div class="seg" id="ppf" style="margin-top:12px">${Object.entries(FREQ).map(([k,v])=>`<button class="${(p.f||'m')===k?'on':''}" data-f="${k}">${v[0]}</button>`).join('')}</div>
  <div class="lbl" style="margin-top:12px"><span>Amount per payment</span></div><input class="field" id="ppa" inputmode="decimal" placeholder="0.00" value="${p.a||''}">
  <div class="pxfm" style="margin-top:12px"><label>Yearly increase %<input class="field" id="ppe" inputmode="decimal" placeholder="0" value="${p.e?p.e.pct:''}"></label><label>Starts in year<input class="field" id="ppy" inputmode="numeric" placeholder="2" value="${p.e?p.e.from:''}"></label></div>
  <button class="btn acc" id="pps2" style="margin-top:12px">${q?'Update plan':'Save plan'}</button>${q?`<button class="btn soft" id="ppx" style="margin-top:8px">Remove plan</button>`:''}`}
function planBind(sh,w){if(!sh||!sh.querySelector('#pps2'))return;const {dirty,closeSheet,render,toast}=M();let f=(w.plan&&w.plan.f)||'m';
 sh.querySelector('#ppf').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;f=b.dataset.f;sh.querySelectorAll('#ppf button').forEach(x=>x.classList.toggle('on',x===b))};
 sh.querySelector('#pps2').onclick=()=>{const a=parseFloat(sh.querySelector('#ppa').value),n0=parseFloat(sh.querySelector('#ppn').value),u=sh.querySelector('#ppu').value,ds=sh.querySelector('#pps').value;
  const old=w.plan;const n=Math.round(u==='y'?n0*12:n0);if(!(a>0)||!(n>0)||!ds){toast('Add the start date, tenure and amount');return}const [y,m,d]=ds.split('-').map(Number);
  if(n<(FREQ[f][1])){toast('Tenure is shorter than one payment period');return}
  w.plan={s:new Date(y,m-1,d).getTime(),n,f,a:Math.round(a*100)/100};if(old&&old.steps&&old.a===w.plan.a)w.plan.steps=old.steps;const ep=parseFloat(sh.querySelector('#ppe').value),ey=parseInt(sh.querySelector('#ppy').value)||2;if(ep>0)w.plan.e={pct:ep,from:Math.max(2,ey),r:old&&old.e&&old.e.pct===ep?old.e.r||0:0};dirty();closeSheet();render();toast('Savings plan saved')};
 const x=sh.querySelector('#ppx');if(x)x.onclick=()=>{delete w.plan;dirty();closeSheet();render();toast('Plan removed')}}
function seedCats(){const {S,dirty}=M();const s=S();if(s.set.catsV>=1)return;const add=[['RN','Rent'],['CH','Church and Offertory'],['GB','Gifts and Birthdays'],['GM','Grooming and Haircuts'],['WB','Work and Business']];let n=0;
 for(const pr of s.profiles){if(pr.kind!=='daily')continue;for(const [c,nm] of add)if(!pr.cats.some(x=>x.code===c)){pr.cats.push({code:c,name:nm,inc:false});n++}
  for(const t of pr.txns){if(t.k!=='e')continue;const m=t.m||'';if(t.c==='FG'&&/offertory|offering|tithe/i.test(m))t.c='CH';else if(t.c==='FG'&&/b-?day|birthday|gift/i.test(m))t.c='GB';else if(t.c==='HI'&&/hair ?cut|barber/i.test(m))t.c='GM';else if(t.c==='HB'&&/rent/i.test(m)&&!/sav/i.test(m))t.c='RN'}}
 s.set.catsV=1;if(n)dirty()}
function seedPlans(){seedCats();const {S,P,dirty}=M();const s=S();if(s.set.plansSeeded>=2)return;let n=0;
 const L=new Date(2026,3,1).getTime();
 for(const pr of s.profiles){if(pr.kind!=='records')continue;for(const w of pr.wallets){if(w.plan){if(/world master/i.test(w.name)&&!w.plan.e){delete w.plan.steps;w.plan.a=250;w.plan.e={pct:25,from:2,r:50};n++}else if(/prudential tru wealth/i.test(w.name)&&!w.plan.e){w.plan.e={pct:25,from:3,r:0};n++}continue}const first=pr.txns.filter(t=>t.k==='i'&&t.w===w.id&&t.c!=='AD').sort((a,b)=>a.t-b.t)[0];if(!first)continue;const d0=new Date(first.t);const st=new Date(d0.getFullYear(),d0.getMonth(),d0.getDate()).getTime();
  if(/world master/i.test(w.name)){w.plan={s:st,n:48,f:'m',a:250,e:{pct:25,from:2,r:50}};n++}
  else if(/^hollard/i.test(w.name)){w.plan={s:st,n:60,f:'m',a:750};n++}
  else if(/prudential tru wealth/i.test(w.name)){w.plan={s:st,n:60,f:'a',a:13506.05,e:{pct:25,from:3,r:0}};n++}}}
 s.set.plansSeeded=2;if(n)dirty()}
function dueCard(){const {P,rc,card,money,compact,esc,ico}=M();if(!rc())return'';const now=Date.now(),lim=now+45*D1;const L=[];
 for(const w of P().wallets){const q=wplan(w);if(!q||q.done)continue;if(q.behind>0.5)L.push({w,t:now,a:q.behind,late:1,q});if(q.next&&q.next<=lim)L.push({w,t:q.next,a:q.cur,q})}
 const withPlan=P().wallets.filter(w=>w.plan).length;if(!withPlan)return card('Savings plans','<p class="sm" style="line-height:1.5">Open a savings card and add a plan: start date, tenure and monthly or annual payments. You will see what is left and what you will have at the end.</p>',{i:2});
 L.sort((a,b)=>a.t-b.t);const tot=sum(P().wallets.map(w=>{const q=wplan(w);return q?q.paid:0})),commit=sum(P().wallets.map(w=>{const q=wplan(w);return q?q.total:0})),left=sum(P().wallets.map(w=>{const q=wplan(w);return q?q.left:0}));
 return`<section class="g card rise" style="--i:2"><div class="lbl"><span class="t">Savings plans</span></div><div class="pxst">${stat('Paid in',compact(tot),'inc')}${stat('Left to pay',compact(left))}${stat('Total plan',compact(commit))}</div>${L.length?`<div class="lbl" style="margin-top:14px"><span>Coming up</span></div>`+L.slice(0,6).map(u=>`<button class="row" data-act="pxpay" data-id="${u.w.id}" data-a="${u.a}"><div class="tile" style="--c:${u.late?'var(--exp)':'var(--a1)'};width:40px;height:40px;border-radius:14px">${ico('plus',16)}</div><div class="m"><b>${esc(u.w.name)}</b><span>${u.late?'Catch up now':dFmt(u.t)+' · in '+Math.max(0,Math.ceil((u.t-now)/D1))+' days'}</span></div><div class="r ${u.late?'exp':''}">${money(u.a,u.w.cur)}</div></button>`).join(''):'<p class="sm" style="margin-top:10px">Nothing due in the next 45 days.</p>'}</section>`}

/* ---------- registry and events ---------- */
const views={cash:vCash,loans:vLoans,compare:vCompare,find:vFind,worth:vWorth,planner:vPlanner};
const post={cash:bindCash,planner:bindPlanner};
function after(tab,root){const f=post[tab];if(f)f(root)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,v=b.dataset.v;const m=M();
 switch(a){
 case'pxcyc':if(!b.disabled){m.S().set.cyc=v==='pay'?'pay':'cal';m.dirty();m.render()}break;
 case'pxper':CASHD=+v;m.render();break;
 case'pxloan':openLoan(v);break;
 case'pxcmp':CMP.m=v;m.render();break;case'pxyear':CMP.y=+v;m.render();break;
 case'pxfk':FD.k=v;m.render();break;case'pxfr':FD.r=v;m.render();break;
 case'pxsall':if(FD.sel.size)FD.sel.clear();else fdList().slice(0,150).forEach(t=>FD.sel.add(t.id));fdUpdate();break;
 case'pxbcat':bulkCat();break;case'pxbmemo':bulkMemo();break;case'pxbw':bulkWallet();break;case'pxbdel':bulkDel();break;
 case'pxnew':openNewPlan(v,b.dataset.t);break;
 case'pxpay':m.openAdd(null,{w:b.dataset.id,k:'i',amt:+b.dataset.a});break}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='pxq'){FD.q=t.value;FD.sel.clear();fdUpdate()}else if(t.id==='pxmin'){FD.min=t.value;FD.sel.clear();fdUpdate()}else if(t.id==='pxmax'){FD.max=t.value;FD.sel.clear();fdUpdate()}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='pxc'){FD.c=t.value;FD.sel.clear();fdUpdate()}else if(t.id==='pxw'){FD.w=t.value;FD.sel.clear();fdUpdate()}
 else if(t.matches&&t.matches('.pxfr input')){if(t.checked)FD.sel.add(t.dataset.id);else FD.sel.delete(t.dataset.id);t.closest('.pxfr').classList.toggle('on',t.checked);const b=document.querySelector('#pxbk');if(b)b.innerHTML=fdBar();const sa=document.querySelector('[data-act=pxsall]');if(sa)sa.textContent=FD.sel.size?'Clear':'Select all'}});
/* realism: pointer tilt with moving glare, ink ripple on press */
(()=>{const SEL='.hero,.hero2,.pxcash,.pxgoal';const reset=c=>{c.style.removeProperty('--rx');c.style.removeProperty('--ry')};
 document.addEventListener('pointermove',e=>{if(e.pointerType==='touch'&&!e.pressure)return;const c=e.target.closest&&e.target.closest(SEL);if(!c)return;const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;c.style.setProperty('--ry',((x-.5)*7).toFixed(1)+'deg');c.style.setProperty('--rx',((.5-y)*7).toFixed(1)+'deg');c.style.setProperty('--gx',(x*100).toFixed(0)+'%');c.style.setProperty('--gy',(y*100).toFixed(0)+'%')});
 ['pointerup','pointercancel','pointerleave'].forEach(n=>document.addEventListener(n,e=>{document.querySelectorAll(SEL).forEach(reset)},true));
 document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('.row,.stile,.srow,.btn,.chip,.pxfr');if(!t||t.matches('.pcard'))return;const r=t.getBoundingClientRect(),d=Math.max(r.width,r.height)*2.2,s=document.createElement('i');s.className='pxink';s.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;t.appendChild(s);setTimeout(()=>s.remove(),600)},{passive:true});
 let ly=0;addEventListener('scroll',()=>{const y=document.querySelector('#app')?document.querySelector('#app').scrollTop:0;document.querySelectorAll('.aura i').forEach((a,i)=>a.style.transform=`translateY(${(-y*.06*(i+1)).toFixed(1)}px)`)},{capture:true,passive:true})})();
window.__px={seedPlans,planMini,planForm,planBind,dueCard,wplan,views,after,cash,tools,settings,cycle:pxCyc,ledger,safe,forecast,upcoming,baseline,incClass,lkey};
})();
