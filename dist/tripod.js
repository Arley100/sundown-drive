'use strict';
// A fixed exposure point on the ordinary road mesh. Bearings refer to
// grid north, so even a change of vehicle or season cannot steer the lens.
const Tripod=(()=>{
 const rad=Math.PI/180,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const bound=(x,a,b)=>Math.max(a,Math.min(b,x));
 function create(s,stand='car'){
  const yaw=wrap(s.yaw),origin={x:s.x,z:s.nz,yaw};
  if(stand==='quay'&&!waterside(origin))stand='street';
  return {...origin,stand,bearing:stand==='quay'?66:stand==='car'?wrap(yaw-.37)/rad:yaw/rad,
   tilt:stand==='car'?0:-3,height:stand==='car'?2.15:1.64,mm:stand==='car'?32:35}
 }
 function waterside(m){return m.x>315&&m.x<333&&Math.abs(m.z)<=319}
 function lens(m){
  const car=m.stand==='car',quay=m.stand==='quay';
  const b=m.bearing*rad,ct=Math.cos(b),st=Math.sin(b),c=Math.cos(m.yaw),s=Math.sin(m.yaw);
  // Limit the boom on the wall side instead of going through a facade.
  // Leave enough clearance to frame the roadster from either end.
  let reach=car?7.35:0;
  if(car)while(reach>4.6&&Arcade.offRoad(m.x-st*reach,m.z-ct*reach)>4)reach-=.12;
  const east=quay?334.09-m.x:-reach*st,north=-reach*ct;
  const x=east*c-north*s,z=east*s+north*c;
  const fall=m.tilt*rad+(car?Math.atan2(.87-m.height,reach):0);
  const d=car?reach:11;
  return {x,y:m.height,z,aim:[x+Math.sin(b-m.yaw)*d,m.height+Math.tan(fall)*d,z+Math.cos(b-m.yaw)*d],
   lens:m.mm/30,cy:.504,steady:true}
 }
 let drag=null,record=null;
 function valid(pin){
  return Almanac.isPin(pin)&&Arcade.offRoad(pin.x,pin.z)<=.001
 }
 function controls(){
  const t=S.tripod;
  $('tripod').hidden=!t;app.classList.toggle('tripodOpen',!!t);
  if(!t)return;
  $('pinReturn').textContent=S.era===3?'Back to ride':'Back to car';
  $('pinDate').textContent=Arcade.district(S)+' · '+S.history.year;
  for(const [id,k,unit] of [['pinHeight','height',' m'],['pinLens','mm',' mm']]){
   const el=$(id);el.value=t[k];$(id+'Value').textContent=(k==='mm'?Math.round(t.mm):t.height.toFixed(1))+unit
  }
  for(const n of ['car','street','quay'])$('pin-'+n).setAttribute('aria-pressed',n===t.stand);
  $('pin-quay').hidden=!waterside(t)
 }
 function enter(pin,quiet=false){
  if(!S.land.harbour||!S.history||S.trial||S.lastLight||stopView||panel.open||photoMode||pending||
   S.transition||S.opening||typeof DriveTake!=='undefined'&&DriveTake.enabled())return false;
  if(!S.parked){notify('Park first · I',1800);return false}
  const t=pin||create(S);
  if(!valid(t))return false;
  if(!quiet){cut(.34);Chronicle.hideComparison()}
  drag=record=null;clearInput();cinema(false);
  S.tripod={...t};controls();Chronicle.mark();return true
 }
 function leave(quiet=false){
  if(!S.tripod)return;
  if(!quiet){cut(.34);Chronicle.hideComparison()}
  drag=record=S.tripod=null;clearInput();controls();
  if(!quiet)Chronicle.mark()
 }
 function update(values){
  if(!S.tripod||pending)return;
  const t={...S.tripod,...values};
  if(!valid(t))return;
  Chronicle.hideComparison();S.tripod=t;record=null;Chronicle.mark()
 }
 function pan(bearing,tilt){
  update({bearing:bound(wrap(bearing*rad)/rad,-180,180),tilt:bound(tilt,-28,25)})
 }
 function key(e){
  if(!S.tripod||panel.open)return false;
  if(['Tab','Enter','Space'].includes(e.code)||e.target?.type==='range'&&e.code.startsWith('Arrow'))return true;
  e.preventDefault();
  const t=S.tripod;
  if(e.code.startsWith('Arrow')){
   const v=e.shiftKey?.5:3;
   pan(t.bearing+(e.code==='ArrowLeft'?-v:e.code==='ArrowRight'?v:0),t.tilt+(e.code==='ArrowDown'?-v:e.code==='ArrowUp'?v:0))
  }else if(!e.repeat){
   if(e.code==='Escape'||e.code==='KeyU')leave();
   if(e.code==='KeyY')Chronicle.menu();
   if(e.code==='KeyK')Chronicle.keep();
   if(e.code==='KeyV')mute()
  }
  return true
 }
 function bind(){
  const box=$('tripod');
  $('pinCall').onclick=()=>enter();
  $('pinReturn').onclick=()=>leave();
  $('pinTime').onclick=()=>Chronicle.menu();
  $('pinKeep').onclick=()=>Chronicle.keep();
  for(const kind of ['car','street','quay'])$('pin-'+kind).onclick=()=>{update(create(S,kind));controls()};
  for(const [id,k] of [['pinLens','mm'],['pinHeight','height']])$(id).oninput=e=>{update({[k]:Number(e.target.value)});controls()};
  box.onpointerdown=e=>{
   if(!S.tripod||!e.isPrimary||e.target.closest('button,input,label')||e.button!==0)return;
   box.setPointerCapture(e.pointerId);
   drag={x:e.clientX,y:e.clientY,b:S.tripod.bearing,p:S.tripod.tilt,id:e.pointerId,f:S.tripod.mm}
  };
  box.onpointermove=e=>{
   if(!S.tripod||drag?.id!==e.pointerId)return;
   const k=Math.min(.85,65/Math.min(innerHeight,innerWidth)*35/drag.f);
   pan(drag.b+(drag.x-e.clientX)*k,drag.p+(e.clientY-drag.y)*k)
  };
  box.onpointercancel=box.onpointerup=box.onlostpointercapture=()=>{drag=null}
 }
 function paint(s,draw){
  const t=s.tripod,previous=Night.shot;
  if(!t)return draw(s);
  Night.shot=lens(t);record={pose:t,people:new Set(),props:new Set()};
  try{return draw(s,t.stand!=='car')}
  finally{Night.shot=previous}
 }
 // Only tag named performers actually submitted in the frustum. At long
 // range their costumes are ambiguous. Deliberately under-credit silhouettes.
 function credit(s,id,kind,tree){
  if(!s.tripod||record?.pose!==s.tripod)return;
  const h=s.history;
  if(id&&h.people[id]?.active)record.people.add(id);
  // The bench and the two trees are several metres apart. Each trunk
  // has its own screen test, independent of the actors or a vacant seat.
  if((tree==='maple'||tree==='linden')&&h.objects[tree])record.props.add(tree);
  if(kind!==undefined){
   for(const key of Chronicle.cast(h,kind))record.people.add(key);
   for(const key of Chronicle.props(h,kind))if(key!=='linden'&&key!=='maple')record.props.add(key)
  }
 }
 function microphone(t){
  const p=lens(t),c=Math.cos(t.yaw),s=Math.sin(t.yaw);
  return {x:t.x+p.x*c+p.z*s,z:t.z-p.x*s+p.z*c,y:t.height,yaw:t.bearing*rad}
 }
 function saved(t){
  return t&&record?.pose===t?{people:[...record.people],props:[...record.props]}:null
 }
 return {create,valid,enter,leave,lens,update,key,bind,paint,credit,saved,microphone}
})();
