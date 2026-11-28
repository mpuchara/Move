import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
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
 browser=await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 const origin='http://127.0.0.1:'+server.address().port;
 const context=await browser.newContext({viewport:{width:1280,height:720},permissions:['camera']});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const waitMode=m=>page.waitForFunction(m=>document.querySelector('#panel').dataset.mode===m,m);
 const click=id=>page.locator('#'+id).click();
 const text=id=>page.locator('#'+id).innerText();
 await page.goto(origin+'/?ai=main');await waitMode('players');
 const download=page.waitForEvent('download');await click('backupExport');const file=await download;const backup=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(backup.format,'move-profiles');backup.profiles.slots[0].name='Backup test';const input=page.locator('#backupFile');await input.setInputFiles({name:'move.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});await click('backupConfirm');assert.ok((await text('player-0')).includes('Backup test'));await click('backupUndo');await click('backupConfirm');assert.ok(!(await text('player-0')).includes('Backup test'));await input.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Nieobsługiwany'));assert.equal(await page.locator('#backupConfirm').isVisible(),false);await click('player-0');await waitMode('games');
 for(const game of ['rail','boxing','goalkeeper']){
  await click('game-'+game);await waitMode('menu');await click('demoOptions summary');await click('demo');await waitMode('playing');
  await page.waitForTimeout(1400);
  assert.equal(await page.locator(game==='rail'?'#hud':'#sportHud').isVisible(),true);
  if(game==='rail')assert.ok(parseInt(await text('distance'))>0,'Rail moves in demo');
  else assert.ok(parseInt(await text('sportTime'))<30,'Sport timer runs');
  await click('pause');await waitMode('paused');await click('finish');await waitMode('ended');await click('back');await waitMode('menu');await click('switchGame');await waitMode('games');
 }
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('move.profiles')));
 assert.equal(saved.slots[0].progress.runs||0,0,'demo does not save rail record');
 assert.equal(saved.slots[0].sports.boxing.runs,0,'demo does not save boxing record');
 await click('game-rail');await waitMode('menu');
 // Real browser camera/video lifecycle, deterministic injected landmarks instead of an AI model.
 const mock=`export const FilesetResolver={forVisionTasks:async()=>({})};
 export const PoseLandmarker={createFromOptions:async()=>({detectForVideo:()=>{if(window.failAI){window.failAI=false;throw Error('Injected inference fault');}return {landmarks:[window.testPose]};},close(){}})};`;
 await page.route('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs',route=>route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:mock}));
 await page.evaluate(()=>{window.testPose=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));for(const [i,x,y] of [[0,.5,.15],[11,.44,.28],[12,.56,.28],[23,.46,.51],[24,.54,.51],[25,.46,.7],[26,.54,.7],[27,.46,.9],[28,.54,.9],[15,.42,.45],[16,.58,.45]])Object.assign(window.testPose[i],{x,y});});
 await click('primary');await waitMode('tv');await click('setupSkip');await waitMode('ready');
 const pose=async(kind)=>{await page.evaluate(k=>{const p=window.testPose;p[15]={x:.42,y:.45,visibility:1};p[16]={x:.58,y:.45,visibility:1};if(k==='both'){p[15].y=.06;p[16].y=.06;}if(k==='one')p[15].y=.06;if(k==='cross'){p[15].x=.53;p[16].x=.47;p[15].y=p[16].y=.36;}},kind);await page.waitForTimeout(kind==='neutral'?350:kind==='cross'?1900:1400);};
 await pose('neutral');await page.evaluate(()=>{window.originalPose=window.testPose.map(p=>({...p}));window.testPose=window.testPose.map(p=>({...p,x:p.x+.035}));window.testPose[15].y=.22;window.testPose[16].y=.22;});await waitMode('playing');await page.evaluate(()=>{window.testPose=window.originalPose.map(p=>({...p}));});await pose('neutral');assert.ok((await text('motionStatus')).includes('KAMERA'));const stationary=parseInt(await text('distance'));await page.waitForTimeout(1000);assert.ok(parseInt(await text('distance'))-stationary<=1,'camera neutral stays still');await page.evaluate(()=>{window.basePose=window.testPose.map(p=>({...p}));});for(let i=0;i<8;i++){await page.evaluate(i=>{window.testPose=window.basePose.map(p=>({...p}));const leg=i%2;window.testPose[25+leg].y-=.023;window.testPose[27+leg].y-=.012;},i);await page.waitForTimeout(260);}assert.ok(parseInt(await text('distance'))>stationary+2,'alternating camera knees drive actual distance');await page.evaluate(()=>{window.testPose=window.basePose.map(p=>({...p}));});await page.waitForTimeout(1700);const stopped=parseInt(await text('distance'));await page.waitForTimeout(900);assert.ok(parseInt(await text('distance'))-stopped<=1,'camera stops after motion');await pose('cross');await waitMode('paused');await pose('neutral');await pose('both');await waitMode('playing');await pose('neutral');await pose('cross');await waitMode('paused');await pose('neutral');await pose('one');await waitMode('ended');await pose('neutral');await pose('one');await waitMode('games');await pose('neutral');await pose('one');await page.waitForFunction(()=>document.querySelector('#game-boxing').getAttribute('aria-current')==='true');await pose('neutral');await pose('both');await waitMode('ready');
 assert.deepEqual(errors,[],'no unhandled browser exceptions');
 console.log('Browser smoke: all three demos, real fake-camera video, synthetic gesture navigation, local records passed.');
 // Guided LAN setup: simulate the native bridge, verify actual published mode transitions.
 const guided=await context.newPage();const guidedErrors=[];guided.on('pageerror',e=>guidedErrors.push(e.message));
 await guided.addInitScript(()=>{window.syncModes=[];window.traceWrites=[];window.MoveBackup={motionReady:()=>true,appendMotion:(session,data,end)=>{window.traceWrites.push({session,end,batch:JSON.parse(data)});setTimeout(()=>window.dispatchEvent(new CustomEvent('move-motion-status',{detail:JSON.stringify({session,end,ok:true,message:'Pobrane/MOVE-motion-test.txt'})})),0);}};window.syncApproved=false;window.MoveSync={start:()=> 'http://192.168.1.23:8080',connected:()=>window.syncApproved,pendingCode:()=>window.syncApproved?'':'1234',presentationAge:()=>75,approve:code=>{window.syncApproved=code==='1234';return window.syncApproved;},publish:json=>{const s=JSON.parse(json);if(window.syncModes.at(-1)!==s.mode)window.syncModes.push(s.mode);},stop:()=>{window.syncApproved=false;}};window.testPose=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));for(const [i,x,y] of [[0,.5,.15],[11,.44,.28],[12,.56,.28],[23,.46,.51],[24,.54,.51],[25,.46,.7],[26,.54,.7],[27,.46,.9],[28,.54,.9],[15,.42,.45],[16,.58,.45]])Object.assign(window.testPose[i],{x,y});});
 await guided.route('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs',route=>route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:mock}));
 await guided.goto(origin+'/?ai=main');await guided.locator('#player-0').click();await guided.locator('#game-rail').click();await guided.locator('#primary').click();await guided.waitForFunction(()=>document.querySelector('#panel').dataset.mode==='tv'&&document.querySelector('#syncPairCode').textContent==='1234');await guided.locator('#syncApprove').click();await guided.waitForFunction(()=>document.querySelector('#panel').dataset.mode==='ready');await guided.evaluate(()=>{window.testPose[15].visibility=0;window.testPose[16].visibility=0;});await guided.waitForFunction(()=>window.syncModes.includes('playing'));await guided.waitForFunction(()=>window.traceWrites.length>0&&document.querySelector('#traceBadge').textContent==='LOG: ZAPISANO');assert.equal(await guided.evaluate(()=>window.traceWrites[0].batch.frames[0].health.reason),'session-start','automatic Android trace heartbeat before poses');await guided.evaluate(()=>{window.neutralPose=window.testPose.map(p=>({...p}));});await guided.waitForTimeout(300);await guided.evaluate(()=>{window.testPose=window.neutralPose.map(p=>({...p,x:p.x+.035}));});await guided.waitForFunction(()=>Number(document.querySelector('#scene').dataset.avatarX)<-.5);await guided.evaluate(()=>{window.testPose=window.neutralPose.map(p=>({...p,x:p.x-.035}));});await guided.waitForFunction(()=>Number(document.querySelector('#scene').dataset.avatarX)>.5);await guided.evaluate(()=>{window.testPose=window.neutralPose.map(p=>({...p}));});await guided.waitForFunction(()=>Math.abs(Number(document.querySelector('#scene').dataset.avatarX))<.2);await guided.waitForTimeout(250);await guided.evaluate(()=>{window.testPose=window.neutralPose.map(p=>({...p,y:p.y-.027}));});await guided.waitForFunction(()=>Number(document.querySelector('#scene').dataset.avatarY)>.3);await guided.evaluate(()=>{window.testPose=window.neutralPose.map(p=>({...p}));});await guided.evaluate(()=>{window.failAI=true;});await guided.waitForFunction(()=>window.syncModes.includes('lost'));await guided.waitForFunction(()=>document.querySelector('#panel').dataset.mode==='playing');await guided.waitForFunction(()=>window.traceWrites.some(w=>w.batch.frames.some(f=>f.health?.reason==='Injected inference fault')));await guided.waitForFunction(()=>window.traceWrites.some(w=>w.batch.frames.some(f=>f.health?.targetFps>0&&f.health.targetFps<=30)));const modes=await guided.evaluate(()=>window.syncModes);assert.ok(['tv','loading','calibrating','ready','playing'].every(m=>modes.includes(m)),'TV receives guided start and actual play states');assert.deepEqual(guidedErrors,[],'no guided workflow exception');console.log('Guided TV workflow: pairing → automatic calibration → ready → playing, snapshots published');await guided.close();
 await context.close();
}finally{await browser?.close();await new Promise(r=>server.close(r));}
