// MOVE Rail Rush – original implementation; design references in README.
export const DIFFICULTIES={easy:{label:'Łatwy',hp:4,speed:.78,spacing:1.28,double:.12},normal:{label:'Normalny',hp:3,speed:1,spacing:1,double:.36},hard:{label:'Trudny',hp:2,speed:1.18,spacing:.9,double:.52}};
export const POWERUPS={magnet:{label:'Magnes',seconds:10},armor:{label:'Tarcza',seconds:15},boost:{label:'Punkty ×2',seconds:12}};
export const MISSIONS=[{id:'distance',label:'Przebiegnij 200 m',field:'distance',target:200,reward:150},{id:'coins',label:'Zbierz 30 monet',field:'coins',target:30,reward:200},{id:'jumps',label:'Wykonaj 10 skoków',field:'jumps',target:10,reward:150},{id:'dodges',label:'Omiń 12 przeszkód',field:'dodges',target:12,reward:250},{id:'jet',label:'Uruchom jetpack 2 razy',field:'jets',target:2,reward:200}];
export const ROOF_HEIGHT=3.34;
// Compatibility-mode tolerances are bounded in both time and world distance.
export const MAX_LATE_TRAVEL=2.5, PICKUP_EXIT=-3.0;
export function isActiveMotion(pose, g){return !!(pose?.visible&&pose.full&&(pose.pace>.15||g.duck||(!g.grounded&&!g.jet&&g.vy>0)));}
// TV mirroring latency is measured externally, not inferred from FPS.
export function reactionAllowance(tvMs=0,inferMs=0,poseFps=0){const tv=Number.isFinite(tvMs)?Math.max(0,Math.min(600,tvMs)):0;if(!tv)return 0;const ai=Number.isFinite(inferMs)?Math.max(0,inferMs):0,frame=Number.isFinite(poseFps)&&poseFps>0?500/poseFps:25;return Math.min(750,Math.round(tv+Math.max(50,Math.min(150,ai+frame+25))));}
export function tunnelAt(distance){const phase=((distance%780)+780)%780;return phase>=575&&phase<690;}
export function createGame(random=Math.random,difficulty='normal',allowanceMs=0){
 const grace=Number.isFinite(allowanceMs)?Math.max(0,Math.min(.75,allowanceMs/1000)):0;
 const config=Object.hasOwn(DIFFICULTIES,difficulty)?DIFFICULTIES[difficulty]:DIFFICULTIES.normal;
 const g={lane:0,x:0,y:0,vy:0,duck:false,pace:0,speed:0,distance:0,score:0,coins:0,hp:config.hp,maxHp:config.hp,difficulty:Object.hasOwn(DIFFICULTIES,difficulty)?difficulty:'normal',charge:0,jet:0,shield:0,objects:[],next:42,ended:false,notice:'',noticeTime:0,events:[],combo:0,maxCombo:0,magnet:0,armor:0,boost:0,jumps:0,dodges:0,jets:0,missionDone:[],missionReward:0,ground:0,grounded:true,roofMeters:0,graceMs:grace*1000};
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
   if(o.type==='train'&&g.y>=ROOF_HEIGHT-.10)height=Math.max(height,ROOF_HEIGHT);
  }
  return height;
 }
 function step(dt,input={}){
  if(g.ended)return;
  if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.05,dt);
  g.duck=!!input.duck&&!g.jet&&g.grounded;
  g.pace+=(Math.max(0,Math.min(1,input.pace||0))-g.pace)*Math.min(1,dt*4);
  const runSpeed=g.pace*(10+Math.min(12,g.distance/150))*config.speed;
  const target=g.jet>0?Math.max(14,runSpeed)*1.20:runSpeed;
  g.speed+=(target-g.speed)*Math.min(1,dt*2.8);
  const d=g.speed*dt;g.distance+=d;g.score+=d*(g.boost>0?2:1);
  g.x+=(g.lane-g.x)*Math.min(1,dt*15);
  for(const key of ['magnet','armor','boost'])g[key]=Math.max(0,g[key]-dt);
  g.shield=Math.max(0,g.shield-dt);g.noticeTime=Math.max(0,g.noticeTime-dt);
  while(g.next<g.distance+95){spawn(g.next);g.next+=Math.max(30,(30+random()*11)*config.spacing);}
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
 const defaults={lane:.24,jump:.085,duck:.32,run:.075};
 let thresholds={...defaults},base=null,samples=[],start=0,prev=null,lane=0,lastJump=-1e9,duckStart=null,handsStart=null,handsLatched=false,lastStep=-1e9,lastLeg=0,pace=0,lastSeen=null,jumpArmed=true,duck=false,legAt=-1e9,partialSince=null;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const percentile=(xs,p)=>{const a=xs.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?a[Math.floor((a.length-1)*p)]:0;};
 function tune(kind,values){
  const v=percentile(values.map(x=>Math.abs(x)),.85);
  if(values.filter(Number.isFinite).length<6||v<({lane:.12,jump:.075,duck:.18,run:.06}[kind]??Infinity))return false;
  const cfg={lane:[.40,.15,.45],jump:[.40,.055,.14],duck:[.52,.20,.75],run:[.40,.045,.12]}[kind];
  if(!cfg)return false;
  thresholds[kind]=clamp(v*cfg[0],cfg[1],cfg[2]);return true;
 }
 function reset(){base=null;samples=[];start=0;prev=null;lane=0;lastJump=-1e9;duckStart=null;handsStart=null;handsLatched=false;lastStep=-1e9;lastLeg=0;pace=0;lastSeen=null;jumpArmed=true;duck=false;legAt=-1e9;partialSince=null;thresholds={...defaults};}
 function update(p,t,aspect=16/9,mirror=true){
  const visible=i=>p?.[i]&&(p[i].visibility??1)>.55&&p[i].x>.015&&p[i].x<.985&&p[i].y>.015&&p[i].y<.985;
  const upper=[0,11,12,23,24].every(visible), legs=[25,26,27,28].every(visible),full=upper&&legs;
  if(full)partialSince=null;else if(partialSince===null)partialSince=t;
  const partialExpired=partialSince!==null&&t-partialSince>250;
  if(!upper||(!base&&!full)||(!legs&&(!duck||partialExpired))){
   if(!base){samples=[];start=0;}prev=null;duckStart=null;handsStart=null;handsLatched=true;duck=false;pace=0;lastLeg=0;jumpArmed=false;
   return {ready:!!base,visible:false,full:false,progress:0,pace:0,duck:false,events:[],lane};
  }
  const x=i=>(mirror?1-p[i].x:p[i].x)*aspect,y=i=>p[i].y,avg=(a,b)=>(a+b)/2;
  const sh=Math.max(.07,Math.hypot(x(11)-x(12),y(11)-y(12))),hip=avg(y(23),y(24)),shoulder=avg(y(11),y(12)),center=avg(x(23),x(24)),feet=legs?avg(y(27),y(28)):base.feet;
  if(!base){
   if(!samples.length)start=t;
   if(samples.length&&t-samples[samples.length-1].at>250){samples=[];start=t;}
   const anchor=samples[0];
   if(anchor&&(Math.abs(hip-anchor.hip)>sh*.17||Math.abs(center-anchor.center)>sh*.20||Math.abs(sh-anchor.sh)>anchor.sh*.15)){samples=[];start=t;}
   samples.push({hip,shoulder,center,sh,feet,leftFoot:y(27),rightFoot:y(28),kneeDiff:(y(25)-y(26))/sh,ankleDiff:(y(27)-y(28))/sh,at:t});
   if(t-start>=1500&&samples.length>=12){base={};for(const k of ['hip','shoulder','center','sh','feet','leftFoot','rightFoot','kneeDiff','ankleDiff'])base[k]=percentile(samples.map(v=>v[k]),.5);lastSeen=t;}
   return {ready:!!base,visible:true,full,progress:Math.min(1,(t-start)/1500),pace:0,duck:false,events:[],lane};
  }
  const events=[],s=base.sh,rise=(base.hip-hip)/s,footRise=(base.feet-feet)/s,drop=Math.max((hip-base.hip)/s,(shoulder-base.shoulder)/s),off=(center-base.center)/s,lean=(avg(x(11),x(12))-center)/s;
  const lateral=off+clamp(lean,-.65,.65)*1.10;
  const dt=prev?(t-prev.t)/1000:0,valid=dt>.008&&dt<.25&&lastSeen!==null&&t-lastSeen<300;
  const vy=valid?(rise-prev.rise)/dt:0,shoulderRise=(base.shoulder-shoulder)/s,bothFeet=legs?Math.min((base.leftFoot-y(27))/s,(base.rightFoot-y(28))/s):0;
  if(!valid){jumpArmed=false;handsStart=null;duckStart=null;}
  if(rise<.09&&footRise<.08&&valid)jumpArmed=true;
  const diff=legs?(y(25)-y(26))/s-(base.kneeDiff||0):0,ankle=legs?(y(27)-y(28))/s-(base.ankleDiff||0):0;
  // Small steps: either coherent knee/ankle motion or a clear lift of one joint. Static poses cannot retrigger.
  const knee=Math.abs(diff),foot=Math.abs(ankle),coherent=Math.sign(diff)===Math.sign(ankle),leg=coherent&&knee>thresholds.run&&foot>.035?Math.sign(diff):knee>thresholds.run*1.65?Math.sign(diff):foot>thresholds.run*1.65?Math.sign(ankle):0;
  if(valid&&full){
   let target=lane;
   if(lateral< -thresholds.lane)target=-1;else if(lateral>thresholds.lane)target=1;else if(Math.abs(lateral)<thresholds.lane*.50)target=0;
   if(target!==lane){events.push(target>lane?'right':'left');lane=target;}
   if(jumpArmed&&legs&&t-lastJump>460&&rise>thresholds.jump&&shoulderRise>thresholds.jump*.65&&bothFeet>.025&&footRise>.045&&(vy>.18||bothFeet>.09)&&Math.abs(ankle)<.40){events.push('jump');lastJump=t;jumpArmed=false;duckStart=null;duck=false;}
  }
  if(drop>thresholds.duck&&vy<.8&&t-lastJump>350){if(duckStart===null)duckStart=t;}
  else if(drop<thresholds.duck*.65||vy>.8){duckStart=null;duck=false;}
  if(duckStart!==null&&t-duckStart>=120)duck=true;
  if(valid&&!duck&&!leg&&knee<thresholds.run*.55&&foot<thresholds.run*.55)lastLeg=0;
  if(valid&&!duck&&leg&&leg!==lastLeg&&t-lastStep>100){
   if(t-lastStep<1500){const cadence=clamp(420/(t-lastStep),.40,1);pace=Math.max(pace,pace*.30+cadence*.70);}
   else pace=Math.max(pace,.45);
   lastStep=t;lastLeg=leg;legAt=t;
  }
  if(!full)pace=0;
  if(t-lastStep>850)pace=Math.max(0,pace-(valid?dt:0)*2.5);
  const hands=visible(15)&&visible(16)&&y(15)<y(0)-.025&&y(16)<y(0)-.025;
  if(hands&&valid&&full){if(handsStart===null)handsStart=t;if(!handsLatched&&t-handsStart>=450){events.push('hands');handsLatched=true;}}
  else if(!hands){handsStart=null;handsLatched=false;}
  prev={t,rise};lastSeen=t;
  return {ready:true,visible:true,full,progress:1,pace,duck,events,lane,metrics:{lane:lateral,jump:Math.max(0,rise),duck:Math.max(0,drop),run:Math.abs(diff),footRise,bothFeet,vy,cadence: t-lastStep<900?pace:0},thresholds:{...thresholds}};
 }
 return {update,reset,tune,getThresholds:()=>({...thresholds})};
}
