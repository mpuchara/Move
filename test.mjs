import assert from 'node:assert/strict';
import {createRenderer,runnerStride} from './renderer.mjs';
import {makeSnapshot,createClockSync,createSnapshotBuffer} from './sync.mjs';
import {createFrameGate} from './pose-pipeline.mjs';
import {createMenuGestures,createReadyStart,startArmsRaised} from './menu-gestures.mjs';
import {createSports,createSportsMotion} from './sports.mjs';
import {createPerformance,simulationSteps,frameTiming,createTvQuality,POSE_TIMING,freshPose,poseTargetFps,createRecoveryGuard} from './performance.mjs';
import {createProgress,recordClass,recordLabel,recordText,cleanRecordBook,putRecord,validRecordKey} from './progress.mjs';
import {createProfiles,exportProfiles,importProfiles,BACKUP_LIMIT} from './profiles.mjs';
import {createGame,createMotion,createMotionTrace,createTraceAutosave,DIFFICULTIES,POWERUPS,MISSIONS,ROOF_HEIGHT,tunnelAt,reactionAllowance,isActiveMotion,MAX_LATE_TRAVEL,PICKUP_EXIT} from './engine.mjs';
let n=0;const check=(ok,name)=>{assert.ok(ok,name);n++;};
const a=createGame(()=>.4);
for(let i=0;i<120;i++)a.step(1/60,{pace:1});
check(a.g.distance>5,'running');a.action('left');check(a.g.lane===-1,'left');a.action('left');check(a.g.lane===-1,'lane bound');a.action('jump');a.step(.05,{pace:1});check(a.g.y>0,'jump');
a.g.charge=1;a.action('jet');check(a.g.jet===7&&a.g.charge===0,'jet activation');
const b=createGame(()=>.4);b.step(.05,{pace:0});check(b.g.distance===0,'standing');check(b.g.objects.length>0,'spawn');
b.g.objects=[{type:'coin',lane:0,z:0,length:.1}];b.step(.05);check(b.g.coins===1&&b.g.score>=10,'coin');
b.g.objects=[{type:'pack',lane:0,z:0,length:.1}];b.step(.05);check(b.g.charge===1,'jetpack pickup');
b.g.objects=[{type:'train',lane:0,z:0,length:9}];b.step(.05);check(b.g.hp===2,'collision');b.step(.05);check(b.g.hp===2,'invulnerability');
const d=createGame();d.g.objects=[{type:'gate',lane:0,z:0,length:1}];d.step(.05,{duck:true});check(d.g.hp===3,'duck under gate');
const c=createMotion();const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));
for(const [i,x,y] of [[0,.5,.15],[11,.44,.28],[12,.56,.28],[23,.46,.51],[24,.54,.51],[25,.46,.72],[26,.54,.72],[27,.46,.9],[28,.54,.9],[15,.42,.55],[16,.58,.55]])Object.assign(p[i],{x,y});
let q;for(let i=1;i<=55;i++)q=c.update(p,i*33,16/9);check(q.ready,'calibration');q=c.update(p.map(v=>({...v,x:v.x+.12})),1850,16/9);check(q.events.includes('left')&&q.lane===-1,'motion left');
q=c.update(p,1883,16/9);check(q.lane===0,'center');
const crouch=p.map(v=>({...v}));for(const i of [11,12,23,24])crouch[i].y+=.10;for(let t=1916;t<2200;t+=33)q=c.update(crouch,t,16/9);check(q.duck,'crouch');
q=c.update(p,2213,16/9);const jump=p.map(v=>({...v,y:v.y-.07}));q=c.update(jump,2246,16/9);check(q.events.includes('jump'),'motion jump');
let hands=p.map(v=>({...v}));hands[15].y=.07;hands[16].y=.07;let fired=0;for(let t=2280;t<3100;t+=33){q=c.update(hands,t,16/9);if(q.events.includes('hands'))fired++;}check(fired===1,'held hands one event');check(!c.update([],3200).visible,'tracking loss');


const m=createMotion();let z;for(let i=1;i<=55;i++)z=m.update(p,i*33,16/9);
check(z.ready,'new calibration');check(m.tune('lane',[.9,.95,1,1.05,1.1,1.12]),'personal lane calibration');check(m.getThresholds().lane<.65,'personal threshold applied');
check(!m.tune('jump',[.01,.01,.01,.01,.01]),'reject weak sample');
m.update(p,1850);m.update([],1883);z=m.update(jump,1916);check(!z.events.includes('jump'),'no phantom jump after dropout');
z=m.update(p,1949);z=m.update(jump,1982);check(z.events.includes('jump'),'jump rearmed after landing');
const run=createMotion();for(let i=1;i<=55;i++)z=run.update(p,i*33);
const stride=side=>p.map((v,i)=>({...v,y:v.y-([side===1?25:26,side===1?27:28].includes(i)?.07:0)}));
for(let t=1850;t<4000;t+=33)z=run.update(stride(Math.floor((t-1850)/260)%2?1:-1),t);
check(z.pace>.6,'alternating steps build pace');
for(let t=4000;t<5600;t+=33)z=run.update(p,t);
check(z.pace<.1,'standing slows pace');
const h=createMotion();for(let i=1;i<=55;i++)z=h.update(p,i*33);
for(let t=1850;t<2200;t+=33)z=h.update(crouch,t);
const hiddenLegs=crouch.map((v,i)=>({...v,visibility:[25,26,27,28].includes(i)?0:1}));z=h.update(hiddenLegs,2233);check(z.visible&&z.duck&&!z.full,'crouch survives hidden legs');
const fx=createGame(()=>.4);fx.action('jump');fx.action('jump');check(fx.drainEvents().filter(e=>e.type==='jump').length===1,'one jump effect');check(fx.drainEvents().length===0,'drain clears');
fx.g.charge=1;fx.action('jet');check(fx.drainEvents()[0].type==='jet','jet effect');for(let i=0;i<120;i++)fx.step(1/60,{pace:0});check(fx.g.distance>10,'jet flies while standing');
const combo=createGame(()=>.4);combo.g.objects=Array.from({length:6},()=>({type:'coin',lane:0,z:0,length:.1}));combo.step(.05);check(combo.g.combo===6&&combo.g.maxCombo===6,'combo streak');check(combo.g.score===80,'combo bonus');check(combo.drainEvents().filter(e=>e.type==='coin').length===6,'coin events');
combo.g.objects=[{type:'coin',lane:1,z:-3,length:.1}];combo.step(.05);check(combo.g.combo===0,'miss resets streak');
const easy=createGame(()=>.4,'easy'),hard=createGame(()=>.4,'hard');check(easy.g.hp===4&&hard.g.hp===2,'difficulty lives');for(let i=0;i<120;i++){easy.step(1/60,{pace:1});hard.step(1/60,{pace:1});}check(hard.g.distance>easy.g.distance,'difficulty pace');
const power=createGame(()=>.4);power.g.objects=[{type:'magnet',lane:0,z:0,length:.2}];power.step(.05);check(power.g.magnet===10,'magnet pickup');power.g.objects=[{type:'coin',lane:1,z:3,length:.1}];power.step(.05);check(power.g.coins===1,'magnet neighboring lane');
power.g.objects=[{type:'boost',lane:0,z:0,length:.2}];power.step(.05);check(power.g.boost===12,'boost pickup');const oldScore=power.g.score;power.g.objects=[{type:'coin',lane:0,z:0,length:.1}];power.step(.05);check(power.g.score-oldScore===20,'double score');
power.g.objects=[{type:'armor',lane:0,z:0,length:.2}];power.step(.05);check(power.g.armor===15,'armor pickup');power.g.objects=[{type:'train',lane:0,z:0,length:9}];power.step(.05);check(power.g.hp===3&&power.g.armor===0,'armor blocks one hit');check(power.drainEvents().some(e=>e.type==='block'),'block event');
power.g.distance=201;power.g.objects=[];power.step(.05);check(power.g.missionDone.includes('distance')&&power.g.missionReward===150,'mission reward');const reward=power.g.missionReward;power.step(.05);check(power.g.missionReward===reward,'mission rewarded once');
const pass=createGame(()=>.4);pass.g.objects=[{type:'train',lane:1,z:-11,length:9}];pass.step(.05);check(pass.g.dodges===1,'obstacle passed');pass.step(.05);check(pass.g.dodges===1,'obstacle counted once');
for(const level of Object.keys(DIFFICULTIES)){let seed=91;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);const world=createGame(rand,level);let safe=true;for(let i=0;i<80;i++){world.g.distance=i*24;world.g.objects=world.g.objects.filter(o=>!o.hit);world.step(.01);const solids=world.g.objects.filter(o=>['train','movingTrain','gate','hurdle'].includes(o.type));for(const coin of world.g.objects.filter(o=>['coin','pack','magnet','armor','boost'].includes(o.type))){if(!coin.height&&solids.some(o=>o.lane===coin.lane&&coin.z>=o.z-.5&&coin.z<=o.z+o.length+.5))safe=false;}}check(safe,'clear pickup routes '+level);}
const prog=createProgress();check(!prog.choose('hero'),'locked trail cannot be selected');const awards=prog.record({distance:1100,coins:100,missionDone:Array(10),difficulty:'normal',score:500});check(awards.length===4,'lifetime achievements unlock');check(prog.choose('hero'),'unlocked trail selectable');check(createProgress(prog.data).data.trail==='hero','progress reload');prog.record({distance:20,coins:2,missionDone:[],difficulty:'easy',score:50});check(prog.data.best.normal===500&&prog.data.best.easy===50,'difficulty records separate');check(createProgress({runs:-1,coins:'invalid',trail:'hero'}).data.trail==='first','invalid locked trail sanitized');
const family=createProfiles(null,{runs:3,distance:250,best:{normal:100}},'easy');
check(family.slots.length===4,'four profiles');check(family.slots[0].progress.runs===3&&family.slots[0].difficulty==='easy','legacy migration');check(!family.slots[1].progress.runs,'other slots empty');
check(family.select(-1)===null&&family.select(4)===null,'invalid player rejected');check(family.edit(1,{name:'  Ada  ',avatar:'🤖',outfit:'space'}),'edit profile');check(family.slots[1].name==='Ada'&&family.outfit(1).id==='space','profile customization');
const second=createProgress(family.slots[1].progress);const result={distance:420,coins:21,score:890,jumps:12,activeSeconds:96.7,difficulty:'hard',missionDone:['distance']};second.record(result);family.slots[1].progress=second.data;family.record(1,result,'2026-11-28T12:00:00Z');
check(family.slots[1].seconds===96&&family.slots[1].jumps===12,'activity counters');check(family.slots[0].history.length===0&&family.slots[0].progress.runs===3,'profile isolation');
const restored=createProfiles(JSON.parse(JSON.stringify(family.serialize())),{runs:99});check(restored.slots[1].progress.best.hard===890&&restored.slots[1].history[0].distance===420,'profile reload');check(restored.slots[0].progress.runs===3,'legacy not reapplied');check(restored.slots[1].avatar==='🤖'&&restored.outfit(1).id==='space','customization reload');
for(let i=0;i<35;i++)restored.record(2,result,'2026-11-28');check(restored.slots[2].history.length===30&&restored.slots[2].seconds===35*96,'history bounded without losing totals');
restored.edit(2,{name:'',avatar:'invalid',outfit:'invalid'});check(restored.slots[2].name==='Gracz 3'&&restored.outfit(2).id==='classic','invalid customization sanitized');
const perf=createPerformance();check(perf.settings().name==='Balanced','auto starts balanced');for(let i=1;i<200;i++)perf.sample(i*50,24,40);check(perf.settings().name==='Eco','sustained load lowers quality');for(let i=1;i<1200;i++)perf.sample(10000+i*16.67,4,8);check(perf.settings().name==='High','sustained headroom increases quality');perf.setMode('high');for(let i=1;i<200;i++)perf.sample(i*50,24,40);check(perf.settings().name==='High','manual quality stable');perf.setMode('eco');check(perf.settings().scale===.625&&perf.settings().poseFps===18,'eco limits');perf.setMode('invalid');check(perf.stats().mode==='auto','invalid mode fallback');for(let i=1;i<200;i++)perf.sample(i*50,24,40,false);check(perf.settings().name==='Balanced','idle does not adapt');const sub=simulationSteps(.09);check(sub.length===4&&sub.every(v=>v<=.025)&&Math.abs(sub.reduce((a,b)=>a+b,0)-.09)<1e-8,'slow frame physics substeps');check(simulationSteps(2).reduce((a,b)=>a+b,0)<=.251,'stall catchup capped');check(simulationSteps(NaN).length===0&&simulationSteps(-1).length===0,'invalid time rejected');
const rooftop=createGame(()=>.5);rooftop.g.next=1e6;rooftop.g.objects=[{type:'ramp',lane:0,z:0,length:8,height:ROOF_HEIGHT},{type:'train',lane:0,z:8,length:12,roof:true},{type:'coin',lane:0,z:11,length:.1,height:ROOF_HEIGHT+.75}];
for(let i=0;i<200&&rooftop.g.distance<11;i++)rooftop.step(.025,{pace:1});
check(rooftop.g.hp===3&&Math.abs(rooftop.g.y-ROOF_HEIGHT)<.01,'ramp to roof safely');check(rooftop.g.roofMeters>1&&rooftop.g.coins===1,'roof distance and coins');rooftop.action('jump');rooftop.step(.025,{pace:1});check(rooftop.g.y>ROOF_HEIGHT,'roof jump');for(let i=0;i<200;i++)rooftop.step(.025,{pace:1});check(rooftop.g.y===0&&rooftop.g.grounded,'return to ground');
const blocked=createGame(()=>.5);blocked.g.next=1e6;blocked.g.objects=[{type:'train',lane:0,z:0,length:9,roof:true}];blocked.step(.025);check(blocked.g.hp===2&&blocked.g.y===0,'no teleport onto roof');
const elevated=createGame(()=>.5);elevated.g.next=1e6;elevated.g.objects=[{type:'coin',lane:0,z:0,length:.1,height:ROOF_HEIGHT+.75}];elevated.step(.025);check(elevated.g.coins===0,'ground cannot collect roof coin');
const moving=createGame(()=>.5);moving.g.next=1e6;moving.g.objects=[{type:'movingTrain',lane:1,z:30,stopZ:25,length:9,motion:3.5}];moving.step(.025);check(moving.g.objects[0].z<30,'train approaches');for(let i=0;i<100;i++)moving.step(.025);check(moving.g.objects[0].z===25,'train stays within assigned segment');
check(tunnelAt(575)&&tunnelAt(689)&&!tunnelAt(690)&&tunnelAt(1355),'tunnel repeats');
const sideRoof=createGame(()=>.5);sideRoof.g.next=1e6;sideRoof.g.distance=10;sideRoof.g.y=ROOF_HEIGHT;sideRoof.g.ground=ROOF_HEIGHT;sideRoof.g.objects=[{type:'train',lane:0,z:8,length:12,roof:true}];sideRoof.action('right');for(let i=0;i<60;i++)sideRoof.step(.025);check(sideRoof.g.y===0&&sideRoof.g.grounded,'side exit falls to ground');
const boxing=createSports('boxing','normal',()=>0);for(let i=0;i<30;i++)boxing.step(.025);check(boxing.g.target.zone===0,'boxing first target');check(!boxing.action(1),'wrong pad ignored');check(boxing.action(0)&&boxing.g.score===100,'boxing hit');for(let i=0;i<20;i++)boxing.step(.025);check(boxing.g.target.zone===1,'target alternates');boxing.action(1);check(boxing.g.combo===2&&boxing.g.score===220,'sport combo');for(let i=0;i<120;i++)boxing.step(.025);check(boxing.g.miss>0&&boxing.g.combo===0,'miss breaks combo');for(let i=0;i<1500;i++)boxing.step(.025);check(boxing.g.ended&&boxing.g.seconds===0,'round ends at 30 seconds');
const keeper=createSports('goalkeeper','normal',()=>.5);for(let i=0;i<30;i++)keeper.step(.025);check(keeper.g.target.zone===3,'six keeper zones');check(!keeper.action(3),'early save rejected');for(let i=0;i<70;i++)keeper.step(.025,{zones:[3]});check(keeper.g.hit===1,'hand zone saves ball at arrival');check(createSports('boxing','hard',()=>0).g.seconds===30,'difficulty round length');
const arm=createSportsMotion(),guard=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));for(const [i,x,y] of [[11,.44,.28],[12,.56,.28],[23,.46,.51],[24,.54,.51],[13,.38,.32],[15,.43,.32],[14,.62,.32],[16,.57,.32]])Object.assign(guard[i],{x,y});
arm.update(guard,1000,1,false);let sp=arm.update(guard,1050,1,false);check(sp.zones.includes(0)&&sp.zones.includes(2),'left and right upper hand zones');
const strike=guard.map(v=>({...v}));strike[13].x=.37;strike[13].y=.28;strike[15].x=.28;strike[15].y=.28;sp=arm.update(strike,1100,1,false);check(sp.punches.includes(0),'arm extension gesture');sp=arm.update(strike,1150,1,false);check(!sp.punches.length,'held extension not repeated');arm.update([],1200);sp=arm.update(strike,1250,1,false);check(!sp.punches.length,'no punch on tracking reacquisition');
const fp=createProfiles(null);check(fp.recordSport(1,'boxing','hard',{score:320,hit:3}),'record sport');check(fp.slots[1].sports.boxing.best.hard===320&&fp.slots[0].sports.boxing.best.hard===0,'sport records isolated');check(createProfiles(fp.serialize()).slots[1].sports.boxing.hits===3,'sport records persist');check(!fp.recordSport(1,'invalid','hard',{score:100}),'reject invalid game');
const mg=createMenuGestures();const neutral=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));for(const [i,x,y] of [[0,.5,.15],[11,.44,.28],[12,.56,.28],[23,.46,.51],[24,.54,.51],[15,.42,.45],[16,.58,.45]])Object.assign(neutral[i],{x,y});
const both=neutral.map(v=>({...v}));both[15].y=.06;both[16].y=.06;
const one=neutral.map(v=>({...v}));one[15].y=.06;
const crossed=neutral.map(v=>({...v}));crossed[15].x=.53;crossed[16].x=.47;crossed[15].y=crossed[16].y=.36;
let time=0;function hold(p,ms){const found=[];for(let i=0;i<ms;i+=50){time+=50;const r=mg.update(p,time,1,false);if(r.gesture)found.push(r.gesture);}return found;}
check(!hold(both,1500).length,'held initial pose locked');hold(neutral,100);check(!hold(both,500).length,'short gesture ignored');check(hold(both,600).join()==='confirm','confirm dwell');check(!hold(both,2000).length,'one gesture per hold');check(!hold(one,1500).length,'direct gesture switch locked');hold(neutral,100);check(hold(one,1050).join()==='left','single hand selection');hold(neutral,100);check(!hold(crossed,1000).length,'pause requires longer hold');check(hold(crossed,500).join()==='pause','cross wrists pause');hold(neutral,100);hold(both,500);hold([],100);check(!hold(both,1500).length,'tracking gap requires neutral');hold(neutral,100);check(hold(both,1050).join()==='confirm','rearm after dropout');hold(neutral,100);hold(both,500);time+=500;check(!hold(both,1500).length,'timestamp gap invalidates gesture');mg.reset();check(!hold(both,1500).length,'mode reset blocks carried gesture');
check(reactionAllowance(0,20,30)===0,'direct screen no TV allowance');check(reactionAllowance(200,20,25)===265,'TV plus estimated input');check(reactionAllowance(999,999,1)===750,'latency bounded');
const late=createGame(()=>.5,'normal',300);late.g.next=1e6;late.g.objects=[{type:'hurdle',lane:0,z:0,length:1.2}];late.step(.05);check(late.g.hp===3&&late.g.objects[0].pending>0,'collision deferred');for(let i=0;i<3;i++)late.step(.05);late.action('jump');for(let i=0;i<5;i++)late.step(.05);check(late.g.hp===3,'late jump accepted');
const idle=createGame(()=>.5,'normal',300);idle.g.next=1e6;idle.g.objects=[{type:'gate',lane:0,z:0,length:1}];for(let i=0;i<8;i++)idle.step(.05);check(idle.g.hp===2,'no response still collision');for(let i=0;i<8;i++)idle.step(.05);check(idle.g.hp===2,'late verdict once');
const lateCoin=createGame(()=>.5,'normal',300);lateCoin.g.next=1e6;lateCoin.g.objects=[{type:'coin',lane:1,z:-2,length:.1}];lateCoin.step(.05);lateCoin.action('right');for(let i=0;i<4;i++)lateCoin.step(.05);check(lateCoin.g.coins===1,'late pickup retained');
const delayedSport=createSports('boxing','normal',()=>0,300);for(let i=0;i<30;i++)delayedSport.step(.025);for(let i=0;i<65;i++)delayedSport.step(.025);check(delayedSport.g.target.age>delayedSport.g.target.limit&&delayedSport.action(0),'late boxing response accepted');
const noResponse=createSports('goalkeeper','normal',()=>0,300);for(let i=0;i<30;i++)noResponse.step(.025);for(let i=0;i<80;i++)noResponse.step(.025);check(noResponse.g.miss===1,'goalkeeper deadline still enforced');
// RC4 audit regressions
check(!isActiveMotion({visible:true,full:true,pace:0},{grounded:true,duck:false,jet:0,vy:0}),'A02 stationary is not activity');
check(isActiveMotion({visible:true,full:true,pace:.7},{grounded:true}),'A02 running active');
check(!isActiveMotion({visible:true,full:false,pace:1},{grounded:true}),'A02 partial tracking excluded');
check(!isActiveMotion({visible:true,full:true,pace:0},{grounded:false,jet:7,vy:0}),'A02 passive jet excluded');
check(isActiveMotion({visible:true,full:true,pace:0},{grounded:false,jet:0,vy:5}),'A02 upward jump active');
for(let t=2266;t<=2800;t+=33)z=h.update(hiddenLegs,t);check(!z.visible&&!z.duck,'A04 hidden legs timeout');
const fastHit=createGame(()=>.5,'normal',750);fastHit.g.next=1e6;fastHit.g.distance=1800;fastHit.g.speed=22;fastHit.g.pace=1;fastHit.g.objects=[{type:'hurdle',lane:0,z:1800,length:1.2}];for(let i=0;i<40&&fastHit.g.hp===3;i++)fastHit.step(.025,{pace:1});check(fastHit.g.hp===2&&fastHit.g.distance-1800<4,'A01 bounded collision verdict at speed');
const invisibleCoin=createGame(()=>.5,'normal',750);invisibleCoin.g.next=1e6;invisibleCoin.g.distance=1800;invisibleCoin.g.speed=22;invisibleCoin.g.pace=1;invisibleCoin.g.objects=[{type:'coin',lane:1,z:1800,length:.1}];for(let i=0;i<14;i++)invisibleCoin.step(.025,{pace:1});invisibleCoin.action('right');for(let i=0;i<8;i++)invisibleCoin.step(.025,{pace:1});check(invisibleCoin.g.coins===0,'A05 no invisible pickup');
const arrival=createSports('goalkeeper','normal',()=>0,300);while(!arrival.g.target)arrival.step(.025);for(let i=0;i<50;i++)arrival.step(.025,{zones:[0]});check(arrival.g.hit===0,'A06 no save before visual arrival');for(let i=0;i<20;i++)arrival.step(.025,{zones:[0]});check(arrival.g.hit===1,'A06 saves at arrival');
const final=createSports('boxing','normal',()=>0,300);while(!final.g.target)final.step(.025);final.g.seconds=.05;final.g.target.age=final.g.target.limit+.1;final.step(.05);check(!final.g.ended&&final.g.seconds===0,'A10 final target survives buzzer');check(final.action(0),'A10 final late hit accepted');final.step(.025);check(final.g.ended&&final.g.hit===1,'A10 ends after last verdict');
const finalMiss=createSports('goalkeeper','normal',()=>0,300);while(!finalMiss.g.target)finalMiss.step(.025);finalMiss.g.seconds=.025;finalMiss.g.target.age=finalMiss.g.target.limit+.25;for(let i=0;i<4;i++)finalMiss.step(.025);check(finalMiss.g.ended&&finalMiss.g.miss===1,'A10 final miss counted');
check(frameTiming(1000,1500).stalled&&frameTiming(1000,1500).dt===0,'A07 long stall pauses');const gap=frameTiming(1000,1200);check(!gap.stalled&&Math.abs(simulationSteps(gap.dt).reduce((a,b)=>a+b,0)-.2)<1e-8,'A07 medium gap conserved');check(frameTiming(null,1000).dt===0,'A07 first frame no time');
const depth=createSportsMotion(),wp=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:1}));for(const [i,x,y,z] of [[11,-.18,0,0],[12,.18,0,0],[13,-.18,.15,-.10],[15,-.18,.02,-.20],[14,.18,.15,-.1],[16,.18,.02,-.2]])Object.assign(wp[i],{x,y,z});depth.update(guard,1000,1,false,wp);depth.update(guard,1050,1,false,wp);const punch3=wp.map(v=>({...v}));Object.assign(punch3[13],{x:-.18,y:0,z:-.27});Object.assign(punch3[15],{x:-.18,y:0,z:-.55});const depthHit=depth.update(guard,1100,1,false,punch3);check(depthHit.spaces[0]==='3D'&&depthHit.punches.includes(0),'depth-only punch');check(!depth.update(guard,1150,1,false).punches.length,'3D to 2D switch cannot trigger punch');
const sparse=createMotion();for(let i=0;i<20;i++)sparse.update(p,1000+i*600);check(!sparse.update(p,13000).ready,'sparse calibration with gaps over 550 ms rejected');check(!sparse.tune('jump',Array(10).fill(.06)),'weak calibration rejected');
const gate=createFrameGate();const req=gate.begin(1000);check(req.id===1&&gate.busy(),'single frame acquired');check(gate.begin(1010)===null,'no queued frame');check(!gate.complete(req.id+1,1020)&&gate.busy(),'out-of-order response rejected');check(gate.complete(req.id,1050)&&!gate.busy(),'fresh result accepted');const old=gate.begin(2000);check(!gate.complete(old.id,2300),'stale result rejected');const hung=gate.begin(3000);check(gate.expired(4801),'worker stall detected');gate.reset();check(!gate.complete(hung.id,4900)&&!gate.busy(),'closed generation rejected');
const cs=createClockSync();cs.observe(100,120,1110);cs.observe(200,280,1300);check(cs.stats().offset===1000&&cs.stats().rtt===20,'sync low RTT offset');
const sb=createSnapshotBuffer(),sg=createGame(()=>.5).g;sg.objects=[{type:'coin',lane:0,z:30,length:.1}];const snap=(seq,run,mode)=>makeSnapshot({seq,run,mode,kind:'rail',rail:sg,outfit:{name:'PRIVATE',light:'#49e2b9'},title:'PRIVATE',landmarks:['PRIVATE']});
const sa=snap(1,1,'playing');sg.distance=2;sg.x=1;sg.objects[0].z=28;const sx=snap(2,1,'playing');check(!JSON.stringify(sa).includes('PRIVATE'),'snapshot excludes private data');check(sa.rail.objects[0].id===sx.rail.objects[0].id,'stable object id');check(sb.push({at:100,state:sa})&&sb.push({at:200,state:sx}),'snapshot accepts sequence');check(!sb.push({at:210,state:sa}),'old packet rejected');const mid=sb.sample(150);check(mid.rail.distance===1&&mid.rail.x===.5&&mid.rail.objects[0].z===29,'interpolated positions');check(sb.sample(500).rail.distance===2,'no extrapolation');const paused=snap(3,1,'paused');sb.push({at:300,state:paused});check(sb.sample(250).mode==='paused','pause transition immediate');
const cat=recordClass('mirror',201);check(cat.key==='mirror-225'&&cat.ms===225,'A08 category freezes applied allowance');check(recordClass('direct',100).ms===0&&recordClass('lan',900).ms===750,'A08 bounded category');check(recordClass('demo',200).key==='unranked','A08 demo excluded');check(!validRecordKey('mirror-221')&&!validRecordKey('__proto__'),'A08 reject invalid keys');
const ranked=createProgress({best:{normal:1000}});const rr={distance:10,coins:2,missionDone:[],difficulty:'normal',score:400};ranked.record(rr,'direct');ranked.record({...rr,score:600},'mirror-225');ranked.record({...rr,score:900},'lan-125');ranked.record({...rr,score:9999},'unranked');check(ranked.data.best.normal===1000&&ranked.data.modeRecords.direct.normal===400&&ranked.data.modeRecords['mirror-225'].normal===600&&ranked.data.modeRecords['lan-125'].normal===900,'A08 independent rankings and legacy preserved');check(ranked.data.runs===4&&!ranked.data.modeRecords.unranked,'A08 unranked still counts activity');check(createProgress(ranked.data).data.modeRecords['lan-125'].normal===900,'A08 persisted rankings');
const rk=createProfiles(null);rk.recordSport(0,'boxing','normal',{score:300,hit:3},'direct');rk.recordSport(0,'boxing','normal',{score:800,hit:8},'mirror-225');rk.recordSport(0,'goalkeeper','normal',{score:700,hit:7},'lan-125');rk.recordSport(0,'boxing','normal',{score:9000,hit:1},'unranked');rk.record(0,rr,'2026-11-28','direct');const reloadRanks=createProfiles(JSON.parse(JSON.stringify(rk.serialize())));check(reloadRanks.slots[0].sports.boxing.modeRecords.direct.normal===300&&reloadRanks.slots[0].sports.boxing.modeRecords['mirror-225'].normal===800,'A08 sport ranking reload');check(!reloadRanks.slots[1].sports.boxing.modeRecords.direct&&!reloadRanks.slots[0].sports.boxing.modeRecords['lan-125'],'A08 profiles and games isolated');check(reloadRanks.slots[0].history[0].category==='direct','A08 history category');check(recordText(ranked.data.modeRecords,ranked.data.best,'normal').includes('Historyczne (nieporównywalne)'),'A08 historical records labeled');
const renderLabels=[];let renderOps=0;const mockCtx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:t.length*10}),fillText:(t)=>renderLabels.push(t)},{get:(o,k)=>k in o?o[k]:(...args)=>{if(args.some(v=>typeof v==='number'&&!Number.isFinite(v)))throw Error('Nonfinite render '+String(k));renderOps++;}});const sharedRenderer=createRenderer(mockCtx),visual=createGame(()=>.5).g;visual.distance=100;visual.pace=1;visual.objects=[{type:'hurdle',lane:-1,z:120,length:1.2},{type:'gate',lane:0,z:121,length:1.2},{type:'train',lane:1,z:122,length:9}];const visualOutfit={dark:'#123456',light:'#456789',cap:'#765432'};for(const detail of [0,1,2])sharedRenderer.draw(1000,visual,visualOutfit,[],0,detail);check(['SKOCZ','SCHYL SIĘ','ZMIEŃ TOR'].every(t=>renderLabels.includes(t)),'RC7 obstacle labels across quality modes');for(const distance of [0,260,520,600,779,780]){visual.distance=distance;visual.objects=[{type:'coin',lane:0,z:distance+10,length:0.2},{type:'ramp',lane:1,z:distance+12,length:8},{type:'movingTrain',lane:-1,z:distance+22,length:9,roof:true},{type:'pack',lane:0,z:distance+16,length:.4}];for(const detail of [0,1,2])sharedRenderer.draw(1050,visual,visualOutfit,[],0,detail);}visual.distance=100;visual.missionDone=['distance','private'];visual.jumps=3;const visualPacket=makeSnapshot({seq:1,run:1,mode:'playing',kind:'rail',rail:visual,outfit:visualOutfit});check(visualPacket.rail.missionDone.join()==='distance'&&visualPacket.rail.jumps===3,'RC7 allowed TV mission data');sharedRenderer.draw(1010,visualPacket.rail,visualPacket.outfit,[],0,1);const bx=createSports('boxing').g;bx.combo=3;bx.target={zone:1,age:.5,limit:1.5};sharedRenderer.drawSport(1200,bx,'boxing',[]);const kg=createSports('goalkeeper').g;kg.target={zone:2,age:.9,limit:1.5};sharedRenderer.drawSport(1200,kg,'goalkeeper',[2]);check(renderLabels.includes('SERIA ×3')&&renderOps>0,'RC7 sport and shared renderer smoke');
const backupSource=createProfiles(null);backupSource.edit(0,{name:'Żółw 🚆',avatar:'🚀',outfit:'fire'});backupSource.slots[0].progress=ranked.data;backupSource.recordSport(2,'goalkeeper','hard',{score:999,hit:8},'lan-125');const exported=exportProfiles(backupSource,'2026-11-28');const restoredBackup=importProfiles(exported);check(restoredBackup.slots[0].name==='Żółw 🚆'&&restoredBackup.outfit(0).id==='fire','backup unicode and outfit');check(restoredBackup.slots[0].progress.modeRecords.direct.normal===400&&restoredBackup.slots[2].sports.goalkeeper.modeRecords['lan-125'].hard===999,'backup retains categories');check(restoredBackup.slots.length===4,'backup four profiles');for(const invalid of ['{', '{}','x'.repeat(BACKUP_LIMIT+1),JSON.stringify({format:'move-profiles',version:2,profiles:backupSource.serialize()}),JSON.stringify({format:'move-profiles',version:1,profiles:{version:1,slots:[]}})]){let rejected=false;try{importProfiles(invalid);}catch{rejected=true;}check(rejected,'invalid backup rejected');}
// Long deterministic simulated runs; not a device thermal or wall-clock benchmark.
{
const soakBuffer=createSnapshotBuffer();let randSeed=123;const rand=()=>{randSeed=(Math.imul(randSeed,1664525)+1013904223)>>>0;return randSeed/4294967296;};let soakGame=createGame(rand,'hard',150),maxObjects=0,seq=0,run=0,finite=true;
for(let i=0;i<72000;i++){if(soakGame.g.ended){soakGame=createGame(rand,'hard',150);run++;}if(i%43===0)soakGame.action('jump');if(i%37===0)soakGame.action(rand()<.5?'left':'right');soakGame.step(.025,{pace:1,duck:i%89<14});soakGame.drainEvents();maxObjects=Math.max(maxObjects,soakGame.g.objects.length);finite=finite&&Number.isFinite(soakGame.g.distance)&&Number.isFinite(soakGame.g.y)&&soakGame.g.hp>=0;if(i%2===0){const st=makeSnapshot({seq:++seq,run,mode:'playing',kind:'rail',rail:soakGame.g});soakBuffer.push({at:i*25,state:st});soakBuffer.sample(i*25-70);}}
check(finite&&maxObjects<180,'RC9 30 min rail soak bounded');check(soakBuffer.size()<=12&&Number.isFinite(soakBuffer.sampledAt()),'RC9 bounded TV buffer and sampled timestamp');
const ordering=createSnapshotBuffer();check(ordering.push({at:200,state:sa})&&!ordering.push({at:199,state:sx}),'RC9 reject nonmonotonic timestamps');ordering.clear();check(ordering.sample(100)===null&&ordering.sampledAt()===null,'RC9 buffer clear resets ack');
const workerPerf=createPerformance('auto');for(let t=0;t<5000;t+=17)workerPerf.sample(t,5,null,true,190);check(workerPerf.settings().name==='Eco','RC9 worker sample age reduces quality');
console.log('RC9 soak: max objects='+maxObjects+', runs='+ (run+1)+', snapshots='+seq);
}
{
const gentle=createMotion();let poseLow;for(let t=0;t<=1700;t+=33)poseLow=gentle.update(p,t,16/9);
const gentleStride=side=>p.map((v,i)=>({...v,y:v.y-(i===25+side?.023:i===27+side?.012:0)}));
for(let t=1750;t<4750;t+=33)poseLow=gentle.update(gentleStride(Math.floor((t-1750)/420)%2),t,16/9);
check(poseLow.pace>.5,'RC12 low amplitude jogging sustains pace');
for(let t=4750;t<6800;t+=33)poseLow=gentle.update(p,t,16/9);check(poseLow.pace<.05,'RC12 standing stops jogging');
const still=createMotion();for(let t=0;t<4000;t+=33){const noise=p.map((v,i)=>({...v,y:v.y+(i%2?.002:-.002)*Math.sin(t/80)}));poseLow=still.update(noise,t,16/9);}check(poseLow.pace===0,'RC12 small pose noise does not run');
const held=createMotion();for(let t=0;t<=1700;t+=33)held.update(p,t,16/9);for(let t=1750;t<4750;t+=33)poseLow=held.update(gentleStride(0),t,16/9);check(poseLow.pace<.05,'RC12 held leg cannot sustain running');
}
{
const sensitive=createMotion(),avatar=createGame(()=>.5);let q;for(let t=0;t<1800;t+=33)q=sensitive.update(p,t,16/9);q=sensitive.update(p,1815,16/9);
const side=p.map(v=>({...v,x:v.x+.035}));q=sensitive.update(side,1850,16/9);check(q.lane===-1,'RC13 small lateral step left');avatar.g.lane=q.lane;avatar.step(.05);check(avatar.g.x<-.5,'RC13 lane drives avatar');
q=sensitive.update(p.map(v=>({...v,x:v.x-.035})),1883,16/9);check(q.lane===1,'RC13 small lateral step right');
q=sensitive.update(p,1916,16/9);check(q.lane===0,'RC13 center returns');
q=sensitive.update(p.map(v=>({...v,y:v.y-.025})),1949,16/9);check(q.events.includes('jump'),'RC13 small jump accepted');for(const e of q.events)if(e==='jump')avatar.action(e);avatar.step(.05);check(avatar.g.y>.3,'RC13 jump moves avatar');
const noJump=createMotion();for(let t=0;t<1800;t+=33)noJump.update(p,t);noJump.update(p,1815);const single=p.map((v,i)=>({...v,y:v.y-([25,27].includes(i)?.07:0)}));check(!noJump.update(single,1848).events.includes('jump'),'RC13 one leg does not jump');
}
{
const gate=createReadyStart();let result;for(let t=0;t<5000;t+=50)result=gate.update(t,true,false);check(!result.start&&result.seconds===1,'RC14 countdown not early');check(gate.update(5000,true,false).start,'RC14 automatic start without gesture');check(!gate.update(5050,true,true).start,'RC14 start one shot');
gate.reset();for(let t=0;t<=1000;t+=50)result=gate.update(t,true,t>=500);check(!gate.update(1050,false,true).start,'RC14 invalid pose blocks start');
for(let t=1100;t<1550;t+=50)result=gate.update(t,true,true);check(!result.start,'RC14 gesture hold not early');check(gate.update(1550,true,true).start,'RC14 fast gesture start');
gate.reset();gate.update(0,true,false);gate.update(500,true,false);check(gate.update(550,true,false).seconds===5,'RC14 stalled clock resets countdown');
const raised=p.map(v=>({...v}));raised[15].y=.22;raised[16].y=.22;check(startArmsRaised(raised),'RC14 wrists above shoulders suffice');raised[15].visibility=.1;raised[13].y=.2;check(startArmsRaised(raised),'RC14 clipped wrist uses elbow');check(!startArmsRaised(p),'RC14 neutral arms not start gesture');
const snap=makeSnapshot({seq:1,mode:'ready',rail:createGame().g,startIn:3,startBlock:'pose'});check(snap.startIn===3&&snap.startBlock==='pose','RC14 TV countdown and blocker');
}
{
const tv=createTvQuality();check(tv.settings().width===960&&tv.settings().fps===24,'RC15 default 540p24');for(let t=0;t<=7000;t+=100)tv.sample(t,{encodeMs:15,ackMs:90,aiAge:50,renderFps:50});check(tv.settings().width===1280&&tv.settings().fps===30,'RC15 headroom raises quality');for(let t=8000;t<14000;t+=100)tv.sample(t,{encodeMs:80,ackMs:500,aiAge:190,renderFps:20});check(tv.settings().width===640,'RC15 load lowers quality');tv.reset();check(tv.settings().width===960,'RC15 new TV resets quality');
const response=createGame(()=>.5);response.g.next=1e6;for(let i=0;i<8;i++)response.step(.025,{pace:1});check(response.g.speed>2.5,'RC15 responsive acceleration');response.g.lane=1;for(let i=0;i<4;i++)response.step(.025,{pace:1});check(response.g.x>.85,'RC15 quick lane response');for(let i=0;i<40;i++)response.step(.025,{pace:0});check(response.g.speed<.5,'RC15 fast stop');
}
console.log(n+' assertions passed');

// RC17: low-amplitude jogging under variable sampling and intermittent lower-joint occlusion.
{
 const ctl=createMotion();let q;for(let t=0;t<=1700;t+=50)q=ctl.update(p,t);
 let jumps=0,minPace=1;
 for(let t=1750;t<9000;t+=67){
  const phase=(t-1750)/420,leg=Math.floor(phase)%2,amp=.016*Math.abs(Math.sin(Math.PI*phase));
  const sample=p.map((v,i)=>({...v,y:v.y-(i===25+leg?amp:i===27+leg?amp*.65:0)+([11,12,23,24].includes(i)?-.006*Math.sin(phase*Math.PI*2):0),visibility:(i===27||i===28)&&Math.floor(t/470)%3===1?.2:1}));
  q=ctl.update(sample,t);jumps+=q.events.filter(x=>x==='jump').length;if(t>3500)minPace=Math.min(minPace,q.pace);
 }
 check(minPace>.30&&jumps===0,'RC17 gentle cadence survives missing ankles without phantom jump');
 for(let t=9000;t<11500;t+=50)q=ctl.update(p,t);check(q.pace<.05,'RC17 cadence expires at rest');
 const d=createMotion();for(let t=0;t<=1700;t+=50)d.update(p,t);
 let n=0;for(let t=1750;t<4000;t+=50){const lifted=p.map((v,i)=>({...v,y:v.y-([25,27].includes(i)&&Math.floor(t/200)%2?.023:0)}));q=d.update(lifted,t);n+=q.events.filter(x=>x==='jump').length;}
 check(n===0&&q.pace<.1,'RC17 repeated same-side lift cannot sustain pace');
 const a=createMotion();for(let t=0;t<=1700;t+=50)a.update(p,t);
 const kneeOnly=p.map((v,i)=>({...v,visibility:[27,28].includes(i)?0:1}));
 q=a.update(kneeOnly,1750);check(q.usable&&!q.full,'RC17 knees-only still usable');
 q=a.update([],1800);check(!q.usable&&!q.visible,'RC17 lost whole body stops');
}

{
 const ctl=createMotion();for(let t=0;t<=1700;t+=50)ctl.update(p,t);
 let q,jumps=0;
 for(let t=1750;t<6500;t+=50){const leg=Math.floor((t-1750)/350)%2;const other=[25+1-leg,27+1-leg];const sample=p.map((v,i)=>({...v,y:v.y-([25+leg,27+leg].includes(i)?.023:0),visibility:other.includes(i)?0:1}));q=ctl.update(sample,t);jumps+=q.events.filter(x=>x==='jump').length;}
 check(q.usable&&q.pace>.6&&jumps===0,'RC18 alternating one-visible-leg occlusion preserves cadence');
 const trace=createMotionTrace(3,50);trace.sample(p,null,0,16/9,true,q,'playing');check(trace.count===0,'RC18 trace opt-in');trace.start();
 for(let t=0;t<=200;t+=50)trace.sample(p,null,t,16/9,true,q,'playing');trace.stop();
 const log=JSON.parse(trace.export());check(log.frames.length===3&&log.frames[0].t===100&&log.indices.length===11,'RC18 bounded trace ring');
 check(log.frames.every(f=>f.p.length===11&&f.w.every(v=>v===null))&&!('image' in log.frames[0]),'RC18 numeric landmarks only');
 trace.sample(p,null,250,16/9,true,q,'playing');check(trace.count===3,'RC18 trace stops');
 const stale=createMotion();for(let t=0;t<=1700;t+=50)stale.update(p,t);stale.update(p,1750);const high=p.map(v=>({...v,y:v.y-.06}));check(!stale.update(high,2100).events.includes('jump'),'RC18 stalled frame cannot trigger jump');
}

{
 const trace=createMotionTrace(720,50),writes=[],save=createTraceAutosave(trace,(json,end)=>writes.push({json:JSON.parse(json),end}));
 trace.start();trace.sample(p,null,0,16/9,true,{events:[]},'playing');
 check(save.flush(0)&&writes[0].end===1,'RC19 first sample saved immediately');
 for(let t=50;t<=3000;t+=50)trace.sample(p,null,t,16/9,true,{events:[]},'playing');
 check(!save.flush(3000),'RC19 one write in flight');save.ack(1,true);
 check(save.flush(3000)&&writes[1].json.frames[0].seq===2&&writes[1].end===61,'RC19 append only new samples');
 save.ack(61,false);check(save.flush(6000)&&writes[2].end===61,'RC19 failed append retries');
 save.ack(61,true);trace.sample(p,null,3050,16/9,true,{events:[]},'playing');trace.stop();
 check(save.flush(6100,true)&&writes[3].end===62,'RC19 final flush without waiting');save.ack(62,true);check(!save.pending,'RC19 all samples acknowledged');
}

{
 const slow=createMotion();for(let t=0;t<=1700;t+=50)slow.update(p,t);
 let q;for(let t=2000;t<6500;t+=350){const leg=Math.floor((t-2000)/350)%2;const sample=p.map((v,i)=>({...v,y:v.y-([25+leg,27+leg].includes(i)?.035:0)}));q=slow.update(sample,t);}
 check(q.pace>.4,'RC20 slow inference still recognizes cadence');
 const trace=createMotionTrace(),writes=[],save=createTraceAutosave(trace,(json,end)=>writes.push(end));trace.start();trace.sample(null,null,0,1,true,null,'lost',{reason:'no-pose-result'});
 check(save.flush(0)&&JSON.parse(trace.export()).frames[0].health.reason==='no-pose-result','RC20 no-pose heartbeat saved');check(save.flush(8100)&&writes.length===2,'RC20 missing ACK retries');
}

{
 const runner=createGame(()=>.5);runner.g.next=1e6;
 for(let i=0;i<120;i++)runner.step(.025,{pace:1});
 check(runner.g.speed>13&&runner.g.speed<14,'RC21 full pace speed is 35 percent higher');
 const gentle=createGame(()=>.5);gentle.g.next=1e6;
 for(let i=0;i<120;i++)gentle.step(.025,{pace:.3});
 check(gentle.g.speed>5&&gentle.g.speed<6,'RC21 gentle jog travels faster');
 for(let i=0;i<60;i++)gentle.step(.025,{pace:0});check(gentle.g.speed<.1,'RC21 standing stops movement');
 const still=runnerStride({grounded:true,pace:0,speed:0,distance:23});check(still.leg===0&&still.arm===0,'RC21 idle limbs stationary');
 const stride=runnerStride({grounded:true,pace:1,speed:13,distance:1.4});
 check(stride.leg>.85&&stride.arm>.7,'RC21 rigid sagittal swing');
 const reverse=runnerStride({grounded:true,pace:1,speed:13,distance:4.2});check(reverse.leg<-.85&&reverse.arm<-.7,'RC21 alternating stride');
 const art=createGame(()=>.5).g;art.pace=1;art.speed=13;art.distance=1.4;for(const detail of [0,1,2]){sharedRenderer.draw(1000,art,visualOutfit,[],0,detail);art.duck=true;sharedRenderer.draw(1010,art,visualOutfit,[],0,detail);art.duck=false;art.grounded=false;art.y=1;sharedRenderer.draw(1020,art,visualOutfit,[],0,detail);art.grounded=true;art.y=0;}
}

{
 const perf=createPerformance('eco');check(poseTargetFps('playing',perf.settings(),8,'worker')===18,'RC22 honors Eco AI limit');
 perf.setMode('high');check(poseTargetFps('playing',perf.settings(),8,'worker')===30,'RC22 honors High AI limit');
 check(poseTargetFps('playing',perf.settings(),240,'main')===2,'RC22 synchronous CPU leaves UI time');
 check(poseTargetFps('paused',perf.settings(),8,'worker')===12,'RC22 idle AI limit');
 check(freshPose(1500,1000)&&!freshPose(1700,1000)&&!freshPose(1000,0),'RC22 shared freshness bounds');
 const guard=createRecoveryGuard(),first=guard.begin();guard.invalidate();check(!guard.current(first)&&guard.attempts===0,'RC22 stale restart invalidated on stop');
 const second=guard.begin();check(guard.current(second)&&guard.attempts===1,'RC22 new recovery generation');
 guard.good(1000);guard.bad();guard.good(16000);check(guard.attempts===1,'RC22 brief success does not reset retries');guard.good(31000);check(guard.attempts===0,'RC22 sustained success resets retries');
 const slow=createMotion();let q;for(let time=0;time<=4400;time+=350)q=slow.update(p,time);check(q.ready,'RC22 slow but stable calibration completes');
}
