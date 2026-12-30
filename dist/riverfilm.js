'use strict';
// The small live cinema is a reader for the same editable stop decisions
// consumed by tools/director.cjs. It never imports a visit into the album.
const RiverFilm=(()=>{
 // Only these local decisions can be selected by a URL or by the calendar.
 // The recording itself supplies every chapter, visit and camera change.
 const catalogue=Object.freeze([
  {id:'septembers',button:'riverScreen',title:'Septembers',length:'1:38',site:0,first:'2021-09-17',score:true},
  {id:'pearwood',button:'riverPearwood',title:'Pearwood',length:'0:29',site:1,first:'1959-09-17',score:false}
 ].map(Object.freeze));
 const choice=id=>catalogue.find(item=>item.id===id);
 function compile(reel,A=Almanac){
  const check=(condition)=>{if(!condition)throw Error('This screening needs a valid Montréal stop recording.')};
  const valid=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  check(reel?.schema==='sundown.camera/1'&&reel.city==='mtl'&&reel.scene==='stop');
  check([24,25,30,60].includes(reel.fps)&&valid(reel.frames,2,600*reel.fps)&&
   reel.frames*60%reel.fps===0&&valid(reel.stop,0,3)&&Array.isArray(reel.events)&&reel.events.length<=128);
  const duration=reel.frames*60/reel.fps,clocks=new Map(),chapters=[],shots=[];
  let date=A.date(reel.date),site=reel.stop,print=false,elapsed=0,chapter=-1,near=reel.closeUp!==false;
  function add(tick,arrival){
   if(arrival)chapters.push({tick,date,site,index:++chapter});
   shots.push({tick,date,site,elapsed,chapter,print,near,arrival,era:A.history(date,elapsed/60).era})
  }
  add(0,true);
  for(const e of reel.events){
   const last=shots.at(-1);
   check(Array.isArray(e)&&valid(e[0],last.tick+1,duration-1));
   const [at,action,d,k]=e;
   elapsed+=at-last.tick;
   if(action==='journey'){
    check(e.length===4&&valid(k,0,3));
    clocks.set(date,elapsed);
    date=A.date(d);site=k;elapsed=clocks.get(date)||0;print=false;near=true;
    add(at,true)
   }else if(action==='scene'){
    // Move within the same date. The people at the new stop have had
    // the same time to act as the ones the camera has just left.
    check(e.length===4&&valid(d,0,3)&&k===true&&d!==site);
    site=d;print=false;near=true;add(at,false)
   }else{
    check(action==='sketch'&&e.length===2&&site===0&&date>='2021-09-17');
    print=!print;add(at,false)
   }
  }
  return {shots,chapters,duration}
 }
 function player(reel,A=Almanac){
  const {shots,chapters,duration}=compile(reel,A);
  let tick=0,remainder=0,slot=-1,book,h;
  function to(target){
   let n=shots.length-1;
   // Command t is processed immediately before advancing to t + 1.
   while(n>0&&shots[n].tick>=target)n--;
   const s=shots[n],same=slot===n&&target>=tick;
   if(!same)book=A.create(s.date);
   h=book.advance((same?target-tick:target-s.tick+s.elapsed)/60);
   h.journey=target/60;
   tick=target;slot=n;
   return {shot:s,history:h,tick,ended:tick===duration}
  }
  function seek(n){
   if(!Number.isSafeInteger(n)||n<0||n>=chapters.length)throw Error('No such chapter.');
   remainder=0;return to(n?chapters[n].tick+1:0)
  }
  function advance(dt){
   if(!(Number.isFinite(dt)&&dt>=0))throw Error('The screening needs a forward clock.');
   const span=dt*60+remainder,n=Math.floor(span+1e-9);
   remainder=span-n;
   return to(Math.min(duration,tick+n))
  }
  return {chapters,duration,shots,advance,seek,get tick(){return tick}}
 }
 // The radio keeps its position under the short. Connect the instrumental
 // to the same master mute and restart with a short crossfade on a seek.
 // A missing or undecodable cue must leave the live foley available.
 function music(bus,read){
  let score=bus.index!==3&&bus.volume>0,dead=false,clip=null,opening=false;
  let source,level,origin=0,failed=false;
  function stop(){
   if(!source)return;
   const now=bus.ctx.currentTime,old=source,amp=level;
   amp.gain.cancelScheduledValues(now);
   amp.gain.setTargetAtTime(0,now,.014);
   old.onended=()=>{old.disconnect();amp.disconnect()};
   old.stop(now+.088);source=level=null
  }
  function sync(t,held,renew=false){
   if(dead||held||!score||bus.muted||!bus.ready||bus.volume<=0||failed){stop();return}
   const ctx=bus.ctx;
   if(!clip){
    if(!opening){
     opening=true;
     Promise.resolve().then(async()=>{
      const data=await read();
      if(dead)return;
      const wav=await ctx.decodeAudioData(data);
      if(!dead)clip=wav
     }).catch(()=>{failed=true})
    }
    return
   }
   if(t>=clip.duration){stop();return}
   const now=ctx.currentTime;
   if(source&&!renew&&Math.abs((now-origin)-t)<=.13)return;
   stop();
   source=ctx.createBufferSource();source.buffer=clip;
   level=ctx.createGain();level.gain.value=0;
   source.connect(level);level.connect(bus.master);
   level.gain.setTargetAtTime(Math.min(.94,bus.volume*1.03),now,.016);
   origin=now-t;source.start(now,t)
  }
  return {sync,stop,close(){dead=true;stop();clip=null},
   toggle(){if(!failed)score=!score;if(!score)stop()},
   get failed(){return failed},get on(){return score&&!failed}}
 }
 async function scoreBytes(){
  const response=await fetch('septembers.mp3');
  if(!response.ok)throw Error('No film score');
  return response.arrayBuffer()
 }
 function volumeLabel(){
  const track=$('filmScore');
  track.hidden=!live.sound;
  if(!live.sound){
   track.disabled=true;track.textContent=track.title='';track.setAttribute('aria-pressed',false);
   return
  }
  track.disabled=live.sound.failed||sound.volume<=0;
  track.setAttribute('aria-pressed',live.sound.on);
  track.textContent=live.sound.failed?'No score':live.sound.on?'Score on':'Score off';
  track.title=live.sound.failed?'The recording is unavailable':sound.volume<=0?'Raise Music in the radio settings':'Toggle the original score (M)'
 }
 function sync(force=false){
  const f=live.sound;
  if(!f)return;
  f.sync(live.player.tick/60,live.hold||document.hidden,force);
  if(f.failed&&!live.failure){live.failure=true;volumeLabel()}
 }
 function toggleScore(){
  if(!live?.sound||sound.volume<=0)return;
  live.sound.toggle();sync();volumeLabel();awaken()
 }
 let live=null;
 function labels(){
  const d=live.player.chapters[live.chapter].date;
  $('screening').classList.toggle('highControls',stopView.kind===3);
  $('filmDate').textContent=d.slice(0,4);
  $('filmYear').textContent=new Date(d+'T12:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
  $('filmBack').disabled=live.chapter===0&&live.player.tick<4;
  $('filmForward').disabled=live.chapter===live.player.chapters.length-1;
  $('filmPause').textContent=live.done?'Replay':live.hold?'Play':'Pause';
  $('filmVolume').textContent=sound.muted?'Unmute':'Mute';volumeLabel();
  view.setAttribute('aria-label',live.feature.title+' · '+d+' · '+OldPort.sceneNames[stopView.kind])
 }
 function awaken(){
  live.remaining=3.6;
  $('screening').classList.remove('rest')
 }
 function present(frame,explicit=false){
  const {shot,history}=frame,arrival=shot.chapter!==live.chapter;
  if(arrival||explicit||shot!==live.shot){
   if(!live.first&&!live.hold)cut((shot.arrival||explicit)?.81:.27);
   live.first=false;
   if(arrival||explicit||shot.site!==live.shot?.site){
    stopView={kind:shot.site,quiet:false,portrait:false,closeUp:shot.near,flight:-12,boom:-8,
     t:history.elapsed,arrival:shot.elapsed/60,changed:0};
    sound.move=-1;
    if(shot.site===0)sound.cafe();
    live.chapter=shot.chapter;
    if(arrival||explicit){live.caption=3;$('filmDate').hidden=false}
   }
   stopView.sketch=shot.print;stopView.lens=null;
   live.shot=shot;
   S.era=shot.era;S.history=history;
   if(arrival&&typeof PortWarm!=='undefined')PortWarm.request(S);
   labels()
  }
  S.history=history;stopView.t=history.elapsed;S.time=frame.tick/60;
  if(frame.ended&&!live.done){live.done=true;pause(true)}
 }
 function pause(on){
  if(!live)return;
  if(live.done&&!on)go(0);
  live.hold=on;
  sound.paused=on;sound.mix();sync();awaken();labels()
 }
 function go(index){
  if(!live||index<0||index>=live.player.chapters.length)return;
  live.done=false;live.still=true;
  present(live.player.seek(index),true);if(live.hold){fadeTime=0;still=null}sync(true);awaken()
 }
 function back(){
  if(!live)return;
  const j=live.chapter;
  go(live.player.tick-live.player.chapters[j].tick>138?j:Math.max(0,j-1))
 }
 function volume(){
  if(!live)return;
  sound.muted=!sound.muted;
  if(!sound.muted)sound.init();
  sound.mix();sync();labels();awaken()
 }
 function finish(reopen=true){
  if(!live)return;
  const {saved,feature}=live;
  live.sound?.close();
  live=null;
  cut(.57);Object.assign(S,saved.stored);stopView=saved.m;
  $('screening').hidden=true;
  app.classList.remove('inFilm');
  $('scenes').hidden=!stopView;
  sound.paused=false;sound.muted=saved.muted;sound.move=-1;
  clearInput();updateHud();if(stopView)tagScene();
  if(typeof PortWarm!=='undefined')PortWarm.request(S);
  sound.mix();
  if(reopen&&saved.dialog){
   Chronicle.menu();
   if(feature.button)$(feature.button)?.focus?.()
  }
 }
 function key(e){
  if(!live)return false;
  if(e.altKey||e.ctrlKey||e.metaKey)return true;
  if(e.code==='Tab'||e.code==='Enter'||e.code==='Space'&&e.target?.matches?.('#screening button')){awaken();return true}
  e.preventDefault();
  if(e.repeat)return true;
  if(e.code==='Escape')finish();
  else if(e.code==='Space'||e.code==='KeyP')pause(!live.hold);
  else if(e.code==='ArrowRight')go(live.chapter+1);
  else if(e.code==='ArrowLeft')back();
  else if(e.code==='KeyV')volume();
  else if(e.code==='KeyM')toggleScore();
  else awaken();
  return true
 }
 function bind(){
  const box=$('screening');
  box.onpointermove=box.onfocusin=()=>{if(live)awaken()};
  box.onclick=e=>{if(!live||e.target?.closest?.('button'))return;
   if(box.classList.contains('rest'))awaken();else pause(!live.hold)
  };
  $('filmPause').onclick=()=>pause(!live.hold);
  $('filmBack').onclick=back;
  $('filmForward').onclick=()=>go(live.chapter+1);
  $('filmVolume').onclick=volume;$('filmScore').onclick=toggleScore;
  $('filmReturn').onclick=()=>finish()
 }
 function tick(dt){
  if(!live)return false;
  if(live.remaining>0&&!live.hold){
   live.remaining-=dt;
   if(live.remaining<=0)$('screening').classList.add('rest')
  }
  if(live.hold&&!live.still){sync();sound.tick(S,false);return true}
  live.still=false;
  if(!live.hold)present(live.player.advance(dt));
  if(live.caption>0){live.caption-=dt;if(live.caption<=0)$('filmDate').hidden=true}
  if($('filmBack').disabled&&live.player.tick>=4)$('filmBack').disabled=false;
  sync();sound.tick(S,false);
  streetPreview.present();shoot(S,stopView,streetPreview.mode);
  dissolve(dt);return true
 }
 async function start(input){
  if(!S.history||!S.land.harbour||pending||live||S.trial||S.lastLight||S.opening||S.transition||S.film||photoMode||stopView?.look)return false;
  // Authoring tools can still pass a parsed recording directly. Only
  // the family film has a score. Unknown local edits use natural sound.
  const direct=input!==null&&typeof input==='object';
  const feature=direct?(catalogue.find(p=>p.first===input.date&&p.site===input.stop)||{title:'Montréal'}):
   choice(input??'septembers');
  if(!feature)return false;
  const dialog=panel.open,button=$(feature.button||'riverScreen'),status=$('riverStatus');
  if(dialog&&status)status.textContent='Preparing the waterfront…';
  if(!sound.muted)sound.init();
  pending=true;
  let next;
  try{
   if(!direct){
    const req=await fetch('reels/'+feature.id+'.json',{mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error'});
    if(!req.ok)throw Error('Cannot read the recording.');
    input=await req.json();
    if(input?.date!==feature.first||input.stop!==feature.site)throw Error('The recording changed.')
   }
   next=player(input);
   const files=new Set(['leaf-3','oldportcraft',...stories]);
   for(const e of new Set(next.shots.map(s=>s.era)))for(const f of cityAssets(S.land,e))files.add(f);
   await Promise.all([...files].map(load));
   if(dialog&&(!panel.open||button!==$(feature.button||'riverScreen')))return false
  }catch{
   if(dialog&&status)status.textContent='The screening could not load. Your visit is unchanged.';
   return false
  }finally{pending=false}
  const stored={};
  for(const k of ['time','history','era','running','parked','stopping','velocity','speed','rpm','drive','cruise','steer'])stored[k]=S[k];
  const saved={stored,m:stopView,muted:sound.muted,dialog};
  if(dialog)closeMenu();
  clearInput();
  Object.assign(S,{running:true,parked:true,stopping:false,speed:0,rpm:0,drive:false,velocity:0,cruise:false,steer:0});
  live={saved,feature,player:next,sound:feature.score?music(sound,scoreBytes):null,first:true,hold:false,done:false,chapter:-1,remaining:0};
  $('filmTitle').textContent=feature.title;
  $('screening').setAttribute('aria-label',feature.title);
  cut(.62);$('screening').hidden=false;app.classList.add('inFilm');
  $('scenes').hidden=true;
  bind();present(next.seek(0));awaken();sound.mix();sync();
  return true
 }
 return {compile,player,start,key,finish,tick,music,catalogue,choice,get active(){return !!live},get state(){
  return live?{chapter:live.chapter,hold:live.hold,tick:live.player.tick,done:live.done}:null
 }}
})();
if(typeof module==='object'&&module.exports&&typeof document==='undefined')module.exports=RiverFilm;
