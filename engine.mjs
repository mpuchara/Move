// MOVE Rail Rush – original implementation; design references in README.
export function createGame(random=Math.random){
 const g={lane:0,x:0,y:0,vy:0,duck:false,pace:0,speed:0,distance:0,score:0,coins:0,hp:3,charge:0,jet:0,shield:0,objects:[],next:42,ended:false,notice:'',noticeTime:0};
 function action(a){
  if(g.ended)return;
  if(a==='left')g.lane=Math.max(-1,g.lane-1);
  if(a==='right')g.lane=Math.min(1,g.lane+1);
  if(a==='jump'&&g.y<.03&&!g.duck&&!g.jet)g.vy=8.5;
  if(a==='jet'&&g.charge>0&&!g.jet){g.charge--;g.jet=7;g.vy=0;g.notice='JETPACK!';g.noticeTime=2;}
 }
 function spawn(z){
  const lanes=[-1,0,1], blocked=lanes[Math.floor(random()*3)],type=['train','hurdle','gate'][Math.floor(random()*3)];
  const safe=lanes.filter(l=>l!==blocked);
  const trail=safe[Math.floor(random()*safe.length)];
  g.objects.push({type,lane:blocked,z,length:type==='train'?9:1.2});
  if(random()<.36)g.objects.push({type:'train',lane:safe.find(l=>l!==trail),z:z+2,length:8});
  for(let i=0;i<5;i++)g.objects.push({type:'coin',lane:trail,z:z-5+i*2.7,length:.1});
  if(random()<.22)g.objects.push({type:'pack',lane:trail,z:z+10,length:.2});
 }
 function step(dt,input={}){
  if(g.ended)return;
  dt=Math.min(.05,Math.max(0,dt));
  g.duck=!!input.duck&&!g.jet&&g.y<.08;
  g.pace+=(Math.max(0,Math.min(1,input.pace||0))-g.pace)*Math.min(1,dt*4);
  const target=g.pace*(10+Math.min(12,g.distance/150));
  g.speed+=(target-g.speed)*Math.min(1,dt*2.8);
  const d=g.speed*dt;g.distance+=d;g.score+=d;
  g.x+=(g.lane-g.x)*Math.min(1,dt*15);
  g.shield=Math.max(0,g.shield-dt);g.noticeTime=Math.max(0,g.noticeTime-dt);
  if(g.jet>0){g.jet=Math.max(0,g.jet-dt);g.y+=(4.6-g.y)*Math.min(1,dt*6);}
  else {g.vy-=22*dt;g.y+=g.vy*dt;if(g.y<=0){g.y=0;g.vy=0;}}
  while(g.next<g.distance+95){spawn(g.next);g.next+=25+random()*11;}
  for(const o of g.objects){
   const z=o.z-g.distance;
   if(o.hit||Math.abs(g.x-o.lane)>.41)continue;
   if(o.type==='coin'||o.type==='pack'){
    if(z<1.6&&z> -1.6&&(g.y<2.2||g.jet>0)){o.hit=true;if(o.type==='coin'){g.coins++;g.score+=10;}else{g.charge=Math.min(3,g.charge+1);g.notice='Jetpack gotowy • ręce w górę';g.noticeTime=2.5;}}
   }else if(z<.8&&z+o.length>-.5){
    const clears=g.jet>0||(o.type==='hurdle'&&g.y>.65)||(o.type==='gate'&&g.duck)||(o.type==='train'&&g.y>3.1);
    if(!clears&&!g.shield){g.hp--;g.shield=1.5;g.notice='Uważaj!';g.noticeTime=1.1;o.hit=true;g.ended=g.hp<=0;}
   }
  }
  g.objects=g.objects.filter(o=>o.z+o.length>g.distance-5&&!((o.type==='coin'||o.type==='pack')&&o.hit));
 }
 return {g,step,action};
}

export function createMotion(){
 let base=null, samples=[], start=0, prev=null, lane=0, lastJump=-1e9, duckStart=0, handsStart=0,handsLatched=false, lastStep=-1e9, lastLeg=0, pace=0, lastSeen=0;
 function reset(){base=null;samples=[];start=0;prev=null;lane=0;lastJump=-1e9;duckStart=0;handsStart=0;handsLatched=false;lastStep=-1e9;lastLeg=0;pace=0;lastSeen=0;}
 function update(p,t,aspect=16/9,mirror=true){
  const visible=(i)=>p?.[i]&&(p[i].visibility??1)>.55&&p[i].x>.015&&p[i].x<.985&&p[i].y>.015&&p[i].y<.985;
  const full=[0,11,12,23,24,25,26,27,28].every(visible);
  if(!full){if(!base){samples=[];start=0;}prev=null;duckStart=0;handsStart=0;pace=0;lastLeg=0;return {ready:!!base,visible:false,progress:0,pace:0,duck:false,events:[]};}
  const x=i=>(mirror?1-p[i].x:p[i].x)*aspect, y=i=>p[i].y, avg=(a,b)=>(a+b)/2;
  const sh=Math.max(.07,Math.hypot(x(11)-x(12),y(11)-y(12))), hip=avg(y(23),y(24)), shoulder=avg(y(11),y(12)), center=avg(x(23),x(24)), feet=avg(y(27),y(28));
  if(!base){
   if(!samples.length)start=t;
   const prevSample=samples[samples.length-1];
   if(prevSample&&(Math.abs(hip-prevSample.hip)>sh*.13||Math.abs(center-prevSample.center)>sh*.16)){samples=[];start=t;}
   samples.push({hip,shoulder,center,sh,feet});
   if(t-start>=1500&&samples.length>=12){base={};for(const k of Object.keys(samples[0]))base[k]=samples.reduce((s,v)=>s+v[k],0)/samples.length;lastSeen=t;}
   return {ready:!!base,visible:true,progress:Math.min(1,(t-start)/1500),pace:0,duck:false,events:[]};
  }
  const events=[],s=base.sh, rise=(base.hip-hip)/s, footRise=(base.feet-feet)/s, drop=Math.max((hip-base.hip)/s,(shoulder-base.shoulder)/s), off=(center-base.center)/s;
  const dt=prev?(t-prev.t)/1000:0, valid=dt>.008&&dt<.25&&t-lastSeen<300;
  const vy=valid?(rise-prev.rise)/dt:0;
  if(valid){
   let target=lane;
   if(off<-.65)target=-1;else if(off>.65)target=1;else if(Math.abs(off)<.32)target=0;
   if(target!==lane){events.push(target>lane?'right':'left');lane+=Math.sign(target-lane);}
   if(t-lastJump>680&&rise>.20&&vy>.50&&footRise>.12){events.push('jump');lastJump=t;duckStart=0;}
  }
  if(drop>.32&&vy<.8){if(!duckStart)duckStart=t;}else duckStart=0;
  const duck=!!duckStart&&t-duckStart>120;
  const diff=(y(25)-y(26))/s, ankle=(y(27)-y(28))/s;
  const leg=Math.abs(diff)>.17&&Math.abs(ankle)>.13&&Math.sign(diff)===Math.sign(ankle)?Math.sign(diff):0;
  if(valid&&!duck&&leg&&leg!==lastLeg&&t-lastStep>140){if(lastLeg&&t-lastStep<950)pace=Math.min(1,pace+.48);lastStep=t;lastLeg=leg;}
  if(t-lastStep>680)pace=Math.max(0,pace-(valid?dt:0)*2.1);
  const hands=visible(15)&&visible(16)&&y(15)<y(0)-.025&&y(16)<y(0)-.025;
  if(hands){if(!handsStart)handsStart=t;if(!handsLatched&&t-handsStart>=450){events.push('hands');handsLatched=true;}}else{handsStart=0;handsLatched=false;}
  prev={t,rise};lastSeen=t;
  return {ready:true,visible:true,progress:1,pace,duck,events,lane};
 }
 return {update,reset};
}
