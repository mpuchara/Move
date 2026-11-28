// Original synthesized audio, no external assets.
export function createAudio(){
 let ac=null,enabled=true,master=null,lastStep=0;
 function unlock(){if(!enabled)return;try{const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return;if(!ac){ac=new Audio();master=ac.createGain();master.gain.value=.23;master.connect(ac.destination);}if(ac.state==='suspended')ac.resume().catch(()=>{});}catch{}}
 function setEnabled(v){enabled=!!v;if(master)master.gain.value=enabled?.23:0;if(enabled)unlock();}
 function tone(freq,end,duration,delay=0,volume=.25,type='sine'){
  if(!enabled||!ac||ac.state!=='running')return;
  const t=ac.currentTime+delay,o=ac.createOscillator(),gain=ac.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.008);gain.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(gain);gain.connect(master);o.start(t);o.stop(t+duration+.01);
 }
 function play(type){
  if(type==='coin'){tone(880,1100,.11,0,.24,'triangle');tone(1320,1760,.14,.055,.17,'sine');}
  else if(type==='mission'){[523,659,784,1047].forEach((f,i)=>tone(f,f,.21,i*.10,.18,'triangle'));}
  else if(type==='block')tone(290,110,.25,0,.24,'triangle');
  else if(type==='power'||type==='pack'){[392,523,659,784].forEach((f,i)=>tone(f,f*1.1,.16,i*.075,.18,'triangle'));}
  else if(type==='jump')tone(250,620,.13,0,.20,'triangle');
  else if(type==='hit'){tone(125,40,.28,0,.45,'sawtooth');tone(220,95,.17,0,.16,'triangle');}
  else if(type==='jet'){tone(70,370,.55,0,.25,'sawtooth');tone(220,880,.4,.06,.12,'triangle');}
  else if(type==='jetEnd')tone(480,100,.32,0,.16,'triangle');
  else if(type==='end'){[440,330,220].forEach((f,i)=>tone(f,f*.85,.35,i*.17,.19,'triangle'));}
  else if(type==='start'){[330,440,660].forEach((f,i)=>tone(f,f,.19,i*.11,.17,'triangle'));}
 }
 function tick(g,now){if(g.speed<1||g.jet>0||!g.grounded)return;const interval=420-Math.min(210,g.speed*9);if(now-lastStep>=interval){lastStep=now;tone(85,42,.075,0,.065,'triangle');}}
 return {unlock,setEnabled,play,tick};
}
