// ES5/XHR receiver for older TVs. Only the game canvas is sent, never camera pixels.
(function(){
 var picture=document.getElementById('picture'),hud=document.getElementById('hud'),message=document.getElementById('message'),status=document.getElementById('status'),ack=-1,last=0,active=false,seq=-1;
 var descriptions={tv:'Połączono. Przygotowanie kalibracji…',menu:'Wybierz GRAJ na telefonie.',loading:'Uruchamianie kamery i AI…',calibrating:'Kalibracja: stań spokojnie, cała sylwetka w kadrze.',personal:'Kalibracja ruchów.',ready:'Gotowi? Start automatyczny lub unieś obie ręce.',paused:'Pauza',lost:'Wróć do kadru',ended:'Koniec rundy',games:'Wybierz grę',players:'Wybierz gracza'};
 function display(s){if(!s)return;var g=s.kind==='rail'?s.rail:s.sport;seq=s.seq;document.documentElement.setAttribute('data-move-mode',s.mode);if(g){hud.textContent=s.kind==='rail'?'Punkty '+Math.floor(g.score)+'   •   '+Math.floor(g.distance)+' m   •   Monety '+g.coins:'Punkty '+g.score+'   •   '+Math.ceil(g.seconds)+' s';}
 message.style.display=s.mode==='playing'?'none':'block';message.textContent=s.mode==='ready'?(s.startBlock==='tv'?'Oczekiwanie na obraz TV…':s.startBlock==='pose'?'Pokaż całą sylwetkę.':'START ZA '+(typeof s.startIn==='number'?s.startIn:5)+' s • unieś ręce, aby zacząć wcześniej'):(descriptions[s.mode]||'MOVE');status.textContent='RC14 • obraz gry • '+s.mode+' #'+seq;
 }
 function poll(){if(active)return;active=true;var xhr=new XMLHttpRequest();xhr.open('GET','image'+(ack<0?'':'?ack='+ack));xhr.timeout=1600;
 function done(){active=false;setTimeout(poll,75);}
 xhr.onload=function(){try{if(xhr.status!==200)throw Error('HTTP '+xhr.status);var p=JSON.parse(xhr.responseText);if(!p.jpeg||p.at<=ack){done();return;}picture.onload=function(){ack=p.at;last=Date.now();picture.style.display='block';display(p.state);document.documentElement.setAttribute('data-move-rendered','true');done();};picture.onerror=done;picture.src=p.jpeg;}catch(e){status.textContent='RC14 • błąd '+e.message;done();}};
 xhr.onerror=xhr.ontimeout=done;xhr.send();}
 setInterval(function(){if(!last||Date.now()-last>1500){message.style.display='block';message.textContent='Brak aktualnego obrazu. Sprawdź telefon i Wi-Fi.';status.textContent='RC14 • oczekiwanie na obraz';}},500);
 poll();
}());
