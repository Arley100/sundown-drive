'use strict';
// A ride is a restricted set of ordinary controls. Physics, visitors and
// the view still belong to the game. The driver can interrupt any tick.
const RiverDrive=(()=>{
 function program(reel,cockpit=false){
  const check=v=>{if(!v)throw Error('Choose a complete waterfront drive.')};
  const ints=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
  check(reel?.schema==='sundown.camera/1'&&reel.scene==='free'&&reel.camera===(cockpit?'driver':'roadster')&&
   reel.city==='mtl'&&reel.date==='2026-09-17'&&reel.rolling===true&&!reel.trial&&!reel.input);
  check([30,60].includes(reel.fps)&&ints(reel.frames,2,120*reel.fps)&&Array.isArray(reel.events)&&reel.events.length<500);
  const duration=reel.frames*60/reel.fps,held=new Set();
  let last=0,park=false;
  const commands=reel.events.map(row=>{
   check(!park&&Array.isArray(row)&&row.length===3&&ints(row[0],last,duration-1)&&ints(row[2],0,1));
   const [time,k,n]=row;
   if(k==='park'){
    check(n===1&&!held.size);park=true
   }else{
    check((['up','trimLeft','trimRight'].includes(k)||cockpit&&['left','right'].includes(k))&&held.has(k)!==!!n);
    // Turn, trim or go straight. One steering input at a time.
    if(n&&k!=='up')check(!held.size||held.size===1&&held.has('up'));
    if(n)held.add(k);else held.delete(k)
   }
   last=time;return [time,k,n]
  });
  check(park);
  return {duration,commands}
 }
 function create(reel,cockpit=false){
  const {duration,commands}=program(reel,cockpit);
  let tick=0,cursor=0,carry=0;
  function advance(dt,edge,step){
   if(!Number.isFinite(dt)||dt<0)throw Error('Use nonnegative time.');
   const span=60*dt+carry,count=Math.floor(span+1e-9);
   carry=span-count;
   for(let i=0;i<count&&tick<duration;i++){
    while(cursor<commands.length&&commands[cursor][0]===tick){
     const [,key,n]=commands[cursor++];
     edge(key,!!n)
    }
    tick++;if(step(1/60)===false)return true
   }
   return tick>=duration
  }
  return {advance,duration,get tick(){return tick}}
 }
 async function read(cockpit=false){
  const r=await fetch(cockpit?'reels/four-turns.json':'reels/clocktower.json',{mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error'});
  if(!r.ok||Number(r.headers.get('Content-Length'))>65536)throw Error('The ride could not be read.');
  const raw=await r.text();
  if(raw.length>65536)throw Error('The ride is too long.');
  return create(JSON.parse(raw),cockpit)
 }
 return {program,create,read}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=RiverDrive;
