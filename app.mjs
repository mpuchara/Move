import {createGame,createMotion} from './engine.mjs';
(function boot(){
 const $=id=>document.getElementById(id), canvas=$('scene'),ctx=canvas.getContext('2d',{alpha:false}),video=$('camera'),panel=$('panel'),status=$('status'),msg=$('msg'),preview=$('preview'),guide=$('guide');
 let game=createGame(),motion=createMotion(),mode='menu',cameraMode=false,detector=null,stream=null,pose={visible:false,ready:false,pace:0,duck:false,events:[]},lastFrame=0,lastVideo=-1,lastDetect=0,hiddenPause=false,wake=null,keys=new Set(),last=0,readySince=0,busy=false,mirror=true;
 let calibrationIndex=0,calibrationAt=0,calibrationSamples=[],diagnostics=false,delegate='—',inferMs=0,inferFps=0,lastInfer=0,face='user',lastGesture='—',lastGestureAt=0,diagnosticError='';
 const steps=[['lane','Przesuń się w lewo i w prawo'],['jump','Wykonaj 2–3 lekkie skoki'],['duck','Schyl się i wyprostuj 2 razy'],['run','Biegnij spokojnie w miejscu']];
 let best=0;try{best=Number(localStorage.getItem('move.best')||0)}catch{}
 const setMode=m=>{mode=m;panel.dataset.mode=m;panel.hidden=m==='playing';$('hud').hidden=!['playing','paused','lost','ended'].includes(m);$('pause').hidden=m!=='playing';preview.hidden=!cameraMode||m==='ended'||(m==='playing'&&!diagnostics);$('personal').hidden=m!=='ready';$('diagnostic').hidden=!cameraMode||m==='loading';$('camSelect').hidden=m!=='menu';$('diag').hidden=!cameraMode||!diagnostics;};
 const say=s=>{msg.textContent=s;};
 function show(title,description,button){$('title').textContent=title;say(description);$('primary').textContent=button||'';$('primary').hidden=!button;$('demo').hidden=mode!=='menu';$('back').hidden=mode==='menu';}
 async function full(){try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen?.();}catch{}try{await screen.orientation?.lock?.('landscape')}catch{}}
 async function keepAwake(){try{if(wake&&!wake.released)return;wake=await navigator.wakeLock?.request('screen')}catch{}}
 function stopCamera(){stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;detector?.close();detector=null;preview.hidden=true;cameraMode=false;}
 function home(){stopCamera();wake?.release().catch(()=>{});game=createGame();setMode('menu');show('RAIL RUSH','Wskocz na tory. Biegnij, skacz i omijaj pociągi. Telefon rozpoznaje ruchy całego ciała.','Uruchom kamerę');status.textContent='MOVE • v0.2.0';}
 function calibrate(){calibrationIndex=0;calibrationSamples=[];motion.reset();pose={visible:false,ready:false,pace:0,duck:false,events:[]};readySince=0;setMode('calibrating');show('Kalibracja','Stań na środku kadru, cała sylwetka musi być widoczna. Stój spokojnie przez 1,5 sekundy.');guide.textContent='Ustaw telefon poziomo pod TV. Stań 2–3 m od kamery.';}
 async function startCamera(){
  if(busy)return;busy=true;cameraMode=true;setMode('loading');show('Uruchamianie AI','Pobieranie modelu rozpoznawania pozy i uruchamianie kamery…');status.textContent='Ładowanie MediaPipe';
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Kamera wymaga HTTPS i zgodnej przeglądarki.');
   await full();await keepAwake();
   stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:face,width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}});
   video.srcObject=stream;await video.play();
   const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
   const {FilesetResolver,PoseLandmarker}=await import(base+'/vision_bundle.mjs');
   const files=await FilesetResolver.forVisionTasks(base+'/wasm');
   const options={baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',delegate:'GPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,minTrackingConfidence:.55};
   try{detector=await PoseLandmarker.createFromOptions(files,options);delegate='GPU'}catch{options.baseOptions.delegate='CPU';detector=await PoseLandmarker.createFromOptions(files,options);delegate='CPU'}
   lastVideo=-1;lastFrame=0;lastInfer=0;diagnosticError='';calibrate();
  }catch(e){stopCamera();setMode('menu');show('Nie udało się uruchomić kamery',String(e.message||e)+' • Spróbuj w Chrome, zezwól na kamerę lub włącz tryb testowy.','Spróbuj ponownie');status.textContent='Błąd kamery';}finally{busy=false;}
 }
 function startPersonal(){calibrationIndex=0;calibrationAt=performance.now();calibrationSamples=[];setMode('personal');show('Kalibracja ruchów 1/4',steps[0][1]+' • 5 sekund.');}
 function advancePersonal(now){const step=steps[calibrationIndex];const ok=motion.tune(step[0],calibrationSamples);lastGesture=ok?'Próg '+step[0]+' zapisany':'Próg domyślny: '+step[0];lastGestureAt=now;calibrationIndex++;calibrationSamples=[];calibrationAt=now;if(calibrationIndex===steps.length){setMode('ready');show('Gotowi do startu?','Kalibracja zakończona. Wróć na środek i unieś obie ręce.','Start');}else show('Kalibracja ruchów '+(calibrationIndex+1)+'/4',steps[calibrationIndex][1]+' • 5 sekund.');}
 function startRun(){game=createGame();if(cameraMode&&Number.isInteger(pose.lane))game.g.lane=pose.lane;keys.clear();setMode('playing');status.textContent=cameraMode?'Kamera • lokalne AI':'Tryb testowy';}
 function pause(){setMode('paused');show('Pauza','Odpocznij. Upewnij się, że masz wolne miejsce przed telewizorem.','Wznów');}
 function resume(){if(cameraMode&&!pose.full){setMode('lost');show('Wróć do kadru','Pokaż całą sylwetkę. Gra wznowi się automatycznie.');return;}setMode('playing');}
 function ended(){best=Math.max(best,Math.floor(game.g.score));try{localStorage.setItem('move.best',String(best))}catch{}setMode('ended');show('Koniec biegu',Math.floor(game.g.distance)+' m • '+game.g.coins+' monet • '+Math.floor(game.g.score)+' pkt • Rekord '+best,'Zagraj ponownie');}
 $('primary').onclick=()=>{if(mode==='menu')startCamera();else if(mode==='ready')startRun();else if(mode==='paused')resume();else if(mode==='ended'){if(cameraMode)calibrate();else startRun();}};
 $('demo').onclick=async()=>{if(busy)return;cameraMode=false;await full();await keepAwake();startRun();};
 $('back').onclick=()=>{if(!busy)home();};$('pause').onclick=pause;$('full').onclick=full;
 $('recal').onclick=()=>{if(cameraMode&&!busy)calibrate();};
 $('personal').onclick=startPersonal;
 $('diagnostic').onclick=()=>{diagnostics=!diagnostics;$('diagnostic').setAttribute('aria-pressed',String(diagnostics));setMode(mode);};
 $('camSelect').onchange=e=>{face=e.target.value;mirror=true;video.style.transform='scaleX(-1)';};
 function keyAction(k){
  if(k==='ArrowLeft'||k==='a')game.action('left');
  if(k==='ArrowRight'||k==='d')game.action('right');
  if(k==='ArrowUp'||k===' '||k==='w')game.action('jump');
  if(k==='j')game.action('jet');
 }
 addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Escape','p','j','w','a','s','d','Shift'].includes(e.key))e.preventDefault();if(e.repeat)return;keys.add(e.key);if(e.key==='p'||e.key==='Escape'){if(mode==='playing')pause();else if(mode==='paused')resume();return;}if(mode==='playing'&&!cameraMode)keyAction(e.key);});
 addEventListener('keyup',e=>keys.delete(e.key));addEventListener('blur',()=>keys.clear());
 for(const el of document.querySelectorAll('[data-key]')){const k=el.dataset.key;el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);keys.add(k);keyAction(k);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,()=>keys.delete(k));}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing'){hiddenPause=true;pause();}else if(!document.hidden){if(mode!=='menu')keepAwake();if(hiddenPause){hiddenPause=false;}}});
 function detect(now){
  if(!detector||video.readyState<2||now-lastDetect<42||video.currentTime===lastVideo)return;
  lastDetect=now;lastVideo=video.currentTime;
  try{
   const t0=performance.now();const r=detector.detectForVideo(video,now);const elapsed=performance.now()-t0;inferMs=inferMs?inferMs*.8+elapsed*.2:elapsed;if(lastInfer){const fps=1000/Math.max(1,now-lastInfer);inferFps=inferFps?inferFps*.85+fps*.15:fps;}lastInfer=now;const landmarks=r.landmarks?.[0];pose=motion.update(landmarks,now,video.videoWidth/video.videoHeight,mirror);drawSkeleton(landmarks);if(pose.events.length){lastGesture=pose.events.join(' / ');lastGestureAt=now;}
   if(pose.visible)lastFrame=now;
   $('calbar').style.width=(pose.progress*100)+'%';
   guide.textContent=!pose.visible?'Pokaż głowę, biodra, kolana i stopy w kadrze.':pose.ready?'Gotowe! Unieś obie ręce nad głowę.':'Nie ruszaj się • kalibracja '+Math.round(pose.progress*100)+'%';
   if(mode==='calibrating'&&pose.ready){setMode('ready');show('Gotowi do startu?','Biegnij w miejscu, przesuń się w lewo/prawo, skocz lub schyl się. Unieś obie ręce, aby zacząć.','Start');readySince=now;}
   if(mode==='personal'){const seconds=(now-calibrationAt)/1000;if(seconds>1&&pose.full&&pose.metrics)calibrationSamples.push(pose.metrics[steps[calibrationIndex][0]]);$('calbar').style.width=Math.min(100,seconds/5*100)+'%';guide.textContent=steps[calibrationIndex][1]+' • '+Math.max(0,Math.ceil(5-seconds))+' s';if(seconds>=5)advancePersonal(now);}
   else if(mode==='ready'&&pose.events.includes('hands')&&pose.full&&pose.lane===0)startRun();
   else if(mode==='playing'){
    if(pose.visible&&Number.isInteger(pose.lane))game.g.lane=pose.lane;
    for(const a of pose.events)if(a!=='left'&&a!=='right')game.action(a==='hands'?'jet':a);
   }else if(mode==='lost'&&pose.full){resume();}
   status.textContent=pose.visible?'AI • '+(pose.ready?'sylwetka OK':'kalibracja'):'AI • poza kadrem';
  }catch(e){diagnosticError=String(e.message||e);pose.visible=false;if(['playing','calibrating','ready','personal'].includes(mode)){setMode('paused');show('Problem z rozpoznawaniem',String(e.message||e)+' • Spróbuj ponownie z menu.');}}
 }
 function drawSkeleton(p){if(preview.hidden)return;const c=$('skeleton'),w=c.width=video.videoWidth||640,h=c.height=video.videoHeight||480,d=c.getContext('2d');if(!p)return;d.strokeStyle='#4de2bf';d.fillStyle='#ffdc6b';d.lineWidth=3;const good=i=>p[i]&&(p[i].visibility??1)>.55;const x=i=>(mirror?1-p[i].x:p[i].x)*w,y=i=>p[i].y*h;for(const [a,b] of [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]])if(good(a)&&good(b)){d.beginPath();d.moveTo(x(a),y(a));d.lineTo(x(b),y(b));d.stroke();}for(let i=0;i<p.length;i++)if(good(i)){d.beginPath();d.arc(x(i),y(i),4,0,Math.PI*2);d.fill();}}
 // Perspective renderer: original procedural graphics, no copied assets.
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
 function drawTrain(o,z){
  const x=o.lane*laneW;box(x,z,1.92,3.2,o.length,['#ec5548','#b33249','#f8b5a2']);
  rectWorld(x,1.8,z-.015,1.48,.9,'#173c62');rectWorld(x,2.0,z-.025,1.25,.12,'#8de6ed');
  rectWorld(x,.25,z-.02,1.78,.2,'#203449');rectWorld(x,.6,z-.02,1.8,.22,'#f8ce62');
  for(const a of [-.65,.65]){const p=P(x+a,.97,z-.04);circle(...p,Math.max(1,9/(z+camZ)),'#fff5b4');}
  const side=x>0?x-.965:x+.965;
  for(let i=1.3;i<o.length-1;i+=2){worldPoly([[side,1.7,z+i],[side,2.5,z+i],[side,2.5,z+i+1.15],[side,1.7,z+i+1.15]],'#275579');}
 }
 function drawObject(o,z){
  const x=o.lane*laneW;
  if(o.type==='train')drawTrain(o,z);
  if(o.type==='hurdle'){box(x,z,1.9,.75,.3,['#fa7439','#ab3e23','#ffca73']);for(let i=-1;i<=1;i++)rectWorld(x+i*.55,.18,z-.02,.23,.39,'#fff4d8');}
  if(o.type==='gate'){box(x-.87,z,.16,2.8,.22,['#e7b73a','#94652b','#ffe39b']);box(x+.87,z,.16,2.8,.22,['#e7b73a','#94652b','#ffe39b']);box(x,z,1.95,.45,.28,['#f6c640','#b97921','#fff0ad'],1.2);}
  if(o.type==='coin'){const p=P(x,.75,z),r=Math.max(2,Math.min(31,130/(z+camZ)));ctx.fillStyle='#ffae18';ctx.beginPath();ctx.ellipse(p[0],p[1],r*.72,r,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff3a6';ctx.lineWidth=Math.max(1,r*.14);ctx.stroke();ctx.fillStyle='#fff1a1';ctx.fillRect(p[0]-r*.10,p[1]-r*.47,r*.20,r*.94);}
  if(o.type==='pack'){box(x,z,.65,.85,.5,['#17d9b8','#178384','#b3ffed'],.55);rectWorld(x,.77,z-.03,.36,.33,'#f4fcff');}
 }
 function draw(now){
  const g=game.g;const sky=ctx.createLinearGradient(0,0,0,horizon+150);sky.addColorStop(0,'#1c9de0');sky.addColorStop(1,'#c7f5ff');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  circle(1030,89,44,'#fff6b8');
  for(let i=0;i<5;i++){const x=((i*280+100-g.distance*.13)%1450+1450)%1450-80;circle(x,92+(i%3)*27,26,'#e6f9ff');circle(x+32,88+(i%3)*27,35,'#e6f9ff');circle(x+72,102+(i%3)*27,20,'#e6f9ff');}
  for(let i=0;i<14;i++){const x=i*102-40,y=155+(i*37%64);poly([[x,horizon+10],[x,y],[x+65,y],[x+65,horizon+10]],i%2?'#80b7c9':'#99c9cf');}
  ctx.fillStyle='#75c65b';ctx.fillRect(0,horizon,W,H-horizon);
  worldPoly([[-4.5,0,-1],[4.5,0,-1],[4.5,0,150],[-4.5,0,150]],'#777b83');
  for(const side of [-1,1])worldPoly([[side*3.9,0,-1],[side*5.6,0,-1],[side*5.6,0,150],[side*3.9,0,150]],'#d9d4c4');
  const offset=g.distance%2.1;
  for(let j=55;j>=0;j--){const z=j*2.1-offset;if(z< -1.5)continue;for(let lane=-1;lane<=1;lane++){const x=lane*laneW;worldPoly([[x-.83,.025,z],[x+.83,.025,z],[x+.83,.025,z+.32],[x-.83,.025,z+.32]],'#5b4740');}}
  for(let lane=-1;lane<=1;lane++)for(const r of [-.63,.63]){const x=lane*laneW+r;worldPoly([[x-.055,.065,-2],[x+.055,.065,-2],[x+.055,.065,140],[x-.055,.065,140]],'#e4edf0');}
  for(let j=10;j>=0;j--){const z=j*12-g.distance%12;if(z< -1)continue;for(const s of [-1,1]){const x=s*(6.1+(j%3)*.65);box(x,z,.34,2.25,.4,['#9c6845','#6d4633','#ba8756']);const p=P(x,3.15,z),r=900/(z+camZ);circle(...p,r*.75,'#258b5e');circle(p[0]-r*.33,p[1]+r*.13,r*.47,'#43b76a');circle(p[0]+r*.29,p[1]-r*.11,r*.48,'#60d073');}
   box(-4.6,z,.11,5.6,.12,['#637b8a','#3e525c','#b6c4ca']);box(4.6,z,.11,5.6,.12,['#637b8a','#3e525c','#b6c4ca']);worldPoly([[-4.6,5.5,z],[4.6,5.5,z],[4.6,5.58,z+.07],[-4.6,5.58,z+.07]],'#536675');
  }
  for(const x of [-2.3,0,2.3]){ctx.strokeStyle='#546477';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(...P(x,5.15,-1));ctx.lineTo(...P(x,5.15,140));ctx.stroke();}
  const objects=g.objects.filter(o=>!o.hit&&o.z-g.distance> -4&&o.z-g.distance<120).sort((a,b)=>b.z-a.z);
  for(const o of objects)drawObject(o,Math.max(-3.3,o.z-g.distance));
  const x=g.x*laneW,p=P(x,g.y,0),scale=focal/camZ,bob=g.duck?0:Math.sin(g.distance*2.2)*Math.min(4,g.pace*5),duck=g.duck?.58:1;
  if(g.shield===0||Math.floor(now/100)%2===0){
   const shadow=P(x,0,0);ctx.fillStyle='rgba(15,28,44,.28)';ctx.beginPath();ctx.ellipse(shadow[0],shadow[1],34,9,0,0,Math.PI*2);ctx.fill();
   ctx.save();ctx.translate(p[0],p[1]+bob);ctx.scale(1,duck);
   const swing=Math.sin(g.distance*2.3)*15;
   ctx.lineCap='round';ctx.lineWidth=18;ctx.strokeStyle='#263958';ctx.beginPath();ctx.moveTo(-14,-49);ctx.lineTo(-18+swing,-13);ctx.moveTo(14,-49);ctx.lineTo(18-swing,-13);ctx.stroke();
   ctx.lineWidth=12;ctx.strokeStyle='#f6d2a4';ctx.beginPath();ctx.moveTo(-30,-113);ctx.lineTo(-44-swing,-78);ctx.moveTo(30,-113);ctx.lineTo(44+swing,-78);ctx.stroke();
   ctx.fillStyle='#18b5bb';ctx.beginPath();ctx.roundRect(-32,-131,64,78,15);ctx.fill();ctx.fillStyle='#173455';ctx.beginPath();ctx.roundRect(-19,-121,38,51,9);ctx.fill();
   ctx.fillStyle='#f7cda5';ctx.beginPath();ctx.roundRect(-25,-174,50,45,17);ctx.fill();ctx.fillStyle='#f45d42';ctx.beginPath();ctx.roundRect(-28,-180,56,22,10);ctx.fill();ctx.fillRect(-28,-165,62,7);
   ctx.strokeStyle='#fff';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(-25+swing,-9);ctx.lineTo(-8+swing,-9);ctx.moveTo(10-swing,-9);ctx.lineTo(28-swing,-9);ctx.stroke();
   if(g.jet>0){for(const i of [-1,1])poly([[i*20-7,-65],[i*20+7,-65],[i*20,-22-Math.random()*30]],'#ffba39');}ctx.restore();
  }
  if(g.noticeTime>0){ctx.font='bold 30px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#163246';ctx.lineWidth=5;ctx.strokeText(g.notice,W/2,115);ctx.fillText(g.notice,W/2,115);}
 }
 function frame(now){
  requestAnimationFrame(frame);const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
  if(cameraMode)detect(now);
  if(mode==='playing'){
   if(cameraMode&&now-lastFrame>900){setMode('lost');show('Wróć do kadru','Gra zatrzymana. Ustaw się tak, by kamera widziała całą sylwetkę.');}
   else{
    game.step(dt,{pace:cameraMode?(pose.visible?pose.pace:0):1,duck:cameraMode?pose.duck:keys.has('ArrowDown')||keys.has('s')});
    if(game.g.ended)ended();
   }
  }
  if(diagnostics&&cameraMode){const m=pose.metrics||{},th=pose.thresholds||{};$('diag').textContent=delegate+' • '+Math.round(inferFps)+' FPS • '+Math.round(inferMs)+' ms\n'+video.videoWidth+'×'+video.videoHeight+' • '+(pose.full?'cała sylwetka':pose.visible?'częściowa sylwetka':'brak sylwetki')+'\nTor '+(pose.lane??0)+' | tempo '+Math.round((pose.pace||0)*100)+'% | unik '+(pose.duck?'TAK':'—')+'\nGest: '+(now-lastGestureAt<4000?lastGesture:'—')+'\nSkok '+(m.jump||0).toFixed(2)+' / '+(th.jump||0).toFixed(2)+' • unik '+(m.duck||0).toFixed(2)+' / '+(th.duck||0).toFixed(2)+(diagnosticError?'\n'+diagnosticError:'');}
  const g=game.g;$('score').textContent=Math.floor(g.score);$('distance').textContent=Math.floor(g.distance)+' m';$('coins').textContent=g.coins;$('hearts').textContent='♥'.repeat(g.hp)+'♡'.repeat(3-g.hp);$('jet').textContent=g.jet>0?'JET '+g.jet.toFixed(1)+' s':'JET ×'+g.charge;$('pace').style.width=(100*g.pace)+'%';$('touch').hidden=cameraMode||mode!=='playing';$('recal').hidden=!cameraMode||!['ready','paused','lost','ended','personal'].includes(mode);
  draw(now);
 }
 home();requestAnimationFrame(frame);
})();
