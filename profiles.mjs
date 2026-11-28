import {createProgress,cleanRecordBook,putRecord,validRecordKey} from './progress.mjs';
// Four independent local profiles; no server or account.
export function createProfiles(raw,legacy={},legacyDifficulty='normal'){
 const outfits=[{id:'classic',label:'Klockowy odkrywca',light:'#29a7b3',dark:'#167984',cap:'#513522'},{id:'fire',label:'Ognisty',light:'#ff9865',dark:'#be3c35',cap:'#ffd064'},{id:'space',label:'Kosmiczny',light:'#aeb6ff',dark:'#5752ad',cap:'#9c82e8'},{id:'forest',label:'Leśny',light:'#b2e477',dark:'#49864b',cap:'#e4b75c'}];
 const avatars=['🚆','⚡','🚀','🌟','🐱','🤖','🦊','🐼'];
 const num=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
 const name=(v,i)=>typeof v==='string'&&v.trim()?v.trim().slice(0,20):'Gracz '+(i+1);
 const difficulty=v=>['easy','normal','hard'].includes(v)?v:'normal';
 const cleanHistory=rows=>Array.isArray(rows)?rows.filter(x=>x&&typeof x==='object').slice(0,30).map(x=>({date:typeof x.date==='string'?x.date.slice(0,30):'',distance:num(x.distance),seconds:num(x.seconds),coins:num(x.coins),score:num(x.score),jumps:num(x.jumps),difficulty:difficulty(x.difficulty),category:validRecordKey(x.category)?x.category:x.category==='unranked'?'unranked':'legacy'})):[];
 const sportStats=raw=>Object.fromEntries(['boxing','goalkeeper'].map(k=>[k,{runs:num(raw?.[k]?.runs),best:Object.fromEntries(['easy','normal','hard'].map(d=>[d,num(raw?.[k]?.best?.[d])])),hits:num(raw?.[k]?.hits),modeRecords:cleanRecordBook(raw?.[k]?.modeRecords)}]));
 const slots=Array.from({length:4},(_,i)=>{
  const x=raw?.version===1&&Array.isArray(raw.slots)?raw.slots[i]:null;
  return {id:i,name:name(x?.name,i),avatar:avatars.includes(x?.avatar)?x.avatar:avatars[i],outfit:outfits.some(o=>o.id===x?.outfit)?x.outfit:'classic',difficulty:difficulty(x?.difficulty??(i===0?legacyDifficulty:'normal')),progress:x?.progress&&typeof x.progress==='object'?x.progress:(!raw||raw.version!==1)&&i===0?legacy:{},seconds:num(x?.seconds),jumps:num(x?.jumps),history:cleanHistory(x?.history),sports:sportStats(x?.sports)};
 });
 function select(i){return Number.isInteger(i)&&i>=0&&i<slots.length?slots[i]:null;}
 function edit(i,values){const p=select(i);if(!p)return false;p.name=name(values.name,i);if(avatars.includes(values.avatar))p.avatar=values.avatar;if(outfits.some(o=>o.id===values.outfit))p.outfit=values.outfit;return true;}
 function record(i,g,date,category='legacy'){const p=select(i);if(!p)return false;const row={date:typeof date==='string'?date.slice(0,30):'',distance:num(g.distance),seconds:num(g.activeSeconds),coins:num(g.coins),score:num(g.score),jumps:num(g.jumps),difficulty:difficulty(g.difficulty),category:validRecordKey(category)?category:category==='unranked'?'unranked':'legacy'};p.seconds+=row.seconds;p.jumps+=row.jumps;p.history.unshift(row);p.history=p.history.slice(0,30);return true;}
 function recordSport(i,kind,level,g,key='legacy'){const p=select(i);if(!p||!Object.hasOwn(p.sports,kind)||!['easy','normal','hard'].includes(level))return false;const a=p.sports[kind];a.runs++;a.hits+=num(g.hit);if(key==='legacy')a.best[level]=Math.max(a.best[level],num(g.score));else putRecord(a.modeRecords,key,level,g.score);return true;}
 return {slots,avatars,outfits,select,edit,record,recordSport,serialize:()=>({version:1,slots}),outfit:i=>outfits.find(o=>o.id===select(i)?.outfit)||outfits[0]};
}

// Portable, local-only backup. Reject incompatible or incomplete envelopes before replacing anything.
export const BACKUP_LIMIT=512*1024;
export function exportProfiles(profiles,date=new Date().toISOString()){
 const data=profiles.serialize();
 return JSON.stringify({format:'move-profiles',version:1,createdAt:date,profiles:{version:1,slots:data.slots.map(p=>({...p,progress:createProgress(p.progress).data}))}},null,2);
}
export function importProfiles(text){
 if(typeof text!=='string'||text.length>BACKUP_LIMIT||!text.trim())throw Error('Nieprawidłowy rozmiar kopii.');
 let raw;try{raw=JSON.parse(text);}catch{throw Error('Nieprawidłowy plik JSON.');}
 const p=raw?.profiles;
 if(raw?.format!=='move-profiles'||raw.version!==1||p?.version!==1||!Array.isArray(p.slots)||p.slots.length!==4)throw Error('Nieobsługiwany format kopii MOVE.');
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 if(!p.slots.every((s,i)=>obj(s)&&s.id===i&&typeof s.name==='string'&&obj(s.progress)&&Array.isArray(s.history)&&obj(s.sports)))throw Error('Kopia nie zawiera czterech poprawnych profili.');
 const next=createProfiles(p);for(const s of next.slots)s.progress=createProgress(s.progress).data;
 return next;
}
