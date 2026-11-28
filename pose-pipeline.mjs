import {POSE_TIMING} from './performance.mjs';
// One in-flight frame and one latest result. No growing queues.
export function createFrameGate(maxAge=220){
 let next=0,pending=null;
 return {begin(at){if(pending||!Number.isFinite(at))return null;pending={id:++next,at};return {...pending};},
 complete(id,now){if(!pending||pending.id!==id)return false;const age=now-pending.at;pending=null;return age>=0&&age<=maxAge;},
 busy:()=>!!pending,expired:(now,timeout=1800)=>!!pending&&now-pending.at>timeout,reset(){pending=null;}};
}
export async function createPosePipeline({base,options,workerUrl,preferWorker=true,maxSampleAge=POSE_TIMING.sample,preferDelegate='GPU'}){
 let worker=null,model=null,closed=false,latest=null,error=null,backend='',delegate='',gate=createFrameGate(maxSampleAge),stale=0;
 async function main(){
  const {FilesetResolver,PoseLandmarker}=await import(base+'/vision_bundle.mjs');
  const files=await FilesetResolver.forVisionTasks(base+'/wasm');
  const opts={...options,baseOptions:{...options.baseOptions,delegate:preferDelegate}};
  try{model=await PoseLandmarker.createFromOptions(files,opts);delegate=preferDelegate;}catch{opts.baseOptions.delegate='CPU';model=await PoseLandmarker.createFromOptions(files,opts);delegate='CPU';}
  if(closed){model.close();throw Error('Closed pose pipeline');}backend='main';
 }
 if(preferWorker&&typeof Worker!=='undefined'&&typeof createImageBitmap==='function'&&typeof OffscreenCanvas!=='undefined'){
  try{
   worker=new Worker(workerUrl);
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Worker initialization timeout')),12000);
    worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message||'Worker failed'));};
    worker.onmessage=({data:m})=>{if(m.type==='ready'){clearTimeout(timer);delegate=m.delegate;resolve();}else if(m.type==='error'){clearTimeout(timer);reject(Error(m.message));}};
    worker.postMessage({type:'init',base,options,preferDelegate});
   });
   backend='worker';
   worker.onerror=e=>{error=Error(e.message||'Worker failed');gate.reset();};
   worker.onmessage=({data:m})=>{if(closed||backend!=='worker')return;if(m.type==='error'){error=Error(m.message);gate.reset();return;}if(m.type==='result'){if(gate.complete(m.id,performance.now())){latest=m;stale=0;}else if(++stale>=8)error=Error('Pose worker repeatedly late');}};
  }catch{worker?.terminate();worker=null;await main();}
 }else await main();
 return {
  get label(){return delegate+' / '+(backend==='worker'?'Worker':'Main');},get backend(){return backend;},
  async fallback(){if(closed||backend!=='worker')return false;worker?.terminate();worker=null;gate.reset();latest=null;error=null;await main();return true;},
  submit(video,at){
   if(closed||error)return false;
   if(backend==='main'){const start=performance.now(),r=model.detectForVideo(video,at);latest={at,elapsed:performance.now()-start,landmarks:r.landmarks?.[0]||null,world:r.worldLandmarks?.[0]||null};return true;}
   const req=gate.begin(at);if(!req)return false;const owner=worker;
   createImageBitmap(video).then(bitmap=>{if(closed||!worker||worker!==owner||backend!=='worker'){bitmap.close();return;}try{worker.postMessage({type:'frame',...req,bitmap},[bitmap]);}catch(e){bitmap.close();error=e;gate.reset();}}).catch(e=>{if(!closed&&backend==='worker'&&worker===owner){error=e;gate.reset();}});return true;
  },
  take(now){if(error)throw error;if(gate.expired(now)){gate.reset();throw Error('Pose worker stalled');}const r=latest;latest=null;return r&&now-r.at<=maxSampleAge?r:null;},
  close(){if(closed)return;closed=true;worker?.terminate();worker=null;gate.reset();latest=null;model?.close();model=null;}
 };
}
