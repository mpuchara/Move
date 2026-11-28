// Explicit snapshot allow-list: never send camera, landmarks, profile identifiers or history.
const num=(v,d=0)=>Number.isFinite(v)?v:d;
const copy=(o,keys)=>Object.fromEntries(keys.map(k=>[k,num(o?.[k])]));
const modes=['players','games','menu','tv','loading','calibrating','personal','ready','playing','paused','lost','ended','profile','rewards'];
const kinds=['rail','boxing','goalkeeper'],types=['train','movingTrain','ramp','gate','hurdle','coin','pack','magnet','armor','boost'];
const railKeys=['x','y','ground','pace','speed','distance','score','coins','hp','maxHp','charge','jet','shield','armor','boost','magnet','combo','noticeTime','roofMeters','jumps','dodges','jets'];
const objectIds=new WeakMap();let objectSequence=0;
function id(o){if(!objectIds.has(o))objectIds.set(o,++objectSequence);return objectIds.get(o);}
export function makeSnapshot({seq,run,mode,kind,rail,sport,zones,outfit,particles,flash,detail,highlighted,control,tracking,startIn,startBlock}){
 const g={...copy(rail,railKeys),duck:!!rail?.duck,grounded:!!rail?.grounded,notice:String(rail?.notice||'').slice(0,100),missionDone:(rail?.missionDone||[]).filter(x=>['distance','coins','jumps','dodges','jet'].includes(x)),objects:(rail?.objects||[]).filter(o=>types.includes(o.type)&&!o.hit).slice(0,180).map(o=>({id:id(o),type:o.type,...copy(o,['lane','z','length']),height:Number.isFinite(o.height)?o.height:undefined,roof:!!o.roof}))};
 const sp=sport?{...copy(sport,['score','seconds','hit','miss','combo','noticeTime']),notice:String(sport.notice||'').slice(0,100),target:sport.target?{...copy(sport.target,['zone','age','limit','grace'])}:null}:null;
 const color=(x,f)=>/^#[0-9a-f]{6}$/i.test(x||'')?x:f;
 return {v:1,startIn:Math.max(0,Math.min(5,Math.ceil(num(startIn,5)))),startBlock:['tv','pose'].includes(startBlock)?startBlock:'',control:control==='camera'?'camera':'demo',tracking:!!tracking,seq:num(seq),run:num(run),mode:modes.includes(mode)?mode:'menu',kind:kinds.includes(kind)?kind:'rail',rail:g,sport:sp,zones:(zones||[]).filter(z=>Number.isInteger(z)&&z>=0&&z<6),outfit:{dark:color(outfit?.dark,'#167984'),light:color(outfit?.light,'#29a7b3'),cap:color(outfit?.cap,'#513522')},particles:(particles||[]).slice(-65).map(p=>({...copy(p,['x','y','r','life','max']),label:typeof p.label==='string'?p.label.slice(0,16):undefined,color:color(p.color,'#ffde65')})),flash:num(flash),detail:Math.max(0,Math.min(2,num(detail,1))),highlighted:Math.max(0,Math.min(2,num(highlighted)))};
}
export function createClockSync(){
 let samples=[];
 return {observe(sent,received,server){const rtt=received-sent;if(![sent,received,server].every(Number.isFinite)||rtt<0||rtt>1500)return; samples.push({rtt,offset:server-(sent+received)/2});samples=samples.slice(-20);},stats(){if(!samples.length)return {rtt:null,offset:0,buffer:70};const ranked=[...samples].sort((a,b)=>a.rtt-b.rtt),best=ranked.slice(0,Math.max(1,Math.ceil(ranked.length/3))),offset=best.reduce((s,x)=>s+x.offset,0)/best.length;return {rtt:ranked[0].rtt,offset,buffer:Math.max(55,Math.min(140,Math.ceil(ranked[Math.floor((ranked.length-1)*.8)].rtt+40)))};}};
}
export function createSnapshotBuffer(){
 let frames=[],sampledAt=null;
 function push(packet){const s=packet?.state;if(!s||s.v!==1||!Number.isFinite(packet.at)||!Number.isFinite(s.seq))return false;const prev=frames[frames.length-1];if(prev&&(s.seq<=prev.state.seq||packet.at<prev.at))return false;if(prev&&(s.run!==prev.state.run||s.mode!==prev.state.mode||s.kind!==prev.state.kind))frames=[];frames.push(packet);frames=frames.slice(-12);return true;}
 function sample(at){if(!frames.length){sampledAt=null;return null;}let a=frames[0],b=null;for(const x of frames){if(x.at<=at)a=x;else{b=x;break;}}sampledAt=a.at;if(!b||a===b||a.state.mode!=='playing'||b.at<=a.at)return a.state;const t=Math.max(0,Math.min(1,(at-a.at)/(b.at-a.at))),lerp=(x,y)=>x+(y-x)*t;const state={...a.state,rail:{...a.state.rail},sport:a.state.sport?{...a.state.sport}:null};for(const k of ['x','y','ground','distance','pace','speed'])state.rail[k]=lerp(a.state.rail[k],b.state.rail[k]);const byId=new Map(b.state.rail.objects.map(o=>[o.id,o]));state.rail.objects=a.state.rail.objects.map(o=>{const n=byId.get(o.id);return n?{...o,z:lerp(o.z,n.z)}:o;});if(state.sport?.target&&b.state.sport?.target&&state.sport.target.zone===b.state.sport.target.zone&&b.state.sport.target.age>=state.sport.target.age)state.sport.target={...state.sport.target,age:lerp(state.sport.target.age,b.state.sport.target.age)};return state;}
 return {push,sample,sampledAt:()=>sampledAt,size:()=>frames.length,clear(){frames=[];sampledAt=null;}};
}
