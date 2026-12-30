'use strict';
const S={night:typeof Night!=='undefined',stream:0,film:false,follow:0,timeline:true,transition:null,gait:0,land:lands[0],era:0,time:0,z:0,tire:0,speed:0,steer:0,braking:false,running:false,cruise:true,tour:true,length:1800};
const keys={},app=$('app'),panel=$('panel'),pane=$('pane');
let quayRide=null,ridingRoute=false,pendingRide=null;
const queueKeys={KeyJ:'left',KeyK:'right'};
let seen=new Set(),timer,photoMode=false,noCar=false,pending=false;
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
try{
 const pref=JSON.parse(localStorage.getItem('sun.drive1')||'{}');
 seen=new Set(pref.seen||[]);S.tour=pref.tour??true;S.timeline=pref.timeline??true;S.stops=!!pref.stops;S.assist=pref.assist!==false;
 for(let k of ['index','volume','fx','muted','cinema'])if(pref[k]!=null)sound[k]=pref[k]
 if(!pref.hasEraRadio&&sound.index!==3)sound.index=4;
}catch(e){}
if(typeof Night!=='undefined')try{Night.detail=localStorage.getItem('sun.light8')!=='low'}catch(e){}
const scenic=typeof Tour!=='undefined'&&typeof Night!=='undefined';
if(S.night){S.era=1;S.length=rides[1].leg}
const frameProbe=typeof location!=='undefined'&&new URLSearchParams(location.search).get('meter')==='1';
const streetSurvey=typeof RunStats!=='undefined'&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('meter')==='survey'?RunStats.meter():null;
const destination=typeof location!=='undefined'?new URLSearchParams(location.search).get('scene'):'';
// A cinema run is a short sequence of ordinary driver inputs. The driver
// can take over at any instant, with no scene reload or change of physics.
const cinemaRuns={
 redline:{id:'uk',era:1,name:'Redline',button:'Play Redline',place:'London · V8 GT'},
 gallop:{id:'ke',era:3,name:'Full Gallop',button:'Ride out',place:'Amboseli · 1895'}
};
const requestedRun=typeof location==='undefined'?'':new URLSearchParams(location.search).get('run');
const firstRun=Object.hasOwn(cinemaRuns,requestedRun)?cinemaRuns[requestedRun]:null;
const portRequest=scenic&&!firstRun&&typeof OldPort!=='undefined'&&typeof location!=='undefined'&&
 (destination==='oldport'||['montreal','mtl'].includes(new URLSearchParams(location.search).get('drive')));
const premiere=destination==='oldport'?3:destination==='chess'?1:['cafe','bayfront','proposal','biscayne'].indexOf(destination);
if(scenic){S.night=false;S.land=lands[premiere>=0?0:1];S.origin=0}
if(scenic&&premiere>=0){
 const year=new URLSearchParams(location.search).get('year');
 const era=rides.findIndex(r=>String(r.year)===year);
 if(era>=0){S.era=era;S.length=rides[era].leg}
}
function cityAssets(L,era=1){
 const sheet=Arcade.profiles[L.id][10];
 return [...new Set([backdrop(L,era),'map-'+L.id,foliage[L.kind]||'palm',rides[era].asset,...lifeAssets(era),...materials,
  ...(era===1&&(Night.roadster||L.harbour)?['emerald']:[]),
  ...(L.harbour?['oldportcraft']:[]),
  ...(sheet<0?['strand','strandrise','leaf-3']:['regions'+sheet,'reverse'+sheet]),
  ...(era>=3?['oldstreet']:['cornerlife','streetacts'])])]
}
if(typeof location!=='undefined'&&scenic&&(premiere<0||portRequest)&&destination!=='tour'&&typeof Arcade!=='undefined'){
 const url=new URLSearchParams(location.search);
 const country=portRequest?OldPort.land:lands.find(l=>l.id===(firstRun?.id||url.get('drive')))||lands[1];
 const era=rides.findIndex(r=>String(r.year)===url.get('year'));
 const previewRide=['clocktower','four-turns'].includes(url.get('watch'));
 let d;
 if(portRequest){
  try{d=Almanac.date(previewRide?2026:Chronicle.yearChoice(url.get('date')||(era>=0?years[era]:null)))}
  catch{d=Almanac.date(2026)}
 }
 Arcade.reset(S,destination==='trial',country,firstRun?.era??(d?Almanac.era(+d.slice(0,4)):era<0?1:era));
 if(d)Chronicle.arrive(S,S.trial?years[S.era]:d,!!(S.trial||streetSurvey||previewRide||url.has('date')));
 Night.budget=818000;
 Night.roadster=S.era===1&&!firstRun&&(url.get('camera')==='roadster'||portRequest);
 if(!firstRun&&S.era===1&&['low','passenger','director'].includes(url.get('camera')))S.vista=url.get('camera');
 Night.tracking=url.get('camera')==='film';
 Night.driverClose=S.era===1&&!firstRun&&url.get('camera')==='driver';
 Night.hood=Night.driverClose||S.era===1&&!firstRun&&url.get('camera')==='hood'
}
function exitGrid(){
 if(!S.free)return;
 if(S.land.harbour){if(S.tripod)Tripod.leave(true);Chronicle.store();if(typeof PortWarm!=='undefined')PortWarm.cancel();S.history=null;S.parked=S.stopping=false;Night.roadster=false}
 if(typeof Vistas!=='undefined')Vistas.clear(S);
 if(S.land.harbour)S.land=lands[S.land.i];
 Arcade.clear(S); S.free=S.trial=false;S.tire=S.priorTire=S.steer=S.follow=S.z=S.origin=S.announced=S.arrival=0;
 S.length=rides[S.era].leg; S.speed=min(S.speed,rides[S.era].cruise);Night.tracking=false;S.cruise=true;Night.rig.at=null;Night.orbit=Night.dive=Night.slip=0;
}
function launch(){
 if(!S.trial)S.velocity=S.speed=S.era===3?8:S.era===4?14:22;
 S.launch=0;
}
function beginRun(){
 const ride=S.era===3;
 S.opening={t:0,gas:false,activated:false,leap:false};
 S.x=ride?325.7:321.8;S.time=ride?3:2;
 S.speed=S.velocity=ride?4:18;
 S.cruise=false;Night.hood=false;Night.tracking=false;
 Night.rig.at=null;Night.orbit=0;
 sound.cinema=true;
 if(sound.index!==3&&sound.index!==4){sound.index=4;sound.tune(4,S.era,true)}
}
function runInput(dt){
 const seq=S.opening,ride=S.era===3;
 if(seq.waiting){
  seq.wait+=dt;
  if(seq.wait<3){S.time-=dt;return}
  seq.waiting=false;cueRun()
 }
 seq.t+=dt;
 const t=seq.t;
 if(!seq.activated&&t>=(ride?4.0:2.55)){
  seq.activated=true;Arcade.power(S)
 }
 if(!seq.leap&&ride&&t>=6.85){
  seq.leap=true;Arcade.lift(S)
 }
 // End on a moving handover. Stop short of the waterfront turn.
 seq.gas=t<(ride?8.25:6.35);
 const brake=!ride&&t>=7.4&&S.speed>65;
 const holdUp=keys.up,holdDown=keys.down;
 keys.up=seq.gas;keys.down=brake;
 try{Arcade.motion(S,dt)}finally{keys.up=holdUp;keys.down=holdDown}
 if(ride?t>10.7:t>8&&!brake){
  S.opening=null;
  notify(ride?'Your ride · Hold Pace to keep going':'Your drive · Hold Gas to keep going',1800)
 }
}
function cueRun(){
 const seq=S.opening;
 if(seq&&sound.pendingAudio&&seq.waiting===undefined){
  // A press remains live even while fetching the dry layers. The time
  // limit keeps free drive accessible on low bandwidth or audio failure.
  seq.waiting=true;seq.wait=0;
  const settle=()=>{if(S.opening===seq&&seq.waiting){seq.waiting=false;cueRun()}};
  Promise.allSettled([sound.pendingAudio,...cityAssets(S.land,S.era).map(load)]).then(settle);
  return
 }
 notify((S.era===3?'Full Gallop':'Redline')+' · Steer or brake to take over',2050)
}
function chooseRun(route){
 return enterCity(false,lands.find(l=>l.id===route.id),route.era,true)
}
async function enterCity(race=false,L=S.land,era=S.era,run=false){
 if(pending||S.transition||stopView||photoMode)return;
 if(panel.open)closeMenu();
 pending=true;sound.init();clearInput();cinema(false);
 try{
  if(race)era=1;
  const needed=cityAssets(L,era);
  if(needed.some(k=>!images[k])){
   notify('Loading '+L.city+'…',5500);
   await Promise.all(needed.map(load))
  }
  cut(.6);Arcade.reset(S,race,L,era);Night.roadster=!!L.harbour&&era===1;Night.driverClose=false;S.running=true;S.primed=false;Night.hood=false;launch();if(typeof Chronicle!=='undefined')Chronicle.arrive(S,years[era],!!(race||streetSurvey));
  if(run)beginRun();
  $('lanes').hidden=true;
  visit();updateHud();sound.mix();if(sound.index===4)sound.tune(4,era,true);
  if(run)cueRun();
  else if(race&&S.assist!==false)notify(trialHint(),2800);
  else notify(race?'Hit the gas to start the clock':L.city+' · '+years[era]+' · Free drive',1750)
 }catch(e){console.error(e);notify('Couldn’t open '+L.city+' · Try again')}finally{pending=false}
}
function recover(){
 if(!S.free||!S.running)return;
 if(typeof DriveTake!=='undefined'&&!DriveTake.action('reset'))return;
 closeMenu();Arcade.recovery(S);updateHud()
}
// The elapsed clock remains in seconds. Compare the two displayed centiseconds,
// so that identical clocks cannot show a contradictory positive or negative gap.
function filmTarget(){
 return S.free&&S.era===1&&S.land.id==='us'&&Arcade.filmLap
}
function splitGap(i){
 return Math.round(S.splits[i]*100)-Math.round(Arcade.filmLap[i]*100/60)
}
function gapWords(n){
 return n===0?'Level with film':(Math.abs(n)/100).toFixed(2)+' s '+(n<0?'ahead':'behind')
}
function trialReadout(){
 const el=$('splitFlash'),last=S.splits?.length-1;
 const timed=S.trial||S.finish&&S.time<S.lastGate?.until;
 const show=!!(S.free&&S.running&&timed&&last>=0&&S.lastGate?.gate===last&&
  S.time<S.lastGate.until&&!(typeof DriveTake!=='undefined'&&DriveTake.watching));
 if(el.hidden!==!show)el.hidden=!show;
 if(!show)return;
 const hasTarget=filmTarget(),delta=hasTarget?splitGap(last):0;
 const msg='Gate '+(last+1)+'  /  '+(hasTarget?gapWords(delta):Arcade.timeText(S.splits[last]))+
  (S.finish?'  ·  Pause for splits':'');
 if(el.textContent!==msg){
  el.textContent=msg;el.classList.toggle('behind',delta>0)
 }
}
function lapCard(){
 if(!S.free||!S.splits?.length)return '';
 const target=filmTarget(),n=S.splits.length,end=!!S.finish&&n===13;
 const replay=!!S.trialReplay;
 const label=replay?'Playback · Unranked':end?'Finish':'On course';
 const at=Arcade.timeText(S.splits[n-1]);
 const mark=target?splitGap(n-1):0;
 const unit=target?' · '+gapWords(mark):'';
 const rows=S.splits.map((seconds,i)=>{
  const d=target?splitGap(i):0;
  const gap=d===0?'Even':(d<0?'−':'+')+(Math.abs(d)/100).toFixed(2);
  return '<tr><th scope="row">'+(i+1)+'</th><td>'+Arcade.timeText(seconds)+'</td>'+
   (target?'<td>'+Arcade.timeText(target[i]/60)+'</td><td class="'+(d>0?'behind':'')+'">'+gap+'</td>':'')+'</tr>'
 }).join('');
 let insight='';
 if(target&&n>=2&&!replay){
  // A sector starts at the previous gate. Only call out time actually lost.
  let lost=0,gate=0;
  for(let i=0;i<n;i++){
   const loss=splitGap(i)-(i===0?0:splitGap(i-1));
   if(loss>lost){lost=loss;gate=i+1}
  }
  if(lost>0)insight='<p>Largest loss · '+(gate===1?'Launch':'Gate '+(gate-1))+' to '+gate+
   ' · '+(lost/100).toFixed(2)+' s</p>'
 }
 return '<section class="lapCard" aria-label="Gate times"><span>'+label+' &nbsp; / &nbsp; '+n+' of 13'+
  (end?' &nbsp; / &nbsp; '+S.finishPoints+' pts':'')+'</span><strong>'+at+'<small>'+unit+'</small></strong>'+
  '<details><summary>Gate times'+(target?' vs film':'')+'</summary>'+insight+'<table><thead><tr><th>Gate</th>'+
  '<th>'+(replay?'Replay':'Lap')+'</th>'+(target?'<th>Film</th><th>Gap (s)</th>':'')+'</tr></thead><tbody>'+
  rows+'</tbody></table></details></section>'
}
function cityPause(map=false){
 let name=map?S.land.city+' streets':S.trial?'Time trial':S.finish?'Lap result':S.running?'Drive paused':'How to drive';
 let best=S.best?'Personal best  ·  '+Arcade.timeText(S.best):'13 gates  ·  1 lap';
 let intro=map?'<canvas id="streetChart" width="432" height="432" aria-label="District street map"></canvas><p class="help">Teal arrows mark ramps. Approach from behind the arrow at speed. The gold line shows the time trial route during a lap.</p>':'<p class="help"><b>Free drive</b> · Explore the streets and turn at open crossings. Hold Gas to accelerate. Tap an arrow for the next corner or hold it to steer freely. Hold Brake after stopping to reverse. Hit the glowing ramps for longer jumps.</p><p class="help"><b>Keyboard</b> · WASD or arrows to drive, Space to jump, Shift to boost, X to drift and Q to reset. H changes camera. Z switches the GT cockpit framing. G cycles cinematic angles. N switches between Original and Cinema sound. Tap the road to hide the dashboard. Drag the view to look around. Drag in first person to look out the side windows. Esc pauses.</p>';
 const detail=!map&&S.era===1&&!S.trial&&!S.finish&&Night.hood&&S.running&&!(typeof DriveTake!=='undefined'&&DriveTake.enabled());
 if(!map&&!S.trial&&!S.finish&&S.era===1)intro+='<p class="help"><b>Small corrections.</b> Hold comma to ease left or period to ease right on a straight. Release to straighten. Use the arrows for a full turn.</p>';
 if(S.history&&!map&&!S.trial&&!S.finish)intro+='<p class="help"><b>Along the river.</b> Through time (Y) opens the calendar. Start with Two coffees. Use J to see the sketch at the café. Park (I) and set up the tripod (U), or visit a scene (L). Keep a view with K. Choose another date and compare the photograph in your album.</p>';
 if(detail)intro+='<div class="opts"><button id="detailLens">'+icon('windshield')+(Night.driverClose?'Road view':'Driver close-up')+' (Z)</button></div>';
 if(!map&&S.era===3)intro='<p class="help"><b>Horseback</b> · Hold Pace or ↑ to move from walk to trot, canter and gallop. Tap Sprint or Shift for a burst of speed. Jump with Space. Tap an arrow to turn, or hold to steer. Hold Slow to stop and back up. Press H to follow the rider, or G for an external tracking shot.</p>';
 if(!map&&S.trial)intro='<p class="help"><b>13 gates</b>'+(filmTarget()?' · Film '+Arcade.timeText(Arcade.filmLap.at(-1)/60):'')+
  ' · Follow the gold line. Slow early, release the brake, then tap the highlighted direction. With Tap to turn on, J queues left and K queues right. Hold an arrow to steer freely.</p>'+
  '<p class="help">Q returns you to the last gate while the timer runs. Retry starts over. Space jumps, Shift boosts, H changes the camera.</p>';
 if(!map&&(S.trial||S.finish))intro=lapCard()+(S.finish?'<p class="help">Continue driving to explore, or choose Retry for a fresh lap.</p>':intro);
 if(!menu('pause',name,'<p class="sub">'+Arcade.district(S)+(S.finish?'':' · '+S.score+' pts')+' &nbsp; / &nbsp; '+best+'</p>'+intro+
 '<section class="runs"><strong>Cinema runs</strong><span class="sub">Take over any time</span><div class="opts">'+Object.entries(cinemaRuns).map(([key,run])=>'<button id="run-'+key+'"><b>'+run.name+'</b><span>'+run.place+'</span></button>').join('')+'</div></section>'+
 '<div class="opts"><button id="raceNow">'+icon('time')+(S.trial||S.finish?'Retry':S.era===1?'Time trial':'V8 trial')+'</button><button id="resetNow">'+icon('wheel')+(S.trial?'Free drive':S.era===3?'Reset ride':'Reset car')+'</button><button id="toMap">'+icon('map')+'Places</button></div>'+
 '<div class="opts"><button id="toPhoto">'+icon('camera')+'Photo</button><button id="filmAgain">'+icon('film')+'Film ride</button><button id="gridMap">'+icon(map?'wheel':'map')+(map?'Controls':'City map')+'</button></div>'+
 '<div class="opts featureOptions"><button id="rollMenu">'+icon('camera')+'Record a drive</button><a href="?scene=relay">Last Light relay</a></div>'+
 `<button class="toggle" id="easy"><i></i>Tap to turn at the next street</button>`+streetPreview.panel()+'<p class="help">Each district is an imagined drive inspired by the real place. Free drive works in every era. Time trials use the 2026 GT and save a separate best time for each country. Film ride follows the scenic route.</p><button class="primary full" id="resume">'+icon('play')+(S.running?'Resume drive':S.trial?'Start trial':'Start driving')+'</button>'))return;
 if(detail)$('detailLens').onclick=()=>{closeMenu();detailLens()};
 for(const [key,route] of Object.entries(cinemaRuns))$('run-'+key).onclick=()=>chooseRun(route);
 if(typeof DriveTake!=='undefined')$('rollMenu').onclick=DriveTake.choose;
 const easy=()=>{$('easy').classList.toggle('active',S.assist!==false);$('easy').setAttribute('aria-pressed',S.assist!==false)};
 streetPreview.bind();
 easy();$('easy').onclick=()=>{S.assist=S.assist===false;S.aim=null;save();easy()};
 if(map)Arcade.drawMap($('streetChart').getContext('2d'),S,true);
 $('raceNow').onclick=()=>enterCity(true);$('resetNow').onclick=()=>S.trial||!S.running?enterCity():recover();
 $('gridMap').onclick=()=>cityPause(!map);$('filmAgain').onclick=filmRide;
 $('resume').onclick=()=>{closeMenu();start()};$('toMap').onclick=travel;$('toPhoto').onclick=()=>{closeMenu();photo()}
}
function trialHint(){
 return matchMedia('(pointer:coarse)').matches?'Hold Gas · Tap the lit turn cue':'Hold ↑ · J queues left · K queues right'
}
function canQueue(){
 return S.free&&S.trial&&S.running&&S.started&&S.era===1&&S.assist!==false&&
  !S.aim&&!S.reverse&&!keys.left&&!keys.right&&!keys.trimLeft&&!keys.trimRight&&!keys.down&&!keys.hand&&
  !S.lastLight&&!S.transition&&!S.film&&!pending&&!panel.open&&!photoMode&&!stopView&&!document.hidden&&
  (typeof DriveTake==='undefined'||!DriveTake.watching)
}
function offeredTurn(){
 if(!canQueue())return '';
 const dir=Arcade.trialTurn(S);
 return dir<0?'left':dir>0?'right':S.turnRecovery&&S.missedTurnUntil>S.timer?'recover':''
}
function queueStreet(direction){
 if(!canQueue())return;
 // Two ordinary edges on one simulation tick keep the existing take format.
 // A late keyup or pointer release can never turn this into held steering.
 press(direction,true);press(direction,false);drivingHud()
}
const turnCue=$('raceCue');
function chooseTurn(){
 // Recheck the approach in case the last painted cue is already stale.
 if(turnCue.disabled||!turnCue.value||turnCue.value!==offeredTurn())return;
 if(turnCue.value==='recover')recover();else queueStreet(turnCue.value)
}
turnCue.onpointerdown=e=>{
 if(e.button!==0)return;
 e.preventDefault();chooseTurn()
};
turnCue.onclick=e=>{if(!e?.detail&&!e?.pointerType)chooseTurn()};
function drivingHud(){
 trialReadout();
 const active=S.free&&S.running;
 // The steering column already has a working speedometer. Keep the HUD's
 // accessible digits and bring the floating dial back when looking aside.
 const onDash=active&&S.era===1&&typeof Cabin!=='undefined'&&Night.hood&&
  !Night.shot&&!photoMode&&Math.abs(Night.orbit)<.42;
 app.classList.toggle('behindWheel',!!(active&&S.era===1&&Night.roadster&&Night.hood&&!photoMode));
 $('dial').style.opacity=onDash?'0':'';
 const activity=active&&(S.activityT>0||S.aim)&&!S.trial;
 $('racing').hidden=!(active&&S.trial||activity);
 const turn=offeredTurn();
 if(turnCue.value!==turn||turnCue.disabled!==!turn){
  const shortcut=turn==='recover'?'Q':turn==='left'?'J':turn?'K':'';
  turnCue.disabled=!turn;turnCue.value=turn;
  turnCue.title=turn==='recover'?'Back to the last gate (Q)':
   turn?'Queue '+turn+' at the next street ('+shortcut+')':'';
  turnCue.setAttribute('aria-keyshortcuts',shortcut)
 }
 if(active){
  const place=Arcade.district(S);if($('road').textContent!==place)$('road').textContent=place;
  if(S.trial){
   turnCue.textContent=Arcade.nav(S,typeof DriveTake==='undefined'||!DriveTake.watching);
   $('raceTime').textContent=(S.gate+1)+' / 13  ·  '+Arcade.timeText(S.timer);
   $('raceTime').title='Next gate '+(S.gate+1)+' of 13'
  }else if(activity){
   turnCue.textContent=S.aim?(S.aim.dir>0?'Turn right':'Turn left'):S.activity;$('raceTime').title='';
   const frozen=S.finish&&/^(New best|Finish) /.test(S.activity);
   $('raceTime').textContent=S.aim?(S.aim.corner?'Turning':'Next street'):(frozen?S.finishPoints:S.score)+' pts'
  }
 }
 const fx=$('nitro'),jump=$('jumpCar');
 const riding=S.era===3,activePower=riding?S.sprint:S.burst;
 const station=stations[sound.index][0]+(sound.index===4&&sound.pursuitOn?' · Redline':'');
 if($('station').textContent!==station)$('station').textContent=station;
 fx.hidden=S.era===4;jump.hidden=S.era===3&&!S.free;$('slide').hidden=S.era===3;
 fx.classList.toggle('charging',S.cool>0&&!activePower);
 fx.classList.toggle('firing',activePower>0);
 if(fx.style&&fx.style.setProperty)fx.style.setProperty('--juice',(100*(S.boostCharge??1))+'%');
 jump.classList.toggle('firing',S.air>0);
}
$('district').onclick=()=>S.free?travel():enterCity();$('rescue').onclick=recover;


function save(){
 const assist=typeof DriveTake==='undefined'?S.assist!==false:DriveTake.localAssist;
 try{localStorage.setItem('sun.drive1',JSON.stringify({hasEraRadio:true,assist,timeline:S.timeline,tour:S.tour,stops:!!S.stops,seen:[...seen],index:sound.index,volume:sound.volume,fx:sound.fx,cinema:sound.cinema,muted:sound.muted}))}catch(e){}
}
function notify(msg,ms=2300,small=true){
 clearTimeout(timer);$('announce').innerHTML=small?'<small>'+msg+'</small>':msg;
 $('announce').classList.add('shown');timer=setTimeout(()=>$('announce').classList.remove('shown'),ms)
}
const gps=$('gps').getContext('2d'),dial=$('gauge').getContext('2d');
function bayLine(c,start,end,step,scale,color){
 const path=[];
 for(let t=start;t<=end;t+=step){
  const p=Miami.line[(t%Miami.span+Miami.span)%Miami.span];path.push(p[0],p[1])
 }
 c.lineJoin=c.lineCap='round';
 stroke(c,path,'#061322ed',18/scale);stroke(c,path,color,8/scale)
}
function satNav(c,z){
 c.save();c.clearRect(0,0,432,432);c.translate(216,216);
 circle(c,0,0,212,'#0a0f1c');
 c.save();c.beginPath();c.arc(0,0,201,0,PI*2);c.clip();
 const p=Miami.sample(z),theta=-Night.heading(z)-PI/2;
 c.translate(0,39);c.rotate(theta);c.scale(2.68,2.68);c.translate(-p.x/Miami.metres,-p.y/Miami.metres);
 c.drawImage(images.bay,0,0);c.fillStyle='#02103162';c.fillRect(0,0,1536,768);
 const start=floor(z);bayLine(c,start-880,start,4,2.68,'#93a8bf');bayLine(c,start,start+920,4,2.68,'#ffc680');
 c.restore();
 c.beginPath();c.arc(0,0,205,0,PI*2);c.strokeStyle='#fff9f1cb';c.lineWidth=4;c.stroke();
 c.shadowColor='#091220';c.shadowBlur=13;
 poly(c,[0,0,27,65,0,52,-27,65],'white');c.shadowBlur=0;
 const x=173*sin(theta),y=-173*cos(theta);
 circle(c,x,y,25,'#11132af5');c.fillStyle='white';c.textAlign='center';c.font='bold 29px DM,Arial';c.fillText('N',x,y+10);
 c.restore()
}
const mapCredit='<details class="sources"><summary>Imagery &amp; credits</summary><p><a href="https://cloudless.eox.at/" target="_blank" rel="noopener">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 &amp; 2017). Sentinel-2 cloudless 2016 tiles assembled, compressed and overlaid with an illustrated route. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p><p><a target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/File:Downtown_Miami_Night_Skyline_from_Watson_Island.jpg">Downtown Miami Night Skyline from Watson Island</a> by Daniel Christensen. The photograph and its curved, colour-graded projection with faded edges are shared under <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>.</p><p>Asphalt 02 by Rob Tuytel and Concrete Wall 005 by Dimitrios Savva and Dario Barresi via <a target="_blank" rel="noopener" href="https://polyhaven.com/">Poly Haven</a> (CC0). Road geometry, buildings, traffic and lighting are simulated. Some turns and crossings are fictional.</p></details>';
const tourCredit='<details class="sources"><summary>About the route and imagery</summary><p>These scenic loops are imagined drives around real landmarks. The map uses modern satellite imagery in every era. The bends are based on the illustrated line. Some roads and crossings are fictional.</p><p><a href="https://cloudless.eox.at/" target="_blank" rel="noopener">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 &amp; 2017). 2016 mosaic tiles assembled, compressed and marked with scenic routes. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p><p>Surfaces from <a href="https://polyhaven.com/" target="_blank" rel="noopener">Poly Haven</a> (CC0) by Rob Tuytel, Charlotte Baglioni, Dimitrios Savva, Jenelle van Heerden, James Ray Cock, Dario Barresi and Amal Kumar. The roadside uses 3D models from <a href="https://polyhaven.com/license" target="_blank" rel="noopener">Poly Haven (CC0)</a>, including Namaqualand and Verdant Trail rocks by Greg Zaal, Rico Cilliers, Jenelle van Heerden and Dario Barresi. Bench, planter, barrier and lamp models by Kirill Sannikov, James Ray Cock, Amal Kumar and Josh Dean. These are representative props. Landmark panoramas and street performances are illustrated.</p></details>';
function tourMap(){
 if(S.transition||pending){notify('Arriving shortly…');return}
 const L=S.land,r=Tour.route(L);
 if(!menu('earth',L.city+' · '+L.nation,'<div class="between sub"><span>'+L.road+' · '+distance(r.span)+'</span><span>'+years[S.era]+'</span></div><div class="voyage"><div class="atlas"><canvas width="768" height="768" id="earthChart" aria-label="Satellite view of '+L.city+' and the scenic route"></canvas><span>Sentinel-2 &nbsp; © EOX</span></div><div class="stops"><strong>Start from a viewpoint</strong><div id="piers">'+r.names.map((n,i)=>'<button data-point="'+i+'"><b>'+(i+1)+'</b>'+n+'</button>').join('')+'</div><button id="tourFilm" class="primary full">'+icon('film')+'Film ride</button><button id="allLands" class="full">'+icon('map')+'World tour</button></div></div>'+tourCredit))return;
 const chart=$('earthChart');
 Tour.draw(chart.getContext('2d'),S,true);
 const go=i=>{
  closeMenu();cut(.66);
  if(!S.running)start();else sound.init();
  S.origin=S.z-r.stops[i];S.tire=S.steer=S.follow=S.priorTire=0;
  Night.rig.at=null;Night.orbit=Night.slip=0;
  S.speed=rides[S.era].cruise;S.length=S.z+rides[S.era].leg;S.announced=S.arrival=0;
  S.cruise=true;$('lanes').hidden=true;updateHud();notify(r.names[i]+' · Cruise on')
 };
 chart.onclick=e=>{
  const rect=chart.getBoundingClientRect(),x=384*(e.clientX-rect.left)/rect.width,y=384*(e.clientY-rect.top)/rect.height;
  let best=-1,d=24;
  for(let i=0;i<3;i++){const [a,b]=r.point(r.stops[i]),v=Math.hypot(a-x,b-y);if(v<d){best=i;d=v}}
  if(best>=0)go(best)
 };
 pane.querySelectorAll('[data-point]').forEach(b=>b.onclick=()=>go(+b.dataset.point));
 $('allLands').onclick=travel;$('tourFilm').onclick=filmRide
}

function bayMap(){
 if(S.free)return cityPause(true);
 if(!S.night&&scenic&&images['map-'+S.land.id]){tourMap();return}
 if(!S.night||!images.bay){travel();return}
 const stops=Miami.stops.map(([z,name],i)=>'<button data-jet="'+z+'"><b>'+(i+1)+'</b>'+name+'</button>').join('');
 if(!menu('bay','Biscayne Bay','<div class="between sub"><span>Miami nights &nbsp; · &nbsp; '+(Miami.span/1000).toFixed(1)+' km loop</span><span>'+Night.district(S.z)+'</span></div><div class="atlas"><canvas width="1400" height="660" id="bayChart" aria-label="Satellite view of Miami, Biscayne Bay and the route to Miami Beach"></canvas><span>Sentinel-2 &nbsp; © EOX</span></div><div class="between"><b>Start from a viewpoint</b><button id="allLands">World tour '+icon('map')+'</button></div><div id="piers">'+stops+'</div>'+mapCredit))return;
 const c=$('bayChart').getContext('2d');
 c.save();c.scale(2,2);c.translate(-325,-311);
 c.drawImage(images.bay,0,0);c.fillStyle='#08163455';c.fillRect(0,0,1536,768);
 bayLine(c,0,Miami.span,4,2,'#fbd091');
 c.textAlign='center';c.fillStyle='white';c.shadowColor='#040b1e';c.shadowBlur=7;
 c.font='bold 16px DM,Arial';
 c.fillText('MIAMI',396,490);c.fillText('MIAMI BEACH',942,337);
 c.font='italic 19px Georgia';c.fillText('Biscayne Bay',714,460);
 c.font='bold 14px DM,Arial';
 for(const [i,[d]] of Miami.stops.entries()){
  const [x,y]=Miami.line[d];circle(c,x,y,11.7,'#0c1627');circle(c,x,y,10,'#ffe1aa');c.fillStyle='#121a2d';c.shadowBlur=0;c.fillText(i+1,x,y+5)
 }
 const [x,y]=Miami.line[floor(S.z)%Miami.span];c.translate(x,y);c.rotate(Night.heading(S.z)+PI/2);
 c.shadowColor='#47ffef';c.shadowBlur=13;poly(c,[0,-17,11,12,0,8,-11,12],'#062227');poly(c,[0,-13,8,9,0,5,-8,9],'#41ffee');c.restore();
 // A marker is a second way to select a stop, alongside the larger buttons.
 $('bayChart').onclick=e=>{
  const r=$('bayChart').getBoundingClientRect();
  const x=325+700*(e.clientX-r.left)/r.width,y=311+330*(e.clientY-r.top)/r.height;
  let dist=Infinity,goal=0;
  for(const [d] of Miami.stops){
   const [u,v]=Miami.line[d],near=Math.hypot(u-x,v-y);
   if(near<dist){goal=d;dist=near}
  }
  if(dist<max(18,11500/r.width))jumpBay(goal)
 };
 $('allLands').onclick=travel;
 pane.querySelectorAll('[data-jet]').forEach(b=>b.onclick=()=>jumpBay(Number(b.dataset.jet)))
}
function jumpBay(z){
 closeMenu();cut(.52);if(!S.running)start();
 S.z=z;S.stream=z*.76;S.tire=S.priorTire=S.follow=S.steer=0;S.cruise=true;
 S.speed=Night.cruise(z);Night.rig.at=null;Night.orbit=Night.slip=Night.dive=0;Night.launch=3;
 updateHud();notify(Night.district(z)+' · Cruise on',1950)
}

function drawMap(){
 if(S.free)return Arcade.drawMap(gps,S);
 if(!S.night&&scenic){if(images['map-'+S.land.id])Tour.draw(gps,S,false);return}
 if(S.night&&images.bay){satNav(gps,S.z);return}
 let c=gps,z=S.z,i=0,glow=S.era===2?'#75ffec':'#ffaf69';
 c.clearRect(0,0,432,432);
 c.save();c.translate(216,216);
 circle(c,0,0,208,'#161225d9');
 c.beginPath();c.arc(0,0,198,0,PI*2);c.clip();
 c.fillStyle='#24435b';c.fillRect(-210,-210,420,420);
 c.save();c.rotate(.32+.36*sin(z/214+i)+slope(X,z,i)*.25);
 let scroll=z*1.03,off=scroll%115;
 c.translate(0,off);
 for(let j=-16;j<=16;j++){
 let y=j*22,jj=floor((j*22-scroll)*.1);
 stroke(c,[-300,y,300,y],'#3f70852e',2)
 }
 for(let k=-2;k<=2;k+=2){
 let x=k*123;
 c.fillStyle='#222438';c.beginPath();c.moveTo(x-92,-460);
 for(let j=-4;j<4;j++){let y=j*115,dx=rand(j-floor(scroll/115)+k)*27;
 c.lineTo(x+120-dx,y);c.lineTo(x+120-dx,y+90);c.lineTo(x+110-dx,y+90);c.lineTo(x+110-dx,y+115)}
 c.lineTo(x-92,460);c.closePath();c.fill();
 c.save();c.clip();
 for(let j=-4;j<4;j++){
 let y=j*115,p=rand(j-floor(scroll/115)+k);
 c.fillStyle='#294047';c.fillRect(x-76,y+39,48,24+p*15);
 for(let a=x-88;a<=x+123;a+=48){
 stroke(c,[a,y,a,y+115],'#56576e',4);stroke(c,[a+24,y+11,a+24,y+97],'#3e4158',2)}
 for(let a=y;a<y+115;a+=28.75)stroke(c,[x-90,a,x+119,a],a===y?'#717185':'#4b4e68',a===y?6:3);
 }
 stroke(c,[x+23,-460,x+23,450],'#888293',7);c.restore()
 }
 stroke(c,[128,-390,122,390],'#5a606e',5);
 c.restore();
 c.save();if(S.night){c.translate(0,31);c.rotate(-Night.heading(z));c.translate(0,-31)}else c.rotate(.22*sin(i+z/200)-.29);
 const axis=S.night?Night.roadX:X;let shift=axis(z,i),pts=[];
 for(let a=-360;a<=360;a+=3)pts.push((axis(z+a/1.38,i)-shift)*(S.night?1.38:2.35)-S.tire*(S.night?1.38:4),-a+31);
 for(let [col,w] of [['#1a162c',44],['#a299a3',33],['#504558',27],['#2f233a',15]])stroke(c,pts,col,w);
 c.shadowColor='#f55672';c.shadowBlur=12;stroke(c,pts,glow,8);c.shadowBlur=0;c.restore();
 c.shadowColor='#140e27';c.shadowBlur=11;
 poly(c,[0,-8,26,54,0,43,-26,54],'#fcfcff');
 c.restore();
 for(let [r,col,w] of [[199,'#101123',10],[207,'#fff9f1dd',4]]){
 c.beginPath();c.arc(216,216,r,0,PI*2);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 circle(c,216,37,26,'#12132bfa');c.fillStyle='#fff';c.textAlign='center';c.font='bold 30px DM,Arial';c.fillText('N',216,48);
}
function drawDial(){
 const c=dial;c.clearRect(0,0,480,430);
 c.save();c.translate(240,227);
 let a=PI*.783,span=PI*1.434,ratio=min(1,S.speed/(S.era===3?57:S.free&&S.era===1?283:rides[S.era].max));
 const arc=(r,start,end,w,color)=>{c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=color;c.lineWidth=w;c.stroke()};
 const d=c.createRadialGradient(0,0,30,0,0,221);d.addColorStop(0,'#110e22a8');d.addColorStop(.76,'#16112575');d.addColorStop(1,'#19132e00');circle(c,0,0,211,d);
 arc(202,a,a+span,4,'#fefaffb0');
 arc(199,a+span*.81,a+span,10,'#ff6688');
 for(let j=0;j<=50;j++){
 let ang=a+span*j/50,s=j%5===0,r=s?160:174;
 stroke(c,[cos(ang)*r,sin(ang)*r,cos(ang)*189,sin(ang)*189],j>=41?'#ff7398':s?'#fffcf1':'#e5dfecaf',s?5:2.8)
 }
 if(S.era<2&&S.running&&Number.isFinite(S.rpm)){
  // A small tachometer arc drops with the crankshaft at each shift.
  const tip=a+span*clamp(S.rpm,0,1);
  arc(143,a,a+span,5,'#ffffff42');
  arc(143,a,tip,8,S.rpm>.89?'#ff6549':S.burst?'#86efff':'#ffdc97');
 }
 let p=a+span*ratio;
 c.shadowColor='#ffa065';c.shadowBlur=12;
 arc(202,a,p+.025,10,'#ffb568');
 stroke(c,[cos(p)*150,sin(p)*150,cos(p)*218,sin(p)*218],'#ffbc65',8);
 c.restore();
}
function updateHud(){
 let L=S.land;
 const riding=S.era===3,prelude=S.free&&!S.trial&&!S.running&&firstRun&&L.id===firstRun.id&&S.era===firstRun.era;
 const power=riding?'Sprint':'Boost';
 if($('riverStarts'))$('riverStarts').hidden=!(L.harbour&&S.free&&!S.trial&&S.era===1&&!S.running);
 $('trialGoal').hidden=!S.trial;
 app.classList.toggle('trial',!!S.trial);
 if(S.trial)$('trialGoal').textContent='13 gates'+(filmTarget()?'  ·  Beat '+Arcade.timeText(Arcade.filmLap.at(-1)/60):'  ·  One lap')+
  (matchMedia('(pointer:coarse)').matches?'  ·  Hold Gas':'  ·  Hold ↑');
 $('startLabel').textContent=S.trial?'Start trial':prelude?firstRun.button:riding?'Start riding':'Start driving';
 $('powerHint').hidden=S.era===4;
 $('powerLabel').textContent=$('nitro').textContent=power;
 $('nitro').title=power+' (Shift)';
 $('gasLabel').textContent=riding?'Pace':'Gas';$('brakeLabel').textContent=riding?'Slow':'Brake';
 $('rescue').title=(S.trial?'Back to last gate':riding?'Reset ride':'Reset car')+' (Q)';
 $('rescue').setAttribute('aria-label',$('rescue').title);
 app.classList.toggle('riding',riding);
 app.classList.toggle('night',S.night);app.classList.toggle('free',!!S.free);
 $('district').innerHTML=S.free?icon('map')+'Destinations':icon('wheel')+'Free drive';
 $('watch').innerHTML=S.free?icon('time')+(S.trial?'Free drive':'Time trial'):icon('film')+'Film ride';
 $('watch').title=S.trial?'Switch to free drive':S.free?S.land.city+' challenge (T)':'Hands-free film ride (F)';
 $('driveHint').textContent=prelude?'Cinema run · Take over any time':riding?'Hold Pace to ride · Tap Sprint to gallop':S.trial&&S.assist!==false?'Hold Gas · Tap the highlighted turn cue':S.free?'Hold Gas to accelerate · Tap an arrow to turn':'Cruise control starts automatically';
 drivingHud();
 $('swap').innerHTML=S.night?icon('map')+'World tour':icon('moon')+'Miami nights';
 $('lens').hidden=(!S.night&&!scenic)||!S.running||S.era===3&&(!S.free||typeof Canter==='undefined');
 if(scenic)lensLabel();
 $('city').textContent=L.city+', '+L.nation;
 $('year').textContent=years[S.era];$('road').textContent=S.free?Arcade.district(S):S.night?Night.district(S.z):L.road;
 view.setAttribute('aria-label',(S.trial?'Time trial over 13 gates':S.free?'Free drive at '+Arcade.district(S):S.night?'Night drive through Biscayne Bay':L.road)+' in '+L.city+', '+L.nation+' in '+(S.history?.year??years[S.era])+' · '+(S.night?'Luma GT':rides[S.era].name));
 $('cruise').classList.toggle('active',S.cruise);$('cruise').setAttribute('aria-pressed',S.cruise);
 $('mute').title=(sound.muted?'Unmute':'Mute')+' audio (V)';$('mute').innerHTML=icon(sound.muted?'muted':'sound');$('mute').setAttribute('aria-label',sound.muted?'Unmute audio':'Mute audio');
 app.classList.toggle('music',sound.ready&&sound.index!==3&&!sound.muted&&sound.volume>0);
 $('nav').title=S.free?L.city+' street map':S.night?'Biscayne Bay · Satellite map':scenic?L.road+' · Satellite map':'World tour (M)';
 $('nav').setAttribute('aria-label',$('nav').title);$('satCredit').hidden=S.free||!S.night&&!scenic;
 app.classList.toggle('ready',!S.running);drawMap();drawDial();
 if(typeof Chronicle!=='undefined')Chronicle.links(S);
}
function visit(){
 seen.add(S.land.harbour?'ca':S.land.id);save();
 const next=lands[(S.land.i+1)%lands.length],year=S.timeline?stepYear(S.era,1):S.era;
 // Keep the current and upcoming scenery. Let the browser release old decoded
 // backgrounds and crowds instead of retaining every country on a long drive.
 if(Object.keys(images).length>25){
  const keep=(L,e)=>[backdrop(L,e),rides[e].asset,foliage[L.kind],...lifeAssets(e),...(L.harbour?['oldportcraft','emerald']:[])];
  const needed=new Set([...(S.free?cityAssets(S.land,S.era):[]),...materials,'map-'+S.land.id,'map-'+next.id,'skyline','collins','port','towers','watson','bay','grit','slab','leaf-3',...stories,...keep(S.land,S.era),...(!S.free&&S.tour?keep(next,year):[])]);
  for(const key of Object.keys(images)){
   if(needed.has(key)||key.startsWith('stage-'+styleOf(S.era)+'-'))continue;
   delete images[key];delete loads[key]
  }
 }
 if(S.tour&&!S.night&&!S.free)prepare(next,year).catch(()=>{})
}
// Play the waterfront take on its own calendar. The game can continue
// directly from any sample. Steering, braking, stopping or opening another
// activity hands the controls back. Cameras and mute do not interrupt it.
function rideAvailable(){
 return typeof RiverDrive!=='undefined'&&S.land?.harbour&&S.free&&S.era===1&&
  !S.running&&!S.trial&&!S.lastLight&&!S.film&&!photoMode&&!panel.open&&
  !S.transition&&!stopView&&!S.tripod&&!(typeof DriveTake!=='undefined'&&DriveTake.enabled())
}
function takeWheel(releaseBrake=false){
 if(ridingRoute)return;
 pendingRide=null;
 if(!quayRide)return;
 quayRide=null;
 // Cancel even a short steering press without forwarding a synthetic tap.
 keys.left=keys.right=keys.up=keys.trimLeft=keys.trimRight=false;
 S.pressed=null;S.aim=null;
 app.classList.remove('cinema');
 if(releaseBrake&&S.stopping){S.stopping=false;S.parkPressure=0;Chronicle.links(S)}
}
async function rideAlong(cockpit=false){
 if(pending||pendingRide||!rideAvailable())return false;
 const request=pendingRide={},buttons=[$('takeRiver'),$('fourTurns')];
 for(const b of buttons)b.disabled=true;
 sound.init();
 let program;
 try{program=await RiverDrive.read(cockpit)}
 catch{
  if(request===pendingRide){pendingRide=null;notify('Drive unavailable · Start driving to take the wheel',2900)}
  return false
 }finally{if(request===pendingRide||!pendingRide)for(const b of buttons)b.disabled=false}
 if(request!==pendingRide)return false;
 pendingRide=null;
 if(pending||!rideAvailable())return false;
 cut(.48);clearInput();Arcade.reset(S,false,OldPort.land,1);
 S.time=0;S.primed=false;Night.roadster=true;Night.orbit=0;
 Night.resetCamera?.();Night.tracking=false;
 Night.hood=Night.driverClose=cockpit;
 Chronicle.arrive(S,2026,true);
 start();quayRide=program;
 app.classList.add('cinema');
 notify('Steer to take over · Tap the road for controls',3000);
 return true
}
function routeClock(dt){
 if(!quayRide)return false;
 if(S.trial||!S.running||!S.land.harbour||pending||stopView||S.tripod||S.film){
  takeWheel();return false
 }
 const drive=quayRide;
 ridingRoute=true;
 let done;
 try{
  done=drive.advance(dt,(name,on)=>{
   if(name==='park')Chronicle.stop(S,true);
   else press(name,on)
  },seconds=>{
   simulate(seconds);
   return S.jolt<=0&&S.air===0
  })
 }finally{ridingRoute=false}
 if(done){
  takeWheel();
  if(S.parked)notify('Parked · Press Gas to drive or Y for the calendar',2700)
 }
 return true
}
function start(manual=false){
 if(S.running||pending)return;
 sound.init();S.running=true;S.cruise=!manual;
 if(S.free){
  S.cruise=false;
  const run=!manual&&!S.trial&&firstRun&&S.land.id===firstRun.id&&S.era===firstRun.era;
  if(run)beginRun();else if(!manual)launch();
  visit();updateHud();
  if(run)cueRun();
  else if(S.trial)notify(S.assist!==false?trialHint():'Tap assist off · Steer with arrows',2800);
  else if(!manual&&!S.land.harbour&&S.assist!==false)notify('Tap to turn  ·  Hold to steer',2500);
  return
 }
 visit();updateHud();if(S.cruise)notify(S.night?'Cruise on · Tap the road for full view':'Cruise on · Tap Look around to stop nearby',2900)
}
function cruise(){
 if(S.free)return recover();
 if(!S.running){start();return}
 sound.init();S.cruise=!S.cruise;updateHud();notify('Cruise '+(S.cruise?'on':'off'))
}
function clearInput(){
 takeWheel();
 if(typeof DriveTake!=='undefined'&&!DriveTake.action('clear'))return;
 for(let k in keys)keys[k]=false;
 if(S.night||scenic)Night.drag=null;
 document.querySelectorAll('.press').forEach(b=>b.classList.remove('press'));
 S.braking=false;S.pressed=null;
}
function closeMenu(){
 stopDemo();
 if(panel.open)panel.close();
 sound.paused=false;sound.mix();clearInput()
}
function cinema(on){
 app.classList.toggle('cinema',on);
 if(on)notify('Tap the road to show controls',2200)
}
let moved=false;
view.onpointerdown=e=>{
 moved=false;
 if(typeof DriveTake!=='undefined'&&DriveTake.enabled())return;
 if(!S.night&&!scenic||Night.hood&&!S.free||!S.running||S.film||photoMode||stopView)return;
 Night.drag={id:e.pointerId,start:e.clientX,angle:Night.orbit};
 view.setPointerCapture(e.pointerId)
};
view.onpointermove=e=>{
 if(!S.night&&!scenic||Night.drag?.id!==e.pointerId)return;
 const offset=(e.clientX-Night.drag.start)/innerWidth;
 if(Math.abs(offset)>.012)moved=true;
 if(moved)Night.orbit=Night.hood&&S.free?clamp(Night.drag.angle-offset*3.6,-1.71,1.71):clamp(Night.drag.angle+offset*2.2,-.91,.91)
};
view.onlostpointercapture=view.onpointercancel=view.onpointerup=()=>{if(S.night||scenic)Night.drag=null};
function lensLabel(){
 const label=S.free&&S.era===3?(S.equine?'Saddle view':'Follow rider'):Night.hood?'Chase view':S.free&&!Night.tracking?'Tracking shot':S.free&&S.era===1?'Cockpit':'Hood view';
 $('lens').querySelector('span').textContent=label;
 $('lens').title=label+' (H)'
}
function detailLens(){
 if(typeof Night==='undefined'||!S.free||!S.running||S.era!==1||!Night.hood||
    stopView||panel.open||photoMode||pending||typeof DriveTake!=='undefined'&&DriveTake.enabled())return;
 cut(.25);Night.driverClose=!Night.driverClose;
 notify(Night.driverClose?'Driver close-up':'Road view',920)
}
function switchLens(){
 if(!S.night&&!scenic||!S.running||stopView||panel.open||photoMode||S.transition?.era===3)return;
 if(S.era===3){
  if(!S.free||typeof Canter==='undefined')return;
  if(typeof DriveTake!=='undefined'&&!DriveTake.action('lens'))return;
  const on=!S.equine;cut(.28);Night.orbit=0;Night.hood=Night.tracking=false;
  if(typeof Vistas!=='undefined')Vistas.clear(S);
  S.equine=on;lensLabel();notify(on?'Follow rider':'In the saddle',1000);return
 }
 if(typeof DriveTake!=='undefined'&&!DriveTake.action('lens'))return;
 if(typeof Vistas!=='undefined')Vistas.clear(S);
 cut(.36);Night.orbit=0;
 if(S.free&&!Night.tracking&&!Night.hood)Night.tracking=true;
 else{Night.hood=!Night.hood;Night.tracking=false;Night.driverClose=false}
 lensLabel();
 if(S.free)notify(Night.tracking?'Tracking shot':Night.hood?(S.era===1?'Cockpit':'Hood view'):'Chase view',1050)
}
function changeVista(){
 if(typeof Vistas==='undefined'||!Vistas.armed(S)||stopView||panel.open||photoMode)return;
 if(typeof DriveTake!=='undefined'&&!DriveTake.action('vista'))return;
 Vistas.cycle(S)
}
async function toggleDrive(){
 if(pending||S.transition||stopView||photoMode)return;
 if(panel.open)closeMenu();
 if(S.night){travel();return}
 sound.init();pending=true;clearInput();
 try{
  await Promise.all([load('skyline'),prepare(lands[0],1),...['collins','port','towers','watson','bay','grit','slab'].map(n=>load(n).catch(()=>{}))]);
  cut(1);exitGrid();S.night=true;S.land=lands[0];S.era=1;S.z=0;S.stream=0;S.tire=0;S.speed=Math.min(96,S.speed);
  load('dinners').catch(()=>{});Night.launch=3;Night.rig.at=null;Night.rig.film=0;S.priorTire=0;S.steer=S.follow=Night.orbit=Night.slip=Night.dive=0;
  S.announced=S.arrival=0;S.running=S.cruise=true;$('lanes').hidden=true;
  visit();updateHud();sound.mix();if(sound.index===4)sound.tune(4,S.era,true);
  notify('Miami nights · Cruise on')
 }catch(e){notify('Night drive unavailable · Please retry')}finally{pending=false}
}
$('swap').onclick=toggleDrive;$('lens').onclick=switchLens;
view.onclick=()=>{if(typeof DriveTake!=='undefined'&&DriveTake.enabled())return;if(moved){moved=false;return}if(S.film){endFilm();return}if(S.running&&!photoMode&&!stopView)cinema(!app.classList.contains('cinema'))};
// A presentation preference only. Never modify the render, photo or take.
const steadyLight=(()=>{
 const labels={off:'Original',soft:'Soft',low:'Low'},choices=Object.keys(labels);
 const key='sun.steady1';
 const link=typeof location==='undefined'?null:new URLSearchParams(location.search).get('light');
 const supported=typeof CSS==='undefined'||!CSS.supports||CSS.supports('filter','contrast(80%) brightness(64%)');
 let temporary=choices.includes(link),mode=temporary?link:'off';
 if(!temporary)try{
  const saved=localStorage.getItem(key);
  if(choices.includes(saved))mode=saved
 }catch{temporary=true}
 if(!supported)mode='off';
 function paint(){
  // Keep the album comparison and postcard preview in the same light.
  for(const picture of [view,$('memoryImage'),$('postcard'),$('quayView')]){
   picture.classList.toggle('steadySoft',mode==='soft');
   picture.classList.toggle('steadyLow',mode==='low')
  }
 }
 if(mode!=='off')paint();
 function panel(){
  const quiet=typeof Vistas!=='undefined'&&Vistas.reduced?.();
  const detail=supported?'Soft and Low reduce brightness and contrast on screen. Saved photos stay unchanged.':'Picture filters are unavailable in this browser.';
  return '<section class="previewChoice steadyChoice">'+
   '<div class="between"><strong id="steadyTitle">Steady light</strong><span class="sub" id="steadyScope" role="status"></span></div>'+
   '<div class="driveChoice" role="group" aria-labelledby="steadyTitle" aria-describedby="steadyHint">'+
   choices.map(v=>'<button type="button" id="steady-'+v+'">'+labels[v]+'</button>').join('')+'</div>'+
   '<p class="help" id="steadyHint">'+detail+' Rapid brightness changes can still occur.'+
   (quiet?' Reduced motion is on.':'')+'</p></section>'
 }
 function bind(){
  function sync(){
   $('steadyScope').textContent=!supported?'Unavailable':temporary?'This visit only':'This browser';
   for(const v of choices){
    const button=$('steady-'+v);
    button.disabled=!supported;
    button.classList.toggle('chosen',mode===v);
    button.setAttribute('aria-pressed',String(mode===v))
   }
  }
  for(const v of choices)$('steady-'+v).onclick=()=>{
   if(!supported||mode===v)return;
   mode=v;paint();
   if(!temporary)try{localStorage.setItem(key,mode)}catch{temporary=true}
   sync()
  };
  sync()
 }
 return {panel,bind}
})();
function menu(what,name,content){
 stopDemo();
 if(S.film)endFilm();if(photoMode)return false;
 cinema(false);clearInput();panel.className=what;
 if(what==='pause')content=steadyLight.panel()+content;
 pane.innerHTML='<div class="title"><h2 id="title">'+name+'</h2><button aria-label="Close" class="round glass" id="closeMenu">'+icon('close')+'</button></div>'+content;
 if(what==='pause')steadyLight.bind();
 panel.setAttribute('aria-labelledby','title');
 if(!panel.open)panel.showModal();
 $('closeMenu').onclick=closeMenu;panel.scrollTop=0;
 sound.paused=what!=='radio';sound.mix();return true;
}
panel.oncancel=e=>{e.preventDefault();closeMenu()};
panel.onclick=e=>{if(e.target===panel){let r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY>r.bottom||e.clientY<r.top)closeMenu()}};
function distance(m){return m>=1000?(m/1000).toFixed(1)+' km':Math.max(0,Math.round(m))+' m'}
function travel(){
 let free=!!S.free;
 if(S.transition||pending){notify('Arriving shortly…');return}
 const locations=typeof OldPort!=='undefined'&&scenic?lands.concat(OldPort.land):lands;
 const current=S.land.harbour?lands.length:S.land.i;
 let country=current,era=S.night?1:S.era,tour=S.tour,timeline=S.timeline;
 const buttons=chronology.map(j=>'<button data-era="'+j+'"><b>'+years[j]+'</b><img alt="" src="'+rides[j].asset+'.webp"><span>'+rides[j].name+'</span></button>').join('');
 const cards=locations.map((L,j)=>'<button class="country" data-id="'+j+'"><strong>'+L.city+'</strong><span>'+L.nation+'</span>'+(seen.has(L.harbour?'ca':L.id)?icon('check'):'')+'</button>').join('');
 if(!menu('travel','Destinations',(scenic?'<div class="driveChoice"><button id="freeTab">'+icon('wheel')+'Free drive</button><button id="tourTab">'+icon('map')+'Scenic tour</button></div>':'')+'<div class="between"><strong>Choose a year</strong><span class="sub">'+seen.size+' / '+lands.length+' countries visited</span></div><div class="eras">'+buttons+'</div><div id="grid">'+cards+'<div id="itinerary"><div><b id="routeName"></b><p id="nextLand"></p></div></div></div><div class="footer"><div class="switches" id="tourSettings"><button id="auto" class="toggle"><i></i>Auto tour</button><button id="timeTour" class="toggle"><i></i>Change year</button></div><span id="tripID" class="sub"></span><button class="primary" id="go"></button></div>'))return;
 if(scenic){
  $('freeTab').onclick=()=>{free=true;refresh()};
  $('tourTab').onclick=()=>{free=false;if(country>=lands.length)country=11;refresh()}
 }
 const refresh=()=>{
 document.querySelectorAll('[data-id],[data-era]').forEach(b=>{
 const card=b.matches('[data-id]'),selected=card?+b.dataset.id===country:+b.dataset.era===era;
 if(card){b.hidden=!free&&+b.dataset.id>=lands.length;b.style.backgroundImage='url('+backdrop(locations[+b.dataset.id],era)+'.webp)'}
 b.classList.toggle('chosen',selected);b.setAttribute('aria-pressed',selected)
 });
 const match=country===current&&era===S.era;
 if(scenic){
  $('tourSettings').hidden=free;$('tripID').hidden=!free;
  $('tripID').textContent=locations[country].city+' · '+years[era];
  for(const [id,b] of [['freeTab',free],['tourTab',!free]]){
   $(id).setAttribute('aria-pressed',b);$(id).classList.toggle('chosen',b)
  }
 }
 if(free){
  $('routeName').textContent=locations[country].road+' · '+rides[era].name;
  $('nextLand').textContent=era===3?'Hold Pace to ride. Tap Sprint for a full gallop.':'Choose your own turns. Explore side streets, parks and ramps.';
  $('go').textContent=match&&S.free&&!S.trial&&S.running?'Resume drive':'Start driving';
  return
 }
 const same=!S.free&&!S.night&&country===S.land.i&&era===S.era;
 const next=lands[(country+1)%lands.length];
 $('routeName').textContent=lands[country].road+' · '+years[era];
 $('nextLand').textContent=tour?distance(same&&S.tour?S.length-S.z:rides[era].leg)+' to '+next.city+' · '+years[timeline?stepYear(era,1):era]:'Stay here for an endless drive.';
 for(let [id,value] of [['auto',tour],['timeTour',timeline&&tour]]){
 $(id).classList.toggle('active',value);$(id).setAttribute('aria-pressed',value)
 }
 $('timeTour').disabled=!tour;
 $('go').textContent=same?(S.running?'Continue':'Start driving'):'Travel here';
 };
 refresh();
 document.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{country=+b.dataset.id;refresh()});
 document.querySelectorAll('[data-era]').forEach(b=>b.onclick=()=>{era=+b.dataset.era;refresh()});
 $('auto').onclick=()=>{tour=!tour;refresh()};
 $('timeTour').onclick=()=>{timeline=!timeline;refresh()};
 $('go').onclick=()=>{
 closeMenu();sound.init();
 if(free){
  if(S.free&&!S.trial&&country===current&&S.era===era){
   if(!S.running)start();return
  }
  enterCity(false,locations[country],era);return
 }
 if(tour&&!S.tour)S.length=S.z+rides[S.era].leg;S.tour=tour;S.timeline=timeline;$('lanes').hidden=true;S.arrival=0;save();
 if(S.night||S.free){
  pending=true;clearInput();
  prepare(lands[country],era).then(()=>{
   cut(1.1);exitGrid();S.night=false;S.origin=S.z;Night.orbit=0;Night.rig.at=null;S.land=lands[country];S.era=era;S.speed=min(S.speed,rides[era].cruise);
   S.running=S.cruise=true;S.length=S.z+rides[era].leg;S.announced=0;
   if(sound.index===4)sound.tune(4,era,true);
   sound.mix();visit();updateHud();notify('World tour · '+S.land.city+' · '+years[era])
  }).catch(()=>notify('Couldn’t load the route · Try again')).finally(()=>{pending=false});
  return
 }
 if(country===S.land.i&&era===S.era){if(!S.running)start();else visit();notify(tour?'Next · '+lands[(country+1)%lands.length].city+' in '+distance(S.length-S.z):'Scenic tour · Staying in '+S.land.city);return}
 jump(country,era);
 }
}
// Two level-matched renders share one AudioContext clock so the A/B selector
// works mid-corner without restarting the take, touching the car or seeking.
let demo=null;
function chooseSound(cinema){
 sound.cinema=cinema;
 if(demo?.tracks)demo.tracks.forEach(({amp},i)=>amp.gain.setTargetAtTime(i===+cinema?.87:0,sound.ctx.currentTime,.017));
 if(panel.open&&panel.className==='radio'){
  for(const [id,on] of [['mixA',!cinema],['mixB',cinema]]){
   $(id).setAttribute('aria-pressed',String(on));$(id).classList.toggle('chosen',on)
  }
 }
 save()
}
function stopDemo(){
 if(!demo)return;
 const d=demo;demo=null;clearInterval(d.clock);
 if(d.tracks){
  const t=sound.ctx.currentTime;
  for(const {src,amp} of d.tracks){
   amp.gain.setTargetAtTime(0,t,.012);src.stop(t+.08)
  }
 }
 sound.preview=false;sound.mix();
 if($('previewSound')){
  $('previewSound').textContent='Play comparison';
  $('sceneCaption').textContent='London & Amboseli'
 }
}
async function previewSound(){
 if(demo){stopDemo();return}
 if(sound.muted){$('sceneCaption').textContent='Sound is muted · unmute to compare';return}
 sound.init();const ctx=sound.ctx;
 if(!ctx||!sound.ready){$('sceneCaption').textContent='Audio is unavailable';return}
 const d=demo={};
 $('previewSound').textContent='Cancel';$('sceneCaption').textContent='Loading both mixes…';
 try{
  if(!sound.demos)sound.demos=Promise.all([0,1].map(async i=>{
   const r=await fetch('listen-'+i+'.mp3');
   if(!r.ok)throw Error('preview');
   return ctx.decodeAudioData(await r.arrayBuffer())
  })).catch(e=>{sound.demos=null;throw e});
  const clips=await sound.demos;
  if(d!==demo||!panel.open||document.hidden||sound.muted){if(d===demo)stopDemo();return}
  sound.preview=true;sound.mix();
  const t=ctx.currentTime+.12;
  d.tracks=clips.map((buffer,i)=>{
   const src=ctx.createBufferSource(),amp=ctx.createGain();
   amp.gain.value=i===+sound.cinema?.87:0;src.buffer=buffer;
   src.connect(amp);amp.connect(sound.monitor);src.start(t);return {src,amp}
  });
  $('previewSound').textContent='Stop';
  d.tracks[0].src.onended=()=>{if(d===demo)stopDemo()};
  const update=()=>{
   if(demo!==d)return;
   const s=ctx.currentTime-t;
   $('sceneCaption').textContent=s<2.55?'London · V8 GT':s<5.55?'London · Boost':s<10?'London · Landing':s<14?'Amboseli · Horseback':s<16.85?'Amboseli · Sprint':s<17.55?'Amboseli · Jump':'Amboseli · Gallop'
  };
  update();d.clock=setInterval(update,140)
 }catch(e){
  if(d===demo){stopDemo();$('sceneCaption').textContent='Preview unavailable'}
 }
}
function toggleSound(){
 chooseSound(!sound.cinema);
 if(!panel.open)notify(sound.cinema?'B · Cinema sound':'A · Original sound',1250)
}

function radio(){
 if(!menu('radio','Sound & radio','<section id="mixBox" aria-label="Sound comparison"><div class="driveChoice" role="group" aria-label="Driving sound"><button id="mixA">A · Original</button><button id="mixB">B · Cinema</button></div><div class="between"><button id="previewSound">Play comparison</button><span class="sub" id="sceneCaption">London & Amboseli</span></div></section>'+[4,5,0,1,2,3].map(id=>{let [name,track,style]=stations[id];if(id===4){const e=S.transition?.era??S.era;track=sound.pursuitOn?'Redline':soundtrack[e];style=years[e]+(e<3&&sound.cinema?' · Adapts to speed':' · Follows the year')}return '<button data-band="'+id+'" class="row">'+(id===3?icon('muted'):'<span class="eq"><i></i><i></i><i></i><i></i><i></i></span>')+'<div><b>'+name+'</b><div class="sub">'+track+(style?' · '+style:'')+'</div></div>'+icon('check')+'</button>'}).join('')+'<label class="mix">Music<input id="musicSlider" aria-label="Music volume" type="range" value="'+(sound.volume*100)+'"></label><label class="mix">Engine & street sounds<input id="fxSlider" aria-label="Engine and street sounds volume" type="range" value="'+(sound.fx*100)+'"></label><button class="primary full" id="back">Done</button>'))return;
 $('mixA').onclick=()=>chooseSound(false);$('mixB').onclick=()=>chooseSound(true);
 $('previewSound').onclick=previewSound;
 chooseSound(sound.cinema!==false);
 function refresh(){
 document.querySelectorAll('[data-band]').forEach(b=>{let on=+b.dataset.band===sound.index;b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',on);b.lastElementChild.style.visibility=on?'visible':'hidden'});
 }
 document.querySelectorAll('[data-band]').forEach(b=>b.onclick=()=>{
 stopDemo();sound.muted=false;const ready=sound.ready;sound.index=+b.dataset.band;
 sound.init();if(ready)sound.tune(sound.index);sound.mix();save();refresh();updateHud()
 });
 for(let [id,key] of [['musicSlider','volume'],['fxSlider','fx']]){
 $(id).oninput=e=>{stopDemo();sound.muted=false;sound.init();sound[key]=e.target.value/100;sound.mix();save();updateHud()}
 }
 refresh();$('back').onclick=closeMenu
}
function pause(){
 if(S.free)return cityPause();
 if(!menu('pause',S.running?'Drive paused':'How to drive',(S.night?'<p class="help"><b>Miami nights</b> follows a 12.2 km circuit traced on satellite imagery. Tap the small map to start at any of seven viewpoints around the bay. Drag the road to look sideways or press H for the hood camera. Film ride follows the car through the harbour and slows for the elevated Biscayne ramp. Tap the road to take over. Open World tour to switch to the other places, vehicles and years.</p>':'')+''+(S.night?mapCredit:scenic?tourCredit:'')+'<p class="sub">'+S.land.road+' · '+S.land.city+' · '+years[S.era]+'</p><div class="opts"><button id="toMap">'+icon('map')+'World tour</button><button id="toPhoto">'+icon('camera')+'Photo</button><button id="filmAgain">'+icon('film')+'Film ride</button></div><p class="help"><b>Just relax.</b> Cruise follows the road and keeps your speed. Steer whenever you like. Braking turns cruise off. Tap the wheel to bring it back. Tap the road to hide or show the dashboard.</p><p class="help"><b>Look around.</b> Stop at the café, watch the chess players, see a proposal or follow a boat. Drag the Waterfront view sideways to pan. Use the arrows to move between scenes. Portrait shows a detailed still of the moment. Time Radio changes the music with the year. Film ride follows your vehicle. Turn on street stops for occasional close-ups. Tap the road to return.</p><p class="help">'+(matchMedia('(pointer:coarse)').matches?'Hold the left or right control to steer. The wide pedal brakes. The tall pedal accelerates.':'Use <b>WASD</b> or the <b>arrow keys</b> to drive. <b>C</b> toggles cruise, <b>M</b> opens the map, <b>R</b> tunes the radio and <b>P</b> takes a photo.')+'</p>'+(scenic&&!S.night?'<button class="toggle" id="streetStops"><i></i>Street stops during Film ride</button>':'')+(scenic?'<div class="detailOption"><button class="toggle" id="detailMode"><i></i>Cinematic detail</button><span>Detailed scenery and reflections. Turn off for a lighter drive.</span></div>':'')+'<p class="help"><b>Time travel.</b> Tap the location to pick a year and place. Auto tour takes you to a new country about every 75 seconds at cruising speed. Change year cycles through all five rides. Steer into a different lane when the dates appear to choose your next year.</p><button class="primary full" id="resume">'+icon('play')+(S.running?'Resume drive':'Start driving')+'</button>'))return;
 if(scenic&&!S.night){
  const b=$('streetStops'),refresh=()=>{b.classList.toggle('active',!!S.stops);b.setAttribute('aria-pressed',!!S.stops)};
  refresh();b.onclick=()=>{S.stops=!S.stops;save();refresh()}
 }
 if(scenic){
  const b=$('detailMode');
  function showDetail(){b.setAttribute('aria-pressed',Night.detail);b.classList.toggle('active',Night.detail)}
  showDetail();b.onclick=()=>{
   Night.detail=!Night.detail;showDetail();
   try{localStorage.setItem('sun.light8',Night.detail?'high':'low')}catch(e){}
  }
 }
 $('filmAgain').onclick=filmRide;$('filmAgain').disabled=!!S.transition||pending;
 $('toMap').disabled=!!S.transition||pending;$('toPhoto').disabled=!!S.transition||pending;
 $('resume').onclick=()=>{closeMenu();start()};$('toMap').onclick=travel;$('toPhoto').onclick=()=>{closeMenu();photo()}
}
let photoUrl;
 function photoPreview(show){
 $('postcard').hidden=!show;$('saveShot').hidden=!show;$('previewShot').hidden=show;
 $('changeView').textContent=show?'Back':noCar?'Show ride':'Scenery only'
 }
 function photo(){
 if(panel.open)return;
 if(S.transition||pending){notify('Photo mode available on arrival');return}
 cinema(false);clearInput();resize(true);photoMode=true;noCar=false;
 app.classList.add('clean');$('capture').hidden=false;photoPreview(false);
 function render(){
 scenery(S,noCar);
 const out=buf(W,H,(c)=>{
 c.drawImage(view,0,0);let sz=min(H*.06,W*.076);
 c.fillStyle=gradient(c,0,H-sz*3.8,0,H,'#0a0a2400','#0a0a24cf');c.fillRect(0,H-sz*3.8,W,sz*3.8);
 c.fillStyle='#fff7ed';c.font=sz+'px Cond';c.fillText(S.land.city.toUpperCase()+'  /  '+(S.history?.year??years[S.era]),sz*.72,H-sz*1.2);
 c.font='bold '+sz*.45+'px DM';c.fillText((S.night?Night.district(S.z):S.land.road)+' · '+S.land.nation,sz*.75,H-sz*.59);
 c.textAlign='right';c.font=sz*.85+'px Ink';c.fillStyle='#ffc4ab';c.fillText('Sundown Drive',W-sz*.65,H-sz*.68);
 if(S.night||scenic){
  c.textAlign='left';c.fillStyle='#c7d2e6';c.font=sz*.265+'px DM,Arial';
  c.fillText(!S.night?'Scenic circuit · EOX IT Services GmbH, Sentinel-2 cloudless, CC BY 4.0':'Skyline adapted from Daniel Christensen · CC BY-SA 3.0   /   Coastline © EOX · Sentinel-2',sz*.75,H-sz*.16,W-sz*1.5)
 }
 });
 if(photoUrl)URL.revokeObjectURL(photoUrl);
 const binary=atob(out.toDataURL('image/jpeg',.95).split(',')[1]);
 const bytes=Uint8Array.from(binary,s=>s.charCodeAt(0));
 photoUrl=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
 $('postcard').src=$('saveShot').href=photoUrl;
 $('saveShot').download='Sundown-'+S.land.id+'-'+years[S.era]+'.jpg';
 }
 $('previewShot').onclick=()=>photoPreview(true);
 $('changeView').onclick=()=>{if(!$('postcard').hidden){photoPreview(false);return}noCar=!noCar;$('changeView').textContent=noCar?'Show ride':'Scenery only';render()};render()
}
function leavePhoto(){photoMode=false;$('capture').hidden=true;app.classList.remove('clean');$('saveShot').removeAttribute('href');$('postcard').removeAttribute('src');if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=null;noCar=false;resize();liveScenery(0,scenery,false)}
function mute(){sound.muted=!sound.muted;if(sound.muted&&demo)stopDemo();if(!sound.muted)sound.init();sound.mix();save();updateHud()}
for(let [id,fn] of Object.entries({watch:()=>S.free?enterCity(!S.trial):filmRide(),waterfront:()=>showScene(3),peek:()=>showScene(),scenePrev:()=>showScene(stopView.kind-1),sceneNext:()=>showScene(stopView.kind+1),returnRoad:leaveScene,portrait:flipPortrait,sketch:showSketch,sceneReplay:replayScene,sceneLens:sceneLens,flock:sceneAction,listen:()=>{if(stopView?.quiet){stopView.quiet=false;sound.muted=false;sound.init();sound.mix();save()}else mute();tagScene()},begin:()=>start(),nav:bayMap,travel,radio,mute,pauseBtn:pause,cruise,photo,exitShot:leavePhoto}))$(id).onclick=fn;
let quayDrag;
const quayPane=$('scenes');
quayPane.addEventListener('pointerdown',e=>{
 if(stopView?.quiet&&!e.target.closest('#listen')){
  sound.init();stopView.quiet=false;tagScene()
 }
},{capture:true});
quayPane.onpointerdown=e=>{
 if(stopView?.kind!==3||e.target.closest('button,input'))return;
 // Take over where the moving family or boat is actually framed.
 const start=(S.history&&typeof Marina!=='undefined'&&Marina.shoreView?
  Marina.shoreView(S,stopView).offset:null)??stopView.scroll??0;
 quayDrag={x:e.clientX,y:e.clientY,id:e.pointerId,start,yaw:stopView.yaw,pitch:stopView.pitch};
 quayPane.setPointerCapture(e.pointerId)
};
quayPane.onpointermove=e=>{
 if(!quayDrag||e.pointerId!==quayDrag.id||stopView?.kind!==3)return;
 const delta=(e.clientX-quayDrag.x)/innerWidth;
 if(stopView.look){
  stopView.yaw=quayDrag.yaw-delta*min(2.32,innerWidth/innerHeight*1.8);
  stopView.pitch=clamp(quayDrag.pitch+(e.clientY-quayDrag.y)*1.66,-1.45,1.44);
  return
 }
 if(abs(delta)<.01)return;
 if(stopView.follow){stopView.follow=false;stopView.changed=stopView.t-2.8;stopView.track=0;tagScene()}
 const limit=S.history?3.2:.64;
 if(S.history)stopView.fixedPan=true;
 stopView.scroll=clamp(quayDrag.start+delta,-limit,limit)
};
quayPane.onpointerup=quayPane.onpointercancel=quayPane.onlostpointercapture=()=>{quayDrag=null};
async function jump(to,era,automatic=false){
 if(pending||S.transition)return;
 $('lanes').hidden=true;pending=true;
 if(!automatic){
  clearInput();S.running=true;S.cruise=true;updateHud();
  if(!images[backdrop(lands[to],era)]||!images[rides[era].asset])notify('On the way to '+lands[to].city+'…')
 }
 let timeout;
 try{
  await Promise.race([prepare(lands[to],era),new Promise((_,no)=>{timeout=setTimeout(no,12000)})]);
  S.eraBefore=S.era;
  S.transition={to,era,origin:to===S.land.i?S.origin:S.z,t:0,duration:automatic?4.6:3.3};
  if(era===3&&scenic&&Night.hood){Night.hood=false;updateHud()}
  if(sound.index===4&&era!==S.era)sound.tune(4,era,true);
  sound.jump();clearTimeout(timer);$('announce').classList.remove('shown')
 }catch(e){
  notify('Couldn’t load this route · Try the map again');
  if(automatic)S.length=S.z+rides[S.era].leg;
  S.announced=0;S.arrival=0
 }finally{clearTimeout(timeout);pending=false}
}
function cross(dt){
 const k=S.transition;
 if(!k)return;
 k.t+=dt/k.duration;
 if(k.t<1)return;
 S.transition=null;S.origin=k.origin;S.land=lands[k.to];S.era=k.era;
 S.length=S.z+rides[S.era].leg;S.announced=0;S.arrival=0;
 visit();updateHud();
 notify('<b>'+S.land.city+'</b>'+years[S.era]+' · '+(S.era===4?'Three-wheel cyclecar':rides[S.era].name),2400,false)
}
function press(key,value){
 // No delayed stunt when the player turns the ignition back on.
 if(value&&(S.parked||S.stopping)&&(key==='jump'||key==='boost'))return;
 if(value&&(key==='trimLeft'||key==='trimRight')&&(!S.free||S.trial||S.era!==1||S.lastLight))return;
 if(panel.open||photoMode||stopView||S.tripod||pending&&S.free)return;
 if(typeof DriveTake!=='undefined'&&!DriveTake.action(key,value))return;
 if(value)takeWheel(true);
 if(value&&!S.running)start(key==='up'||key==='down');
 if(value&&S.opening){S.opening=null;S.burst=S.sprint=0;$('announce').classList.remove('shown')}
 if(S.free&&(key==='left'||key==='right')&&!!keys[key]!==value)Arcade.signal(S,key==='left'?-1:1,value);
 if(value&&!keys[key]&&typeof Arcade!=='undefined'){
  if(S.air==null)Arcade.clear(S);
  if(key==='jump')Arcade.lift(S);
  if(key==='boost')Arcade.power(S)
 }
 keys[key]=value;
}
document.querySelectorAll('[data-key]').forEach(b=>{
 b.oncontextmenu=e=>e.preventDefault();
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('press');press(b.dataset.key,true)};
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{b.classList.remove('press');press(b.dataset.key,false)}
});
const dirs={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',ShiftLeft:'boost',ShiftRight:'boost',KeyX:'hand',Comma:'trimLeft',Period:'trimRight'};
window.addEventListener('keydown',e=>{
 if(typeof RiverFilm!=='undefined'&&RiverFilm.key(e))return;
 if(S.lastLight)return;
 if(typeof DriveTake!=='undefined'&&DriveTake.key(e))return;
 if(e.altKey||e.metaKey||e.ctrlKey)return;
 if(S.tripod&&!panel.open&&Tripod.key(e))return;
 if(S.land.harbour&&!panel.open&&!photoMode&&!e.repeat){
  if(e.code==='KeyU'&&!stopView){e.preventDefault();Tripod.enter();return}
  if(e.code==='KeyI'&&!stopView){e.preventDefault();Chronicle.stop(S);return}
  if(e.code==='KeyY'&&Chronicle.menu){e.preventDefault();Chronicle.menu();return}
  if(e.code==='KeyK'&&stopView&&Chronicle.keep){e.preventDefault();Chronicle.keep();return}
 }
 if(e.code==='KeyN'&&(!panel.open||panel.className==='radio')){if(!e.repeat)toggleSound();return}
 if(panel.open)return;
 if(S.film&&!e.repeat){e.preventDefault();endFilm();return}
 if(stopView){
  if(e.repeat)return;
  if(e.code==='Escape'||e.code==='KeyL')leaveScene();
  else if(e.code==='ArrowRight')showScene(stopView.kind+1);
  else if(e.code==='ArrowLeft')showScene(stopView.kind-1);
  else if(e.code==='KeyP')flipPortrait();
  else if(e.code==='KeyJ')showSketch();
  else if(e.code==='KeyR')replayScene();
  else if(e.code==='KeyZ')sceneLens();
  else if(e.code==='KeyV'){mute();tagScene()}
  else if(e.code==='Space'){e.preventDefault();sceneAction()}
  return
 }
 if(photoMode){if(e.code==='Escape'||e.code==='KeyP')leavePhoto();return}
 if(e.code==='Escape'&&app.classList.contains('cinema')){cinema(false);return}
 if(Object.hasOwn(queueKeys,e.code)){
  if(!e.repeat&&canQueue()){e.preventDefault();queueStreet(queueKeys[e.code])}
  return
 }
 if(e.target===turnCue&&e.code==='Space'){e.preventDefault();if(!e.repeat)chooseTurn();return}
 if(dirs[e.code]){e.preventDefault();press(dirs[e.code],true);return}
 if(e.repeat)return;
 if(e.code==='Enter'&&document.activeElement.tagName==='BUTTON')return;
 let fn={KeyZ:detailLens,KeyB:()=>showScene(3),KeyH:switchLens,KeyG:changeVista,KeyF:filmRide,KeyL:()=>showScene(),KeyC:cruise,KeyM:travel,KeyR:radio,KeyP:photo,KeyV:mute,Escape:pause,Enter:()=>start(),KeyQ:recover,KeyT:()=>enterCity(true)}[e.code];if(fn){e.preventDefault();fn()}
});
window.addEventListener('keyup',e=>{
 if(S.lastLight||typeof DriveTake!=='undefined'&&DriveTake.watching)return;
 const key=dirs[e.code];if(!key)return;
 if(panel.open||photoMode||stopView)keys[key]=false;else press(key,false)
});
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{
 if(S.lastLight||typeof DriveTake!=='undefined'&&DriveTake.enabled())return;
 if(document.hidden)stopDemo();clearInput();if(document.hidden&&S.running&&!panel.open&&!photoMode&&!stopView&&!S.tripod)pause();sound.mix();
 if(!document.hidden&&sound.ready&&sound.ctx.state!=='running')sound.ctx.resume().catch(()=>{})
});
function routeOptions(){
 const next=stepYear(S.era,1),prior=stepYear(S.era,-1);
 return S.timeline?[prior,next,S.era]:[prior,S.era,next]
}
function simulate(dt){
 S.time+=dt;
 if(typeof Chronicle!=='undefined'&&(S.land.harbour||Chronicle.current))Chronicle.advance(S,dt);
 if(stopView){
  // A manual portrait holds the actors on the precise frame selected.
  // Film ride uses a moving close view and must still reach the next stop.
  if(!stopView.portrait||S.film||stopView.kind===3)stopView.t=S.history&&!stopView.recall?S.history.elapsed:stopView.t+dt;
  return
 }
 if(!S.running)return;
 if(S.free){if(pending)return;if(!Night.drag)Night.orbit*=Math.exp(-dt*2.4);if(S.opening)runInput(dt);else if(!S.land.harbour||!Chronicle.drive(S,dt))Arcade.motion(S,dt);return}
 const lastPace=S.speed;
 const d=(keys.right?1:0)-(keys.left?1:0);
 S.steer=lerp(S.steer,d,1-Math.exp(-dt*8));S.braking=!!keys.down;S.follow=lerp(S.follow,S.steer,1-Math.exp(-dt*3.8));
 const k=S.transition,ride=rides[S.era],target=k?rides[k.era]:ride;
 const blend=k?ease(k.t):0;
 if(typeof Arcade!=='undefined')Arcade.road(S,dt);
 const sprint=S.era===3&&S.sprint>0&&!k;
 const top=lerp(ride.max,target.max,blend);
 const limit=sprint?57:top*(1+.225*(S.boost||0)),acc=lerp(ride.acc,target.acc,blend);
 let cruising=S.night?Night.cruise(S.z):lerp(ride.cruise,target.cruise,blend);
 if(scenic&&!S.night&&S.cruise&&cruising>45){
  const turn=(L,offset)=>{
   const r=Tour.route(L),z=S.z-(offset||0);
   const a=r.frame(z),b=r.frame(z+28),c=r.frame(z+60),d=r.frame(z+87);
   return max(1-a.u*b.u-a.v*b.v,1-b.u*c.u-b.v*c.v,.69*(1-c.u*d.u-c.v*d.v))
  };
  const curve=lerp(turn(S.land,S.origin),k?turn(lands[k.to],k.origin):0,blend);
  cruising*=1-.49*ease((curve-.006)/.095)
 }
 if(S.braking){if(S.cruise){S.cruise=false;updateHud()}S.speed=max(0,S.speed-acc*2.2*dt)}
 else if(sprint)S.speed+=dt*15*(1-.4*(S.speed/57)**2);
 else if(keys.up||S.burst>0)S.speed+=dt*acc*(1+.75*(S.boost||0))*(1-.46*S.speed/limit);
 else if(S.cruise){
  // Carry cruising speed through the dissolve, including the much slower saddle.
  const change=k&&ride!==target?(target.cruise-ride.cruise)*6*k.t*(1-k.t)/k.duration:0;
  S.speed+=clamp(cruising-S.speed,min(-max(acc,26),change-9)*dt,max(acc*.84,change+9)*dt)
 }
 else S.speed=max(0,S.speed-acc*(S.speed>cruising*.19?.126:.29)*dt);
 S.speed=min(S.speed,S.era===3&&!k&&!sprint?max(limit,lastPace-dt*6):limit);
 S.z+=S.speed*dt/3.6;
 if(typeof Arcade!=='undefined')Arcade.cadence(S,dt);
 else S.gait+=dt*2*PI*min(1,S.speed/5)*(.82+.041*min(S.speed,30));
 S.tire=clamp(S.tire+S.steer*dt*4.9*min(1,S.speed/18),-3.98,3.98);
 if(S.cruise&&!d&&(S.night||!S.tour||S.length-S.z>ride.leg*.112||k))S.tire*=Math.exp(-dt*.56);
 flow(S,dt,cruising);
 if(S.night){const m=Night.laneLimit(S.z);S.tire=clamp(S.tire,-m,m);Night.drive(S,dt);return}
 if(scenic)Night.tourDrive(S,dt);
 if(k){cross(dt);return}
 if(!S.tour||pending)return;
 const left=S.length-S.z;
 if(left<ride.leg*.112&&!S.announced){
  S.announced=1;notify('Next stop · '+lands[(S.land.i+1)%lands.length].city,1850)
 }
 if(left<ride.leg*.073){
  // An overtaking car must never take away a time gate.
  const choice=S.blocked?S.blocked*2:S.tire;
  const lane=choice<-1.66?0:choice>1.66?2:1,opts=routeOptions();
  if(S.arrival!==lane+1){
   S.arrival=lane+1;$('lanes').hidden=false;
   let tabs=$('lanes').children;
   if(tabs)for(let j=0;j<3;j++){
    tabs[j].textContent=(j===0?'← ':'')+(opts[j]===S.era?'Stay · ':'')+years[opts[j]]+(j===2?' →':'');
    tabs[j].classList.toggle('active',j===lane)
   }
  }
  if(left<=0)jump((S.land.i+1)%lands.length,opts[lane],true)
 }
}
let last=0,update=0,prevSpeed=-1,samples=0,sampleTime=0;
function pace(ms){
 // Street Preview measures its own work. A late callback does not mean
 // drawing was slow, and the tour must not inherit a backlog from a city.
 if(scenic&&(S.free||S.lastLight)){sampleTime=samples=0;return}
 // Lower pixel count only on sustained slow frames, keeping the UI at native resolution.
 if(!S.running||ms>650||ms<3||S.transition||panel.open||photoMode)return;
 if((S.night||scenic)&&ms>90&&samples>=3&&sampleTime/samples>75){
  // React early when several heavy frames arrive together on a phone.
  Night.budget=max(S.free?234000:318000,min(W*H,Night.budget)*.69);samples=sampleTime=0;return
 }
 sampleTime+=ms;samples++;
 if(samples<(S.night?26:38)&&sampleTime<(S.night?1100:1800))return;
 let fps=1000*samples/sampleTime;sampleTime=samples=0;
 if(S.night||scenic){
  if(fps<32)Night.budget=max(S.free?234000:318000,min(W*H,Night.budget)*(fps<25?.73:.87));
  if(fps>48&&Night.budget<W*H)Night.budget=min(1420000,W*H,Night.budget*1.1);
  return
 }
 if(fps<37&&W*H>810000){pixels=Math.max(788000,Math.round(W*H*.79));resize()}
 else if(fps>56&&pixels<1970000){pixels=Math.min(2080000,pixels*1.09);resize()}
}
// Optional local diagnostics. These are wall times between callbacks and
// synchronous scenery calls. They do not measure GPU or compositor time.
const frameSamples=[];
// Apply only to interactive city views. The director, photo mode and pixel
// tests still call scenery with their own resolution. Do not adapt to tab
// suspension or an encoder stall when the renderer itself is fast.
const streetPreview=(()=>{
 const modes=['Auto','Detail','Fast'];
 const tiers=[1420000,1180000,980000,818000,352000,234000,150000],normal=3;
 let index=normal,slow=0,fast=0,stalls=0,over=0,mode=0,compact=null,moving=false;
 function clear(){slow=fast=stalls=over=0}
 function set(n){
  if(!Number.isInteger(n)||n<0||n>=modes.length)return;
  mode=n;index=normal;clear();frameSamples.length=0
 }
 function feedback(ms,running){
  if(mode!==0||!Number.isFinite(ms)||ms<0)return;
  if(moving!==running){moving=running;clear()}
  const limit=tiers.length-(running?1:2);
  slow=ms>(index<normal?33:65)?slow+1:0;
  fast=ms<(index<=normal?19:27)?fast+1:0;
  stalls=ms>250?stalls+1:0;
  // Catch sustained, uneven overload too. Count at most 40 ms per draw,
  // and let faster draws pay it back before changing a tier.
  over=Math.max(0,over+Math.min(ms,90)-50);
  if(stalls>=2){
   // At this cost the simulation would lose time to its fixed-step cap.
   // A single expensive texture load is not enough to lower quality.
   index=Math.max(index,limit);clear()
  }else if(slow>=4||over>=160){
   if(index<limit)index++;
   clear()
  }else if(fast>=40){
   if(index>(running?0:normal))index--;
   clear()
  }
 }
 function budget(ceiling=tiers[0]){
  return mode===1?tiers[normal]:mode===2?tiers.at(-1):Math.min(ceiling,tiers[index])
 }
 function present(cap){
  // The lowest tier already has exactly the pixels needed for an exterior
  // frame. Let CSS scale them once. Keep a full surface for weather strokes
  // and cabin instruments. The HUD uses its own canvas and DOM elements.
  if(compact&&(W!==compact.w||H!==compact.h))compact=null;
  if(!compact&&S.painted&&S.land?.harbour&&S.era===1&&Night.roadster&&!Night.hood&&!S.tripod&&typeof Cabin!=='undefined')Cabin.warm?.(W,H);
  if(cap!==tiers.at(-1)||S.transition||Night.hood||['uk','jp','ca','no'].includes(S.land.id)){
   if(compact){compact=null;resize()}
   return
  }
  if(compact||W*H<=2*cap)return;
  const q=Math.sqrt(cap/(W*H)),w=Math.round(W*q),h=Math.round(H*q);
  // Reject aspect ratios where a second rounding in Night.size would
  // change the internal frame by a pixel when the cockpit comes into view.
  const r=Math.min(1,Math.sqrt(cap/(w*h)));
  if(Math.round(w*r)!==w||Math.round(h*r)!==h)return;
  compact={w,h};W=view.width=w;H=view.height=h;g.imageSmoothingQuality='low'
 }
 function panel(){
  return '<div class="previewChoice"><strong>Live picture</strong>'+
   '<div class="driveChoice" role="group" aria-label="Live picture quality">'+
   modes.map((name,i)=>'<button id="preview-'+i+'">'+name+'</button>').join('')+
   '</div><p class="help">Auto responds to draw time. Use Fast for slower devices or Detail for the richer view. Only the live picture changes.</p></div>'
 }
 function bind(){
  function sync(){
   modes.forEach((_,i)=>{
    const e=$('preview-'+i);
    e.setAttribute('aria-pressed',mode===i);
    e.classList.toggle('chosen',mode===i)
   })
  }
  modes.forEach((_,i)=>{$('preview-'+i).onclick=()=>{set(i);sync()}});
  sync()
 }
 return {feedback,budget,panel,bind,set,present,get mode(){return mode}}
})();
function liveScenery(gap,draw=scenery,measure=true){
 if(photoMode||document.hidden)return draw(S);
 if(!scenic||(!S.free&&!S.lastLight)||stopView){streetPreview.present();return draw(S)}
 const usual=Night.budget,cap=streetPreview.budget();
 streetPreview.present(cap);
 const start=performance.now();
 Night.budget=cap;
 try{
  if(S.tripod)Tripod.paint(S,draw);else draw(S);
  if(measure&&(S.painted||S.lastLight)){
   const ms=performance.now()-start;
   if(frameProbe)countFrame(gap,ms);
   if(!panel.open&&!pending&&!S.transition&&!(still&&fadeTime>0))
    streetPreview.feedback(ms,!!(S.running||S.lastLight))
  }
 }finally{Night.budget=usual}
}

function countFrame(gap,ms){
 const cap=Math.round(Night.budget/1000),moving=!!(S.running||S.lastLight);
 const lastSample=frameSamples.at(-1);
 if(lastSample&&(lastSample[2]!==cap||lastSample[3]!==moving))frameSamples.length=0;
 frameSamples.push([gap,ms,cap,moving]);
 if(frameSamples.length>20)frameSamples.shift();
 const n=frameSamples.length,mean=i=>Math.round(frameSamples.reduce((a,b)=>a+b[i],0)/n);
 const readout=$('frameMeter');
 readout.hidden=false;
 readout.textContent='Last '+n+'  ·  '+mean(0)+' ms gap  ·  '+mean(1)+' ms draw'+
  (scenic?'  ·  '+cap+'k cap':'')
}
function tick(now){
 requestAnimationFrame(tick);
 const delta=now-last;
 if(!S.running&&!stopView&&delta<(S.free?66:S.night?70:50)&&!S.transition)return;
 let dt=min(.25,delta*.001);last=now;
 if(panel.open||document.hidden||photoMode){if(frameProbe)frameSamples.length=0;if(streetSurvey)streetSurvey.interrupt();sound.tick(S,false);return}
 if(typeof RiverFilm!=='undefined'&&RiverFilm.tick(dt)){
  if(streetSurvey)streetSurvey.interrupt();
  return
 }
 const mark=streetSurvey?performance.now():0;
 if(!stopView)pace(delta);else if(!stopView.look)Marina.pace(delta);
 if(!routeClock(dt)&&(typeof DriveTake==='undefined'||!DriveTake.advance(dt))){
 let count=Math.ceil(dt/.025);
 for(let k=0;k<count;k++)simulate(dt/count)
 }
 advanceFilm(dt);sound.tick(S,keys.up||!!S.opening?.gas);
 const drawnAt=streetSurvey?performance.now():0;
 if(stopView){
  streetPreview.present();shoot(S,stopView,streetPreview.mode);
  if(!S.painted){S.painted=true;app.classList.remove('loading')}
  dissolve(dt);
  if(streetSurvey)streetSurvey.add(S,now,dt,drawnAt-mark,performance.now()-drawnAt,stopView.kind);
  return
 }
 const limit=streetSurvey?streetPreview.budget():0;
 liveScenery(delta);
 if(streetSurvey)streetSurvey.add(S,now,dt,drawnAt-mark,performance.now()-drawnAt,null,limit);
 if(!S.painted){S.painted=true;app.classList.remove('loading')}dissolve(dt);
 if(now-update>58){
 drivingHud();
 if(S.night&&$('road').textContent!==Night.district(S.z))$('road').textContent=Night.district(S.z);
 let v=Math.round(S.speed);
 if(v!==prevSpeed||S.era!==S.dialEra||S.free||S.shift||S.era===3){S.dialEra=S.era;$('speed').textContent=v;$('gear').textContent=S.era===3?(S.reverse?'BACK':['REST','WALK','TROT','CANTER','GALLOP'][S.gaitMode||0]):v>0?(S.free&&S.reverse?'R':(S.free||S.night||S.era===1)?'D'+(S.gear||((sound.ratio||0)+1)):'D'):S.running?'N':'P';drawDial();prevSpeed=v}
 if(S.running&&!app.classList.contains('cinema')&&now-(S.mapAt||0)>95){drawMap();S.mapAt=now}update=now
 }
}
window.addEventListener('resize',()=>{resize();
 // The relay redraws via resizeUI once the requested city's art is ready.
 // Never draw a skipped city during a film handover.
 if(S.lastLight)return;
 if(stopView){shoot(S,stopView,streetPreview.mode);return}
 if(!photoMode){liveScenery(0,scenery,false);return}
 let old=noCar,preview=!$('postcard').hidden;photo();if(old)$('changeView').click();if(preview)photoPreview(true)
});
function awaitFallback(){prepare(S.land,S.era).then(updateHud).catch(()=>notify('Please reload to retry',6000))}
if(typeof Chronicle!=='undefined'){
 window.addEventListener('pagehide',Chronicle.store);
 if(typeof RiverDrive!=='undefined'){
  $('takeRiver').onclick=()=>rideAlong();
  $('fourTurns').onclick=()=>rideAlong(true);
  $('seeFamily').onclick=()=>Chronicle.menu()
 }
 $('riverTime').onclick=$('sceneTime').onclick=()=>Chronicle.menu?.();
 $('riverPhoto').onclick=()=>Chronicle.keep?.();
 $('ignition').onclick=()=>Chronicle.stop(S);
 Tripod.bind()
}
resize();initTextures();updateHud();
Promise.allSettled((scenic?(S.free?cityAssets(S.land,S.era):premiere>=0?['us',backdrop(S.land,S.era),'map-us',rides[S.era].asset,...lifeAssets(S.era),...materials]:['jp','ev','map-jp','leaf-0',...materials]):['us','coupe','palm',...(S.night?['skyline','ev','port','collins','towers','watson','bay','grit','slab']:[])]).map(load)).then(items=>{
 if(scenic&&!S.free&&!S.night&&S.land.id==='jp'){
  if(!images.jp||!images.ev){S.land=lands[0];awaitFallback()}
  else if(S.tour)prepare(lands[2],S.timeline?2:1).catch(()=>{})
 }
 if(!scenic&&S.night&&(items[3].status!=='fulfilled'||items[2].status!=='fulfilled')){S.night=false;updateHud()}
 if(S.history&&typeof PortWarm!=='undefined')PortWarm.request(S);
 if(items.some(r=>r.status==='rejected'))notify('Some artwork failed to load · Reload to retry',6500);
 prepareLife(S.era);if(S.night||scenic)load('dinners').catch(()=>{});drawMap();document.fonts.ready.then(drawMap);
 if(premiere>=0&&scenic&&!S.running&&!stopView&&!pending&&!panel.open&&!S.night&&(S.land.harbour?images.oldport:S.land.id==='us'&&images.us)&&images.vessels&&(premiere===3||images[stories[premiere]])){
  showScene(premiere,true);
  if((premiere===0||premiere===2||destination==='chess')&&stopView&&new URLSearchParams(location.search).get('view')!=='wide'){
   stopView.closeUp=true;tagScene()
  }else if(stopView&&new URLSearchParams(location.search).get('view')==='wide'){
   stopView.closeUp=false;tagScene()
  }
 }
 if(typeof LastLight!=='undefined'&&LastLight.active)LastLight.mount();
 else {
  if(typeof DriveTake!=='undefined'&&document.body)DriveTake.mount();
  requestAnimationFrame(tick);
  if(S.history&&S.land.harbour&&!S.trial&&typeof location!=='undefined'&&typeof RiverFilm!=='undefined'){
   const feature=RiverFilm.choice(new URLSearchParams(location.search).get('watch'));
   if(feature)requestAnimationFrame(()=>{
    if(panel.open||stopView||S.running)return;
    Chronicle.menu();$(feature.button)?.focus?.()
   })
  }
 }
});
