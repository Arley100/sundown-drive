'use strict';
// Prepare the Old Port's distant chess players before they enter the camera.
// The worker gets a separate bitmap of the loaded wardrobe. No game clock,
// camera, personal history or actor snapshots cross the worker boundary.
const PortWarm=(()=>{
 let active=null,state='idle',started=0,accepted=0,failed=0,elapsedMs=0,installMs=0;
 const clock=()=>typeof performance!=='undefined'?performance.now():Date.now();
 const ms=t=>Math.round(t*100)/100;
 function stats(){
  return {state,started,accepted,failed,elapsedMs:active?ms(clock()-active.at):elapsedMs,installMs,
   proposal:{...proposalStats,elapsedMs:proposal?ms(clock()-proposal.at):proposalStats.elapsedMs}}
 }
 function finish(job,result='failed'){
  if(active!==job)return;
  state=result;elapsedMs=ms(clock()-job.at);
  if(result==='ready')accepted++;
  if(result==='failed'||result==='timeout')failed++;
  active=null;
  if(job.timer!=null)clearTimeout(job.timer);
  if(job.worker){
   job.worker.onmessage=job.worker.onerror=job.worker.onmessageerror=null;
   job.worker.terminate()
  }
 }
 function cancel(){if(active)finish(active,'cancelled')}
 function target(s){
  const h=s?.land?.harbour&&s.history;
  if(!h?.objects?.knight||s.lastLight||typeof Chess==='undefined'||!Chess.paint.preview||typeof RiverLife==='undefined')return null;
  const site=RiverLife.sites(h).find(v=>v.kind===1);
  if(!site?.exists)return null;
  const id=Chess.paint.preview.palette(site.style,{chapter:site.chapter,year:h.year,chess:h.chess});
  if(id===-1)return null;
  return {id,date:h.date,students:h.game==='students'&&h.chess?.includes('agnes')}
 }
 function valid(job){
  if(active!==job)return false;
  const now=target(job.state);
  return now&&now.date===job.date&&now.id===job.id&&images.gamers===job.im&&
   (!job.students||images.proposal===job.mentor)&&!Chess.paint.preview.ready(job.im,job.id,job.mentor)
 }
 async function start(job,required){
  try{
   // Loading belongs to the game. Join outstanding requests without fetching
   // extra artwork or delaying the first playable frame on a slow connection.
   if(required.length)await Promise.all(required);
   if(active!==job)return;
   job.im=images.gamers;
   job.mentor=job.students?images.proposal:null;
   if(!job.im?.width||job.students&&!job.mentor?.width)return finish(job);
   if(!valid(job))return finish(job,'stale');
   const bitmap=await createImageBitmap(job.im);
   let teacher;
   try{
    if(job.mentor&&valid(job))teacher=await createImageBitmap(job.mentor);
    if(!valid(job))return finish(job,'stale');
    const worker=job.worker=new Worker('portwarm-worker.js');
    state='preparing';started++;
    worker.onerror=event=>{event.preventDefault?.();finish(job)};
    worker.onmessageerror=()=>finish(job);
    worker.onmessage=event=>{
     const data=event.data;
     let result='failed';
     try{
      // A direct view may have populated the same cache while we worked.
      if(!valid(job))result='stale';
      else if(data?.id===job.id){
       const before=clock();
       if(Chess.paint.preview.accept(job.im,job.id,data,job.mentor))result='ready';
       installMs=ms(clock()-before)
      }
     }catch{
      // A missing capability or a failed transfer leaves the live path intact.
     }finally{
      if(Array.isArray(data?.tiles))for(const tile of data.tiles)tile?.close?.();
      if(result!=='ready')data?.source?.close?.();
      finish(job,result)
     }
    };
    if(teacher)worker.postMessage({id:job.id,bitmap,teacher},[bitmap,teacher]);
    else worker.postMessage({id:job.id,bitmap},[bitmap])
   }finally{
    // A transferred bitmap has already relinquished its backing store.
    bitmap.close();teacher?.close()
   }
  }catch{finish(job)}
 }
 function request(s){
  const connection=typeof navigator!=='undefined'&&navigator.connection;
  if(typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||
     typeof OffscreenCanvas.prototype.transferToImageBitmap!=='function'||typeof createImageBitmap!=='function'||
     connection?.saveData||connection?.effectiveType?.endsWith('2g')){cancel();state='unavailable';return false}
  const next=target(s);
  if(!next){cancel();return false}
  if(active&&active.state===s&&active.id===next.id&&active.date===next.date&&
     (!active.im||active.im===images.gamers&&(!next.students||active.mentor===images.proposal)))return false;
  cancel();
  const missing=(next.students?['gamers','proposal']:['gamers']).filter(k=>!images[k]?.width);
  if(missing.some(k=>typeof loads==='undefined'||!loads[k])){state='waiting';return false}
  if(!missing.length&&Chess.paint.preview.ready(images.gamers,next.id,next.students?images.proposal:null)){
   state='cached';return false
  }
  const job=active={...next,state:s,at:clock()};
  state='loading';installMs=0;
  job.timer=setTimeout(()=>finish(job,'timeout'),12000);
  start(job,missing.map(k=>loads[k]));
  return true
 }
 // One bird in flight at a time bounds temporary storage. It also
 // leaves a quiet interval between jobs on phones and slower CPUs.
 let visit=null,flight=null,blocked=false;
 function stopFlock(bad=false){
  const old=flight;flight=null;
  if(bad)blocked=true;
  if(!old)return;
  clearTimeout(old.tick);clearTimeout(old.limit);
  if(old.worker){
   old.worker.onerror=old.worker.onmessageerror=null;
   old.worker.terminate()
  }
 }
 function backgroundOK(){
  const nav=typeof navigator!=='undefined'&&navigator;
  return !!(visit?.land?.harbour&&visit.history&&!visit.lastLight&&
   typeof window!=='undefined'&&typeof Worker==='function'&&
   typeof ImageBitmap==='function'&&typeof OffscreenCanvas==='function'&&
   typeof OffscreenCanvas.prototype.transferToImageBitmap==='function'&&
   !(typeof document!=='undefined'&&(document.hidden||document.hasFocus?.()===false))&&
   !nav?.connection?.saveData&&!nav?.connection?.effectiveType?.endsWith('2g')&&
   !(nav?.deviceMemory<4||nav?.hardwareConcurrency<4)&&
   !window.matchMedia?.('(update: slow)')?.matches)
 }
 function suitable(){
  return !!(typeof PortFlock!=='undefined'&&PortFlock.draw.coats&&
   !(typeof Night!=='undefined'&&Night.detail===false)&&backgroundOK())
 }
 // In the proposal chapter the first card seen from the road is the
 // 156 px rig. Leave all other dates, locations and full shots alone.
 let proposal=null;
 const proposalStats={state:'idle',started:0,accepted:0,failed:0,elapsedMs:0,installMs:0};
 function stopProposal(state='cancelled'){
  const old=proposal;proposal=null;
  if(!old)return;
  proposalStats.state=state;proposalStats.elapsedMs=ms(clock()-old.at);
  if(state==='ready')proposalStats.accepted++;
  if(state==='failed'||state==='timeout')proposalStats.failed++;
  clearTimeout(old.tick);clearTimeout(old.limit);
  if(old.worker){
   old.worker.onmessage=old.worker.onerror=old.worker.onmessageerror=null;
   old.worker.terminate()
  }
 }
 function wantsProposal(){
  return !!(visit?.free&&visit.history?.chapter==='promise'&&!visit.trial&&
   typeof PromiseScene!=='undefined'&&PromiseScene.paint.preview&&
   typeof createImageBitmap==='function'&&backgroundOK()&&
   !PromiseScene.paint.preview.ready(images.proposal))
 }
 function current(job){
  return job===proposal&&visit===job.visit&&visit.history?.date===job.date&&
   (!job.im||job.im===images.proposal)&&wantsProposal()
 }
 function deferProposal(){
  return active||Number.isInteger(flight?.slot)||visit.running&&!visit.parked&&Math.abs(visit.steer)>.12
 }
 function nextProposal(job,delay){
  job.tick=setTimeout(()=>prepareProposal(job),delay)
 }
 async function prepareProposal(job){
  if(job!==proposal)return;
  try{
   if(!current(job))return stopProposal();
   // Let chess finish and avoid competing with steering. Check again at
   // installation time, because controls can change during the transfer.
   if(deferProposal()){
    nextProposal(job,230);return
   }
   if(job.packet){
    const at=clock(),accepted=PromiseScene.paint.preview.accept(job.im,job.packet);
    proposalStats.installMs=ms(clock()-at);
    return stopProposal(accepted?'ready':'failed')
   }
   // Only join the game's local asset load. Never start another fetch.
   if(!images.proposal?.width){
    if(typeof loads==='undefined'||!loads.proposal)return stopProposal();
    await loads.proposal;
    if(job!==proposal)return;
    if(!images.proposal?.width||!current(job))return stopProposal();
    nextProposal(job,0);return
   }
   const im=job.im=images.proposal;
   if(im.width!==1230||im.height!==1278)return stopProposal('unavailable');
   const bitmap=await createImageBitmap(im);
   try{
    if(job!==proposal)return;
    if(!current(job))return stopProposal();
    if(deferProposal()){nextProposal(job,230);return}
    const worker=job.worker=new Worker('portwarm-worker.js');
    proposalStats.state='building';
    worker.onerror=worker.onmessageerror=e=>{
     e?.preventDefault?.();if(job===proposal)stopProposal('failed')
    };
    worker.onmessage=e=>{
     if(job!==proposal)return;
     if(e.data?.kind!=='promise')return stopProposal('failed');
     proposalStats.state='received';job.packet=e.data;
     nextProposal(job,0)
    };
    worker.postMessage({kind:'promise',bitmap},[bitmap])
   }finally{bitmap.close()}
  }catch{if(job===proposal)stopProposal('failed')}
 }
 function scheduleProposal(){
  if(proposal&&!current(proposal))stopProposal();
  if(proposal||!wantsProposal())return;
  const job=proposal={visit,date:visit.history.date,at:clock()};
  proposalStats.state='queued';proposalStats.started++;proposalStats.installMs=0;
  const modest=window.matchMedia?.('(pointer: coarse)')?.matches||
   typeof navigator!=='undefined'&&navigator.hardwareConcurrency<=4;
  nextProposal(job,modest?1300:560);
  job.limit=setTimeout(()=>{if(job===proposal)stopProposal('timeout')},16000)
 }
 function receive(job,data){
  let keep=false;
  try{
   if(job!==flight)return;
   if(!suitable())return stopFlock();
   const pool=PortFlock.draw.coats;
   if(!Number.isInteger(job.slot)||data?.i!==job.slot)return stopFlock(true);
   if(pool.next()===job.slot){
    keep=pool.accept(job.slot,data.tiles);
    if(!keep)return stopFlock(true)
   }
   if(pool.next()===undefined)return stopFlock();
   job.slot=null;
   job.tick=setTimeout(()=>send(job),job.gap)
  }catch{stopFlock(true)}
  finally{
   if(!keep&&Array.isArray(data?.tiles))for(const t of data.tiles)if(t instanceof ImageBitmap)t.close()
  }
 }
 function send(job){
  if(job!==flight)return;
  try{
   if(!suitable())return stopFlock();
   const slot=PortFlock.draw.coats.next();
   if(slot===undefined)return stopFlock();
   // Give a pending chess preview and active steering first use of
   // the processor. The deadline also bounds these deferrals.
   if(active||proposal?.im||visit.running&&!visit.parked&&Math.abs(visit.steer)>.12){
    job.tick=setTimeout(()=>send(job),250);return
   }
   if(!job.worker){
    const w=job.worker=new Worker('flock.js');
    w.onerror=w.onmessageerror=e=>{
     e?.preventDefault?.();if(flight===job)stopFlock(true)
    };
    w.onmessage=e=>receive(job,e.data)
   }
   job.slot=slot;job.worker.postMessage(slot)
  }catch{stopFlock(true)}
 }
 function follow(s){
  try{
   if(!s?.land?.harbour||!s.history||s.lastLight)s=null;
   if(s!==visit){stopFlock();visit=s}
   scheduleProposal();
   if(!visit||blocked||!suitable())return stopFlock();
   if(flight||PortFlock.draw.coats.next()===undefined)return;
   const modest=window.matchMedia?.('(pointer: coarse)')?.matches||
    typeof navigator!=='undefined'&&navigator.hardwareConcurrency<=4;
   const job=flight={gap:modest?240:90};
   job.tick=setTimeout(()=>send(job),modest?1400:700);
   job.limit=setTimeout(()=>{if(flight===job)stopFlock(Number.isInteger(job.slot))},12000)
  }catch{stopProposal();stopFlock(true)}
 }
 function leave(){cancel();follow(null)}
 if(typeof window!=='undefined'){
  window.addEventListener?.('pagehide',leave);
  window.addEventListener?.('blur',()=>{stopProposal();stopFlock()});
  window.addEventListener?.('focus',()=>follow(visit));
  if(typeof document!=='undefined')document.addEventListener?.('visibilitychange',()=>follow(visit))
 }
 return {request(s){follow(s);return request(s)},cancel:leave,stats}
})();
