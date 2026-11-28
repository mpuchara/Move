// ES5/XHR receiver for older TVs. Only the game canvas is sent, never camera pixels.
(function(){
 var picture=document.getElementById('picture'),hud=document.getElementById('hud'),message=document.getElementById('message'),status=document.getElementById('status'),ack=-1,last=0,active=false,seq=-1,fps=0,frames=0,fpsAt=Date.now();
 var descriptions={tv:'Połączono. Przygotowanie kalibracji…',menu:'Wybierz GRAJ na telefonie.',loading:'Uruchamianie kamery i AI…',calibrating:'Kalibracja: stań spokojnie, cała sylwetka w kadrze.',personal:'Kalibracja ruchów.',ready:'Gotowi? Start automatyczny lub unieś obie ręce.',paused:'Pauza',lost:'Wróć do kadru',ended:'Koniec rundy',games:'Wybierz grę',players:'Wybierz gracza'};
 function display(s){if(!s)return;var g=s.kind==='rail'?s.rail:s.sport;seq=s.seq;document.documentElement.setAttribute('data-move-mode',s.mode);if(g){hud.textContent=s.kind==='rail'?'Punkty '+Math.floor(g.score)+'   •   '+Math.floor(g.distance)+' m   •   Monety '+g.coins:'Punkty '+g.score+'   •   '+Math.ceil(g.seconds)+' s';}
 message.style.display=s.mode==='playing'?'none':'block';message.textContent=s.mode==='ready'?(s.startBlock==='tv'?'Oczekiwanie na obraz TV…':s.startBlock==='pose'?'Pokaż całą sylwetkę.':'START ZA '+(typeof s.startIn==='number'?s.startIn:5)+' s • unieś ręce, aby zacząć wcześniej'):(descriptions[s.mode]||'MOVE');status.textContent='RC19 • '+picture.naturalWidth+'×'+picture.naturalHeight+' • '+fps+' FPS • '+s.mode;
 }
 function poll(){if(active)return;active=true;var xhr=new XMLHttpRequest();xhr.open('GET','image'+(ack<0?'':'?ack='+ack));xhr.timeout=1600;
 function done(delay){active=false;setTimeout(poll,typeof delay==='number'?delay:20);}
 xhr.onload=function(){try{if(xhr.status===204){done(18);return;}if(xhr.status!==200)throw Error('HTTP '+xhr.status);var p=JSON.parse(xhr.responseText);if(!p.jpeg||p.at<=ack){done(18);return;}picture.onload=function(){ack=p.at;last=Date.now();frames++;if(last-fpsAt>=1000){fps=Math.round(frames*1000/(last-fpsAt));frames=0;fpsAt=last;}picture.style.display='block';display(p.state);document.documentElement.setAttribute('data-move-rendered','true');done(4);};picture.onerror=done;picture.src=p.jpeg;}catch(e){status.textContent='RC19 • błąd '+e.message;done();}};
 xhr.onerror=xhr.ontimeout=function(){done(100);};xhr.send();}
 setInterval(function(){if(!last||Date.now()-last>1500){message.style.display='block';message.textContent='Brak aktualnego obrazu. Sprawdź telefon i Wi-Fi.';status.textContent='RC19 • oczekiwanie na obraz';}},500);
 poll();
}());
