// Short motion-controlled arcade games, independent of Rail Rush.
export function createSports(kind='boxing',difficulty='normal',random=Math.random,allowanceMs=0){
 const grace=Number.isFinite(allowanceMs)?Math.max(0,Math.min(.75,allowanceMs/1000)):0;
 const boxing=kind==='boxing',limit=30,rate={easy:1.9,normal:1.55,hard:1.18}[difficulty]||1.55;
 const g={kind,score:0,seconds:limit,hit:0,miss:0,combo:0,maxCombo:0,target:null,ended:false,notice:'',noticeTime:0};
 let wait=.65,previous=-1,events=[];
 function emit(type){events.push({type});}
 function spawn(){let zone=Math.floor(random()*(boxing?2:6));if(zone===previous)zone=(zone+1)%(boxing?2:6);previous=zone;g.target={zone,age:0,limit:rate,grace};}
 function success(){g.hit++;g.combo++;g.maxCombo=Math.max(g.combo,g.maxCombo);g.score+=100+Math.min(5,g.combo-1)*20;g.target=null;wait=.34;g.notice=boxing?'CELNY CIOS!':'OBRONA!';g.noticeTime=.65;emit('coin');}
 function fail(){g.miss++;g.combo=0;g.target=null;wait=.34;g.notice=boxing?'Następny cel!':'GOL!';g.noticeTime=.65;emit('hit');}
 function action(a){if(g.ended||!g.target)return false;const zone=typeof a==='number'?a:-1;if(zone!==g.target.zone)return false;if(!boxing&&g.target.age+1e-8<g.target.limit)return false;success();return true;}
 function step(dt,input={}){if(g.ended||!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.05,dt);g.seconds=Math.max(0,g.seconds-dt);if(g.seconds<1e-8)g.seconds=0;g.noticeTime=Math.max(0,g.noticeTime-dt);
  if(g.target){g.target.age+=dt;if(!boxing&&input.zones?.includes(g.target.zone))action(g.target.zone);if(g.target&&g.target.age+1e-8>=g.target.limit+grace)fail();}
  else if(g.seconds>0){wait-=dt;if(wait<=0)spawn();}
  if(g.seconds===0&&!g.target){g.ended=true;emit('end');}
 }
 return {g,step,action,drainEvents:()=>events.splice(0)};
}

export function createSportsMotion(){
 let previous=null,armed=[false,false],last=[-1e9,-1e9];
 const visible=(p,i)=>p?.[i]&&(p[i].visibility??1)>.55&&Number.isFinite(p[i].x)&&Number.isFinite(p[i].y)&&p[i].x>.015&&p[i].x<.985&&p[i].y>.015&&p[i].y<.985;
 function reset(){previous=null;armed=[false,false];last=[-1e9,-1e9];}
 function update(p,t,aspect=16/9,mirror=true,world=null){
  if(![11,12,23,24].every(i=>visible(p,i))){reset();return {punches:[],zones:[]};}
  const x=i=>(mirror?1-p[i].x:p[i].x)*aspect,y=i=>p[i].y;
  const scale=Math.max(.07,Math.hypot(x(11)-x(12),y(11)-y(12))),cx=(x(11)+x(12))/2,cy=(y(11)+y(12))/2,hip=(y(23)+y(24))/2;
  const good3=i=>world?.[i]&&['x','y','z'].every(k=>Number.isFinite(world[i][k]))&&(world[i].visibility??1)>.55;const vec=(a,b)=>['x','y','z'].map(k=>world[a][k]-world[b][k]);const dist=(a,b)=>Math.hypot(...vec(a,b));const scale3=[11,12].every(good3)?dist(11,12):0;
  const dt=previous?(t-previous.t)/1000:0,valid=dt>.008&&dt<.25,punches=[],zones=[],extension=[null,null],spaces=[null,null];
  for(let j=0;j<2;j++){const sh=11+j,el=13+j,wr=15+j;if(![sh,el,wr].every(i=>visible(p,i))){armed[j]=false;continue;}
   const wx=x(wr),wy=y(wr),dx=(wx-cx)/scale,dy=(wy-cy)/scale;
   const col=dx<-.48?0:dx>.48?2:1,row=wy<(cy+hip)*.5?0:1;zones.push(row*3+col);
   const use3=scale3>.12&&scale3<.8&&[sh,el,wr].every(good3)&&dist(sh,el)>.08&&dist(el,wr)>.08;spaces[j]=use3?'3D':'2D';const upper=use3?vec(sh,el):[x(sh)-x(el),y(sh)-y(el)],lower=use3?vec(wr,el):[wx-x(el),wy-y(el)],a=Math.hypot(...upper),b=Math.hypot(...lower),straight=-upper.reduce((sum,v,i)=>sum+v*lower[i],0)/Math.max(.0001,a*b);
   const reach=use3?dist(sh,wr)/scale3:Math.hypot(wx-x(sh),wy-y(sh))/scale;extension[j]=reach;
   if(!valid||previous.spaces[j]!==spaces[j]){armed[j]=false;continue;}
   if(reach<.75||straight<.45)armed[j]=true;
   const speed=previous.extension[j]!==null?(reach-previous.extension[j])/dt:0;
   if(armed[j]&&reach>.90&&straight>.70&&speed>.9&&Math.abs(dy)<.75&&t-last[j]>350){punches.push((Math.abs(dx)<.3?x(sh)-cx:dx)<0?0:1);armed[j]=false;last[j]=t;}
  }
  previous={t,extension,spaces};return {punches:[...new Set(punches)],zones:[...new Set(zones)],spaces};
 }
 return {update,reset};
}
