'use strict';
// Camera placement in metres, relative to the moving vehicle.

const Vistas=(()=>{
 const {sin,cos,atan2,hypot,PI,abs,exp,min,max,floor}=Math;
 const modes=[['shore','Kerbside'],['crane','Crane'],['boom','Boom'],['drift','Dolly'],['orbit','Orbit']];
 const seats=[['low','Low tracking'],['passenger','Passenger'],['director','Scenic director']];
 const gt=modes.concat(seats);
 const horses=[['ride','Flank'],['rise','High trail'],['run','Pursuit']];
 const pick=s=>s.era===3?horses:s.era===1?gt:modes.slice(1,3);
 const armed=s=>s.free&&typeof Night!=='undefined'&&s.running&&!s.lastLight;
 const mounts=new WeakMap();
 const motion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
 const quiet=typeof location!=='undefined'&&new URLSearchParams(location.search).get('motion')==='reduced';
 const reduced=()=>!!(quiet||motion?.matches);
 function clear(s){
  mounts.delete(s);
  s.equine=false;s.vista=null;
  if(typeof Night!=='undefined')Night.shot=null
 }
 function cycle(s){
  if(!armed(s))return;
  // A saved take counts G presses. Keep the five original angles and
  // their return to Chase on the same ticks in both replay hosts.
  const record=typeof DriveTake!=='undefined'&&(DriveTake.enabled()||DriveTake.applying);
  const list=record&&s.era===1?modes:pick(s),i=list.findIndex(v=>v[0]===s.vista)+1;
  if(!record&&!reduced()&&typeof cut==='function'&&s.era===1&&i>=modes.length)cut(.29);
  clear(s);Night.tracking=Night.hood=false;Night.orbit=0;
  if(i<list.length){
   s.equine=s.era===3;s.vista=list[i][0];
   if(s.vista==='orbit')s.orbitStart=s.time;
   notify(list[i][1]+'  ·  G to switch',1120)
  }else notify(s.era===3?'In the saddle':'Chase view',900);
  lensLabel()
 }
 const clamp=(x,lo=0,hi=1)=>max(lo,min(hi,x));
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
 const wrap=a=>atan2(sin(a),cos(a));
 // Scene features stay in the same unbent reference plane as the grid.
 // A positive score is on the passenger side of the direction of travel.
 function interest(s,scene,roads){
  const c=cos(s.yaw),b=sin(s.yaw),harbour=s.land?.harbour||scene?.L?.harbour;
  let bias=0,focus=0;
  const see=(x,z,weight,d=43)=>{
   const dx=x-s.x,dz=z-s.nz,fwd=dx*b+dz*c,side=dx*c-dz*b;
   const distance=hypot(dx,dz);
   const amount=weight*smooth((d-distance)/max(10,d*.57))*smooth((fwd+9)/11);
   bias+=amount*clamp(side/8,-1,1);focus=max(focus,amount)
  };
  if(harbour){
   const strip=smooth((s.x-270)/44)*smooth((s.nz+331)/27)*smooth((326-s.nz)/26);
   bias+=.56*c*strip;
   for(const [x,z] of [[336,-256],[336.6,-153],[336,-50]])see(x,z,.84,57)
  }else if(roads?.shore){
   for(const side of [-1,1]){
    if(roads.shore(3*side,0,false,side))bias+=.55*side*c*smooth((s.x*side-268)/52);
    if(roads.shore(0,3*side,true,side))bias-=.55*side*b*smooth((s.nz*side-268)/52)
   }
  }
  // Test the nearest planted parcels, looking ahead along the footpath
  // instead of snapping between their distant block centres.
  if(roads?.park&&!harbour){
   const ii=floor(s.x/108),jj=floor(s.nz/108);
   for(let i=max(-3,ii-1);i<=min(2,ii+1);i++)for(let j=max(-3,jj-1);j<=min(2,jj+1);j++){
    if(!roads.park(i,j))continue;
    see(clamp(s.x+16*b,108*i+16,108*i+92),clamp(s.nz+16*c,108*j+16,108*j+92),.81,50)
   }
  }
  return {bias:clamp(bias,-1,1),focus:clamp(focus)}
 }
 function travel(s,scene){
  const mode=s.vista,passenger=mode==='passenger',low=mode==='low',still=reduced();
  const fast=smooth((s.speed||0)/204),rest=1-smooth(((s.speed||0)-.45)/16);
  const roads=typeof Arcade!=='undefined'?Arcade:null,t=s.time||0;
  let m=mounts.get(s),dt=t-(m?.time??t);
  if(!m||m.mode!==mode||m.still!==still||dt<0||dt>.45||
    hypot(s.x-m.x,s.nz-m.z)>max(8,dt*127)){
   m={mode,still};dt=0;mounts.set(s,m)
  }
  function follow(k,to,hz){
   const d=k+'V';
   if(m[k]==null){m[d]=0;return m[k]=to}
   const err=m[k]-to,j=m[d]+hz*err,f=exp(-hz*dt);
   m[d]=(m[d]-hz*j*dt)*f;
   return m[k]=to+(err+j*dt)*f
  }
  const speed=(s.velocity??s.speed??0)/3.6;
  const acceleration=dt>.0001?clamp((speed-m.speed)/(dt*14),-1,1):0;
  Object.assign(m,{time:t,x:s.x,z:s.nz,speed});
  const lag=clamp(wrap((s.camYaw??s.yaw)-s.yaw),-.3,.3);
  const ahead=follow('aim',clamp((s.turnRate||0)*.44-lag*.54,-1,1),10);
  const weight=follow('load',acceleration,8),brake=follow('stop',s.braking?1:0,12);
  const travel=s.tyreTravel||0,ripple=smooth((s.speed||0)/49)*(1-smooth((s.air||0)/.2));
  const vibration=follow('spring',.017*ripple*sin(.59*travel)+.009*ripple*cos(1.14*travel)-.04*(s.kick||0),18);
  const pan=follow('pan',clamp(Night.orbit||0,-1.04,1.04),24);
  const gain=still?0:1;
  if(passenger){
   const look=pan-.139+.054*ahead*gain;
   const y=1.233+(.51*vibration-.031*brake-.011*weight)*gain;
   return {x:.388,y,z:-.044,aim:[.388+10*sin(look),y-.157-.08*brake*gain,-.044+10*cos(look)],
    heave:1,rise:1,lens:.962,cy:.434,seat:true,steady:still}
  }
  const object=low?{bias:0,focus:0}:interest(s,scene,roads);
  const trail=follow('guide',object.bias*(1-smooth(abs(pan)/.22)),3.8)*gain;
  const watch=follow('watch',object.focus*rest,3.1)*gain;
  const orbit=pan+gain*((low?.183:.108)+.5*lag+.17*trail+.111*trail*watch);
  const reach=(low?5.86:6.69)+gain*(fast*.74+.22*weight+.18*(s.boost||0));
  let length=reach;
  const q=sin(s.yaw+orbit),p=cos(s.yaw+orbit);
  // Retract immediately before crossing the kerb into a solid block.
  // The extension spring eases the camera back after the corner.
  if(roads?.offRoad)for(let d=3.65;d<reach;d+=.25){
   if(roads.offRoad(s.x-q*d,s.nz-p*d)>2.45){length=max(3.62,d-.23);break}
  }
  const arm=min(length,follow('arm',length,8));
  if(m.arm>length){m.arm=length;m.armV=0}
  let y=(low?.861:1.946)+gain*(.21*fast+.21*watch+vibration-.058*weight);
  // The low lens can sit below a ramp's raised edge. Give the ramp
  // enough clearance for the following camera as the car comes off it.
  if(low&&roads?.ramps){
   for(const r of roads.ramps){
    const distance=hypot(s.x-q*arm-r.x,s.nz-p*arm-r.z);
    y+=.92*smooth((13-distance)/9)
   }
  }
  const gaze=trail*(1.66+4.18*watch)+.47*ahead*gain;
  const aim=[gaze,(low?.826:1.671)+gain*(.08*fast-.074*brake-.096*watch),low?1.85:2.76];
  return {x:-arm*sin(orbit),y,z:-arm*cos(orbit),aim,
   lens:((low?1.027:1.114)-.061*fast*gain)*max(.54,(arm-1.8)/(reach-1.8)),
   cy:low?.535:.436,heave:.86,rise:.86,follow:true,steady:still}
 }
 const classicCrane=s=>s.vista==='crane'&&(s.era===0||s.era===2||s.era===4);
 // Hero-local camera position. Positive longitudinal positions lead the vehicle.
 // The aim point is explicit, so a dolly and lens pull can be revised independently.
 function rig(s,scene){
  const a=reduced()?0:s.time,up=Math.min(s.air||0,5);
  if(Night.shot)return Night.shot;
  if(!s.lastLight&&s.era===1&&seats.some(v=>v[0]===s.vista))return travel(s,scene);
  // These vehicles are built around their rear deck, behind the physics
  // centre. Keep it above the control strip throughout the crane sweep.
  if(classicCrane(s))return {x:-1.12*cos(a*.37),y:7.4+1.18*sin(.31*a),z:-8.65,
   aim:[0,.65,.58],lens:1.17,cy:.501,heave:.34};
  switch(s.vista){
   case 'orbit':return circle(reduced()?0:a-(s.orbitStart||0));
   case 'shore':return {x:-2.12-.32*cos(.58*a),y:.69+.09*sin(a*.842),z:-3.65-.4*sin(a*.84),aim:[-.16,.711,1.15],lens:1.06,cy:.52};
   case 'crane':return {x:-1.5*cos(a*.37),y:9.9+3.3*sin(.31*a),z:-8.4,aim:[0,0,4.4],lens:1.06,cy:.5,heave:.18};
   case 'boom':return {x:-3.29*sin(a*.583),y:1.62+.76*sin(.47*a),z:-7.6,aim:[0,.79,.24],lens:1.48,cy:.61};
   case 'drift':return {x:-5.21-.82*cos(a*.5),y:1.17+.27*sin(.97*a),z:-2.75+1.6*sin(a*.53),aim:[0,.75,.6],lens:1.21,cy:.565};
   case 'ride':return {x:-5.2+.56*cos(a*.66),y:1.49+.28*cos(.42*a),z:-2.25,aim:[0,1.36,.65],lens:1.263,cy:.51,heave:.58};
   case 'rise':return {x:-3.9,y:6.3+.71*sin(.24*a),z:-5.82,aim:[0,1.15,2.32],lens:1.25,cy:.5,heave:.2};
   case 'run':return {x:-1.24+.86*sin(.374*a),y:2.09,z:-6.49,aim:[0,1.45,1.45],lens:1.53,cy:.508,heave:.58};
   default:
    if(s.era===3&&s.equine){
     const slow=Night.tracking?.25:.09;
     const theta=(Night.orbit||0)+slow;
     return {x:-6.68*sin(theta),y:2.31+.26*sin(a*.56)-.1*up,z:-6.68*cos(theta),aim:[0,1.3,1.28],lens:1.27,cy:.552,heave:.56}
    }
    return null
  }
 }
 // One lap in nine seconds. This is also the default director path.
 function circle(seconds){
  const t=seconds*PI*2/9-.25,r=5.96*(.98-.035*cos(2*t));
  return {x:r*sin(t),y:1.24+.55*(.29+.97*cos(t-.6)),z:-r*cos(t),
   aim:[0,.685,.12],lens:1.365,cy:.555}
 }
 function camera(s,req,w,h){
  if(!req)return null;
  const c=cos(s.yaw),b=sin(s.yaw),air=s.air||0;
  const world=(x,y,z)=>[s.x+x*c+z*b,y,s.nz-x*b+z*c];
  const focus=req.aim||[0,s.era===3?1.32:.74,0];
  const [x,fy,z]=world(req.x,req.y+(req.heave??.84)*air,req.z);
  const eye=[x,Math.max(.158,fy-(req.steady?0:.05)*(s.kick||0)),z];
  const aim=world(focus[0],focus[1]+air*(req.rise??1),focus[2]);
  const dx=aim[0]-x,dy=aim[1]-eye[1],dz=aim[2]-z;
  const portrait=w<h;
  const m={eye, yaw:atan2(dx,dz), pitch:atan2(dy,hypot(dx,dz)),
   bank:req.bank||0,f:Math.min(h*req.lens,w*(portrait?.91:1.12*req.lens)),cx:w*(req.cx??.5),
   cy:h*(portrait?.503:req.cy??.55)};
  if(req.seat)m.cy=h*(portrait?.477:req.cy);
  if(req.follow){
   // Keep both rear quarters and the front axle in the image, including
   // on the inside of a bend or during a sideways look at a park.
   let left=Infinity,right=-Infinity;
   for(const side of [-1.09,1.09])for(const end of [-2.24,2.15]){
    const point=world(side,0,end),a=wrap(atan2(point[0]-x,point[2]-z)-m.yaw);
    left=min(left,a);right=max(right,a)
   }
   const half=(right-left)*.5;
   m.f=min(m.f,w*.431/Math.tan(half));
   const limit=atan2(w*.431,m.f);
   m.yaw+=clamp(0,right-limit,left+limit);
   m.cy=h*(portrait?.481:req.cy)
  }
  return m;
 }
 // Cubic in/out for standalone movements. Linear intermediates give a precise
 // velocity match when a continuous camera crosses a location edit.
 function sample(curve,at){
  if(!curve||!curve.length)return null;
  let i=0;
  while(i+1<curve.length&&curve[i+1].at<=at)i++;
  const a=curve[i],b=curve[i+1]||a;
  if(a===b||a.hold||at<a.at)return {...a};
  let t=(at-a.at)/(b.at-a.at);
  if(a.ease)t=t*t*(3-2*t);
  const r={...a};
  for(const k of ['x','y','z','lens','cx','cy','bank','heave','rise']){
   if(a[k]!=null&&b[k]!=null)r[k]=a[k]+t*(b[k]-a[k])
  }
  if(a.aim&&b.aim)r.aim=a.aim.map((v,k)=>v+t*(b.aim[k]-v));
  return r
 }
 return {clear,cycle,rig,camera,sample,armed,pick,circle,classicCrane,reduced}
})();
if(typeof module==='object'&&module?.exports&&typeof document==='undefined')module.exports=Vistas;
