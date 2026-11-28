import {createGame,createMotion,DIFFICULTIES,MISSIONS,POWERUPS,ROOF_HEIGHT,tunnelAt,reactionAllowance,isActiveMotion} from './engine.mjs';
import {createPosePipeline} from './pose-pipeline.mjs';
import {createProgress} from './progress.mjs';
import {createProfiles} from './profiles.mjs';
import {createAudio} from './audio.mjs';
import {createSports,createSportsMotion} from './sports.mjs';
import {createMenuGestures} from './menu-gestures.mjs';
import {createPerformance,simulationSteps,frameTiming} from './performance.mjs';
(function boot(){
 const offlineApp=globalThis.location?.hostname==='appassets.androidplatform.net';
 const $=id=>document.getElementById(id), canvas=$('scene'),ctx=canvas.getContext('2d',{alpha:false}),video=$('camera'),panel=$('panel'),status=$('status'),msg=$('msg'),preview=$('preview'),guide=$('guide');
 let recoveringAI=false,game=createGame(),motion=createMotion(),mode='menu',cameraMode=false,detector=null,stream=null,pose={visible:false,ready:false,pace:0,duck:false,events:[]},lastFrame=0,lastFullFrame=0,lastVideo=-1,lastDetect=0,hiddenPause=false,wake=null,keys=new Set(),last=0,readySince=0,busy=false,mirror=true;
 let calibrationIndex=0,calibrationAt=0,calibrationSamples=[],diagnostics=false,delegate='—',inferMs=0,inferFps=0,lastInfer=0,face='user',lastGesture='—',lastGestureAt=0,diagnosticError='';
 const steps=[['lane','Przesuń się w lewo i w prawo'],['jump','Wykonaj 2–3 lekkie skoki'],['duck','Schyl się i wyprostuj 2 razy'],['run','Biegnij spokojnie w miejscu']];
 const audio=createAudio();let sound=true,particles=[],flash=0,zoneName='';try{sound=localStorage.getItem('move.sound')!=='off'}catch{}audio.setEnabled(sound);
 let tvMs=0,runAllowance=0;try{const stored=Number(localStorage.getItem('move.tvDelay')||0);if(Number.isFinite(stored))tvMs=Math.max(0,Math.min(600,stored));}catch{}
 function tvLabel(){textIf('tvSetting',tvMs?'TV: '+tvMs+' ms':'TV: wył.');$('tvDelay').value=String(tvMs);textIf('tvValue',tvMs+' ms');}
 function setTv(value){const n=Number(value);tvMs=Number.isFinite(n)?Math.max(0,Math.min(600,Math.round(n/10)*10)):0;try{localStorage.setItem('move.tvDelay',String(tvMs));}catch{}tvLabel();}
 $('tvDelay').oninput=e=>setTv(e.target.value);$('tvSetting').onclick=()=>{setMode('tv');show('Synchronizacja TV','Ustaw opóźnienie obrazu na podstawie pomiaru zegara.');tvLabel();keepAwake();};$('tvSave').onclick=()=>home();
 let qualityMode='auto';try{qualityMode=localStorage.getItem('move.quality')||'auto'}catch{}
 const perf=createPerformance(qualityMode);let renderDue=0,lastHud=-Infinity,drawCost=0,aiCost=null,lastRendered=0,renderFps=0,lastCaptureAge=null,dirty=true;const hudCache=new Map();
 function textIf(id,value){value=String(value);if(hudCache.get(id)!==value){$(id).textContent=value;hudCache.set(id,value);}}
 function widthIf(id,value){const v=Math.round(value)+'%';if(hudCache.get(id+'width')!==v){$(id).style.width=v;hudCache.set(id+'width',v);}}
 $('quality').value=perf.stats().mode;$('quality').onchange=e=>{perf.setMode(e.target.value);try{localStorage.setItem('move.quality',perf.stats().mode)}catch{}dirty=true;renderDue=0;};
 const catalog={rail:{name:'RAIL RUSH',description:'Biegnij, skacz i omijaj pociągi.',ready:'Biegnij w miejscu, skacz, schylaj się i zmieniaj tor.'},boxing:{name:'MOVE BOXING',description:'Uderzaj w podświetlane tarcze: lewa lub prawa. Lekki ruch ręki, bez kontaktu.',ready:'Zegnij ręce, a następnie wyprostuj wybraną rękę w stronę świecącej tarczy.'},goalkeeper:{name:'MOVE GOALKEEPER',description:'Ustaw dłonie w strefie nadlatującej piłki.',ready:'Przesuwaj dłonie w lewo, na środek lub w prawo, wysoko albo nisko.'}};
 const menuGestures=createMenuGestures(),gameIds=Object.keys(catalog);let highlighted=0;
 function highlightGame(){for(let i=0;i<gameIds.length;i++)$('game-'+gameIds[i]).setAttribute('aria-current',String(i===highlighted));}
 function selectGame(k){chosen=k;highlighted=gameIds.indexOf(k);if(cameraMode&&detector){game=createGame();sport=null;calibrate();}else home();}
 let chosen='rail',sport=null,sportPose={punches:[],zones:[]};const sportMotion=createSportsMotion();
 function gamesMenu(keepCamera=false){if(!keepCamera)stopCamera();sport=null;runStarted=false;highlighted=gameIds.indexOf(chosen);highlightGame();setMode('games');show('Wybierz grę',keepCamera?'Unieś jedną rękę, by zmienić grę. Obie ręce wybierają podświetloną grę.':'Trzy gry ruchowe • jeden system kamery.');const p=profiles.select(selected);for(const k of ['boxing','goalkeeper'])$('best-'+k).textContent='Rekord: '+Math.max(...Object.values(p.sports[k].best))+' pkt';$('best-rail').textContent='Rekord: '+Math.max(...Object.values(progress.data.best))+' pkt';}
 for(const k of gameIds)$('game-'+k).onclick=()=>selectGame(k);$('switchGame').onclick=()=>gamesMenu();
 let difficulty='normal',progress=createProgress(),recorded=false,selected=-1,profiles=createProfiles(),activeSeconds=0,runStarted=false;
 try{const raw=JSON.parse(localStorage.getItem('move.profiles')||'null');const legacy=JSON.parse(localStorage.getItem('move.progress')||'{}');profiles=createProfiles(raw,legacy,localStorage.getItem('move.difficulty'));if(!raw||raw.version!==1)localStorage.setItem('move.profiles',JSON.stringify(profiles.serialize()));}catch{}
 function persistProfiles(){try{localStorage.setItem('move.profiles',JSON.stringify(profiles.serialize()));}catch{}}
 function saveProgress(){if(selected<0)return;const p=profiles.select(selected);p.progress=progress.data;p.difficulty=difficulty;persistProfiles();}
 function refreshPlayers(){for(const p of profiles.slots){const btn=$('player-'+p.id);btn.textContent=p.avatar+' '+p.name;const meta=$('player-meta-'+p.id);const pp=createProgress(p.progress).data;meta.textContent=pp.runs+' biegów • '+pp.distance+' m';}}
 function choosePlayer(i){const p=profiles.select(i);if(!p)return;selected=i;progress=createProgress(p.progress);difficulty=p.difficulty;$('difficulty').value=difficulty;$('playerName').textContent=p.avatar+' '+p.name;saveProgress();gamesMenu();}
 function playerMenu(){particles=[];flash=0;stopCamera();wake?.release().catch(()=>{});selected=-1;chosen='rail';sport=null;runStarted=false;recorded=false;game=createGame();$('playerName').textContent='';setMode('players');show('Wybierz gracza','Każdy domownik ma własną postać, rekordy i osiągnięcia.');refreshPlayers();status.textContent='MOVE • v1.0.0-rc.5'+(offlineApp?' • OFFLINE':'');}
 function refreshProfile(){const p=profiles.select(selected);if(!p)return;$('editName').value=p.name;$('editAvatar').value=p.avatar;$('editOutfit').value=p.outfit;$('profileStats').textContent='Czas ruchu: '+Math.floor(p.seconds/60)+' min '+p.seconds%60+' s • Skoki: '+p.jumps;$('history').textContent=p.history.length?p.history.slice(0,8).map(h=>(h.date||'—').slice(0,10)+' • '+h.distance+' m • '+h.score+' pkt • '+h.coins+' monet • '+h.seconds+' s • '+DIFFICULTIES[h.difficulty].label).join('\n'):'Nie ma jeszcze zapisanych biegów.';}
 for(const p of profiles.slots)$('player-'+p.id).onclick=()=>choosePlayer(p.id);
 $('editProfile').onclick=()=>{setMode('profile');show('Twój profil','Zmień nazwę, awatar i strój.');refreshProfile();};
 $('saveProfile').onclick=()=>{profiles.edit(selected,{name:$('editName').value,avatar:$('editAvatar').value,outfit:$('editOutfit').value});saveProgress();const p=profiles.select(selected);$('playerName').textContent=p.avatar+' '+p.name;home();};
 $('switchPlayer').onclick=playerMenu;
 function refreshRewards(){ $('rewardSummary').textContent='Biegi: '+progress.data.runs+' • '+progress.data.distance+' m • '+progress.data.coins+' monet • '+progress.data.missions+' misji';$('records').textContent=Object.entries(DIFFICULTIES).map(([id,c])=>c.label+': '+progress.data.best[id]+' pkt').join(' • ');for(const medal of progress.medals){const b=$('trail-'+medal.id);b.disabled=medal.id!=='first'&&!progress.unlocked().some(m=>m.id===medal.id);b.setAttribute('aria-pressed',String(progress.data.trail===medal.id));b.textContent=(b.disabled?'🔒 ':'')+medal.label+' ('+Math.min(progress.data[medal.field],medal.target)+'/'+medal.target+')';}}
 $('difficulty').value=difficulty;$('difficulty').onchange=e=>{if(Object.hasOwn(DIFFICULTIES,e.target.value)){difficulty=e.target.value;saveProgress();}};
 for(const medal of progress.medals)$('trail-'+medal.id).onclick=()=>{if(progress.choose(medal.id)){saveProgress();refreshRewards();}};
 const setMode=m=>{mode=m;dirty=true;lastHud=-Infinity;$('games').hidden=m!=='games';$('gestureBar').hidden=!cameraMode||!['playing','ready','paused','ended','games'].includes(m);$('gestureHelp').hidden=$('gestureBar').hidden;$('gestureHelp').textContent=m==='playing'?'Pauza: skrzyżuj nadgarstki na klatce piersiowej przez 1,4 s':m==='paused'?'Obie ręce: wznów • jedna ręka: zakończ grę':m==='ended'?'Obie ręce: ponów • jedna ręka: wybór gier':m==='games'?'Jedna ręka: zmień wybór • obie: zatwierdź':'Obie ręce nad głową: start';$('switchGame').hidden=m!=='menu';$('quality').hidden=m!=='menu';$('tvSetting').hidden=m!=='menu';$('tvPanel').hidden=m!=='tv';$('players').hidden=m!=='players';$('profilePanel').hidden=m!=='profile';$('editProfile').hidden=m!=='menu';$('switchPlayer').hidden=m!=='menu';$('finish').hidden=!(runStarted&&['paused','lost'].includes(m));panel.dataset.mode=m;panel.hidden=m==='playing';$('hud').hidden=chosen!=='rail'||!['playing','paused','lost','ended'].includes(m);$('sportHud').hidden=chosen==='rail'||!['playing','paused','lost','ended'].includes(m);$('pause').hidden=m!=='playing';preview.hidden=!cameraMode||['ended','games'].includes(m)||(m==='playing'&&!diagnostics);$('personal').hidden=m!=='ready'||chosen!=='rail';$('diagnostic').hidden=!cameraMode||m==='loading';$('camSelect').hidden=m!=='menu';$('difficulty').hidden=m!=='menu';$('rewards').hidden=m!=='menu'||chosen!=='rail';$('rewardPanel').hidden=m!=='rewards';$('diag').hidden=!cameraMode||!diagnostics;};
 const say=s=>{msg.textContent=s;};
 function show(title,description,button){$('title').textContent=title;say(description);$('primary').textContent=button||'';$('primary').hidden=!button;$('demo').hidden=mode!=='menu';$('back').hidden=['menu','players'].includes(mode);}
 async function full(){if(offlineApp)return;try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen?.();}catch{}try{await screen.orientation?.lock?.('landscape')}catch{}}
 async function keepAwake(){try{if(wake&&!wake.released)return;wake=await navigator.wakeLock?.request('screen')}catch{}}
 function stopCamera(){menuGestures.reset();const previous=stream;stream=null;cameraMode=false;previous?.getTracks().forEach(t=>t.stop());video.srcObject=null;try{detector?.close();}catch{}detector=null;preview.hidden=true;lastVideo=-1;lastFrame=0;lastFullFrame=0;}
 function home(){particles=[];flash=0;if(selected<0){playerMenu();return;}stopCamera();runStarted=false;wake?.release().catch(()=>{});game=createGame();sport=null;setMode('menu');show(catalog[chosen].name,catalog[chosen].description+' Telefon rozpoznaje ruchy całego ciała.','Uruchom kamerę');status.textContent='MOVE • v1.0.0-rc.5'+(offlineApp?' • OFFLINE':'');}
 function calibrate(){sportMotion.reset();sportPose={punches:[],zones:[]};calibrationIndex=0;calibrationSamples=[];motion.reset();pose={visible:false,ready:false,pace:0,duck:false,events:[]};readySince=0;setMode('calibrating');show('Kalibracja','Stań na środku kadru, cała sylwetka musi być widoczna. Stój spokojnie przez 1,5 sekundy.');guide.textContent='Ustaw telefon poziomo pod TV. Stań 2–3 m od kamery.';}
 async function startCamera(){
  if(busy)return;busy=true;cameraMode=true;setMode('loading');show('Uruchamianie AI',offlineApp?'Ładowanie lokalnego modelu AI i uruchamianie kamery…':'Pobieranie modelu rozpoznawania pozy i uruchamianie kamery…');status.textContent='Ładowanie MediaPipe';
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Kamera wymaga HTTPS i zgodnej przeglądarki.');
   await full();await keepAwake();
   stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:face,width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}});
   const current=stream;for(const track of current.getVideoTracks())track.addEventListener?.('ended',()=>{if(stream!==current)return;stopCamera();runStarted=false;setMode('menu');show('Kamera została odłączona','Sprawdź, czy inna aplikacja nie używa kamery. Uruchom kamerę ponownie.','Spróbuj ponownie');status.textContent='Kamera niedostępna';});
   video.srcObject=stream;await video.play();
   const base=offlineApp?new URL('./mediapipe/',import.meta.url).href.replace(/\/$/,''):'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
   const options={baseOptions:{modelAssetPath:offlineApp?new URL('./mediapipe/pose_landmarker_lite.task',import.meta.url).href:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',delegate:'GPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,minTrackingConfidence:.55};
   const preferWorker=new URLSearchParams(globalThis.location?.search||'').get('ai')!=='main';
   detector=await createPosePipeline({base,options,workerUrl:new URL('./pose-worker.js',import.meta.url),preferWorker});delegate=detector.label;
   lastVideo=-1;lastFrame=0;lastFullFrame=0;lastInfer=0;diagnosticError='';menuGestures.reset();calibrate();
  }catch(e){stopCamera();setMode('menu');const reason={NotAllowedError:'Brak zgody na kamerę. Włącz dostęp do kamery w ustawieniach aplikacji lub witryny.',NotFoundError:'Nie znaleziono kamery.',NotReadableError:'Kamera jest niedostępna lub używana przez inną aplikację.',OverconstrainedError:'Kamera nie obsługuje wymaganych parametrów.'}[e.name]||String(e.message||e);show('Nie udało się uruchomić kamery',reason+(offlineApp?' • Zezwól na kamerę, zaktualizuj Android System WebView lub włącz tryb testowy.':' • Spróbuj w Chrome, zezwól na kamerę lub włącz tryb testowy.'),'Spróbuj ponownie');status.textContent='Błąd kamery';}finally{busy=false;}
 }
 function startPersonal(){calibrationIndex=0;calibrationAt=performance.now();calibrationSamples=[];setMode('personal');show('Kalibracja ruchów 1/4',steps[0][1]+' • 5 sekund.');}
 function advancePersonal(now){const step=steps[calibrationIndex];const ok=motion.tune(step[0],calibrationSamples);lastGesture=ok?'Próg '+step[0]+' zapisany':'Próg domyślny: '+step[0];lastGestureAt=now;calibrationIndex++;calibrationSamples=[];calibrationAt=now;if(calibrationIndex===steps.length){setMode('ready');show('Gotowi do startu?','Kalibracja zakończona. Wróć na środek i unieś obie ręce.','Start');}else show('Kalibracja ruchów '+(calibrationIndex+1)+'/4',steps[calibrationIndex][1]+' • 5 sekund.');}
 function startRun(){runAllowance=cameraMode?reactionAllowance(tvMs,inferMs,inferFps):0;menuGestures.reset();renderDue=0;lastRendered=0;renderFps=0;perf.setMode(perf.stats().mode);particles=[];flash=0;zoneName='';audio.play('start');recorded=false;activeSeconds=0;runStarted=true;game=createGame(Math.random,difficulty,runAllowance);sport=chosen==='rail'?null:createSports(chosen,difficulty,Math.random,runAllowance);sportMotion.reset();sportPose={punches:[],zones:[]};if(cameraMode&&Number.isInteger(pose.lane))game.g.lane=pose.lane;keys.clear();setMode('playing');status.textContent=cameraMode?(offlineApp?'APK • AI offline':'Kamera • lokalne AI'):'Tryb testowy';}
 function pause(){menuGestures.reset();sportMotion.reset();sportPose={punches:[],zones:[]};keys.clear();setMode('paused');show('Pauza','Odpocznij. Upewnij się, że masz wolne miejsce przed telewizorem.','Wznów');}
 function resume(){sportMotion.reset();sportPose={punches:[],zones:[]};if(cameraMode&&(!pose.full||performance.now()-lastFrame>600)){setMode('lost');show('Wróć do kadru','Pokaż całą sylwetkę. Gra wznowi się automatycznie.');return;}setMode('playing');}
 function ended(){menuGestures.reset();runStarted=false;if(sport){if(cameraMode&&!recorded&&selected>=0){recorded=true;profiles.recordSport(selected,chosen,difficulty,sport.g);saveProgress();}setMode('ended');show('Koniec rundy',Math.floor(sport.g.score)+' pkt • Trafienia '+sport.g.hit+' • Nietrafione '+sport.g.miss+' • '+(cameraMode?'Rekord '+profiles.select(selected).sports[chosen].best[difficulty]:'Tryb testowy – bez zapisu'),'Zagraj ponownie');return;}let earned=[];if(cameraMode&&!recorded&&selected>=0){recorded=true;earned=progress.record(game.g);profiles.record(selected,{...game.g,activeSeconds},new Date().toISOString());saveProgress();}setMode('ended');show('Koniec biegu',Math.floor(game.g.distance)+' m • '+game.g.coins+' monet • '+Math.floor(game.g.score)+' pkt • Misje '+game.g.missionDone.length+'/'+MISSIONS.length+' • '+(cameraMode?'Rekord '+progress.data.best[difficulty]:'Tryb testowy – bez zapisu')+(earned.length?' • Nowe odznaki: '+earned.map(m=>m.label).join(', '):''),'Zagraj ponownie');}
 $('primary').onclick=()=>{audio.unlock();if(mode==='menu')startCamera();else if(mode==='ready'){if(!cameraMode||pose.full&&performance.now()-lastFrame<600)startRun();}else if(mode==='paused')resume();else if(mode==='ended'){if(cameraMode)calibrate();else startRun();}};
 $('demo').onclick=async()=>{if(busy)return;audio.unlock();cameraMode=false;await full();await keepAwake();startRun();};
 $('rewards').onclick=()=>{setMode('rewards');show('Nagrody i rekordy','Odznaki oraz kolory smugi odblokowujesz podczas ukończonych biegów z kamerą.');refreshRewards();};
 $('finish').onclick=()=>{if(runStarted&&['paused','lost'].includes(mode))ended();};
 $('back').onclick=()=>{if(busy)return;if(mode==='games')playerMenu();else home();};$('pause').onclick=pause;$('full').onclick=full;
 $('recal').onclick=()=>{if(cameraMode&&!busy)calibrate();};
 $('personal').onclick=startPersonal;
 function updateSound(){ $('sound').textContent=sound?'♪':'♪ ×';$('sound').setAttribute('aria-pressed',String(sound)); }updateSound();$('sound').onclick=()=>{sound=!sound;audio.setEnabled(sound);try{localStorage.setItem('move.sound',sound?'on':'off')}catch{}updateSound();};
 $('diagnostic').onclick=()=>{diagnostics=!diagnostics;$('diagnostic').setAttribute('aria-pressed',String(diagnostics));setMode(mode);};
 $('camSelect').onchange=e=>{face=e.target.value;mirror=true;video.style.transform='scaleX(-1)';};
 function keyAction(k){
  if(sport){const zones={ArrowLeft:0,a:0,ArrowRight:1,d:1};if(chosen==='boxing'&&Object.hasOwn(zones,k))sport.action(zones[k]);else if(chosen==='goalkeeper'&&/^[1-6]$/.test(k))sport.action(Number(k)-1);return;}
  if(k==='ArrowLeft'||k==='a')game.action('left');
  if(k==='ArrowRight'||k==='d')game.action('right');
  if(k==='ArrowUp'||k===' '||k==='w')game.action('jump');
  if(k==='j')game.action('jet');
 }
 addEventListener('keydown',e=>{if(e.target?.matches?.('input,textarea,select,[contenteditable]')||!['playing','paused'].includes(mode))return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Escape','p','j','w','a','s','d','Shift'].includes(e.key))e.preventDefault();if(e.repeat)return;keys.add(e.key);if(e.key==='p'||e.key==='Escape'){if(mode==='playing')pause();else if(mode==='paused')resume();return;}if(mode==='playing'&&!cameraMode)keyAction(e.key);});
 addEventListener('keyup',e=>keys.delete(e.key));addEventListener('blur',()=>keys.clear());
 for(const el of document.querySelectorAll('[data-key]')){const k=el.dataset.key;el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);keys.add(k);keyAction(k);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,()=>keys.delete(k));}
 if(offlineApp){
  addEventListener('move-native-pause',()=>{if(mode==='playing')pause();menuGestures.reset();stream?.getVideoTracks().forEach(t=>{t.enabled=false;});keys.clear();});
  addEventListener('move-native-resume',()=>{stream?.getVideoTracks().forEach(t=>{t.enabled=true;});lastFrame=0;lastFullFrame=0;lastVideo=-1;});
  addEventListener('move-native-back',()=>{if(busy)return;if(mode==='playing')pause();else if(mode==='players')return;else if(mode==='games')playerMenu();else if(mode==='menu')gamesMenu();else home();});
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){menuGestures.reset();if(mode==='playing'){hiddenPause=true;pause();}stream?.getVideoTracks().forEach(t=>{t.enabled=false;});}else{stream?.getVideoTracks().forEach(t=>{t.enabled=true;});lastFrame=0;lastFullFrame=0;lastVideo=-1;if(cameraMode||runStarted)keepAwake();if(hiddenPause){hiddenPause=false;}}});
 function detect(now){
  if(recoveringAI)return;
  const active=['playing','calibrating','personal','ready','lost','paused','ended','games'].includes(mode);const interval=1000/(['paused','ended','games'].includes(mode)?12:perf.settings().poseFps);
  if(!active||document.hidden||!detector||video.readyState<2)return;
  try{
   if(now-lastDetect>=interval-3&&video.currentTime!==lastVideo&&detector.submit(video,now)){lastDetect=now;lastVideo=video.currentTime;}
   const r=detector.take(performance.now());if(!r)return;const elapsed=r.elapsed;lastCaptureAge=Math.max(0,performance.now()-r.at);aiCost=detector.backend==='main'?elapsed:null;inferMs=inferMs?inferMs*.8+elapsed*.2:elapsed;if(lastInfer){const fps=1000/Math.max(1,r.at-lastInfer);inferFps=inferFps?inferFps*.85+fps*.15:fps;}lastInfer=r.at;const landmarks=r.landmarks;pose=motion.update(landmarks,r.at,video.videoWidth/video.videoHeight,mirror);if(!preview.hidden)drawSkeleton(landmarks);if(pose.events.length){lastGesture=pose.events.join(' / ');lastGestureAt=now;}
   if(pose.visible)lastFrame=r.at;if(pose.full)lastFullFrame=r.at;
   const menu=menuGestures.update(pose.full?landmarks:null,r.at,video.videoWidth/video.videoHeight,mirror);widthIf('gestureProgress',menu.progress*100);const gesture=menu.gesture;
   if(mode==='playing'&&gesture==='pause'){pause();return;}
   if(mode==='paused'&&runStarted){if(gesture==='confirm'){resume();return;}if(gesture==='left'||gesture==='right'){ended();return;}}
   if(mode==='ended'){if(gesture==='confirm'){calibrate();return;}if(gesture==='left'||gesture==='right'){gamesMenu(true);return;}}
   if(mode==='games'&&cameraMode){if(gesture==='left'||gesture==='right'){highlighted=(highlighted+(gesture==='left'?-1:1)+gameIds.length)%gameIds.length;highlightGame();}else if(gesture==='confirm')selectGame(gameIds[highlighted]);return;}
   if(!preview.hidden)widthIf('calbar',pose.progress*100);
   if(!preview.hidden)guide.textContent=!pose.visible?'Pokaż głowę, biodra, kolana i stopy w kadrze.':pose.ready?'Gotowe! Unieś obie ręce nad głowę.':'Nie ruszaj się • kalibracja '+Math.round(pose.progress*100)+'%';
   if(mode==='calibrating'&&pose.ready){menuGestures.reset();setMode('ready');show('Gotowi do startu?',catalog[chosen].ready+' Unieś obie ręce, aby zacząć.','Start');readySince=now;return;}
   if(mode==='personal'){const seconds=(now-calibrationAt)/1000;if(seconds>1&&pose.full&&pose.metrics)calibrationSamples.push(pose.metrics[steps[calibrationIndex][0]]);$('calbar').style.width=Math.min(100,seconds/5*100)+'%';guide.textContent=steps[calibrationIndex][1]+' • '+Math.max(0,Math.ceil(5-seconds))+' s';if(seconds>=5)advancePersonal(now);}
   else if(mode==='ready'&&gesture==='confirm'&&pose.full&&pose.lane===0)startRun();
   else if(mode==='playing'){
    if(sport){sportPose=pose.full?sportMotion.update(landmarks,r.at,video.videoWidth/video.videoHeight,mirror,r.world):{punches:[],zones:[]};if(!pose.full)sportMotion.reset();if(chosen==='boxing')for(const z of sportPose.punches)sport.action(z);}else{if(pose.full&&Number.isInteger(pose.lane))game.g.lane=pose.lane;
    for(const a of pose.full?pose.events:[])if(a!=='left'&&a!=='right')game.action(a==='hands'?'jet':a);}
   }else if(mode==='lost'&&pose.full){sportMotion.reset();sportPose={punches:[],zones:[]};resume();}
   status.textContent=pose.visible?(offlineApp?'Offline AI • ':'AI • ')+(pose.ready?'sylwetka OK':'kalibracja'):'AI • poza kadrem';
  }catch(e){diagnosticError=String(e.message||e);pose={visible:false,full:false,events:[],pace:0,duck:false};if(detector?.backend==='worker'){const current=detector;recoveringAI=true;if(mode==='playing')pause();setMode('loading');show('Przełączanie AI','Worker niedostępny. Uruchamiam tryb zgodności…');current.fallback().then(()=>{if(detector!==current)return;delegate=current.label;lastVideo=-1;lastFrame=lastFullFrame=0;lastInfer=0;menuGestures.reset();if(runStarted){setMode('paused');show('Pauza','Tryb zgodności aktywny. Wróć do kadru i wznów grę.','Wznów');}else calibrate();}).catch(err=>{if(detector===current){stopCamera();runStarted=false;setMode('menu');show('Problem z AI',String(err.message||err),'Spróbuj ponownie');}}).finally(()=>{recoveringAI=false;});}else{stopCamera();runStarted=false;setMode('menu');show('Problem z rozpoznawaniem',diagnosticError,'Spróbuj ponownie');}}
 }
 function drawSkeleton(p){if(preview.hidden)return;const c=$('skeleton'),w=video.videoWidth||640,h=video.videoHeight||480;if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;const d=c.getContext('2d');d.clearRect(0,0,w,h);if(!p)return;d.strokeStyle='#4de2bf';d.fillStyle='#ffdc6b';d.lineWidth=3;const good=i=>p[i]&&(p[i].visibility??1)>.55;const x=i=>(mirror?1-p[i].x:p[i].x)*w,y=i=>p[i].y*h;for(const [a,b] of [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]])if(good(a)&&good(b)){d.beginPath();d.moveTo(x(a),y(a));d.lineTo(x(b),y(b));d.stroke();}for(let i=0;i<p.length;i++)if(good(i)){d.beginPath();d.arc(x(i),y(i),4,0,Math.PI*2);d.fill();}}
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
 function drawTrain(o,z){
  const x=o.lane*laneW, palettes=[['#ed6650','#a8323c','#f8b8a0'],['#318eaf','#235773','#a0e3e5'],['#e5ac38','#a56a25','#ffe4a3']],colors=palettes[((Math.floor(o.z/26)+o.lane+3)%3+3)%3];
  const front=Math.max(-3.3,z),back=z+o.length;if(back<=front)return;
  box(x,front,1.98,3.05,back-front,colors,.10);
  box(x,front+.18,1.72,.19,Math.max(.05,back-front-.30),['#98a7af','#5d7381','#c4d2d7'],3.15);
  rectWorld(x,1.65,front-.02,1.61,1.02,'#152c44');
  rectWorld(x-.4,1.80,front-.03,.68,.70,'#6ac9dc');rectWorld(x+.4,1.80,front-.03,.68,.70,'#6ac9dc');
  rectWorld(x,2.38,front-.04,1.3,.09,'#c7f7ff');
  rectWorld(x,.25,front-.03,1.89,.25,'#253a49');rectWorld(x,.63,front-.03,1.94,.18,'#f3d37d');
  rectWorld(x,1.38,front-.03,.62,.15,'#152c44');
  if(o.type==='movingTrain'){const p=P(x,2.95,front-.05);ctx.fillStyle='#ffdc66';ctx.font='bold '+Math.max(8,Math.min(18,180/(front+camZ)))+'px system-ui';ctx.textAlign='center';ctx.fillText('!',p[0],p[1]);}
  if(o.roof){const end=back;for(const dx of [-.65,.65])worldPoly([[x+dx-.035,ROOF_HEIGHT+.01,front],[x+dx+.035,ROOF_HEIGHT+.01,front],[x+dx+.035,ROOF_HEIGHT+.01,end],[x+dx-.035,ROOF_HEIGHT+.01,end]],'#ffe6a0');}
  for(const a of [-.68,.68]){const p=P(x+a,.97,front-.04),r=Math.max(1,13/(front+camZ));circle(...p,r*1.35,'#b3a17a');circle(...p,r,'#fff5b4');}
  const side=x>0?x-.996:x+.996;
  if(z>65&&perf.settings().detail===0)return;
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
 function drawObject(o,z,now,g){
  const x=o.lane*laneW;
  if(o.type==='train'||o.type==='movingTrain')drawTrain(o,z);
  if(o.type==='ramp')drawRamp(o,z);
  if(o.type==='hurdle'){box(x,z,1.9,.75,.3,['#fa7439','#ab3e23','#ffca73']);for(let i=-1;i<=1;i++)rectWorld(x+i*.55,.18,z-.02,.23,.39,'#fff4d8');}
  if(o.type==='gate'){box(x-.87,z,.16,2.8,.22,['#e7b73a','#94652b','#ffe39b']);box(x+.87,z,.16,2.8,.22,['#e7b73a','#94652b','#ffe39b']);box(x,z,1.95,.45,.28,['#f6c640','#b97921','#fff0ad'],1.2);}
  if(o.type==='coin'){const height=g.jet>0&&Math.abs(g.x-o.lane)<1.2?Math.max(o.height??.75,g.y+.9):(o.height??.75);const p=P(x,height+.09*Math.sin(now*.006+o.z),z),r=Math.max(2,Math.min(31,130/(z+camZ))),spin=.20+.8*Math.abs(Math.cos(now*.006+o.z*.15));ctx.fillStyle='#d98412';ctx.beginPath();ctx.ellipse(p[0]+r*.13,p[1],r*spin,r,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffd44b';ctx.beginPath();ctx.ellipse(p[0],p[1],r*spin,r,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff4a8';ctx.lineWidth=Math.max(1,r*.13);ctx.stroke();if(spin>.45){ctx.fillStyle='#c98519';ctx.fillRect(p[0]-r*.10,p[1]-r*.45,r*.20,r*.90);}}
  if(Object.hasOwn(POWERUPS,o.type)){const p=P(x,.9+.14*Math.sin(now*.004+o.z),z),r=Math.max(3,Math.min(33,190/(z+camZ))),color={magnet:'#e65c8a',armor:'#5dafff',boost:'#f8c853'}[o.type];circle(...p,r*1.1,'#15344a');circle(...p,r,color);ctx.fillStyle='#fff';ctx.font='900 '+Math.max(8,Math.floor(r*1.1))+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText({magnet:'M',armor:'T',boost:'×2'}[o.type],p[0],p[1]);ctx.textBaseline='alphabetic';}
  if(o.type==='pack'){const y=.70+.12*Math.sin(now*.004+o.z);box(x,z,.64,.78,.5,['#0d9fa0','#106d83','#abfff0'],y);for(const d of [-.40,.40])box(x+d,z,.24,.68,.4,['#b1dae4','#4d93aa','#e8fbff'],y);rectWorld(x,y+.28,z-.03,.32,.28,'#fff4aa');}
 }
 function draw(now){
  const detail=perf.settings().detail,g=game.g,zone=Math.floor(g.distance/260)%3,theme=[{name:'Zielone przedmieścia',sky:'#239fdb',mist:'#c7f5ff',ground:'#75c65b',build:'#80b7c9',light:'#99c9cf'},{name:'Dworzec miejski',sky:'#5375af',mist:'#d4e5ee',ground:'#90a3a2',build:'#6b7d96',light:'#abb9c5'},{name:'Złota godzina',sky:'#a867a3',mist:'#ffe2ae',ground:'#9aa568',build:'#9c829c',light:'#c5a5a2'}][zone];const sky=ctx.createLinearGradient(0,0,0,horizon+150);sky.addColorStop(0,theme.sky);sky.addColorStop(1,theme.mist);ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  circle(1030,zone===2?155:89,zone===2?55:44,zone===2?'#ffd19d':'#fff6b8');
  for(let i=0;i<(detail===0?3:5);i++){const x=((i*280+100-g.distance*.13)%1450+1450)%1450-80;circle(x,92+(i%3)*27,26,'#e6f9ff');circle(x+32,88+(i%3)*27,35,'#e6f9ff');circle(x+72,102+(i%3)*27,20,'#e6f9ff');}
  for(let i=0;i<14;i++){const x=i*102-40,y=155+(i*37%64);poly([[x,horizon+10],[x,y],[x+65,y],[x+65,horizon+10]],i%2?theme.build:theme.light);}
  ctx.fillStyle=theme.ground;ctx.fillRect(0,horizon,W,H-horizon);
  worldPoly([[-4.5,0,-1],[4.5,0,-1],[4.5,0,150],[-4.5,0,150]],'#777b83');
  for(const side of [-1,1])worldPoly([[side*3.9,0,-1],[side*5.6,0,-1],[side*5.6,0,150],[side*3.9,0,150]],'#d9d4c4');
  const offset=g.distance%2.1;
  ctx.fillStyle='#5b4740';ctx.beginPath();for(let j=(detail===0?30:55);j>=0;j--){const z=j*2.1-offset;if(z< -1.5||(detail<2&&j>22&&j%2))continue;for(let lane=-1;lane<=1;lane++){const x=lane*laneW;const pts=[[x-.83,.025,z],[x+.83,.025,z],[x+.83,.025,z+.32],[x-.83,.025,z+.32]].map(v=>P(...v));ctx.moveTo(...pts[0]);for(let k=1;k<4;k++)ctx.lineTo(...pts[k]);ctx.closePath();}}ctx.fill();
  for(let lane=-1;lane<=1;lane++)for(const r of [-.63,.63]){const x=lane*laneW+r;worldPoly([[x-.055,.065,-2],[x+.055,.065,-2],[x+.055,.065,140],[x-.055,.065,140]],'#e4edf0');}
  for(let j=(detail===0?5:10);j>=0;j--){const z=j*12-g.distance%12;if(z< -1)continue;for(const s of [-1,1]){const x=s*(6.1+(j%3)*.65);if(zone===1){box(x,z,2.4,3.2,5,['#b4b8b2','#798d98','#d9e3de']);rectWorld(x,1.0,z-.02,1.9,1.3,'#3b647d');box(x,z-.3,3.1,.18,5.6,['#4a788c','#34556e','#b3d5d9'],3.2);continue;}box(x,z,.34,2.25,.4,['#9c6845','#6d4633','#ba8756']);const p=P(x,3.15,z),r=900/(z+camZ);circle(...p,r*.75,'#258b5e');circle(p[0]-r*.33,p[1]+r*.13,r*.47,'#43b76a');circle(p[0]+r*.29,p[1]-r*.11,r*.48,'#60d073');}
   box(-4.6,z,.11,5.6,.12,['#637b8a','#3e525c','#b6c4ca']);box(4.6,z,.11,5.6,.12,['#637b8a','#3e525c','#b6c4ca']);worldPoly([[-4.6,5.5,z],[4.6,5.5,z],[4.6,5.58,z+.07],[-4.6,5.58,z+.07]],'#536675');
  }
  drawTunnel(g.distance);
  for(const x of [-2.3,0,2.3]){ctx.strokeStyle='#546477';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(...P(x,5.15,-1));ctx.lineTo(...P(x,5.15,140));ctx.stroke();}
  const objects=g.objects.filter(o=>!o.hit&&o.z+o.length-g.distance> -3.3&&o.z-g.distance<120).sort((a,b)=>b.z-a.z);
  for(const o of objects)drawObject(o,o.z-g.distance,now,g);
  const x=g.x*laneW,p=P(x,g.y,0),scale=focal/camZ,bob=g.duck||!g.grounded?0:Math.sin(g.distance*2.2)*Math.min(4,g.pace*5),duck=g.duck?.58:1;
  if(g.armor>0){const bubble=P(x,g.y+1.1,0);ctx.beginPath();ctx.ellipse(bubble[0],bubble[1],50,99,0,0,Math.PI*2);ctx.strokeStyle='#7ed6ff';ctx.lineWidth=4;ctx.stroke();}
  if(g.shield===0||Math.floor(now/100)%2===0){
   const shadow=P(x,g.ground||0,0);ctx.fillStyle='rgba(15,28,44,.28)';ctx.beginPath();ctx.ellipse(shadow[0],shadow[1],34,9,0,0,Math.PI*2);ctx.fill();
   ctx.save();ctx.translate(p[0],p[1]+bob);ctx.scale(1,duck);
   const swing=g.jet?0:Math.sin(g.distance*2.3)*Math.min(24,g.pace*26),lift=!g.grounded&&!g.jet?18:0;
   ctx.lineCap='round';ctx.lineWidth=18;ctx.strokeStyle='#263958';ctx.beginPath();ctx.moveTo(-14,-49);ctx.lineTo(-18+swing,-13-lift-Math.max(0,swing*.45));ctx.moveTo(14,-49);ctx.lineTo(18-swing,-13-lift-Math.max(0,-swing*.45));ctx.stroke();
   ctx.lineWidth=12;ctx.strokeStyle='#f6d2a4';ctx.beginPath();ctx.moveTo(-30,-113);ctx.lineTo(-44-swing,-78);ctx.moveTo(30,-113);ctx.lineTo(44+swing,-78);ctx.stroke();
   const outfit=profiles.outfit(selected),shirt=ctx.createLinearGradient(-34,0,34,0);shirt.addColorStop(0,outfit.dark);shirt.addColorStop(.45,outfit.light);shirt.addColorStop(1,outfit.dark);ctx.fillStyle=shirt;ctx.beginPath();rounded(-32,-131,64,78,15);ctx.fill();ctx.fillStyle='#173455';ctx.beginPath();rounded(-19,-121,38,51,9);ctx.fill();
   ctx.fillStyle='#f7cda5';ctx.beginPath();rounded(-25,-174,50,45,17);ctx.fill();ctx.fillStyle=outfit.cap;ctx.beginPath();rounded(-28,-180,56,22,10);ctx.fill();ctx.fillRect(-28,-165,62,7);
   ctx.strokeStyle='#fff';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(-25+swing,-9);ctx.lineTo(-8+swing,-9);ctx.moveTo(10-swing,-9);ctx.lineTo(28-swing,-9);ctx.stroke();
   if(g.jet>0){for(const i of [-1,1]){ctx.fillStyle='#a5dbe5';ctx.beginPath();rounded(i*20-10,-117,20,51,7);ctx.fill();const length=25+Math.sin(now*.035+i)*11;poly([[i*20-9,-67],[i*20+9,-67],[i*20,-67+length]],'#ff8735');poly([[i*20-4,-67],[i*20+4,-67],[i*20,-67+length*.65]],'#fff8b6');}}ctx.restore();
  }
  for(const p of particles){const alpha=Math.max(0,p.life/p.max);ctx.globalAlpha=alpha;if(p.label){ctx.font='bold 24px system-ui';ctx.textAlign='center';ctx.fillStyle=p.color;ctx.fillText(p.label,p.x,p.y);}else circle(p.x,p.y,p.r*alpha,p.color);}ctx.globalAlpha=1;if(flash>0){ctx.strokeStyle='rgba(255,60,70,'+Math.min(.8,flash*2)+')';ctx.lineWidth=22;ctx.strokeRect(0,0,W,H);}
  if(g.noticeTime>0){ctx.font='bold 30px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#163246';ctx.lineWidth=5;ctx.strokeText(g.notice,W/2,115);ctx.fillText(g.notice,W/2,115);}
 }
 function feedback(dt,now){const g=game.g,p=P(g.x*laneW,g.y+.7,0);for(const e of game.drainEvents()){audio.play(e.type);if(e.type==='hit')flash=.38;if(['coin','pack','jet','power','block','mission'].includes(e.type)){const color=e.type==='coin'?'#ffde65':e.type==='block'?'#7ed6ff':e.type==='mission'?'#ffe5a0':'#65ffe3';const count=e.type==='jet'?20:10;for(let i=0;i<count;i++){const a=i/count*Math.PI*2;particles.push({x:p[0],y:p[1],vx:Math.cos(a)*110,vy:Math.sin(a)*110-45,r:3+i%3,life:.6,max:.6,color});}if(e.type==='mission'){const mission=MISSIONS.find(m=>m.id===e.id);g.notice='Misja: '+mission.label;g.noticeTime=2.8;}if(e.points)particles.push({x:p[0],y:p[1]-35,vx:0,vy:-65,life:.8,max:.8,label:'+'+e.points,color});}}if(g.speed>1&&!g.jet&&particles.length<65&&mode==='playing'&&progress.data.trail!=='first'){particles.push({x:p[0],y:p[1]+35,vx:0,vy:75,r:4,life:.27,max:.27,color:progress.color()});}if(g.jet>0&&particles.length<80&&mode==='playing'){for(const k of [-1,1])particles.push({x:p[0]+k*20,y:p[1]+4,vx:k*12,vy:100,r:6,life:.25,max:.25,color:'#ffb13e'});}for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}particles=particles.filter(p=>p.life>0).slice(-perf.settings().particles);flash=Math.max(0,flash-dt);if(mode==='playing')audio.tick(g,now);}
 function drawSport(now){
  const g=sport.g,boxing=chosen==='boxing',bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,boxing?'#17233b':'#163b55');bg.addColorStop(1,boxing?'#492c49':'#237a55');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  ctx.textAlign='center';ctx.font='900 30px system-ui';ctx.fillStyle='#d5eff6';ctx.fillText(boxing?'TRAF W ŚWIECĄCĄ TARCZĘ':'OBROŃ PIŁKĘ W WYBRANEJ STREFIE',W/2,135);
  if(boxing){
   for(let z=0;z<2;z++){const x=z?880:400,y=365,active=g.target?.zone===z;circle(x,y,135,active?'#ffcd63':'#526278');circle(x,y,105,active?'#ed7052':'#34465b');circle(x,y,65,active?'#ffdc8c':'#526278');ctx.fillStyle='#fff';ctx.font='900 26px system-ui';ctx.fillText(z?'PRAWA':'LEWA',x,y+185);}
   if(g.target){const x=g.target.zone?880:400;ctx.beginPath();ctx.arc(x,365,145,-Math.PI/2,-Math.PI/2+2*Math.PI*Math.max(0,1-g.target.age/g.target.limit));ctx.lineWidth=9;ctx.strokeStyle='#fff';ctx.stroke();}
  }else{
   ctx.strokeStyle='#d6e8df';ctx.lineWidth=9;ctx.strokeRect(220,190,840,380);
   for(let z=0;z<6;z++){const x=220+(z%3)*280,y=190+Math.floor(z/3)*190;ctx.fillStyle=sportPose.zones.includes(z)?'#49e2b960':'#ffffff09';ctx.fillRect(x+4,y+4,272,182);ctx.lineWidth=2;ctx.strokeStyle='#c1e6de80';ctx.strokeRect(x,y,280,190);}
   if(g.target){const z=g.target.zone,x=360+(z%3)*280,y=285+Math.floor(z/3)*190,p=Math.min(1,g.target.age/g.target.limit),bx=640+(x-640)*p,by=160+(y-160)*p;circle(x,y,55,'#f9d66b55');circle(bx,by,12+34*p,'#f3f5ec');circle(bx,by,4+10*p,'#253c45');}
  }
  if(g.noticeTime>0){ctx.font='900 38px system-ui';ctx.fillStyle='#ffe18b';ctx.fillText(g.notice,W/2,635);}
 }
 function frame(now){
  requestAnimationFrame(frame);const timing=frameTiming(last||null,now),dt=timing.dt;last=now;if(document.hidden){perf.sample(now,null,null,false);return;}if(timing.stalled&&mode==='playing'){pause();show('Pauza techniczna','Telefon nie nadążał z obliczeniami. Zmniejsz jakość grafiki, jeśli problem się powtarza.','Wznów');}const modeAtFrame=mode;
  if(mode==='tv')textIf('syncClock',String(Math.floor(now/10)*10).padStart(8,'0')+' ms');
  aiCost=null;if(cameraMode)detect(now);
  if(mode==='playing'&&modeAtFrame==='playing'){
   if(cameraMode&&(now-lastFrame>300||now-lastFullFrame>350)){menuGestures.reset();setMode('lost');show('Wróć do kadru','Gra zatrzymana. Ustaw się tak, by kamera widziała całą sylwetkę.');}
   else{
    if(sport){const zones=cameraMode&&pose.full&&now-lastFullFrame<250?sportPose.zones:cameraMode?[]:[...keys].filter(k=>/^[1-6]$/.test(k)).map(k=>Number(k)-1);if(!cameraMode)sportPose={punches:[],zones};for(const part of simulationSteps(dt))sport.step(part,{zones});for(const event of sport.drainEvents())audio.play(event.type);if(sport.g.ended)ended();}else{
    const input={pace:cameraMode?(pose.full&&now-lastFullFrame<250?pose.pace:0):1,duck:cameraMode?(now-lastFrame<250&&pose.duck):keys.has('ArrowDown')||keys.has('s')};for(const part of simulationSteps(dt)){game.step(part,input);if(game.g.ended)break;if(cameraMode&&now-lastFullFrame<250&&isActiveMotion(pose,game.g))activeSeconds+=part;}
    feedback(dt,now);if(game.g.ended)ended();}
   }
  }
  if(now-lastHud>=100||dirty){lastHud=now;
  if(diagnostics&&cameraMode){const m=pose.metrics||{},th=pose.thresholds||{};$('diag').textContent=delegate+' • AI '+Math.round(inferFps)+' FPS • '+Math.round(inferMs)+' ms\nGrafika '+Math.round(renderFps)+' FPS • '+drawCost.toFixed(1)+' ms • '+perf.settings().name+'\nWiek próbki '+Math.round(lastCaptureAge||0)+' ms\nTV '+tvMs+' ms • tolerancja '+runAllowance+' ms\n'+video.videoWidth+'×'+video.videoHeight+' • '+(pose.full?'cała sylwetka':pose.visible?'częściowa sylwetka':'brak sylwetki')+'\nTor '+(pose.lane??0)+' | tempo '+Math.round((pose.pace||0)*100)+'% | unik '+(pose.duck?'TAK':'—')+'\nGest: '+(now-lastGestureAt<4000?lastGesture:'—')+'\nSkok '+(m.jump||0).toFixed(2)+' / '+(th.jump||0).toFixed(2)+' • unik '+(m.duck||0).toFixed(2)+' / '+(th.duck||0).toFixed(2)+(diagnosticError?'\n'+diagnosticError:'');}
  const g=game.g;textIf('score',Math.floor(g.score));textIf('distance',Math.floor(g.distance)+' m');textIf('coins',g.coins);textIf('hearts','♥'.repeat(g.hp)+'♡'.repeat(g.maxHp-g.hp));textIf('jet',g.jet>0?'JET '+g.jet.toFixed(1)+' s':'JET ×'+g.charge);widthIf('pace',100*g.pace);textIf('combo',g.combo>=5?'×'+Math.min(3,1+Math.floor(g.combo/5))+' • '+g.combo+' monet':'');textIf('powerups',['magnet','armor','boost'].filter(k=>g[k]>0).map(k=>POWERUPS[k].label+' '+Math.ceil(g[k])+' s').join(' • '));const mission=MISSIONS.find(m=>!g.missionDone.includes(m.id));textIf('mission',mission?mission.label+' '+Math.min(mission.target,Math.floor(g[mission.field]))+'/'+mission.target:'Wszystkie misje ukończone!');widthIf('missionbar',mission?Math.min(100,100*g[mission.field]/mission.target):100);textIf('zone',tunnelAt(g.distance)?'Tunel kolejowy':['Zielone przedmieścia','Dworzec miejski','Złota godzina'][Math.floor(g.distance/260)%3]);textIf('roof',g.ground>=ROOF_HEIGHT-.05&&g.grounded?'DACH POCIĄGU • '+Math.floor(g.roofMeters)+' m':'');$('touch').hidden=chosen!=='rail'||cameraMode||mode!=='playing';$('sportTouch').hidden=chosen==='rail'||cameraMode||mode!=='playing';$('boxingTouch').hidden=chosen!=='boxing';$('goalTouch').hidden=chosen!=='goalkeeper';if(sport){textIf('sportScore',sport.g.score);textIf('sportTime',sport.g.seconds===0&&!sport.g.ended?'Dogrywka':Math.ceil(sport.g.seconds)+' s');textIf('sportHit',sport.g.hit);textIf('sportMiss',sport.g.miss);textIf('sportCombo','×'+sport.g.combo);}$('recal').hidden=!cameraMode||!['ready','paused','lost','ended','personal'].includes(mode);
  }
  let rendered=null;const q=perf.settings(),interval=1000/(mode==='playing'?q.fps:8);if(dirty||now>=renderDue-2){const cw=Math.round(W*q.scale),ch=Math.round(H*q.scale);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}ctx.setTransform(cw/W,0,0,ch/H,0,0);const t=performance.now();if(chosen!=='rail'&&sport)drawSport(now);else draw(now);rendered=performance.now()-t;drawCost=drawCost?drawCost*.8+rendered*.2:rendered;if(lastRendered&&now-lastRendered<1000){const fps=1000/Math.max(1,now-lastRendered);renderFps=renderFps?renderFps*.85+fps*.15:fps;}lastRendered=now;renderDue=dirty||now-renderDue>interval*2?now+interval:renderDue+interval;dirty=false;}perf.sample(now,rendered,aiCost,mode==='playing');
 }
 tvLabel();playerMenu();document.documentElement.dataset.moveReady='true';requestAnimationFrame(frame);
})();
