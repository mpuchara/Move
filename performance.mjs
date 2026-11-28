// Adaptive rendering and bounded physics scheduling.
export function createPerformance(mode='auto'){
 const levels=[{name:'Eco',scale:.625,fps:30,poseFps:18,detail:0,particles:35},{name:'Balanced',scale:.8,fps:45,poseFps:24,detail:1,particles:65},{name:'High',scale:1,fps:60,poseFps:30,detail:2,particles:100}];
 const modes={eco:0,balanced:1,high:2};let selected='auto',level=1,slow=0,fast=0,last=null,lastChange=0,frameMs=16.7,drawMs=0,inferMs=0,ageMs=0,frames=0;
 function setMode(m){selected=Object.hasOwn(modes,m)?m:'auto';level=selected==='auto'?1:modes[selected];slow=fast=0;last=null;lastChange=0;frameMs=16.7;drawMs=inferMs=ageMs=0;frames=0;}
 function sample(now,renderCost,aiCost,playing=true,sampleAge=null){
  if(Number.isFinite(sampleAge)&&sampleAge>=0)ageMs=ageMs*.9+sampleAge*.1;
  if(Number.isFinite(renderCost)&&renderCost>=0)drawMs=drawMs*.85+renderCost*.15;
  if(Number.isFinite(aiCost)&&aiCost>=0)inferMs=inferMs*.85+aiCost*.15;
  const dt=last===null?0:now-last;last=now;
  if(!playing||dt<=0||dt>200){slow=fast=0;return;}
  frameMs=frameMs*.90+dt*.10;frames++;
  if(selected!=='auto')return;
  const heavy=frameMs>40||drawMs>17||inferMs>34||ageMs>140, light=frameMs<23&&drawMs<9&&inferMs<18&&ageMs<75;
  slow=heavy?slow+dt:0;fast=light?fast+dt:0;
  if(slow>=1800&&level>0&&now-lastChange>2000){level--;slow=fast=0;lastChange=now;}
  else if(fast>=8000&&level<2&&now-lastChange>8000){level++;slow=fast=0;lastChange=now;}
 }
 function settings(){return levels[level];}
 function stats(){return {mode:selected,level:settings().name,rafFps:1000/frameMs,drawMs,inferMs,ageMs,samples:frames};}
 setMode(mode);
 return {setMode,sample,settings,stats};
}
export function simulationSteps(dt){
 if(!Number.isFinite(dt)||dt<=0)return [];
 const elapsed=Math.min(.25,dt),n=Math.ceil(elapsed/.025);
 return Array(n).fill(elapsed/n);
}

// A long scheduling stall must pause gameplay, never silently consume a partial frame.
export function frameTiming(previous,now){const dt=previous===null?0:(now-previous)/1000;return Number.isFinite(dt)&&dt>=0?{dt:dt>.25?0:dt,stalled:dt>.25}:{dt:0,stalled:false};}
