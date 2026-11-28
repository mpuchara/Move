import {ROOF_HEIGHT,POWERUPS} from './engine.mjs';
export function createRenderer(ctx){
 // Perspective renderer: original procedural graphics, no copied assets.
 function rounded(x,y,w,h,r){if(typeof ctx.roundRect==='function')ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);}
 const W=1280,H=720, horizon=236, focal=610, camY=5.0, camZ=7, laneW=2.3;
 function P(x,y,z){const d=Math.max(.4,z+camZ);return [W/2+x*focal/d,horizon+(camY-y)*focal/d];}
 function poly(points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fill();}
 function worldPoly(points,color){poly(points.map(p=>P(...p)),color);}
 function box(x,z,w,h,len,colors,y=0){
  const l=x-w/2,r=x+w/2,f=z,b=z+len;
  worldPoly([[l,y,f],[l,y+h,f],[l,y+h,b],[l,y,b]],colors[1]);
  worldPoly([[r,y,f],[r,y+h,f],[r,y+h,b],[r,y,b]],colors[1]);
  worldPoly([[l,y+h,f],[r,y+h,f],[r,y+h,b],[l,y+h,b]],colors[2]);
  worldPoly([[l,y,f],[r,y,f],[r,y+h,f],[l,y+h,f]],colors[0]);
 }
 function rectWorld(x,y,z,w,h,color){worldPoly([[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]],color);}
 function circle(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
 // Screen-space labels keep obstacle instructions readable without changing collision geometry.
 function warning(o,z){const [x,y]=P(o.lane*laneW,o.type==='gate'?3.25:o.type==='hurdle'?1.5:3.85,z);const text=o.type==='gate'?'SCHYL SIĘ':o.type==='hurdle'?'SKOCZ':'ZMIEŃ TOR';const size=Math.max(15,Math.min(25,34-z*.65));ctx.font='900 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';const w=ctx.measureText(text).width+26;ctx.fillStyle='#10263eec';ctx.beginPath();rounded(x-w/2,y-size*.85,w,size*1.7,8);ctx.fill();ctx.strokeStyle='#ffe18b';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#ffe18b';ctx.fillText(text,x,y);ctx.textBaseline='alphabetic';}
 function drawTrain(o,z,detailLevel){
  const x=o.lane*laneW, palettes=[['#ed6650','#a8323c','#f8b8a0'],['#318eaf','#235773','#a0e3e5'],['#e5ac38','#a56a25','#ffe4a3']],colors=palettes[((Math.floor(o.z/26)+o.lane+3)%3+3)%3];
  const front=Math.max(-3.3,z),back=z+o.length;if(back<=front)return;
  box(x,front,1.98,3.05,back-front,colors,.10);
  box(x,front+.18,1.72,.19,Math.max(.05,back-front-.30),['#98a7af','#5d7381','#c4d2d7'],3.15);
  rectWorld(x,1.65,front-.02,1.61,1.02,'#152c44');
  rectWorld(x-.4,1.80,front-.03,.68,.70,'#6ac9dc');rectWorld(x+.4,1.80,front-.03,.68,.70,'#6ac9dc');
  rectWorld(x,2.38,front-.04,1.3,.09,'#c7f7ff');
  rectWorld(x,2.79,front-.04,1.1,.20,'#14283d');rectWorld(x,2.84,front-.05,.78,.06,'#ffdf89');
  for(const s of [-1,1])rectWorld(x+s*.88,.45,front-.06,.09,2.48,'#ffffff55');
  if(detailLevel>0&&z<35){for(const s of [-1,1]){const p=P(x+s*.68,.97,front-.05),r=Math.max(2,34/(front+camZ));circle(...p,r*2.2,'#ffed8722');circle(...p,r*1.35,'#ffed8744');}}
  rectWorld(x,.25,front-.03,1.89,.25,'#253a49');rectWorld(x,.63,front-.03,1.94,.18,'#f3d37d');
  rectWorld(x,1.38,front-.03,.62,.15,'#152c44');
  if(o.type==='movingTrain'){const p=P(x,2.95,front-.05);ctx.fillStyle='#ffdc66';ctx.font='bold '+Math.max(8,Math.min(18,180/(front+camZ)))+'px system-ui';ctx.textAlign='center';ctx.fillText('!',p[0],p[1]);}
  if(o.roof){const end=back;for(const dx of [-.65,.65])worldPoly([[x+dx-.035,ROOF_HEIGHT+.01,front],[x+dx+.035,ROOF_HEIGHT+.01,front],[x+dx+.035,ROOF_HEIGHT+.01,end],[x+dx-.035,ROOF_HEIGHT+.01,end]],'#ffe6a0');}
  for(const a of [-.68,.68]){const p=P(x+a,.97,front-.04),r=Math.max(1,13/(front+camZ));circle(...p,r*1.35,'#b3a17a');circle(...p,r,'#fff5b4');}
  const side=x>0?x-.996:x+.996;
  if(z>65&&detailLevel===0)return;
  for(let i=1.25;i<o.length-.8;i+=1.75){const a=Math.max(front,z+i),b=Math.min(back,z+i+1.15);if(b<=a)continue;worldPoly([[side,1.62,a],[side,2.48,a],[side,2.48,b],[side,1.62,b]],'#1b3f58');worldPoly([[side,2.26,a],[side,2.41,a],[side,2.41,b],[side,2.26,b]],'#84d0de');}
  for(let i=1;i<o.length;i+=3.5){const p=P(side,.22,z+i);if(z+i>front)circle(...p,Math.max(1,115/(z+i+camZ))*.22,'#202e39');}
 }
 function drawRamp(o,z){
  const x=o.lane*laneW,w=.98,front=Math.max(-3.3,z),back=z+o.length;if(back<=front)return;
  const h=t=>ROOF_HEIGHT*Math.max(0,Math.min(1,(t-z)/o.length));
  worldPoly([[x-w,0,front],[x-w,h(front),front],[x-w,h(back),back],[x-w,0,back]],'#59687b');
  worldPoly([[x+w,0,front],[x+w,h(front),front],[x+w,h(back),back],[x+w,0,back]],'#43586c');
  worldPoly([[x-w,h(front),front],[x+w,h(front),front],[x+w,h(back),back],[x-w,h(back),back]],'#829ca8');
  for(let i=0;i<8;i++){const a=Math.max(front,z+i),b=Math.min(back,z+i+.18);if(b<=a)continue;worldPoly([[x-w,h(a)+.015,a],[x+w,h(a)+.015,a],[x+w,h(b)+.015,b],[x-w,h(b)+.015,b]],i%2?'#f7d16b':'#40566a');}
  const a=Math.max(front,z+2),b=Math.min(back,z+4);if(b>a)worldPoly([[x-.50,h(a)+.025,a],[x+.50,h(a)+.025,a],[x,h(b)+.025,b]],'#f7e9bc');
 }
 function drawTunnel(distance){
  const period=Math.floor(distance/780)*780,start=period+575,end=period+690;
  const near=Math.max(-2,start-distance),far=Math.min(120,end-distance);
  if(far<=near||near>120)return;
  const l=-5.4,r=5.4,ceiling=8.4;
  worldPoly([[l,0,near],[l,ceiling,near],[l,ceiling,far],[l,0,far]],'#35465a');
  worldPoly([[r,0,near],[r,ceiling,near],[r,ceiling,far],[r,0,far]],'#26394f');
  worldPoly([[l,ceiling,near],[r,ceiling,near],[r,ceiling,far],[l,ceiling,far]],'#23354a');
  for(let abs=start;abs<end;abs+=12){const z=abs-distance;if(z<near||z>far)continue;
   box(l,z,.23,ceiling,.25,['#708395','#4a6074','#a2b3bf']);box(r,z,.23,ceiling,.25,['#708395','#4a6074','#a2b3bf']);
   worldPoly([[l,ceiling-.22,z],[r,ceiling-.22,z],[r,ceiling-.22,z+.28],[l,ceiling-.22,z+.28]],'#71859b');
   for(const x of [-3.8,3.8])worldPoly([[x-.3,ceiling-.25,z],[x+.3,ceiling-.25,z],[x+.3,ceiling-.25,z+.8],[x-.3,ceiling-.25,z+.8]],'#ffe5a0');
  }
 }
 function drawObject(o,z,now,g,detailLevel){
  const x=o.lane*laneW;
  if(o.type==='train'||o.type==='movingTrain')drawTrain(o,z,detailLevel);
  if(o.type==='ramp')drawRamp(o,z);
  if(o.type==='hurdle'){box(x,z,1.9,.75,.3,['#fa7439','#ab3e23','#ffca73']);for(let i=-1;i<=1;i++)rectWorld(x+i*.55,.18,z-.02,.23,.39,'#fff4d8');}
  if(o.type==='gate'){box(x-.87,z,.16,2.8,.22,['#e7b73a','#94652b','#ffe39b']);box(x+.87,z,.16,2.8,.22,['#e7b73a','#94652b','#ffe39b']);box(x,z,1.95,.45,.28,['#f6c640','#b97921','#fff0ad'],1.2);}
  if(o.type==='coin'){const height=g.jet>0&&Math.abs(g.x-o.lane)<1.2?Math.max(o.height??.75,g.y+.9):(o.height??.75);const p=P(x,height+.09*Math.sin(now*.006+o.z),z),r=Math.max(2,Math.min(31,130/(z+camZ))),spin=.20+.8*Math.abs(Math.cos(now*.006+o.z*.15));ctx.fillStyle='#d98412';ctx.beginPath();ctx.ellipse(p[0]+r*.13,p[1],r*spin,r,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffd44b';ctx.beginPath();ctx.ellipse(p[0],p[1],r*spin,r,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff4a8';ctx.lineWidth=Math.max(1,r*.13);ctx.stroke();if(spin>.45){ctx.fillStyle='#c98519';ctx.fillRect(p[0]-r*.10,p[1]-r*.45,r*.20,r*.90);}}
  if(Object.hasOwn(POWERUPS,o.type)){const p=P(x,.9+.14*Math.sin(now*.004+o.z),z),r=Math.max(3,Math.min(33,190/(z+camZ))),color={magnet:'#e65c8a',armor:'#5dafff',boost:'#f8c853'}[o.type];circle(...p,r*1.1,'#15344a');circle(...p,r,color);ctx.fillStyle='#fff';ctx.font='900 '+Math.max(8,Math.floor(r*1.1))+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText({magnet:'M',armor:'T',boost:'×2'}[o.type],p[0],p[1]);ctx.textBaseline='alphabetic';}
  if(o.type==='pack'){const y=.70+.12*Math.sin(now*.004+o.z);box(x,z,.64,.78,.5,['#0d9fa0','#106d83','#abfff0'],y);for(const d of [-.40,.40])box(x+d,z,.24,.68,.4,['#b1dae4','#4d93aa','#e8fbff'],y);rectWorld(x,y+.28,z-.03,.32,.28,'#fff4aa');}
 }
 function draw(now,state,outfit,particles=[],flash=0,detailLevel=1){
  const detail=detailLevel,g=state,zone=Math.floor(g.distance/260)%3,theme=[{name:'Zielone przedmieścia',sky:'#239fdb',mist:'#c7f5ff',ground:'#75c65b',build:'#80b7c9',light:'#99c9cf'},{name:'Dworzec miejski',sky:'#5375af',mist:'#d4e5ee',ground:'#90a3a2',build:'#6b7d96',light:'#abb9c5'},{name:'Złota godzina',sky:'#a867a3',mist:'#ffe2ae',ground:'#9aa568',build:'#9c829c',light:'#c5a5a2'}][zone];const sky=ctx.createLinearGradient(0,0,0,horizon+150);sky.addColorStop(0,theme.sky);sky.addColorStop(1,theme.mist);ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  circle(1030,zone===2?155:89,zone===2?55:44,zone===2?'#ffd19d':'#fff6b8');
  for(let i=0;i<(detail===0?3:5);i++){const x=((i*280+100-g.distance*.13)%1450+1450)%1450-80;circle(x,92+(i%3)*27,26,'#e6f9ff');circle(x+32,88+(i%3)*27,35,'#e6f9ff');circle(x+72,102+(i%3)*27,20,'#e6f9ff');}
  for(let i=0;i<14;i++){const x=i*102-40,y=155+(i*37%64);poly([[x,horizon+10],[x,y],[x+65,y],[x+65,horizon+10]],i%2?theme.build:theme.light);}
  ctx.fillStyle=theme.ground;ctx.fillRect(0,horizon,W,H-horizon);
  worldPoly([[-4.5,0,-1],[4.5,0,-1],[4.5,0,150],[-4.5,0,150]],'#626c79');
  if(detail>0){for(let lane=-1;lane<=1;lane++){const x=lane*laneW;worldPoly([[x-.98,.008,-1],[x+.98,.008,-1],[x+.98,.008,140],[x-.98,.008,140]],'#828895');}}
  for(const side of [-1,1])worldPoly([[side*3.9,0,-1],[side*5.6,0,-1],[side*5.6,0,150],[side*3.9,0,150]],'#d9d4c4');
  const offset=g.distance%2.1;
  ctx.fillStyle='#5b4740';ctx.beginPath();for(let j=(detail===0?30:55);j>=0;j--){const z=j*2.1-offset;if(z< -1.5||(detail<2&&j>22&&j%2))continue;for(let lane=-1;lane<=1;lane++){const x=lane*laneW;const pts=[[x-.83,.025,z],[x+.83,.025,z],[x+.83,.025,z+.32],[x-.83,.025,z+.32]].map(v=>P(...v));ctx.moveTo(...pts[0]);for(let k=1;k<4;k++)ctx.lineTo(...pts[k]);ctx.closePath();}}ctx.fill();
  for(let lane=-1;lane<=1;lane++)for(const r of [-.63,.63]){const x=lane*laneW+r;worldPoly([[x-.095,.035,-2],[x+.095,.035,-2],[x+.095,.035,140],[x-.095,.035,140]],'#364251');worldPoly([[x-.055,.065,-2],[x+.055,.065,-2],[x+.055,.065,140],[x-.055,.065,140]],'#e4edf0');}
  for(let j=(detail===0?5:10);j>=0;j--){const z=j*12-g.distance%12;if(z< -1)continue;for(const s of [-1,1]){const x=s*(6.1+(j%3)*.65);if(zone===1){box(x,z,2.4,3.2,5,['#b4b8b2','#798d98','#d9e3de']);rectWorld(x,1.0,z-.02,1.9,1.3,'#3b647d');box(x,z-.3,3.1,.18,5.6,['#4a788c','#34556e','#b3d5d9'],3.2);continue;}box(x,z,.34,2.25,.4,['#9c6845','#6d4633','#ba8756']);const p=P(x,3.15,z),r=900/(z+camZ);circle(...p,r*.75,'#258b5e');circle(p[0]-r*.33,p[1]+r*.13,r*.47,'#43b76a');circle(p[0]+r*.29,p[1]-r*.11,r*.48,'#60d073');}
   box(-4.6,z,.11,5.6,.12,['#637b8a','#3e525c','#b6c4ca']);box(4.6,z,.11,5.6,.12,['#637b8a','#3e525c','#b6c4ca']);worldPoly([[-4.6,5.5,z],[4.6,5.5,z],[4.6,5.58,z+.07],[-4.6,5.58,z+.07]],'#536675');
  }
  drawTunnel(g.distance);
  for(const x of [-2.3,0,2.3]){ctx.strokeStyle='#546477';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(...P(x,5.15,-1));ctx.lineTo(...P(x,5.15,140));ctx.stroke();}
  const objects=g.objects.filter(o=>!o.hit&&o.z+o.length-g.distance> -3.3&&o.z-g.distance<120).sort((a,b)=>b.z-a.z);
  for(const o of objects)drawObject(o,o.z-g.distance,now,g,detailLevel);
  const closest=new Map();for(const o of objects){const z=o.z-g.distance;if(z<9||z>28||!['train','movingTrain','gate','hurdle'].includes(o.type)||o.roof)continue;const prev=closest.get(o.lane);if(!prev||o.z<prev.z)closest.set(o.lane,o);}for(const o of closest.values())warning(o,o.z-g.distance);
  const x=g.x*laneW,p=P(x,g.y,0),scale=focal/camZ,bob=g.duck||!g.grounded?0:Math.sin(g.distance*2.2)*Math.min(4,g.pace*5),duck=g.duck?.58:1;
  if(g.armor>0){const bubble=P(x,g.y+1.1,0);ctx.beginPath();ctx.ellipse(bubble[0],bubble[1],50,99,0,0,Math.PI*2);ctx.strokeStyle='#7ed6ff';ctx.lineWidth=4;ctx.stroke();}
  if(g.shield===0||Math.floor(now/100)%2===0){
   const shadow=P(x,g.ground||0,0);ctx.fillStyle='rgba(15,28,44,.28)';ctx.beginPath();ctx.ellipse(shadow[0],shadow[1],34,9,0,0,Math.PI*2);ctx.fill();
   ctx.save();ctx.translate(p[0],p[1]+bob);ctx.scale(1,duck);
   const swing=g.jet?0:Math.sin(g.distance*2.3)*Math.min(24,g.pace*26),lift=!g.grounded&&!g.jet?18:0;
   // Articulated knees and elbows, driven by distance rather than wall clock.
   const legs=[];ctx.lineCap='round';ctx.lineJoin='round';
   for(const side of [-1,1]){const stride=side*swing,foot=[side*18-stride,-13-lift-Math.max(0,stride*.45)],knee=[side*16+stride*.32,-34-lift*.45-Math.max(0,stride*.15)];legs.push(foot);ctx.strokeStyle='#172c48';ctx.lineWidth=19;ctx.beginPath();ctx.moveTo(side*14,-52);ctx.lineTo(...knee);ctx.lineTo(...foot);ctx.stroke();ctx.strokeStyle='#3e5a80';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(side*14,-49);ctx.lineTo(...knee);ctx.stroke();
    ctx.strokeStyle='#d5a77f';ctx.lineWidth=13;ctx.beginPath();ctx.moveTo(side*29,-113);ctx.lineTo(side*40+stride*.42,-92+lift*.28);ctx.lineTo(side*35+stride*.8,-77-lift*.4);ctx.stroke();ctx.strokeStyle='#f6d2a4';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(side*40+stride*.42,-92+lift*.28);ctx.lineTo(side*35+stride*.8,-77-lift*.4);ctx.stroke();}
   const shirt=ctx.createLinearGradient(-34,0,34,0);shirt.addColorStop(0,outfit.dark);shirt.addColorStop(.45,outfit.light);shirt.addColorStop(1,outfit.dark);ctx.fillStyle=shirt;ctx.beginPath();rounded(-32,-131,64,78,15);ctx.fill();ctx.fillStyle='#173455';ctx.beginPath();rounded(-19,-121,38,51,9);ctx.fill();
   ctx.fillStyle='#f7cda5';ctx.beginPath();rounded(-25,-174,50,45,17);ctx.fill();ctx.fillStyle=outfit.cap;ctx.beginPath();rounded(-28,-180,56,22,10);ctx.fill();ctx.fillRect(-28,-165,62,7);
   for(const [fx,fy] of legs){ctx.strokeStyle='#10263e';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(fx-8,fy+4);ctx.lineTo(fx+9,fy+4);ctx.stroke();ctx.strokeStyle='#f4f8ff';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(fx-8,fy+2);ctx.lineTo(fx+9,fy+2);ctx.stroke();}
   if(g.jet>0){for(const i of [-1,1]){ctx.fillStyle='#a5dbe5';ctx.beginPath();rounded(i*20-10,-117,20,51,7);ctx.fill();const length=25+Math.sin(now*.035+i)*11;poly([[i*20-9,-67],[i*20+9,-67],[i*20,-67+length]],'#ff8735');poly([[i*20-4,-67],[i*20+4,-67],[i*20,-67+length*.65]],'#fff8b6');}}ctx.restore();
  }
  for(const p of particles){const alpha=Math.max(0,p.life/p.max);ctx.globalAlpha=alpha;if(p.label){ctx.font='bold 24px system-ui';ctx.textAlign='center';ctx.fillStyle=p.color;ctx.fillText(p.label,p.x,p.y);}else circle(p.x,p.y,p.r*alpha,p.color);}ctx.globalAlpha=1;if(flash>0){ctx.strokeStyle='rgba(255,60,70,'+Math.min(.8,flash*2)+')';ctx.lineWidth=22;ctx.strokeRect(0,0,W,H);}
  if(g.noticeTime>0){ctx.font='bold 30px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#163246';ctx.lineWidth=5;ctx.strokeText(g.notice,W/2,115);ctx.fillText(g.notice,W/2,115);}
 }
 function drawSport(now,state,kind,zones=[]){
  const g=state,boxing=kind==='boxing',bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,boxing?'#17233b':'#163b55');bg.addColorStop(1,boxing?'#492c49':'#237a55');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  ctx.textAlign='center';ctx.font='900 30px system-ui';ctx.fillStyle='#d5eff6';ctx.fillText(boxing?'TRAF W ŚWIECĄCĄ TARCZĘ':'OBROŃ PIŁKĘ W WYBRANEJ STREFIE',W/2,135);
  if(boxing){
   ctx.strokeStyle='#a5d6e144';ctx.lineWidth=3;for(const y of [195,285,515,605]){ctx.beginPath();ctx.moveTo(120,y);ctx.lineTo(1160,y);ctx.stroke();}
   for(let z=0;z<2;z++){const x=z?880:400,y=365,active=g.target?.zone===z;if(active){const pulse=5+3*Math.sin(now*.012);circle(x,y,151+pulse,'#ffcd6333');circle(x,y,145,'#ffcd6355');}circle(x,y,135,active?'#ffcd63':'#526278');circle(x,y,105,active?'#ed7052':'#34465b');circle(x,y,65,active?'#ffdc8c':'#526278');ctx.fillStyle='#fff';ctx.font='900 26px system-ui';ctx.fillText(z?'PRAWA':'LEWA',x,y+185);}
   if(g.target){const x=g.target.zone?880:400;ctx.beginPath();ctx.arc(x,365,145,-Math.PI/2,-Math.PI/2+2*Math.PI*Math.max(0,1-g.target.age/g.target.limit));ctx.lineWidth=9;ctx.strokeStyle='#fff';ctx.stroke();}
  }else{
   ctx.fillStyle='#143d4566';ctx.fillRect(220,190,840,380);ctx.strokeStyle='#b8e4d32c';ctx.lineWidth=1;ctx.beginPath();for(let x=240;x<1060;x+=28){ctx.moveTo(x,190);ctx.lineTo(x,570);}for(let y=210;y<570;y+=28){ctx.moveTo(220,y);ctx.lineTo(1060,y);}ctx.stroke();ctx.strokeStyle='#d6e8df';ctx.lineWidth=9;ctx.strokeRect(220,190,840,380);
   for(let z=0;z<6;z++){const x=220+(z%3)*280,y=190+Math.floor(z/3)*190;ctx.fillStyle=zones.includes(z)?'#49e2b960':'#ffffff09';ctx.fillRect(x+4,y+4,272,182);ctx.lineWidth=2;ctx.strokeStyle='#c1e6de80';ctx.strokeRect(x,y,280,190);}
   if(g.target){const z=g.target.zone,x=360+(z%3)*280,y=285+Math.floor(z/3)*190,p=Math.min(1,g.target.age/g.target.limit),bx=640+(x-640)*p,by=160+(y-160)*p;circle(x,y,55,'#f9d66b55');circle(bx,by,12+34*p,'#f3f5ec');circle(bx,by,4+10*p,'#253c45');}
  }
  if(g.combo>=2){ctx.font='900 25px system-ui';ctx.fillStyle='#ffdc85';ctx.fillText('SERIA ×'+g.combo,W/2,590);}
  if(g.noticeTime>0){ctx.font='900 38px system-ui';ctx.fillStyle='#ffe18b';ctx.fillText(g.notice,W/2,635);}
 }

 return {draw,drawSport,P,W,H,laneW};
}
