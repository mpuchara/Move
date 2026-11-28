// MOVE Rail Rush – original implementation; design references in README.
export const DIFFICULTIES={easy:{label:'Łatwy',hp:4,speed:.78,spacing:1.28,double:.12},normal:{label:'Normalny',hp:3,speed:1,spacing:1,double:.36},hard:{label:'Trudny',hp:2,speed:1.18,spacing:.9,double:.52}};
export const POWERUPS={magnet:{label:'Magnes',seconds:10},armor:{label:'Tarcza',seconds:15},boost:{label:'Punkty ×2',seconds:12}};
export const MISSIONS=[{id:'distance',label:'Przebiegnij 200 m',field:'distance',target:200,reward:150},{id:'coins',label:'Zbierz 30 monet',field:'coins',target:30,reward:200},{id:'jumps',label:'Wykonaj 10 skoków',field:'jumps',target:10,reward:150},{id:'dodges',label:'Omiń 12 przeszkód',field:'dodges',target:12,reward:250},{id:'jet',label:'Uruchom jetpack 2 razy',field:'jets',target:2,reward:200}];
export const ROOF_HEIGHT=3.34;
export const RUN_SPEED_MULTIPLIER=1.35;
// Compatibility-mode tolerances are bounded in both time and world distance.
export const MAX_LATE_TRAVEL=2.5, PICKUP_EXIT=-3.0;
export function isActiveMotion(pose, g){return !!(pose?.visible&&(pose.full||pose.usable)&&(pose.pace>.15||g.duck||(!g.grounded&&!g.jet&&g.vy>0)));}
// TV mirroring latency is measured externally, not inferred from FPS.
export function reactionAllowance(tvMs=0,inferMs=0,poseFps=0){const tv=Number.isFinite(tvMs)?Math.max(0,Math.min(600,tvMs)):0;if(!tv)return 0;const ai=Number.isFinite(inferMs)?Math.max(0,inferMs):0,frame=Number.isFinite(poseFps)&&poseFps>0?500/poseFps:25;return Math.min(750,Math.round(tv+Math.max(50,Math.min(150,ai+frame+25))));}
export function tunnelAt(distance){const phase=((distance%780)+780)%780;return phase>=575&&phase<690;}
export function createGame(random=Math.random,difficulty='normal',allowanceMs=0){
 const grace=Number.isFinite(allowanceMs)?Math.max(0,Math.min(.75,allowanceMs/1000)):0;
 const config=Object.hasOwn(DIFFICULTIES,difficulty)?DIFFICULTIES[difficulty]:DIFFICULTIES.normal;
 const g={lane:0,x:0,y:0,vy:0,duck:false,pace:0,speed:0,distance:0,score:0,coins:0,hp:config.hp,maxHp:config.hp,difficulty:Object.hasOwn(DIFFICULTIES,difficulty)?difficulty:'normal',charge:0,jet:0,shield:0,objects:[],next:54,ended:false,notice:'',noticeTime:0,events:[],combo:0,maxCombo:0,magnet:0,armor:0,boost:0,jumps:0,dodges:0,jets:0,missionDone:[],missionReward:0,ground:0,grounded:true,roofMeters:0,graceMs:grace*1000};
 const emit=(type,extra={})=>{g.events.push({type,...extra});if(g.events.length>64)g.events.shift();};
 function drainEvents(){return g.events.splice(0);}
 function action(a){
  if(g.ended)return;
  if(a==='left')g.lane=Math.max(-1,g.lane-1);
  if(a==='right')g.lane=Math.min(1,g.lane+1);
  if(a==='jump'&&g.grounded&&!g.duck&&!g.jet&&g.vy<=0){g.grounded=false;g.vy=8.5;g.jumps++;emit('jump');}
  if(a==='jet'&&g.charge>0&&!g.jet){g.charge--;g.jets++;g.jet=7;g.grounded=false;g.ground=0;g.vy=0;g.notice='JETPACK!';g.noticeTime=2;emit('jet');}
 }
 function spawn(z){
  const lanes=[-1,0,1],blocked=lanes[Math.floor(random()*3)],roll=random();
  const type=roll<.23?'train':roll<.42?'movingTrain':roll<.61?'hurdle':roll<.80?'gate':'rampTrain';
  const safe=lanes.filter(l=>l!==blocked),trail=safe[Math.floor(random()*safe.length)];
  if(type==='rampTrain'){
   g.objects.push({type:'ramp',lane:blocked,z:z-8,length:8,height:ROOF_HEIGHT},{type:'train',lane:blocked,z,length:12,roof:true});
   for(let i=0;i<4;i++)g.objects.push({type:'coin',lane:blocked,z:z+1+i*2.4,length:.1,height:ROOF_HEIGHT+.75});
  }else if(type==='movingTrain'){
   g.objects.push({type:'movingTrain',lane:blocked,z:z+5,stopZ:z,length:9,motion:3.5});
  }else g.objects.push({type,lane:blocked,z,length:type==='train'?9:1.2});
  if(random()<config.double)g.objects.push({type:'train',lane:safe.find(l=>l!==trail),z:z+2,length:8});
  for(let i=0;i<5;i++)g.objects.push({type:'coin',lane:trail,z:z-5+i*2.7,length:.1});
  const bonus=random();if(bonus<.50){const type=bonus<.18?'pack':bonus<.30?'magnet':bonus<.40?'armor':'boost';g.objects.push({type,lane:trail,z:z+10,length:.2});}
 }
 function support(){
  let height=0;
  for(const o of g.objects){
   if(o.hit||Math.abs(g.x-o.lane)>.40)continue;
   const along=g.distance-o.z;
   if(along<0||along>o.length)continue;
   if(o.type==='ramp'){const h=(o.height||ROOF_HEIGHT)*along/o.length;if(h<=g.y+.40)height=Math.max(height,h);}
   if(o.type==='train'&&(g.y>=ROOF_HEIGHT-.10||(o.roof&&g.grounded&&g.ground>=ROOF_HEIGHT-.40)))height=Math.max(height,ROOF_HEIGHT);
  }
  return height;
 }
 function step(dt,input={}){
  if(g.ended)return;
  if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.05,dt);
  g.duck=!!input.duck&&!g.jet&&g.grounded;
  g.pace+=(Math.max(0,Math.min(1,input.pace||0))-g.pace)*Math.min(1,dt*7);
  const runSpeed=RUN_SPEED_MULTIPLIER*Math.pow(g.pace,.80)*(10+Math.min(12,g.distance/150))*config.speed;
  const target=g.jet>0?Math.max(18,runSpeed)*1.20:runSpeed;
  g.speed+=(target-g.speed)*Math.min(1,dt*5.5);
  const d=g.speed*dt;g.distance+=d;g.score+=d*(g.boost>0?2:1);
  g.x+=(g.lane-g.x)*Math.min(1,dt*20);
  for(const key of ['magnet','armor','boost'])g[key]=Math.max(0,g[key]-dt);
  g.shield=Math.max(0,g.shield-dt);g.noticeTime=Math.max(0,g.noticeTime-dt);
  while(g.next<g.distance+95){spawn(g.next);g.next+=Math.max(39,(30+random()*11)*config.spacing*RUN_SPEED_MULTIPLIER);}
  for(const o of g.objects)if(o.type==='movingTrain'&&!o.hit&&o.z-g.distance<55)o.z=Math.max(o.stopZ??o.z,o.z-(o.motion||3.5)*dt);
  if(g.jet>0){g.ground=0;g.grounded=false;g.jet=Math.max(0,g.jet-dt);g.y+=(4.6-g.y)*Math.min(1,dt*6);if(!g.jet)emit('jetEnd');}
  else {const floor=support();const wasGrounded=g.grounded;g.ground=floor;if(wasGrounded&&g.vy<=0&&floor>=g.y-.12){g.y=floor;g.vy=0;g.grounded=true;}else{g.vy-=22*dt;g.y+=g.vy*dt;if(g.y<=floor&&g.vy<=0){g.y=floor;g.vy=0;g.grounded=true;}else g.grounded=false;}if(g.grounded&&floor>=ROOF_HEIGHT-.05)g.roofMeters+=d;}
  for(const o of g.objects){
   const z=o.z-g.distance;
   if(o.hit||o.type==='ramp')continue;
   const pickup=o.type==='coin'||o.type==='pack'||Object.hasOwn(POWERUPS,o.type);
   const attracts=o.type==='coin'&&g.magnet>0;
   const aligned=Math.abs(g.x-o.lane)<=(attracts?2.2:g.jet&&pickup?1.15:.41);
   if(pickup){
    const range=attracts?4:1.6;
    // Once a pickup reaches its normal exit, retain it for the calibrated time.
    if(grace&&z<=-1.6&&o.pickupGrace===undefined)o.pickupGrace=grace;
    else if(o.pickupGrace!==undefined)o.pickupGrace=Math.max(0,o.pickupGrace-dt);
    if(aligned&&z<range&&(z> -1.6||(o.pickupGrace>0&&z>PICKUP_EXIT))&&(Math.abs(g.y+.75-(o.height??.75))<1.6||g.jet>0||attracts)){o.hit=true;if(o.type==='coin'){g.coins++;g.combo++;g.maxCombo=Math.max(g.maxCombo,g.combo);const points=10*Math.min(3,1+Math.floor(g.combo/5))*(g.boost>0?2:1);g.score+=points;emit('coin',{lane:o.lane,points});}else if(o.type==='pack'){g.charge=Math.min(3,g.charge+1);g.notice='Jetpack gotowy • ręce w górę';g.noticeTime=2.5;emit('pack',{lane:o.lane});}else{g[o.type]=POWERUPS[o.type].seconds;g.notice=POWERUPS[o.type].label+'!';g.noticeTime=2;emit('power',{power:o.type});}}
   }else{
    const overlap=z<.8&&z+o.length>-.5;
    const rampApproach=o.type==='train'&&o.roof&&z>0&&g.grounded&&g.ground>ROOF_HEIGHT-.45;
    const clears=g.jet>0||(o.type==='hurdle'&&g.y>.65)||(o.type==='gate'&&g.duck)||((o.type==='train'||o.type==='movingTrain')&&(g.y>=ROOF_HEIGHT-.08||rampApproach));
    if(!aligned||clears||g.shield){delete o.pending;delete o.contactZ;continue;}
    if(!overlap&&o.pending===undefined)continue;
    if(grace&&o.pending===undefined){o.pending=grace;o.contactZ=z;continue;}
    if(o.pending!==undefined){o.pending-=dt;if(o.pending>1e-8&&o.contactZ-z<MAX_LATE_TRAVEL)continue;delete o.pending;delete o.contactZ;}
    if(g.armor>0){g.armor=0;g.shield=1.5;o.hit=true;g.notice='Tarcza ochroniła Cię!';g.noticeTime=1.4;emit('block');}
    else {g.hp--;g.combo=0;emit('hit');g.shield=1.5;g.notice='Uważaj!';g.noticeTime=1.1;o.hit=true;g.ended=g.hp<=0;if(g.ended)emit('end');}
   }
  }
  for(const o of g.objects)if(!['coin','pack','magnet','armor','boost','ramp'].includes(o.type)&&!o.hit&&!o.passed&&o.pending===undefined&&o.z+o.length<g.distance-.5){o.passed=true;g.dodges++;}
  for(const mission of MISSIONS)if(!g.missionDone.includes(mission.id)&&g[mission.field]>=mission.target){g.missionDone.push(mission.id);g.missionReward+=mission.reward;g.score+=mission.reward;emit('mission',{id:mission.id,points:mission.reward});}
  for(const o of g.objects)if(o.type==='coin'&&!o.hit&&!o.missed&&o.z<g.distance-1.6&&!(o.pickupGrace>0&&o.z-g.distance>PICKUP_EXIT)){o.missed=true;g.combo=0;}
  g.objects=g.objects.filter(o=>(o.z+o.length>g.distance-5||o.pending!==undefined||(o.pickupGrace>0&&o.z-g.distance>PICKUP_EXIT))&&!(['coin','pack','magnet','armor','boost'].includes(o.type)&&o.hit));
 }
 return {g,step,action,drainEvents};
}

export function createMotion(){
 const defaults={lane:.19,jump:.065,duck:.28,run:.050};
 let thresholds={...defaults},base=null,samples=[],start=0,prev=null,lane=0,lastJump=-1e9,duckStart=null,handsStart=null,handsLatched=false,lastStep=-1e9,lastLeg=0,pace=0,lastSeen=null,jumpArmed=true,duck=false,legAt=-1e9,partialSince=null,lastReliable=-1e9,filteredLane=0,quietSince=null,stepInterval=430,noiseFloor=.035;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const percentile=(xs,p)=>{const a=xs.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?a[Math.floor((a.length-1)*p)]:0;};
 function tune(kind,values){
  const v=percentile(values.map(x=>Math.abs(x)),.85);
  if(values.filter(Number.isFinite).length<6||v<({lane:.12,jump:.075,duck:.18,run:.045}[kind]??Infinity))return false;
  const cfg={lane:[.40,.15,.45],jump:[.40,.055,.14],duck:[.52,.20,.75],run:[.35,.035,.12]}[kind];
  if(!cfg)return false;
  thresholds[kind]=clamp(v*cfg[0],kind==='run'?Math.max(cfg[1],noiseFloor):cfg[1],cfg[2]);return true;
 }
 function reset(){base=null;samples=[];start=0;prev=null;lane=0;lastJump=-1e9;duckStart=null;handsStart=null;handsLatched=false;lastStep=-1e9;lastLeg=0;pace=0;lastSeen=null;jumpArmed=true;duck=false;legAt=-1e9;partialSince=null;lastReliable=-1e9;filteredLane=0;quietSince=null;stepInterval=430;noiseFloor=.035;thresholds={...defaults};}
 function update(p,t,aspect=16/9,mirror=true,world=null){
  const visible=(i,min=.55)=>p?.[i]&&Number.isFinite(p[i].x)&&Number.isFinite(p[i].y)&&(p[i].visibility??1)>min&&p[i].x>.015&&p[i].x<.985&&p[i].y>.015&&p[i].y<.985;
  const upper=[0,11,12,23,24].every(i=>visible(i)),min=base ? .40 : .55,lk=visible(25,min),rk=visible(26,min),la=visible(27,min),ra=visible(28,min),knees=lk&&rk,ankles=la&&ra,legs=knees&&ankles,full=upper&&[25,26,27,28].every(i=>visible(i));
  const singleLeft=lk&&la,singleRight=rk&&ra,lower=knees||ankles||singleLeft||singleRight,reliable=upper&&lower;
  if(reliable){lastReliable=t;partialSince=null;}else if(partialSince===null)partialSince=t;
  const grace=!!base&&upper&&t-lastReliable<=240;
  if(!upper||(!base&&!full)||(!lower&&!grace)){
   if(!base){samples=[];start=0;}prev=null;duckStart=null;handsStart=null;handsLatched=true;duck=false;pace=0;lastLeg=0;quietSince=null;jumpArmed=false;
   return {ready:!!base,visible:false,full:false,usable:false,progress:0,pace:0,duck:false,events:[],lane};
  }
  const x=i=>(mirror?1-p[i].x:p[i].x)*aspect,y=i=>p[i].y,avg=(a,b)=>(a+b)/2;
  const sh=Math.max(.07,Math.hypot(x(11)-x(12),y(11)-y(12))),hip=avg(y(23),y(24)),shoulder=avg(y(11),y(12)),center=avg(x(23),x(24)),feet=ankles?avg(y(27),y(28)):base.feet;
  const kneeAngle=(i,j,k)=>{if(!world||![i,j,k].every(n=>world[n]&&['x','y','z'].every(a=>Number.isFinite(world[n][a]))&&(world[n].visibility??1)>.4))return null;const a=['x','y','z'].map(d=>world[i][d]-world[j][d]),b=['x','y','z'].map(d=>world[k][d]-world[j][d]),n=Math.hypot(...a)*Math.hypot(...b);return n>.00001?Math.acos(clamp(a.reduce((sum,v,n)=>sum+v*b[n],0)/n,-1,1)):null;};
  const ka=kneeAngle(23,25,27),kb=kneeAngle(24,26,28),flex=ka!==null&&kb!==null?(kb-ka)*.45:null;
  if(!base){
   if(!samples.length)start=t;
   if(samples.length&&t-samples[samples.length-1].at>550){samples=[];start=t;}
   const anchor=samples[0];
   if(anchor&&(Math.abs(hip-anchor.hip)>sh*.17||Math.abs(center-anchor.center)>sh*.20||Math.abs(sh-anchor.sh)>anchor.sh*.15)){samples=[];start=t;}
   samples.push({hip,shoulder,center,sh,feet,leftFoot:y(27),rightFoot:y(28),leftKnee:y(25),rightKnee:y(26),kneeDiff:(y(25)-y(26))/sh,ankleDiff:(y(27)-y(28))/sh,flex,at:t});
   if(t-start>=1500&&samples.length>=12){base={};for(const k of ['hip','shoulder','center','sh','feet','leftFoot','rightFoot','leftKnee','rightKnee','kneeDiff','ankleDiff'])base[k]=percentile(samples.map(v=>v[k]),.5);base.flex=samples.filter(v=>Number.isFinite(v.flex)).length>=8?percentile(samples.map(v=>v.flex),.5):null;noiseFloor=clamp(2.5*percentile(samples.map(v=>Math.max(Math.abs(v.kneeDiff-base.kneeDiff),Math.abs(v.ankleDiff-base.ankleDiff))),.9),.035,.10);thresholds.run=Math.max(defaults.run,noiseFloor);lastSeen=t;}
   return {ready:!!base,visible:true,full,usable:full,progress:Math.min(1,(t-start)/1500,samples.length/12),pace:0,duck:false,events:[],lane};
  }
  const events=[],s=base.sh,rise=(base.hip-hip)/s,footRise=(base.feet-feet)/s,drop=Math.max((hip-base.hip)/s,(shoulder-base.shoulder)/s),off=(center-base.center)/s,lean=(avg(x(11),x(12))-center)/s;
  const rawLane=off+clamp(lean,-.65,.65)*(pace>.25?.58:.95);
  // Speed-adaptive smoothing: small jitter is suppressed, deliberate moves pass almost immediately.
  const laneDelta=Math.abs(rawLane-filteredLane);filteredLane+= (rawLane-filteredLane)*(laneDelta>.16?.92:laneDelta>.07?.65:.28);if(Math.abs(rawLane)<.045)filteredLane=rawLane;const lateral=filteredLane;
  const dt=prev?(t-prev.t)/1000:0,valid=dt>.008&&dt<.55&&lastSeen!==null&&t-lastSeen<600;
  const vy=valid?(rise-prev.rise)/dt:0,shoulderRise=(base.shoulder-shoulder)/s,bothFeet=ankles?Math.min((base.leftFoot-y(27))/s,(base.rightFoot-y(28))/s):0;
  if(!valid||dt>=.25){jumpArmed=false;handsStart=null;duckStart=null;duck=false;}
  // Returning after a stalled capture must not convert stale motion into a fresh gesture.
  if(!valid&&prev&&dt>=.25){pace=0;lastLeg=0;lastStep=-1e9;quietSince=null;}
  if(rise<.065&&(!ankles||footRise<.065)&&valid&&dt<.25&&reliable)jumpArmed=true;
  const diff=knees?(y(25)-y(26))/s-(base.kneeDiff||0):0,ankle=ankles?(y(27)-y(28))/s-(base.ankleDiff||0):0;
  // Alternating knees, ankles and optional 3D flexion vote for a step; no single noisy joint owns pace.
  const k=Math.abs(diff),f=Math.abs(ankle),r=thresholds.run,flexDelta=flex!==null&&base.flex!==null?flex-base.flex:0;
  const kneeVote=k>=r?Math.sign(diff):0,footVote=f>=Math.max(.035,r*.72)?Math.sign(ankle):0,flexVote=Math.abs(flexDelta)>=Math.max(.07,r*1.6)?-Math.sign(flexDelta):0;
  const coherent=kneeVote&&kneeVote===footVote;
  let leg=coherent?kneeVote:k>=r*1.25?kneeVote:f>=r*1.30?footVote:(kneeVote||footVote)&&flexVote===(kneeVote||footVote)?flexVote:0;
  // When one whole leg is occluded, measure the visible knee/ankle lift relative to hip, not image height.
  const lift=(i,key)=>(base[key]-y(i))/s-rise;
  if(!knees&&!ankles){if(singleLeft&&lift(25,'leftKnee')>r*1.25&&lift(27,'leftFoot')>r*.65)leg=-1;else if(singleRight&&lift(26,'rightKnee')>r*1.25&&lift(28,'rightFoot')>r*.65)leg=1;}
  // World landmark knee flexion resolves steps toward the camera when image-space lift is weak.
  if(!leg&&legs&&Math.abs(flexDelta)>.19&&Math.max(k,f)>r*.45)leg=flexVote;
  if(valid&&reliable){
   let target=lane;
   if(lateral< -thresholds.lane)target=-1;else if(lateral>thresholds.lane)target=1;else if(Math.abs(lateral)<thresholds.lane*.58)target=0;
   if(target!==lane){events.push(target>lane?'right':'left');lane=target;}
   const fastRise=vy>.22&&shoulderRise>thresholds.jump*.65;
   const bilateral=ankles&&bothFeet>.020&&footRise>.033&&Math.abs(ankle)<.38;
   const runningJump=pace<.25||(!leg&&Math.abs(ankle)<.12&&bothFeet>Math.max(.035,thresholds.jump*.55))||(bothFeet>.16&&Math.abs(ankle)<.16);
   // If feet are hidden, require a stronger synchronous torso lift and neutral knees.
   const obscuredJump=!ankles&&knees&&rise>thresholds.jump*1.65&&shoulderRise>thresholds.jump*1.40&&vy>.75&&k<r*.8&&pace<.25;
   if(jumpArmed&&dt<.25&&t-lastJump>420&&rise>thresholds.jump&&(bilateral&&runningJump&&(fastRise||bothFeet>.09)||obscuredJump)){events.push('jump');lastJump=t;jumpArmed=false;duckStart=null;duck=false;}
  }
  const bothBent=ka!==null&&kb!==null&&ka<2.35&&kb<2.35;
  if((drop>thresholds.duck||(bothBent&&drop>thresholds.duck*.65))&&vy<.8&&t-lastJump>350){if(duckStart===null)duckStart=t;}
  else if(drop<thresholds.duck*.58||vy>.8){duckStart=null;duck=false;}
  if(duckStart!==null&&t-duckStart>=90)duck=true;
  // Cadence is based on alternating peaks, not the number of frames. A static lifted knee expires.
  if(valid&&reliable&&!duck&&t-lastJump>220&&leg&&leg!==lastLeg&&t-lastStep>95){
   const interval=t-lastStep;
   if(lastLeg===0||leg!==lastLeg){
    if(interval<1600&&lastLeg!==0){stepInterval=clamp(stepInterval*.55+interval*.45,150,850);const cadence=clamp(430/stepInterval,.55,1);pace=Math.max(pace,pace*.25+cadence*.75);}
    else if(lastLeg===0)pace=Math.max(pace,.46);
    lastStep=t;lastLeg=leg;legAt=t;
   }
  }
  const hold=clamp(stepInterval*2.25,850,1500);
  if(t-lastStep>hold)pace=Math.max(0,pace-(valid?dt:0)*2.5);
  if(t-lastStep>1800)pace=0;
  if(reliable&&!leg&&k<r*.55&&f<r*.55){if(quietSince===null)quietSince=t;if(t-quietSince>=650&&pace<.05)lastLeg=0;}else quietSince=null;
  if(duck||t-lastJump<160)pace=Math.max(0,pace-(valid?dt:0)*.35);
  // A short occlusion holds the previous pace but never manufactures a gesture.
  const hands=visible(15)&&visible(16)&&y(15)<y(0)-.025&&y(16)<y(0)-.025;
  if(hands&&valid&&full){if(handsStart===null)handsStart=t;if(!handsLatched&&t-handsStart>=450){events.push('hands');handsLatched=true;}}
  else if(!hands){handsStart=null;handsLatched=false;}
  prev={t,rise};lastSeen=t;
  return {ready:true,visible:true,full,usable:reliable||grace,progress:1,pace,duck,events,lane,metrics:{lane:lateral,jump:Math.max(0,rise),duck:Math.max(0,drop),run:Math.max(k,f,Math.abs(flexDelta)),footRise,bothFeet,vy,cadence:t-lastStep<hold?pace:0,stepInterval,lower:knees?(ankles?'both':'knees'):(ankles?'ankles':singleLeft?'left leg':singleRight?'right leg':'hold')},thresholds:{...thresholds}};
 }
 return {update,reset,tune,getThresholds:()=>({...thresholds})};
}

/** Explicitly enabled rolling pose trace; numeric coordinates only, no camera frames, profile or identifiers. */
export function createMotionTrace(limit=720,minInterval=50){
 const indices=[0,11,12,15,16,23,24,25,26,27,28],worldIndices=[23,24,25,26,27,28];
 limit=Math.max(1,Math.min(720,Math.floor(limit)||720));minInterval=Math.max(40,minInterval);
 let frames=[],on=false,last=-Infinity,origin=null,sequence=0;
 const quant=(x)=>Number.isFinite(x)?Math.round(x*1000):null;
 const pack=(p,ids)=>ids.map(i=>p?.[i]?[quant(p[i].x),quant(p[i].y),quant(p[i].z),quant(p[i].visibility??1)]:null);
 function start(){frames=[];last=-Infinity;origin=null;sequence=0;on=true;}
 function stop(){on=false;}
 function sample(p,world,t,aspect,mirror,result,mode,extra=null){
  if(!on||!Number.isFinite(t)||t<last||t-last<minInterval&&!result?.events?.length&&!extra?.reason)return;
  if(origin===null)origin=t;last=t;
  const frame={seq:++sequence,t:Math.round(t-origin),a:quant(aspect),m:mirror?1:0,mode,p:pack(p,indices),w:pack(world,worldIndices),lane:result?.lane??0,pace:quant(result?.pace),duck:!!result?.duck,full:!!result?.full,usable:!!result?.usable,events:[...(result?.events||[])],...(extra?{health:extra}:{})};
  frames.push(frame);if(frames.length>limit)frames.shift();
 }
 return {start,stop,sample,get active(){return on;},get count(){return frames.length;},get sequence(){return sequence;},batch(after=0){return {format:'move-motion-trace',version:1,scale:1000,indices,worldIndices,frames:frames.filter(f=>f.seq>after)};},export(){return JSON.stringify({format:'move-motion-trace',version:1,scale:1000,indices,worldIndices,frames});}};
}

// Autosave only sends new samples; a failed write is retried on the next flush.
export function createTraceAutosave(trace,write,interval=3000){
 let sent=0,last=-Infinity,busy=false,inflight=0;
 return {reset(){sent=0;last=-Infinity;busy=false;inflight=0;},flush(now,force=false){if(busy&&now-last>8000)busy=false;if(busy||trace.sequence<=sent||(!force&&now-last<interval))return false;
 const batch=trace.batch(sent);if(!batch.frames.length)return false;
 const end=batch.frames[batch.frames.length-1].seq;last=now;busy=true;inflight=end;
 try{write(JSON.stringify(batch),end);}catch{busy=false;return false;}return true;},
 ack(end,ok){if(ok&&Number.isSafeInteger(end))sent=Math.max(sent,end);if(end===inflight)busy=false;},get pending(){return trace.sequence>sent;}};
}
