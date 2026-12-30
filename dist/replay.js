'use strict';
// A take contains only accepted driving controls, an initial setup and replay checkpoints.
// Both the browser and the optional film renderer use this clock.

const DriveTake=(()=>{
 const HZ=60,MAX=HZ*120,held=['up','down','left','right','jump','boost','hand','trimLeft','trimRight'],
  actions=[...held,'lens','reset','vista','clear'];
 let mode='off',active=null,tick=0,position=0,clock=0,inside=false,limit=0,stamp=0,best=0,ghost=null;
 let lastTake=null,openedTake=null,priorAssist=true,previous='',ready=false;
 let playing=false,demo=null;
 // Only these bundled recordings can be selected by a link. Keep their inputs
 // on the same 60 Hz player and checkpoint path as a locally recorded take.
 const demos=[
  {id:'miami',place:'Miami',city:'us',year:2026,ticks:1440,trial:false,
   text:'Swap the chase camera for the cockpit and catch air by the bay.'},
  {id:'amboseli',place:'Amboseli',city:'ke',year:1895,ticks:1348,trial:false,
   text:'Ride out at a gallop, sprint and jump on Kilimanjaro Road.'},
  {id:'fuji',place:'Fuji',city:'jp',year:2026,ticks:708,trial:true,
   text:'Partial time trial · A fast start and a handbrake turn by the lake.'},
  {id:'at-the-wheel',place:'Film lap',city:'us',year:2026,ticks:5700,trial:true,
   text:'Miami · Watch all thirteen gates. The film used tap assistance and finished in 1:26.32.'}
 ];
 async function loadDemo(item){
  const response=await fetch('reels/'+item.id+'.json',{mode:'same-origin',credentials:'omit',redirect:'error'});
  if(!response.ok||Number(response.headers.get('Content-Length'))>128000)
   throw Error('Open the local game with its reels folder in place.');
  const text=await response.text();
  if(text.length>128000)throw Error('The demo file is too large.');
  const take=check(JSON.parse(text));
  if(take.preset!=='manual'||take.city!==item.city||take.year!==item.year||
     take.trial!==item.trial||take.ticks!==item.ticks||(item.id==='at-the-wheel'&&take.assist!==true))
   throw Error('This recording does not match the selected demo.');
  return take
 }
 const isLive=()=>mode==='armed'||mode==='recording';
 const enabled=()=>isLive()||mode==='replay'||mode==='loading';
 const findCity=code=>code==='mtl'&&typeof OldPort!=='undefined'?OldPort.land:lands.find(l=>l.id===code);
 const template=(preset='manual')=>({schema:'sundown.input/1',hz:HZ,city:S.land.harbour?'mtl':S.land.id,year:years[S.era],
   assist:S.assist!==false,trial:!!S.trial,preset,ticks:0,events:[],marks:[]});
 function check(t){
  const whole=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
  if(!t||t.schema!=='sundown.input/1'||t.hz!==HZ||!findCity(t.city)||!years.includes(t.year)||
   typeof t.assist!=='boolean'||typeof t.trial!=='boolean'||(t.trial&&t.year!==2026)||
   (Object.hasOwn(t,'turnRecovery')&&(t.turnRecovery!==1||!t.trial||!t.assist))||
   (!['manual','redline','gallop'].includes(t.preset))||t.preset!=='manual'&&
   (t.trial||cinemaRuns[t.preset].id!==t.city||years[cinemaRuns[t.preset].era]!==t.year)||
   !whole(t.ticks,2,MAX)||t.ticks%2||!Array.isArray(t.events)||t.events.length>2400||
   !Array.isArray(t.marks)||t.marks.length!==Math.ceil(t.ticks/HZ)||t.marks.some(x=>!whole(x,0,4294967295)))
   throw Error('Choose a complete 60 Hz Sundown Drive take of up to two minutes.');
  let prev=0;
  for(const row of t.events){
   if(!Array.isArray(row)||row.length!==3||!whole(row[0],prev,t.ticks-1)||
      !actions.includes(row[1])||!whole(row[2],0,1)||!held.includes(row[1])&&!row[2]||
      (row[1]==='trimLeft'||row[1]==='trimRight')&&(t.trial||t.year!==2026))
     throw Error('Unrecognized driving controls or timestamps.');
   prev=row[0]
  }
  return t
 }
 // Name the physical state, not the browser frame rate or the composition.
 // Quantize below a millimetre so libm rounding across engines is harmless.
 function checkpoint(s){
  let hash=2166136261;
  for(const v of [s.x,s.nz,s.speed,s.yaw,s.air,s.vy,s.stride,s.sprint,s.boost,s.rpm,s.gear,s.score,
   s.gate,s.distance,s.camYaw,s.time,s.finish,s.turnRate,s.drift,s.tyreTravel,s.course,s.kick,s.aim?.dir]){
   if(v!=null&&!Number.isFinite(v))throw Error('A physical value is undefined.');
   hash=Math.imul(hash^Math.round((v||0)*10000),16777619)
  }
  return hash>>>0
 }
 function action(name,down=true){
  if(inside||mode==='off'||mode==='review')return true;
  if(!isLive())return false;
  if(mode==='armed'&&(name==='clear'||!down))return true;
  const edge=actions.indexOf(name);
  if(edge<0)throw Error('Unknown control');
  if(edge<held.length&&!!keys[name]===!!down)return true;
  if(active.events.length>=2400){finish();return false}
  active.events.push([tick,name,down?1:0]);
  if(mode==='armed')mode='recording';
  return true
 }
 function dispatch(name,down){
  if(!actions.includes(name))throw Error('Unknown control');
  inside=true;
  try{
   if(name==='reset')recover();
   else if(name==='lens')switchLens();
   else if(name==='vista')changeVista();
   else if(name==='clear')clearInput();
   else press(name,!!down)
  }finally{inside=false}
 }
 function rewind(t){
  inside=true;
  try{
   if(panel.open)closeMenu();
   clearInput();stopView=null;S.film=false;S.transition=null;
   S.time=0;S.assist=t.assist;
   const land=findCity(t.city),era=years.indexOf(t.year);
   Arcade.reset(S,t.trial,land,era);
   if(typeof Chronicle!=='undefined')Chronicle.arrive(S,t.year,true);
   // Unmarked trial files retain the controller that wrote their checks.
   // A zero-tick setup is the director staging a new take.
   S.turnRecovery=!!t.trial&&(t.turnRecovery===1||t.ticks===0);
   S.running=true;S.primed=false;S.announced=S.arrival=0;S.painted=false;
   Night.roadster=!!land.harbour&&era===1;Night.driverClose=Night.hood=Night.tracking=false;Night.orbit=0;
   Night.resetCamera?.();Night.shot=null;
   if(t.preset!=='manual')beginRun();
   fadeTime=0;still=null;
   app.classList.remove('cinema','onFoot');$('lanes').hidden=true;
   updateHud()
  }finally{inside=false}
 }
 function replayTick(t,index,cursor){
  const events=t.events;
  while(cursor<events.length&&events[cursor][0]===index){
   const e=events[cursor++];dispatch(e[1],e[2])
  }
  simulate(1/HZ);
  const n=index+1;
  if(n%HZ===0||n===t.ticks){
   if(t.marks[Math.floor(index/HZ)]!==checkpoint(S))
    throw Error('Replay diverged at tick '+n+'. Keep the game version that made this take.')
  }
  return cursor
 }
 function step(){
  if(mode==='replay'){position=replayTick(active,tick,position)}
  else if(mode==='recording'){
   simulate(1/HZ);
   if((tick+1)%HZ===0)active.marks.push(checkpoint(S));
   if(tick%2===1)stamp=checkpoint(S)
  }else return;
  best=Math.max(best,S.speed);
  tick++;
  if(tick>=limit)finish()
 }
 function advance(dt){
  if(!enabled())return false;
  if(mode==='armed'||mode==='loading'){clock=0;return true}
  clock+=Math.min(dt,.25);
  try{
   while(clock+1e-10>=1/HZ&&enabled()){
    clock-=1/HZ;step()
   }
  }catch(err){finish(err.message)}
  if(!enabled())return true;
  const status=mode==='replay'?'PLAY':mode==='armed'?'READY':'REC';
  const label=status+'   '+(tick/HZ).toFixed(1)+' / '+Number((limit/HZ).toFixed(1))+' s';
  if(label!==previous){previous=label;$('recordStop').textContent=label+'   ■'}
  return true
 }
 function finish(problem){
  if(!enabled())return;
  const played=playing;
  if(!played&&!problem&&tick>=2){
   active.ticks=tick-tick%2;
   active.events=active.events.filter(e=>e[0]<active.ticks);
   if(active.ticks%HZ)active.marks.push(stamp);
   lastTake=check(active)
  }
  const interrupted=played&&tick<limit;
  mode='review';app.classList.remove('taking','watching');
  S.assist=priorAssist;S.turnRecovery=!!S.trial;
  clearInput();
  review(problem||'',played&&!interrupted,interrupted,played?active:lastTake,demo,
   !problem&&active?.trial&&tick>1&&typeof lapCard==='function'?lapCard():'');
 }
 // While a take is running only accepted driving events affect its trajectory.
 // Blurring releases controls. The original radio and FX controls remain local.
 function key(e){
  if(!enabled())return false;
  if(e.altKey||e.ctrlKey||e.metaKey)return true;
  if(e.code==='Escape'||e.code==='KeyP'){
   if(!e.repeat){e.preventDefault();finish()}return true
  }
  if(e.code==='KeyV'||e.code==='KeyN')return false;
  if(mode==='replay'||mode==='loading')return true;
  return !(Object.hasOwn(dirs,e.code)||Object.hasOwn(queueKeys,e.code)||['KeyG','KeyH','KeyQ'].includes(e.code))
 }
 const seconds=t=>(t.ticks/HZ).toFixed(2);
 const nameOf=t=>findCity(t.city).city+'  ·  '+t.year;
 const intro='<p class="help">Record up to two minutes of controls on this device. Replay the drive here or save it for the film renderer.</p>';
 const demoPanel='<section class="take-demos" id="takeDemos" aria-label="Watch demo">'+
   '<div class="demo-head"><strong>Watch demo</strong><div role="group" aria-label="Demo location">'+
   demos.map(d=>'<button id="demo-'+d.id+'" type="button">'+d.place+'</button>').join('')+
   '</div></div><div class="demo-info"><div aria-live="polite"><b id="demoRide"></b><p id="demoText"></p></div>'+
   '<button id="watchDemo"><svg aria-hidden="true"><use href="#play"/></svg><span id="demoPlay"></span></button></div></section>';
 function bindDemos(preferred){
  function select(item){
   for(const d of demos)$('demo-'+d.id).setAttribute('aria-pressed',String(item===d));
   $('takeDemos').dataset.demo=item.id;
   $('demoRide').textContent=item.year+' '+rides[years.indexOf(item.year)].name+' · '+(item.ticks/HZ).toFixed(1)+' s';
   $('demoText').textContent=item.text;
   $('demoPlay').textContent=item.id==='at-the-wheel'?'Watch film lap':'Watch '+item.place;
   $('watchDemo').onclick=()=>begin(null,item.ticks,true,item)
  }
  for(const d of demos)$('demo-'+d.id).onclick=()=>select(d);
  select(preferred||(S.trial&&S.land.id==='us'?demos.find(d=>d.id==='at-the-wheel'):demos[0]))
 }
 const loadMarkup='<div class="load-drive"><label for="openTake">Open a saved take</label><input type="file" id="openTake" accept=".json,application/json"></div><p id="takeNote" aria-live="polite"></p>';
 function bindOpen(){
  const picker=$('openTake');
  let serial=0;
  picker.onchange=async e=>{
   const id=++serial,f=e.target.files[0];if(!f)return;
   const current=()=>serial===id&&panel.open&&$('openTake')===picker;
   try{
    if(f.size>128000)throw Error('The input file is too large.');
    const t=check(JSON.parse(await f.text()));
    if(current()){openedTake=t;review('',false,false,t)}
   }catch(e){
    const note=current()&&$('takeNote');
    if(note)note.textContent=e instanceof SyntaxError?'Select a JSON file saved by Drive recorder.':e.message
   }finally{if(current())picker.value=''}
  }
 }
 function choose(feature){
  if(!S.free||pending||photoMode||stopView||enabled())return;
  const preferred=demos.find(d=>d.id===feature),recent=lastTake||openedTake;
  const def=S.trial?'trial':firstRun&&firstRun.id===S.land.id&&firstRun.era===S.era&&!S.trial?requestedRun:'manual';
  const locations=(typeof OldPort==='undefined'?lands:lands.concat(OldPort.land)).map(l=>'<option value="'+(l.harbour?'mtl':l.id)+'"'+(l===S.land?' selected':'')+'>'+l.city+' · '+l.nation+'</option>').join('');
  const vehicles=chronology.map(i=>'<option value="'+years[i]+'"'+(i===S.era?' selected':'')+'>'+years[i]+' · '+rides[i].name+'</option>').join('');
  const options=[['manual','You drive'],['trial','Time trial · V8 GT'],['redline','Redline · London'],['gallop','Full Gallop · Amboseli']];
  const runs=options.map(([id,n])=>'<option value="'+id+'"'+(def===id?' selected':'')+'>'+n+'</option>').join('');
  let html=intro+'<div class="take-grid"><label>Opening<select id="preset">'+runs+'</select></label><label>Seconds<select id="duration">'+[15,30,60,120].map(n=>'<option'+(n===(def==='trial'?120:30)?' selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Place<select id="takeCity">'+locations+'</select></label><label>Ride<select id="takeYear">'+vehicles+'</select></label></div>';
  html+='<p class="help">Your first control starts the clock. Steer with the arrows. H changes view, G cycles camera moves, Q resets. Press P or tap the timer to finish. Cinema runs start moving on their own.</p>';
  html+='<p id="trialAdvice" class="help" hidden>Tap to turn is '+(S.assist===false?'off. Steer with the arrows.':'on. Tap the turn cue or press J for left and K for right.')+' Choose 120 seconds for a full attempt.</p>';
  html+='<button id="roll" class="primary full">Record a drive</button>';
  if(recent)html+='<button id="recent" class="glass full">'+(lastTake?'Last take':'Opened take')+' · '+nameOf(recent)+'</button>';
  if(lastTake)html+='<p class="sub take-reminder">Save your take before recording another. Watching a demo keeps it here.</p>';
  html+=loadMarkup;
  html=preferred?demoPanel+html:html+demoPanel;
  if(!menu('take','Drive recorder',html))return;
  function select(){
   const r=cinemaRuns[$('preset').value],trial=$('preset').value==='trial';
   $('trialAdvice').hidden=!trial;
   $('takeCity').disabled=!!r;$('takeYear').disabled=!!r||trial;
   if(trial)$('takeYear').value=2026;
   if(r){$('takeCity').value=r.id;$('takeYear').value=years[r.era]}
  }
  // Suggest enough time for a whole lap. Preserve a deliberate shorter excerpt.
  let suggested=def==='trial'?120:30;
  $('duration').onchange=()=>{suggested=null};
  $('preset').onchange=()=>{
   select();
   if(suggested!==null&&Number($('duration').value)===suggested){
    suggested=$('preset').value==='trial'?120:30;
    $('duration').value=String(suggested)
   }
  };
  select();
  if(recent)$('recent').onclick=()=>review('',false,false,recent);
  $('roll').onclick=()=>{
   const kind=$('preset').value,t=template(kind==='trial'?'manual':kind);
   t.city=$('takeCity').value;t.year=+$('takeYear').value;t.trial=kind==='trial';
   if(t.trial&&t.assist)t.turnRecovery=1;
   begin(t,+$('duration').value*HZ,false);
  };
  bindOpen();bindDemos(preferred)
 }
 function review(error,watched,interrupted=false,t=lastTake,item=null,splitTable=''){
  const s=error?'Replay stopped':interrupted?'Playback stopped':!t?'Ready to record':watched?'Replay verified':t===openedTake?'Opened take':'Your take';
  const report=(t?'<p class="sub">'+(item?'Demo · ':'')+nameOf(t)+' &nbsp; / &nbsp; '+seconds(t)+' s &nbsp; / &nbsp; '+t.events.length+' inputs</p>':'')+
   '<p class="help">'+(watched?t.marks.length+' physics checks matched during playback. ':'')+
   (item?item.text:t?'Save a local JSON file before leaving. It includes the location, vehicle, controls and a check for each second of motion.':'')+'</p>';
  let html=report+splitTable+'<p id="takeIssue" role="status"></p>';
  if(t||item)html+='<div class="opts"><button id="playTake">Replay</button>'+
   (item?'<button id="otherDemo">Watch another</button>':'<button id="saveTake">Save take ↓</button>')+'</div>';
  if(t)html+='<details><summary>Show input record</summary><pre tabindex="0" id="takeCode"></pre></details>';
  if(lastTake&&t!==lastTake)html+='<button id="recent" class="glass full">Your take · '+nameOf(lastTake)+'</button>';
  html+='<button class="primary full" id="againTake">'+(item?'Drive recorder':'Record another')+'</button><button class="glass full" id="returnTake">Back to free drive</button>';
  if(!menu('take',s,html))return;
  $('takeIssue').textContent=error;
  if(t)$('takeCode').textContent=JSON.stringify(t);
  if(t||item)$('playTake').onclick=()=>begin(t,t?.ticks??item.ticks,true,item);
  if(item)$('otherDemo').onclick=()=>choose(item.id);
  if(lastTake&&t!==lastTake)$('recent').onclick=()=>review('',false);
  if(t&&!item){
   $('saveTake').onclick=()=>{
    const a=document.createElement('a');
    const blob=new Blob([JSON.stringify(t)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    a.download='Sundown-'+t.city+'-'+t.year+'-'+t.marks.at(-1)+'.json';a.href=url;
    a.click();setTimeout(()=>URL.revokeObjectURL(url),8000)
   }
  }
  $('againTake').onclick=choose;
  $('returnTake').onclick=()=>{mode='off';closeMenu();if(!S.running)start();else updateHud()}
 }
 async function begin(t,n,play,item=null){
  if(enabled())return;
  priorAssist=S.assist!==false;
  closeMenu();sound.init();mode='loading';app.classList.add('taking');
  playing=play;demo=item;
  active=t;limit=n;clock=tick=position=best=stamp=0;previous='';
  $('recordStop').textContent='Loading…';
  const work=ghost={};
  try{
   if(item&&!t){
    t=await loadDemo(item);
    if(!enabled()||work!==ghost)return;
    active=t
   }
   const land=findCity(t.city),era=years.indexOf(t.year);
   const assets=cityAssets(land,era).map(load);
   await Promise.all(assets);
   if(!enabled()||work!==ghost)return;
   rewind(t);
   sound.paused=false;sound.mix();
   if(sound.index===4)sound.tune(4,S.era,true);
   if(sound.pendingAudio)await Promise.race([Promise.resolve(sound.pendingAudio).catch(()=>{}),
    new Promise(ok=>setTimeout(ok,1800))]);
   if(!enabled()||work!==ghost)return;
   app.classList.toggle('watching',play);last=performance.now();
   mode=play?'replay':t.preset==='manual'?'armed':'recording';
   $('recordStop').textContent=(play?'PLAY':mode==='armed'?(t.year===1895?'READY · Press pace':'READY · Press gas'):'REC')+'   ■';
   notify(item?item.place+' demo · P to stop':play?'Replaying your drive':mode==='armed'?(t.year===1895?'Pace to start · P to finish':'Gas to start · P to finish'):'Take over any time · P to finish',2400)
  }catch(e){if(work===ghost&&enabled())finish('Cannot load this drive. '+e.message)}
 }
 function mount(){
  if(ready||!$('recordDrive'))return;
  ready=true;$('recordDrive').onclick=choose;$('recordStop').onclick=()=>finish();
  $('angleButton').onclick=changeVista;
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&enabled())finish()});
  const params=new URLSearchParams(location.search);
  if(S.free&&params.get('record')==='1')choose(params.get('take'))
 }
 return {check,template,checkpoint,rewind,dispatch,replayTick,action,advance,key,mount,choose,enabled,
  // Replay physics borrows the driver's settings. Saving sound must keep the viewer's preference.
  get applying(){return inside},
  get localAssist(){return enabled()?priorAssist:S.assist!==false},
  get watching(){return mode==='replay'||mode==='loading'}}
})();
