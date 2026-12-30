'use strict';
// Optional, local-only frame report. No telemetry leaves the page.
// These timings describe callbacks and synchronous JS, not scanout.
const RunStats=(()=>{
 const round=n=>+n.toFixed(3);
 function series(raw){
  const a=Array.from(raw).sort((x,y)=>x-y),n=a.length;
  if(!n)return {};
  const at=p=>round(a[Math.ceil(n*p)-1]);
  const mean=x=>x.reduce((s,v)=>s+v,0)/x.length;
  // 1% low is the reciprocal of the mean of the slowest 1% of frames.
  const fps=t=>t>0?round(1000/t):null;
  return {n,median:at(.5),p95:at(.95),p99:at(.99),max:at(1),
   average:round(mean(a)),fps:fps(mean(a)),low:fps(mean(a.slice(-Math.ceil(n/100))))}
 }
 function meter(){
  let ready,first,base,mode,prev,elapsed=0,next=0,nextWorld=0,dropped=0,hidden=0,heap=0,write=0;
  const N=65536,frames=new Float32Array(N),sim=new Float32Array(N),draw=new Float32Array(N);
  // The callback timestamp precedes its draw. A gap ending at callback i
  // includes the preceding draw, even if the player resumed after a pause.
  const starts=new Float64Array(N),priorDraw=new Float32Array(N);
  let startup,firstCallback,previousDraw;
  const active=new Set(),water=new Set(),actions=new Set(),power=new Set(),sky=new Set(),gaits=new Set();
  const apertures=new Map(),samples=[],epochs=[];
  const result=$('surveyMeter'),title=$('surveyHead'),body=$('surveyData');
  const stamp=()=>performance.now(),mib=()=>performance.memory?.usedJSHeapSize/1048576||0;
  function take(s,t,cap,finish){
   const {history:h}=s;
   if(!h)return;
   const boat=Marina.inspectBoat(s),chess=h.objects?.knight&&h.chess?.length?Chess.state(h.elapsed):null;
   const residents=RiverLife.residents(s,0),actor=residents[0];
   const moves=residents.filter(a=>a.waiting>.75);
   water.add(boat.activity);sky.add(h.weather.label);power.add((s.rpm||0)>0?'on':'off');
   for(const v of h.action)actions.add(v.key);
   for(const p of moves){gaits.add(p.action);active.add(p.id)}
   const snap={time:round(t),elapsed:round(h.elapsed),weather:h.weather.label,phase:h.role,ply:chess?.ply??null,
    launch:boat.activity,wake:round(boat.wake||0),walkerZ:round(actor.z),atRest:moves.length,
    rpm:round(s.rpm||0),speed:round(s.speed||0),x:round(s.x||0),z:round(s.nz||0)};
   if(t>=nextWorld||finish){
    samples.push(snap);if(samples.length>44)samples.shift();
    nextWorld=Math.floor(t/30+1)*30
   }
   return snap
  }
  function worstGap(n){
   // One-based sample within this mode. Resolve ties to the earliest gap
   // still in the same rolling window as the displayed percentiles.
   let best=write-n;
   for(let k=best+1;k<write;k++)if(frames[k%N]>frames[best%N])best=k;
   const i=best%N;
   return {sample:best+1,ms:round(frames[i]),fromCallbackMs:round(starts[i]),
    previousDrawMs:round(priorDraw[i]),includesFirstDraw:starts[i]===firstCallback}
  }
  function emit(s,now,kind,cap,finish=false){
   const t=(now-first)/1000,n=Math.min(write,N);
   const info=series(frames.subarray(0,n)),js=series(sim.subarray(0,n)),scenery=series(draw.subarray(0,n));
   const snap=take(s,t,cap,finish);
   const heapNow=mib();heap=Math.max(heap,heapNow);
   const summary={kind,warm:typeof PortWarm==='undefined'?null:PortWarm.stats?.(),date:s.history?.date,view:[W,H],threadHint:typeof navigator==='object'?navigator.hardwareConcurrency:null,
    firstFrameMs:ready,startup,worstGap:worstGap(n),intervalMs:round(now-first),elapsedGame:round(elapsed),frames:write,
    missedWhileHidden:hidden,clippedSeconds:round(dropped),peakSampledHeapMiB:heap?round(heap):null,
    caps:Object.fromEntries(apertures),gaps:info,
    simulation:[js.median,js.p95,js.p99],draw:[scenery.median,scenery.p95,scenery.p99]};
   if(finish)epochs.push({...summary,at:snap});
   result.hidden=false;
   title.textContent=kind+' · '+Math.floor(elapsed)+' s · '+(info.fps||'–')+' fps · 1% '+(info.low||'–');
   body.textContent=JSON.stringify({summary,weather:[...sky],launch:[...water],power:[...power],events:[...actions],
    behaviour:[...gaits],waitingIds:active.size,now:snap,epochs,samples})
  }
  function visibility(){if(document.hidden){prev=null;hidden++}}
  document.addEventListener('visibilitychange',visibility);
  function add(s,callback,dt,ms,scene,site,cap){
   const kind=site!=null?'Stop '+site:s.parked?'Parked':s.running?'Driving':'Start';
   if(ready==null){
    // firstFrameMs stays the page-clock reading after the first scenery
    // pass. Its drawMs can overlap the first reported callback gap.
    const now=stamp();ready=round(now);firstCallback=callback;
    startup={kind,callbackMs:round(callback),simulationMs:round(ms),drawMs:round(scene),callbackToReportMs:round(now-callback)}
   }
   if(!s.running&&site==null)return;
   if(kind!==mode){
    mode=kind;prev=null;write=elapsed=next=nextWorld=dropped=hidden=0;
    base=s.history?.elapsed||0;heap=mib();apertures.clear();samples.length=0;epochs.length=0;
    for(const set of [water,sky,active,actions,gaits,power])set.clear()
   }
   if(prev==null){
    if(write===0)first=callback;
    prev=callback;previousDraw=scene;return
   }
   const gap=callback-prev,start=prev,before=previousDraw;
   prev=callback;previousDraw=scene;if(gap<=0)return;
   const i=write++%N;
   const pc=site!=null?W*H:cap;
   apertures.set(pc,(apertures.get(pc)||0)+1);
   frames[i]=gap;sim[i]=ms;draw[i]=scene;
   starts[i]=start;priorDraw[i]=before;
   dropped+=Math.max(0,gap/1000-dt);
   const then=elapsed;
   elapsed=s.history?Math.max(0,s.history.elapsed-base):elapsed+dt;
   const milestone=[60,600].some(k=>then<k&&elapsed>=k);
   if(callback>next||milestone){
    emit(s,callback,kind,pc,milestone);next=callback+1000
   }
  }
  return {add,interrupt(){prev=null}}
 }
 return {series,meter}
})();
if(typeof module==='object'&&module.exports)module.exports=RunStats;
