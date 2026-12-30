'use strict';
// View from the quay. The surface is sampled in water-plane metres, with
// separate long swell, crossing wind waves and short capillary texture.
// The sky, passing hulls, navigation lights and wake are recomputed per frame.
const Marina=(()=>{
 const names=['Biscayne Bay','Lake Kawaguchi','Amalfi Coast','Nile at dusk','Guanabara Bay','Reine Harbour','Yamuna River','River Thames','Sydney Harbour','Amboseli wetlands','River Seine','Moraine Lake','Huangpu River'];
 const frames=[[3,113,764,316],[786,90,741,344],[4,546,758,389],[778,540,751,400]];
 const choices={us:[0,2,3],jp:[1,3,2],it:[0,3,1],eg:[1,3,2],br:[0,2,3],no:[3,2,0],in:[1,3,2],uk:[2,1,3],au:[2,0,3],ke:[3,1,3],fr:[1,2,0],ca:[1,3,1],cn:[2,0,1]};
 const color={us:[52,33,58],jp:[63,79,125],it:[10,93,117],eg:[81,78,67],br:[14,76,91],no:[4,23,43],uk:[10,21,46],in:[58,51,78],fr:[63,53,88],cn:[8,23,58],ke:[66,64,47],ca:[10,83,88],au:[19,68,95]};
 const light={us:.335,jp:.195,it:.217,eg:.8,br:.856,no:.56,uk:.74,in:.204,fr:.79,cn:.59,ke:.29,ca:.29,au:.286};
 const twilight=id=>['cn','no','uk','skyline'].includes(id);
 const boatType=(id,e,j)=>e>=3?1:e===2?(j%2?2:0):choices[id][(j%3+3)%3];
 const sinT=Float32Array.from({length:4096},(_,i)=>sin(2*PI*i/4096));
 const wave=v=>sinT[v&4095];
 const tiles=new Map();
 function sprite(n,dark,era){
  const key=n+4*dark+8*(era===2);if(tiles.has(key))return tiles.get(key);
  const im=images.vessels;if(!im)return null;
  const [x,y,w,h]=frames[n];
  const tile=buf(w,h,c=>{
   c.drawImage(im,x,y,w,h,0,0,w,h);
   c.globalCompositeOperation='source-atop';
   c.fillStyle=dark?'#0b193e91':era===2?'#324bec40':'#f79a4912';c.fillRect(0,0,w,h);
   if(dark||era===2){
    const warm=era===2?'#61efff':'#ffb057';
    const rows=[[.24,.42,.21],[.23,.75,.28],[.077,.762,.343],[.384,.60,.336]][n];
    const [l,r,q]=rows;
    for(let x=l;x<r;x+=.045){
     const y=h-h*q;
     glow(c,w*x,y,32,26,warm,.68);
     c.fillStyle=warm;c.fillRect(w*x,y,11,6)
    }
    c.beginPath();c.moveTo(w*.089,h*.926);c.lineTo(w*.862,h*.9);
    c.lineWidth=era===2?5:1;c.strokeStyle=warm;c.stroke()
   }
  });
  tiles.set(key,tile);return tile
 }
 let buffer,quality=425000,elapsed=0,framesSeen=0;
 function pace(ms){
  if(ms<3||ms>230)return;
  elapsed+=ms;framesSeen++;
  if(framesSeen<19)return;
  const avg=elapsed/framesSeen;
  if(avg>44)quality=max(127000,quality*.78);
  if(avg<21)quality=min(425000,quality*1.14);
  framesSeen=elapsed=0
 }
 // Keep the source panorama independent of the changing water-buffer
 // dimensions. A dolly can change those dimensions by one pixel per tick.
 const skySamples=new WeakMap();
 function surface(w,h,plate,sky,cut){
  let source=skySamples.get(sky);
  if(!source){
   const sheet=buf(1512,504,c=>c.drawImage(sky,0,0,1512,504));
   const still=sheet.getContext('2d').getImageData(0,0,1512,504);
   if(!still?.data)return;
   skySamples.set(sky,source=new Uint32Array(still.data.buffer))
  }
  if(!buffer||buffer.w!==w||buffer.h!==h){
   const ocean=buf(w,h,()=>{}),c=ocean.getContext('2d'),f=c.createImageData(w,h);
   const reflected=buf(w,h,()=>{}),ref=reflected.getContext('2d',{willReadFrequently:true});
   buffer={w,h,ocean,c,f,raw:new Uint32Array(f.data.buffer),ref}
  }
  buffer.source=source;
  return buffer
 }
 const motion=t=>.015*sin(t*1.3)+.007*sin(t*2.07);
 function shipping(L,e,t,stage,pan,focus,dark){
  const actors=[],count=e>=3?2:3;
  for(let i=0;i<count;i++){
   const j=i===count-1?0:i+1;
   const id=boatType(L.id,e,focus+j),im=sprite(id,dark,e);
   if(!im)continue;
   const speed=[.058,.033,.044,.029][id],dir=(j%2?-1:1)*(e>=3&&focus?-1:1);
   const size=j===0?stage?min(.52*W,.66*H):min(.214*W,.296*H):min(W*.37,H)*(.123+j*.064)*(stage?1:.73);
   const span=W+3.4*size;
   const shift=j===0?.376:j===1?.94:j===2?.79:.08;
   const u=stage?.5*(W+H):W;
   const x=fract((1.71*size+shift*W+pan+dir*(t-2.8)*speed*u*(j===0?1:.5+j*.04))/span)*span-size*1.71;
   const v=j===0?stage?.388:.61:.06+.084*j;
   actors.push({x,size,v,dir,im,id,j,angle:motion(t+j*9),bob:.005*sin(1.9*t+2*j)})
  }
  return actors
 }
 function hull(c,o,y,h,reflection=false){
  const {x,size,dir,angle,im}=o,r=size*im.height/im.width;
  c.save();c.translate(x,y);c.scale(dir,reflection?-1:1);c.rotate(angle);
  c.drawImage(im,-size*.5,-r*.968,size,r);
  c.restore()
 }
 function foam(c,o,y,t,dark){
  const {size,x,dir,id}=o;
  c.save();c.translate(x,y);c.scale(dir*size,size);
  c.globalAlpha=dark?.63:.87;
  const tint=dark?'#86c1da':'#f2fcff';
  const power=id===0?1.16:.91;
  for(let r=0;r<3;r++){
   const path=[];
   for(let i=0;i<39;i++){
    const f=i/38,k=sin(13*f+t*4.7+3*r);
    path.push(.427-f*1.97,.009+.022*r*f*f*power+.004*k+.002*sin(f*59-t*5))
   }
   stroke(c,path,dark?'#8bbed133':'#d8eeee40',.0065)
  }
  for(let i=0;i<(size>180?411:81);i++){
   const a=fract(rand(i*32+9)+t*(.45+rand(i)*.31));
   const d=rand(i+13),b=i%3===0;
   const u=b?.412-.185*a:.342-1.98*a;
   const v=b?.011-.043*sin(a*PI)*d:.006+.011*sin(a*11+t)*d+a*a*(d-.24)*.1*power;
   c.globalAlpha=(b?.91:.69)*(1-a)*(dark?.69:1);c.fillStyle=tint;
   const radius=.00066+.0022*rand(i+20);
   c.beginPath();
   c.ellipse(u,v,radius*(b?1.28:2.3+5*a),radius*(b?.87:.7),b?.34*sin(i+6*a):.07*sin(2*t+i),0,2*PI);
   c.fill()
  }
  c.restore()
 }
 // The quay and the road look at the same moving vessels. q is distance
 // south along the wharf, off is distance from its face. Both are metres.
 // The centre of the launch berth is z = -268 in the city grid.
 const berth=5.3,origin=-268+berth,launchLength=8.16;
 const clamp01=v=>clamp(v,0,1);
 const ease=v=>{v=clamp01(v);return v*v*(3-2*v)};
 function harbourState(s,m){
  const h=s.history||{},t=m?.t??h.elapsed??s.time??0,boat=h.boat||{};
  const weather=h.date&&t!==h.elapsed&&typeof Almanac!=='undefined'&&Almanac.weather?
   Almanac.weather(h.date,t):h.weather||{};
  const year=h.year??[1986,2026,2149,1895,1915][s.era]??2026;
  const state=year<1911||h.boat===null?'absent':boat.state||
   (year<2000?'active':year<2028?'restored':year<2053?'training':'exhibit');
  const wind=clamp01(weather.wind??.4),rain=clamp01(weather.rain||0);
  const fog=clamp01(weather.fog||0),snow=clamp01(weather.snow||0);
  const sun=clamp01(weather.sun??.81),season=h.season||weather.season||'summer';
  return {t,year,state,season,wind,rain,fog,snow,sun,id:boat.id||'hirondelle',
   owner:state==='absent'?null:boat.owner||null,
   berth:h.objects?h.objects.pier?.state||'absent':year<1945?'timber':'stone',
   sheltered:season==='winter'}
 }
 // Waypoints fix both position and velocity. The approach loses speed
 // under way, eases into the berth and waits before pushing off. Stops
 // alternate in length. Seeking to a date needs no warm-up or mutable clock.
 const route=[
  [0,-3.73,15.15,7.2,0],[6,37,15.15,6,0],[11,52,22,0,2.5],[16,38,28,-5,0],
  [21,17.7,19,-3.1,-2.36],[25,7.93,11.15,-1.85,-.84],[28,berth,10,0,0],
  [42,berth,10,0,0],[46,-.5,12,-3,.78],[53,-33.5,16.2,-5.3,.38],
  [59,-51,24,0,1.9],[64,-39,26,4.87,-.86],[70,-3.73,15.15,7.2,0]
 ];
 const calls=[70,78,64,81,68,73,76,77,67,108];
 const circuit=calls.reduce((a,b)=>a+b);
 function passage(t){
  let time=t-floor(t/circuit)*circuit,call=0;
  while(time>=calls[call])time-=calls[call++];
  const leave=calls[call]-28;
  const phase=time<=28?time:time<leave?28:time-(leave-42);
  let k=0;while(k<route.length-2&&phase>=route[k+1][0])k++;
  const a=route[k],b=route[k+1],span=b[0]-a[0],u=(phase-a[0])/span;
  const mix=u*u*(3-2*u),v=1-u;
  const position=i=>lerp(a[i],b[i],mix)+u*v*span*(v*a[i+2]-u*b[i+2]);
  const rate=i=>6*u*v*(b[i]-a[i])/span+v*(1-3*u)*a[i+2]+u*(3*u-2)*b[i+2];
  const q=position(1),off=position(2),dq=rate(1),lateral=rate(2);
  const speed=Math.hypot(dq,lateral),docked=time>=28&&time<leave;
  const activity=docked?(time<31?'unloading':time>leave-3?'boarding':'moored'):
   phase>=20&&phase<28?'approach':phase>=42&&phase<48?'departure':
   k===1||k===2||k===9||k===10?'turn':'underway';
  // Ease out the approach yaw before the boat touches the fenders.
  const across=speed>0?lateral/speed*ease(speed/1.66):0;
  const along=(dq>0?1:-1)*sqrt(max(0,1-across*across));
  return {q,off,dq,lateral,speed,docked,activity,call,phase,time,leave,across,along,
   service:ease(min(time-28,leave-time)/3),
   destination:phase<11?'south':phase<42?'clock-quay':phase<59?'north':'south'}
 }
 // Heights in this file are above still water. These functions drive the
 // dock, its boarding bridge, the passengers' feet and both camera views.
 const dockLift=h=>h.berth==='timber'?0:.022*sin(h.t*1.63+1.7);
 function attitude(o,h){
  const phase=h.t*3.71+1055*1.271;
  const power=(.47+h.wind*1.22)*(1-.51*(1-ease(o.speed/1.8)));
  const rise=-launchLength*(.0042*sin(phase)+.0028*sin(phase*1.723+.482))*power;
  const trim=-(.0087*sin(phase+.714)+.0041*sin(phase*1.954))*power;
  return {rise,trim}
 }
 const deckEnd=8.02,boatEnd=9.84,deckCentre=4.77,boatCentre=6.015;
 const bridgeSlope=(boatCentre-deckCentre)/(boatEnd-deckEnd);
 function boardHeight(o,q,off){
  const surface=.4+o.dockLift,lip=.933+o.rise-o.trim*(q-berth);
  // The inboard end rests level over the gunwale, clear of the planking.
  return lerp(surface,lip,clamp01((off-deckEnd)/(9.12-deckEnd)))
 }
 // Each lane crosses the plank in a single continuous line. The opposite
 // trip traverses it in reverse. The pilot and trainee are shift roles,
 // independent of the title holder (who can be walking on the quay).
 function crossing(o,j){
  const before=o.time-28,after=o.leave-o.time,back=before>after;
  const since=min(before,after),delay=j*.207;
  const stand=ease((since-.074-delay)/.578);
  const step=clamp01((since-.69-delay)/2.097);
  // Integrate constant speed with a short acceleration at either end.
  const edge=.144;
  const run=step<edge?step*step/(2*edge):step>1-edge?
   1-edge-(1-step)**2/(2*edge):step-edge*.5;
  const walk=run/(1-edge),settle=ease(min(step,1-step)/edge);
  const shift=j?.482:-.482;
  const seat=boatCentre+shift-berth;
  const atSeat=seat-.066*stand*(1-stand);
  const side=-.255+.415*ease((stand-.323)/.677);
  const q=o.q-atSeat*o.along-side*o.across;
  const off=o.off-atSeat*o.across+side*o.along;
  const length=(boatEnd-7.52)*Math.hypot(1,bridgeSlope);
  const along=walk*length;
  const y0=.438+o.rise-o.trim*atSeat;
  const position={q:q-walk*(boatEnd-7.52)*bridgeSlope,off:off-walk*(boatEnd-7.52)};
  const height=lerp(y0,boardHeight(o,position.q,position.off),stand);
  const turn=ease((since-.243-delay)/.497);
  const head=Math.atan2(o.across,o.along);
  const routeAngle=Math.atan2(1,bridgeSlope);
  const wait=ease((since-2.69-delay)/.71);
  const facing=back?routeAngle:PI+routeAngle;
  const looking=j?PI+.18:.03+(back?0:2*PI);
  const yaw=turn?lerp(lerp(PI,facing,turn),looking,wait):head;
  const support=stand<1?'boat':position.off>deckEnd?'bridge':'pontoon';
  return {role:j?'apprentice':'pilot',key:j?723:144,height:j?1.68:1.799,
   ...position,z:height,yaw,stand,walk,settle,wait,support,returning:back&&o.docked,
   metres:back?length-along:along,seat,aboard:support==='boat'}
 }
 // A tied parcel stays with one of the two crew between calls. Short
 // turnarounds leave it with its carrier. An even number of exchanges
 // closes the manifest at the end of the ten-call circuit.
 const carrier=calls.reduce((ids,duration)=>{
  ids.push(ids.at(-1)^(duration>=68?1:0));return ids
 },[1]);
 function parcel(o,people){
  const {call,time,leave,dockLift}=o;
  const centre=(28+leave)*.5,donor=carrier[call],next=carrier[call+1];
  const owner=time<centre?donor:next;
  const reach=donor===next?0:ease((1.44-abs(time-centre))/1.22);
  const a=people[owner],side=owner?-1:1;
  const x=side*.153*a.height,z=.139*a.height;
  const c=cos(a.yaw),s=sin(a.yaw);
  const handover=[(people[0].q+people[1].q)*.5,7.297,1.449+dockLift];
  const point=[a.q+s*x+c*z,a.off-c*x+s*z,a.z+a.height*(.474-.194*(1-a.stand))];
  const box=point.map((v,i)=>lerp(v,handover[i],reach));
  // The bridge of the handle is 250 mm long. During the handoff each
  // carrier slides to one end. The box and both grips share one basis.
  // Keep each side of the case on the same side of the handle through a
  // turn. The apprentice faces the pilot, hence the reversed local basis.
  // The principal half-angle used to swap the label and seal in one tick.
  const yaw=(1-reach)*Math.atan2(owner?-s:s,owner?-c:c);
  const grips=people.map((_,i)=>{
   const [q,d,h]=i===owner?box:handover;
   const along=(i?1:-1)*.074*(i===owner?reach:1);
   const phi=i===owner?yaw:0;
   return [q+cos(phi)*along,d+sin(phi)*along,h+.157]
  });
  return {owner,reach,box,grips,yaw}
 }
 function launch(h,t=h.t){
  const {id,state,year,owner,berth:dock}=h;
  if(state==='absent')return {id,year,state,owner,berth:dock,present:false,activity:'absent',
   speed:0,wake:0,crew:0,people:[],plank:0,parcel:null};
  const tied=state==='exhibit'||h.sheltered;
  const p=passage(tied?33:t),speed=p.speed;
  const activity=tied?state==='exhibit'?'display':'shelter':p.activity;
  const wake=tied?0:clamp01(speed/6.6);
  const o={...p,id,state,year,owner,berth:dock,present:true,activity,speed,wake,
   dir:p.dq>0?1:-1,drift:origin-p.q,len:launchLength,...attitude(p,h),dockLift:dockLift(h),
   plank:tied?0:ease((min(p.time-28,p.leave-p.time)-.039)/.579)};
  const people=tied?[]:state==='training'?[crossing(o,0),crossing(o,1)]:[crossing(o,0)];
  return {...o,people,crew:people.filter(a=>a.aboard).length,
   parcel:people.length===2?parcel(o,people):null}
 }
 function inspectBoat(s,m){return launch(harbourState(s,m))}
 // Avoid the launch's turning circles. Two ferry directions, a fishing
 // boat and a boat under sail have different timetables in deeper water.
 // The work boat eases to a fixed point at each string of pots. Integrate
 // the speed curve in closed form. At either boundary of a work zone,
 // position and velocity match the through lane exactly. This keeps saved
 // views seekable without storing an extra clock or advancing old trips.
 function pots(q){
  const station=Math.round((q+19.3)/262),centre=station*262-19.3+16*sin(station*5.73);
  const d=q-centre,r=abs(d),hold=8.4,ramp=13.6,zone=72;
  if(r>=zone)return {q,rate:1,haul:null};
  if(r<=hold)return {q:centre,rate:0,haul:.5-.5*d/hold};
  const sign=d<0?-1:1;
  if(r<hold+ramp){
   const u=(r-hold)/ramp;
   return {q:centre+sign*ramp*u*u*u*(1-.5*u),rate:ease(u),haul:null}
  }
  const span=zone-hold-ramp,u=(r-hold-ramp)/span,lost=hold+ramp*.5;
  return {q:q-sign*lost*(1-ease(u)),rate:1+6*u*(1-u)*lost/span,haul:null}
 }
 const cadence=2.76,cruise=1.21,impulse=.095;
 // Projected horizontal sweep peaks with the hull speed. The hull surges
 // once per side, while the paddler exchanges hands high over the deck.
 function riverCourse(kind,base,v,t,id){
  if(kind===4){
   const p=pots(base);
   return {q:p.q,speed:abs(v)*p.rate,haul:p.haul,
    activity:p.haul!=null?'lifting':p.rate<1?'working':'underway'}
  }
  if(kind===5){
   const stroke=t*cadence+id*1.279;
   return {q:base-v*impulse*sin(2*stroke)/(2*cadence),
    speed:abs(v)*(1-impulse*cos(2*stroke)),stroke,activity:'paddling'}
  }
  const sail=kind===1,rate=sail?.121:.083,swing=sail?1.82:2.51;
  const phase=t*rate+id*1.723;
  return {q:base+swing*sin(phase),speed:abs(v+rate*swing*cos(phase)),
   activity:sail?'sailing':'crossing'}
 }
 function harbourLanes(h,centre=origin,reach=120){
  const {year,t}=h,old=year<1946,lanes=[];
  function lane(kind,key,len,off,q0,v,period,route){
   // Include the maximum station offset before clipping by actual position.
   const at=q0+t*v,pad=kind===4?16:3;
   const first=Math.ceil((origin-centre-reach-at-pad)/period);
   const last=floor((origin-centre+reach-at+pad)/period);
   for(let i=first;i<=last;i++){
    const id=key+37*i,course=riverCourse(kind,at+i*period,v,t,id);
    const {q,speed}=course,drift=origin-q;
    if(abs(drift-centre)>reach)continue;
    const phase=t*1.84+id*1.271,power=(.47+h.wind*1.22)*(1-.31*(1-ease(speed/1.18)));
    const rise=-len*(.0042*sin(phase)+.0028*sin(phase*1.723+.482))*power;
    const trim=-(.013*sin(phase+.714)+.0041*sin(phase*1.954))*power;
    lanes.push({...course,kind,key:id,len,off,dir:Math.sign(v),dq:speed*Math.sign(v),drift,rise,trim,route,
     wake:clamp01(speed/(kind===1?2.1:6.3)),electric:kind===2&&h.state==='exhibit',
     open:kind===4&&old,flutter:(.53+1.21*h.wind)*(sin(t*6.22)+.61*sin(t*10.84))})
   }
  }
  lane(old?3:2,1051,11.73,66.5,35,-4.12,324,'north landing');
  lane(old?3:2,1052,12.63,58.7,-177,3.42,326,'south landing');
  lane(4,1053,old?7.94:9.8,47.5,68.1,old?-1.73:-2.03,262,'pot line');
  if(!h.sheltered){
   lane(1,1054,6.73,37.8,-25.4,.91,207,'outer basin');
   if(year>=1946)lane(5,1056,4.38,32.5,27.9,-cruise,114,'boathouse')
  }
  return lanes
 }
 function inspectRoutes(s,m){return harbourLanes(harbourState(s,m))}
 let ensign;const flags=[];
 function maple(){
  if(!ensign)ensign=buf(80,40,g=>{
   g.fillStyle='#b52020';g.fillRect(0,0,80,40);
   g.fillStyle='#fff9e6';g.fillRect(20,0,40,40);
   poly(g,[40,4,37,11,34,9,35,18,30,14,30,17,25,16,27,21,25,22,33,27,
    32,30,39,29,39,36,41,36,41,29,48,30,47,27,55,22,53,21,55,16,50,17,
    50,14,45,18,46,9,43,11],'#cf2520')
  });
  return ensign
 }
 function mapleFlag(c,t,year,wind,wake){
  maple();
  stroke(c,[66,83,44,31],'#c7a679',2.4);
  circle(c,44,31,1.82,'#fff0ce');
  c.save();c.translate(45,35);c.rotate(-.81+.42*wake+.15*wind);
  if(year<1965){
   const bend=3*sin(t*7.1);
   poly(c,[0,0,-38,11+bend,0,20],'#972120');
   stroke(c,[-3,5,-3,15],'#f0dab2',3);c.restore();return
  }
  const phase=fract((7.65*t+.68*sin(3*t)+7*wind+1.32*wake)/(2*PI));
  const frame=floor(phase*24);
  if(!flags[frame])flags[frame]=buf(53,34,g=>{
   let right=51;
   for(let i=0;i<16;i++){
    const a=i/16,p=frame*PI/12-8*a,dy=a*(3.7*sin(p)+1.1*sin(2.7*p));
    const width=2.826-.42*cos(p);
    g.drawImage(ensign,i*5,0,5,40,right-width-.35,6+dy,width+.61,21.4+1.7*a*cos(p));
    right-=width
   }
  });
  c.drawImage(flags[frame],-51,-6);
  c.restore()
 }

 const launchFinishes=new Map(),streetTiles=new Map();
 function varnish(h){
  const key=h.state==='active'?h.year<1950?'early':'late':h.state;
  if(launchFinishes.has(key))return launchFinishes.get(key);
  const tile=buf(572,144,c=>{
   c.drawImage(images.oldportcraft,0,0,572,144,0,0,572,144);
   c.globalCompositeOperation='source-atop';
   if(h.state==='active'){
    c.fillStyle=key==='late'?'#453c3974':'#4d2d223b';c.fillRect(0,0,572,144);
    for(let i=0;i<137;i++){
     const x=29+491*rand(i+99),y=102+31*rand(i*3)-.035*x;
     stroke(c,[x,y,x+17*rand(i+11),y-1],i%2?'#dbb59771':'#37262491',.41+rand(i+5))
    }
   }
   if(h.state==='training'){
    stroke(c,[12,119,241,112,519,98,544,91],'#de5d1b',9);
    stroke(c,[13,115,241,108,519,94,544,87],'#ffdba2',2.6)
   }
   // Rebuild the boot stripe continuously across the spray-cleaned hull.
   c.beginPath();c.moveTo(5,127);c.quadraticCurveTo(244,124,459,109);c.lineTo(541,103);
   c.lineTo(542,144);c.lineTo(5,144);c.closePath();
   c.fillStyle=gradient(c,0,112,0,140,'#231f1b','#322420','#09101a');c.fill();
   c.beginPath();c.moveTo(7,126);c.quadraticCurveTo(244,123,459,108);c.lineTo(540,103);
   c.strokeStyle='#ecdbba';c.lineWidth=1.72;c.stroke();
   // A painted swallow stays in the same place through every refit.
   poly(c,[65,103,83,105,89,98,87,104,94,103,86,107,73,113,79,108],'#ffe1a0');
   stroke(c,[101,107,163,103],'#ecc784',1.42)
  });
  launchFinishes.set(key,tile);return tile
 }
 // Longitudinal, outward and up in metres. The working hand stays on a
 // shaft of constant length. Match the velocity of the immersed tip to
 // the water by matching the first three terms of the stroke's arc.
 function paddlePose(o){
  const a=o.stroke,u=cos(a),v=sin(a),d=u*u;
  const reach=cruise/cadence*u*(1+impulse+d*((1-3*impulse)/6+d*(3-5*impulse)/40));
  const height=.84*v,half=1.12,out=sqrt(half*half-height*height-reach*reach);
  const centre=[.194,0,.647+o.rise+.194*o.trim];
  const onGrip=f=>[centre[0]+reach*f,out*f,centre[2]-height*f];
  const tilt=.105*u,arms=[];
  for(const side of [1,-1]){
   const shoulder=[-.073+.053*v*side+tilt*.22,.172*side,.715+.021*d+o.rise-.036*side*v];
   const wrist=onGrip(.307*side);
   // A two-link solution with a soft outward bias keeps both hands
   // attached through catch, pull, exit and the other arm's recovery.
   const D=wrist.map((n,i)=>n-shoulder[i]),dist=Math.hypot(...D);
   const n=D.map(x=>x/dist),guide=[-.42,.51*side,-1];
   const along=n[0]*guide[0]+n[1]*guide[1]+n[2]*guide[2];
   const s=guide.map((z,i)=>z-n[i]*along);
   const w=(dist*dist+.298**2-.264**2)/(2*dist);
   const k=sqrt(max(0,.298**2-w*w))/Math.hypot(...s);
   const elbow=n.map((z,i)=>shoulder[i]+z*w+s[i]*k);
   const tip=onGrip(side),fraction=tip[2]<0?centre[2]/(centre[2]-tip[2]):1;
   arms.push({side,shoulder,elbow,wrist,tip,blade:onGrip(fraction*side),root:onGrip(side*.615)})
  }
  return {arms,centre,tilt}
 }
 function paddler(o,point,face,beam){
  const {arms,centre,tilt}=paddlePose(o),body=(u,v,h)=>[u,v,h+o.rise+o.trim*u];
  const line=(a,b,w,c)=>beam(point(...a),point(...b),w,c);
  const quad=(a,b,c,d,col)=>face(point(...a),point(...b),point(...c),point(...d),col);
  // A ripple belongs to the patch of water where the blade went in.
  // Reconstruct displacement since that stroke rather than carrying
  // the ring around on the kayak.
  const entry=Math.asin(.647/.84),stroke=floor((o.stroke-entry)/PI);
  const start=entry+stroke*PI,age=(o.stroke-start)/cadence;
  const travel=cruise*(age-impulse*(sin(2*o.stroke)-sin(2*start))/(2*cadence));
  const x=.511-travel,side=stroke%2===0?1:-1;
  const radius=.083+.438*age,fade=sin(age*cadence);
  const ring=i=>[x+radius*cos(i),side*.846+.8*radius*sin(i),.008];
  for(let i=0;i<10;i++){
   const a=i*PI/5,col=i%5===2?[105,126,139]:[187,209,206];
   if(i%5===0||fade<.132)continue;
   line(ring(a),ring(a+.56),.029*fade,col)
  }
  const jacket=[212,76,21],collar=[255,158,44],cap=[237,213,154],skin=[166,99,62],navy=[28,43,52];
  // Section rings taper from a narrow bow to a fuller stern. The scallop
  // at the cockpit sits beneath the lifejacket and leaves room for elbows.
  let prev;
  for(let i=0;i<=12;i++){
   const f=i/6-1,u=.5*o.len*f,b=(1-.12*f)*(1-f*f)*.311+.005,h=.185+.114*f*f;
   const bottom=body(u,0,-.033+.134*f**6),far=body(u,b,h),near=body(u,-b,h);
   const top=body(u,.005,h+.05*(1-f*f));
   if(prev){
    const gold=[255,164+28*f,59],peel=[199+18*f,67+22*f,26];
    quad(prev.bottom,bottom,far,prev.far,peel);
    quad(prev.far,far,top,prev.top,gold);
    quad(prev.top,top,near,prev.near,[241,112+18*f,35]);
    const stripe=(p,q)=>p.map((v,i)=>lerp(v,q[i],.439));
    const water=stripe(bottom,near),old=stripe(prev.bottom,prev.near);
    quad(prev.bottom,bottom,water,old,[104+17*f,40,27]);
    quad(old,water,near,prev.near,[200-42*f,68-23*f,28]);
    line(prev.near,near,.035,cap);
    if(i<4||i>9)line(old,water,.029,[242,138,59])
   }
   prev={bottom,far,near,top}
  }
  line(body(-.49,-.021,.244),body(.345,-.021,.244),.137,navy);
  line(body(.75,.01,.25),body(1.22,.01,.256),.048,[121,61,31]);
  line(body(-1.31,0,.25),body(-.89,0,.247),.065,navy);
  const arm=({side,shoulder,elbow,wrist,tip,blade,root})=>{
   const top=shoulder.map((v,i)=>lerp(v,elbow[i],.77));
   line(shoulder,elbow,.115,skin);line(shoulder,top,.137,navy);
   line(elbow,wrist,.085,skin);line(centre,blade,.045,navy);
   line(root,blade,.159,side>0?[235,158,58]:[254,185,60]);
   line(root,blade,.045,cap);
   line(wrist,wrist.map((v,i)=>v+(tip[i]-v)*.089),.092,skin);
   if(tip[2]<0){
    const [x,y]=blade,r=sqrt(-tip[2])*.43;
    line([x-r,y,0],[x+r,y,.006],r*.46,[233,245,241])
   }
  };
  arm(arms[0]);
  // Small closed, tapered sections carry the face and vest through the
  // longer street lens. Draw far sections first for the bank's 2D canvas.
  const rings=(frame,sections,facets=8)=>{
   const rim=(p,i)=>{
    const a=i*2*PI/facets;
    return frame(p[0]+p[2]*cos(a),p[3]*sin(a),p[1])
   };
   for(let i=0;i<facets;i++){
    const u=2*PI*(i+.5)/facets;
    const k=.875+.119*cos(u)-.115*sin(u);
    for(let j=1;j<sections.length;j++){
     const a=sections[j-1],b=sections[j];
     const color=b[4]||a[4];
     quad(rim(a,i),rim(a,i+1),rim(b,i+1),rim(b,i),color.map(c=>min(255,c*k)))
    }
   }
  };
  rings(body,[[-.108,.224,.103,.122],[-.11,.343,.165,.183,navy],
   [-.092,.546,.16,.203,jacket],[-.079+tilt*.25,.69,.13,.19,[244,107,26]],
   [-.068+tilt*.28,.74,.064,.076,navy]]);
  line(body(-.228,-.147,.617),body(.041,-.154,.53),.042,collar);
  line(body(-.256,-.184,.407),body(.051,-.192,.396),.046,navy);
  const head=(u,v,h)=>body(u+tilt*.34,v,h+.013*cos(2*o.stroke));
  line(head(-.078,0,.697),head(-.048,0,.839),.117,skin);
  rings(head,[[-.018,.776,.06,.058],[-.037,.828,.104,.089,[151,88,52]],
   [-.052,.928,.122,.092,[199,128,79]],[-.055,.989,.102,.084,[180,109,62]],
   [-.057,.994,.123,.118,[76,55,36]],[-.063,1.044,.093,.096,[207,155,85]],
   [-.065,1.073,.03,.032,[243,210,161]],[-.065,1.074,0,0,cap]]);
  line(head(-.134,-.052,.871),head(-.123,-.052,.991),.086,navy);
  line(head(.028,-.033,.943),head(.065,-.037,.889),.047,skin);
  line(head(-.083,-.089,.944),head(.069,-.07,.934),.042,[47,40,37]);
  line(head(-.175,-.021,.983),head(.159,-.021,.963),.041,cap);
  arm(arms[1])
 }
 // A few world-distance streaks cross the softer wake map in the street
 // lens. A crest stays put longitudinally while the bow moves past it.
 // A stopped boat does not drag a picture of a wake along behind it.
 function streetWash(o,point,beam){
  if(o.wake<.089||o.kind===5)return;
  const n=o.kind===1?9:16,L=o.len,power=o.wake;
  const travel=o.q*Math.sign(o.dq)/L;
  for(let i=0;i<n;i++){
   const seed=rand(i*5+33),side=i%2?1:-1;
   const t=fract((i+.41*seed)/n+travel/1.42),u=(.466-1.42*t)*L;
   const y=(.084+.15*t+.044*seed)*L*side;
   const weight=power*(1-t)*min(1,12*t)*(.64+.52*seed);
   const len=(.018+.056*rand(i+49))*L;
   const surf=[123+75*weight,154+64*weight,168+59*weight];
   const h=.012+.082*weight*seed;
   beam(point(u,y,.009),point(u-len,y+.186*len*side,h),.107*weight,surf)
  }
 }
 // The basket rests on the afterdeck between visits. Hoist it clear,
 // swing out, dip below the water, then reverse the order on recovery.
 // The float changes with the hull while the splash line stays at zero.
 function potRig(o){
  const t=o.haul??0,L=o.len;
  const root=o.open?-.25:-.388,height=(o.open?.354:.337)*L;
  const raised=ease(t/.083)*(1-ease((t-.823)/.153));
  const out=ease((t-.079)/.142)*(1-ease((t-.642)/.176));
  const dip=ease((t-.219)/.146)*(1-ease((t-.397)/.231));
  const x=lerp(-.35,-.64,out)*L,near=-.176-.866*out;
  const y=height+.587*out,offset=.042*sin(15*t)*out;
  const deck=o.open?.894:.941,line=-o.rise-(x+offset)*o.trim;
  const top=deck+.644+.709*raised-(deck+1.956-line)*dip;
  return {x,y,near,offset,root,height,deck,line,out,
   rim:max(line,top),bottom:max(line,top-.644),knot:max(line,top+.386)}
 }
 function workDeck(o,point,face,beam,street=false){
  if(street)streetWash(o,point,beam);
  if(o.kind===5){paddler(o,point,face,beam);return true}
  if(o.kind!==1&&o.kind!==4)return false;
  const P=(u,v,h)=>point(u,v,o.rise+u*o.trim+h);
  if(o.kind===1){
   const k=o.len/236,p=(u,h)=>P((u-118)*k,-.17,(311-h)*k);
   const f=o.flutter;
   face(p(122,21),p(104,20+f),p(90,25+3.4*f),p(122,29),[176,58,27]);
   for(const y of [112,162]){
    const x=121-(y-15)*.349;
    beam(p(x,y),p(x-17,y+2*f),.042,[170,81,35])
   }
   return false
  }
  const {x,y,near,offset,root,height,line,rim,bottom,knot}=potRig(o),L=o.len;
  const metal=[61,57,48],bright=[225,190,137],rope=[98,73,54];
  beam(P(root*L,-.3,height),P(x,near,y),.102,metal);
  beam(P(root*L,-.336,height+.062),P(x,near-.02,y+.062),.039,bright);
  beam(P((root+.065)*L,-.24,height-.86),P(x,near,y),.05,rope);
  beam(P(x,near,y+.034),P(x,near,y-.112),.124,metal);
  const tip=P(x+offset,near,knot),breadth=.531;
  beam(P(x,near,y-.076),tip,.046,rope);
  if(rim<=line)return false;
  const edge=(n,h)=>P(x+offset+n*breadth,near,h);
  for(const i of [-1,1])beam(tip,edge(i,rim),.042,bright);
  const hull=[edge(-1,rim),edge(1,rim),edge(.76,bottom),edge(-.76,bottom)];
  face(...hull,[63,88,74]);
  for(let i=0;i<5;i++){
   const u=i*.414-.815;
   beam(edge(u,rim),edge(u*.771,bottom),.041,[173,148,91])
  }
  beam(hull[0],hull[1],.096,[190,89,37]);beam(hull[2],hull[3],.065,rope);
  if(bottom<=line)beam(edge(-1.24,line+.005),edge(1.25,line+.005),.091,[221,236,231]);
  return false
 }
 // The quay uses the same physical points as the street camera. Only
 // projection changes. Widths here are metres, independent of viewport.
 function fromBank(c,o,y,mirror=false){
  const s=o.size/o.len;
  const p=(u,v,h)=>[o.dir*u,o.rise-h-.081*v];
  const tint=t=>'rgb('+t.map(Math.round).join(',')+')';
  c.save();c.translate(o.x,y);c.scale(s,mirror?-s:s);
  workDeck(o,p,(a,b,d,e,t)=>poly(c,[...a,...b,...d,...e],tint(t)),
   (a,b,w,t)=>stroke(c,[...a,...b],tint(t),max(.61/s,w)));
  c.restore()
 }
 // The walking rig uses metres travelled. In the cockpit the legs fold
 // under the console, shoulders lean into the wheel and the hat follows
 // the head. A shared local projection fits both the street and the quay.
 function sailorPose(a,t){
  const {height,key,stand,settle,wait}=a;
  const sit=1-stand,drop=.249*sit,breath=.004*sin(t*2.25+key);
  const g=StreetCast.gait(a.metres,height,key);
  const resting=1-settle,pilot=a.role==='pilot';
  const blend=(v,r)=>lerp(v,r,resting);
  g.quay={bareFace:true,noBag:true,sailor:true,wind:.42,settle:resting,head:pilot?24:26,
   pitch:.051*wait+.117*settle+.16*sin(stand*PI),
   yaw:(pilot?.18:-.14)*wait+.064*sin(t*1.69+key),
   jacket:pilot?[1.57,1.25,1.19]:[.85,1.14,1.41],lower:[.34,.425,.526]};
  g.phase=fract(.243+settle*(fract(g.phase+.257)-.5));
  g.sway*=settle;g.roll*=settle;g.turn*=settle;g.chestTurn*=settle;
  g.hips=blend(g.hips,.519)-drop;
  g.chestX*=settle;g.headX*=settle;
  const lean=.03*sit+.067*sin(stand*PI);
  g.chestY=blend(g.chestY,.805)-drop+breath;
  g.headY=blend(g.headY,.802)-drop+breath;
  g.chestZ=blend(g.chestZ,.014)+lean;
  g.headZ=blend(g.headZ,.032)+lean*1.28;
  for(const l of g.legs){
   const s=l.sign,side=.052*s;
   l.x=blend(l.x,side);l.y=blend(l.y,.049);l.z=blend(l.z,.013*s+.187*sit);
   l.hipX=blend(l.hipX,.056*s);l.hipY=blend(l.hipY,.519)-drop;l.hipF*=settle;
   l.kneeX=blend(l.kneeX,.063*s);
   l.kneeY=blend(l.kneeY,.286-.018*sit);l.kneeF=blend(l.kneeF,.044+.196*sit);
   l.rise*=settle;l.flat=blend(l.flat,1);l.toe=blend(l.toe,.091*s);
   l.contactX=blend(l.contactX,side);l.contactZ=blend(l.contactZ,.042+.013*s);
   l.armX=blend(l.armX,.108*s);l.armY=blend(l.armY,.805)-drop+breath;
   l.armZ=blend(l.armZ,.012)+lean;
   l.ex=blend(l.ex,.136*s);l.ey=blend(l.ey,.633+.04*sit)-drop;
   l.ez=blend(l.ez,.01+(pilot?.123:.073)*sit)+lean;
   l.wx=blend(l.wx,.122*s);l.wy=blend(l.wy,.478+(pilot?.211:.096)*sit)-drop;
   l.wz=blend(l.wz,.071+(pilot?.215:.132)*sit)+lean;
   l.curl=blend(l.curl,.037)
  }
  return g
 }
 // A dry cloth atlas in garment space. Front and back share the belt
 // clock, but only the front opens. The coarser copies keep the stitching
 // from sparkling when people are seen from across the water.
 const kitMaps=new Map();
 function kitCloth(index,pixels){
  const hat=index<2;
  if(!kitMaps.has(index)){
   // Both crew members wear the same cut. Shade the pattern once,
   // changing only the main fabric and embroidered thread between dyes.
   const w=hat?256:320,h=hat?80:192;
   const dark=new Uint32Array(w*h),light=new Uint32Array(w*h);
   const ink=(r,g,b,f)=>(255<<24|min(255,b*f)<<16|min(255,g*f)<<8|min(255,r*f))>>>0;
   let seed=0x724db9;
   function weave(i,j){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return 1+.067*(seed/4294967296-.5)+.018*((i+j)%2-.5)+.015*sin(i*2.42+j*.428)
   }
   function crownRow(j){
    const v=(j+.5)/h,top=.128*(1-v)**3,eye=(v-.59)**2*5800;
    for(let i=0,k=j*w;i<w;i++,k++){
     const x=(i+.5)/w;
     let r=0,g=0,b=0,f=weave(i,j);
     // Six panels converge at the button. Paired topstitch and small
     // breathing eyelets stay attached as the wearer tips their head.
     const seam=abs(fract(6*x+.5)-.5)*43;
     f*=1+.031*sin(2*PI*6*x)-top;
     if(seam<1)f*=.64;
     if(seam>=1&&seam<2.5&&j%5<3)f*=1.16;
     if(v<.032||abs(v-.188)<.014)f*=.52;
     if(v<.173){
      r=32;g=43;b=50;
      if((j===6||j===10)&&i%7<5){r=181;g=127;b=69}
     }
     const hole=(fract(6*x)-.49)**2*1600+eye;
     if(hole<4.3)f*=hole<2.3?.29:1.41;
     // A small cream or midnight swallow picks up the harbour sign.
     const a=abs(x-.5),fold=abs(v-(.469+1.87*a+.048*sin(44*a)));
     if(a<.064&&fold<.045*(1-a/.064)+.013){
      dark[k]=ink(223,181,119,f);light[k]=ink(44,66,70,f);continue
     }
     if(r)dark[k]=light[k]=ink(r,g,b,f);
     else{dark[k]=ink(33,50,65,f);light[k]=ink(219,199,158,f)}
    }
   }
   function vestRow(j){
    const v=(j+.5)/h;
    const sideWave=.021*sin(v*4.4),right=.794+sideWave+1.05*max(0,v-.409);
    const sideRib=1+.091*sin(121*v),d=min(abs(v-.203),abs(v-.438)),rib=.041*sin(3*j);
    for(let i=0,k=j*w;i<w;i++,k++){
     const u=(i+.5)/w,x=fract(2*u);
     let r=0,g=0,b=0,f=weave(i,j);
     const rear=u>=.5,side=x>right,drape=sin(x*7.4+v*15)+.39*cos(21*x-v*8);
     const fold=v-.053*x-.012*drape;
     f*=.997+.041*drape+.036*cos(10*x+3*v)+.016*sin(46*fold);
     // Foam compressed at the binding, faint diagonal folds at the seam.
     if(side&&v<.617){r=42;g=57;b=63;f*=sideRib}
     if(v<.06||v>.96||x>.963&&v>.46||!rear&&x<.053){r=35;g=47;b=54}
     if(v<.014||v>.987||x>.982)f*=.74;
     const seam=x-.746-sideWave;
     if(abs(seam)<.012||abs(x-.926)<.007||abs(v-.062)<.009)f*=.67;
     if((abs(seam+.017)<.006||abs(x-.907)<.005)&&j%6<4)f*=1.23;
     if(!rear&&x<.025&&v<.685&&j%4<2){r=135;g=128;b=104}
     // Reflective patches are stitched onto the shoulders. The binding
     // remains visible right around the arm opening.
     const patch=rear?x<.728&&v>.661&&v<.779:x>.244&&x<.657&&v>.675&&v<.833;
     if(patch){
      r=202;g=199;b=176;f*=1+.049*sin((i+j)*.75);
      if(i%4===0&&j%3===0)f*=.866
     }
     if(d<.067)f*=.823;
     if(d<.046){
      r=32;g=42;b=49;
      f*=1+.126*sin(1.576*i)+rib;
      if(d>.037){r=68;g=76;b=78}
      if(abs(d-.027)<.004&&i%6<4){r=108;g=94;b=74}
     }
     if(x>.67&&x<.735&&d<.083){
      r=41;g=50;b=55;
      if(abs(d-.071)<.008||abs(x-.7)>.026){r=123;g=108;b=85}
     }
     if(r)dark[k]=light[k]=ink(r,g,b,f);
     else{dark[k]=ink(205,65,28,f);light[k]=ink(230,145,37,f)}
    }
   }
   const emit=hat?crownRow:vestRow;
   for(let j=0;j<h;j++)emit(j);
   kitMaps.set(hat?0:2,kitLevels(w,h,dark));
   kitMaps.set(hat?1:3,kitLevels(w,h,light))
  }
  return kitMaps.get(index)[pixels>580?0:pixels>300?1:pixels>152?2:3]
 }
 function kitLevels(w,h,data){
  const levels=[{w,h,data,filter:true}];
  while(levels.length<4){
   const src=levels.at(-1),w=src.w/2,h=src.h/2,data=new Uint32Array(w*h);
   for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){
    const i=y*2*src.w+x*2,d=src.data;
    const p=d[i],q=d[i+1],r=d[i+src.w],s=d[i+src.w+1];
    const a=((p&0xff00ff)+(q&0xff00ff)+(r&0xff00ff)+(s&0xff00ff))>>>2;
    const b=((p&0xff00)+(q&0xff00)+(r&0xff00)+(s&0xff00))>>>2;
    data[k]=0xff000000|(a&0xff00ff)|(b&0xff00)
   }
   levels.push({w,h,data,filter:true})
  }
  return levels
 }
 function sailorKit(a,g,o,project,tri,t){
  const pilot=a.role==='pilot',cream=pilot&&o.year>=1950;
  const navy=[32,46,59],buff=[214,193,154],peak=cream?buff:navy;
  const {headX:x,headY:y,headZ:z,chestX:u,chestY:v,chestZ:w}=g;
  const p=project(u,v,w),q=project(u,v-.219,w);
  const px=Math.hypot(q[0]-p[0],q[1]-p[1])/.219;
  const near=px>=54,close=px>=154,full=px>=408;
  const sinA=sin(a.yaw),cosA=cos(a.yaw),lx=.82*sinA+.33*cosA,lz=.82*cosA-.33*sinA;
  const mount=StreetCast.headMount?.(g,t,a.key);
  const cap=(dx,h,dz)=>mount?project(...mount(x+dx,y+h,z+dz)):project(x+dx,y+h,z+dz);
  function vertex(p,f,col,tx=0,ty=0){
   return [p[0],p[1],p[2],1.029*f*(col?col[0]:1),f*(col?col[1]:1),.964*f*(col?col[2]:1),p[2]*tx,p[2]*ty]
  }
  function join(A,B,cloth){
   if(!A)return;
   for(let i=1;i<A.length;i++){
    tri(A[i-1],A[i],B[i],cloth,false);tri(A[i-1],B[i],B[i-1],cloth,false)
   }
  }
  const hat=near?kitCloth(cream?1:0,px):null;
  const crown=near?[
   [.14,.042,.046,.51],[.143,.057,.067,.67],[.151,.059,.068,.91],
   [.161,.059,.068,1],[.176,.056,.063,1.03],[.188,.049,.055,1.081],
   [.197,.034,.041,1.123],[.202,.013,.017,1.11],[.203,0,0,1.05]
  ]:[[.14,.057,.066,.71],[.16,.059,.069,.98],[.185,.05,.059,1.08],[.202,0,0,1.16]];
  let lower;
  const n=full?24:close?18:near?14:9;
  for(const [h,rx,rz,d] of crown){
   const row=[];
   for(let i=0;i<=n;i++){
    const a=(i/n-.5)*2*PI,X=sin(a),Z=cos(a),light=.876+.167*(lx*X+lz*Z)+.065*abs(X);
    const rise=.005*Z*clamp01((.192-h)/.04);
    row.push(vertex(cap(X*rx,h+rise,Z*rz-.005),d*light,hat?null:peak,i/n,(h-.14)/.063))
   }
   join(lower,row,hat);lower=row
  }
  // A curved visor has a shadowed underside and a bound outer edge.
  const steps=full?16:near?10:6;
  function visor(row){
   const [depth,h,tint,f]=row,points=[];
   for(let i=0;i<=steps;i++){
    const x=2*i/steps-1,s=sqrt(max(0,1-x*x)),z=.013+s*lerp(.032,.086,depth);
    const high=h-.002*x*x-.004*depth*depth;
    const ptr=cap(x*(.046+.0044*depth),high,z);
    points.push(vertex(ptr,f*(.962+.106*lx*x+.059*s),tint))
   }
   return points
  }
  lower=null;
  for(const row of [
   [0,.150,navy,.48],[1,.150,navy,.78],[1,.152,navy,.88],
   [1,.154,peak,.766],
   ...(full?[[.949,.154,peak,1.083],[.905,.154,peak,.74],[.889,.154,peak,1.13],
    [.85,.154,peak,.797],[.828,.154,peak,1.12]]:[]),
   [.65,.154,peak,1.011],[0,.154,peak,.76]
  ]){
   const upper=visor(row);join(lower,upper);lower=upper
  }
  if(o.state!=='training')return;
  // Follow the same hip to shoulder twist as the shirt. The lower
  // binding stays at the waist when the pilot leans into the wheel.
  function body(x,y,z){
   const k=clamp01((v+y-g.hips)/(v-g.hips)),s=sin(lerp(g.turn,g.chestTurn,k)),c=cos(lerp(g.turn,g.chestTurn,k));
   const below=clamp01((-y-.106)/.122);
   return project(lerp(u,g.sway,below)+x*c+z*s,
    v+y+x*g.roll*(1-1.47*k)/.054,lerp(w,.003,below)+z*c-x*s)
  }
  const atlas=near?kitCloth(pilot?2:3,px):null;
  const dye=pilot?[211,64,27]:[224,146,39];
  // Outer radius, inner cut, arm opening and light at each height.
  // No collar cylinder. The front edges part into two shoulder tabs.
  const chest=[
   [-.197,.103,.081,0,PI/2,.51],[-.187,.112,.092,0,PI/2,.861],
   [-.171,.115,.094,0,PI/2,.989],[-.155,.113,.095,0,PI/2,.915],
   [-.136,.116,.096,0,PI/2,.969],[-.114,.118,.097,0,PI/2,1.019],
   [-.096,.121,.098,0,1.434,.987],[-.079,.122,.099,0,1.189,.974],
   [-.058,.124,.101,0,1.048,1.06],[-.045,.124,.098,.205,.984,1.037],
   [-.021,.123,.093,.37,.927,1.008],[-.004,.115,.084,.466,.964,1.08],
   [.013,.102,.068,.491,1.092,1.057],[.022,.098,.055,.534,1.108,.956]
  ];
  const nPanel=full?10:close?8:near?6:4;
  for(const side of [-1,1]){
   let front,liningFront;
   for(const face of [1,-1]){
    let last;
    const edges=[[],[]],lining=[[],[]];
    for(let j=0;j<chest.length;j++){
     if(!near&&![0,2,3,5,6,8,10,12,13].includes(j))continue;
     const [y,rx,rz,cut,arc,level]=chest[j],row=[];
     for(let i=0;i<=nPanel;i++){
      const x=i/nPanel,inner=face<0?(j<11?0:j===11?.184:cut):cut;
      const angle=lerp(inner,arc,x),X=side*sin(angle),Z=face*cos(angle);
      const binding=(x===1&&j>5||x===0&&inner>0)?1:0;
      const fold=.0018*sin(10*x+j*.52)*sin(PI*x),seat=fold-.0028*binding;
      const glint=X*lx+Z*lz;
      const f=level*(.866+.207*glint+.064*abs(X)+.045*max(0,glint)**3)*(1-.193*binding);
      const pt=body((rx+seat)*X,y,(rz+seat)*Z);
      const col=atlas?null:j<2||j===3||j===6?navy:dye;
      // The belt keeper is sewn at a fixed angle below the arm.
      // A constant panel fraction would splay it across the armhole.
      const anchor=min(.7,.779/arc),s=x<anchor?.7*x/anchor:.7+.3*(x-anchor)/(1-anchor);
      row.push(vertex(pt,f,col,(face<0?.503:.002)+.494*s,(y+.197)/.219));
      if(near&&(i===nPanel&&j>=5||!i&&j>=(face===1?8:10))){
       const at=i?1:0;
       // These edges join untextured lining. Convert texture
       // gain to a solid colour before handing it to the rasterizer.
       edges[at].push(vertex(pt,.952+.123*glint,navy));
       lining[at].push(vertex(body((rx-.017)*X,y-.005,(rz-.028)*Z),.665+.143*glint,navy))
      }
     }
     join(last,row,atlas);last=row
    }
    if(near){
     for(let i=0;i<2;i++)join(edges[i],lining[i]);
     last=last.map((p,i)=>vertex(p,.944+.095*cos(i/2),navy))
    }
    if(face>0){front=last;liningFront=lining.map(a=>a.at(-1))}
    else{
     let prior=front;
     const binding=[[],[]],under=[[],[]];
     for(const [d,y] of [[.77,.034],[.45,.04],[0,.042],[-.45,.04],[-.77,.034]]){
      const row=[];
      for(let i=0;i<=nPanel;i++){
       const x=i/nPanel,edge=i===0||i===nPanel;
       const h=y-.007*x,ox=side*(.049+.039*x);
       row.push(vertex(body(ox,h,.045*d),edge?.931:1.075+.082*d-.052*d*d,edge?navy:dye));
       if(near&&edge){
        binding[i?1:0].push(row[i]);under[i?1:0].push(vertex(body(ox,h-.014,.045*d),.67,navy))
       }
      }
      join(prior,row);prior=row
     }
     join(prior,last);
     if(near)for(let i=0;i<2;i++){
      const k=i?nPanel:0;
      join([front[k],...binding[i],last[k]],
       [liningFront[i],...under[i],lining[i].at(-1)])
     }
    }
   }
  }
  if(!near)return;
  // Two raised acetal fasteners curve around the front of the webbing.
  // Return the end faces to the strap so a side view sees no gaps.
  for(const [y,z] of [[-.152,.096],[-.101,.099]]){
   function piece(x0,x1,y0,y1,depth,tint){
    const row=(height,offset)=>[x0,x1].map(x=>vertex(body(x,y+height,z+offset-3*x*x),
     offset<0?.49:height>0?1.092:.88,tint));
    const A=row(y0,-.005),B=row(y0,depth),C=row(y1,depth),D=row(y1,-.005);
    join(A,B);join(B,C);join(C,D);
    for(const i of [0,1])join([A[i],B[i]],[D[i],C[i]])
   }
   piece(-.024,.024,-.012,.012,.005,[21,31,40]);
   piece(-.018,.011,-.009,.009,.008,[44,53,55]);
   piece(-.017,.012,.006,.009,.009,[103,102,86]);
   if(close){
    piece(.015,.02,-.01,.01,.008,[95,96,85]);
    piece(-.016,-.003,-.004,.003,.009,[27,35,41])
   }
  }
 }
 // A salt-marked paper sleeve on the case, including the swallow
 // from the crew's caps. The two faces have independent attachments.
 let parcelPaper;
 function labelMap(width){
  if(!parcelPaper){
   const w=320,h=176,pixels=new Uint32Array(w*h);
   let seed=109101;
   for(let i=0;i<pixels.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const x=i%w,y=(i-x)/w,z=seed/4294967296;
    let r=198,g=143,b=86;
    const edge=min(x,w-1-x,y,h-1-y);
    const margin=abs(abs(x-160)-128);
    const grain=.098*(z-.5)+.023*sin(x*2.6+y*.086)+.016*sin(y*.34+.013*x);
    let v=.97+grain+.036*sin(x*.051+y*.064)+.031*sin(y*.116);
    v*=1-.13*max(0,(6-edge)/6)-.24*max(0,(11-margin)/11);
    if(y<22)v*=.72+(y/22)*.28;
    if(x<32||x>288){
     const crease=abs(min(x,319-x)-min(y,175-y)*.79);
     if(crease<2)v*=crease<1?.61:1.26
    }
    const u=x-118+(y-101)*.056,a=y-98-(x-118)*.056;
    if(abs(u-1)<58&&abs(a-2)<35)v*=.69;
    if(abs(u)<58&&abs(a)<35){
     r=245;g=225;b=183;v=1+grain*.33;
     if(abs(u)>54||abs(a)>31)v*=.72;
     const line=a+23;
     if(u> -48&&u<24+11*sin(.55*(line-line%12))&&line>=0&&line<39&&
       (line+1.26*sin(u*.279)+.8*sin(u*.82))%12<1.35&&z<.94){
      r=83;g=71;b=64
     }else if(a>20&&a<27&&u<47&&u> -48&&x%5<=1){r=144;g=102;b=73}
    }
    const px=x-234,py=y-72;
    if(abs(px)<24.6&&abs(py)<27.6&&abs(px)+abs(py)<50){
     r=144;g=47;b=31;
     if(abs(px)>22||abs(py)>25||abs(19-abs(px))<.7||abs(22-abs(py))<.7||
       abs(px)<16&&abs(py-5+.74*abs(px)+3.6*sin(abs(px)*.26))<3.3-.139*abs(px)){
      r=243;g=210;b=159
     }
    }
    const post=(px+23)**2+(py-22)**2;
    if((abs(post-441)<39||abs(post-625)<27||
      px>-15&&px<38&&abs(py-22)<13&&abs((py+3*sin(px*.16))%6-2)<.75)&&z<.83){
     r*=.44;g*=.51;b*=.66
    }
    pixels[i]=255<<24|min(255,b*v)<<16|min(255,g*v)<<8|min(255,r*v)
   }
   parcelPaper=kitLevels(w,h,pixels)
  }
  return parcelPaper[width>=170?0:width>=89?1:width>=42?2:3]
 }
 function cargoMesh(cargo,point,tri,scale){
  const {box:[q,d,y],yaw}=cargo,u=cos(yaw),v=sin(yaw);
  const vertex=(x,z,h,tint)=>[...point(q+u*x-v*z,d+v*x+u*z,y+h),...tint,0,0];
  const twine=[246,217,167],kraft=[193,132,64];
  const width=scale(q,d,y)*.336;
  const paper=width>13?labelMap(width):null;
  function block(x0,x1,z0,z1,b,t,tint){
   const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
   const lid=corners.map(([x,z])=>vertex(x,z,t,tint));
   tri(lid[0],lid[1],lid[2]);tri(lid[2],lid[3],lid[0]);
   for(let i=0;i<4;i++){
    const j=(i+1)%4,k=.65+.24*cos(yaw+i*PI*.5);
    const dye=tint.map(c=>k*c);
    if(paper&&tint===kraft&&!(i%2)){
     const corner=(x,h,u,v)=>{
      const p=vertex(...corners[x],h,[1,1,1]);
      const light=(.81+.158*cos(yaw+i*PI*.5))*(v?.907:1.057);
      return [p[0],p[1],p[2],light,light*.978,light*.939,p[2]*u,p[2]*v]
     };
     const A=corner(i,b,0,1),B=corner(j,b,1,1),C=corner(i,t,0,0),D=corner(j,t,1,0);
     tri(A,B,C,paper,false);tri(C,B,D,paper,false);
     continue
    }
    const a=vertex(...corners[i],b,dye),w=vertex(...corners[j],b,dye);
    const r=vertex(...corners[i],t,dye),s=vertex(...corners[j],t,dye);
    tri(a,w,r);tri(r,w,s)
   }
  }
  block(-.168,.168,-.11,.11,-.093,.084,kraft);
  // Folded paper lid, turned corners, flax binding, maker's mark. Keep
  // the base under the grip rather than piercing it with the twine.
  const shadow=[128,83,42], fold=[211,158,91];
  block(-.169,.169,-.111,.111,.066,.070,shadow);
  block(-.17,.17,-.112,.112,.069,.086,fold);
  block(-.169,.169,-.111,.111,-.094,-.089,[158,104,53]);
  for(const x of [-.134,.134]){
   block(x-.008,x+.008,-.113,.113,-.095,.088,[150,100,51]);
   block(x-.005,x+.005,-.114,.114,-.096,.089,twine);
   block(x-.014,x+.014,-.024,.024,.088,.092,[88,58,35]);
   block(x-.012,x+.012,-.022,.022,.092,.102,[184,139,72])
  }
  block(-.174,.174,-.004,.004,-.095,.089,twine);
  // Two contrasting strands suggest the fibres beneath the knot.
  if(width>74)for(const x of [-.134,.134]){
   block(x-.004,x-.001,-.1145,.1145,-.096,.089,[194,152,105]);
   block(x+.001,x+.0035,-.1146,.1146,-.096,.089,[255,229,183])
  }
  // A piped leather grip runs between the two brass feet. The handle
  // radius is shared with the finger curl in QuayWalk.
  const count=8;
  let last=null;
  for(const [x,h,tilt,r,leather] of [
    [-.134,.102,1.571,.007,0],[-.134,.144,1.571,.007,0],[-.129,.153,.68,.008,0],
    [-.12,.157,0,.009,0],[-.115,.157,0,.0104,0],[-.111,.157,0,.0104,1],
    [-.107,.157,0,.009,1],[.107,.157,0,.009,1],[.111,.157,0,.0104,1],
    [.115,.157,0,.0104,0],[.12,.157,0,.009,0],[.129,.153,-.68,.008,0],
    [.134,.144,-1.571,.007,0],[.134,.102,-1.571,.007,0]]){
   const ring=[];
   for(let i=0;i<count;i++){
    const t=i*2*PI/count,b=cos(t),a=sin(t);
    const k=.81+.26*b+.17*a+.34*max(0,b*.68-a*.74)**12;
    ring.push(vertex(x-r*sin(tilt)*b,r*a,h+r*cos(tilt)*b,(leather?[107,60,31]:[202,154,87]).map(c=>k*c)))
   }
   if(last)for(let i=0;i<count;i++){
    const j=(i+1)%count;
    tri(last[i],last[j],ring[i]);tri(ring[i],last[j],ring[j])
   }
   last=ring
  }
 }
 // One person offers, the other checks the handle, then acknowledges.
 // Offset the look, lean and nod from the moment when ownership changes.
 // All times are relative to this particular call, including long layovers.
 function exchange(a,g,o,index){
  if(!a.wait||!o.docked||carrier[o.call]===carrier[o.call+1])return;
  const t=o.time-(28+o.leave)*.5,giving=index===carrier[o.call];
  if(t< -2.8||t>2.95)return;
  const pulse=(start,end,rise,fall)=>ease((t-start)/rise)*ease((end-t)/fall);
  const joined=pulse(-2.8,2.95,.77,.89),side=index?-1:1;
  const look=giving?pulse(-2.28,.48,.49,.61):pulse(-1.71,.86,.48,.5);
  const tilt=giving?pulse(-1.78,.75,.95,.75):pulse(-1.52,1.37,.97,1.12);
  const nod=giving?pulse(1.35,2.09,.35,.39):pulse(.82,1.52,.28,.42);
  const smile=giving?pulse(.68,2.67,.56,.67):pulse(.46,2.17,.46,.78);
  const q=g.quay,lean=.029*tilt,down=.008*tilt;
  q.attention=joined;
  q.yaw=lerp(q.yaw,(index?-.143:-.046)+side*(.08*look+.036*nod),joined);
  q.pitch+=((index?-.182:.086)+look*(index?.461:.352)+.128*nod)*joined;
  q.tilt=.042*side*(smile-look);
  q.gaze=(giving?.54:-.51)*pulse(giving?-2.61:-2.03,giving?.22:.51,.21,.32);
  q.response=.46*smile-.083*look;
  g.chestZ+=lean;g.headZ+=lean*1.34;
  g.chestX+=side*.008*tilt;g.headX+=side*.011*tilt;g.chestY-=down;g.headY-=1.61*down;
  for(const l of g.legs){
   const loaded=side===l.sign,lead=loaded?1.13:.73;
   l.armX+=side*.008*tilt;l.armY-=down*lead;l.armZ+=lean*lead;
   // A small counter-swing keeps the spare hand from moving in unison.
   if(!loaded){
    l.ez-=.016*tilt;l.wz-=.037*tilt;l.ex+=.012*l.sign*tilt;
    l.wx+=l.sign*(.029*tilt+.011*nod);l.wy+=.012*tilt
   }
  }
 }
 function graspParcel(a,g,o,index){
  const {reach,owner,grips}=o.parcel,hold=owner===index?1:reach;
  const side=index?-1:1,l=g.legs[index?0:1];
  if(hold<=0)return;
  const [x,z,y]=grips[index],c=cos(a.yaw),s=sin(a.yaw),h=a.height;
  const u=((x-a.q)*s-(z-a.off)*c)/h,v=((z-a.off)*s+(x-a.q)*c)/h;
  // Align the wrist above and behind the grip. Delay closure until the
  // fingers have cleared the leather. Maintain the original stance clock.
  const aim=[u+side*.004,(y-a.z)/h+.024,v-.036];
  const turn=a.yaw-o.parcel.yaw;
  const sign=cos(turn)<0?-1:1;
  l.bail={amount:hold,height:h,along:[sin(turn)*sign,0,cos(turn)*sign]};
  // Travel in an arc instead of interpolating elbows. Interpolating both
  // joints used to shorten the receiving forearm by a third at mid-reach.
  const arc=4*hold*(1-hold);
  const shoulder=[l.armX,l.armY,l.armZ],home=[l.wx,l.wy,l.wz];
  const start=[l.ex,l.ey,l.ez],end=home.map((n,i)=>lerp(n,aim[i],hold));
  end[0]+=arc*side*.014;end[1]+=arc*.028;end[2]+=arc*.022;
  const delta=end.map((v,i)=>v-shoulder[i]);
  const dist=max(.012,Math.hypot(...delta)),axis=delta.map(n=>n/dist);
  const length=(u,v)=>Math.hypot(...u.map((n,i)=>n-v[i]));
  const upper=lerp(length(shoulder,start),.177,hold);
  const lower=lerp(length(start,home),.163,hold);
  const along=clamp((dist*dist+upper**2-lower**2)/(2*dist),0,upper);
  const pole=[side*.64,-.82,-.71].map((n,i)=>lerp((start[i]-shoulder[i])/.057,n,hold));
  const dot=pole.reduce((n,x,i)=>n+x*axis[i],0);
  const guide=pole.map((n,i)=>n-dot*axis[i]);
  const bend=sqrt(max(0,upper**2-along**2))/max(.0001,Math.hypot(...guide));
  [l.ex,l.ey,l.ez]=shoulder.map((s,i)=>s+axis[i]*along+guide[i]*bend);
  [l.wx,l.wy,l.wz]=end;
  l.curl=lerp(l.curl,.035,hold);
  l.hold=hold
 }
 // A near-horizontal forearm needs rings perpendicular to the bone.
 // Reuse the family's articulated hand on the wheel and parcel handle.
 function workingArms(a,g){
  const arms=[];
  for(const l of g.legs){
   const hold=l.hold||0;
   const wheel=a.role==='pilot'?(1-a.stand)*(1-hold):0;
   const curl=lerp(.027,.036,hold);
   const palm=[l.wx-lerp(.008,.004,hold)*l.sign,l.wy-lerp(.056,.024,hold),l.wz+curl];
   if(wheel){
    const grip=[.118*l.sign,.419,.31];
    for(let i=0;i<3;i++)palm[i]=lerp(palm[i],grip[i],wheel)
   }
   l.reach=true;
   arms.push({shoulder:[l.armX,l.armY,l.armZ],elbow:[l.ex,l.ey,l.ez],
    wrist:[l.wx,l.wy,l.wz],target:palm,side:l.sign,wave:false,support:false,bail:l.bail})
  }
  return arms
 }
 function crewMesh(o,t,point,scale,tri){
  if(!o.people||typeof StreetCast==='undefined'||!StreetCast.figure)return;
  if(o.parcel)cargoMesh(o.parcel,point,tri,scale);
  for(const a of o.people){
   const {height,q,off,z,yaw,key,settle}=a;
   const pixels=height*scale(q,off,z);
   if(pixels<5)continue;
   const dir=cos(yaw),side=sin(yaw),g=sailorPose(a,t);
   if(o.year<1950&&typeof images!=='undefined'&&images[StreetCast.banks?.[1]]){
    g.quay.outfit=16;g.quay.jacket=[.923,.965,1.01];g.quay.lower=[.178,.217,.272]
   }
   if(o.parcel){
    const index=a.role==='pilot'?0:1;
    exchange(a,g,o,index);graspParcel(a,g,o,index)
   }
   const project=(u,y,v)=>{
    const x=q+height*(side*u+dir*v);
    let d=off+height*(side*v-dir*u);
    // Keep feet inside while rising. The knee clears the cockpit before
    // the shoe moves over the coaming and onto the boarding bridge.
    if(o.docked&&a.stand<1)d=max(d,o.off+.06-.62*ease((z+height*y-.81)/.13));
    // Place the two feet on the sloping gangway independently.
    const ground=settle*(1-ease((y-.1)/.35))*(boardHeight(o,x,d)-z);
    return point(x,d,z+height*y+ground)
   };
   const material=StreetCast.waterfront(a.role==='pilot'?0:2);
   const light={u:.82*side+.33*dir,v:.82*dir-.33*side,tone:[1.07,.99,.948]};
   const arms=pixels>=54&&typeof QuayWalk!=='undefined'&&QuayWalk.reaching?
    workingArms(a,g):null;
   StreetCast.figure(material,g,pixels,t,key,light,project,tri);
   if(arms)QuayWalk.reaching({a:{stature:1,pixels},g,
    outfit:g.quay.outfit==null?material:{id:g.quay.outfit},
    light:{u:-light.v,v:light.u},arms},project,tri);
   if(pixels>=23)sailorKit(a,g,o,project,tri,t)
  }
 }
 // Loft the launch from measured stations on the original mahogany
 // profile. Each station gives the longitudinal pixel, half beam, sheer
 // and lower edge. Coordinates are in source pixels until projection.
 const stations=[
  [8,31,119,128],[18,45,104,131],[35,52,94,131],[76,59,86,132],
  [102,61,83,132],[141,62,79,133],[190,63,77,134],[242,63,73,134],
  [286,62,69,135],[318,61,66,135],[348,59,64,137],[384,55,61,138],
  [411,50,57,138],[443,43,54,139],[479,33,51,138],[510,22,49,127],
  [531,14,47,111],[547,8,46,88],[558,4,45,69],[566,0,44,48]
 ];
 const clothSamples=new WeakMap();
 function skin(im){
  let result=clothSamples.get(im);
  if(!result){
   const w=im.width,h=im.height;
   result={w,h,data:new Uint32Array(im.getContext('2d').getImageData(0,0,w,h).data.buffer)};
   clothSamples.set(im,result)
  }
  return result
 }
 // Continuous seams run from one hull station to the next. The leather
 // follows the rolled top of each seat back, including the shaded return.
 let windscreen,timberSkin,seatSkin;
 function brightwork(){
  if(timberSkin)return;
  timberSkin=skin(buf(384,96,g=>{
   const data=g.createImageData(384,96),p=data.data;
   for(let v=0,k=0;v<96;v++)for(let u=0;u<384;u++,k+=4){
    const i=v%12,j=floor(v/12),grain=v+.251*sin(.053*u+.367*v)+.484*sin(.019*u+v*.28);
    const shine=9*sin(grain*2.75)+6*sin(grain*7.12)+9*rand(k+53);
    const line=i===0?-46:i===1?53:i===11?-26:0;
    const dye=shine+line+19*(rand(631+j)-.5)+17*cos(.0164*u-1.2);
    p[k]=139+dye;p[k+1]=67+dye*.731;p[k+2]=36+dye*.611;p[k+3]=255
   }
   g.putImageData(data,0,0)
  }));
  seatSkin=skin(buf(112,64,g=>{
   const data=g.createImageData(112,64),p=data.data;
   for(let v=0,k=0;v<64;v++)for(let u=0;u<112;u++,k+=4){
    const rib=sin(PI*((u%14)+.5)/14);
    const seam=24*sqrt(rib)-36*(1-rib)**4;
    const dye=seam+22*cos(.069*v-1.34)-.303*v+13*(rand(k+911)-.5);
    p[k]=190+dye;p[k+1]=152+dye;p[k+2]=111+dye;p[k+3]=255
   }
   g.putImageData(data,0,0)
  }))
 }
 // The training launch can fill the whole picture from the quay. Bake
 // the refit's small details once in the same 572 by 144 station space.
 // Only opaque materials use the street sampler's bilinear path.
 let refit;
 function launchCloseup(o){
  if(refit)return refit;
  const plate=(w,h,paint,filter=true)=>({...skin(buf(w,h,paint)),filter});
  // Pre-filter the long side in timber coordinates. Six vertical samples
  // per station unit resolve the fine coach lines at the closest berth.
  const hull=plate(1716,864,g=>{
   g.scale(3,6);g.fillStyle='#34201a';g.fillRect(0,0,572,144);
   g.drawImage(varnish(o),0,0);
   const sheer=(offset,width,dye)=>{
    g.beginPath();
    for(const [x,,y] of stations)g.lineTo(x,y+offset);
    g.lineWidth=width;g.strokeStyle=dye;g.stroke()
   };
   // Preserve the original painted swallow, boot stripe and sun on
   // the varnish. The mahogany cap and rub rail follow the actual sheer.
   const amber=gradient(g,0,0,572,0,'#613522','#995232','#653321','#a05731','#5f311c');
   sheer(4.9,11.5,amber);
   g.save();g.beginPath();g.moveTo(0,0);g.lineTo(572,0);g.lineTo(572,92);
   g.lineTo(519,98);g.lineTo(241,112);g.lineTo(0,119);g.closePath();g.clip();
   for(const v of [13,23.5,34,44.5]){
    sheer(v,.61,'#2c100f72');sheer(v+.42,.35,'#ffe5bf44')
   }
   for(let i=0;i<216;i++){
    const x=rand(i)*574,y=48+rand(i+802)*75,length=28+rand(i+371)*93;
    const d=length*(.059+.046*rand(i+76));
    g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+.41*length,y-d*.37+.63,x+.64*length,y-d*.73-.88,x+length,y-d);
    g.strokeStyle=i%2?'#f6b97134':'#360e0743';g.lineWidth=.21+rand(i+9)*.25;g.stroke()
   }
   g.restore();
   const boot=[12,119,241,112,519,98,544,91];
   stroke(g,boot,'#5c250c',9.25);
   stroke(g,boot,gradient(g,0,0,572,0,'#ad4319','#c54d1f','#ec7831','#ba4518'),8.6);
   stroke(g,[13,115,241,108,519,94,544,87],'#ffdba2',1.72);
   sheer(1.2,.58,'#f2ba769e');sheer(6.5,3.35,'#321f1a');sheer(6.08,2.06,'#686058');
   sheer(5.59,.91,'#fae6c4');sheer(6.52,.45,'#b5c4c8');sheer(9.76,.42,'#ffe0a781');
   for(const [x,,y] of stations.slice(1,-1)){
    g.fillStyle='#402f23';g.beginPath();g.arc(x,y+6.16,.54,0,2*PI);g.fill();
    g.fillStyle='#fae7ca';g.fillRect(x-.31,y+5.75,.55,.29)
   }
   // Oval fairleads where both springs meet the side of the launch.
   for(const [x,y] of [[502,65],[141,100]]){
    const ring=(w,h,colour)=>{
     g.fillStyle=colour;g.beginPath();g.ellipse(x,y,w,h,-.074,0,2*PI);g.fill()
    };
    ring(7.6,3.37,'#311913');
    ring(7.21,3.08,gradient(g,x,y-3,x,y+3,'#ffeac4','#afc3cb','#65554a','#372620','#efcd98'));
    ring(3.91,2.22,'#cb9d69');ring(3.65,1.86,'#2a1611');
    for(const j of [-1,1])g.fillRect(x+5.4*j-.35,y-.61*j,.76,.77)
   }
  },false);
  const deck=plate(1152,336,g=>{
   // Stable, straight planks run through the curved foredeck. Grain
   // stays anchored on the boat as its attitude changes on the water.
   for(let i=0;i<14;i++){
    const y=i*24;
    g.fillStyle=gradient(g,0,y,0,y+24,'#532818','#ba7548','#914326','#823919','#964823');
    g.fillRect(0,y,1152,24);
    g.fillStyle=i%2?'#43190e38':'#ffbd7121';g.fillRect(0,y,1152,24);
    for(let j=0;j<32;j++){
     const seed=i*97+j,x=rand(seed)*1330-226,v=y+2+20*rand(seed+321);
     g.beginPath();g.moveTo(x,v);g.bezierCurveTo(x+58,v+3,x+134,v-3,x+255,v);
     g.strokeStyle=j%2?'#ffd99c46':'#48160467';g.lineWidth=.4+rand(seed+92);g.stroke()
    }
    g.fillStyle='#461d10';g.fillRect(0,y,1152,1.6);
    g.fillStyle='#f4c685';g.fillRect(0,y+1.6,1152,.84)
   }
   g.fillStyle=gradient(g,0,0,1152,0,'#42150900','#3f130960','#fff5de15','#fdd9a443','#391a0c6a');
   g.fillRect(0,0,1152,336)
  });
  const hide=plate(512,184,g=>{
   for(let j=0;j<8;j++){
    const x=j*64;
    g.fillStyle=gradient(g,x,0,x+64,0,'#87563a','#d6a675','#eac594','#ebc495','#ddb48a','#b3825a','#754629');
    g.fillRect(x,0,64,184);
    for(let i=0;i<184;i+=6){
     g.fillStyle='#f3daaa';g.fillRect(x+4,i,1.32,3.53);
     g.fillStyle='#794e36';g.fillRect(x+5.2,i,1,3.3)
    }
   }
   g.fillStyle=gradient(g,0,0,0,184,'#fff1d256','#bc6b291e','#64280d1e','#46221874');
   g.fillRect(0,0,512,184)
  });
  const cheek=plate(112,160,g=>{
   g.fillStyle=gradient(g,0,0,67,156,'#f1c58b','#c29263','#a8754c','#734024');
   g.fillRect(0,0,112,160);
   g.strokeStyle='#623d29';g.lineWidth=3.2;g.beginPath();
   g.moveTo(12,160);g.lineTo(33,29);g.quadraticCurveTo(37,9,55,9);
   g.quadraticCurveTo(72,8,77,28);g.lineTo(101,160);g.stroke();
   g.translate(0,1.6);g.strokeStyle='#f9d496';g.lineWidth=1.3;g.setLineDash([4,2]);g.stroke()
  });
  const fascia=plate(336,64,g=>{
   g.fillStyle=gradient(g,0,0,0,64,'#371a0c','#a45e37','#733a22','#381914');g.fillRect(0,0,336,64);
   for(const x of [82,112,142]){
    const r=x===112?15:10;
    for(const [a,dye] of [[r,'#e7c390'],[r-2,'#27241f']]){
     g.fillStyle=dye;g.beginPath();g.arc(x,30,a,0,2*PI);g.fill()
    }
    stroke(g,[x,30,x+4,26],'#ffeac1',1.5)
   }
  });
  const glass=skin(buf(320,128,g=>{
   g.fillStyle=gradient(g,0,0,0,128,'#bdd7ec71','#5c8b9d43','#7fa1a446','#3c617a6e');
   g.fillRect(0,0,320,128);
   const glint=g.createLinearGradient(0,0,320,88);
   for(const [at,dye] of [[0,'#ffffff00'],[.31,'#ffffff06'],[.52,'#fff4cf3b'],[.546,'#fffae615'],[.88,'#d2e3e904']])glint.addColorStop(at,dye);
   g.fillStyle=glint;g.fillRect(0,0,320,128)
  }));
  return refit={hull,deck,hide,cheek,glass,fascia}
 }
 // A soft highlight, a dark gasket and a reflected sky edge. The
 // fastening points are the same as those on the distant launch.
 const silverEdge=[[-1,41,37,35],[-.37,101,88,71],[0,54,56,58],[.36,188,201,205],[.68,255,239,213],[1,96,93,88]];
 const brassEdge=[[-1,46,28,20],[-.5,94,54,30],[.1,201,142,76],[.57,252,233,181],[1,140,95,55]];
 const welt=[[-1,97,60,38],[.26,238,203,144],[1,169,117,79]];
 const leatherEdge=[[-1,34,18,13],[.5,108,48,22],[1,170,106,61]];
 function launchMesh(o,t,point,tri){
  if(!images.oldportcraft||o.state==='exhibit')return false;
  const k=o.len/572;
  const at=(x,y,v=0)=>{
   const along=k*(x-286),cross=k*v;
   return point(o.q+o.along*along-o.across*cross,o.off+o.across*along+o.along*cross,
    k*(133-y)+o.rise+along*o.trim)
  };
  function quad(a,b,c,d,tone){
   const v=p=>[p[0],p[1],p[2],...tone,0,0];
   const A=v(a),B=v(b),C=v(c),D=v(d);
   tri(A,B,C);tri(A,C,D)
  }
  function map(a,b,c,d,m){
   const alpha=!near||m!==near.hull;
   tri(a,b,c,m,alpha);tri(a,c,d,m,alpha)
  }
  const uv=(p,x,y,l)=>[p[0],p[1],p[2],l,l,l,x*p[2],y*p[2]];
  function bar(a,b,rad,dye){
   const dx=b[0]-a[0],dy=b[1]-a[1];
   const spread=rad/Math.max(.0001,Math.hypot(dx,dy));
   const side=(p,s)=>[p[0]+s*spread*dy,p[1]-s*spread*dx,p[2]+1e-6];
   quad(side(a,-1),side(a,1),side(b,1),side(b,-1),dye)
  }
  const mid=at(286,80),tall=at(286,20);
  const size=Math.hypot(mid[0]-tall[0],mid[1]-tall[1])/60;
  const scale=clamp(size,.29,2.45),near=o.state==='training'&&size>=1.95?launchCloseup(o):null;
  if(!near)brightwork();
  const tile=near?near.hull:skin(varnish(o));
  function roll(a,b,r,profile){
   const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
   if(len<.1)return;
   const width=min(10,size)*r/(len*mid[2])*(dx<0?-1:1);
   const edge=(p,[u,R,G,B])=>{
    const z=p[2],f=u*width*z;
    return [p[0]+dy*f,p[1]-dx*f,z*(1+z*k*r*.69),R,G,B,0,0]
   };
   let l,h;
   for(const value of profile){
    const p=edge(a,value),q=edge(b,value);
    if(l){tri(l,h,q);tri(l,q,p)}
    l=p;h=q
   }
  }
  const brass=[214,180,124],bone=[242,207,166],ink=[47,34,32],chrome=[223,215,201];
  const warm=o.state==='active'?[111,59,35]:[144,71,36];
  let previous,priorU,priorBeam;
  for(const [x,width,edge,bottom] of stations){
   const section=(v,y,tint)=>{
    const p=at(x,y,v);
    return [...p,tint,tint,tint,x/572*p[2],y/144*p[2]]
   };
   // An inner dark lip and a fine brass bead edge the open cockpit.
   const sides=[-1,1].map(side=>{
    const shine=.95+.07*o.along*side;
    const half=side*width;
    return [section(half,edge,shine),section(half*.985,lerp(edge,bottom,.59),shine),
     section(half*.78,bottom,shine*.96),at(x,edge-.7,half*.857)]
   });
   if(previous){
    const front=near&&sides[1][0][2]>sides[0][0][2]?1:0;
    for(let side=0;side<2;side++){
     const i=side^front;
     const a=previous[i],b=sides[i];
     map(a[0],b[0],b[1],a[1],tile);map(a[1],b[1],b[2],a[2],tile);
     if(near){
      const l=i?.94:.68;
      map(uv(a[0],priorU,0,l),uv(b[0],x/572,0,l),uv(b[3],x/572,1/14,l),uv(a[3],priorU,1/14,l),near.deck);
      roll(a[0],b[0],.47,silverEdge)
     }else{
      quad(a[0],b[0],b[3],a[3],i?warm:ink);
      bar(a[0],b[0],.96*scale,chrome)
     }
    }
    // Close the keel right through the stem. At the end-on view the
    // raised forefoot and transom are both visible above the surface.
    quad(previous[0][2],previous[1][2],sides[1][2],sides[0][2],[39,30,26]);
    const covered=x<=102||x>348;
    if(covered){
     const a=previous[0][3],b=previous[1][3],c=sides[1][3],d=sides[0][3];
     const shade=o.state==='active'?.86:1.04;
     const U=near?priorBeam/126:.5,V=near?width/126:.5;
     map(uv(a,priorU,.5-U,shade),uv(b,priorU,.5+U,shade),uv(c,x/572,.5+V,shade),
      uv(d,x/572,.5-V,shade),near?near.deck:timberSkin)
    }
   }else quad(sides[0][0],sides[1][0],sides[1][2],sides[0][2],[82,45,31]);
   previous=sides;priorU=x/572;priorBeam=width
  }
  // Transom, cockpit floor, rolled leather seat backs and steering wheel.
  if(near){
   const sole=(x,v)=>uv(at(x,96,v),x/572,.5+v/126,.49);
   map(sole(96,-53),sole(96,53),sole(351,53),sole(351,-53),near.deck);
   // A padded brow returns underneath the windscreen to the helm.
   const edge=(x,y,w)=>[-w,w].map(v=>at(x,y,v));
   const a=edge(348,63.3,50.56),b=edge(336,65,49),c=edge(341,84,46);
   quad(a[0],a[1],b[1],b[0],[99,46,24]);
   map(uv(b[0],0,0,1),uv(b[1],1,0,1),uv(c[1],1,1,1),uv(c[0],0,1,1),near.fascia);
   roll(b[0],b[1],1.38,leatherEdge);roll(a[0],a[1],.56,brassEdge);
   // Two low mooring cleats sit over the fore and aft spring fittings.
   for(const [x,y] of [[76,85.3],[515,48]]){
    const stud=(u,v)=>at(x+u,y-v,13.3);
    roll(stud(-6,.1),stud(6,.1),.88,silverEdge);
    for(const s of [-1,1])roll(stud(s*2,0),stud(s*2,3.2),.86,brassEdge);
    roll(stud(-6.4,3.5),stud(6.4,3.5),.96,silverEdge)
   }
  }else quad(at(96,96,-53),at(96,96,53),at(351,96,53),at(351,96,-53),ink);
  for(const [x,y] of [[113,65],[181,60],[246,54]]){
   if(near){
    // The outside cheek rolls inward to meet the stitched face. Each
    // end is one closed fan. The feet, floor and back stay in place.
    let last;
    for(const [u,v,f,l] of [[-8,95,1,.61],[-2,y+4,.17,.9],[-1,y+2,.09,.96],
     [1,y+.48,.043,1],[3,y,.023,1.06],[7,y+.14,.038,1.02],[10,y+1.3,.095,.99],
     [12,y+4,.16,.91],[18,95,1,.66]]){
     const row=[-1,1].map((s,j)=>[
      uv(at(x+u,v,42*s),j,f,l),
      uv(at(x+lerp(u,5,.08),v+1,44*s),j,f,l*.78),
      uv(at(x+lerp(u,5,.08),v+1,44*s),(u+8)/26,(v-y)/(95-y),.97)
     ]);
     if(last){
      map(last[0][0],last[1][0],row[1][0],row[0][0],near.hide);
      for(let j=0;j<2;j++){
       const a=last[j],b=row[j];
       map(a[0],b[0],b[1],a[1],near.hide);
       tri(a[2],b[2],uv(at(x+5,96,j?44:-44),.5,1,.87),near.cheek,true);
       roll(a[2],b[2],.31,welt)
      }
     }
     last=row
    }
    continue
   }
   let last;
   for(const [u,v,f,l] of [[-8,95,1,.68],[-2,y+3,.13,.82],[1,y,.04,1],
    [8,y+.25,.07,1.06],[12,y+4,.16,.94],[18,95,1,.82]]){
    const a=uv(at(x+u,v,-44),0,f,l),b=uv(at(x+u,v,44),1,f,l);
    if(last){
     map(last[0],last[1],b,a,seatSkin);
     for(let j=0;j<2;j++){
      const side=j?44:-44,p=j?b:a;
      quad(last[j],p,at(x+9,95,side),at(x+8,95,side),[181,137,105]);
      bar(last[j],p,scale*.87,bone)
     }
    }
    last=[a,b]
   }
  }
  const hub=at(309,49,-18),column=at(337,73,-18);
  if(near)roll(hub,column,1.7,brassEdge);else bar(hub,column,scale*2.4,brass);
  let p;
  const segments=near?32:16;
  for(let i=0;i<=segments;i++){
   const r=i*PI/(segments/2),w=at(309+6*cos(r),49-14*cos(r),15*sin(r)-18);
   if(near){
    if(p)roll(p,w,.93,leatherEdge);
    if(i%8===0)roll(hub,w,.57,silverEdge)
   }else{
    if(p)bar(p,w,scale*1.49,ink);
    if(i%4===0)bar(hub,w,scale*.82,brass)
   }
   p=w
  }
  // Water-tinted laminated glass wraps around two angled side panes.
  if(!near&&!windscreen)windscreen=skin(buf(32,64,g=>{
   g.fillStyle=gradient(g,3,0,23,56,'#bacde9c4','#7791b38c','#fff6e7a1','#597ba090');
   g.fillRect(0,0,32,64)
  }));
  const pane=(x,y,v,u,w)=>{
   const p=at(x,y,v);
   return [...p,1,1,1,u*p[2],w*p[2]]
  };
  p=null;
  let index=0;
  for(const [x,y,v,a,b,d] of [[319,62,-52,313,66,-53],[361,26,-39,386,59,-47],
   [377,22,0,410,55,0],[361,26,39,386,59,47],[319,62,52,313,66,53]]){
   const u=near?index/4:1;
   const top=pane(x,y,v,u,0),base=pane(a,b,d,u,1);
   if(p){
    map(p[0],top,base,p[1],near?near.glass:windscreen);
    if(near){
     roll(p[0],top,.79,silverEdge);roll(p[1],base,1.12,brassEdge)
    }else{
     bar(p[0],top,scale*1.17,chrome);bar(p[1],base,scale*1.2,brass)
    }
   }
   if(near){
    const joint=f=>at(lerp(a,x,f),lerp(b,y,f),lerp(d,v,f));
    roll(top,base,.71,silverEdge);
    if(index>0&&index<4){
     roll(base,joint(.136),1.41,brassEdge);
     roll(joint(.098),joint(.139),1.5,silverEdge);
     roll(top,joint(.925),1.04,silverEdge)
    }
    p=[top,base]
   }else{
    bar(top,base,scale*1.44,chrome);
    p=[pane(x,y,v,0,0),pane(a,b,d,0,1)]
   }
   index++
  }
  const mast=at(44,31);
  bar(at(66,87),mast,scale*1.42,brass);
  if(o.year<1965){
   quad(at(44,32),at(11,57,6*sin(t*6)),at(47,51),at(50,48),[164,39,26])
  }else{
   const leaf=skin(maple());
   let old;
   for(let i=0;i<=10;i++){
    const u=i/10,phase=7.65*t+.658*sin(t*3.12)-7.91*u;
    const bend=3.9*u*sin(phase),stream=8.24*u*cos(phase);
    const corner=v=>{
     const p=at(45-41*u+9*v,34+u*(24-13*o.wake)+19*v+bend,stream+v*1.8);
     return [...p,1,1,1,(1-u)*p[2],v*p[2]]
    };
    const top=corner(0),base=corner(1);
    if(old)map(old[0],top,base,old[1],leaf);
    old=[top,base]
   }
  }
  return true
 }
 const canCast=o=>o.state!=='exhibit'&&typeof Night!=='undefined'&&Night.castLayer&&
  typeof StreetCast!=='undefined'&&images.oldportcraft;
 function mirrorLaunch(o,h,cam,water){
  const {w,h:b,reflection}=water,{extent,f,fx,centre}=cam;
  if(o.x+f*.658<0||o.x-f*.658>W)return;
  const depth=water.mirrorDepth||(water.mirrorDepth=new Float32Array(w*b));
  depth.fill(0);
  // Project the same rotated hull and figures below the water plane.
  // Only the later wave pass distorts their reflected silhouette.
  const point=(q,d,y)=>[(centre+fx*(q+cam.shift)/d)*w/W,(5.78*extent+f*y)/d*b/extent,1/d];
  Night.castLayer(w,b,reflection,depth,tri=>{
   launchMesh(o,h.t,point,tri);
   crewMesh(o,h.t,point,(q,d)=>min(15,f*w/W/d),tri)
  })
 }
 let castBuffer;
 function paintLaunch(c,o,h,cam,level,hull){
  if(!canCast(o))return false;
  // Only split the composite when somebody can cross in front of the
  // landing. Underway the whole crew share one pass with the cockpit.
  if(!hull&&!o.plank)return true;
  const {f,fx,centre,extent}=cam,base=extent*5.78;
  const scale=min(1.88,1080/H),x0=floor(o.x-f*.658),y0=floor(o.y-.326*f);
  const w=Math.ceil(1.316*f*scale),b=Math.ceil((.407*f+.049*H)*scale);
  if(x0>W||x0+w/scale<0||w<2||b<2)return true;
  if(!castBuffer||castBuffer.w!==w||castBuffer.h!==b){
   const im=buf(w,b,()=>{}),g=im.getContext('2d'),data=g.createImageData(w,b);
   castBuffer={w,h:b,im,g,data,pixels:new Uint32Array(data.data.buffer),z:new Float32Array(w*b)}
  }
  const {im,g,data,pixels,z}=castBuffer;
  pixels.fill(0);
  const point=(q,d,y)=>[(centre-x0+fx*(q+cam.shift)/d)*scale,((base-f*y)/d-y0)*scale,1/d];
  // Keep the real hull depth for the second pass. The pontoon and plank
  // composite between hull and crew. Feet vanish behind the coaming only
  // when their actual positions move below the rim.
  const crew=!hull||!o.plank;
  if(hull)z.fill(0);
  Night.castLayer(w,b,pixels,z,tri=>{
   if(hull)launchMesh(o,h.t,point,tri);
   if(crew)crewMesh(o,h.t,point,(q,d)=>f*scale/d,tri)
  });
  // Reuse the same depth allocation as the camera follows the launch.
  // Limit texture transfers to the projected bounds of the visible pass.
  let left=w,top=b,right=0,bottom=0;
  const span=(q,d,lo,hi)=>{
   const [x,y]=point(q,d,hi);
   left=min(left,x);right=max(right,x);
   top=min(top,y);bottom=max(bottom,y+(hi-lo)*scale*f/d)
  };
  for(const u of [-1,1])for(const v of [-1,1]){
   if(hull)span(o.q+u*4.17*o.along-v*o.across,o.off+u*4.17*o.across+v*o.along,
    o.rise-.179,o.rise+1.752);
   if(crew)for(const a of o.people)
    span(a.q+.853*u,a.off+.853*v,a.z-.33,a.z+1.08*a.height)
  }
  left=max(0,floor(left)-4);top=max(0,floor(top)-4);
  const rw=min(w,Math.ceil(right)+4)-left,rh=min(b,Math.ceil(bottom)+4)-top;
  if(rw>0&&rh>0){
   g.putImageData(data,0,0,left,top,rw,rh);
   c.drawImage(im,left,top,rw,rh,x0+left/scale,y0+level+top/scale,rw/scale,rh/scale)
  }
  return true
 }
 // A low-sided working dory precedes the cabin trawler. The fisherman
 // and his basket are isolated from the bundled trawler material.
 let workBoat;
 function dory(){
  if(workBoat)return workBoat;
  if(!images.vessels)return null;
  return workBoat=buf(572,246,c=>{
   const wood=gradient(c,0,162,0,241,'#b88155','#633827','#916047','#382828','#151e22');
   const bow=[12,162,91,177,294,185,479,170,560,146];
   stroke(c,[81,178,143,24,326,165],'#423738',2);
   stroke(c,[144,20,144,189],'#5b3824',7);
   stroke(c,[146,19,146,187],'#e3bb75',2);
   poly(c,[140,24,89,33,141,45],'#a63a24');
   stroke(c,[121,151,335,118],'#674530',8);
   for(let i=0;i<3;i++)stroke(c,[143,139-i*8,316,115-i*4,335,119],'#f4ddb6',9);
   for(let i=0;i<7;i++)stroke(c,[157+i*24,115-i*3,160+i*24,147-i*3],'#594336',2.6);
   for(const x of [76,177,247,306]){
    c.fillStyle='#785339';c.fillRect(x,153,58,39);
    for(let i=0;i<5;i++)stroke(c,[x,155+6*i,x+57,155+6*i],'#dba365',2.5);
    for(let i=0;i<4;i++)stroke(c,[x+i*16,153,x+i*16,188],'#372c28',2)
   }
   c.drawImage(images.vessels,1291,711,105,135,369,53,105,135);
   poly(c,[...bow,542,190,479,225,360,236,98,232,43,210],wood);
   stroke(c,bow,'#231f21',12);
   stroke(c,bow,'#ffc888',4);
   for(let i=1;i<5;i++){
    const d=10*i;
    stroke(c,[19+4*i,167+d,115,183+d,294,192+d,469,181+d,555-8*i,157+d],
     i===1?'#f2d1a5':'#3a201b',i===1?5:2)
   }
   for(const x of [113,339]){
    stroke(c,[x,160,x,204],'#d8c9a3',3);circle(c,x,205,11,'#252225');
    circle(c,x,201,9,'#af8154')
   }
  })
 }
 // The first passenger service after the launch retires is imagined
 // here as a low glass saloon under a shallow photovoltaic canopy.
 // One material serves the road, the quay and both reflections.
 let daylight;
 function shuttle(){
  return daylight??=buf(608,232,c=>{
   const glass=gradient(c,0,64,0,154,'#bdd6da','#325668','#15303c','#322f24');
   const pearl=gradient(c,0,96,0,216,'#fde5c6','#fff7e7','#cfbaa5','#764732');
   const keel=gradient(c,0,159,0,223,'#144b52','#296568','#203d48','#0f202a');
   const gold='#ffc463',ink='#172634';
   poly(c,[29,166,584,171,561,215,521,223,111,225,47,211],keel);
   poly(c,[22,150,54,151,98,54,410,54,562,139,602,137,593,182,498,199,89,194,24,178],pearl);
   poly(c,[68,145,107,63,410,63,544,141,516,156,83,154],glass);
   for(let i=0;i<13;i++){
    const x=117+i*29,y=111+sin(13*i)*5;
    c.fillStyle=i%3===2?'#614c3a':'#122837';
    c.fillRect(x-10,y+9,21,34);
    circle(c,x,y,8,i%4===0?'#182b34':'#312623');
    stroke(c,[x-6,y-3,x-6,y+4],'#cd925a',2)
   }
   for(let i=0;i<8;i++){
    const x=106+i*47;
    const u=(x-243)*.149;
    const bottom=x+u;
    c.fillStyle='#dcebef30';c.beginPath();c.moveTo(x,68);c.lineTo(x+18,68);
    c.lineTo(bottom+18,148);c.lineTo(bottom,148);c.fill();
    stroke(c,[x,67,bottom,152],'#162636',6);
    stroke(c,[x+3,67,bottom+3,152],'#cead87',2.2)
   }
   poly(c,[242,58,318,58,326,176,234,176],ink);
   for(const x of [247,284]){
    poly(c,[x,74,x+26,74,x+29,158,x-3,158],glass);
    stroke(c,[x-4,71,x+28,71],gold,4)
   }
   stroke(c,[279,72,279,166],'#747873',2.5);
   poly(c,[39,55,107,32,448,32,476,39,495,54,392,66,91,65],ink);
   for(let i=0;i<10;i++){
    const x=101+37*i;
    poly(c,[x,35,x+33,35,x+37,46,x-14,46],i%3?'#395467':'#4a6880')
   }
   stroke(c,[46,53,128,57,381,55,497,49],'#f9d9ad',9);
   stroke(c,[39,63,115,65,387,65,488,57],gold,3);
   stroke(c,[358,33,363,6],ink,4);
   stroke(c,[342,16,388,16],'#fff1d3',5);
   poly(c,[14,167,177,175,407,174,598,151,594,184,395,205,102,197,27,186],keel);
   stroke(c,[21,173,187,182,402,181,596,160],gold,6);
   stroke(c,[35,194,392,210,586,188],'#dbb487',6);
   stroke(c,[17,131,26,137,73,139],ink,3);
   for(const x of [19,49,70])stroke(c,[x,137,x+4,173],ink,3);
   for(const x of [153,181,388,419,450]){
    circle(c,x,193,4,'#192831');circle(c,x,193,2.4,gold)
   }
   poly(c,[497,176,534,180,551,166,547,181,559,178,546,186,512,194,523,184],'#ffebbf');
   stroke(c,[588,140,596,139],'#ff753a',5)
  })
 }
 function portSprite(kind,h){
  if(kind===4&&h.year<1946)return dory();
  if(kind===2&&h.state==='exhibit')return shuttle();
  return sprite([0,1,2,1,3,3][kind],false,1)
 }
 function portHull(c,o,y,t,h,mirror=false){
  if(o.kind===5)return fromBank(c,o,y,mirror);
  const {kind,x,size,pitch,dir}=o,im=images.oldportcraft;
  if(!im||kind>=2){
   const tile=portSprite(kind,h);
   if(tile){
    hull(c,{x,size,angle:pitch,dir,im:tile},y,0,mirror);
    if(kind===4)fromBank(c,o,y,mirror)
   }
   return
  }
  const w=kind===0?572:236,s=size/w;
  c.save();c.translate(x,y);c.scale(dir*s,mirror?-s:s);c.rotate(pitch);
  if(kind===0){
   c.translate(-286,-133);
   const bounce=.83*sin(t*5.04)+.54*sin(t*8.33+.75);
   const helm=(x,seat,lifejacket)=>{
    c.save();c.translate(x,seat+bounce);
    c.drawImage(im,0,156,94,76,0,0,94,76);
    if(lifejacket){
     poly(c,[7,47,13,32,20,27,31,31,25,36,16,52,18,59,6,56],'#d45a1c');
     stroke(c,[16,32,21,34],'#fff3bd',2.7);
     stroke(c,[8,48,16,49],'#291f21',2.6)
    }
    c.restore()
   };
   // Keep the small pilot cutout as the fallback without the street rig.
   if(typeof Night==='undefined'||!Night.castLayer||typeof StreetCast==='undefined'){
    if(o.crew===2)helm(175,5,true);
    if(o.crew)helm(246,-1,h.state==='training')
   }
   c.drawImage(im,101,156,35,39,310,31,35,39);
   c.drawImage(varnish(h),0,0);
   if(!mirror)mapleFlag(c,t,h.year,h.wind,o.wake);
   stroke(c,[311,62,351,30,374,24],'#ecd6b5',1.51);
   if(h.state==='exhibit'){
    // A canvas tonneau and a brass rail protect the retired boat.
    poly(c,[87,77,107,61,166,56,253,53,313,45,325,60],'#244455');
    stroke(c,[89,76,162,70,325,59],'#cfba89',2.51);
    for(let i=0;i<12;i++)circle(c,101+18*i,73-1.27*i,1.11,'#fcdb8c')
   }
   c.globalAlpha=(.33+.22*sin(3.8*t+pitch*142))*h.sun;
   stroke(c,[434,69,455,67,470,65],'#fff4df',1.73);
   stroke(c,[452,84,444,101],'#fff6be',2.1)
  }else{
   c.translate(-118,-311);
   c.drawImage(im,580,0,236,320,0,0,236,320);
   stroke(c,[13,297,123,19,227,284],'#473e3888',.753);
   stroke(c,[129,279,120,23],'#fffaf0',1.35);
   stroke(c,[137,278,218,278,230,283],'#3c3c42a0',.813);
   stroke(c,[33,261,130,269],'#5e4e38',1.31);
   // The street pass adds live cloth over the cached sail material.
  }
  c.restore();
  if(kind===1&&!o.still)fromBank(c,o,y,mirror)
 }
 function shipMaterial(o,h){
   const {kind,crew}=o,vessel=[0,1,2,1,3,3][kind];
   const historic=kind===4&&h.year<1946;
   const stamp=kind===0?h.state+'-'+crew+'-'+(h.year<1950)+'-'+(h.year<1965):
    historic?'dory':o.electric?'canopy':'river';
   const name='port-'+kind+'-'+stamp;
   let boat=streetTiles.get(name);
   if(!boat){
    if((kind<2||kind===5)&&images.oldportcraft){
     const w=kind===0?572:kind===5?136:236,b=kind===0?144:kind===5?43:320;
     boat=buf(w,b,g=>portHull(g,{...o,x:w*.5,size:w,pitch:0,dir:1,service:0,wake:crew?1:0,
      still:true,stroke:.41,trim:0,rise:0},b*.965,0,{...h,wind:.4,sun:.81}))
    }else boat=portSprite(kind,h);
    if(boat)streetTiles.set(name,boat)
   }
   return {name,vessel,boat}
 }
 function harbourTraffic(s,time){
  const h=harbourState(s,{t:s.history?.elapsed??time}),hero=launch(h),out=[];
  const fleet=harbourLanes(h,s.nz??origin,237);
  if(hero.present)fleet.push({...hero,kind:0,key:1055});
  for(const o of fleet){
   const {name,vessel,boat}=shipMaterial(o,h);
   // Increasing q points south, opposite the z axis used by the city.
   if(boat)out.push({...o,dir:-o.dir,boat,vessel,name})
  }
  return out
 }
 // Surges of foam have a bright crest, a diffused edge of bubbles and
 // a rough middle. The strip is broken into moving packets so the crests
 // travel over the water, instead of being anchored to the stern.
 const rollers=[];
 function roller(id){
  if(rollers[id])return rollers[id];
  return rollers[id]=buf(192,48,g=>{
   const data=g.createImageData(192,48),dst=new Uint32Array(data.data.buffer);
   for(let j=0;j<48;j++)for(let i=0;i<192;i++){
    const k=i+j*192,x=i/96-1,y=j/24-1;
    const speck=rand(k+id*233),bubble=rand((i>>2)+(j>>1)*67+id*749);
    const swell=.148*sin(x*12+id)+.19*sin(x*6+1.482*id)+.1*bubble;
    const falloff=1-x*x-(y+swell)*(y+swell)*1.827;
    const air=clamp((falloff+.572*speck+.24*bubble-.586)*1.52,0,1);
    const alpha=air*(.45+.52*speck)*(.626+.38*bubble);
    const value=clamp(207+51*speck+24*bubble-35*y,156,255);
    dst[k]=(alpha*255<<24)|(min(255,value+3)<<16)|((value-2)<<8)|value
   }
   g.putImageData(data,0,0)
  })
 }
 // A packet is born at the actual stern, on a fixed world-time lattice.
 // Reconstructing the last eight seconds is inexpensive and also works
 // after a direct seek, a calendar return, or a cold load mid-turn.
 function wakeTrace(s,m){
  const h=harbourState(s,m);
  return wakeHistory(h)
 }
 function wakeHistory(h){
  const out=[];
  if(h.state==='absent'||h.state==='exhibit'||h.sheltered)return out;
  const lifetime=8.4,rate=5;
  for(let i=floor(h.t*rate),n=0;n<=rate*lifetime;n++,i--){
   const born=i/rate,age=h.t-born,survival=clamp01(1-age/lifetime);
   const p=passage(born);
   if(p.speed<.021||!survival)continue;
   const speed=clamp01(p.speed/6.65),seed=(i%3810+3810)%3810;
   const crest=sqrt(speed)*survival*survival*ease(age/.284);
   const spread=.387+age*(.561+.135*speed);
   const distortion=.119*sin(age*1.44+seed*.122);
   const q=p.q-3.08*p.along+age*.117,off=p.off-3.08*p.across+distortion;
   const length=.972+speed*1.477+.214*age;
   out.push({born,age,seed,q,off,along:p.along,across:p.across,spread,crest,length})
  }
  return out
 }
 function crests(history,draw){
  for(const p of history){
   const {seed,crest,age,q,off,spread,length,across,along}=p;
   if(crest<.008)continue;
   for(let side=-1;side<=1;side++){
    const k=rand(seed*3+side),shift=side*spread*(.911+.161*k);
    const d=off+shift*along;
    // Do not cast spray onto the landing when the stern is alongside.
    const x=q-shift*across;
    if(d<8.62&&x>3.39&&x<13.2)continue;
    const alpha=crest*(side?.75:1.13)*(.671+.484*k);
    const breadth=side?.83+.19*age:1.83+.43*age;
    const u=along+across*side*.196,v=across-along*side*.196;
    draw(x,d,u,v,length,breadth,alpha,(seed+side+3)%3)
   }
  }
 }
 function portTrail(c,cam,h,level){
  const {centre,f,fx,extent}=cam;
  c.save();
  crests(wakeHistory(h),(q,d,u,v,length,breadth,alpha,index)=>{
   const k=f/d,x=centre+(q+cam.shift)*fx/d,y=extent*5.78/d;
   const dx=fx/d*(u-(q+cam.shift)*v/d),dy=-y*v/d;
   const area=max(.15*k,Math.hypot(dx,dy));
   const width=length*area;
   if(x+width<0||x-width>W)return;
   const height=max(2.34,breadth*y*k/(area*d)*1.91);
   c.globalAlpha=min(1,alpha);
   if(abs(dy)<.023*area)c.drawImage(roller(index),x-width*.5,level+y-height*.5,width,height);
   else{
    c.save();c.translate(x,level+y);c.rotate(Math.atan2(dy,dx));
    c.drawImage(roller(index),-width*.5,-height*.5,width,height);
    c.restore()
   }
  });
  c.restore()
 }
 // The gulls lift together as a launch approaches their patch of water.
 // Sample a short look-ahead and the receding track, so a paused launch
 // and a cold seek produce the same response without a mutable flock.
 function roost(h){
  if(h.sheltered)return [];
  const {t}=h,centre=-9.45+4.17*sin(.146*t),d=19.43+.84*cos(.175*t);
  let calm=1;
  if(h.state!=='absent'&&h.state!=='exhibit')for(const dt of [-.74,0,.79]){
   const p=passage(t+dt);
   const distance=Math.hypot(centre-p.q,d-p.off);
   calm*=1-ease((10.22-distance)/6.88)*ease(p.speed/2.8)
  }
  return [0,1,2].map(j=>{
   const lift=ease((1-calm-.06*j)/.94);
   const phase=t*(19.62+j*.41)+j*2.29,beat=sin(phase);
   const q=centre-2.7*j-.51*sin(t*.883+j)-lift*(3.43+j*.41);
   const off=d+.69*j+sin(t*.711+3.73*j)*.28+2.35*lift;
   const z=.129+.025*sin(t*3.4+4.1*j)+lift*(1.7+.466*j-.084*beat);
   return {q,off,z,lift,beat,j,phase}
  })
 }
 function waterfowl(s,m){return roost(harbourState(s,m))}
 function gull(a,face){
  const {q,off,z,beat,lift,phase}=a;
  const point=(x,y,d)=>[q+x,off+d,z+y];
  const white=[231,228,212],blue=[119,135,150],dark=[54,58,64];
  for(const side of [1,-1]){
   const p=(x,y,d)=>point(x,y,d*side);
   face(p(-.229,.006,0),p(.178,.021,0),p(.272,.066,.031),p(.14,-.074,.078),blue);
   face(p(-.22,.031,0),p(-.051,-.092,.068),p(.15,-.07,.047),p(.17,.039,0),white);
   face(p(-.204,.124,0),p(-.11,.146,.042),p(-.036,.043,.041),p(-.239,-.011,0),white);
   face(p(-.231,.092,0),p(-.331,.063,0),p(-.183,.041,.012),p(-.163,.106,.022),[216,128,46]);
   const tip=.49*beat+.116*sin(phase-.63),fold=1-lift;
   const root=p(-.11,.027,.038),back=p(.142,.01,.078);
   const elbow=p(.119*fold-.146*lift,.076+lift*(.256+.135*beat),.1+.324*lift);
   const wrist=p(.209*fold-.016*lift,.05+lift*(.112+.107*beat),.095+.341*lift);
   const end=p(.305+.183*lift,.073+lift*tip,.036+.653*lift);
   face(root,elbow,wrist,back,side===1?white:blue);
   face(elbow,end,wrist,back,blue);
   face(wrist,end,p(.32+.188*lift,.056+lift*tip,.041+.644*lift),back,dark)
  }
 }
 function floatingBirds(c,cam,h,level){
  const {centre,f,fx,extent}=cam;
  const xy=([q,d,z])=>[centre+fx*(q+cam.shift)/d,level+(5.78*extent-f*z)/d];
  for(const a of roost(h)){
   const [x,y]=xy([a.q,a.off,0]),k=f/a.off;
   if(x<-k||x>W+k)continue;
   c.save();c.globalAlpha=.7-.44*a.lift;
   c.fillStyle='#25283788';c.beginPath();c.ellipse(x,y,k*.297,k*.042,0,0,PI*2);c.fill();
   if(a.lift<.75){
    c.strokeStyle='#dfebf0a4';c.lineWidth=max(.47,.027*k);
    c.beginPath();c.ellipse(x,y,k*(.428+.07*sin(h.t*3+a.j)),k*.093,0,0,PI*2);c.stroke()
   }
   c.restore();
   gull(a,(b,d,e,g,rgb)=>poly(c,[...xy(b),...xy(d),...xy(e),...xy(g)],'rgb('+rgb.join(',')+')'))
  }
 }
 // The two bow waves follow the waterline in metres. Blend front and
 // back visibility as the beam crosses the line of sight on a turn.
 function bowWash(c,o,h,cam,level,front){
  const {f,fx,centre,extent}=cam,{q,off,along,across,wake}=o;
  const sight=((q+cam.shift)*across-off*along)/Math.hypot(q+cam.shift,off);
  const point=(u,v,z=0)=>{
   const x=q+cam.shift+u*along-v*across,d=off+u*across+v*along;
   const k=f/d;
   return [centre+x*fx/d,level+(extent*5.78-f*z)/d,k,x/d]
  };
  if(!front){
   const boundary=[];
   for(const [u,v] of [[-4,-.49],[-2,-.97],[.51,-.98],[2.87,-.62],[3.5,0],
    [2.87,.62],[.51,.98],[-2,.97],[-4,.49]]){
    const [x,y]=point(u,v);boundary.push(x,y)
   }
   poly(c,boundary,'#1122337a')
  }
  if(wake<.014)return;
  c.save();c.fillStyle='#fffdf6';
  for(const side of [-1,1]){
   const visible=ease(.5+2.69*side*sight);
   const intensity=wake*(front?visible:1-visible);
   if(intensity<.003)continue;
   for(let i=0;i<15;i++){
    const p=fract((i+.21*side)/15+h.t*.67),n=rand(719+i*side);
    const u=3.11-p*6.98,v=side*(.566+.417*ease(p/.334)+.336*p*p);
    const [x,y,k,angle]=point(u,v,.024+.032*sin(p*24+h.t*5.19));
    const width=k*(.53+(1.641+.697*n)*abs(along-angle*across)*fx/f);
    const height=max(1.44,k*(.254+.124*n+.169*p));
    c.globalAlpha=intensity*ease(p/.169)*ease((1-p)/.176);
    c.drawImage(roller(i%3),x-width*.5,y-height*.68,width,height)
   }
   for(let i=0;i<38;i++){
    const seed=79.741+i+side*49.8,n=rand(seed+8);
    const p=fract(rand(seed)+h.t*(1.71+n*1.89)),a=rand(seed+11);
    const u=2.981-2*a-p*(.652+.792*rand(seed+6));
    const v=side*(.617+.379*a+.349*p);
    const [x,y,k]=point(u,v,4*p*(1-p)*(.079+.348*n*n)*wake);
    c.globalAlpha=intensity*(1-p*p)*(.38+.61*rand(seed+54));
    const r=max(.44,(.014+.028*rand(seed+101))*k);
    c.fillRect(x,y,r,.89*r)
   }
  }
  c.restore()
 }
 function portWake(c,o,y,t,front){
  const {size,x,dir,pitch,wake}=o;
  if(wake<.017)return;
  c.save();c.translate(x,y);c.scale(dir,1);
  const distance=o.q*dir/o.len;
  if(!front){
   c.fillStyle='#11273f7e';c.beginPath();
   c.ellipse(-.041*size,.004*size,.46*size,.013*size,pitch,0,2*PI);c.fill();
   const length=.97;
   const count=6;
   for(let i=0;i<count;i++){
    const f=fract((i+.38*rand(i+15))/count+distance/length);
    const d=length*f,side=i%3-1,k=rand(i+77);
    const spread=(.008+d*.044)*.66;
    const u=-.339-d,v=side*spread*(.666+.512*k)+(.008+.022*f)*sin(22*d+t*2+i)+.014;
    const w=(.362+.22*k+.15*f)*size;
    const h=max(2.86,.043*size*(.573+.673*rand(i*3.713))*(1+.82*f));
    c.globalAlpha=wake*.76*(1-f)*min(1,27*f);
    c.drawImage(roller(i%3),u*size-w*.5,v*size-h*.5,w,h)
   }
  }else{
   const length=.94,n=4;
   for(let i=0;i<n;i++){
    const f=fract(i/n+distance/length),d=rand(i+45);
    const u=.41-f*length,v=.011+pitch*u+.004*sin(26*f+4*t+i);
    const w=(.238+.119*d)*size;
    const h=max(2,size*.022*(.87+d*.57)*(1+.45*f));
    c.globalAlpha=wake*.71*min(1,f*4.7);
    c.drawImage(roller(i%3),u*size-w*.5,v*size-h*(.58+.25*d),w,h)
   }
  }
  c.restore()
 }
 // After retirement the same hull is kept under the glass shelter.
 function boatHouse(c,o,y,h){
  const {size,x}=o;
  c.save();c.translate(x,y);c.scale(size/600,size/600);
  poly(c,[-321,-147,-289,-197,285,-197,326,-147],'#53626ab0');
  poly(c,[-321,-147,-309,-147,-286,-194,286,-194,314,-147,326,-147,292,-201,-290,-201],'#e5c592');
  c.fillStyle='#6f8f961e';c.fillRect(-313,-146,627,158);
  for(let i=-3;i<=3;i++){
   const l=i*103;
   stroke(c,[l,-149,l,13],'#344452c0',3.4);
   stroke(c,[l+1,-149,l+1,13],'#f4efe4b3',1.28);
   if(i<3)poly(c,[l+44,-146,l+66,-146,l+26,-6,l+6,-6],'#fdf5dd24')
  }
  stroke(c,[-325,-145,326,-145],'#24313e',5.5);
  stroke(c,[-325,-149,326,-149],h.season==='winter'?'#fff7eb':'#d7c09a',3.6);
  c.restore()
 }
 // Near the berth the operator pans. Beyond it the camera begins to
 // move along the quay, keeping a normal field of view on both turns.
 // The bearing and its derivative are continuous at both joins.
 function rail(r){
  const distance=abs(r),u=clamp01((distance-.62)/.67);
  const bearing=distance<=.62?r:Math.sign(r)*(.62+.67*u*(1-.5*u));
  return {bearing,shift:22.5*(r-bearing)}
 }
 function shoreView(s,m={}){
  // Save only the operator's framing. Compute the optical centre from
  // that setting and the live boat position, even after a cold seek.
  const manual=clamp(m.scroll||0,-3.2,3.2);
  const f=min(.903*H,.951*W);
  const viewAt=offset=>({...m,offset,rail:rail(offset*W/f)});
  if(!m.follow){
   // A deliberate drag replaces the opening move, including a return to centre.
   if(manual||m.fixedPan)return viewAt(manual);
   const tracking=typeof QuayWalk!=='undefined'&&QuayWalk.familyPan?QuayWalk.familyPan(s,m):0;
   return viewAt(clamp(tracking,-3.2,3.2))
  }
  const h=harbourState(s,m),craft=m.craft||0;
  // Invert the monotone track in camera units. The result depends on
  // position alone, so reverse seeks and album comparisons agree.
  function framing(target){
   // Keep the unclipped solution until concurrent targets are blended.
   let hi=max(3.2*W/f,abs(target.q)/22.5+1),lo=-hi;
   for(let i=0;i<42;i++){
    const r=(lo+hi)*.5,{bearing,shift}=rail(r);
    if(target.q+shift+bearing*target.off<0)lo=r;
    else hi=r
   }
   return (lo+hi)*.5*f/W
  }
  const aim=track=>viewAt(clamp(track+manual,-3.2,3.2));
  const boat=craft===0?launch(h):null;
  if(boat?.present)return aim(framing(boat));
  // A passing boat eventually leaves the reach. Ease back to the bank
  // before the next one enters. If opposing ferries share the view,
  // smoothly favour the one nearer the centre of the channel.
  const type=craft===2&&h.year<1946?3:craft===1&&h.sheltered?4:craft||4;
  let total=0,offset=0,empty=1;
  for(const vessel of harbourLanes(h,origin,200)){
   if(vessel.kind!==type)continue;
   const angle=abs(vessel.q)/vessel.off,visible=ease((2.15-angle)/1.18);
   if(!visible)continue;
   const weight=visible/(1+(angle/.48)**4);
   total+=weight;offset+=weight*framing(vessel);
   empty*=1-visible
  }
  return aim(total?offset*(1-empty)/total:0)
 }
 function portFleet(h,extent,pan){
  // Project lateral distances in the plane normal to the viewing ray.
  // Without the cosine factor a boat stretches as the camera pans.
  const f=min(.903*H,.951*W),{bearing,shift}=rail(pan/f);
  const sweep=1/sqrt(1+bearing*bearing),fx=f*sweep;
  const centre=.5*W+bearing*fx;
  const reach=max(130,(abs(bearing)+.5*W/fx)*66.5+26);
  const fleet=harbourLanes(h,origin+shift,reach),boat=launch(h);
  if(boat.present)fleet.push({...boat,kind:0,key:1055});
  const cam={centre,f,fx,sweep,shift,extent};
  for(const o of fleet){
   const {off,q}=o;
   const size=f*o.len/off,x=cam.centre+(q+shift)*fx/off;
   const y=(extent*5.78-f*o.rise)/off;
   Object.assign(o,{size,x,y,pitch:-o.trim})
  }
  return {cam,fleet:fleet.filter(o=>o.x>-3.15*o.size&&o.x<W+3.15*o.size)}
 }
 // A floating landing moves more slowly than the launch. The ramp's
 // shore end stays fixed. Draw the same deck into the reflection.
 let pontoon;
 function landing(c,h,cam,y,mirror=false){
  if(h.berth==='absent')return;
  const {centre,f,fx,sweep,extent}=cam;
  const left=centre+fx*(.417+cam.shift/7.53),top=.383*extent;
  const width=Math.ceil(1.54*f),height=Math.ceil(.526*extent);
  if(left>W+4||left+width*sweep<0)return;
  const key=[h.berth,h.state==='exhibit',width,height,h.season].join('/');
  if(!pontoon||pontoon.key!==key){
   const im=buf(width,height,g=>{
    g.translate(0,-top);
    const local={...cam,centre:-.417*f};
    paintLanding(g,{...h,t:0,snow:h.season==='winter'?.91:0},local);
    // Fine material grain, side staining and light caught on the planks.
    const pixel=g.getImageData(0,0,width,height),p=pixel.data;
    for(let j=0,k=0;j<height;j++){
     const stain=1-.26*(j/height)**4;
     for(let i=0;i<width;i++,k+=4){
      if(!p[k+3])continue;
      const m=k*1664525+1013904223|0;
      const noise=((m^m>>>14^m<<5)&255)/255-.5;
      const lum=stain+noise*.106;
      p[k]=p[k]*lum;p[k+1]=p[k+1]*lum;p[k+2]=p[k+2]*lum
     }
    }
    g.resetTransform();g.putImageData(pixel,0,0)
   });
   pontoon={key,im}
  }
  const rise=-f*dockLift(h)/7.53;
  if(mirror){
   reflect(c,pontoon.im,extent,left+width*sweep*.5,rise+2*extent*5.78/7.35-top,width*sweep,1,0,0,sweep);
   return
  }
  c.save();c.translate(left,y+rise);
  c.drawImage(pontoon.im,0,top,width*sweep,height);
  c.restore()
 }
 function paintLanding(c,h,cam){
  const {berth,snow}=h,{centre,f,extent}=cam;
  const old=berth==='timber',exhibit=h.state==='exhibit';
  const at=(q,off,z)=>[centre+f*q/off,extent*5.78/off-f*z/off];
  const top=.38;
  const corner=at(3.63,8.44,top);
  c.save();
  const axis=(a,b,k)=>at(a,b,k);
  const edge=(a,b,k,l)=>[...axis(a,b,k),...axis(a,b,l)];
  // Dark submerged timber and galvanized rub rails.
  poly(c,[...corner,...at(3.63,6.75,top),...at(3.63,6.75,-.04),...at(3.63,8.44,-.04)],old?'#4b3024':'#3f4349');
  poly(c,[...edge(3.63,6.75,-.04,top),...edge(13,6.75,top,-.04)],old?'#382a25':'#1b2837');
  const board=old?.175:.24;
  for(let q=3.63,i=0;q<13;q+=board,i++){
   const shade=rand(i*7.43);
   const wood=old?mix('#755445','#b58c68',shade):exhibit?mix('#829497','#c1c9bc',shade):mix('#a47755','#ceab8c',shade);
   poly(c,[...at(q,8.44,top),...at(q,6.75,top),...at(q+board,6.75,top),...at(q+board,8.44,top)],wood);
   stroke(c,[...at(q,8.44,top),...at(q,6.75,top)],'#35211888',.86);
   for(const off of [7,8.23]){
    const a=at(q+.066,off,top);
    circle(c,a[0],a[1],max(.38,.00095*f),'#3b2a256f')
   }
  }
  stroke(c,[...corner,...at(3.63,6.75,top),...at(13,6.75,top)],old?'#dfb983':'#eee6d7',.006*f);
  stroke(c,[...at(3.63,6.75,.293),...at(13,6.75,.293)],old?'#78503b':'#84979b',.006*f);
  for(const q of [3.94,6.12,8.45,10.79]){
   const [x,b]=at(q,8.18,top),r=.0097*f;
   const v=b-r*(old?6.8:2.9);
   stroke(c,[x,b,x-3.48*r,b+.93*r],'#21171689',1.85*r);
   const base=gradient(c,x-r,b,x+r,b,'#191b26',old?'#7e533f':'#58565a',old?'#bf9066':'#b1a690');
   c.fillStyle=base;c.fillRect(x-r,v,2*r,b-v);
   c.fillStyle=old?'#e2b983':'#32313c';c.beginPath();c.ellipse(x,v,1.21*r,.48*r,0,0,2*PI);c.fill();
   stroke(c,[x-r,v-.14*r,x+r,v-.14*r],'#eee0bb',r*.22);
   if(old)for(let i=0;i<3;i++)stroke(c,[x-r,v+(2+i*.5)*r,x+r,v+(2.1+i*.5)*r],'#d2b982',r*.44);
   const a=at(q,6.75,top);
   stroke(c,[...a,...at(q,6.75,-.05)],old?'#211917':'#15252e',2.6*r);
   stroke(c,[...a,...at(q,6.75,-.03)],'#ffffff45',.39*r)
  }
  if(exhibit){
   const a=at(4.09,7.2,.77),b=at(5.64,7.2,.77);
   for(const q of [4.25,5.48])stroke(c,edge(q,7.2,.38,.81),'#28424a',f*.008);
   const r=b[0]-a[0];
   c.fillStyle='#152b32';c.fillRect(...a,r,r*.245);
   c.fillStyle='#cfa864';c.fillRect(a[0]+.012*r,a[1]+.012*r,r*.976,r*.221);
   c.fillStyle='#28251e';c.textAlign='center';c.font='bold '+(.112*r)+'px serif';
   c.fillText('HIRONDELLE',a[0]+r*.5,a[1]+r*.153)
  }
  if(snow>.05){
   c.globalAlpha=.9*snow;
   poly(c,[...corner,...at(3.63,6.75,top),...at(13,6.75,top),...at(13,8.44,top)],'#e8eff4')
  }
  c.restore()
 }
 // A greyscale board with a bevel, long grain and two countersunk screws.
 // Used as a small mipmapped material in the street renderer.
 function deckTile(){
  return buf(320,56,c=>{
   const image=c.createImageData(320,56),data=new Uint32Array(image.data.buffer);
   for(let j=0;j<56;j++)for(let i=0;i<320;i++){
    const k=j*320+i,s=(j+.62*sin(i*.038+j*.15))*2.36;
    const value=clamp(193+12*sin(s)+8*sin(2.4*s)+39*(rand(k+123)-.5),0,255)|0;
    const shade=j===0||j===55?78:j===1?239:value;
    data[k]=0xff000000|shade*65793
   }
   c.putImageData(image,0,0);
   for(const x of [32,286]){
    circle(c,x,29,2.9,'#41332b');circle(c,x+1,28,1.82,'#d2b895')
   }
  })
 }
 // The shore gangway pivots at a stone abutment at the railing opening.
 // The shorter boarding bridge slides out from underneath the pontoon's
 // brass nosing. Both projections consume the same metre-space geometry.
 function gangways(o,lift,timber,snow,face,beam,shore=true){
  const top=.38+lift,far=.922,width=2;
  const iron=[38,48,60],bronze=[179,133,77],trim=[225,201,164],dark=[70,56,47];
  if(!shore)return boarding(o,face,beam,iron,bronze,trim);
  const rail=timber?dark:iron;
  const side=(u,v,d=.018)=>[3.95+u*width,v,lerp(far,top,clamp01((v-4.84)/1.91))+d];
  // A masonry headwall carries the fixed hinge. Keep course heights in
  // world space so the seams line up when the camera pans sideways.
  for(let i=0;i<6;i++)for(let j=0;j<4;j++){
   const u=max(0,j*.303-(i%2)*.149),v=min(1,(j+1)*.303-(i%2)*.149);
   const y=-.176*i,k=.9+.2*rand(i*19+j);
   if(v<=u)continue;
   face(side(u,4.84,y),side(v,4.84,y),side(v,4.84,y-.176),side(u,4.84,y-.176),
    [k*133,k*108,k*91]);
   beam(side(u,4.84,y),side(v,4.84,y),.012,dark);
   beam(side(u,4.84,y),side(u,4.84,y-.176),.009,dark)
  }
  face(side(0,4.84),side(0,6.75),side(0,6.75,-.156),side(0,4.84,-.156),rail);
  face(side(1,4.84),side(1,6.75),side(1,6.75,-.156),side(1,4.84,-.156),rail);
  for(let i=0;i<10;i++){
   const v=4.84+i*.191,w=v+.191,k=.91+.132*rand(67*i);
   const wood=snow?[236,235,229]:timber?[138,96,66]:[179,139,103];
   face(side(0,v),side(1,v),side(1,w),side(0,w),wood.map(a=>k*a));
   beam(side(0,v,.024),side(1,v,.024),.014,dark)
  }
  for(const s of [1,0]){
   for(const v of [4.84,5.8,6.75]){
    beam(side(s,v),side(s,v,.865),.045,rail);
    beam(side(s,v,.047),side(s,v,.134),.084,bronze)
   }
   for(const z of [.024,.427,.855]){
    beam(side(s,4.84,z),side(s,6.75,z),z===.427?.018:.053,rail);
    if(z>.5)beam(side(s,4.84,z+.018),side(s,6.75,z+.018),.016,snow?trim:bronze)
   }
  }
  beam(side(0,4.84,.027),side(1,4.84,.027),.065,trim);
  boarding(o,face,beam,iron,bronze,trim)
 }
 function boarding(o,face,beam,iron,bronze,trim){
  if(!o)return;
  const plank=o.plank,half=o.state==='training'?.881:.407;
  const bias=o.state==='training'?0:-.482;
  const board=(s,f,h=0)=>{
   const t=f*plank,d=lerp(deckEnd,boatEnd,t);
   const q=lerp(deckCentre,boatCentre,t)+s*half+bias;
   return [q,d,boardHeight(o,q,d)+h]
  };
  if(o.state!=='exhibit')beam(board(-1,0),board(1,0),.065,bronze);
  if(plank>0){
   face(board(-1,0,-.062),board(-1,1,-.062),board(-1,1),board(-1,0),iron);
   face(board(1,0,-.062),board(1,1,-.062),board(1,1),board(1,0),iron);
   for(let i=0;i<12;i++){
    const u=i/12,v=(i+1)/12,k=.92+.159*rand(i*23);
    face(board(-1,u),board(1,u),board(1,v),board(-1,v),[164*k,121*k,85*k]);
    beam(board(-1,u,.008),board(1,u,.008),.013,[85,56,39]);
    if(i%3===1)beam(board(-1,u,.012),board(1,u,.012),.021,trim);
    for(const s of [-.89,.89])beam(board(s,u+.031,.01),board(s+.022,u+.031,.01),.018,iron)
   }
   for(const s of [-1,1]){
    beam(board(s,0,.018),board(s,1,.018),.041,iron);
    beam(board(s,0,.041),board(s,1,.041),.017,bronze)
   }
   beam(board(-1,1),board(1,1),.056,trim)
  }
  if(o.docked&&o.state!=='exhibit'){
   // Fore and aft springs run to different cleats and dip in the middle.
   const tie=o.activity==='shelter'?1:plank;
   for(const [q,end] of [[3.94,2.03],[6.12,8.29]]){
    let prev;
    for(let j=0;j<=8;j++){
     const f=tie*j/8;
     const knot=[lerp(q,end,f),lerp(8.18,9.81,f),
      lerp(o.dockLift+.52,(q<5?1.09:.73)+o.rise-o.trim*(end-berth),f)-.68*f*(1-f)];
     if(prev&&tie>0)beam(prev,knot,.026,[190,151,94]);
     prev=knot
    }
   }
  }
 }
 function deckDetails(c,h,cam,level,o,shore){
  const {f,fx,centre,extent}=cam;
  const start=centre+fx*cam.shift/7.53;
  if(start+fx*.4>W||start+fx*1.96<0)return;
  const point=([q,d,z])=>[start+fx*q/d,level+(extent*5.78-f*z)/d];
  const rgb=t=>'rgb('+t.map(Math.round).join(',')+')';
  const face=(a,b,d,e,t)=>{
   const p=point(a),u=point(b),v=point(d),w=point(e);
   poly(c,[...p,...u,...v,...w],rgb(t));
   if(a[0]===b[0]||f<315)return;
   const dx=u[0]-p[0],dy=w[1]-p[1];
   if(abs(dx)<6||abs(dy)<1.6)return;
   for(let i=0;i<4;i++){
    const seed=88*a[0]+a[1]*4.13+i;
    const r=rand(seed+35),x=lerp(p[0],w[0],r),y=p[1]+dy*r;
    const start=rand(seed+91)*.847;
    stroke(c,[x+dx*start,y,x+dx*(start+.078+.067*rand(seed)),y+.21],
     i%2?'#250e1296':'#ffeccc76',max(.48,.00075*f))
   }
  };
  const beam=(a,b,w,t)=>stroke(c,[...point(a),...point(b)],rgb(t),max(.57,w*f*2/(a[1]+b[1])));
  c.save();c.lineCap='round';
  gangways(o,dockLift(h),h.berth==='timber',h.season==='winter',face,beam,shore);
  if(shore){
   for(const q of [3.95,5.95]){
    const [x,y]=point([q,4.84,1.803]);
    const k=f/4.84;
    glow(c,x,y,.167*k,.163*k,'#ffac46',.151+.248*(1-h.sun));
    c.fillStyle='#443328';c.fillRect(x-.039*k,y-.03*k,k*.078,k*.058);
    c.fillStyle='#ffe095';c.fillRect(x-.023*k,y-.016*k,k*.046,k*.033)
   }
  }
  for(const a of o?.people||[]){
   if(a.stand<.98)continue;
   const [x,y]=point([a.q,a.off,a.z]);
   const size=f/a.off;
   c.fillStyle='#2015225e';c.beginPath();
   c.ellipse(x-.066*size,y,.234*size,.038*size,-.093,0,2*PI);c.fill()
  }
  c.restore()
 }
 // A travelling normal map per wave train. Each component fits exactly
 // into the repeating grid. Two opposing velocities and perspective
 // sampling prevent the repeats from marching across the whole river.
 let ripples;
 function spectrum(){
  const data=new Float32Array(65536);
  for(let j=0;j<19;j++){
   const fx=(2+floor(rand(j+174)*13))*(j&1?16:-16);
   const fy=(4+floor(rand(j+117)*21))*16;
   const phase=4096*rand(j+31)|0,amplitude=.22-.0052*j;
   for(let y=0;y<256;y++){
    let a=phase+fy*y;
    for(let i=y<<8,end=i+256;i<end;i++,a+=fx)data[i]+=sinT[a&4095]*amplitude
   }
  }
  return data
 }
 // Cache still material samples only. Position, pitch, waterline, surface
 // normals and final reflected colours continue to move every frame.
 const samples=new WeakMap();
 function reflect(water,im,extent,x,line,size,dir,pitch,pivot,sweep=1){
  if(!im)return;
  const {w,h,reflection}=water,iw=im.width,ih=im.height;
  const scale=w/W,cx=x*scale,cy=line*h/extent;
  const left=max(0,Math.ceil(cx-.5*size*scale)),right=min(w,Math.ceil(cx+.5*size*scale));
  if(right<=left)return;
  let rgba=samples.get(im);
  if(!rgba){
   const pixels=im.getContext('2d').getImageData(0,0,iw,ih);
   if(!pixels?.data)return;
   samples.set(im,rgba=new Uint32Array(pixels.data.buffer))
  }
  const du=dir*iw/(size*scale),step=abs(du)*sweep;
  const y0=max(0,floor(cy-(ih-pivot+.025*iw)/step));
  const y1=min(h,Math.ceil(cy+(pivot+.025*iw)/step));
  for(let y=y0;y<y1;y++){
   const row=pivot-(y-cy)*step;
   let u=(left-cx)*du;
   for(let i=left,k=y*w+i;i<right;i++,k++,u+=du){
    const sy=row+pitch*u|0,sx=iw*.5+u|0;
    if(sy<0||sy>=ih||sx<0||sx>=iw)continue;
    const px=rgba[sy*iw+sx];
    if(px>>>24)reflection[k]=px
   }
  }
 }
 function portSea(c,sky,skyX,skyW,cut,level,extent,t,L,pan,m){
  const h=m.weatherState||harbourState(S,{t});
  const {cam,fleet}=portFleet(h,extent,pan);
  const scale=min(1,sqrt(min(142000,quality*.334)/(W*extent)));
  const width=max(2,Math.round(W*scale)),height=max(2,Math.round(extent*scale));
  const water=surface(width,height,'oldport',sky,cut);
  if(!water)return false;
  const {raw,source}=water;
  const boats=water.reflection||(water.reflection=new Uint32Array(width*height));
  boats.fill(0);
  for(const o of fleet){
   if(o.kind===0&&canCast(o)){
    mirrorLaunch(o,h,cam,water);
    continue
   }
   const {boat}=shipMaterial(o,h);
   if(boat)reflect(water,boat,extent,o.x,o.y,o.size,o.dir,o.pitch,boat.height*.965)
  }
  landing(water,h,cam,0,true);
  const start=-skyX/skyW*1512,step=1512*(W/width)/skyW;
  const horizon=cut*504,lower=502-horizon,F=H*scale;
  const az=(skyX+skyW*.691)*width/W,cx=cam.centre*width/W;
  const rough=.46+1.17*h.wind+.26*h.rain;
  const time=t*459,sunlight=h.sun*(1-h.rain*.68)*(1-h.fog*.78);
  const overcast=1-sunlight;
  const field=ripples||(ripples=spectrum());
  const cacheF=1/F,aim=az*cacheF,sunPower=208*sunlight;
  const diffuse=.642,waterRed=23+10*overcast,sparkle=.088+.119*sunlight;
  for(let y=0;y<height;y++){
   const v=(y+.5)/height,z=5.78/(v+.042),span=z/F;
   const g=v<.19?5.21*v:1,reach=1+F*(.004+.033*v);
   const sy=horizon+lower*(.04+.914*v);
   const za=z*49.41+time*.023,fa=za-floor(za);
   const rowA=(za&255)<<8,rowD=rowA+256&65535;
   const rowB=(time*.062-z*92.32&255)<<8;
   const rowC=(z*216.47+time*.087&255)<<8;
   const da=span*12.38,db=span*34.89,dc=span*72.18;
   let xa=time*.023-cx*da+512-cam.shift*12.38;
   let xb=1200-time*.022-cx*db-cam.shift*34.89,xc=1888+time*.064-cx*dc-cam.shift*72.18;
   const scatter=.107+.295*v;
   const diffuseRow=diffuse-.154*v,reflectance=sparkle-.093*v;
   const light=.42+.18*v,shift=reach*.39,fog=h.fog*(1-v)*.52;
   const alphaWater=1-fog,tr=166*fog,tg=179*fog,tb=191*fog;
   const gain=rough*(.81+.15*g),cutter=g*(.236+.31*h.wind);
   for(let x=0,j=y*width;x<width;x++,j++,xa+=da,xb+=db,xc+=dc){
    const a0=field[rowA|(xa&255)],a=a0+fa*(field[rowD|(xa&255)]-a0);
    const b=field[rowB|(xb&255)],e=field[rowC|(xc&255)];
    const slope=gain*(.61*a+.463*b+cutter*e),dx=.58*b-.32*a+.37*e;
    let sx=start+x*step+dx*shift|0;
    if(sx<0)sx=0;else if(sx>1511)sx=1511;
    const yp=sy+10*v*slope|0;
    const yr=horizon-38*v-abs(58+116*slope)*g|0;
    const base=source[(yp>503?503:yp)*1512+sx],env=source[(yr<0?0:yr)*1512+sx];
    const shade=diffuseRow*(.986+.497*slope);
    const gleam=max(.019,reflectance+.182*slope);
    const body=scatter*(1+.32*slope);
    const bx=x+dx*shift*.91|0,by=y+reach*slope*1.04|0;
    const boat=boats[(by<0?0:by>=height?height-1:by)*width+(bx<0?0:bx>=width?width-1:bx)];
    const alpha=(boat>>>24)*.00231;
    const sun=max(0,1-abs(x*cacheF-aim+dx*.082)*4.98);
    const spark=max(0,1-abs(slope-light)*3.6);
    const spec=sunPower*sun*sun*spark*spark+33*max(0,slope-.92)**2;
    const red=shade*(base&255)+gleam*(env&255)+body*waterRed;
    const green=shade*(base>>8&255)+gleam*(env>>8&255)+body*53;
    const blue=shade*(base>>16&255)+gleam*(env>>16&255)+body*92;
    const r=tr+alphaWater*(red+alpha*((boat&255)*.79-red)+spec);
    const u=tg+alphaWater*(green+alpha*((boat>>8&255)*.83-green)+spec*.84);
    const bOut=tb+alphaWater*(blue+alpha*((boat>>16&255)*.86-blue)+spec*.64);
    raw[j]=0xff000000|(r>255?255:r<0?0:r|0)|((u>255?255:u<0?0:u|0)<<8)|((bOut>255?255:bOut<0?0:bOut|0)<<16)
   }
  }
  water.c.putImageData(water.f,0,0);
  c.drawImage(water.ocean,0,level-.5,W,extent+1);
  // A few impact rings interrupt the specular path where rain hits.
  if(h.rain>.01){
   c.save();c.lineWidth=.58;c.strokeStyle='#cedbea';
   for(let k=0;k<h.rain*127;k++){
    const cycle=t*1.986+rand(k+174.9),p=fract(cycle),key=floor(cycle)+k*3.14;
    const v=rand(key*4.61);
    c.globalAlpha=.36*(1-p);c.beginPath();
    c.ellipse(rand(key+77)*W,level+extent*v,(1+6*v)*p,(.1+1.84*v)*p,0,0,PI*2);
    c.stroke()
   }
   c.restore()
  }
  const hero=fleet.find(o=>o.kind===0);
  for(const o of fleet){
   if(o.x<-3.2*o.size||o.x>W+o.size*3.2)continue;
   const y=level+o.y;
   if(o.kind===0){
    floatingBirds(c,cam,h,level);portTrail(c,cam,h,level);bowWash(c,o,h,cam,level,false)
   }else portWake(c,o,y,t,false);
   if(o.kind!==0||!paintLaunch(c,o,h,cam,level,true))portHull(c,o,y,t,h);
   if(o.kind===0)bowWash(c,o,h,cam,level,true);
   else portWake(c,o,y,t,true);
   if(o.state==='exhibit')boatHouse(c,o,y,h)
  }
  if(!hero){floatingBirds(c,cam,h,level);portTrail(c,cam,h,level)}
  landing(c,h,cam,level);
  if(h.berth!=='absent'){
   if(hero){
    deckDetails(c,h,cam,level,hero,false);
    if(hero.people?.length)paintLaunch(c,hero,h,cam,level,false)
   }
   deckDetails(c,h,cam,level,null,true)
  }
  return true
 }
 function port(s,m={}){
  const L=s.land,sky=typeof Riverfront!=='undefined'?Riverfront.image(s.history,images.oldport):
   (images[L.plate]||images.oldport);
  if(!sky)return false;
  const h=harbourState(s,m),t=h.t;
  const level=H*.358,extent=H*(.753-.358);
  const cut=L.hor||.759,aim=L.focus||.576;
  const pan=shoreView(s,m).offset*W;
  const skyW=max(W*1.265,H*1.71),home=clamp(W*.5-aim*skyW,W-skyW,0);
  const margin=pan<0?home+skyW-W:-home,travel=pan*.31;
  const skyX=home+travel*margin/max(.00001,Math.hypot(margin,travel));
  g.save();g.beginPath();g.rect(0,0,W,H*.753);g.clip();
  g.drawImage(sky,skyX,level-cut*skyW/3,skyW,skyW/3);
  const ready=sea(g,sky,skyX,skyW,cut,level,extent,t,L,true,pan,{...m,weatherState:h});
  if(!ready){g.fillStyle='#426688';g.fillRect(0,level,W,extent)}
  if(h.fog>.02){
   g.fillStyle=gradient(g,0,0,0,H*.753,'#d3dbe9a8','#cfdae9eb','#9aaecc00');
   g.globalAlpha=h.fog*.64;g.fillRect(0,0,W,H*.753)
  }
  g.restore();return ready
 }
 function sea(c,sky,skyX,skyW,cut,level,extent,t,L,stage=false,pan=0,focus=0){
  if(!sky||extent<=1)return false;
  if(stage&&L.harbour)return portSea(c,sky,skyX,skyW,cut,level,extent,t,L,pan,focus);
  const id=L.id,plate=S.night?'skyline':backdrop(L,S.era),night=twilight(plate);
  const scale=min(1,Math.sqrt((stage?quality:quality*.43)/max(1,W*extent)));
  const w=max(2,Math.round(W*scale)),h=max(2,Math.round(extent*scale));
  const water=surface(w,h,plate,sky,cut);
  if(!water)return false;
  const {raw,source,ref}=water,lower=max(1,503-cut*504);
  const fleet=shipping(L,S.era,t,stage,pan,focus,night);
  ref.clearRect(0,0,w,h);ref.save();ref.scale(w/W,h/extent);
  for(const o of fleet){
   o.waterline=extent*(o.v+o.bob);
   hull(ref,o,o.waterline,extent,true)
  }
  ref.restore();
  const mirror=ref.getImageData(0,0,w,h);if(!mirror?.data)return false;
  const boats=new Uint32Array(mirror.data.buffer);
  const start=-skyX/skyW*1512,step=1512*(W/w)/skyW;
  const horizon=cut*504,az=(skyX+skyW*(S.night?.64:light[id]))*w/W;
  const [tr,tg,tb]=color[id],inland=dry(id),wind=['it','au','br','no'].includes(id)?1.25:id==='ca'||id==='jp'?.72:1;
  const F=H*scale,soft=H/(skyW*.333),skyScale=soft*504;
  const time=t*531;
  for(let y=0;y<h;y++){
   const v=(y+1)/F,g=min(1,v*10),d=3.5/(v+.00005),r=1+.074*y;
   const l=1+F*(.005+.039*v)*wind;
   const env=max(.07,.94-.68*(1-(1-min(1,v))**5));
   const weight=inland?.74:.25+.43*g,fade=night?1.16:1.0;
   const sy=horizon+lower*(1-Math.exp(-6*v))*.98;
   const mixWater=inland?.29:g*(.08+.17*v);
   const sr=sinT[(d*732+time*.878)&4095],sc=sinT[(d*239-time*.679)&4095];
   for(let x=0,j=y*w;x<w;x++,j++){
    const wx=(x-.5*w+pan*scale*-1)*d/F;
    const a=wave(wx*142+d*630+time*1.25)+.6*wave(wx*244-d*372-time*.745);
    const b=wave(wx*714+d*1702+time*2.44+530*a)+.71*wave(-wx*522+d*1290-time*1.86);
    const e=wave(wx*1618-d*4357-time*3.1+602*b)+.52*wave(wx*2981+d*6351+time*2.9);
    const chop=g*(.153*wave(wx*9413-d*17523-time*4.35+1270*b)+.106*wave(wx*32720+d*73178+time*4.128+1073*e));
    const slope=wind*(.34*a+.31*b+.18*e+.17*sr+.09*sc+chop);
    const dx=.39*b+.39*a+.22*e+chop;
    const u=clamp((start+x*step+dx*l*.48)|0,0,1511);
    const yp=clamp((sy+lower*v*.13*slope)|0,0,503);
    const yr=clamp((horizon-max(1,skyScale*(v*.86+slope*(.15+.29*v)*g)))|0,0,503);
    const base=source[yp*1512+u],sky=source[yr*1512+u];
    const diffuse=(1-weight)*(1-mixWater)*(.94+.091*slope);
    const refl=weight*(1-mixWater)*(.53+.38*env+.29*slope)*fade;
    const scatter=mixWater*(1+.17*slope);
    const cx=clamp((x+dx*r*.411)|0,0,w-1),cy=clamp((y+l*(slope*1.32+chop))|0,0,h-1);
    const boat=boats[cy*w+cx],alpha=(boat>>>24)*.00242;
    const sun=max(0,1-abs((x-az)/F+dx*.076)*8.8);
    const spark=max(0,1-abs(slope-.67-.35*v)*4.3);
    const spec=(night?38:202)*sun*sun*spark*spark+(night?14:59)*max(0,slope-.89)**2;
    const red=diffuse*(base&255)+refl*(sky&255)+scatter*tr;
    const green=diffuse*(base>>8&255)+refl*(sky>>8&255)+scatter*tg;
    const blue=diffuse*(base>>16&255)+refl*(sky>>16&255)+scatter*tb;
    const redOut=lerp(red,(boat&255)*.82,alpha)+spec;
    const greenOut=lerp(green,(boat>>8&255)*.81,alpha)+spec*.86;
    const blueOut=lerp(blue,(boat>>16&255)*.86,alpha)+spec*(night?1:.63);
    raw[j]=0xff000000|(min(255,redOut)|0)|((min(255,greenOut)|0)<<8)|((min(255,blueOut)|0)<<16)
   }
  }
  water.c.putImageData(water.f,0,0);
  c.drawImage(water.ocean,0,level-1,W,extent+2);
  for(const o of fleet){
   if(o.x<-o.size*1.7||o.x>W+o.size*1.7)continue;
   hull(c,o,level+o.waterline,extent);foam(c,o,level+o.waterline,t,night);
   if(night||S.era===2)glow(c,o.x+.35*o.dir*o.size,level+o.waterline-.058*o.size,.083*o.size,.038*o.size,S.era===2?'#83d9ff':'#fca967',.65)
  }
  return true
 }
 function view(s,m){
  const L=s.land,id=L.id,plate=s.night?'skyline':backdrop(L,s.era),sky=images[plate];
  if(!sky)return;
  const cut=({skyline:.754,usold:.81,auold:.76,cnold:.75,ke:.954,eg:.942})[plate]||L.hor;
  const aim=({skyline:.51,usold:.721,auold:.62,cnold:.56})[plate]||L.focus;
  const t=m.t-(m.changed||0);
  m.scroll=m.scroll||0;m.track=m.track||0;
  const dt=clamp(m.t-(m.frameTime||0),0,.12);m.frameTime=m.t;
  const level=H*(m.look?clamp(.534+.594*m.pitch,.14,.83):.506+.005*sin(t*.81)+.003*sin(t*1.36));
  const F=m.look?max(W*1.62,H*2.55/cut):max(W*1.33,H*1.78/cut)*(m.follow?1.14:1),h=F/3;
  const speed=[.058,.033,.044,.029][boatType(id,s.era,m.craft||0)];
  const auto=m.follow?.132*W-(t-2.8)*speed*.5*(W+H)*(s.era>=3&&m.craft?-1:1):0;
  m.track=lerp(m.track,auto,1-Math.exp(-dt*2.94));
  const left=clamp(W*.5-aim*F+.043*W*sin(t*.147),W-F,0);
  const turn=m.look?-clamp(m.yaw,-1.54,1.54)*F*.28:W*m.scroll;
  const x=clamp(left+turn+m.track*.61,W-F,0);
  g.drawImage(sky,x,level-cut*h,F,h);
  if(!sea(g,sky,x,F,cut,level,H-level,t,L,true,turn+m.track,m.craft||0)){
   g.fillStyle=L.tint;g.fillRect(0,level,W,H-level)
  }
  g.fillStyle=gradient(g,0,0,0,H,'#050b2425','#1d102000','#05101d6b');g.fillRect(0,0,W,H);
  if(id==='uk'||id==='no'||id==='ca')particles(id,t,0)
 }
 return {sea,view,names,sprite,boatType,frames,color,pace,port,inspectBoat,harbourTraffic,crewMesh,gangways,workDeck,paddlePose,
  wakeTrace,crests,roller,deckTile,waterfowl,gull,shoreView,launchMesh,boardHeight,inspectRoutes,
  get quality(){return quality/425000}}
})();
