// Builds public/data/<season>.json and src/generated/seasons.ts from the metadata .md + real results + player knowledge.
import fs from 'fs';import path from 'path';import crypto from 'crypto';
import {ROOT,loadDataset,canon,nk,playersTable} from './lib.mjs';
const d=loadDataset();const real=JSON.parse(fs.readFileSync(path.join(ROOT,'data/real-results.json'),'utf8'));
// Different people who share a name with someone else in the file.
const DISTINCT={'2021-164':['Rohit Sharma (HCA)','WK'],'2024-310':['Lalit Yadav (VCA)','BOWL'],'2022-491':['Lalit Yadav (VCA)','BOWL'],'2024-175':['Shashank Singh (CAB)','BAT'],'2023-185':['Akash Singh (ARCA)','BAT'],'2025-341':['Akash Singh (ARCA)','WK'],'2027-237':['Lalit Yadav (OCA)','BOWL']};
// Sets called in printed order before the accelerated round starts (real auctions switched at these points).
const ACCEL_AFTER={2021:10,2022:18,2023:13,2024:10,2025:17,2026:10,2027:10};
// Bid steps in lakh: [price below, step]. Read off the sold prices in each auction.
const STEPS_25=[[100,5],[200,10],[500,20],[Infinity,25]];
const STEPS={2024:[[100,5],[200,10],[1000,20],[Infinity,25]],2026:[[100,5],[200,10],[Infinity,20]],2027:[[100,5],[200,10],[Infinity,20]]};
const HOME_CTRY={India:'IND',Australia:'AUS',England:'ENG','West Indies':'WI',Bangladesh:'BAN','South Africa':'SA','Sri Lanka':'SL','New Zealand':'NZ',Afghanistan:'AFG',Nepal:'NEP',USA:'USA',UAE:'UAE',Ireland:'IRE',Namibia:'NAM',Zimbabwe:'ZIM',Scotland:'SCO',Netherlands:'NED',Malaysia:'MAS'};
const ROLE={batter:'BAT',wicketkeeper:'WK','all-rounder':'AR',bowler:'BOWL'};
const ratingAt=(t,y)=>{let r=null;for(const [s,v] of t.steps)if(y>=s)r=v;return r};
const priceRating=p=>52+Math.min(40,11.5*Math.log2(Math.max(20,p)/20)/2.2+ (p>20?3:3));
// Style by name from set codes anywhere (FA = pace, SP = spin)
const styleBy=new Map(),countryBy=new Map(),roleBy=new Map();
// 2027 on: the list prints each player's bowling, e.g. "Left-arm Slow Orthodox".
const bowlStyle=p=>!p.bowling?null:/spin|orthodox|unorthodox/i.test(p.bowling)?'S':/fast|medium/i.test(p.bowling)?'P':null;
const poolOf=s=>[...(s.sets||[]).flatMap(x=>x.players.map(p=>({...p,set_no:x.set_no}))),...(s.supplemental_players||[])];
const disp=p=>DISTINCT[p.id]?DISTINCT[p.id][0]:canon(p.name);
// Lists after 2026 do not feed this: saved games and rooms from older seasons must load the same players as before.
for(const s of Object.values(d.seasons).filter(s=>s.season<=2026))for(const p of poolOf(s)){const k=nk(disp(p));
  const m=/(FA|SP)\d/.exec(p.set_code||'');if(m)styleBy.set(k,m[1]==='FA'?'P':'S');countryBy.set(k,HOME_CTRY[p.country]);
  const a=roleBy.get(k)||{};a[ROLE[p.role]]=(a[ROLE[p.role]]||0)+1;roleBy.set(k,a)}
const OVERSEAS_HOME={'Faf du Plessis':'SA','Lungi Ngidi':'SA','Andre Russell':'WI','Sunil Narine':'WI','Kieron Pollard':'WI','Quinton de Kock':'SA','Chris Gayle':'WI','AB de Villiers':'SA','Rashid Khan':'AFG','Bhanuka Rajapaksa':'SL','Mitchell Owen':'AUS','Lhuan-dre Pretorius':'SA'};
const missing=new Set();
function info(name,y){const k=nk(name);const t=playersTable.get(k);const rs=roleBy.get(k);const guess=rs?Object.entries(rs).sort((a,b)=>b[1]-a[1])[0][0]:null;
  if(!t&&!guess)missing.add(name);
  return {role:t?.role||guess||'BAT',style:t?.style||styleBy.get(k)||null,slot:t?.slot||null,r:t?ratingAt(t,y):null,c:countryBy.get(k)||OVERSEAS_HOME[name]||null}}
const summary={};const lastTeam=new Map();const hash={};
fs.mkdirSync(path.join(ROOT,'public/data'),{recursive:true});fs.mkdirSync(path.join(ROOT,'src/generated'),{recursive:true});
for(const [ys,s] of Object.entries(d.seasons)){
  const y=+ys;const teams={},players={};
  const prev=new Map(lastTeam);
  for(const [code,t] of Object.entries(s.teams)){
    const ids=t.squad.map((p,i)=>{const n=canon(p.name);const f=info(n,y);const id=`${y}-${code}-${i+1}`;
      const r=f.r??64;
      players[id]={id,n,c:f.c||(p.overseas?'INT':'IND'),os:p.overseas?1:0,role:f.role,...(f.style?{st:f.style}:{}),...(f.slot?{sl:f.slot}:{}),r,entry:p.entry};
      return id});
    ids.forEach(id=>{const p=players[id];lastTeam.set(nk(p.n),code)});
    teams[code]={name:t.name,purse:t.purse_lakh,squad:ids,...(t.rtm_cards!=null?{rtm:t.rtm_cards}:{})};
  }
  summary[y]={season:y,dates:s.auction_dates||[],venue:s.venue||'Goa',type:s.auction_type,open:!!s.sets,teams:{}};
  for(const [code,t] of Object.entries(teams)){const sq=t.squad.map(i=>players[i]);
    summary[y].teams[code]={purse:t.purse,squad:sq.length,overseas:sq.filter(p=>p.os).length,stars:[...sq].sort((a,b)=>b.r-a.r).slice(0,5).map(p=>p.n),...(t.rtm!=null?{rtm:t.rtm}:{})}}
  summary[y].shortlist=s.expected_shortlist_date||null;
  let sets=null,extras=null,minBase=null;
  if(s.sets){
    const R=real[ys]||{};const base=[];sets=s.sets.map(x=>({no:x.set_no,ids:[]}));const byNo=new Map(sets.map(x=>[x.no,x]));extras=[];
    const add=(p,no,code)=>{const n=disp(p);const f=info(n,y);if(DISTINCT[p.id]){f.role=DISTINCT[p.id][1];f.r=null}
      const role=f.r!=null||playersTable.has(nk(n))?f.role:ROLE[p.role];if(!f.style)f.style=bowlStyle(p);const rr=R[p.id]||null;const b=p.base_price_lakh;
      let r=f.r;const tier=+(/(\d+)$/.exec(code||'')?.[1]||5);
      if(r==null){const cap=p.category==='capped';r=cap?(b>=200?71:b>=150?70:b>=100?68:b>=75?66:64):(b>=40?61:58)-Math.min(6,(tier-1)*1.2);
        // Nobody wrote a rating for this player: being signed in real life is a hint that they are good, nothing more.
        if(rr)r=r*0.55+Math.min(72,priceRating(rr.price))*0.45}
      r=Math.round(r);
      const pt=(p.previous_team&&s.teams[p.previous_team]?p.previous_team:null)||prev.get(nk(n))||(rr&&rr.prev&&s.teams[rr.prev]?rr.prev:null);
      const m=rr?.matches||(p.ipl_matches>0?p.ipl_matches:null);
      players[p.id]={id:p.id,n:n.replace(/ \((HCA|VCA|CAB|ARCA|OCA)\)$/,''),c:HOME_CTRY[p.country]||'INT',os:p.country==='India'?0:1,role,...(role!=='BAT'&&role!=='WK'&&f.style?{st:f.style}:{}),...(f.slot?{sl:f.slot}:{}),r,
        cat:p.category==='capped'?'C':p.category==='associate'?'A':'U',b,...(no!=null?{set:no}:{}),...(code?{sc:code}:{}),...(p.list_no?{no:p.list_no}:{}),...(p.association?{as:p.association}:{}),
        ...(p.rtm_team?{rtm:p.rtm_team}:{}),...(pt||p.rtm_team?{pt:p.rtm_team||pt}:{}),...(rr?{rt:rr.team,rp:rr.price,...(rr.rtm?{rr:1}:{})}:{}),...(m?{m}:{})};
      base.push(b);if(no!=null&&byNo.has(no))byNo.get(no).ids.push(p.id);else extras.push(p.id)};
    for(const x of s.sets)for(const p of x.players){if(p.withdrawn_before_auction)continue;
      add(p,'opening_set_no' in p?p.opening_set_no:x.set_no,'opening_set_code' in p?p.opening_set_code:p.set_code)}
    for(const p of s.supplemental_players||[])add(p,null,null);
    for(const x of sets){const codes={};x.ids.forEach(i=>{const c=players[i].sc;codes[c]=(codes[c]||0)+1});x.code=Object.entries(codes).sort((a,b)=>b[1]-a[1])[0]?.[0]||''}
    minBase=Math.min(...base);
    for(const [id,x] of Object.entries(R))if(players[id])lastTeam.set(nk(players[id].n),x.team);
    summary[y].pool=Object.keys(players).filter(i=>players[i].b!=null).length;
    // No real prices yet for an auction that has not happened.
    const top=Object.values(players).filter(p=>p.rp).sort((a,b)=>b.rp-a.rp)[0];if(top)summary[y].top={n:top.n,t:top.rt,p:top.rp};
    const spent=Object.values(players).reduce((a,p)=>a+(p.rp||0),0);summary[y].spent=spent;summary[y].sold=Object.values(players).filter(p=>p.rp).length;
  }
  const out={season:y,venue:summary[y].venue,dates:summary[y].dates,type:s.auction_type,open:!!sets,steps:(STEPS[y]||STEPS_25).map(([a,b])=>[a===Infinity?1e9:a,b]),
    minBase,accelAfter:ACCEL_AFTER[y]||10,...(sets&&!real[ys]?{upcoming:true}:{}),minSquad:18,maxSquad:25,maxOverseas:8,teams,players,sets,extras};
  const json=JSON.stringify(out);fs.writeFileSync(path.join(ROOT,`public/data/${y}.json`),json);hash[y]=crypto.createHash('sha1').update(json).digest('hex').slice(0,10);
  const pl=Object.values(players).filter(p=>p.b!=null);
  console.log(y,'players',Object.keys(players).length,'pool',pl.length,'with real price',pl.filter(p=>p.rp).length,'extras',extras?.length,'prevTeam',pl.filter(p=>p.pt).length,'minBase',minBase,(fs.statSync(path.join(ROOT,`public/data/${y}.json`)).size/1024|0)+'KB');
}
fs.writeFileSync(path.join(ROOT,'src/generated/seasons.ts'),'// Generated by scripts/build-data.mjs. Do not edit.\nimport type {SeasonSummary} from "../engine/types";\nexport const SEASONS: Record<number, SeasonSummary> = '+JSON.stringify(summary,null,1)+';\n// Changes whenever a season file changes, so browsers never use an old cached copy.\nexport const DATA_HASH: Record<number, string> = '+JSON.stringify(hash)+';\n');
if(missing.size)console.log('No role known for:',[...missing].join(', '));
