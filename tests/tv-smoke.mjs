import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeSnapshot} from '../sync.mjs';
import {createGame} from '../engine.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../android/app/build/generated/moveAssets');
let seq=0,ack=0,mode='menu',running=true;const game=createGame(()=>.5);
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');if(u.pathname==='/token/state'){if(!running){res.writeHead(503);return res.end();}if(u.searchParams.has('ack'))ack++;game.step(.05,{pace:mode==='playing'?1:0});const now=Date.now();res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify({server:now,at:now,state:makeSnapshot({seq:++seq,run:1,mode,kind:'rail',rail:game.g,control:'camera',tracking:true})}));}
 const name=u.pathname.replace('/token/','')||'receiver.html';if(!['receiver.html','receiver.bundle.js'].includes(name)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html':'application/javascript'});res.end(await readFile(resolve(root,name)));
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1280,height:720}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>{Object.fromEntries=undefined;Object.hasOwn=undefined;});await page.goto('http://127.0.0.1:'+server.address().port+'/token/');await page.waitForFunction(()=>document.documentElement.dataset.moveRendered==='true');mode='playing';await page.waitForFunction(()=>getComputedStyle(document.getElementById('overlay')).display==='none'&&document.getElementById('control').textContent.includes('KAMERA'));await page.waitForTimeout(1000);assert.ok(ack>2,'receiver confirms rendered snapshots');const pixels=await page.evaluate(()=>{const d=document.getElementById('scene').getContext('2d').getImageData(0,0,1280,720).data;let colors=new Set();for(let i=0;i<d.length;i+=4000)colors.add(d[i]+','+d[i+1]+','+d[i+2]);return colors.size;});assert.ok(pixels>10,'visible game canvas rendered');running=false;await page.waitForFunction(()=>!document.getElementById('overlay').hidden&&document.getElementById('status').textContent==='Rozłączono');assert.deepEqual(errors,[]);console.log('TV classic bundle: actual canvas rendering, camera label, acknowledgements and disconnect passed');}finally{await browser?.close();await new Promise(r=>server.close(r));}
