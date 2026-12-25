// The players of stages 21 to 40, run in the page by tests/test_game.py and in node by tests/sim.js. who: off (hands off), careless, lead (one aircraft, little else), good (leads, taps, buys)
([L,D,who,cap])=>{const G=__game;G.wing=G.auto=true;G.diff=D;G.maxL=1;G.own=Object.fromEntries(Object.keys(G.own).map(k=>[k,0]));Object.assign(G.bd.own,G.bdZero());G.start(L);const LD=who==='lead'||who==='good',W=G.WORLD;
 let n=0,mx=0,bad=0,up=0,lost=0,act=0;const kinds={},ready=k=>G.pnF[k]&&(G.pnF[k].o?!G.pnF[k].o.dead:G.pnF[k].T>=1);
 const take=()=>{const S=G.s;if(S.act&&S.act.scout&&!S.act.dead)return S.act;if(ready('reaper'))G.pnTake('reaper');else if(S.her?!S.her.dead:S.herT>=1)G.scout();else if(ready('tb2'))G.pnTake('tb2');const a=G.s.act;return a&&a.scout?a:null};
 while(G.s.state==='play'&&n<60*(cap||600)){const S=G.s;
  if(LD&&n%60===30){const o=take();if(o){const v=S.ens.filter(e=>!e.air&&G.seen(e)),near=v.length?Math.min(...v.map(e=>e.x)):W,far=v.filter(e=>e.arty);
    let x=v.length?near+4:o.x+12;if(who==='good'&&near>45){const q=far[0];if(q)x=q.x-6;else if(G.foHint>0||S.ens.some(e=>e.arty)&&act)x=o.x+12;if(G.foHint>0)act=1}
    if(who==='good'&&o.pn&&!o.ms&&!o.hv&&near>40)x=9;if(who==='good'&&o.pn&&o.x<20&&o.ms<6&&near>32)x=9;o.tx=Math.max(6,Math.min(W-8,x));}}
  if(who==='good'&&n%100===50){const {s,band,viewW}=G.scale,v=S.ens.filter(e=>G.seen(e)&&e.x>S.cam&&e.x<S.cam+viewW&&G.coming(e)<e.hp).map(e=>[e,(e.arty?90:e.aa||e.kind==='aa'?80:e.veh?50:e.air?30:e.kind==='rpg'?25:10)+(1-e.x/W)*40+(e.x<30?60:0)]).sort((a,b)=>b[1]-a[1])[0];
    if(v&&S.act&&S.act.scout){const e=v[0];G.tap((e.x-S.cam)*s,innerHeight-(band+(e.air?e.y+1:e.veh?e.h/2:e.y+1))*s)}
    else if(v){for(const i of G.suits(v[0]))if(S.charge[i]>=1&&L>=G.DR[i].lv){G.launch(i,{e:v[0]});break}}}
  if(who==='good'&&n%300===200){if(S.base<65&&G.bdCan('fix'))G.bdBuy('fix');else for(const k of ['wall','shop','gun','art','dome'])if(G.bdHas(k)&&(G.bdItem(k).act==='buy'||k==='wall')&&G.bdCan(k)){G.bdBuy(k);break}}
  if(who==='careless'&&n%180===90){const e=S.ens.filter(x=>G.seen(x)&&!S.drones.some(d=>d.lock&&d.lock.e===x)).sort((a,b)=>a.x-b.x)[0];if(e){const o=G.DR.map((d,i)=>i).filter(i=>S.charge[i]>=1&&L>=G.DR[i].lv);if(o.length)G.launch(o[Math.random()*o.length|0],{e})}}
  if(n%60===0){for(const e of S.ens){kinds[e.kind]=1;if(!isFinite(e.x+e.y+e.hp))bad++;}for(const d of S.drones){const p=d.b.getPosition();if(!isFinite(p.x+p.y))bad++;}for(const c of S.cells){const p=c.b.getPosition();if(!isFinite(p.x+p.y))bad++;}if(!isFinite(S.base+S.score+G.bd.now.m))bad++;}
  if(n%240===0)G.draw();
  const a=performance.now();G.tick(1/60);mx=Math.max(mx,performance.now()-a);n++;}
 const S=G.s;return {L,D,who,state:S.state,secs:n/60|0,base:Math.round(S.base),s:S.stat.s,h:S.stat.h,k:S.stat.k,mx:Math.round(mx),bad,left:S.ens.map(e=>e.kind+Math.round(e.x)).slice(0,6).join(),q:S.queue.length,kinds:Object.keys(kinds)}}
