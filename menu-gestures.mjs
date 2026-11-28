// Deliberate dwell gestures, with neutral rearming and tracking-gap rejection.
export function createMenuGestures(){
 let candidate='',since=0,last=null,locked=true;
 function reset(){candidate='';since=0;last=null;locked=true;}
 function update(p,t,aspect=16/9,mirror=true){
  const good=i=>p?.[i]&&(p[i].visibility??1)>.55&&Number.isFinite(p[i].x)&&Number.isFinite(p[i].y)&&p[i].x>.015&&p[i].x<.985&&p[i].y>.015&&p[i].y<.985;
  if(![0,11,12,23,24,15,16].every(good)||!Number.isFinite(t)){candidate='';last=null;locked=true;return {gesture:null,progress:0};}
  if(last!==null&&(t-last>300||t<=last)){candidate='';locked=true;}last=t;
  const x=i=>(mirror?1-p[i].x:p[i].x)*aspect,y=i=>p[i].y,sh=Math.max(.07,Math.hypot(x(11)-x(12),y(11)-y(12))),cx=(x(11)+x(12))/2,cy=(y(11)+y(12))/2,hip=(y(23)+y(24))/2;
  const up=[15,16].filter(i=>y(i)<y(0)-.025);
  const cross=(x(15)-x(16))*(x(11)-x(12))<0&&[15,16].every(i=>Math.abs(x(i)-cx)<sh*.65&&y(i)>cy&&y(i)<hip);
  let next=cross?'pause':up.length===2?'confirm':up.length===1?(x(up[0])<cx?'left':'right'):'';
  if(!next){candidate='';locked=false;return {gesture:null,progress:0};}
  if(locked)return {gesture:null,progress:0};
  if(next!==candidate){candidate=next;since=t;}
  const duration=next==='pause'?1400:900,progress=Math.min(1,(t-since)/duration);
  if(progress===1){locked=true;return {gesture:next,progress:1};}return {gesture:null,progress};
 }
 return {reset,update};
}

// Starting a calibrated round is independent of the stricter in-game menu gestures.
export function startArmsRaised(p){
 const good=(i,min=.35)=>p?.[i]&&Number.isFinite(p[i].y)&&(p[i].visibility??1)>=min&&p[i].y>=-.06&&p[i].y<=1.06;
 return [11,12,23,24].every(i=>good(i,.5))&&[[11,13,15],[12,14,16]].every(([s,e,w])=>{
  const torso=Math.max(.08,((p[23].y+p[24].y)-(p[11].y+p[12].y))/2),line=p[s].y-torso*.08;
  return good(w)?p[w].y<line:good(e)&&p[e].y<line;
 });
}
export function createReadyStart(countdown=5000,hold=450){
 let since=null,armsSince=null,last=null,fired=false;
 function reset(){since=armsSince=last=null;fired=false;}
 function update(now,valid,arms=false){
  if(!Number.isFinite(now)||!valid){reset();return {seconds:Math.ceil(countdown/1000),progress:0,start:false};}
  if(last!==null&&(now-last>350||now<last))reset();
  last=now;if(since===null)since=now;if(arms){if(armsSince===null)armsSince=now;}else armsSince=null;
  const remaining=Math.max(0,countdown-(now-since)),progress=armsSince===null?0:Math.min(1,(now-armsSince)/hold);
  const start=!fired&&(remaining===0||progress===1);if(start)fired=true;
  return {seconds:Math.ceil(remaining/1000),progress,start};
 }
 return {reset,update};
}
