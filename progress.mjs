// Ranking categories freeze the actual applied tolerance at run start.
export function recordClass(mode,ms=0){
 if(mode==='direct')return {key:'direct',ms:0};
 if(mode!=='mirror'&&mode!=='lan')return {key:'unranked',ms:0};
 const allowance=Math.max(0,Math.min(750,Math.ceil((Number.isFinite(ms)?ms:0)/25)*25));
 return {key:mode+'-'+allowance,ms:allowance};
}
export function validRecordKey(key){return key==='direct'||typeof key==='string'&&/^(mirror|lan)-(0|[1-9][0-9]{0,2})$/.test(key)&&Number(key.split('-')[1])<=750&&Number(key.split('-')[1])%25===0;}
export function recordLabel(key){if(key==='legacy')return 'Historyczne';if(key==='direct')return 'Bez kompensacji';if(!validRecordKey(key))return 'Bez rankingu';return (key.startsWith('lan-')?'MOVE Sync':'Smart View')+' • '+key.split('-')[1]+' ms';}
export function cleanRecordBook(raw){const result={};for(const [key,row] of Object.entries(raw&&typeof raw==='object'?raw:{})){if(validRecordKey(key))result[key]=Object.fromEntries(['easy','normal','hard'].map(d=>[d,Number.isFinite(row?.[d])?Math.max(0,Math.floor(row[d])):0]));}return result;}
export function putRecord(book,key,difficulty,score){if(!validRecordKey(key)||!['easy','normal','hard'].includes(difficulty)||!Number.isFinite(score))return false;const row=book[key]??(book[key]={easy:0,normal:0,hard:0});row[difficulty]=Math.max(row[difficulty],Math.max(0,Math.floor(score)));return true;}
export function recordText(book,legacy={},difficulty=null){const rows=Object.entries(book||{}).filter(([k])=>validRecordKey(k)).sort(([a],[b])=>a==='direct'?-1:b==='direct'?1:a.localeCompare(b));const format=r=>difficulty?(r[difficulty]||0)+' pkt':['easy','normal','hard'].map(d=>(r[d]||0)).join(' / ')+' pkt';const result=rows.map(([k,r])=>recordLabel(k)+': '+format(r));if(Object.values(legacy).some(v=>v>0))result.push('Historyczne (nieporównywalne): '+format(legacy));return result.join('\n')||'Brak rekordów';}
// Local progression for completed camera-mode runs only.
export function createProgress(raw={}){
 const safe=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
 const medals=[{id:'first',label:'Pierwszy bieg',field:'runs',target:1,color:'#4de2c7'},{id:'runner',label:'Kilometr na torach',field:'distance',target:1000,color:'#ffca58'},{id:'collector',label:'Łowca monet',field:'coins',target:100,color:'#ee8dff'},{id:'hero',label:'Mistrz misji',field:'missions',target:10,color:'#76b8ff'}];
 const data={runs:safe(raw?.runs),distance:safe(raw?.distance),coins:safe(raw?.coins),missions:safe(raw?.missions),best:{easy:safe(raw?.best?.easy),normal:safe(raw?.best?.normal),hard:safe(raw?.best?.hard)},trail:'first',modeRecords:cleanRecordBook(raw?.modeRecords)};
 const unlocked=()=>medals.filter(m=>data[m.field]>=m.target);
 data.trail=unlocked().some(m=>m.id===raw?.trail)?raw.trail:'first';
 function record(g,key='legacy'){const before=new Set(unlocked().map(m=>m.id));data.runs++;data.distance+=safe(g.distance);data.coins+=safe(g.coins);data.missions+=safe(g.missionDone?.length);if(key==='legacy'&&Object.hasOwn(data.best,g.difficulty))data.best[g.difficulty]=Math.max(data.best[g.difficulty],safe(g.score));else putRecord(data.modeRecords,key,g.difficulty,g.score);return unlocked().filter(m=>!before.has(m.id));}
 function choose(id){if(id!=='first'&&!unlocked().some(m=>m.id===id))return false;data.trail=id;return true;}
 return {data,medals,record,unlocked,choose,color:()=>medals.find(m=>m.id===data.trail)?.color||'#4de2c7'};
}
