'use strict';
// Last Light. A closed east-side course, using the same vehicles and districts
// as free drive. All movement, contact, input and scoring use one 60 Hz clock.
const LastLight=(()=>{
 const active=typeof location!=='undefined'&&typeof URLSearchParams!=='undefined'&&
   new URLSearchParams(location.search).get('scene')==='relay';
 if(!active)return Object.freeze({active:false});

 const HZ=60,DT=1/HZ,START=67*HZ,EXTRA=72,ORIGIN=-121,MID=324,LANE=3.75;
 const PB='sd.lastLight.personalBest.1';
 // Country, ride, pace in km/h, seconds to first light, spacing in seconds,
 // left / middle / right, lifted ring numbers. Distances are fixed at launch.
 const route=[
  ['us',0, 72,2.75,2.54,'MLR',''],
  ['jp',1, 84,2.45,2.42,'RML',''],
  ['it',4, 42,2.45,2.26,'MRR','3'],
  ['ke',3, 31,2.32,2.30,'MLL','3'],
  ['in',0, 89,2.35,2.15,'RLM',''],
  ['eg',2,105,2.22,2.04,'LMR','2'],
  ['br',1, 99,2.17,2.03,'RML','3'],
  ['au',0,102,2.06,2.01,'LRM',''],
  ['ca',3, 36,2.14,2.05,'RML','2'],
  ['no',4, 52,2.08,1.95,'MLR','3'],
  ['fr',1,111,1.99,1.86,'RLR','2'],
  ['uk',1,123,1.95,1.81,'LRM','3'],
  ['cn',2,132,1.90,1.75,'RLR','13']
 ].map(([id,era,pace,first,space,path,lifted])=>Object.freeze({id,era,pace,first,space,path,lifted}));
 Object.freeze(route);
 const total=route.length*3;
 // Verify a local file as data before replacing the menu or the last run.
 // Only actual accepted controls are played. Outcomes never drive the car.
 const FILE_LIMIT=512*1024;
 const commands=['left','right','jump','boost'];
 const awards=(n,high)=>100+10*Math.min(10,n-1)+(high?75:0);
 const arrival=tick=>tick+38+(tick&1);
 let playback=null,recent=null,handoff=null,seek=-1,revision=0;
 // A race target contains cumulative scores, never controls. Only the pinned
 // film take and fully simulated finishes can produce one.
 let opponent=null,comparison=null,matched=null,bestRun=null,filmTake=null;
 const filmHash='8fca00e6715349da52a8bf64dde06041a00ccfce13d4a528f72e941552374266';
 async function film(){
  if(filmTake)return filmTake;
  // Always the same local asset, independent of query strings and filenames.
  const response=await window.fetch('./reels/relay.json',{
   mode:'same-origin',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'
  });
  if(!response.ok)throw Error('Missing film run');
  const data=await response.arrayBuffer();
  if(data.byteLength!==3652)throw Error('Incorrect film run');
  const bytes=new Uint8Array(await window.crypto.subtle.digest('SHA-256',data));
  if(Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')!==filmHash)
   throw Error('Unexpected film run');
  const t=check(JSON.parse(new TextDecoder().decode(data)));
  if(t.phase!=='finished'||t.score!==6525||t.collected!==34||t.ticks!==5084)
   throw Error('Unexpected film result');
  return filmTake=t
 }
 function benchmark(t,kind){
  let points=0,streak=0;
  const splits=t.contacts.map(({tick,hit,high})=>{
   if(hit)points+=awards(++streak,high);else streak=0;
   return {points,tick}
  });
  return {kind,splits,ticks:t.ticks,score:t.score,collected:t.collected,longest:t.longest,
    bonus:t.score-points}
 }
 function compare(end){
  if(!opponent)return;
  const gate=race.contacts.length,split=opponent.splits[gate-1];
  const finish=end==='finished',bonus=finish?Math.floor(race.light/6):0;
  const gateGap=race.score-bonus-(split?.points||0);
  const gap=finish?race.score-opponent.score:gateGap;
  comparison=Object.freeze({
   kind:opponent.kind,gate,gateGap,gap,goal:opponent.score,score:race.score,
   bonus,targetBonus:opponent.bonus,targetSuns:opponent.collected,targetStreak:opponent.longest,
   leadTicks:finish?opponent.ticks-race.tick:gate?split.tick-race.contacts[gate-1].tick:0,
   result:finish?(gap>0?'win':gap<0?'loss':'tie'):end||null
  })
 }
 function challenge(source='replay'){
  if(waiting)return false;
  // The front end never accepts a caller-supplied scorecard. An imported
  // tape earns its comparison only after every replay check has passed.
  if(source==='replay'&&matched&&race.phase==='finished')return begin(null,matched);
  if(source==='best'&&!playback&&['ready','finished','dusk'].includes(race.phase)&&
     bestRun&&bestRun.score===readBest())return begin(null,bestRun);
  return false
 }
 function check(t){
  function require(ok,label){
   if(!ok)throw Error('Invalid relay '+label+'.')
  }
  const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&
    Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
  const number=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  require(exact(t,['schema','hz','ticks','events','legs','contacts','score','collected','longest','phase'])&&
    t.schema==='sundown.relay/1'&&t.hz===HZ&&['finished','dusk'].includes(t.phase)&&
    number(t.ticks,1,START+EXTRA*total),'format');
  require(Array.isArray(t.events)&&t.events.length<=32768,'controls');
  let previous=0;
  const events=Array.from(t.events,event=>{
   require(Array.isArray(event)&&event.length===2&&number(event[0],previous,t.ticks-1)&&
    commands.includes(event[1]),'control');
   previous=event[0];return [event[0],event[1]]
  });
  const finished=t.phase==='finished';
  require(Array.isArray(t.legs)&&number(t.legs.length,finished?route.length:1,route.length)&&
    Array.isArray(t.contacts)&&number(t.contacts.length,finished?total:3*(t.legs.length-1),
     3*t.legs.length),'route');
  const legs=[],contacts=[];
  let score=0,collected=0,longest=0,streak=0,tick=0;
  for(let i=0;i<t.legs.length;i++){
   const leg=t.legs[i],{land,leg:segment,gates}=plan(i);
   require(exact(leg,['tick','id','year'])&&leg.id===land.id&&leg.year===rides[segment.era].year&&
     leg.tick===(i?arrival(tick):0)&&leg.tick<t.ticks,'handover');
   legs.push({tick:leg.tick,id:leg.id,year:leg.year});tick=leg.tick;
   for(const gate of gates){
    if(contacts.length===t.contacts.length)break;
    const row=t.contacts[contacts.length];
    require(exact(row,['tick','leg','lane','high','hit'])&&row.leg===i&&row.lane===gate.lane&&
      row.high===gate.high&&typeof row.hit==='boolean'&&number(row.tick,tick+1,t.ticks)&&
      row.tick<=START+EXTRA*collected,'contact');
    tick=row.tick;
    contacts.push({tick,leg:i,lane:gate.lane,high:gate.high,hit:row.hit});
    if(row.hit){
     collected++;longest=Math.max(longest,++streak);score+=awards(streak,gate.high)
    }else streak=0
   }
  }
  const remaining=START+EXTRA*collected-t.ticks;
  require(finished?remaining>0&&t.ticks===arrival(tick):remaining===0,'finish');
  if(finished)score+=Math.floor(remaining/6);
  require(t.score===score&&t.collected===collected&&t.longest===longest,'result');
  return {schema:t.schema,hz:HZ,ticks:t.ticks,events,legs,contacts,score,collected,longest,phase:t.phase}
 }
 function mismatch(part){
  keys.up=false;
  race.issue='The '+part+' did not match at tick '+race.tick+'.';
  phase('mismatch');announce(race.issue);
  return false
 }
 function play(record){
  if(waiting||!['idle','ready','finished','dusk','mismatch'].includes(race.phase))return false;
  const checked=check(record);
  if(mounted)sound.init();
  const official=record===filmTake||playback?.film&&record===playback.record;
  return begin({record:checked,cursor:0,film:!!official})
 }
 let race={phase:'idle'},waiting=null,warm=null,serial=0,mounted=false,sessionBest=0;
 let repaint=()=>{},signal=()=>{},announce=()=>{};
 const laneX=lane=>MID+lane*LANE;
 const target=()=>race.gates?.[race.crossed];
 const eta=()=>target()?Math.max(0,(target().z-S.nz)*3.6/Math.max(1,S.speed)):Infinity;
 const pad=n=>String(n).padStart(2,'0');
 const digits=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
 const points=n=>digits(n)+' point'+(n===1?'':'s');
 const margin=n=>n?points(Math.abs(n))+(n>0?' ahead':' behind'):'Level on points';
 const delta=n=>(n>0?'+':n<0?'−':'')+digits(Math.abs(n));
 const rivalName=kind=>kind==='film'?'Film run':kind==='best'?'My best':'Replay';
 function readBest(){
  try{
   const n=Number(localStorage.getItem(PB));
   if(Number.isSafeInteger(n)&&n>0&&n<100000)sessionBest=Math.max(sessionBest,n);
  }catch{ /* In private browsing the session best still works. */ }
  return sessionBest
 }
 function phase(value){
  revision++;race.phase=value;
  if(mounted){
   sound.paused=value!=='running';sound.mix();
   repaint()
  }
 }
 function plan(i){
  const leg=route[i],land=lands.find(l=>l.id===leg.id);
  const gates=Array.from(leg.path,(letter,k)=>{
   const lane='LMR'.indexOf(letter)-1;
   return {lane,x:laneX(lane),z:ORIGIN+leg.pace*(leg.first+leg.space*k)/3.6,
           high:leg.lifted.includes(String(k+1))}
  });
  return {land,leg,gates}
 }
 function fetchLeg(i){
  const {land,leg}=plan(i);
  // A rejected warm-up promise is retained until the handover. It cannot
  // trigger a background error or spend a single daylight tick.
  return Promise.all(cityAssets(land,leg.era).map(load)).then(
   ()=>({ok:true,index:i}),()=>({ok:false,index:i}))
 }
 // Every handover resets the ride, whether drawn live or crossed while
 // following the film's controls. Earlier cities need no image decodes.
 function resetLeg(i){
  const {land,leg,gates}=plan(i);
  clearInput();Arcade.reset(S,false,land,leg.era);
  race.legs.push({tick:race.tick,id:land.id,year:rides[leg.era].year});
  Object.assign(S,{lastLight:true,equine:leg.era===3,running:true,
    x:MID,nz:ORIGIN,time:race.tick*DT,launch:2.5,
    speed:leg.pace*.91,velocity:leg.pace*.91,film:false});
  Night.tracking=Night.hood=false;
  Object.assign(race,{leg:i,local:0,gates,crossed:0,lane:0,lateral:0,
    queued:false,surge:false,cue:null,finishAt:null})
 }
 function stage(i){
  if(playback&&playback.record.legs[i]?.tick!==race.tick)return mismatch('city change');
  if(seek>=0){
   if(i<seek){
    resetLeg(i);race.phase='running';
    return true
   }
   if(i!==seek||playback.record.events[playback.cursor]?.[0]<race.tick)
    return mismatch('starting leg');
   // Events on the actual handover tick belong to the new driver.
   handoff=Object.freeze({id:route[i].id,leg:i,tick:race.tick,score:race.score,collected:race.collected});
   playback=null;seek=-1
  }
  const token=++serial,arrival=warm||fetchLeg(i);
  warm=null;race.destination=i;phase('loading');
  waiting=arrival.then(result=>{
   if(token!==serial)return false;
   waiting=null;
   const {land,leg}=plan(i);
   const live=new Set(cityAssets(land,leg.era));
   if(!result.ok||result.index!==i||[...live].some(id=>!images[id])){
    phase('error');return false
   }
   // Retire only decoded images from prior legs, as free drive's visit() does.
   // Reuse shared sheets and keep at most the next destination warm.
   for(const id of Object.keys(images))if(!live.has(id)){
    delete images[id];delete loads[id]
   }
   resetLeg(i);
   if(mounted)view.setAttribute('aria-label','Last Light · '+land.city+', '+land.nation+' · '+rides[leg.era].year+' · '+rides[leg.era].name);
   if(i+1<route.length)warm=fetchLeg(i+1);
   if(mounted&&handoff?.leg===i)Night.resetCamera?.();
   if((i>0||playback||handoff)&&mounted&&sound.index===4&&sound.ready)sound.tune(4,S.era,true);
   phase(!playback&&i===(handoff?.leg??0)?'ready':race.hold?'paused':'running');
   announce(land.city+' • '+rides[leg.era].year);
   return true
  });
  return waiting
 }
 function prepare(){return begin(null)}
 function begin(replay,rival=null,from=-1){
  if(waiting)return waiting;
  warm=null;playback=replay;opponent=rival;matched=comparison=null;
  handoff=null;seek=from;
  race={leg:0,phase:'idle',tick:0,light:START,score:0,collected:0,streak:0,longest:0,
    best:readBest(),record:false,saved:false,hold:false,hits:[],legs:[],events:[],contacts:[]};
  compare();
  S.lastLight=true;
  const initial=stage(0);
  if(seek<0)return initial;
  // Normal 60 Hz physics and playback validation, including every event,
  // gate and city clock. No wall time, sound, HUD updates or saved state.
  while(seek>=0&&race.phase==='running'){
   if(!step())return false
  }
  return waiting||false
 }
 function fromFilm(t,index){
  return begin({record:t,cursor:0,film:true},benchmark(t,'film'),index)
 }
 async function pickup(id){
  const index=route.findIndex(l=>l.id===id);
  if(index<0||waiting||!['ready','finished','dusk','paused'].includes(race.phase))return false;
  const token=++revision,t=await film();
  if(waiting||revision!==token)return false;
  return fromFilm(t,index)
 }
 function start(){
  if(race.phase!=='ready')return false;
  if(mounted)sound.init();
  race.hold=false;phase('running');return true
 }
 function stop(success){
  keys.up=false;
  if(success){
   // One point per tenth of a second of daylight left.
   race.score+=Math.floor(race.light/6);
   race.best=readBest();
   if(!playback&&!handoff&&race.score>race.best){
    sessionBest=race.best=race.score;race.record=true;
    try{localStorage.setItem(PB,String(race.score));race.saved=true}catch{}
   }
  }
  const end=success?'finished':'dusk';
  if(playback){
   const t=playback.record;
   if(race.tick!==t.ticks||end!==t.phase||race.score!==t.score||race.collected!==t.collected||
      race.longest!==t.longest||race.legs.length!==t.legs.length||race.contacts.length!==t.contacts.length||
      playback.cursor!==t.events.length)return mismatch('result')
   if(success)matched=benchmark(t,playback.film?'film':'replay')
  }else{
   if(!handoff)recent=record(end);
   if(success&&!handoff&&race.score===race.best)bestRun=benchmark(recent,'best');
   compare(end)
  }
  phase(end)
 }
 function leap(){
  if(S.air>.03||S.hop>0||race.queued)return false;
  if(target()?.high&&eta()<=1.12&&eta()>.40){
   // Recognise an early press on the indicated jump. Actual takeoff remains
   // an Arcade.lift call, and the gate still tests real airborne height.
   race.queued=true;return true
  }
  Arcade.lift(S);return S.air>0
 }
 function tape(){
  if(!['finished','dusk'].includes(race.phase))throw Error('Complete the relay before saving.');
  return record(race.phase)
 }
 function record(phase){
  const {tick:ticks,events,legs,contacts,score,collected,longest}=race;
  return {schema:'sundown.relay/1',hz:HZ,ticks,events:events.map(e=>e.slice()),
   legs:legs.map(leg=>({...leg})),contacts:contacts.map(row=>({...row})),score,collected,longest,phase}
 }
 function input(cmd){
  if(playback&&cmd!=='pause'&&cmd!=='resume')return false;
  return apply(cmd)
 }
 function apply(cmd){
  const n=race.tick,accepted=control(cmd);
  if(accepted&&commands.includes(cmd))race.events.push([n,cmd]);
  return accepted
 }
 function control(cmd){
  if(cmd==='pause'){
   if(race.phase==='loading'){race.hold=true;return true}
   if(race.phase!=='running')return false;
   keys.up=false;race.hold=true;phase('paused');return true
  }
  if(cmd==='resume'){
   if(race.phase!=='paused')return false;
   race.hold=false;phase('running');return true
  }
  if(race.phase!=='running')return false;
  if(cmd==='left'||cmd==='right'){
   const lane=clamp(race.lane+(cmd==='left'?-1:1),-1,1);
   if(lane===race.lane)return false;
   race.lane=lane;return true
  }
  if(cmd==='jump')return leap();
  if(cmd==='boost'&&!race.surge&&S.era!==4){
   Arcade.power(S);
   if(S.burst>0||S.sprint>0){race.surge=true;return true}
  }
  return false
 }
 function contact(gate,x,air){
  const aligned=Math.abs(x-gate.x)<=1.33;
  const collected=aligned&&(!gate.high||air>=.26);
  race.crossed++;race.hits.push(collected);race.queued=false;
  race.contacts.push({tick:race.tick,leg:race.leg,lane:gate.lane,high:gate.high,hit:collected});
  let text;
  if(collected){
   race.streak++;race.longest=Math.max(race.longest,race.streak);
   race.light+=EXTRA;race.collected++;
   const points=awards(race.streak,gate.high);
   race.score+=points;text='+'+points+'    +1.2 s'
  }else{
   race.streak=0;text=aligned?'Jump for high rings':'Move into the gold lane'
  }
  race.cue={text,hit:collected,at:race.local,x:gate.x,z:gate.z,high:gate.high};
  compare();
  const result=collected?'Sun '+race.collected+' of '+total:text;
  if(seek<0){
   announce(!comparison?result:result+'. Gate '+comparison.gate+'. '+margin(comparison.gap)+'.');
   signal(collected,gate.high)
  }
  // Give the pickup time to resolve. Cut only between complete 30 fps frames.
  if(!target())race.finishAt=race.local+38+(race.tick&1)
 }
 function move(leg){
  // The east road is closed to crossing traffic for the event. A guide rail
  // owns lateral position, while Arcade still integrates the motor, gearbox,
  // road scale, collision limits, lift, landing, sprint and stride clocks.
  const oldX=S.x,oldZ=S.nz,oldAir=S.air;
  const velocity=race.lateral,error=oldX-laneX(race.lane);
  const rate=leg.era===3?8.6:10.8;
  const j=velocity+rate*error,decay=Math.exp(-rate*DT);
  const vmax=leg.era===3?7.5:Math.min(13,leg.pace/8+3);
  const dx=clamp((error+j*DT)*decay-error,-vmax*DT,vmax*DT);
  race.lateral=clamp((velocity-rate*j*DT)*decay,-vmax,vmax);
  keys.up=true;S.yaw=S.camYaw=S.course=0;
  if(race.queued&&eta()<=.40){race.queued=false;Arcade.lift(S)}
  Arcade.motion(S,DT);
  // A pace governor keeps the final high-speed stretch playable on touch.
  // Boost earns time and does not alter the location of the next ring.
  const limit=leg.pace*(S.sprint>0?1.26:1+.27*S.boost);
  S.velocity=S.speed=Math.min(S.velocity,limit);
  S.x=oldX+dx;
  const turn=Math.atan2(race.lateral,Math.max(12,S.speed/3.6));
  S.yaw=.28*turn;S.course=.39*turn;S.camYaw=.20*turn;
  S.turn=clamp(turn*1.26,-1,1);S.follow=S.turn*.5;
  const gate=target();
  if(gate&&S.nz>=gate.z){
   const u=clamp((gate.z-oldZ)/Math.max(.0001,S.nz-oldZ),0,1);
   contact(gate,oldX+u*dx,lerp(oldAir,S.air,u))
  }
 }
 function step(){
  if(race.phase!=='running'||waiting)return false;
  if(playback){
   const events=playback.record.events;
   while(events[playback.cursor]?.[0]===race.tick){
    if(!apply(events[playback.cursor++][1]))return mismatch('control')
   }
  }
  race.tick++;race.local++;race.light--;S.time=race.tick*DT;
  move(route[race.leg]);
  if(playback){
   const t=playback.record,n=race.contacts.length;
   const crossed=race.contacts[n-1];
   if(crossed?.tick===race.tick){
    const wanted=t.contacts[n-1];
    if(!wanted||wanted.tick!==race.tick||wanted.leg!==race.leg||wanted.hit!==crossed.hit||
       wanted.high!==crossed.high||wanted.lane!==crossed.lane)return mismatch('ring')
   }else if(t.contacts[n]?.tick<=race.tick)return mismatch('ring')
  }
  if(race.light<=0)stop(false);
  else if(race.finishAt!==null&&race.local>=race.finishAt){
   if(race.leg+1===route.length)stop(true);
   else stage(race.leg+1)
  }
  if(playback&&race.tick>=playback.record.ticks&&!['finished','dusk','mismatch'].includes(race.phase))
   return mismatch('finish time');
  return race.phase!=='mismatch'
 }

 // Geometry is in the same bent district coordinates as the street. Beams
 // and faces enter the existing z-buffer before exposure and the hero car.
 function draw(s,P,beam,spark,face,layer='all'){
  if(!s.lastLight||!race.gates)return;
  const amber=[255,177,47],cream=[255,242,166],orange=[255,116,26];
  const asphalt=(x,z)=>P(x,.065,z);
  const end=race.gates[2].z+16;
  if(layer!=='gates')for(let z=Math.floor((s.nz-8)/6)*6;z<Math.min(end,s.nz+83);z+=6){
   for(const sign of [-1,1]){
    const x=MID+sign*LANE*.5;
    beam(asphalt(x,z),asphalt(x,z+2.75),.072,[255,219,136]);
    const edge=MID+sign*LANE*1.5;
    beam(asphalt(edge,z),asphalt(edge,z+.82),.11,[250,171,68])
   }
  }
  if(layer==='lanes')return;
  const point=(gate,a,r,centre)=>P(gate.x+Math.cos(a)*r,centre+Math.sin(a)*r,gate.z);
  for(let n=2;n>=race.crossed;n--){
   const gate=race.gates[n],d=gate.z-s.nz;
   if(d>107||d<0)continue;
   const next=n===race.crossed,cy=gate.high?3.06:1.79,rot=s.time*.82+n;
   const q=(x,y,z=0)=>P(gate.x+x,y,gate.z+z);
   const far=d>58,count=far?24:44;
   for(let j=0;j<count;j++){
    const a=Math.PI*2*j/count,b=Math.PI*2*(j+1)/count;
    const rim=Math.cos(a-rot)>.79?cream:Math.sin(a)>.02?amber:orange;
    beam(point(gate,a,1.58,cy),point(gate,b,1.58,cy),
         next?(far?.23:.16):.10,next?rim:amber);
    if(next&&!far&&j%2===0){
     const length=j%6===0?.31:.15;
     beam(point(gate,a+rot*.24,1.77,cy),point(gate,a+rot*.24,1.77+length,cy),.046,cream)
    }
   }
   // A cut sun with descending bands, floating inside the brass ring.
   const radius=.70+.036*Math.sin(s.time*3.1+n);
   const half=y=>Math.sqrt(Math.max(0,radius*radius-y*y));
   for(let j=0;j<14;j++){
    const lo=radius*(j-7)/7,hi=radius*(j-6)/7-(j<7?.047:0);
    const colour=j>11?cream:j>6?amber:orange;
    face(q(-half(lo),cy+lo),q(half(lo),cy+lo),q(half(hi),cy+hi),q(-half(hi),cy+hi),colour)
   }
   if(gate.high){
    for(let r=0;r<2;r++){
     const y=.34+r*.55;
     for(const side of [-1,1])beam(q(0,y+.36),q(.75*side,y),.14,cream)
    }
   }
   if(!next)continue;
   spark(point(gate,rot,1.59,cy),1.48,'amber',.86,1.8);
   spark(point(gate,rot+Math.PI,1.59,cy),1.14,'amber',.76);
   spark(q(0,cy),1.74,'amber',.36);
   for(const sign of [-1,1]){
    beam(q(1.45*sign,.059,-1.6),q(1.45*sign,.059,1.5),.14,amber);
    spark(q(1.45*sign,.18),.71,'amber',.95)
   }
   for(let j=0;j<3;j++){
    const z=gate.z-3.4-j*4.4;
    if(z<s.nz-3)continue;
    for(const side of [-1,1])beam(asphalt(gate.x+side*1.1,z-1.05),asphalt(gate.x,z),
      .17,gate.high?cream:amber)
   }
  }
  const cue=race.cue,u=cue?(race.local-cue.at)/32:1;
  if(!cue?.hit||u>=1)return;
  // Sparks peel away from the actual contact, so they obey the chase camera.
  for(let j=0;j<20;j++){
   const a=j*2.39996,r=1.34+u*(2.1+1.3*Math.sin(j));
   const x=cue.x+r*Math.cos(a),z=cue.z+u*(3+1.8*Math.cos(j));
   const y=(cue.high?2.85:1.52)+r*Math.sin(a)+u*1.21;
   if(y<.1)continue;
   const p=P(x,y,z);
   beam(p,P(x-.28*Math.cos(a),y-.28*Math.sin(a),z-.22),.078*(1-u),cream);
   spark(p,.68,'amber',.92*(1-u))
  }
 }

 const gold='#ffce77',ivory='#fff7e7',dim='#e2d9d2',dark='#171528';
 function line(c,x,y,u,v,colour,thick){
  c.strokeStyle=colour;c.lineWidth=thick;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 function dot(c,x,y,r,colour){
  c.fillStyle=colour;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
 }
 function sun(c,x,y,r,colour){
  dot(c,x,y,r*.58,colour);
  for(let i=0;i<10;i++){
   const a=i*Math.PI*.2,u=Math.cos(a)*r,v=Math.sin(a)*r;
   line(c,x+u*.78,y+v*.78,x+u,y+v,colour,Math.max(1,r*.12))
  }
 }
 function overlay(c,width,height,space=0){
  if(!race.gates||!width||!height)return;
  c.save();
  const narrow=width<height*1.15;
  const u=narrow?Math.min(width/390,height/590):Math.min(width/1160,height/600);
  const w=width/u,h=height/u,m=w/2,edge=narrow?15:36,right=w-edge-space/u;
  c.scale(u,u);c.textBaseline='middle';c.lineCap='round';
  const top=c.createLinearGradient(0,0,0,narrow?137:160);
  top.addColorStop(0,'#08091adb');top.addColorStop(.42,'#09091b82');top.addColorStop(1,'#08091a00');
  c.fillStyle=top;c.fillRect(0,0,w,162);
  const low=c.createLinearGradient(0,h-147,0,h);
  low.addColorStop(0,'#0a091700');low.addColorStop(1,'#0a0917a8');
  c.fillStyle=low;c.fillRect(0,h-147,w,147);
  function label(text,x,y,size,font='DM',colour=ivory,align='center',weight=''){
   c.font=(weight?weight+' ':'')+size+'px '+font+', sans-serif';c.textAlign=align;
   c.fillStyle=colour;c.shadowColor='#0907199e';c.shadowBlur=2.4*u;
   c.fillText(text,x,y);c.shadowBlur=0
  }
  const titleY=narrow?33:49,small=narrow?12:15,big=narrow?27:37;
  label(S.land.city.toUpperCase(),edge,titleY,big,'Cond',ivory,'left');
  label(pad(race.leg+1)+' / 13   '+rides[S.era].year,edge,titleY+(narrow?24:30),
    small,'Mono',gold,'left');
  label(digits(race.score),right,titleY,big,'Cond',ivory,'right');
  const tag=race.collected+' / '+total+(narrow?'':'  SUNS');
  label(tag,right,titleY+(narrow?24:30),small,'Mono',gold,'right');
  // One line below the score, outside the driving line. Hold the comparison
  // until the next gate even when crossing countries at different speeds.
  if(comparison){
   const {gate,gap,goal,kind}=comparison;
   const score=gate?delta(gap)+(narrow?' pts':' vs '+rivalName(kind).toUpperCase()):'VS '+digits(goal);
   label(score,right,titleY+(narrow?43:53),narrow?11:15,'Mono',
    gap>0?'#a6ffe4':gap<0?'#ffb68c':ivory,'right')
  }
  const secs=Math.ceil(Math.max(0,race.light)/6);
  const clock=Math.floor(secs/600)+':'+pad(Math.floor(secs/10)%60)+'.'+secs%10;
  const daylight=race.light<600?'#ff9977':gold;
  sun(c,m-(narrow?44:65),titleY,narrow?10:16,daylight);
  label(clock,m+(narrow?9:12),titleY+(narrow?0:1),narrow?20:30,'Mono',daylight);
  const span=narrow?91:200;
  for(let i=0;i<route.length;i++){
   const a=m-span/2+span/13*i,b=a+span/13-(narrow?2:4),y=titleY+(narrow?23:29);
   line(c,a,y,b,y,i<race.leg?gold:i===race.leg?ivory:'#ffffff61',narrow?2:3)
  }
  const age=race.cue?(race.local-race.cue.at)/45:1;
  if(age<1){
   const x=m,y=(narrow?99:126)-age*13,streak=race.cue.hit&&race.streak>=3;
   c.save();c.globalAlpha=Math.min(1,(1-age)*3);
   const shade=c.createRadialGradient(x,y,8,x,y,158);
   shade.addColorStop(0,'#08081ea6');shade.addColorStop(1,'#08081e00');
   c.save();c.translate(x,y+(streak?9:0));c.scale(1,narrow?.26:.36);c.translate(-x,-y);
   c.fillStyle=shade;c.fillRect(x-160,y-160,320,320);c.restore();
   label(race.cue.text,x,y,narrow?15:20,'DM',race.cue.hit?gold:ivory,'center','bold');
   if(streak)label(race.streak+' IN A ROW',m,y+(narrow?18:25),
     narrow?10:13,'Mono',ivory);
   c.restore()
  }
  const gate=target();
  if(gate){
   const diff=gate.lane-race.lane,ready=gate.high&&eta()<=1.12;
   const text=diff?(diff>0?'RIGHT':'LEFT')+(Math.abs(diff)===2?' ×2':''):
     gate.high?(S.air>.05?'IN FLIGHT':race.queued?'JUMP SET':ready?'JUMP NOW':'HIGH RING'):'ON TARGET';
   const y=h-(narrow?132:55),dy=narrow?17:20;
   c.save();
   const size=narrow?15:17,bw=narrow?142:177;
   c.beginPath();
   if(c.roundRect)c.roundRect(m-bw/2,y-31,bw,62,16);else c.rect(m-bw/2,y-31,bw,62);
   c.fillStyle='#100f22c7';c.fill();
   c.lineWidth=1;c.strokeStyle=ready?'#ffc162be':'#ffffff2e';c.stroke();
   for(const i of [-1,0,1]){
    const x=m+i*29;
    if(i===gate.lane)sun(c,x,y-11,9,gold);else dot(c,x,y-11,3.1,'#e4dcec78');
    if(i===race.lane)line(c,x-7,y-1,x+7,y-1,ivory,2.4)
   }
   label(text,m,y+dy-4,size,'DM',ready||diff?gold:ivory,'center','bold');
   c.restore()
  }
  c.restore()
 }

 function mount(){
  if(mounted||!document.body)return;
  mounted=true;S.lastLight=true;document.documentElement.classList.add('sd-relay');
  document.title='Last Light · Sundown Drive';
  const root=document.createElement('section');
  root.className='ll';root.setAttribute('aria-label','Last Light relay');
  const button=(id,label,body,title)=>'<button type="button" id="ll-'+id+'" aria-label="'+
   label+'" title="'+title+'" data-ll="'+id+'">'+body+'</button>';
  const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
  const scoreRow=who=>'<tr><th scope="row" id="ll-'+who+'"></th>'+
   ['suns','streak','bonus','total'].map(k=>'<td id="ll-'+who+'-'+k+'"></td>').join('')+'</tr>';
  root.innerHTML=[
   '<canvas id="ll-hud" aria-hidden="true"></canvas>',
   '<div id="ll-status" class="ll-reader" role="status" aria-live="polite"></div>',
   '<div id="ll-drive" hidden>',
   button('pause','Pause relay',icon('pause'),'Pause · Esc'),
   '<div id="ll-playing" hidden>'+icon('play')+' Replay <span id="ll-elapsed"></span></div>',
   '<div class="ll-controls ll-steer">',
   button('left','Change one lane left',icon('down'),'Left arrow or A'),
   button('right','Change one lane right',icon('down'),'Right arrow or D'),
   '</div><div class="ll-controls ll-powers">',
   button('boost','Boost','<span>Boost</span><kbd>Shift</kbd>','Shift'),
   button('jump','Jump','<span>Jump</span><kbd>Space</kbd>','Space'),
   '</div></div>',
   '<div id="ll-scene"><div class="ll-home"><a id="ll-free" href="./" aria-label="Return to free drive">'+
    '<span aria-hidden="true">←</span> Free drive</a>',
   button('back','Relay menu','<span aria-hidden="true">←</span> Relay menu','Return to the relay menu'),
   '<div class="ll-tools"><input id="ll-file" type="file" accept=".json,application/json" hidden>',
   button('open','Open relay',icon('film')+'Open relay','Watch a saved Last Light JSON file'),
   button('sound','Toggle sound',icon('sound'),'Sound · V'),
   '</div></div><div class="ll-content">',
   '<p class="ll-kicker"><i></i><span id="ll-kicker"></span></p>',
   '<h1 id="ll-title"></h1><p id="ll-deck"></p>',
   '<label id="ll-splice" hidden>Take over in<select id="ll-country" aria-label="Take over in">'+
    route.map(({id,era},i)=>'<option value="'+id+'">'+pad(i+1)+'   '+plan(i).land.city+'   ·   '+rides[era].year+'</option>').join('')+
    '</select></label>',
   '<table id="ll-result" aria-label="Relay comparison" hidden><thead><tr>'+
    '<th scope="col">Driver</th><th scope="col">Suns</th><th scope="col">Streak</th>'+
    '<th scope="col">Bonus</th><th scope="col">Score</th></tr></thead>'+
    '<tbody>'+scoreRow('you')+scoreRow('rival')+'</tbody></table>',
   '<div id="ll-rules"><span><kbd>←</kbd><kbd>→</kbd> Change lanes</span>'+
    '<span><kbd>Space</kbd> Jump for high rings</span><span id="ll-ability"><kbd>Shift</kbd> <span id="ll-power">Boost</span></span></div>',
   '<div class="ll-cta">',
   button('go','Start relay','Start relay','Enter'),
   button('film','Film challenge','Film challenge','Race or watch the film run'),
   button('restart','Retry from Miami','Retry','R'),
   button('watch','Watch relay',icon('play')+'Replay','Replay this run'),
   button('save','Save relay','Save relay','Export a local replay for the film renderer'),
   '</div><div class="ll-note"><p id="ll-record"></p>',
   button('ending','Play a new ending','Play a new ending','Take over from the film driver'),
   button('chase','Race this run','Race this run','Compare points at every gate'),
   '</div></div><details id="ll-info" hidden><summary>Show relay record</summary><pre tabindex="0" id="ll-tape"></pre></details></div>'
  ].join('');
  document.body.appendChild(root);
  const el=id=>document.getElementById('ll-'+id);
  const hud=el('hud'),ctx=hud.getContext('2d');
  let previous=null,parts=0,dirty=true,screen='',frame=0,elapsed=-1;
  // A link selects the briefing only. No recording or sound loads until a tap.
  const query=new URLSearchParams(location.search);
  let briefing=query.get('watch')==='film'?'watch':query.get('challenge')==='film'?'race':'';
  const requested=query.getAll('pickup');
  const allowed=requested.length===1&&route.some(l=>l.id===requested[0]);
  if(!briefing&&allowed)briefing='pickup';
  el('country').value=allowed?requested[0]:'cn';
  let choice=0,pending=false;
  function resizeUI(){
   const ratio=Math.min(2,window.devicePixelRatio||1);
   hud.width=Math.round(innerWidth*ratio);hud.height=Math.round(innerHeight*ratio);dirty=true
  }
  function soundIcon(){
   el('sound').innerHTML=icon(sound.muted?'muted':'sound');
   el('sound').setAttribute('aria-label',sound.muted?'Turn sound on':'Mute sound')
  }
  function controls(){
   if(playback){
    const n=Math.floor(race.tick/HZ);
    if(n!==elapsed){
     const clock=t=>Math.floor(t/60)+':'+pad(t%60);
     el('elapsed').textContent=clock(n)+' / '+clock(Math.ceil(playback.record.ticks/HZ));
     elapsed=n
    }
    return
   }
   const boost=el('boost'),jump=el('jump');
   boost.hidden=S.era===4;boost.disabled=race.surge;
   const word=S.era===3?'Sprint':'Boost';
   if(boost.firstElementChild.textContent!==word){
    boost.firstElementChild.textContent=word;boost.setAttribute('aria-label',word)
   }
   jump.classList.toggle('ll-now',!!target()?.high&&!race.queued&&eta()<=1.12);
   boost.classList.toggle('ll-on',!!(S.sprint||S.burst));
   for(const [id,direction] of [['left',-1],['right',1]]){
    el(id).classList.toggle('ll-next',target()!=null&&Math.sign(target().lane-race.lane)===direction)
   }
  }
  function menu(title,accent,kicker,deck,action,hint){
   el('title').innerHTML=title+' <em>'+accent+'</em>';
   el('kicker').textContent=kicker;el('deck').textContent=deck;
   el('go').textContent=action;el('go').setAttribute('aria-label',action);
   el('record').classList.remove('ll-error');el('record').textContent=hint
  }
  function label(id,text){
   el(id).textContent=text;el(id).setAttribute('aria-label',text)
  }
  function results(tag){
   const c=comparison,name=rivalName(c.kind);
   const finish=c.result!=='dusk';
   const verdict=finish?c.gap?(c.gap>0?'Won':'Lost')+' by '+digits(Math.abs(c.gap)):'Tie':'Dusk';
   const deck=finish?'Gates '+delta(c.gateGap)+' pts   ·   Daylight '+delta(c.bonus-c.targetBonus)+' pts':
     'Reached gate '+c.gate+' of '+total+'. '+margin(c.gap)+' there.';
   menu(digits(race.score),'pts',name+'   /   '+verdict,deck,'Race again',tag);
   function row(id,label,suns,streak,bonus,score){
    el(id).textContent=label;
    el(id+'-suns').textContent=String(suns);el(id+'-streak').textContent=String(streak);
    el(id+'-bonus').textContent='+'+bonus;el(id+'-total').textContent=digits(score)
   }
   row('you','You',race.collected,race.longest,c.bonus,c.score);
   row('rival',name,c.targetSuns,c.targetStreak,c.targetBonus,c.goal);
   announce(name+'. '+verdict+'. '+points(c.score)+'. '+deck)
  }
  repaint=()=>{
   const p=race.phase,running=p==='running',pause=p==='paused',loading=p==='loading';
   root.dataset.phase=p;root.classList.toggle('ll-hot',running);
   root.classList.toggle('ll-replay',!!playback);
   // Brief, already-warm asset handovers must not flash a loading card.
   if(loading&&race.destination>0&&!(handoff&&race.destination===handoff.leg)){screen='';return}
   el('drive').hidden=!running;el('scene').hidden=running;hud.hidden=!running;
   el('playing').hidden=!playback;elapsed=-1;
   el('rules').hidden=!!playback||p!=='ready'&&!pause;
   el('restart').hidden=!pause&&!(playback&&p==='error');el('go').hidden=loading;
   el('restart').textContent=playback?'End replay':'Retry';
   const pickupCity=handoff&&plan(handoff.leg).land.city;
   el('restart').setAttribute('aria-label',playback?'End replay':'Retry from '+(pickupCity||'Miami'));
   const over=p==='finished'||p==='dusk';
   const pitch=p==='ready'&&!opponent&&!!briefing;
   const back=pitch||!!opponent&&(over||pause||p==='ready'||p==='error');
   root.classList.toggle('ll-brief',pitch);
   root.classList.toggle('ll-compare',!!opponent&&over);
   const choosing=pitch&&briefing==='pickup';
   if(pitch&&briefing!=='race')el('rules').hidden=true;
   el('ending').hidden=!pitch||choosing;
   el('splice').hidden=!choosing;
   el('country').disabled=pending;
   root.classList.toggle('ll-picking',choosing);
   el('ability').hidden=S.era===4;
   el('power').textContent=S.era===3?'Sprint':'Boost';
   el('free').hidden=!!back;el('back').hidden=!back;
   el('film').hidden=p!=='ready'||!!opponent;
   el('film').disabled=el('go').disabled=pending;
   label('film',!pitch?'Film challenge':briefing==='race'?'Watch film run':'Race 6,525');
   el('result').hidden=!opponent||!over;
   el('chase').hidden=!(over&&matched||!pitch&&!playback&&!opponent&&(p==='ready'||over)&&
     bestRun&&bestRun.score===race.best);
   label('chase',matched?matched.kind==='film'?'Race 6,525':'Race this run':'Race my best');
   el('watch').hidden=!(over||p==='ready'&&recent&&!pitch&&!opponent);
   el('watch').setAttribute('aria-label',p==='ready'?'Replay last race':'Replay this race');
   el('open').hidden=!(p==='ready'&&!pitch&&!opponent||over||p==='mismatch');
   el('save').hidden=el('info').hidden=!over;
   el('info').open=false;
   if(over)el('tape').textContent=JSON.stringify(tape());
   const best=race.best?'Personal best   '+digits(race.best):'Each sun adds 1.2 seconds';
   if(choosing)menu('Your','ending','Last Light   /   Film challenge',
    'Keep the drive up to your chosen city. Play the rest and save your version as one continuous replay.',
    'Load this city','Unranked   ·   The film scored 6,525');
   else if(pitch)menu('6,525','pts','Last Light   /   Film challenge',
    briefing==='watch'?'Watch the original 34-sun drive from Miami to Shanghai, then try to outscore it.':
     'The film run caught 34 of 39 suns with 29 in a row. Compare points at every gate.',
    briefing==='watch'?'Watch film run':'Race 6,525','13 countries   ·   5 eras   ·   1:24.73');
   else if(p==='ready'&&handoff){
    const first=target(),lane=['Left','Middle','Right'][first.lane+1];
    const cue='First sun   ·   '+lane+(first.high?'   ·   Jump':'');
    const carried=handoff.leg?'The film brings '+digits(handoff.score)+' points. ':'';
    menu('Your','turn',pickupCity+'   /   '+rides[S.era].year+'   /   Unranked',
     carried+'Catch the last '+(total-handoff.leg*3)+' suns. Beat 6,525 or try another ending.',
     'Take over',cue)
   }
   else if(p==='ready'&&opponent)menu(digits(opponent.score),'pts','Last Light   /   '+rivalName(opponent.kind),
    'Compare points at every gate. Finish with daylight to earn a bonus.','Start challenge',best);
   else if(p==='ready')menu('Last','Light','Sundown Drive   /   World relay',
    'Catch 39 suns across 13 countries before dusk. You accelerate automatically.','Start relay',best);
   if(pause)menu('On','hold',(playback?'Replay   /   ':'')+S.land.city+'   /   '+rides[S.era].year,
    race.collected+' of 39 suns   ·   '+digits(race.score)+' points','Resume',playback?'Replay paused':
     handoff?'Unranked   ·   Retry from '+pickupCity:
     comparison?rivalName(comparison.kind)+'   ·   '+(comparison.gate?margin(comparison.gap):points(comparison.goal)):best);
   if(loading)menu('Last','Light','Sundown Drive   /   World relay',
    'Opening '+plan(race.destination).land.city+'…','','');
   if(p==='error')menu('Road','closed','Scenery unavailable',
    'Check the local game files and load '+plan(race.destination).land.city+' again.','Load again','Your time is frozen');
   if(p==='mismatch')menu('Replay','stopped','Recording mismatch',
    race.issue,'Relay menu','Your personal best is unchanged');
   if(p==='finished'||p==='dusk'){
    const won=p==='finished';
    const headline=won?(race.collected===total?'Perfect relay':'Daylight saved'):'Dusk caught you';
    const tag=race.record?(race.saved?'New personal best':'New session best'):best;
    if(comparison){
     results(handoff?'From '+pickupCity+'   ·   Unranked   ·   Full replay':tag);
     if(handoff)label('go','Retry')
    }
    else menu(digits(race.score),'pts',(playback?(playback.film?'Film run':'Replay')+'   /   ':'')+headline,
      race.collected+' of 39 suns   ·   '+race.longest+' in a row   ·   '+(race.leg+1)+'/13 countries',
      playback?'Relay menu':'Race again',playback?'Replay matched   ·   Personal best unchanged':tag)
   }
   soundIcon();screen=p;previous=null;parts=0;dirty=true
  };
  announce=text=>{el('status').textContent=text};
  signal=hit=>{if(hit&&sound.ready)sound.chime(false)};
  function depart(load){
   return Promise.resolve(load).then(ok=>!!ok&&!document.hidden&&!race.hold&&start())
  }
  function select(view){
   choice++;pending=false;briefing=view;repaint();
   el('go').focus?.({preventScroll:true})
  }
  async function launchFilm(action){
   if(pending||race.phase!=='ready'||!briefing)return false;
   const home=race,token=++choice;
   const index=route.findIndex(l=>l.id===el('country').value);
   if(action==='pickup'&&index<0)return false;
   pending=true;el('go').disabled=el('film').disabled=el('country').disabled=true;
   el('record').textContent='Checking the film run…';
   announce(el('record').textContent);
   try{
    sound.init();
    const t=await film();
    if(choice!==token||home!==race||race.phase!=='ready')return false;
    if(document.hidden){select(briefing);return false}
    pending=false;briefing='';
    if(action==='pickup')return fromFilm(t,index);
    if(action==='watch')return begin({record:t,cursor:0,film:true});
    return depart(begin(null,benchmark(t,'film')))
   }catch{
    if(choice===token&&home===race&&race.phase==='ready')
     warn('Could not verify the film run. Check the local game files or return to Relay menu.');
    return false
   }finally{
    if(choice===token)pending=el('go').disabled=el('film').disabled=el('country').disabled=false
   }
  }
  function retry(){
   if(waiting)return;
   if(race.phase==='error')return stage(race.destination);
   if(playback&&['paused','finished','dusk','mismatch'].includes(race.phase)){
    return prepare()
   }
   if(['paused','finished','dusk'].includes(race.phase)){
    sound.init();
    if(handoff)return fromFilm(filmTake,handoff.leg);
    return depart(begin(null,opponent))
   }
  }
  function warn(text){
   el('record').classList.add('ll-error');el('record').textContent=text;
   announce(text)
  }
  function watch(t){
   try{return play(t)}
   catch{warn('This file is not a valid Last Light relay.')}
  }
  el('file').addEventListener('change',async event=>{
   const f=event.target.files?.[0];
   if(!f||el('open').hidden||el('open').disabled)return;
   const menuRace=race,phaseAtOpen=race.phase,token=++choice;
   el('open').disabled=true;
   try{
    if(!f.size||f.size>FILE_LIMIT)return warn('Choose a relay JSON file up to 512 KB.');
    const text=await f.text();
    // The player may already have started, paused or completed a new race.
    if(token!==choice||race!==menuRace||race.phase!==phaseAtOpen)return;
    watch(JSON.parse(text.replace(/^\uFEFF/,'')))
   }catch{
    if(token===choice&&race===menuRace&&race.phase===phaseAtOpen)
     warn('Cannot read this file. Choose a saved Last Light relay.')
   }finally{
    el('open').disabled=false;event.target.value=''
   }
  });
  function act(cmd){
   if(cmd==='go'){
    if(pending)return;
    if(race.phase==='ready'&&briefing)return launchFilm(briefing);
    if(race.phase==='ready')start();
    else if(race.phase==='paused')input('resume');
    else return retry()
   }else if(cmd==='film'){
    if(pending||el('film').hidden)return;
    if(!briefing)return select('race');
    return launchFilm(briefing==='race'?'watch':'race')
   }else if(cmd==='ending'){
    if(!pending&&!el('ending').hidden)return select('pickup')
   }else if(cmd==='back'){
    if(el('back').hidden)return;
    if(briefing)return select('');
    choice++;return prepare()
   }else if(cmd==='chase'){
    if(el('chase').hidden)return;
    const load=challenge(matched?'replay':'best');
    if(!load)return warn('No matching run is available. Open a saved relay to race it.');
    sound.init();return depart(load)
   }else if(cmd==='open'){
    if(!el('open').hidden&&!el('open').disabled)el('file').click()
   }else if(cmd==='watch'){
    if(!el('watch').hidden)return watch(playback?.record||(handoff?tape():recent))
   }else if(cmd==='save'){
    const t=tape(),a=document.createElement('a');
    const url=URL.createObjectURL(new Blob([JSON.stringify(t)+'\n'],{type:'application/json'}));
    a.download='Last-Light-'+(handoff?'from-'+handoff.id+'-':'')+t.score+'-'+t.ticks+'.json';a.href=url;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),8000)
   }else if(cmd==='restart'){
    if(playback&&race.phase==='error')return prepare();
    return retry()
   }
   else if(cmd==='sound'){
    sound.muted=!sound.muted;
    if(!sound.muted)sound.init();
    sound.mix();soundIcon()
   }else input(cmd)
  }
  root.querySelectorAll('[data-ll]').forEach(b=>{
   const command=b.dataset.ll,move=['left','right','boost','jump'].includes(command);
   if(move)b.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();act(command)
   });
   b.addEventListener('click',e=>{if(!move||!e.detail)return act(command)})
  });
  function onKey(e){
   if(e.altKey||e.metaKey||e.ctrlKey||e.target===el('country'))return;
   if((e.code==='Enter'||e.code==='Space')&&e.target?.closest?.('button,a')&&
      !e.target.closest('[hidden]'))return;
   const cmd={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
    Space:'jump',ShiftLeft:'boost',ShiftRight:'boost',Enter:'go',
    Escape:race.phase==='ready'&&briefing?'back':race.phase==='paused'?'resume':'pause',
    KeyV:'sound',KeyR:'restart'}[e.code];
   if(!cmd)return;
   e.stopImmediatePropagation();e.preventDefault();
   if(!e.repeat)act(cmd)
  }
  window.addEventListener('keydown',onKey,true);
  function suspend(){
   if(pending)select(briefing);
   input('pause')
  }
  window.addEventListener('blur',suspend);
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)suspend();
   previous=null;parts=0
  });
  window.addEventListener('resize',resizeUI);
  function cycle(now){
   const ms=previous===null?0:Math.max(0,now-previous);previous=now;
   if(race.phase==='loading'&&race.destination>0&&screen===''){
    // A real stall shows the loading state, without charging for the wait.
    if(!frame)frame=now;
    if(now-frame>230){
     screen='loading';el('drive').hidden=hud.hidden=true;el('scene').hidden=false;
     el('rules').hidden=el('go').hidden=el('restart').hidden=true;
     el('watch').hidden=el('open').hidden=true;
     menu('Last','Light','Sundown Drive   /   World relay',
      'Opening '+plan(race.destination).land.city+'…','','Your time is frozen')
    }
   }else frame=0;
   if(race.phase==='running'&&!document.hidden){
    pace(ms);parts+=Math.min(ms,250)*HZ/1000;
    while(parts>=1&&race.phase==='running'){parts--;step()}
    if(race.phase==='running'){sound.tick(S,true);dirty=true}
   }
   if(dirty&&race.gates&&!['loading','error','mismatch'].includes(race.phase)){
    liveScenery(ms);
    if(race.phase==='running'){
     controls();ctx.clearRect(0,0,hud.width,hud.height);
     overlay(ctx,hud.width,hud.height,hud.width/innerWidth*48)
    }
    dirty=false
   }
   requestAnimationFrame(cycle)
  }
  app.classList.remove('loading');
  resizeUI();prepare();requestAnimationFrame(cycle)
 }
 return Object.freeze({active,mount,prepare,start,input,step,draw,overlay,route,tape,check,play,challenge,pickup,
  get handoff(){return handoff},
  get comparison(){return comparison},
  get watching(){return !!playback},
  get waiting(){return waiting},get state(){return race}})
})();
