// One-off: turns saved wikitext of "List of 20XX Indian Premier League personnel changes" into data/real-results.json.
// Usage: node scripts/parse-real.mjs <dir containing v2021.txt … v2026.txt>
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
import {loadDataset,canon,nk,TEAM_BY_NAME} from './lib.mjs';
const dir=process.argv[2];const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const d=loadDataset();const codes=new Set(Object.values(TEAM_BY_NAME));
const clean=s=>s.replace(/\{\{sortname\|([^|}]*)\|([^|}]*)[^}]*\}\}/gi,'$1 $2').replace(/\{\{(double-)?dagger\}\}/gi,'†').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/\{\{[^}]*\}\}/g,'').replace(/'''?/g,'').replace(/\s+/g,' ').trim();
const team=s=>{const c=clean(s||'').replace(/[^A-Za-z ]/g,'').trim();return TEAM_BY_NAME[c]||(codes.has(c)?c:null)};
const out={};
for(const y of Object.keys(d.seasons)){
  if(!d.seasons[y].sets)continue;
  let sec=fs.readFileSync(path.join(dir,`v${y}.txt`),'utf8');
  sec=sec.slice(sec.search(/^=== ?Sold players ?===/m));sec=sec.slice(0,20+sec.slice(20).search(/^==[^=]/m));
  sec=sec.replace(/<ref[^>]*\/>/g,'').replace(/<ref[\s\S]*?<\/ref>/g,'').replace(/<!--[\s\S]*?-->/g,'');
  const pool=[...d.seasons[y].sets.flatMap(s=>s.players),...d.seasons[y].supplemental_players];
  const byCanon=new Map();for(const p of pool){const k=nk(canon(p.name));byCanon.has(k)?byCanon.get(k).push(p):byCanon.set(k,[p])}
  const res={},bad=[];
  for(const chunk of sec.split(/^\|-.*$/m)){
    const cells=[];
    for(const line of chunk.split('\n')){if(!/^[|!]/.test(line)||/^\|[}+]/.test(line))continue;
      for(const c of line.slice(1).split(/\|\||!!/))cells.push(c.replace(/^\s*(scope|style|align|rowspan|colspan|class|data-sort-value)[^|[{]*\|(?!\|)/,'').trim())}
    if(cells.length<6||!parseInt(clean(cells[0])))continue;
    const cl=cells.map(clean);const no=parseInt(cl[0]);
    const ni=cl.findIndex((x,i)=>i>0&&/[a-z]{2}/.test(x)&&!TEAM_BY_NAME[x]);
    const name=cl[ni].replace(/[†*^#]/g,'').trim();
    const ti=cl.findIndex((x,i)=>i>ni&&TEAM_BY_NAME[x.replace(/[^A-Za-z ]/g,'').trim()]&&/^[\d,]+/.test(cl[i+1]||''));
    if(ti<0){bad.push(`${no} ${name} (no team)`);continue}
    const price=parseInt(cl[ti+1].replace(/,/g,''));const base=parseInt(cl[ti-1].replace(/,/g,''));
    const m=cl.slice(ni+1,ti-1).find(x=>/^\d+$/.test(x));
    let c=byCanon.get(nk(canon(name)))||[];
    if(c.length>1){const fix={'2022:lalityadav':'2022-152'}[`${y}:${nk(name)}`];c=c.filter(p=>fix?p.id===fix:p.list_no===no)}
    if(c.length!==1){bad.push(`${no} ${name}`);continue}
    if(res[c[0].id]){bad.push(`dup ${name}`);continue}
    res[c[0].id]={team:team(cells[ti]),price,matches:m==null?null:+m,...(team(cells[ti+2])?{prev:team(cells[ti+2])}:{}),...(/†/.test(cl[ni])?{rtm:true}:{})};
    if(price<c[0].base_price_lakh)console.log('  below base?',y,name,price,c[0].base_price_lakh,'printed',base);
  }
  // Corrections: each one makes that team's total spend agree with its published closing purse.
  const FIX={2022:[['Aneeshwar Gautam',20],['Ashok Sharma',55]],2023:[['Rajan Kumar',70],['Donovan Ferreira',50],['Prerak Mankad',20]],2024:[['Kartik Tyagi',60]]}[y]||[];
  for(const [n,p] of FIX){const q=byCanon.get(nk(canon(n)));const id=q.map(x=>x.id).find(i=>res[i]);if(!id)throw new Error('fix '+n);res[id].price=p}
  const ADD={2025:[['Moeen Ali','KKR',200],['Satyanarayana Raju','MI',30]]}[y]||[];
  for(const [n,t,p] of ADD){const q=pool.filter(x=>nk(x.name).includes(nk(n)));if(q.length!==1&&n==='Satyanarayana Raju')q.push(pool.find(x=>/Penumatsa|Satyanarayan|P\.? ?Raju|Raju/i.test(x.name)));if(q.length!==1||!q[0])throw new Error('add '+n+q.length);if(res[q[0].id])throw new Error('already '+n);res[q[0].id]={team:t,price:p,matches:null}}
  out[y]=res;const tot=Object.values(res).reduce((a,r)=>a+r.price,0)/100;const left={};for(const [k,t] of Object.entries(d.seasons[y].teams))left[k]=t.purse_lakh-Object.values(res).filter(r=>r.team===k).reduce((a,r)=>a+r.price,0);console.log('   closing purses',JSON.stringify(left));
  console.log(y,'matched',Object.keys(res).length,'₹'+tot+'cr','unmatched:',bad.join('; ')||'none');
}
fs.writeFileSync(path.join(root,'data/real-results.json'),JSON.stringify(out));
