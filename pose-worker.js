// Camera frames and model stay on this device.
let detector;
self.onmessage=async({data:m})=>{
 if(m.type==='init'){
  try{
   const {FilesetResolver,PoseLandmarker}=await import(m.base+'/vision_bundle.mjs');
   const files=await FilesetResolver.forVisionTasks(m.base+'/wasm');
   const options={...m.options,baseOptions:{...m.options.baseOptions,delegate:m.preferDelegate==='CPU'?'CPU':'GPU'}};
   let delegate=options.baseOptions.delegate;try{detector=await PoseLandmarker.createFromOptions(files,options);}catch{options.baseOptions.delegate='CPU';delegate='CPU';detector=await PoseLandmarker.createFromOptions(files,options);}
   self.postMessage({type:'ready',delegate});
  }catch(e){self.postMessage({type:'error',message:String(e.message||e)});}
 }else if(m.type==='frame'){
  try{const start=performance.now(),r=detector.detectForVideo(m.bitmap,m.at);self.postMessage({type:'result',id:m.id,at:m.at,elapsed:performance.now()-start,landmarks:r.landmarks?.[0]||null,world:r.worldLandmarks?.[0]||null});}
  catch(e){self.postMessage({type:'error',message:String(e.message||e)});}
  finally{m.bitmap?.close();}
 }
};
