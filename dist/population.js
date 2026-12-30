'use strict';
// Distances are in metres along a continuous loop. A direct seek, a change
// of camera and a return to this date all use the same trip and footfalls.
const RiverLife=(()=>{
 const {PI,sin,cos,abs,min,max,floor,round,hypot}=Math;
 const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
 const noise=i=>{let k=Math.imul(i|0,17234479);k=Math.imul(k^k>>>16,232447);return (k>>>0)/4294967296};
 const climate=typeof Almanac!=='undefined'?Almanac:
  typeof module==='object'&&module.exports&&typeof require==='function'?require('./almanac.js'):null;
 const names=[
  ['bakery','landing','ferry'],['chess','market','busker'],['maple','flowers','steps'],
  ['library','garden','marina'],['clock','bicycle stand','pier'],['lookout','fruit stall','breakwater']
 ];
 const sitesAlong=[[14,2,-17],[9,-18,18],[4,-19,18]];
 const rad=.745,span=78,leg=span+PI*rad,speed=1.25,centre=336.442;
 const order=[0,1,3,4,2,5,7,8,6,9];
 // Accelerate over a much longer distance than the final braking step.
 // The integral of smoothstep joins a true rest to the approach at unit
 // slope. The outer shoulders of the curve recover the time spent waiting.
 function recover(u){
  const e=.19;
  if(u<e)return u*u/(2*e*(1-e));
  if(u>1-e)return 1-(1-u)**2/(2*e*(1-e));
  return (u-.5*e)/(1-e)
 }
 function position(x,a,d,w=1.28,reach=16){
  if(!d)return [x,0];
  const s=abs(x-a),r=s-d;
  if(s>=reach)return [x,0];
  if(r<=0)return [a,1];
  const u=r/w;
  const move=r<w?w*u*u*u*(1-.5*u):r-.5*w+(d+.5*w)*recover((r-w)/(reach-d-w));
  return [a+(x<a?-move:move),smooth(1-r/(w+.14))]
 }
 function shape(q,mid,r=rad,c=centre,half=leg){
  const turn=floor(q/half),d=q-turn*half,sign=(turn%2===0?1:-1);
  if(d<span)return {x:c-sign*r,z:mid+sign*(d-span*.5),dx:0,dz:sign};
  const theta=(d-span)/r;
  return {x:c-sign*r*cos(theta),z:mid+sign*(span*.5+r*sin(theta)),dx:sign*sin(theta),dz:sign*cos(theta)}
 }
 // Plan the halt around a mid-stance supporting shoe. These two constants
 // are the stride and phase convention in StreetCast.gait. The other foot
 // will be in swing at this point and has time to set down beside it.
 function stopMark(desired,height,seed){
  const stride=.729*height,k=sin((seed+22)*523.81+41.7)*37412.638;
  const phase=k-floor(k)-.225;
  return (round(2*(desired/stride+phase))*.5-phase)*stride
 }
 const styles=[10,2,15,9,8,21,3,0,23,5],coats=[10,9,15,21,8,20,11,10,23,8];
 function clothing(h,block,slot){
  const key=(slot+3*block)%10;
  if(h.year<1950)return [6,13,12,7][key%4];
  if(h.year>=2087)return [17,16,11,18][key%4];
  return (h.season==='winter'?coats:styles)[key]
 }
 function plan(h,block,slot){
  const seed=209+block*167+slot*23,t=h.elapsed,mid=-270+block*108;
  const kind=slot===0?'camera':slot===4&&block%2===0?'dog':slot===6?'courier':slot===7?'runner':'walk';
  // Reserve the middle strip for the family for their entire outing.
  // Switching lanes when they enter the frustum would drag planted feet.
  const group=block===0&&['family','courtship','newlyweds'].includes(h.chapter)||block===2&&h.chapter==='garden';
  const left=(group?335.529:335.68)+.036*noise(seed+121),right=337.105+.066*noise(seed+545);
  const r=(right-left)*.5,c=(left+right)*.5,half=span+PI*r;
  const stagger=block===0?0:3.7*block;
  const start=half*order[slot]/5+stagger+3.4*(noise(seed)-.5);
  // Different turn radii share one clock. A longer outside path must
  // never lap a neighbour after an hour parked at the waterfront.
  const rate=speed*half/leg,travel=rate*t+start;
  const lap=floor(travel/half),reverse=lap%2!==0,base=lap*half,key=seed+lap*2749;
  const from=travel-base,height=1.574+.286*noise(seed+405);
  const target=floor(noise(key+103)*3);
  const initial=block===0&&!!h.objects?.hirondelle&&h.boat?.state!=='exhibit'&&h.season!=='winter';
  // At the first launch call two visitors arrive from opposite ends.
  const boarding=initial&&(slot===0&&lap===0||slot===5&&lap===1);
  const opening=block===0&&slot===4&&lap===0;
  const delivery=block===0&&slot===6&&lap===1;
  const landmark=(sitesAlong[block]||[-20,0,19])[target];
  let spot=span*.5+(reverse?-landmark:landmark);
  spot+=3.3*(noise(key+991)-.5);
  if(boarding)spot=reverse?36.75:41.15;
  if(opening)spot=38.81;
  if(delivery)spot=34.28;
  // Latch the decision to the forecast for reaching this roof, including
  // the date's weather offset. Both the itinerary and the arrival are
  // deterministic even at the edges of the shower and across day cycles.
  const roof=54.5+1.84*(noise(key+717)-.5);
  const forecast=reverse&&kind!=='runner'&&h.objects?.pier&&h.date?
   climate?.weather(h.date,(base+roof-start)/rate):null;
  const shelter=!!forecast&&(forecast.rain>.72||forecast.snow>.79);
  if(shelter)spot=roof;
  const stop=stopMark(base+spot,height,seed);
  const seconds=shelter?5+noise(key+3)*1.62:boarding?7.35:kind==='runner'?0:kind==='dog'?3.55:
   kind==='camera'?4.86:kind==='courier'?2.93:1.64+2.58*noise(key+155);
  const reach=min(23.4,stop-base-1,base+span-stop-1);
  // A smooth, seed-dependent change of pace leaves the stride clock locked
  // to distance. It vanishes at both ends of the block and during stops.
  const u=from/half;
  const drift=(kind==='runner'?2.45:.872)*sin(PI*u)**2*sin(4*PI*u+seed);
  const [metres,waiting]=position(travel+drift,stop,rate*seconds*.5,1.34,reach);
  const dwell=seconds?(travel+drift-stop)/(rate*seconds)+.5:0;
  const here=shape(metres,mid,r,c,half);
  const site=shelter?'awning':boarding||opening||delivery?'landing':names[block][target];
  const action=waiting<.62?'walk':shelter?'shelter':kind==='dog'?'sniff':kind==='camera'?'photograph':
    kind==='courier'?'deliver':site==='market'||site==='fruit stall'?'shop':'watch';
  const umbrella=kind==='walk'&&(slot===1||slot===8||slot===9)&&h.season!=='winter';
  const cover=umbrella?smooth((h.weather.rain-.176)/.079)*(shelter?1-waiting:1):0;
  return {...here,metres,destination:site,source:reverse?'north crossing':'south crossing',umbrella,cover,
   id:'quay-'+block+'-'+slot,kind,seed,block,slot,waiting,reverse,stop,mid,height,r,c,half,
   angle:Math.atan2(here.dx,here.dz),action,shelter,boarding,dwell,
   wet:h.weather.rain>.5||h.weather.snow>.62,outfit:clothing(h,block,slot)}
 }
 // The two visitors approach from opposite directions. A passenger at
 // the rail waves to the pilot. The photographer catches their eye and
 // frames a portrait, then looks up from the camera in thanks. The boat's
 // own timetable supplies every cue. These angles are in the actor frame,
 // not the player's camera. A jump straight to a pose has the same result.
 function greeting(s,list){
  const artist=list[0],guest=list[5];
  if(!guest.boarding||!artist.boarding||guest.shelter||artist.shelter||!guest.waiting&&!artist.waiting||
    typeof Marina==='undefined'||!Marina.inspectBoat)return;
  const boat=Marina.inspectBoat(s);
  if(!boat?.present||boat.call!==0||boat.activity==='display'||boat.activity==='shelter'||
   !boat.people?.length||boat.time<20||boat.time>41)return;
  const u=boat.time-28;
  const between=(a,b)=>smooth((u-a)/(b-a));
  const arc=(a,b,c,d)=>between(a,b)*(1-between(c,d));
  const aim=(a,x,z)=>Math.atan2((x-a.x)*a.dz,(z-a.z)*a.dz);
  const boatX=334+boat.off,boatZ=boat.drift,deck=aim(guest,boatX,boatZ);
  const arrive=smooth((boatX-guest.x-2)/3)*guest.waiting;
  // The guest first turns to the boat. An arriving photographer must
  // actually draw alongside them before their attention can move ashore.
  const along=artist.z-guest.z,angle=aim(guest,artist.x,artist.z);
  const aware=arrive*smooth((2.81-abs(along))/1.69);
  const share=aware*arc(-1.12,.8,3.31,4.63);
  const face=aware*arc(-.79,1.23,3.42,4.74);
  const gesture=arrive*arc(-3.66,-3.06,-1.284,-.53);
  const reply=aware*arc(.91,1.57,2.56,3.29);
  const look=arrive*arc(-5,-3.6,4.66,5.45);
  // Look a little before turning the shoulders. Continue down the
  // promenade rather than swinging all the way back to the launch.
  const back=1-between(-.72,1.1);
  const bearing=look*(face*.74+(1-face)*back*max(-.701,.61*deck));
  const focus=share*angle+(1-share)*deck*back;
  const smile=gesture*.59+arc(.35,1.32,2.31,3.84)*aware;
  guest.quay.yaw+=look*(max(-1.05,min(1.04,focus-bearing))-guest.quay.yaw);
  guest.quay.pitch+=look*(.071-.086*face+.142*arc(2.53,2.78,2.82,3.11)-guest.quay.pitch);
  guest.quay.tilt=.056*reply-.03*gesture;
  guest.quay.gaze=.66*(share-face)+.22*reply-.41*gesture;
  guest.quay.smile=.113+.773*smile;
  guest.salute={role:'guest',u,gesture,reply,bearing,look,
   watch:face>.5?artist.id:boat.id};
  // Every shutter stroke has a subject. A second picture is possible
  // only on a training run when there is a handover at the pontoon.
  const paired=artist.waiting*guest.waiting;
  const compose=artist.waiting*arc(-.55,.83,2.46,3.28);
  const second=boat.parcel?artist.waiting*arc(4.41,5.63,7.23,7.975):0;
  const press=paired*arc(1.857,2.007,2.12,2.353);
  const trade=boat.parcel?second*boat.parcel.reach*arc(6.838,7,7.091,7.23):0;
  const partner=aim(artist,guest.x,guest.z);
  // Same metre coordinates as serviceDock in night.js. Water height
  // is -0.82 here, pontoon stations are numbered southward from -262.7.
  const parcel=boat.parcel?.box;
  const handover=parcel?[334+parcel[1],parcel[2]-.82,-262.7-parcel[0]]:null;
  const angle2=handover?aim(artist,handover[0],handover[2]):0;
  const check=artist.waiting*(arc(3.43,4.07,4.26,5.44)+(!boat.parcel?arc(4.26,5.44,6.59,7.43):0));
  const nod=arc(2.743,3.016,3.066,3.396)*paired;
  const lookUp=artist.waiting*arc(-1,.15,6.71,8.16);
  const target=partner+(angle2-partner)*second;
  const turn=artist.waiting*(.836+.113*(compose+second));
  const shoot=compose+second;
  artist.quay.yaw+=lookUp*(max(-.9,min(.9,target-turn))*(1-.8*check)-artist.quay.yaw);
  artist.quay.pitch+=lookUp*(-.092+.63*check+.23*nod+.082*second-artist.quay.pitch);
  artist.quay.smile=.154+.634*arc(2.358,2.748,3.43,4.57)*artist.waiting;
  artist.quay.gaze=.23*nod;
  const subject=second>compose?handover:[guest.x,.169+.84*guest.height,guest.z];
  artist.salute={role:'photographer',u,shoot,press:press+trade,nod,check,turn,target,subjectAt:subject,
   subject:second>compose?'parcel':guest.id,portrait:press>0,trade:trade>0}
 }
 function residents(s,block,family=[]){
  const h=s.history,list=[];
  if(!h)return list;
  for(let i=0;i<10;i++){
   const a=plan(h,block,i),d=hypot(a.x-(s.x??0),a.z-(s.nz??0));
   const towards=smooth((10.1-d)/6.4)*smooth((s.speed||0)/22);
   let interest=0;
   for(const p of family)interest=max(interest,smooth((4.2-abs(p.z-a.z))/3.8));
   const t=h.elapsed,look=a.dz,hold=a.waiting;
   const target=a.kind==='dog'?-.1:a.kind==='courier'?.19:a.shelter?-.41*look:.74*look;
   a.turnToCar=towards;
   a.quay={outfit:a.outfit,wind:h.weather.wind??.25,noBag:true,
    yaw:hold*target+(1-hold)*(-look*.73*towards+.27*interest+.09*sin(t*.82+a.seed)),
    pitch:hold*(a.kind==='dog'?.59:a.kind==='courier'?.26:-.103)+.017*sin(t*1.871+a.seed),
    settle:hold};
   if(a.kind==='camera')a.viewClock=s.time??t;
   if(a.kind==='dog'&&!a.shelter){
    // The owner slackens the lead as the dog stops. Near the end of
    // the pause they briefly meet each other's eyes before moving on.
    a.lookBack=hold*smooth((a.dwell-.619)/.221)*smooth((1.168-a.dwell)/.286);
    a.quay.pitch-=.198*a.lookBack;
    a.quay.yaw+=.089*a.lookBack;
    a.quay.tilt=.046*a.lookBack
   }
   if(a.kind==='courier'&&!a.shelter){
    const item=smooth((a.dwell-.16)/.331)*smooth((.894-a.dwell)/.276)*hold;
    a.offer=item;
    a.quay.pitch+=item*.208-.135*hold;
    a.quay.yaw+=hold*(.113-.321*item)
   }
   // Preserve a single facial rig throughout each encounter, including
   // the approach and departure when expressions are nearly neutral.
   if(block===0&&(i===0||i===5)){
    a.quay.gaze=0;a.quay.smile=.114
   }
   list.push(a)
  }
  if(block===0)greeting(s,list);
  return list
 }
 function stance(a,t,details=true){
  const route=StreetCast.lane(a.metres,a.r,a.half);
  const g=StreetCast.gait(a.metres,a.height,a.seed,route),hold=a.waiting;
  g.quay=a.quay;
  if(hold>0){
   const sway=sin(t*.918+a.seed),breath=.004*sin(t*1.91+a.seed);
   g.chestY+=hold*breath;g.headY+=hold*breath;
   g.chestTurn+=.27*hold*a.quay.yaw;g.chestX+=.009*sway*hold;
   for(const l of g.legs){
    // Regular mid-stance on the weight-bearing side, a shortened final
    // swing on the opposite side. Never interpolate a planted shoe.
    const off=(a.metres-a.stop)/(g.stride*a.height);
    if(!l.planted&&off>-.105&&off<.275){
     const settle=smooth(off<0?1+off/.105:1-off/.275);
     const rest=StreetCast.gait(a.metres+(.282-l.p)*g.stride*a.height,a.height,a.seed).legs[l.sign>0?1:0];
     for(const k of ['kneeX','kneeY','kneeF','x','y','z','heelY','heelX','heelZ','toeX','toeY','toeZ',
      'toe','rocker','tilt','rise','flat','clearance','contactX','contactZ']){
      l[k]+=(rest[k]-l[k])*settle
     }
     l.planted=settle===1
    }
    l.ez+=(l.armZ-.041-l.ez)*hold;l.wz+=(.038-l.wz)*hold
   }
  }
  if(a.kind==='runner'&&a.outfit!==12)for(const l of g.legs){
   const flex=1.17+.25*cos(2*PI*l.p);
   l.wy=l.ey-.152*cos(flex);l.wz=l.ez+.152*sin(flex);l.curl=.032
  }
  if(typeof QuayDetails!=='undefined'&&QuayDetails.pose)QuayDetails.pose(a,g,t,details);
  return g
 }
 function sites(h){
  return [
   {kind:0,site:'terrace',x:338.005,z:-256,size:2.5,exists:!!h.objects.cafe,chapter:h.chapter,style:h.chapter==='encounter'?2:h.year<1960?0:h.year>=2087?3:1},
   {kind:1,site:'chess',x:338.025,z:-153,size:2.52,exists:!!h.objects.knight,chapter:h.game,style:h.era===2?3:h.era>=3?0:h.era===0?1:2},
   {kind:2,site:'maple',x:338,z:-50,size:2.66,exists:h.chapter==='promise'||!!h.objects.bench,chapter:h.chapter,style:2}
  ]
 }
 function tree(age){return 1.66+12.16*(1-Math.exp(-max(0,age)/22))}
 return {plan,residents,position,shape,stance,sites,tree}
})();
if(typeof module==='object'&&module.exports)module.exports=RiverLife;

