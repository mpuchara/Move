import {ROOF_HEIGHT,POWERUPS} from './engine.mjs';
// Distance-driven gait remains deterministic on the TV receiver, and becomes still at rest.
export function runnerStride(g){
 const speed=Math.max(0,Number(g.speed)||0),pace=Math.max(0,Math.min(1,Number(g.pace)||0));
 if(g.jet>0)return {leg:0,arm:0,bob:0};
 if(g.duck)return {leg:0,arm:0,bob:0};
 if(!g.grounded)return {leg:.25,arm:.38,bob:0};
 const amplitude=Math.min(1,Math.max(pace,speed/9)),phase=g.distance*1.12;
 return {leg:Math.sin(phase)*.93*amplitude,arm:Math.sin(phase)*.80*amplitude,bob:.036*amplitude*(1-Math.cos(phase*2))};
}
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
 function warning(o,z){const [x,y]=P(o.lane*laneW,o.type==='gate'?3.25:o.type==='hurdle'?1.5:3.85,z);const text=o.type==='gate'?'SCHYL SIĘ':o.type==='hurdle'?'SKOCZ':'ZMIEŃ TOR';const size=Math.max(15,Math.min(25,34-z*.65));ctx.font='900 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';const w=ctx.measureText(text).width+26;ctx.fillStyle='#242b24ed';ctx.fillRect(x-w/2,y-size*.85,w,size*1.7);ctx.strokeStyle='#ffe18b';ctx.lineWidth=2;ctx.strokeRect(x-w/2,y-size*.85,w,size*1.7);ctx.fillStyle='#ffe18b';ctx.fillText(text,x,y);ctx.textBaseline='alphabetic';}
 // Original voxel materials; geometry is purely visual, collision remains in engine.mjs.
 const stone=['#81878a','#585f65','#b4b8b6'],wood=['#ad7944','#704829','#d6a86a'],leaf=['#3c873b','#25622e','#70b34b'],grass=['#6c9e39','#416b29','#93c753'];
 function pixelFace(x,y,z,w,h,color,seed){
  rectWorld(x,y,z,w,h,color);
  if(w<.2||h<.2)return;
  for(let i=0;i<5;i++){const a=((i*37+seed*17)%97)/97,b=((i*53+seed*11)%89)/89;rectWorld(x-w*.4+a*w*.7,y+h*.08+b*h*.68,z-.012,w*.14,h*.14,i%2?'#ffffff24':'#00000023');}
 }
 function drawTrain(o,z,detailLevel){
  const x=o.lane*laneW,front=Math.max(-3.3,z),back=z+o.length;if(back<=front)return;
  const length=back-front;
  // Block-built mining wagon, with the original roof height and hitbox.
  box(x,front,1.98,3.05,length,stone,.10);
  box(x,front,1.92,.28,length,wood,2.85);
  box(x,front,1.98,.24,length,['#43494b','#303639','#696e70'],.1);
  pixelFace(x,1.40,front-.025,1.58,1.12,'#65472c',2);
  for(const a of [-.70,.70]){rectWorld(x+a,.48,front-.04,.24,2.2,'#d3a26b');rectWorld(x+a,.78,front-.06,.24,.25,'#ffe8a0');}
  rectWorld(x,.45,front-.04,1.72,.23,'#bd8a52');
  if(detailLevel>0&&z<60){
   for(let i=1.1;i<length;i+=1.55){const a=front+i;for(const sign of [-1,1]){const side=x+sign*.997;worldPoly([[side,.45,a],[side,2.72,a],[side,2.72,Math.min(back,a+.14)],[side,.45,Math.min(back,a+.14)]],'#bd8a52');}}
  }
  if(o.roof)for(const d of [-.65,.65])worldPoly([[x+d-.04,ROOF_HEIGHT+.02,front],[x+d+.04,ROOF_HEIGHT+.02,front],[x+d+.04,ROOF_HEIGHT+.02,back],[x+d-.04,ROOF_HEIGHT+.02,back]],'#ffe6a0');
  if(o.type==='movingTrain')rectWorld(x,2.52,front-.07,.42,.23,'#ffb34a');
 }
 function drawRamp(o,z){
  const x=o.lane*laneW,w=.98,front=Math.max(-3.3,z),back=z+o.length;if(back<=front)return;
  const h=t=>ROOF_HEIGHT*Math.max(0,Math.min(1,(t-z)/o.length));
  worldPoly([[x-w,0,front],[x-w,h(front),front],[x-w,h(back),back],[x-w,0,back]],wood[1]);
  worldPoly([[x+w,0,front],[x+w,h(front),front],[x+w,h(back),back],[x+w,0,back]],wood[0]);
  worldPoly([[x-w,h(front),front],[x+w,h(front),front],[x+w,h(back),back],[x-w,h(back),back]],wood[2]);
  for(let i=0;i<o.length;i+=.8){const a=Math.max(front,z+i),b=Math.min(back,z+i+.11);if(b<=a)continue;worldPoly([[x-w,h(a)+.015,a],[x+w,h(a)+.015,a],[x+w,h(b)+.015,b],[x-w,h(b)+.015,b]],wood[1]);}
 }
 function drawTunnel(distance){
  const period=Math.floor(distance/780)*780,start=period+575,end=period+690;
  const near=Math.max(-2,start-distance),far=Math.min(120,end-distance);
  if(far<=near||near>120)return;
  const l=-5.4,r=5.4,ceiling=8.4;
  worldPoly([[l,0,near],[l,ceiling,near],[l,ceiling,far],[l,0,far]],'#625c52');
  worldPoly([[r,0,near],[r,ceiling,near],[r,ceiling,far],[r,0,far]],'#49473f');
  worldPoly([[l,ceiling,near],[r,ceiling,near],[r,ceiling,far],[l,ceiling,far]],'#514d44');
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
  if(o.type==='hurdle'){box(x,z,1.9,.75,.3,wood);for(const d of [-.65,0,.65])rectWorld(x+d,.12,z-.025,.19,.52,'#6d482b');}
  if(o.type==='gate'){box(x-.87,z,.16,2.8,.22,wood);box(x+.87,z,.16,2.8,.22,wood);box(x,z,1.95,.45,.28,wood,1.2);rectWorld(x,1.34,z-.02,1.7,.12,'#ffe5a0');}
  if(o.type==='coin'){const height=g.jet>0&&Math.abs(g.x-o.lane)<1.2?Math.max(o.height??.75,g.y+.9):(o.height??.75),y=height+.08*Math.sin(now*.006+o.z),w=.20+.38*Math.abs(Math.cos(now*.006+o.z*.15));box(x,z,w,.46,.30,['#30c58a','#148b60','#a4ffca'],y-.23);rectWorld(x,y-.07,z-.02,w*.45,.17,'#c7ffe6');}
  if(Object.hasOwn(POWERUPS,o.type)){const p=P(x,.9+.14*Math.sin(now*.004+o.z),z),r=Math.max(3,Math.min(33,190/(z+camZ))),color={magnet:'#e65c8a',armor:'#5dafff',boost:'#f8c853'}[o.type];ctx.fillStyle='#15344a';ctx.fillRect(p[0]-r-2,p[1]-r-2,r*2+4,r*2+4);ctx.fillStyle=color;ctx.fillRect(p[0]-r,p[1]-r,r*2,r*2);ctx.fillStyle='#fff';ctx.font='900 '+Math.max(8,Math.floor(r*1.1))+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText({magnet:'M',armor:'T',boost:'×2'}[o.type],p[0],p[1]);ctx.textBaseline='alphabetic';}
  if(o.type==='pack'){const y=.70+.12*Math.sin(now*.004+o.z);box(x,z,.64,.78,.5,['#0d9fa0','#106d83','#abfff0'],y);for(const d of [-.40,.40])box(x+d,z,.24,.68,.4,['#b1dae4','#4d93aa','#e8fbff'],y);rectWorld(x,y+.28,z-.03,.32,.28,'#fff4aa');}
 }
 function draw(now,state,outfit,particles=[],flash=0,detailLevel=1){
  const detail=detailLevel,g=state,zone=Math.floor(g.distance/260)%3;
  const theme=[
   {sky:'#79bdeb',mist:'#c6ecff',ground:'#83b64b',turf:grass,dirt:['#95623c','#71452b','#ae8250'],leaves:leaf,mountain:'#8da67c'},
   {sky:'#89cbe6',mist:'#e8f4eb',ground:'#d8bd78',turf:['#c9ac62','#a28a51','#f0d99c'],dirt:['#b79b61','#8d7449','#dbc48a'],leaves:['#568d4b','#386939','#86b869'],mountain:'#c4b38a'},
   {sky:'#91b8e4',mist:'#edf7ff',ground:'#cbdfe8',turf:['#d3e6ee','#9dbbc9','#f6fcff'],dirt:['#8796a2','#677785','#afbec6'],leaves:['#357c72','#275a59','#76ad9d'],mountain:'#a2bbc9'}
  ][zone];
  const sky=ctx.createLinearGradient(0,0,0,horizon+150);sky.addColorStop(0,theme.sky);sky.addColorStop(1,theme.mist);ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#fff5bc';ctx.fillRect(1000,54,78,78);
  for(let i=0;i<(detail===0?3:5);i++){const x=((i*280+100-g.distance*.13)%1450+1450)%1450-80,y=65+(i%3)*37;ctx.fillStyle='#e7f7ff';ctx.fillRect(x,y+15,126,24);ctx.fillRect(x+24,y,64,39);ctx.fillStyle='#ffffff';ctx.fillRect(x+24,y,64,14);}
  // Stepped silhouette, independent of the course geometry.
  for(let i=0;i<16;i++){const x=i*86-30,h=26+(i*37%85);ctx.fillStyle=theme.mountain;ctx.fillRect(x,horizon-h,90,h+2);ctx.fillRect(x+14,horizon-h-19,52,19);}
  ctx.fillStyle=theme.ground;ctx.fillRect(0,horizon,W,H-horizon);
  worldPoly([[-4.5,0,-1],[4.5,0,-1],[4.5,0,150],[-4.5,0,150]],'#77726a');
  for(let lane=-1;lane<=1;lane++){const x=lane*laneW;worldPoly([[x-1.08,.008,-1],[x+1.08,.008,-1],[x+1.08,.008,140],[x-1.08,.008,140]],lane===0?'#aaa59a':'#97958b');}
  const tile=2.1,offset=g.distance%tile,base=Math.floor(g.distance/tile);
  for(let j=(detail===0?22:42);j>=0;j--){const z=j*tile-offset;if(z< -1.5||(detail<2&&j>22&&j%2))continue;for(const side of [-1,1]){const a=side*3.6,b=side*5.7;worldPoly([[a,0,z],[b,0,z],[b,0,z+tile],[a,0,z+tile]],(base+j)%2?theme.turf[0]:theme.turf[2]);if(detail>0&&j<13)worldPoly([[side*4.2,.01,z+.2],[side*4.7,.01,z+.2],[side*4.7,.01,z+.75],[side*4.2,.01,z+.75]],theme.turf[1]);}}
  ctx.fillStyle='#6d4a2d';ctx.beginPath();for(let j=(detail===0?30:55);j>=0;j--){const z=j*tile-offset;if(z< -1.5||(detail<2&&j>22&&j%2))continue;for(let lane=-1;lane<=1;lane++){const x=lane*laneW,pts=[[x-.83,.025,z],[x+.83,.025,z],[x+.83,.025,z+.32],[x-.83,.025,z+.32]].map(v=>P(...v));ctx.moveTo(...pts[0]);for(let k=1;k<4;k++)ctx.lineTo(...pts[k]);ctx.closePath();}}ctx.fill();
  for(let lane=-1;lane<=1;lane++)for(const r of [-.63,.63]){const x=lane*laneW;worldPoly([[x-.095,.035,-2],[x+.095,.035,-2],[x+.095,.035,140],[x-.095,.035,140]],'#514941');worldPoly([[x-.055,.065,-2],[x+.055,.065,-2],[x+.055,.065,140],[x-.055,.065,140]],'#e0d9c6');}
  const step=12,cell=Math.floor(g.distance/step);
  for(let j=(detail===0?5:10);j>=0;j--){const z=j*step-g.distance%step;if(z< -1)continue;for(const side of [-1,1]){const n=cell+j,x=side*(7.2+(n%3)*.65),h=.65+(n%3)*.35;
   box(x,z,3.1,h,4.4,theme.dirt);box(x,z,3.1,.22,4.4,theme.turf,h);
   if(zone===1){box(x,z+.6,.75,2.4,.75,theme.leaves,h+.22);box(x+side*.65,z+.6,.65,.6,.65,theme.leaves,h+1.45);}
   else{box(x,z+.6,.65,2.1,.65,wood,h+.22);box(x,z,2.4,1.1,2.4,theme.leaves,h+2);box(x,z+.35,1.55,.8,1.65,theme.leaves,h+3.1);if(detail>0&&z<35)box(x+side*1.0,z+1,.65,.65,.65,theme.leaves,h+2.55);}
   if(detail>0&&z<40){const k=side*5.9;box(k,z+4,.68,.50,.66,stone);box(k+side*.55,z+4.3,.52,.33,.54,stone);}
  }}
  drawTunnel(g.distance);
  const objects=g.objects.filter(o=>!o.hit&&o.z+o.length-g.distance> -3.3&&o.z-g.distance<120).sort((a,b)=>b.z-a.z);
  for(const o of objects)drawObject(o,o.z-g.distance,now,g,detailLevel);
  const closest=new Map();for(const o of objects){const z=o.z-g.distance;if(z<7||z>Math.max(28,Math.min(48,(g.speed||0)*2.1))||!['train','movingTrain','gate','hurdle'].includes(o.type)||o.roof)continue;const prev=closest.get(o.lane);if(!prev||o.z<prev.z)closest.set(o.lane,o);}for(const o of closest.values())warning(o,o.z-g.distance);
  const x=g.x*laneW;
  if(g.armor>0){const bubble=P(x,g.y+1.1,0);ctx.beginPath();ctx.ellipse(bubble[0],bubble[1],50,99,0,0,Math.PI*2);ctx.strokeStyle='#7ed6ff';ctx.lineWidth=4;ctx.stroke();}
  if(g.shield===0||Math.floor(now/100)%2===0){
   const shadow=P(x,g.ground||0,0);ctx.fillStyle='rgba(15,28,44,.28)';ctx.beginPath();ctx.ellipse(shadow[0],shadow[1],34,9,0,0,Math.PI*2);ctx.fill();
   // Rear-facing voxel adventurer. Rigid limbs rotate in the sagittal (front/back) plane, not sideways in screen space.
   const pose=runnerStride(g),faces=[],cy=g.y+pose.bob,sy=g.duck?.58:1;
   function local(v){return [x+v[0],cy+v[1]*sy,v[2]];}
   function addFace(v,color){const pts=v.map(local),a=pts[0],b=pts[1],c=pts[2],u=b.map((n,i)=>n-a[i]),w=c.map((n,i)=>n-a[i]),normal=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
    const mid=[0,1,2].map(i=>pts.reduce((n,p)=>n+p[i],0)/pts.length);
    const eye=[-mid[0],camY-mid[1],-camZ-mid[2]];
    if(normal.reduce((n,v,i)=>n+v*eye[i],0)<=0)return;
    faces.push({pts,color,depth:Math.hypot(...eye)});
   }
   function cuboid(px,py,pz,w,h,d,angle,colors){
    const sn=Math.sin(angle),cs=Math.cos(angle),v=(a,b,c)=>[px+a,py+b*cs-c*sn,pz+b*sn+c*cs],l=-w/2,rr=w/2,f=-d/2,b=d/2;
    const A=v(l,0,f),B=v(rr,0,f),C=v(rr,h,f),D=v(l,h,f),E=v(l,0,b),F=v(rr,0,b),G=v(rr,h,b),H=v(l,h,b);
    // h can be negative for limbs, so reverse winding for those cuboids.
    const add=(pts,color)=>addFace(h<0?pts.slice().reverse():pts,color);
    add([A,D,C,B],colors[0]);add([E,F,G,H],colors[1]);add([A,E,H,D],colors[2]);add([B,C,G,F],colors[2]);add([D,H,G,C],colors[3]);add([A,B,F,E],colors[4]||colors[2]);
   }
   const shirt=outfit?.light||'#29a7b3',shade=outfit?.dark||'#167984',hair=outfit?.cap||'#513522';
   const pants=['#353b83','#252c65','#242952','#555ca2'],boots=['#41424b','#282a32','#25272d','#686971'],skin=['#c58e61','#d8a277','#a66e4e','#e7b78a'],top=['#6c4830','#5b3c28','#4c3222','#8a603e'];
   for(const side of [-1,1]){
    const a=side*pose.leg,arm=-side*pose.arm,hipX=side*.16;
    cuboid(hipX,.72,0,.30,-.60,.31,a,pants);
    cuboid(hipX,.72-.60*Math.cos(a),-.60*Math.sin(a),.30,-.12,.34,a,boots);
    cuboid(side*.46,1.44,0,.25,-.68,.27,arm,skin);
    cuboid(side*.46,1.44,-.002,.255,-.245,.275,arm,[shirt,shirt,shade,shirt]);
   }
   cuboid(0,.72,0,.62,.75,.34,0,[shirt,shirt,shade,shirt]);
   // Rear neckline and hair cover the back of the square head, with small original pixel details.
   cuboid(0,1.47,0,.50,.48,.48,0,skin);
   cuboid(0,1.58,-.002,.506,.375,.49,0,[hair,hair,top[2],top[3]]);
   cuboid(0,1.50,-.244,.34,.12,.022,0,[hair,hair,top[2],top[3]]);
   if(g.jet>0)for(const d of [-.20,.20]){
    cuboid(d,.92,-.27,.20,.50,.20,0,['#97cfdc','#97cfdc','#49778c','#e7f9ff']);
    cuboid(d,.87,-.27,.12,-(.22+.10*Math.sin(now*.035+d)),.13,0,['#ff8735','#ff8735','#e05627','#fff8b6']);
   }
   faces.sort((a,b)=>b.depth-a.depth);for(const face of faces)worldPoly(face.pts,face.color);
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
