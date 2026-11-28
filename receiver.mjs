import {createRenderer} from './renderer.mjs';
import {createClockSync,createSnapshotBuffer} from './sync.mjs';
const $=id=>document.getElementById(id),canvas=$('scene'),ctx=canvas.getContext('2d',{alpha:false}),renderer=createRenderer(ctx),clock=createClockSync(),buffer=createSnapshotBuffer();
let last=0,busy=false,lastPoll=0,next=0,lastText='';
$('fullscreen').onclick=()=>document.documentElement.requestFullscreen?.().catch(()=>{});
const messages={players:['Wybierz gracza','Wybierz profil na telefonie.'],games:['Wybierz grę','Rail Rush • Boxing • Goalkeeper'],menu:['Gotowi?','Uruchom kamerę na telefonie.'],tv:['MOVE Sync','Połączono. Wróć do gry na telefonie.'],loading:['Ładowanie','Trwa uruchamianie AI.'],calibrating:['Kalibracja','Stań spokojnie, cała sylwetka w kadrze.'],personal:['Kalibracja ruchów','Wykonaj polecenie widoczne na telefonie.'],ready:['Gotowi do startu?','Unieś obie ręce nad głowę.'],paused:['Pauza','Obie ręce w górę: wznów.'],lost:['Wróć do kadru','Pokaż całą sylwetkę.'],ended:['Koniec rundy','Obie ręce: ponów • jedna: wybór gry.'],profile:['Profil','Ustawienia na telefonie.'],rewards:['Nagrody','Ustawienia na telefonie.']};
async function poll(){if(busy)return;busy=true;const sent=performance.now(),controller=typeof AbortController==='function'?new AbortController():null,timer=setTimeout(()=>controller?.abort(),1800);try{const r=await fetch('./state',{cache:'no-store',signal:controller?.signal});if(!r.ok)throw Error('HTTP '+r.status);const p=await r.json(),received=performance.now();clock.observe(sent,received,p.server);if(p.state&&p.server-p.at<700&&buffer.push({at:p.at,state:p.state}))last=received;}catch{}finally{clearTimeout(timer);busy=false;}}
function frame(now){requestAnimationFrame(frame);if(now-lastPoll>=45){lastPoll=now;poll();}const stats=clock.stats(),state=buffer.sample(now+stats.offset-stats.buffer);const stale=!last||now-last>700;
 if(stale||!state){$('overlay').hidden=false;$('title').textContent='MOVE Sync';$('msg').textContent='Brak aktualnego stanu. Sprawdź telefon i Wi-Fi.';$('status').textContent='Rozłączono';return;}
 const sport=state.kind!=='rail'&&state.sport,g=sport?state.sport:state.rail;
 if(now>=next){const interval=1000/45;next=next&&now-next<interval*2?next+interval:now+interval;ctx.setTransform(1,0,0,1,0,0);if(sport)renderer.drawSport(now,g,state.kind,state.zones);else renderer.draw(now,g,state.outfit,state.particles,state.flash,state.detail);}
 const hud=sport?'Punkty '+g.score+'     •     '+Math.ceil(g.seconds)+' s     •     Trafienia '+g.hit:'Punkty '+Math.floor(g.score)+'     •     '+Math.floor(g.distance)+' m     •     Monety '+g.coins+'     •     '+('♥'.repeat(Math.max(0,Math.min(4,g.hp))));if(hud!==lastText){$('hud').textContent=hud;lastText=hud;}
 $('overlay').hidden=state.mode==='playing';if(state.mode!=='playing'){const m=messages[state.mode]||['MOVE','Ustawienia na telefonie'];$('title').textContent=state.mode==='games'?['Rail Rush','Boxing','Goalkeeper'][state.highlighted]:m[0];$('msg').textContent=m[1];}
 $('status').textContent='MOVE Sync • RTT '+Math.round(stats.rtt||0)+' ms • bufor '+stats.buffer+' ms';
}
requestAnimationFrame(frame);
