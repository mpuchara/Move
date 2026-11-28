// Tests the actual packaged model (not a synthetic-landmark replacement).
// A blank frame must produce a valid inference result; this is not a human gesture accuracy benchmark.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../android/app/build/generated/moveAssets');
const server=createServer(async(req,res)=>{
 try{
  const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
  if(!path.startsWith(root+'/')){res.writeHead(403);return res.end();}
  const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm'}[extname(path)]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(await readFile(path));
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--disable-gpu']});
 const origin='http://127.0.0.1:'+server.address().port;
 const page=await browser.newPage();
 const external=[];await page.route('**/*',route=>{if(route.request().url().startsWith(origin+'/'))return route.continue();external.push(route.request().url());return route.abort();});
 await page.goto(origin+'/');
 const result=await page.evaluate(async()=>{
  const base=location.origin+'/mediapipe';
  const {FilesetResolver,PoseLandmarker}=await import(base+'/vision_bundle.mjs');
  const files=await FilesetResolver.forVisionTasks(base+'/wasm');
  const options={baseOptions:{modelAssetPath:base+'/pose_landmarker_lite.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55};
  const detector=await PoseLandmarker.createFromOptions(files,options);
  const c=document.createElement('canvas');c.width=640;c.height=480;const ctx=c.getContext('2d');ctx.fillStyle='#777';ctx.fillRect(0,0,640,480);
  const at=performance.now(),r=detector.detectForVideo(c,at),elapsed=performance.now()-at;detector.close();
  return {valid:Array.isArray(r.landmarks)&&Array.isArray(r.worldLandmarks),poses:r.landmarks.length,elapsed};
 });
 assert.ok(result.valid,'real packaged model returned valid inference result');
 assert.equal(result.poses,0,'no person in blank test image');
 assert.deepEqual(external,[],'no external network required by packaged model');
 console.log('Real MediaPipe CPU model smoke passed:',JSON.stringify(result));
 await page.close();
 // Worker runtime capability is reported separately. Fallback is deliberately allowed on headless CI.
 const workerPage=await browser.newPage();await workerPage.goto(origin+'/');
 const workerResult=await workerPage.evaluate(async()=>{
  const {createPosePipeline}=await import('/pose-pipeline.mjs');const base=location.origin+'/mediapipe';
  const pipeline=await createPosePipeline({base,workerUrl:new URL('/pose-worker.js',location.origin),options:{baseOptions:{modelAssetPath:base+'/pose_landmarker_lite.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:1},preferWorker:true,maxSampleAge:1500,preferDelegate:'CPU'});
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;canvas.getContext('2d').fillRect(0,0,640,480);
  let sample=null;try{for(let i=0;i<120&&!sample;i++){pipeline.submit(canvas,performance.now());await new Promise(r=>setTimeout(r,40));try{sample=pipeline.take(performance.now());}catch(e){if(pipeline.backend==='worker')await pipeline.fallback();else throw e;}}return {backend:pipeline.backend,label:pipeline.label,valid:!!sample,elapsed:sample?.elapsed??null};}finally{pipeline.close();}
 });
 assert.ok(workerResult.valid,'worker-preferred pipeline or compatibility fallback produces a sample');
 console.log('Real model pipeline:',JSON.stringify(workerResult));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
