// Local progression for completed camera-mode runs only.
export function createProgress(raw={}){
 const safe=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
 const medals=[{id:'first',label:'Pierwszy bieg',field:'runs',target:1,color:'#4de2c7'},{id:'runner',label:'Kilometr na torach',field:'distance',target:1000,color:'#ffca58'},{id:'collector',label:'Łowca monet',field:'coins',target:100,color:'#ee8dff'},{id:'hero',label:'Mistrz misji',field:'missions',target:10,color:'#76b8ff'}];
 const data={runs:safe(raw?.runs),distance:safe(raw?.distance),coins:safe(raw?.coins),missions:safe(raw?.missions),best:{easy:safe(raw?.best?.easy),normal:safe(raw?.best?.normal),hard:safe(raw?.best?.hard)},trail:'first'};
 const unlocked=()=>medals.filter(m=>data[m.field]>=m.target);
 data.trail=unlocked().some(m=>m.id===raw?.trail)?raw.trail:'first';
 function record(g){const before=new Set(unlocked().map(m=>m.id));data.runs++;data.distance+=safe(g.distance);data.coins+=safe(g.coins);data.missions+=safe(g.missionDone?.length);if(Object.hasOwn(data.best,g.difficulty))data.best[g.difficulty]=Math.max(data.best[g.difficulty],safe(g.score));return unlocked().filter(m=>!before.has(m.id));}
 function choose(id){if(id!=='first'&&!unlocked().some(m=>m.id===id))return false;data.trail=id;return true;}
 return {data,medals,record,unlocked,choose,color:()=>medals.find(m=>m.id===data.trail)?.color||'#4de2c7'};
}
