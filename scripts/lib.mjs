import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
export const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
export const nk=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z]/g,'');
export const TEAM_BY_NAME={'Chennai Super Kings':'CSK','Delhi Capitals':'DC','Gujarat Titans':'GT','Kolkata Knight Riders':'KKR','Lucknow Super Giants':'LSG','Mumbai Indians':'MI','Punjab Kings':'PBKS','Kings XI Punjab':'PBKS','Rajasthan Royals':'RR','Royal Challengers Bangalore':'RCB','Royal Challengers Bengaluru':'RCB','Sunrisers Hyderabad':'SRH'};
const lines=f=>fs.readFileSync(path.join(ROOT,'data',f),'utf8').split('\n').filter(l=>l.trim()&&!l.startsWith('#'));
const alias=new Map(lines('aliases.txt').map(l=>{const [a,b]=l.split(' = ').map(s=>s.trim());return [nk(a),b]}));
export const playersTable=new Map(lines('players.txt').map(l=>{const [name,role,style,rating]=l.split('|').map(s=>s.trim());
  const steps=rating.includes(':')?rating.split(/\s+/).map(x=>{const [y,r]=x.split(':');return [2000+ +y,+r]}):[[2000,+rating]];
  return [nk(name),{name,role,style:style[0]==='-'?null:style[0],slot:style[1]||null,steps}]}));
export const canon=name=>{const k=nk(name);if(alias.has(k))return alias.get(k);const p=playersTable.get(k);if(p)return p.name;
  return name.replace(/\.(?=\S)/g,'. ').replace(/\s+/g,' ').trim()};
export function loadDataset(){
  const file=fs.readdirSync(path.join(ROOT,'data')).find(f=>/^IPL_Auction_Game_Metadata.*\.md$/.test(f));
  const md=fs.readFileSync(path.join(ROOT,'data',file),'utf8');
  const m=md.match(/^```json\r?\n([\s\S]*?)\r?\n```\s*$/m);if(!m)throw new Error('Missing IPL dataset');const d=JSON.parse(m[1]);
  // Newer official lists live beside the .md as data/season-<year>-*.json and fill in that season.
  for(const f of fs.readdirSync(path.join(ROOT,'data')).sort()){const y=/^season-(\d{4})-.*\.json$/.exec(f)?.[1];
    if(y&&d.seasons[y])Object.assign(d.seasons[y],JSON.parse(fs.readFileSync(path.join(ROOT,'data',f),'utf8')))}
  return d;
}
