'use strict';
// Shared wardrobe. The atlas also serves the fixed-angle, sixteen-phase
// sprites baked by animation/stride.cjs. Street views use a live rig so
// the whole silhouette turns and individual limbs can pass behind objects.
const StreetCast=(()=>{
 const banks=['promenade','passers'];
 const day=[[0,2,4,8,20,22],[1,3,5,19,21,23]];
 const warm=[[0,2,4,22],[1,3,5,19]];
 const wet=[[2,8,10,20],[9,15,21,23]];
 const trails=[[8,10,2],[9,15,21]];
 const fashion=[[8,14,2,0],[15,3,5,23]];
 const vintage=[[6,12],[7,13]];
 const future=[[16,18],[11,17]];
 const travel=[[0,2,10,20,22],[3,5,15,19,21]];
 function wardrobe(e,place){
  if(e===0)return fashion;
  if(e>2)return vintage;
  if(e===2)return future;
  switch(place){
   case 'ca':case 'no':return trails;
   case 'br':case 'au':case 'it':return warm;
   case 'uk':case 'cn':return wet;
   case 'ke':case 'in':case 'eg':return travel;
   default:return day
  }
 }
 function frame(seed,dir,step,e=1,place='us',partner=0){
  const cast=wardrobe(e,place)[+(dir>0)],key=Math.abs(seed|0);
  let id=cast[(key+Math.floor(key/107)+partner)%cast.length];
  if(!images[banks[id>=12?1:0]]){
   if(!images.promenade&&!images.passers)return null;
   const available=images.promenade?0:1;
   id=cast.find(n=>+(n>=12)===available)??(12*available+ +(dir>0))
  }
  const f=Math.floor((step-Math.floor(step))*16);
  return {im:images[banks[+(id>=12)]],x:f*118,y:(id%12)*202,key:id*16+f,id}
 }
 function pose(seed,dir,step,e=1,place='us'){
  const a=frame(seed,dir,step,e,place);
  return a?buf(118,202,c=>c.drawImage(a.im,a.x,a.y,118,202,0,0,118,202)):null
 }
 function draw(c,n,x,y,h,e,place){
  const a=frame(n.seed,n.dir,n.step,e,place,n.partner);
  if(!a)return false;
  if(h<1.4)return true;
  const s=h/186;c.save();c.translate(x,y);if(n.flip)c.scale(-1,1);
  c.drawImage(sprites.shade,-s*44,-s*6,s*88,s*13);
  c.drawImage(a.im,a.x,a.y,118,202,-s*59,-s*198,s*118,s*202);
  c.restore();return true
 }
 // Two lanes share a continuous path. Keep block spacing on a single clock
 // with a little speed variation per person. No U-turn teleport, no overtaking
 // in the same lane, and a pedestrian keeps the same clothes through a pan.
 const {sin,cos,PI,abs,hypot,max,min,sqrt,floor}=Math;
 const tau=2*PI,frac=x=>x-floor(x),noise=i=>frac(sin(i*523.81+41.7)*37412.638);
 const plans=new Map(),half=82;
 function block(seed,count){
  const key=seed*16+count;
  if(plans.has(key))return plans.get(key);
  const slots=[];
  for(let i=0;i<count;i++){
   const id=abs(seed*29+i);
   slots.push({id,phase:noise(618+id)*2*half});
  }
  slots.sort((a,b)=>a.phase-b.phase);
  // Resolve the densest groups away from an empty part of the loop.
  let first=0,gap=0;
  for(let i=0;i<count;i++){
   const space=slots[i].phase-slots[(i+count-1)%count].phase+(i?0:2*half);
   if(space>gap){first=i;gap=space}
  }
  let last=-Infinity;
  for(let i=0;i<count;i++){
   const j=(first+i)%count,a=slots[j];
   last=a.phase=max(a.phase+(j<first?2*half:0),last+1.98)
  }
  if(plans.size>=256)plans.delete(plans.keys().next().value);
  const data={slots,speed:1.057+.24*noise(seed+608)};
  plans.set(key,data);
  return data
 }
 function lane(distance,radius=.416,half=82,hand=1){
  const run=half-radius*PI;
  const m=distance-half*floor(distance/half),dir=frac(distance/(2*half))<.5?1:-1;
  // Give the feet room to take smaller steps entering a hairpin.
  // Keep the descriptor alive until the last such foot has lifted.
  const margin=1.42,window=radius*PI+2*margin;
  const bend=m<margin+.82||m>run-margin-.82?
   {radius,half,hand,window,offset:(m<run*.5?m+radius*PI:m-run)+margin}:null;
  if(m<=run)return {off:2.09-dir*radius,z:dir*(m-run*.5),across:0,along:dir,bend};
  const a=(m-run)/radius;
  return {off:2.09-dir*radius*cos(a),z:dir*(run*.5+radius*sin(a)),across:dir*sin(a),along:dir*cos(a),bend}
 }
 function progress(person,speed,t){
  const p=person.phase*.77;
  return person.phase+speed*t+.197*(sin(p+t*.39)-sin(p))
 }
 const stride=.729,stance=.62,upper=.246,lower=.241;
 // Fractions of stature in the shoe's own frame. The toe can flex at the
 // ball while the heel rises. Its front edge is also the toe of the mesh.
 const ankle=.049,heel=-.043,ball=.087,tip=.101;
 const smooth=q=>q*q*(3-2*q);
 const unit=q=>min(1,max(0,q));
 const curve=(q,a,b,da=0,db=0)=>a+(b-a)*smooth(q)+q*(1-q)*(da*(1-q)-db*q);
 function pitchAt(p){
  // Toe raised on arrival, then heel rocker, quiet midstance and push-off.
  // Cubic slopes are with respect to each interval's local clock.
  if(p<.085)return curve(p/.085,.246,0,-.085);
  if(p<.35)return 0;
  if(p<.50)return curve((p-.35)/.15,0,-.164,0,-.49);
  if(p<.62)return curve((p-.5)/.12,-.164,-.968,-.392,-.504);
  if(p<.65)return curve((p-.62)/.03,-.968,-1.031,-.126);
  if(p<.815)return curve((p-.65)/.165,-1.031,-.022,0,.4125);
  if(p<.96)return curve((p-.815)/.145,-.022,.266,.363);
  return curve((p-.96)/.04,.266,.246,0,-.04)
 }
 function airborne(p){
  if(p<=stance)return 0;
  if(p<.70)return .018*smooth((p-stance)/.08);
  if(p<.785)return curve((p-.70)/.085,.018,.012);
  if(p<.86)return curve((p-.785)/.075,.012,.021);
  if(p<.95)return curve((p-.86)/.09,.021,.009,0,-.021);
  return curve((p-.95)/.05,.009,0,-.01167)
 }
 // Ease into a reach limit so the planted knee never snaps straight.
 const limit=(a,b)=>min(a,b)-max(0,.004-abs(a-b))**2/.016;
 // One extra cycle per reversal. A complete cycle joins both straights at
 // their original phase. Invert that clock for each foot so the contacts
 // stay fixed in the world even as cadence changes under a planted shoe.
 function stepDistance(bend,metres,cycle,advance){
  let d=metres;
  for(let i=0;i<4;i++){
   const q=unit((bend.offset+d)/bend.window);
   d-=(d-metres+cycle*(smooth(q)-advance))/(1+cycle*6*q*(1-q)/bend.window)
  }
  return d
 }
 function gait(distance,height,seed,route=null){
  const curvePath=route?.bend,cycle=stride*height;
  const u=curvePath?unit(curvePath.offset/curvePath.window):0;
  const advance=smooth(u),turning=4*u*(1-u);
  const phase=frac(distance/cycle+noise(seed+22)+advance);
  const beat=tau*phase,weight=-sin(beat-.16);
  const sway=(.013+.007*noise(seed+97))*weight;
  const roll=(.0023+.0013*noise(seed+3))*weight;
  const turn=(.081+.032*noise(seed+18))*cos(beat+.08);
  const rise=-cos(2*(beat-.348));
  const stepWidth=.029+.012*noise(seed+213),open=.042+.084*noise(seed+59);
  const push=.929+.124*noise(seed+5),energy=.85+.32*noise(seed+117);
  const lean=.018*noise(seed+19)-.004;
  const carry=.20+.153*noise(seed+2),bias=.09*(noise(seed+21)-.5);
  let hips=.5229+.009*rise+.0017*sin(2*beat)+.006*turning;
  const legs=[];
  for(const sign of [-1,1]){
   const p=frac(phase+(sign===1?.5:0)),q=max(0,(p-stance)/(1-stance));
   // The swinging knee leads the foot. Advance sooner than a symmetric
   // pendulum, then decelerate into the next fixed landing.
   const swing=smooth(q+.506*q*(1-q)),arc=q?sin(PI*q):0;
   const off=stride*(swing-p+.255);
   const tilt=pitchAt(p)*push*(1-.21*turning),rise=sin(tilt),flat=cos(tilt);
   // Round the low point at mid-swing without introducing a velocity
   // discontinuity when the toe passes through horizontal.
   const soft=.075*arc*arc,base=airborne(p)*push+
    ((ball-heel)*sqrt(rise*rise+soft*soft)-(ball+heel)*rise)*.5;
   const clearance=base+min(heel*rise,ball*rise);
   const pivot=tilt>0?heel:ball,rollF=pivot*(1-flat);
   let x=(stepWidth+.008*arc*arc)*sign,z=off,toe=sign*(open+.035*arc*arc);
   // In a turn the planted foot belongs to the path tangent where it
   // landed, not the tangent under the hips. Re-express that fixed point
   // in the pelvis frame so the heel and toe both stay on the pavement.
   if(curvePath){
    const {radius,half,hand}=curvePath;
    const target=distance+stepDistance(curvePath,height*off,cycle,advance);
    const to=lane(target,radius,half);
    // Use the chord across a shoe, smoothing the change in heading when
    // the front of the foot has rounded the corner and the heel hasn't.
    const a=lane(target-.136,radius,half),b=lane(target+.136,radius,half);
    const gap=hypot(b.off-a.off,b.z-a.z),across=(b.off-a.off)/gap,along=(b.z-a.z)/gap;
    const du=(to.off-route.off)/height+hand*x*along;
    const dv=(to.z-route.z)/height-hand*x*across;
    x=hand*(du*route.along-dv*route.across);
    z=du*route.across+dv*route.along;
    toe+=Math.atan2(hand*(across*route.along-along*route.across),
     along*route.along+across*route.across)
   }
   const sx=sin(toe),sz=cos(toe),rock=rollF-ankle*rise;
   const y=base+ankle*flat,hipX=sway+.054*sign,hipF=-.054*turn*sign;
   const front=tilt<0?ball:tip;
   const heelF=heel*flat+rollF,tipF=front*flat+rollF+(tip-front);
   const rocker=smooth(unit(abs(rise)/.185));
   const pad=.029+(pivot-.029)*rocker;
   const leg={sign,p,hipX,hipF,planted:p<=stance,
    x:x+sx*rock,y,z:z+sz*rock,toe,tilt,rise,flat,clearance,
    heelX:x+sx*heelF,heelY:base+heel*rise,heelZ:z+sz*heelF,
    toeX:x+sx*tipF,toeY:base+front*rise,toeZ:z+sz*tipF,
    contactX:x+sx*pad,contactZ:z+sz*pad,rocker};
   const span2=(leg.x-hipX)**2+(leg.z-hipF)**2;
   hips=limit(hips,y-sign*roll+sqrt(max(0,(upper+lower-.00042)**2-span2)));
   legs.push(leg)
  }
  const lift=hips-.518,chestX=.78*sway+.002*sin(beat-.43);
  const chestZ=.012+lean+.0024*sin(beat*2-.69);
  const chestY=.807+.85*lift,chestTurn=-.105*cos(beat-.137)*energy;
  const headX=.64*sway,headY=.801+.0063*rise+.22*lift,headZ=.034+lean+.0024*sin(beat*2-.9);
  for(const leg of legs){
   const {x,y,z,sign,hipX,hipF,p,toe}=leg;
   // Solve in the plane through the hip, ankle and knee guide. In a
   // hairpin the knee turns partly with the shoe, keeping both bones rigid.
   const hipY=leg.hipY=hips+sign*roll,dx=x-hipX,dy=y-hipY,dz=z-hipF;
   const d2=dx*dx+dy*dy+dz*dz;
   const along=(upper*upper-lower*lower+d2)/(2*d2);
   const guide=.17*toe+.032*sign;
   const lateral=sin(guide),forward=cos(guide);
   const dot=dx*lateral+dz*forward;
   const bend=sqrt(max(0,(upper*upper-along*along*d2)/(1-dot*dot/d2)));
   const axis=along-bend*dot/d2;
   leg.kneeX=hipX+axis*dx+bend*lateral;
   leg.kneeY=hipY+axis*dy;
   leg.kneeF=hipF+axis*dz+bend*forward;
   // Let the forearm trail the upper arm. Relaxed, slightly asymmetric
   // carriage, with the leading hand returning towards the centreline.
   const lead=-cos(tau*p-.04),swing=lead*energy*(1+sign*bias);
   const shoulder=-.15+.335*swing;
   const elbow=shoulder+carry+.07+.13*energy*(-cos(tau*p-.48))+sign*bias;
   leg.armX=chestX+sign*.108;
   leg.armY=chestY-.89*sign*roll;
   leg.armZ=chestZ-.108*sign*chestTurn;
   leg.ex=leg.armX+sign*.022;
   leg.ez=leg.armZ+.177*sin(shoulder);
   leg.ey=leg.armY-.177*cos(shoulder);
   leg.wx=leg.ex+sign*(.006-.015*lead)-.52*chestX;
   leg.wz=leg.ez+.152*sin(elbow);
   leg.wy=leg.ey-.152*cos(elbow);
   leg.curl=.014+.027*sin(elbow);
  }
  return {legs,lift,sway,hips,turn,roll,phase,stride,
   chestX,chestY,chestZ,chestTurn,headX,headY,headZ}
 }
 // Skin, hair, top, lower garment and footwear matched to the two supplied
 // wardrobe sheets. Short sleeve, exposed legs, hem, hair length and hat.
 const outfits=[
 ['975f43','241713','f3ecdc','343f5d','f2eee1','ts'],
 ['b9784e','33201c','d76245','a7b1c0','eee1d2','tl'],
 ['d79b78','261f21','96c2ba','dbc9ab','f2ead8','t'],
 ['976444','271d14','1d2f54','d7cdb8','ebdfd3','t'],
 ['c78a62','331c14','ba392b','a92c25','b98c65','tdl'],
 ['ad7855','48322a','d0a755','24504e','826947','ts'],
 ['d09172','352523','303846','343442','201a18','h'],
 ['bd8362','4b3523','86a5c8','7890af','412824','gh'],
 ['ce9871','735338','9f4439','323c4d','f1ece2',''],
 ['9c694e','231a1e','862151','263438','22242a','d'],
 ['b77d59','39241c','196272','595659','362919',''],
 ['d89972','423337','ebe6ed','d5c9d4','d8dad5',''],
 ['89513a','48252a','792638','672336','382626','gh'],
 ['a36e4f','241917','eddfcd','ded1bc','382b27','h'],
 ['d8a681','61472e','de548a','9f3171','eee5db','l'],
 ['c0845c','241912','6485a0','234764','eee9e0',''],
 ['86513e','191718','f1ebe0','ddd7d0','f7f1dd',''],
 ['ca906d','b6aaa0','272423','24252c','dfc484',''],
 ['ddb58e','d3c8b2','24c1d3','262636','31464c',''],
 ['9d6a4d','211816','e43e24','2d2e3a','ece3d2','ts'],
 ['c79470','20191a','3d3d46','35373e','261f21','j'],
 ['af7958','33211b','424331','ca912c','493025',''],
 ['b86b45','281b1b','e9b51a','e5ae18','e5dcd3','ndl'],
 ['c89068','c4c1b8','888886','333137','372c28',''],
 // Optional waterfront group. Keep it separate from atlas selection.
 ['b77a55','32231c','96b7d7','dfceaf','f5eedf','ts'],
 ['be7854','48311f','e16b58','dc634f','8a502f','nd'],
 ['b7805a','34291f','343736','b89a75','93969c','ts'],
 ['c5835c','2e211c','f6efeb','f0e5d8','f6efe7','n']
 ].map(([skin,hair,coat,cloth,shoe,t])=>{
  const rgb=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
  return {skin:rgb(skin),hair:rgb(hair),coat:rgb(coat),cloth:rgb(cloth),shoe:rgb(shoe),
   sleeves:t.includes('t'),bare:t.includes('n'),short:t.includes('s'),long:t.includes('l'),
   dress:t.includes('d'),gown:t.includes('g'),hat:t.includes('h'),tie:t.includes('j')}
 });
 // The two recurring visitors only share a base rig with the crowd. Keep
 // the ivory linen and the marigold cloth in the same palette as the
 // café, including the articulated arms rendered by the promenade.
 const keepsakes={
  noe:{...outfits[24],skin:[176,111,79],hair:[52,36,29],coat:[238,219,198],cloth:[189,158,125],shoe:[117,78,51]},
  mina:{...outfits[25],skin:[192,126,91],hair:[60,38,30],coat:[230,165,66],cloth:[226,161,64]}
 };
 // Child outfits keep a separate skin swatch. Applying a colour grade to
 // the whole shirt would also dye the throat and the bare shoulders.
 const small={
  lou:{...outfits[25],skin:outfits[4].skin,hair:outfits[4].hair,coat:[221,105,72],cloth:[218,96,66]},
  baby:{...outfits[24],skin:outfits[4].skin,hair:outfits[4].hair,coat:[233,146,121],cloth:[191,101,80]},
  jules:{...outfits[24],skin:outfits[2].skin,hair:outfits[2].hair,coat:[114,168,127],cloth:[60,78,94]}
 };
 // Wet and winter visits use the same long-sleeved coat cut for all
 // four walkers. The hair and skin still come from their own palette.
 const coats={
  noe:{...outfits[8],skin:keepsakes.noe.skin,hair:keepsakes.noe.hair,coat:[70,83,69],cloth:[163,136,97],shoe:[91,61,43]},
  mina:{...outfits[8],skin:keepsakes.mina.skin,hair:keepsakes.mina.hair,coat:[160,75,57],cloth:[65,63,62],shoe:[99,60,43]},
  lou:{...outfits[8],skin:outfits[4].skin,hair:outfits[4].hair,coat:[217,145,48],cloth:[104,77,67],shoe:[142,65,52]},
  jules:{...outfits[8],skin:outfits[2].skin,hair:outfits[2].hair,coat:[99,132,122],cloth:[59,73,98],shoe:[104,82,56]}
 };
 function profile(id,pose){
  if(id===8&&pose?.coat)return coats[pose.coat];
  if(id>=24&&pose?.outing)return small[pose.outing];
  return pose?.identity==='noe'&&id===24?keepsakes.noe:pose?.identity==='mina'&&id===25?keepsakes.mina:outfits[id]
 }
 const materialCache=new Map();
 // Each supplied sheet has one angle per performer. When the opposite
 // view needs a face use a matching portrait from the same wardrobe bank.
 const portrait=[0,2,2,0,4,8,6,4,8,4,10,18,12,20,14,8,16,10,18,16,20,4,22,10];
 // The texture crop has a slightly different hairline and eye row on each
 // original portrait. Wrap the eyes over the front arc, feather skin into
 // the temples, and pick up each wearer's palette when furnishing a new view.
 const faceCrop=[[28,0],null,[29,0],null,[29,0],null,[28,2],null,
  [28,0],null,[29,0],null,[27,10],null,[28,4],null,
  [29,0],null,[29,0],null,[28,-1],null,[28,4]];
 const faceCache=new Map();
 // Model-sized surface coordinates. The eyes occupy a strip of the
 // portrait. All five poses share the same skin outside that strip.
 const swatch=(w,h)=>({w,h,data:new Uint32Array(w*h),filter:true});
 const channel=x=>x<=0?0:x>=255?255:x|0;
 const pack=(r,g,b)=>0xff000000|(channel(b)<<16)|(channel(g)<<8)|channel(r);
 const edge=x=>x<=-1||x>=1?0:1-abs(x);
 const ridge=x=>.61*edge(x-1.11)-edge(x);
 const sq=x=>x*x;
 const features=outfits.map((o,id)=>({
  beard:[.93,.07,.14,.84,0,.35,.45,0,.51,0,.45,.29,0,.44,0,.32,.96,.42,.23,.82,.23,0,0,.29,.622,0,.53,0][id],
  arch:noise(id+91)*1.04,spacing:.347+.072*noise(id+54),
  jaw:.836+.228*noise(id+20),nose:.779+.278*noise(id+74),
  lip:.74+.58*noise(id+27),curl:.21+.66*noise(id+58),
  cut:[0,1,3,2,1,0,3,1,3,4,0,3,4,3,1,3,2,3,0,2,3,4,4,3,0,1,3,4][id]
 }));
 const portraitCache=new Map();
 function closePortrait(id,fine,kind=0,crease=0){
  const featured=kind===4,pilot=featured&&id===24,apprentice=featured&&id===26,friend=featured&&id===21;
  const key=id+(fine?32:0)+64*kind+256*crease+(featured?2048:0);
  if(portraitCache.has(key))return portraitCache.get(key);
  const lead=kind===3,mina=lead&&id===25,mature=crease/3;
  const {skin:[R,G,B],hair}=lead?mina?keepsakes.mina:keepsakes.noe:outfits[id];
  const {arch,spacing,lip,cut}=features[id];
  const young=kind===2,beard=featured?pilot?.684:apprentice?.072:friend?0:.361:
   lead?mina?0:.534:young||kind&&id===23?0:features[id].beard*(kind?1.14:1);
  const front=featured?fine?swatch(152,172):swatch(82,94):
   lead?fine?swatch(178,202):swatch(98,112):fine?swatch(112,124):swatch(52,58),{w,h,data}=front;
  const maps=[front,...Array.from({length:4},()=>swatch(w,h))];
  const brow=hair.map((c,k)=>min([76,51,43][k],c*.78+8));
  let x,y,r,g,b;
  const orb=(a,t,p,q)=>max(0,1-sq((x-a)/p)-sq((y-t)/q));
  function tint(red,green,blue,q){
   if(q<=0)return;
   if(q>1)q=1;
   r+=(red-r)*q;g+=(green-g)*q;b+=(blue-b)*q
  }
  function shade(f){r*=f;g*=f;b*=f}
  for(let i=0;i<w;i++){
   const signed=cos(PI*(i+.5)/w),sign=signed<0?-1:1;
   x=abs(signed);
   const eye=(featured?pilot?.375:friend?.389:apprentice?.404:.383:young?.389:lead?mina?.398:.385:spacing)+.006*sign;
   const dx=(x-eye)/(featured?pilot?.183:.193:young?.212:lead?.194:.181);
   const browY=22.38-.45*arch-.24*dx+.32*dx*dx-.17*sign+(featured?pilot?.126:friend?-.131:0:lead?mina?-.174:.133:0);
   const lid=24.05-(mina?.214:.128)*dx+.06*dx*dx-.066*sign;
   const width=max(0,1-dx*dx);
   for(let j=0;j<h;j++){
    y=12+28*(j+.5)/h;
    const k=j*w+i,grain=noise(k+821*id)-.5;
    const speck=grain*.054+.014*sin(i*.71+j*.26)*sin(j*.68-i*.24);
    const f=1+speck+.097*orb(.19,19.7,.72,3.4)-.14*orb(.74,23.4,.32,3.1)
     -.19*orb(eye,23.85,.347,1.98)+.095*orb(eye,21.8,.383,1.18)
     +.151*orb(.545,26.14,.378,2.36)-.119*orb(.794,29.29,.294,2.78)
     +.084*orb(.12,29.52,.43,2.75)-.091*orb(.241,25.71,.123,2.03);
    r=R*f;g=G*f;b=B*f;
    if(kind){
     // Cool the temples and the hollow just beneath the cheekbone.
     // Preserve the reflected light along the lower edge of the jaw.
     const cheek=orb(.621,27.48,.367,2.646);
     const shadow=orb(.757,31.24,.336,2.786);
     shade(1-(young?.028:.139)*shadow+.066*orb(.57,34.7,.49,1.21));
     tint(R*1.17,G*.879,B*.86,(young?.437:.211)*cheek);
     tint(R*.67,G*.57,B*.624,.204*orb(.21,24.628,.122,1.004));
     tint(R*1.19,G*1.12,B*1.147,.351*orb(.22,25.619,.09,.956))
    }
    if(y>20&&y<30){
     tint(225,124,94,.32*orb(.568,27.35,.32,2.45));
     tint(225,169,132,.285*orb(.024,24.45,.126,2.55));
     tint(231,158,122,.26*orb(.05,26.42,.142,.48));
     shade(1-(lead?.139:.29)*orb(.044,27.68,mina?.188:.251,.77)-.22*orb(.249,27,.058,.543));
     tint(54,28,25,(young||mina?.918:1.43)*orb(.132,27.34,mina?.061:.08,.321));
     // Taper the brow, warm the upper lid and soften the lower eye socket.
     tint(...brow,((young?.927:1.37)+grain*.426)*orb(eye+.042,browY,.305,.405+.11*beard));
     shade(1-.31*orb(eye,lid-.64+.19*dx*dx,.208,.224)+.11*orb(eye,lid-.36,.19,.235)
      -.164*orb(eye,lid+.772-.18*dx*dx,.213,.231));
     tint(221,165,135,.2*orb(eye+.02,lid+.65,.15,.218))
    }
    if(y>24.52){
     // Stubble falls away toward the cheekbones. Soften the sideburn
     // into the hair over the ear rather than clipping it at the jaw.
     const cut=(lead?32.48-4.55*x*x-4.27*x**6:32.94-3.72*x*x-3.81*x**6)+.69*grain;
     const stubble=unit((y-cut)*.5)+.88*orb(0,29.53+.96*x,.425,.931);
     const density=beard*unit(stubble)*(.93+(lead||featured?.96:.384)*grain)*(lead?.72+.28*unit(x*3.72):1);
     const ash=pilot?15+grain*21:lead?mature*(46+grain*68):0;
     tint(brow[0]+9+ash,brow[1]+5+ash,brow[2]+5+ash,density);
     if(x<.5){
      const crease=30.9-(kind?2.88:2.22)*x*x+.093*sign*x;
      const cupid=.121*orb(.118,30.54,.102,.946);
      shade(1-.185*orb(.012,28.74,.067,.842)-.21*orb(.008,32.03,.266,.54));
      tint(R*.81,G*.51,B*.601,1.45*orb(0,crease-.172-cupid,featured?.425:.369,.548*(lead?mina?1.16:.90:lip)));
      tint(R*1.13,G*.779,B*.876,1.24*orb(0,crease+.238,featured?.393:.344,.646*lip));
      tint(R*1.37,G*1.16,B*1.25,.61*orb(.067,crease+.395,.203,.167));
      tint(43,22,24,1.82*orb(0,crease,featured?.443:.385,featured?.212:kind?.247:.227));
      tint(65,33,26,.68*orb(featured?.426:.367,crease,.064,.321));
      tint(R*1.16,G*1.11,B*1.12,(1-beard*.51)*.55*orb(.014,33.61,.321,1.53))
     }
    }
    if(featured){
     const fold=.204+.082*(y-27.55)-.007*sq(y-29.22);
     const smile=edge((y-29.51)/2.66)*ridge((x-fold)/.065);
     const lower=edge((x-eye)/.251)*ridge((y-25.3+.31*dx*dx)/.172);
     const temple=edge((x-.69)/.18)*ridge((y-24.7-2.74*(x-.664))/.213);
     const forehead=edge((x-.27)/.435)*edge((y-20.11)/1.22)*sin(6.49*y+3.62*x);
     const age=pilot?.93:friend?.22:apprentice?.08:.46;
     shade(1+(.056+.124*age)*smile+(.038+.171*age)*lower+age*(.156*temple+.048*forehead)
      -.073*orb(.104,28.25,.236,.574)-.168*orb(.163,36.09,.866,1.58)
      +.044*orb(.563,26,.39,1.18)-.049*orb(.743,29.7,.341,2.36));
     tint(...brow,(pilot?.714:.416)*orb(eye+.033,browY-.065,.246,.23));
     if(pilot){
      const ash=unit((x-.617)*3.9)*unit((y-22.5)*.26)*unit((37-y)*.42);
      tint(132+grain*63,118+grain*53,102+grain*48,ash*.158)
     }else if(friend)tint(161,61,57,.308*orb(0,30.91-2.5*x*x,.443,.889))
    }
    if(lead){
     // Low light on the underside of the chin, the recessed eyes and
     // the temple opposite the sun. Fine creases break across the cheeks.
     const fold=.211+.092*(y-27.6)-.009*sq(y-29.4);
     const smile=edge((y-29.46)/2.57)*ridge((x-fold)/.053);
     const lower=edge((x-eye)/.264)*ridge((y-25.21+.374*dx*dx)/.212);
     const outer=edge((x-.693)/.157)*ridge((y-24.74-2.4*(x-.69))/.179);
     const fore=edge((x-.237)/.478)*edge((y-19.61)/1.13)*sin(6.81*y+2.93*x);
     shade(1-(mina?.044:.093)*orb(.72,29.3,.345,2.529)+.028*orb(.58,25.845,.31,1.96)
      -.084*orb(.059,28.1,.201,.64)+(.084+mature*.183)*smile+(.058+.197*mature)*lower
      +mature*(.257*outer+.087*fore)-.15*orb(.061,35.83,.877,1.33));
     tint(...brow,(mina?.48:.604)*orb(eye+.035,browY-.073,.274,.281));
     if(!mina)tint(...hair,.329*unit((x-.86)*19)*unit((29-y)*.6)*unit((y-21)*.6));
     if(mina)tint(160,64,56,.207*orb(0,30.9-2.63*x*x,.414,.844))
    }
    tint(...hair,(cut===1||cut===4?.68:.43)*unit((x-.91)*12)*unit((30.2-y)*.33)*unit((y-22.6)*.6));
    tint(R,G,B,1-unit((1-x)*17));
    if(y>36){
     const tendon=.994+.036*edge((x-.672)/.246)-.061*edge((x-.4)/.31);
     tint(R*tendon,G*tendon,B*tendon,unit((y-36)*.47))
    }
    data[k]=pack(r,g,b)
   }
   if(abs(dx)>1.24)continue;
   // Move both pupils together. Close over the iris with a lowered
   // curved margin rather than fading a dark eye through the eyelid.
   for(let j=0;j<h;j++){
    y=12+28*(j+.5)/h;
    if(y<=23||y>=25.2)continue;
    const k=j*w+i,p=data[k];
    for(let state=4;state>=0;state--){
     r=p&255;g=p>>8&255;b=p>>16&255;
     const shift=state===3?-.031:state===4?.031:0;
     const blink=state===2?1:state===1?.56:0;
     const open=featured?1.042:young?1.37:kind?1.1:1;
     const high=lid+open*width*(-.398+.708*blink),low=lid+open*width*.317;
     const area=unit((y-high+.084)*7)*unit((low-y+.083)*7)*unit(8*width)*(1-blink**5);
     const d=sq((x-eye-shift*sign)/(young?.096:.076))+sq((y-lid+.037)/(.47*open));
     const shade=unit(.81+.38*(y-high)-.25*dx*dx);
     tint(220*shade,195*shade,171*shade,featured?area*.856:area);
     tint(42,24,21,area*unit(5*(1.21-d)));
     tint(99,58,35,area*unit(1-d)*.8);
     tint(25,18,19,area*unit(6*(.49-d)));
     tint(249,229,208,area*1.71*orb(eye+sign*(shift-.032),lid-.069,kind?.034:.026,kind?.169:.137));
     tint(48,25,24,1.33*orb(eye,high-.048,.211,.207));
     tint(R*.54,G*.49,B*.54,.52*orb(eye,low+.051,.18,.113));
     maps[state].data[k]=pack(r,g,b)
    }
   }
  }
  for(let n=1;n<maps.length;n++){
   const map=maps[n].data;
   for(let i=0;i<data.length;i++)if(!map[i])map[i]=data[i]
  }
  portraitCache.set(key,maps);
  return maps
 }
 function faceAt(id,t,key,fine,quay,featured=false){
  const kind=featured?4:quay?.identity?3:quay?.smile==null?0:quay.child?2:1;
  const blink=eyePose(t,key),look=sin(2.4*t+.017*key);
  const eye=featured&&quay.sailor?(quay.gaze||0)+(.54-.45*(quay.attention||0))*look:kind?quay.gaze+.24*look:look,turn=kind?.41:.75;
  return closePortrait(id,fine,kind,kind===3?Math.round(3*quay.maturity):0)[blink||(eye< -turn?3:eye>turn?4:0)]
 }
 function portraitMapFor(id){
  const faceID=portrait[id],im=images[banks[+(faceID>=12)]];
  if(!im)return null;
  if(faceCache.has(id))return faceCache.get(id);
  const panel=clothMap({id:faceID,im,y:(faceID%12)*202});
  const w=52,h=56,data=new Uint32Array(w*h),[x0,dy]=faceCrop[faceID];
  const skin=outfits[id].skin,other=outfits[faceID].skin;
  const gain=skin.map((p,i)=>.23+.77*p/other[i]);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const side=(x+.5)/w-.5,dx=21*side,sy=12+dy+.5*y;
   const j=floor(sy)*panel.w+floor(x0+dx),u=frac(x0+dx),v=frac(sy);
   const blend=min(1,max(0,(.46-abs(side))*6));
   let rgb=0xff000000;
   for(let k=0;k<3;k++){
    const pick=j=>(panel.data[j]>>>(k*8))&255;
    const p=(1-u)*pick(j)+u*pick(j+1);
    const q=(1-u)*pick(j+panel.w)+u*pick(j+panel.w+1);
    const value=blend*((1-v)*p+v*q)*gain[k]+(1-blend)*skin[k];
    rgb|=min(255,value)<<(k*8)
   }
   data[y*w+x]=rgb
  }
  const face={w,h,data};
  faceCache.set(id,face);
  return face
 }
 // Only the actual front or back is sampled. Never paste a face on its reverse.
 function clothMap(a){
  let map=materialCache.get(a.id);
  if(!map){
   const w=48,h=202,tile=buf(w,h,c=>c.drawImage(a.im,2*118+39,a.y,w,h,0,0,w,h));
   const data=new Uint32Array(tile.getContext('2d').getImageData(0,0,w,h).data.buffer);
   const style=outfits[a.id];
   for(let i=0;i<data.length;i++){
    if((data[i]>>>24)<160){
     const [r,g,b]=i<w*23?style.hair:i<w*41?style.skin:style.coat;
     data[i]=0xff000000|(b<<16)|(g<<8)|r
    }
   }
   // The wardrobe has one photographed angle per coat. Carry its fabric
   // around the body, keep ties and necklines on the front, and cut the
   // missing panel of the linen suit around a contrasting shirt and lapels.
   const other=data.slice(),base=style.coat;
   for(let y=38;y<111;y++)for(let x=0;x<w;x++){
    const index=y*w+x,dx=x-23,u=abs(dx),cut=y-43;
    const fold=sin(.74*x+y*.052)+.6*cos(.51*x-y*.171)+.67*sin(.93*y-.075*x);
    const s=.971+.046*fold+.035*sin(.67*y+.27*x)+.071*(.5-noise(index));
    const solid=(rgb,gain=s)=>0xff000000|(min(255,rgb[2]*gain)<<16)|
     (min(255,rgb[1]*gain)<<8)|min(255,rgb[0]*gain);
    if(!(a.id%2))other[index]=solid(base,s*(y<48?.82:1)*(u<.94?.94:1));
    else if((a.id===1||a.id===17)&&cut<30){
     // Tied hair and the edge of a hood belong to the back of the collar.
     other[index]=solid(cut<6&&u<(6-cut)*1.52?style.skin:base,s*(cut<6?.83:1))
    }
    else if(a.id===13){
     const notch=u-.23*(28-cut);
     other[index]=solid(base,s*(.96-.23*(u/21)**2));
     if(cut<31&&notch<.34)other[index]=solid(u<1.73?[98,55,42]:[246,236,212],s);
     else if(cut<33&&notch<3.3)other[index]=solid([200,178,146],s*(notch<.77?.72:1));
     else if(cut>=28&&u<=1.1)other[index]=solid([151,119,98],cut%7<2?.52:1);
     else if(cut===20&&dx>5&&dx<12)other[index]=solid([158,130,103]);
    }else if(cut<8&&u<(8-cut)*1.3)other[index]=solid(style.skin,s*.77);
    else if(a.id===7||a.id===21||a.id===15){
     if(cut>4&&cut<42&&u<1)other[index]=solid(base,cut%6<2?.53:.73)
    }
   }
   map={w,h,data,reverse:{w,h,data:other}};
   map.fitted={w,h,data,filter:true,reverse:{w,h,data:other,filter:true}};
   materialCache.set(a.id,map)
  }
  return map
 }
 // A small, prefiltered cotton panel for the distant white shirt.
 let summerCloth;
 function summerWeave(style){
  if(summerCloth)return summerCloth;
  const w=64,h=100,data=new Uint32Array(w*h),[R,G,B]=style.coat;
  for(let i=0;i<data.length;i++){
   const y=floor(i/w)+.5,x=((i%w+.5)/w-.492)/.278,u=abs(x);
   if(y<40||u>1.08)continue;
   const across=sin(x*7+y*.1)+.69*sin(x*16-y*.19);
   let f=.965+.034*across+.052*(noise(i)-.5);
   f-=.162*u*u*edge((y-64)/18);
   f+=.132*ridge((y-71+19*u)/2)*u+.122*ridge((y-80+18*u)/1.7)*u;
   f+=.094*ridge((y-83-4*x+across)/1.61)+.081*ridge((y-88+2.3*x+across)/1.21);
   f+=.088*ridge((y-92+across)/1.2)-.148*edge((y-94.82)/.84);
   f-=.159*edge((y-44+11*u*u)/3.15);
   data[i]=pack(R*f,G*f,B*f)
  }
  return summerCloth={w,h,data}
 }
 // Neutral maps are shared by the whole cast. Modulate each by the
 // wardrobe colour and the moving surface normal. Bake only when visible.
 // Cloth for the four summer visitors. The horizontal coordinate is
 // arc length from sternum to spine. Fit straps and seams on that arc.
 // The dress uses small scattered blossoms on the physical cloth
 // coordinates. Panels, shoulder straps, folds and buttons all turn
 // with the actor. Nothing here is an overlay in screen coordinates.
 function bloom(x,y,skirt,grain){
  const u=x*(skirt?8:6)+.29*sin(7.5*y+x*8.6),v=y*(skirt?10:5)+.18*sin(13*x-y*4);
  const seed=47*floor(u)+421*floor(v)+71;
  const dx=frac(u)-.5+.32*(noise(seed)-.5),dy=frac(v)-.5+.29*(noise(seed+1)-.5);
  const r=sqrt(dx*dx+dy*dy),turn=4*noise(seed+32),ang=Math.atan2(dy,dx)+turn;
  const petal=.163+.047*sin(5*ang+2.13)+.048*noise(seed+27)+grain*.048;
  if(r<.063)return [137,69,29];
  if(r<petal)return noise(seed+19)>.30?[255,227,168]:[255,245,202];
  const a=dx*cos(turn)-dy*sin(turn),b=dx*sin(turn)+dy*cos(turn);
  if(sq((a-.221)/.078)+sq((b-.208)/.116)<1||sq((a+.118)/.126)+sq((b+.258)/.057)<1)return [157,92,37];
  return keepsakes.mina.cloth
 }
 function portPanel(kind,fine,family=0){
  const top=kind>=14&&kind<=17,lead=family===1;
  const garment=lead?kind===14?keepsakes.noe:keepsakes.mina:
   family?small[family===2?'lou':family===3?'baby':'jules']:top?outfits[kind+10]:null;
  const print=lead&&kind!==19;
  const w=print?fine?198:97:fine?top?154:118:top?82:62,h=print?fine?188:104:kind===19?42:fine?152:68;
  const map=swatch(w,h);
  map.albedo=family||top||kind===19;
  for(let i=0;i<map.data.length;i++){
   const x=(i%w+.5)/w,y=(floor(i/w)+.5)/h,grain=noise(i+371*kind)-.5;
   const wave=sin(26.8*x+4.89*y)+.53*sin(54.1*x-2.7*y);
   let r=178,g=178,b=178,f=1+.079*grain;
   if(top){
    const p=min(x,1-x),front=x<.5,tank=kind===15||kind===17;
    let skin=false;
    f+=.047*wave-.157*edge((x-.5)/.241)*edge((y-.436)/.31);
    f+=.125*ridge((y-.628+.71*p+.019*wave)/.052)*edge((p-.39)/.314);
    f+=.109*ridge((y-.837+.046*wave)/.04)*edge((p-.251)/.304);
    f+=.141*ridge((y-.964)/.013);
    if(kind===14){
     // Open collar, placket and pearl buttons on washed linen.
     const collar=y-(family?(lead?.226:.168):.242)+1.39*x;
     skin=front&&collar<0;
     f+=.043*sin(214*x)+.029*sin(284*y)+.09*grain;
     f+=.216*ridge((x-.023)/.012);
     if(y<.246&&x<.219)f+=.29*ridge((collar-.087)/.026);
     if(y>.24&&x<.021)f+=.377*edge((frac(y*8.93)-.5)/.166);
     if(family){
      const crease=.029*sin(x*17.33)+.02*wave;
      f+=.164*ridge((y-.734+.189*x+crease)/.028)*edge((x-.462)/.41);
      f+=.109*ridge((y-.813+.121*x+.78*crease)/.019)*edge((x-.636)/.354);
      f+=.171*ridge((y-.398-.057*x-.012*wave)/.023)*edge((x-.292)/.172);
      f+=.097*ridge((x-.464+.031*sin(5.81*y))/.012)*edge((y-.537)/.446)
     }
    }else if(tank){
     const strap=kind===15?.029:.06;
     const scoop=front?.294:.174;
     // The named dress has a round shoulder cap. Fit each strap to a
     // fixed offset from the spine, wrapping over its top and down the
     // back instead of painting a detached point on either side.
     const line=family?scoop-.074*edge((p-.21)/.214)+(.372-scoop)*unit((p-.226)*4.18):
      p<.232?scoop*(1-sq(p/.237)):.372*unit((p-.222)*5.31);
     if(family){
      const rx=y<.087?.043+.032*unit((y-.003)/.084):.075+.028*unit((y-.087)/.089);
      const border=abs(rx*sin(PI*p)-.061);
      skin=y<line&&border>(lead?.0047:.0068);
      f+=.172*ridge((border-.0049)/.0017)*unit((line+.031-y)*26)
     }else skin=y<line&&abs(p-.23)>strap;
     f+=.179*ridge((y-line-.019)/.017);
     if(kind===15)f+=.079*sin(x*76+.64*wave)*edge((y-.88)/.61)
    }else f+=.163*ridge((y-.068+.34*p)/.016);
    if(skin)f=.948+.054*grain+.083*edge((y-.128+.33*p)/.062);
    [r,g,b]=skin?garment.skin:lead&&kind===15?bloom(x,y,false,grain):garment.coat
   }else if(kind===13){
    // Gathered skirt with two stitched flounces catching the low sun.
    const q=x+.01*sin(6.8*y+x*8.2)+.009*wave;
    f+=.106*cos(54.1*q)+.139*sin(86*q+.72*wave)+.071*sin(124*q-y*6.7);
    f+=.201*ridge((y-.499+.017*wave)/.022)+.253*ridge((y-.766+.009*wave)/.013);
    f+=.144*ridge((y-.968)/.009)-.131*edge((y-.052)/.045);
    if(family&&!lead)[r,g,b]=garment.cloth;
    if(lead){
     f=.964+(f-.96)*.69;
     [r,g,b]=bloom(x,y,true,grain);
     f+=.147*ridge((y-.078)/.012)+.046*edge((y-.038)/.025)
    }
   }else if(kind===18){
    const q=frac(9*x+.051*wave);
    f+=.047*wave+.147*ridge((y-.532+.02*wave)/.043);
    f-=.512*unit((.151-abs(q-.5))*14)+.174*edge((q-.219)/.081);
    f+=.183*ridge((y-.964)/.011);
    if(y<.042)f*=.742
   }else if(kind===19){
    // The sandal has an instep strap and a thin, darker outsole.
    const strap=abs(x-.38+.24*y)<.047&&y>.343||abs(y-.092-.379*x)<.05||x>.884;
    [r,g,b]=y>.796||strap?[111,59,30]:(garment||outfits[25]).skin;
    f-=.434*unit((y-.871)*16);
    if(strap)f+=.158*edge((y-.49-.212*x)/.067)
   }else if(kind===20){
    const fibre=cos((floor(y*24)%2*.5+17*x)*tau);
    f+=.181*fibre+.155*sin(y*146+.57*fibre);
    f-=.38*edge((y-.076)/.034)+.176*edge((y-.948)/.031)
   }else if(kind===21){
    f+=.057*wave+.139*grain+.378*ridge((x-.595)/.047)+.26*ridge((y-.896)/.017);
    if(x>.587)f+=.481*ridge((y-.485+.043*wave)/.028)
   }else{
    f+=.203*ridge((x-.416)/.031)+.414*ridge((y-.398-.044*wave)/.023);
    if(y>.316&&y<.457&&x>.373&&x<.482){r=247;g=242;b=139}
   }
   map.data[i]=pack(r*f,g*f,b*f)
  }
  return map
 }
 const panels=[];
 function material(kind,fine,family=0){
  const key=kind+(fine?32:0)+family*64;
  if(panels[key])return panels[key];
  if(kind>=13)return panels[key]=portPanel(kind,fine,family);
  const shoe=kind===7||kind===11;
  const width=fine?kind===12?164:shoe?126:68:kind===12?56:shoe?46:25;
  const height=fine?kind===12?178:shoe?76:kind===6?144:98:kind===12?62:shoe?32:kind===6?54:38;
  const map=swatch(width,height);
  for(let i=0;i<map.data.length;i++){
   const x=(i%width+.5)/width,y=(floor(i/width)+.5)/height;
   const grain=noise(i)-.5;
   let f=.99+.054*grain,r=1,g=1,b=1;
   if(kind===5||kind===6){
    // A pressed outside seam, slant pockets, bias creases from the hips
    // and a little bunching where slack collects above the ankle.
    const shorts=kind===5,fold=shorts?y:y*2;
    const seam=x-.494+.018*sin(fold*5.1);
    const pocket=x-.298-.435*fold;
    const wave=sin(22.8*x-fold*3.17)+.56*sin(41*x+fold*6.32);
    f=1.02+.091*grain+.049*wave-.226*edge((fold-.13)/.218);
    f+=.41*ridge(seam/.016)+.17*ridge((seam-.035)/.009);
    f+=.51*edge((fold-.23)/.23)*ridge(pocket/.022);
    f+=.24*edge((x-.31)/.31)*ridge((fold-.58+x*.56)/.059);
    f+=.203*edge((x-.61)/.37)*ridge((fold-.279-x*.38)/.059);
    f+=.16*edge((x-.36)/.325)*ridge((fold-.712+x*.23+.017*wave)/.053);
    f+=.111*ridge((fold-.83+.087*x+.013*wave)/.053);
    if(!shorts){
     f+=.23*ridge((y-.504+.053*x)/.027)+.32*edge((x-.83)/.28)*ridge((y-.57+.094*x)/.016);
     f+=.23*ridge((y-.859-.03*wave)/.028)+.25*ridge((y-.907+.014*wave)/.016)
    }
    f+=.281*ridge((y-.956)/.013);
    if(abs(y-.953)<.006||abs(seam-.026)<.009)f+=.146+.123*sin(163*(x+y))
   }else if(kind===7||kind===11){
    // A folded tongue under cross lacing, eyelets, stitched toe overlay,
    // heel counter, and separate rubber foxing and tread.
    const sport=kind===7,lane=.242-.087*y;
    if(y>.902){
     f=(sport?.396:.58)+.132*cos(173*x)+.199*edge((y-.912)/.014);
     r=sport?.819:1;g=sport?.907:1
    }else if(y>.763){
     f=1.013+.061*grain+.106*ridge((y-.866)/.016)-.221*edge((y-.774)/.018);
     if(x>.756&&y>.837)f-=.124*edge((x-.84)/.071)
    }else{
     const top=.126+.198*x;
     const vamp=y-.484-.561*x+.28*x*x;
     const heel=x-.617-.231*y;
     f=.887+.116*grain+.071*sin(109*x+62*y)*sin(104*x-63*y);
     f+=.183*ridge(vamp/.017)+.26*ridge(heel/.018);
     if(x<lane&&y<.474){
      f=.639+.061*grain+.17*edge((x-.084)/.104);
      const laces=min(abs(frac(12.6*y+x*1.6)-.5),abs(frac(12.6*y-x*1.6)-.5));
      if(y>.109)f+=.473*edge(laces/.315)
     }
     if(y<.512){
      f+=.296*ridge((x-lane-.048)/.014);
      f-=.584*edge((x-lane)/.028)*edge((frac(12.6*y)-.5)/.35)
     }
     if(vamp>0&&x<.43)f=.978+.076*grain+.204*ridge((vamp-.038)/.013);
     if(heel>0)f=.851+.085*grain+.206*ridge((heel-.033)/.015);
     if(sport){
      const accent=y-.519+.538*(x-.36);
      if(x>.733&&y<.323-.12*(1-x)||x<.18&&y<.132||
       x>.392&&x<.747&&abs(accent)<.052){
       f*=.437+.12*grain;r=.742;g=.846;b=1.18
      }
      if(x>.28&&x<.73)f+=.18*ridge((y-.614+.189*sq(x-.45))/.013)
     }
     f+=.19*ridge((y-top)/.034);
     if(y<top)f*=.566+.451*edge((y-top)/.089)
    }
   }else if(kind===8||kind===9){
    // The tibial ridge, calf belly and Achilles run along the shin.
    // On the arm, the flexors wind into the crease inside the elbow.
    const calf=kind===8;
    const muscle=(a,c,rx,ry)=>max(0,1-sq((x-a)/rx)-sq((y-c)/ry));
    f=1+.041*grain+.009*sin(i*.738);
    if(calf){
     f+=.122*muscle(.43,.358,.34,.316)+.103*muscle(.06,.129,.2,.144);
     f-=.135*muscle(.796,.092,.232,.095)+.128*muscle(.874,.691,.198,.271);
     f+=.083*edge((x-.186-.222*y)/.094)*edge((y-.58)/.423);
     f-=.072*edge((x-.31-.22*y)/.119)*edge((y-.51)/.372);
     f+=.133*muscle(.574,.863,.145,.082)-.132*muscle(.46,.956,.494,.06);
     f-=.178*edge(y/.142);
     r+=.057*muscle(.15,.102,.27,.168)
    }else{
     f+=.116*muscle(.166,.484,.344,.24)+.099*muscle(.64,.474,.294,.206);
     f-=.127*muscle(.832,.334,.217,.082)+.146*muscle(.119,.318,.207,.048);
     f+=.057*edge((x-.72+.37*y)/.088)*edge((y-.76)/.276);
     f-=.05*edge((x-.63+.34*y)/.084)*edge((y-.76)/.268);
     f+=.11*muscle(.571,.916,.147,.068)+.071*muscle(.7,.159,.355,.215);
     r+=.071*muscle(.878,.341,.248,.159)
    }
   }else if(kind===10){
    const wave=sin(14.2*x+7*y)+.58*cos(24.3*x-6*y);
    f=.974+.079*grain+.038*wave;
    f+=.132*ridge((y-.308+.37*x+.017*wave)/.046)*edge((x-.19)/.327);
    f+=.132*ridge((y-.746-.34*(x-.49)+.034*wave)/.063)*edge((x-.346)/.49);
    f+=.113*ridge((y-.857+.132*(x-.5)+.016*wave)/.045);
    f+=.144*ridge((y-.922)/.014)+.124*ridge((x-.474+.091*y)/.016)
   }else{
    // Tension starts at each sleeve. The lower panel hangs loose,
    // with shallow lateral wrinkles caught between the hip and pocket.
    const u=2*x-1,p=abs(u);
    const wave=sin(7.68*u+2.92*y)+.47*sin(16.1*u-4.51*y)+.23*cos(23*u-6*y);
    const drift=sin(3.42*u+2.13*y);
    const pull=edge((p-.824)/.573);
    // The creases start under the sleeve and dissipate toward the
    // sternum. Keep slack off-centre at the lower hem.
    f=.971+.071*grain+.025*wave-.212*p*p*edge((y-.399)/.381);
    f+=.106*ridge((y-.491+.343*p+.024*wave)/.054)*pull;
    f+=.157*ridge((y-.648+.373*p-.017*wave)/.043)*pull;
    f+=.131*ridge((y-.694+.216*p+.078*u+.017*wave)/.071)*pull;
    f-=.208*edge((y-.056+.252*u*u)/.112);
    f+=.071*ridge((y-.651-.14*u+.018*drift)/.066)*edge((u+.44)/.71);
    f+=.093*ridge((y-.757+.102*u+.021*wave)/.058)*edge((u-.23)/.87);
    f+=.129*ridge((y-.829-.074*u+.036*drift+.012*wave)/.033)*edge((u+.37)/.93);
    f+=.099*ridge((y-.88+.026*wave)/.023)*edge((u-.65)/.97);
    f+=.069*ridge((y-.926+.015*drift-.012*wave)/.013);
    f+=.144*ridge((y-.963)/.012)+.099*ridge((y-.981)/.009);
    f-=.122*edge((p-.862)/.078)*edge((y-.146)/.293)
   }
   map.data[i]=pack(178*f*r,178*f*g,178*f*b)
  }
  return panels[key]=map
 }
 function eyePose(t,key){
  const cycle=4.2+.85*noise(key+31),dt=(frac(t/cycle+noise(key)+.5)-.5)*cycle;
  return dt<-.066||dt>.112?0:dt<-.027||dt>.049?1:2
 }
 const circles=[4,6,8,10,12].map(n=>Array.from({length:n},(_,i)=>{
  const t=i/n*tau;
  return [sin(t),cos(t),.5-2*(i/n-(i/n>.5?1:0)),2*min(i,n-i)/n]
 }));
 // The nape, throat, chin and nose belong to a single continuous mesh.
 // Denser samples near the midline follow the nose through a profile turn.
 // Duplicate only the UV seam at the back. Positions and normals coincide.
 const skullArc=[-PI,-2.29,-PI/2,-.98,-.48,-.204,0,.204,.48,.98,PI/2,2.29,PI];
 const scalpCache=new Map();
 function scalp(id,fine,quay=false,walker=false,identity=null,outing=null,featured=false){
  const lead=!!identity,mina=identity==='mina',little=!!outing;
  const pilot=featured&&id===24,apprentice=featured&&id===26,friend=featured&&id===21;
  const key=id+(fine?32:0)+(quay?64:0)+(walker?128:0)+(lead?256:0)+(little?512:0)+(outing==='baby'?1024:0)+(featured?2048:0);
  const arc=featured&&fine?[-PI,-2.57,-2.07,-1.76,-PI/2,-1.278,-1.016,-.804,-.623,-.466,-.33,-.219,-.125,-.061,0,
   .061,.125,.219,.33,.466,.623,.804,1.016,1.278,PI/2,1.76,2.07,2.57,PI]:
   quay?[-PI,-2.58,-2.07,-PI/2,-1.18,-.88,-.603,-.386,-.204,-.106,0,
   .106,.204,.386,.603,.88,1.18,PI/2,2.07,2.58,PI]:skullArc;
  if(scalpCache.has(key))return scalpCache.get(key);
  const style=lead?keepsakes[identity]:outfits[id],{jaw,nose,curl,cut}=features[id];
  const [R,G,B]=style.skin,[rh,gh,bh]=style.hair;
  const ear=fine?swatch(34,34):swatch(16,16),hair=fine?swatch(152,56):swatch(56,24);
  for(let i=0;i<ear.data.length;i++){
   const x=2*(i%ear.w+.5)/ear.w-1,y=2*(floor(i/ear.w)+.5)/ear.h-1;
   const rim=sqrt(sq(x+.17*y+.086*sin(y*3))+sq(.91*y));
   const relief=.214*ridge((rim-.66)/.165)-.42*unit(1-6*sq(x-.15)-4*sq(y-.043))
     +.33*edge((x+.24-.51*y)/.186)*edge((y+.2)/.74)+.27*edge((x-.38)/.25)*edge((y-.16)/.32);
   const f=.97+relief+.044*(noise(i)-.5);
   ear.data[i]=pack(R*1.032*f,(G-2)*f,(B-1)*f)
  }
  // Strands and groups of curls follow the direction of growth. The
  // material wraps from the nape, over both temples and across the crown.
  for(let i=0;i<hair.data.length;i++){
   const x=(i%hair.w)*160/hair.w,y=floor(i/hair.w)*58/hair.h,w=(noise(i+338*id)-.5);
   const wave=sin(y*.29+x*.071)+.56*sin(y*.57-.13*x);
   const q=x+[.63,.27,.85,.39,-.12][cut]*y+curl*[3.46,.36,5.21,.92,.51][cut]*wave;
   const lock=.134*sin(1.82*q)+.161*cos(.59*q)+.132*sin(.239*q+y*.21)+.426*w;
   const shine=.36*edge((y-14+.81*wave)/5)+.25*edge((y-23+.106*(x-80))/9);
   const filament=lead?.174*sin(q*4.92+.761*wave+.025*y)+.117*sin(1.687*q+1.93*wave+.17*y):0;
   const f=(1.036+lock+shine+filament+(walker?.22*sin(.36*q+y*.09)+.09*sin(q*1.013+wave):0))*(1-min(.36,rh/500)),fade=unit((y-36)/22)*(.638+.39*w)*(!style.long);
   const temple=pilot?unit((y-16)/21)*unit((46-y)/8)*(.38+.62*sq(cos(q*.61+wave)))*unit((abs(x-80)-21)/15):0;
   const silk=featured?.216*sin(q*3.71+wave)*edge((y-19)/19)+.17*edge((y-28+wave*2.45)/6):0;
   hair.data[i]=pack(rh*(f+silk)+fade*(R*.46-rh*.65)+temple*68,
    gh*(f+silk)+fade*(G*.46-gh*.65)+temple*67,bh*(f+silk)+fade*(B*.46-bh*.65)+temple*65)
  }
  const parts=[];
  function surface(texture,n,rows,point){
   const vertices=[];
   for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++){
    const angle=rows===head?arc[i]:(i/n-.5)*tau;
    vertices.push(point(rows[j],sin(angle),cos(angle),angle,i===n?0:i,j))
   }
   parts.push({texture,n,vertices})
  }
  // Height, centre depth, radii, exposure, portrait row, bridge, jaw slope.
  const head=[
   [.003,-.022,.042,.039,.793,40,0,-.006],
   [.034,-.019,.032,.031,.957,39.66,0,-.003],
   [.057,-.019,.029,.029,.933,39.12,0,-.006],
   [.072,-.014,.029,.035,.821,38.36,0,-.012],
   [.08,-.005,.034*jaw,.05,.816,36.48,0,-.014],
   [.088,.001,.039*jaw,.054,.943,34.1,0,-.012],
   [.094,.004,.042,.0545,1.01,30.9,0,-.003],
   [.101,.001,.044,.054,.977,28.1,.001,0],
   [.108,.001,.046,.054,1.065,26.6,.013,0],
   [.116,0,.047,.054,1.07,25.2,.009,0],
   [.124,0,.046,.051,.993,24,.006,0],
   [.133,0,.047,.055,1.087,21.7,.001,0],
   [.152,-.002,.046,.054,1.096,16,0,0],
   [.168,-.005,.042,.047,.932,12,0,0]
  ];
  if(quay)head.splice(6,1,[.091,.004,.041,.054,1,32.2,0,-.007],
   [.093,.004,.042,.056,1.02,31.4,0,-.004],
   [.094,.004,.042,.054,.94,30.9,0,-.003],
   [.096,.004,.042,.055,1.039,30.3,0,-.002]);
  if(walker){
   // Narrow the jaw under the ears, project the chin and round the
   // lower edge of the nose. Keep the lip profile inside the cheeks.
   head[3]=[.071,-.015,.028,.036,.787,38.36,0,-.006];
   head[4]=[.081,-.01,.033*jaw,.047,.783,36.48,0,-.008];
   head[5]=[.088,-.001,.038*jaw,.054,.917,34.1,0,-.009];
   if(quay)head.splice(10,2,
    [.101,.001,.044,.054,.99,28.1,.001,0],
    [.104,.001,.045,.054,1.012,27.48,.006,0],
    [.107,.001,.046,.054,1.033,26.6,.013,0],
    [.11,.001,.046,.054,1.036,26,.012,0]);
  }
  if(lead){
   // Scaled to the whole figure. The jaw returns toward the throat
   // behind the chin, with separate arcs for the philtrum, lower lip
   // and the fold under it. The ear spans the brow-to-nostril interval.
   const jaw=mina?.916:1;
   head.splice(0,head.length,
    [-.006,-.017,.051,.044,.873,40,0,0],
    [.016,-.017,.041,.038,.931,39.78,0,-.003],
    [.043,-.018,.034*jaw,.032,.867,39.12,0,-.004],
    [.062,-.014,.034*jaw,.034,.732,38.36,0,-.007],
    [.073,-.007,.035*jaw,.047,.663,36.57,0,-.011],
    [.078,-.002,.039*jaw,.055,.804,35.48,0,-.011],
    [.082,.001,.04*jaw,.055,.976,34.1,0,-.009],
    [.085,.002,.04*jaw,.052,.909,32.2,0,-.004],
    [.087,.002,.041,.055,1.043,31.4,0,-.002],
    [.089,.002,.042,.054,.922,30.9,0,-.0015],
    [.091,.002,.042,.055,1.018,30.3,0,-.001],
    [.097,.001,.043,.053,.974,28.1,.001,0],
    [.101,.001,.044,.053,.947,27.48,.007,0],
    [.105,.001,.045,.053,1.037,26.6,mina?.012:.015,0],
    [.111,0,.046,.054,1.061,25.4,.010,0],
    [.122,0,.046,.052,.989,24,.006,0],
    [.132,0,.046,.056,1.034,21.7,.001,0],
    [.146,-.001,.046,.055,1.063,17.47,0,0],
    [.16,-.004,.043,.047,.987,12,0,0])
  }
  if(featured){
   // These actors share the existing head pivot, camera eyepiece and cap
   // mounts. Give the lower face its own length rather than moving the head
   // up the spine. Keep the brow and eye heights fixed through every shot.
   const width=pilot?1.047:apprentice?.926:friend?.932:.976;
   const chin=pilot?.002:apprentice?-.002:friend?-.001:.001;
   const projection=pilot?.0132:apprentice?.0115:friend?.0117:.0123;
   head.splice(0,head.length,
    [-.007,-.016,.047,.041,.893,40,0,0],
    [.014,-.017,.037*width,.035,.961,39.72,0,-.002],
    [.032,-.019,.029*width,.029,.918,39.15,0,-.003],
    [.048,-.018,.027*width,.028,.819,38.28,0,-.004],
    [.062,-.016,.028*width,.035,.714,37.42,0,-.006],
    [.069,-.008,.032*width,.046,.792,36.34,0,-.009],
    [.073,-.003,.035*width,.052+chin,.884,35.48,0,-.0095],
    [.076,.001,.037*width,.053+chin,.973,34.38,0,-.0085],
    [.079,.001,.039*width,.051,.951,33.16,0,-.005],
    [.082,.002,.040*width,.052,.911,32.2,0,-.003],
    [.084,.002,.041*width,.055,1.012,31.48,0,-.001],
    [.086,.002,.042*width,.054,.951,30.9,0,-.001],
    [.088,.002,.042*width,.055,1.018,30.31,0,0],
    [.095,.001,.043,.053,.977,28.25,.001,0],
    [.099,.001,.044,.053,.946,27.48,.006,0],
    [.102,.001,.045,.053,1.012,27,projection*.875,0],
    [.105,.001,.045,.053,1.027,26.6,projection,0],
    [.108,0,.046,.054,1.049,25.99,projection*.886,0],
    [.113,0,.046,.054,1.067,25.4,.008,0],
    [.123,0,.046,.052,1.014,24,.005,0],
    [.132,0,.046,.055,1.047,21.7,.001,0],
    [.149,-.001,.046,.055,1.083,17.5,0,0],
    [.164,-.004,.042,.047,.986,12,0,0])
  }
  surface(null,arc.length-1,head,([y,z,rx,rz,light,row,ridge,slope],a,b,angle,i,j)=>{
   const center=abs(angle)<.01,side=abs(angle)<.23,nape=featured?unit((.064-y)*27):unit((.08-y)*23);
   const bridge=featured?ridge*(center?1:abs(angle)<.08?.956:abs(angle)<.16?.69:side?.214:0):
    ridge*nose*(center?1:walker&&abs(angle)<.16?.689:side?.186:0);
   const plane=featured&&side&&row===26.6?center?1.079:.992:side&&row===26.6?center?1.14:.899:side&&row===28.1?lead?.846:.75:
    walker&&side&&row===27.48?lead?.875:.811:1;
   const tendon=nape*(.077*edge((abs(a)-.74)/.23)-.132*max(0,b));
   const throat=unit((.089-y)*33)*max(0,b);
   const slim=id===25||id===27?.932:1;
   const depth=(id===25||id===27?.947:1);
   const lip=walker&&quay&&row>=30.3&&row<=32.2;
   const mouth=lip?unit((.543-abs(angle))*3.76):0;
   if(lip&&!lead&&!featured){
    // Carry a continuous surface around the back of the jaw. The
    // mouth shadow and the roll of the lower lip stop at the corners.
    light=.962+(light-.962)*mouth;
    z=.001+(z-.001)*mouth;
    rz=.054+(rz-.054)*mouth;
    rx=.0416+.00054*(32.2-row);
    slope=-.003+(slope+.003)*mouth
   }
   const jawLine=slope*(b<0?.54*b:b);
   const cheek=(row===26.6||row===25.2)?.0024*edge((abs(a)-.626)/.32):0;
   const rear=unit((.107-y)*39)*unit((y-.045)*38)*max(0,-b);
   const p=[a*rx*slim,y+jawLine,(z+b*rz)*depth+bridge*depth+cheek-.0035*throat,
    a,b,light*plane+tendon+.089*rear,unit(.5-angle/PI),(row-12)/28,nape];
   if(little){
    // Soften the short jaw and the transition around the child's neck.
    p[0]*=1+.109*edge((row-38.51)/2.04)+.062*edge((row-34.4)/1.53);
    p[1]-=.0036*edge((row-34.2)/2.92)*max(0,b);
    p[2]+=.0024*edge((row-29.6)/4.15)*max(0,b)
   }
   if(featured){
    const front=max(0,b),plane=edge((abs(angle)-.477)/.502);
    const brow=edge((row-21.66)/2.37)*plane,eye=edge((row-24)/1.65)*plane;
    const cheek=edge((row-26.76)/2.94)*edge((abs(angle)-.72)/.56);
    const chin=edge((row-34.42)/2.79),lip=edge((row-30.96)/1.56);
    const jaw=edge((row-33.85)/5.01)*edge((abs(angle)-1.023)/1.049);
    const mouthSide=unit((abs(angle)-.26)*2.4)*edge((row-31.32)/5.22);
    // Shape the underside separately from the front. The jaw rises under
    // the ear and returns to the throat, retaining a small submental plane.
    p[0]*=1+(pilot?.034:.005)*jaw-(friend?.129:apprentice?.081:.052)*chin
     +(friend?.059:apprentice?.04:.023)*cheek;
    p[1]+=(pilot?.0024:.0042)*jaw+.0014*a*brow+.00058*a*lip*front;
    p[2]+=(pilot?.0037:friend?.0022:.0031)*brow-.0036*eye+.0025*cheek;
    p[2]+=front**3*((friend?.0002:.0007)*chin+.0009*lip);
    p[2]+=(.001+b*.054-p[2])*mouthSide;
    // Blend the nasolabial fold into the cheek, leaving the upper edge
    // of the lip in light and the shelf below it in shade.
    p[5]+=.038*brow-.074*eye+.049*cheek-.076*edge((row-27.86)/1.13)*front;
    p[5]+=(.991+.028*front-p[5])*mouthSide;
    p[5]-=.051*jaw+.104*edge((row-36.51)/1.52)*front
   }
   if(lead){
    const front=max(0,b),pillar=edge((abs(angle)-.506)/.53);
    // Taper the jaw around to the ears and round the cheek below the
    // slightly recessed outer corner of the eye. A small asymmetric brow
    // keeps the same silhouette at the first meeting and on the last walk.
    const gloss=edge((row-21.74)/2.46)*pillar;
    const third=edge((row-26.38)/2.78)*pillar;
    const socket=edge((row-23.98)/1.74)*pillar;
    const chin=edge((row-34.34)/2.42);
    const hollow=edge((row-31.97)/4.31)*edge((abs(angle)-1.14)/.78);
    const lower=unit((row-28.4)/4.72)*edge((row-34.11)/5.82);
    // Different jaw angles, brow and projection of the nose. Keep the
    // profile asymmetric without pushing the scalp away from the ear.
    p[0]*=1+(mina?.031:.011)*third-(mina?.129:.045)*chin-(mina?.043:.012)*hollow-(mina?.016:0);
    p[1]+=.0019*gloss*front*a+(mina?.0046:.0028)*hollow-(mina?.0005:.0022)*lower*front;
    p[2]+=front*((mina?.0014:.0029)*gloss-.0038*socket+.0024*third)+.0019*chin*front**3;
    p[2]+=edge((row-26.61)/2.74)*edge(angle/.302)*(mina?.0006:.0037);
    p[5]+=front*(.043*gloss-.069*socket+.044*third-.092*edge((row-27.91)/1.064));
    // The lip ridges are local to the mouth. Smooth the sides around
    // the masseter instead of carrying horizontal bands below the ear.
    const jawWall=unit((abs(angle)-.34)*2.87)*edge((row-31.64)/5.43);
    p[2]+=(.0008+b*.0548-p[2])*jawWall;
    p[5]+=((.963+.031*front)-p[5])*jawWall
   }
   if(walker){
    // Set the skull just inside the swept fringe. Bake the facial
    // displacement vectors once so only their strengths vary per draw.
    const temple=unit((y-.126)*51)*unit((abs(a)-.348)*5);
    p[0]*=1-.211*temple;
    p[2]+=.009*unit((.125-y)*24)*max(0,-b)-.005*temple*max(0,b);
    p[5]*=1-.054*max(0,-b)*edge((p[1]-.083)/.043);
    const front=max(0,b),side=abs(a),lift=edge((side-.589)/.479)*edge((p[1]-.106)/.019)*front;
    const corner=edge((p[1]-(featured?.085:lead?.088:.094))/.008)*edge((side-.399)/.379)*front;
    const lower=unit((.136-p[1])/.055)*(1-nape);
    p.push((featured?.0068:.0047)*a*corner,(featured?.0042:.0021)*corner+(featured?.0028:.00148)*lift,.0028*lift-.0016*corner,
     (.0047*lower-.0036*edge((p[1]-.124)/.018))*(1-nape),
     .0028*lift-front*(.0077*lower+.0048*edge((p[1]-.108)/.011)*edge(side/.236)))
   }
   return p
  });
  for(const d of [-1,1]){
   surface(ear,featured&&fine?10:6,[
    [.092,.044,-.003,.002,.004,.82,1],[.101,.046,-.004,.007,.011,.982,.708],
    [.118,.047,-.006,.007,.012,.973,.172],[.125,.046,-.007,.004,.007,1.01,0]
   ],([y,x,z,rx,rz,l,v],a,b)=>[d*x*(id===25||id===27?.939:1)+a*rx,y,z+b*rz,.51*a+.49*d,b*.62,l,.5+b*.5,v,0])
  }
  if(lead){
   // Crown rings meet in a single pole. The first is buried under the
   // swept edge. Behind the ears the contour falls onto the nape.
   surface(hair,quay?20:12,[
    [.12,.032,.038,.646,1,1],[.124,.046,.059,.845,.882,.91],
    [.134,.051,.064,1.019,.788,.68],[.15,.053,.065,1.097,.631,.43],
    [.165,.051,.06,1.18,.419,.19],[.181,.043,.05,1.22,.248,.054],
    [.19,.026,.031,1.31,.134,0],[.194,0,0,1.23,0,0]
   ],([y,rx,rz,l,v,k],a,b,angle,i,j)=>{
    const front=max(0,b),back=max(0,-b),n=mina?.036:.047;
    const fringe=.031*front-.012*edge((b-.144)/.34)+.005*a*front;
    const part=mina?.001:.005;
    const wave=(.00157*sin(7*angle+v*3.74)+.00096*sin(13*angle-4*v)
     +.0028*(noise(i+21*j+id*144)-.5))*min(1,rx*39);
    const sweep=part*(1-v),lift=.0033*edge((front-.89)/.33)*edge((v-.42)/.32);
    const nape=mina?0:.011*back*sq(k),crest=mina?0:.0042*front*edge((v-.329)/.39);
    const x=rx*a+sweep+wave*a,z=-.006+.002*v+rz*b+wave*b+nape;
    return [x,y+(fringe-n*back)*k+wave+.63*lift+crest,z+.8*lift+.003*front*k,a,b,
     l+.071*sin(11*angle+v),.5+angle/tau,v,0]
   });
   if(quay){
    if(!mina){
     // The forelock comes back over the temple in two loose waves.
     // Both ends of each lock are tucked into the crown.
     for(const [x,y,z,lean] of [[-.017,.161,.043,.009],[.019,.166,.04,.008],[.04,.16,.019,-.006]]){
      surface(hair,5,[[0,-.009,.004,.81],[.005,.006,.009,.733],[.014,.008,.01,.52],
       [.019,-.001,.006,.329],[.02,-.014,0,.24]],([rise,d,w,v],a,b,angle)=>
       [x+w*a+lean*sin(v*4.4),y+rise,z+d+w*b,a,b,1.06+.178*b+.11*(1-v),.5+angle/tau,v,0])
     }
    }
    for(const d of [-1,1]){
     const stray=mina?
      [[.087,.051,.018,.0002],[.097,.053,.025,.0012],[.111,.047,.022,.0021],
       [.121,.045,.017,.0032],[.136,.046,.023,.0042],[.144,.042,.027,.003]]:
      [[.075,.032,-.034,.0003],[.082,.036,-.025,.0048],[.093,.044,-.021,.0073],
       [.107,.048,-.021,.0074],[.124,.047,-.012,.005]];
     surface(hair,4,stray,([y,x,z,w],a,b,angle,i,j)=>
      [d*x+w*a,y,z+1.26*w*b,a,b,.993+.121*b,.5+angle/tau,1-j*.116,0])
    }
   }
  }
  const tuft=.003*sin(21.7*id),high=little?-.008:id===26?-.02:style.hat?-.009:tuft+[0,.002,.005,-.003,-.004][cut];
  const crown=[0,.002,.004,-.001,-.002][cut];
  const part=[-.003,.011,.001,.008,-.007][cut];
  // Subdivide the swept fringe on close portraits. Keep the wrapped
  // scalp and cap mounts unchanged for both members of the crew.
  const swept=featured&&fine&&!pilot&&!apprentice;
  if(!lead)surface(hair,swept?30:quay?18:12,swept?[
   [.124,-.006,.041,.047,.84,1,1],[.128,-.006,.046,.055,.879,.935,.919],
   [.134,-.006,.049,.059,.955,.85,.812],[.145,-.007,.051,.061,.971,.731,.607],
   [.156,-.006,.052,.064,1.129,.611,.421],[.165,-.006,.052,.063,1.143,.499,.279],
   [.174,-.006,.05,.06,1.197,.382,.145],[.182,-.006,.045,.053,1.211,.278,.078],
   [.188,-.006,.038,.047,1.232,.191,.046],[.193,-.007,.026,.035,1.279,.096,.025],
   [.196,-.004,0,0,1.26,0,0]
  ]:[
   [.125,-.007,.042,.045,.834,1,1],[.134,-.006,.049,.059,.933,.85,.812],
   [.156,-.006,.052,.066,1.14,.61,.436],[.17,-.005,.052,.064,1.18,.44,.18],
   [.185,-.006,.044,.052,1.24,.239,.04],[.193,-.007,.026,.036,1.39,.096,.025],
   [.196,-.004,0,0,1.27,0,0]
  ],([y,z,rx,rz,l,v,k],a,b,angle,i,j)=>{
   const front=max(0,b),sweep=(1-v)*(.003*sin(2.1*id+.54)+part);
   const clump=rx?noise(i+21*j+id*144)-.5:0;
   const tucked=(id===25||id===27);
   const line=b<0?.039*b:little?.027*front-.008*edge((b-.226)/.352)+.68*part*a*front:
    .046*front-.016*front**4+.68*part*a*front+(swept?(.004*sin(angle*6.4+id)+.003*sin(angle*13.1))*front:0);
   const lock=little?-.0025*front:tucked?-.006*front:.005*front;
   const d=(swept?.0041:cut===2?.007:quay?.0053:.0033)*clump+crown*edge((v-.44)/.48);
   const lift=(tucked?-.006*front:0)+high;
   const sideburn=(walker?.019:.013)*edge((b-.255)/.432);
   const root=j===0&&b<0?.0047:0;
   const temple=walker?.007*edge((v-.69)/.38)*front:0;
   const fringe=walker?.0054*edge((v-.804)/.254)*edge((front-.52)/.521):0;
   const texture=walker&&rx?.00323*sin(5*angle+v*2.61+id)*(.6+.4*front):0;
   // Bring the swept edges around the temple instead of a vertical
   // wall above the forehead. Let the last ring meet at a single pole.
   const strand=little||swept?unit(rx*48):1;
   const crop=little?.004*edge((v-.54)/.51):0;
   return [a*(rx+(d-root+texture+fringe-crop)*strand)*(tucked?.966:1)+sweep,
    y+(line-sideburn)*k+lift*(1-k)+(d+texture-temple*.28-fringe*.56)*strand,
    z+b*(rz+(d-root+lock*edge((v-.479)/.38)+texture+fringe-crop)*strand)-temple+(tucked?-.005:0),a,b,l+.19*clump,.5+angle/tau,v,0]
  });
  if(style.long&&id!==22&&outing!=='baby'){
   surface(hair,8,[[-.028,-.077,.043,.022,.82,1],[.091,-.05,.049,.031,.924,.48],
    [.144,-.037,.048,.031,.98,.24]],([y,z,rx,rz,l,v],a,b,angle)=>
    [rx*a,y,z+b*rz,a,b,l,.5+angle/tau,v,0])
  }
  if(id===9||id===21||id===22||id===27){
   const h=id===22?.06:0;
   surface(hair,8,[[.099,.012,.016,.821,.94],[.12,.033,.031,1,.59],
    [.146,.031,.029,1.17,.24],[.163,.006,.009,1.24,.05]],([y,rx,rz,l,v],a,b,angle)=>
    [rx*a,h+y,-.074+h*.41+b*rz,a,b,l,.5+angle/tau,v,0])
  }
  if(id>=24){
   if(walker&&fine&&(id===25||id===27)){
    const gold=swatch(2,2);gold.data.fill(pack(229,166,83));
    for(const d of [-1,1])surface(gold,5,[[.083,.001,.762],[.088,.004,1.241],
     [.092,.002,1.082],[.096,.002,.73]],([y,r,l],a,b)=>
      [d*.045+.42*a*r,y,-.002+b*r,a,b,l,.5,.5,0])
   }
   // Sunglasses pivot with the head. The rim, bridge and arms are
   // opaque surfaces so their silhouettes survive a profile view.
   const shades=swatch(4,8);
   shades.accessory='shades';
   for(let i=0;i<shades.data.length;i++){
    const y=floor(i/4);
    shades.data[i]=y===1?pack(85,88,92):y===2?pack(43,43,44):y<7?pack(32,25,22):pack(16,14,15)
   }
   for(const d of [-1,1]){
    surface(shades,id===26?4:6,[
     [.114,.013,.95],[.119,.018,.68],[.128,.019,.21],[.13,.016,.02]
    ],([y,w,v],a,b)=>{
     const x=.022*d+w*a;
     return [x,y,.061+.0028*b-8.7*x*x,x*15,b,.921,.5+.5*a,v,0]
    });
    surface(shades,4,[[.124,.91],[.127,.81]],([y,v],a,b)=>
     [d*(.045-.005*b)+.002*a,y,.021+b*.025,a,b,1,.5+.5*a,v,0])
   }
   surface(shades,4,[[.123,.93],[.127,.82]],([y,v],a,b)=>[.009*a,y,.061+.002*b,a,b,1,.5+.5*a,v,0]);
   if(id===26){
    const cap=swatch(2,2);cap.accessory='cap';cap.data.fill(pack(44,45,49));
    surface(cap,8,[
     [.135,.059,.071,.83],[.17,.059,.07,1.087],
     [.191,.039,.05,1.129],[.198,0,0,1.221]
    ],([y,w,z,l],a,b)=>[w*a,y+.004*b,-.004+z*b,a,b,l,.5,.5,0]);
    surface(cap,8,[[.14,.997],[.144,1.163]],([y,l],a,b)=>[.049*a,y-.006*a*a,.057+.047*b,a,b,l,.5,.5,0])
   }else if(mina){
    surface(hair,quay?10:8,[[.103,.018,.019,.689,.98],[.113,.03,.028,.872,.783],
     [.132,.036,.034,1.017,.52],[.148,.032,.031,1.164,.25],[.161,.014,.016,1.18,.087],
     [.165,0,0,1.22,0]],([y,w,h,l,v],a,b,angle)=>{
      const knot=w?.0042*sin(4*angle+12*v):0;
      return [.007+a*(w+knot),y+.49*knot,-.067+b*(h+knot),a,b,l,.5+angle/tau,v,0]
     })
   }else if(id===25){
    surface(hair,6,[
     [.054,-.116,.002,.003,.924,1],[.069,-.103,.012,.013,.993,.865],
     [.093,-.106,.021,.016,1.019,.706],[.114,-.097,.025,.024,1.071,.455],
     [.134,-.078,.016,.017,.926,.291],[.14,-.065,.011,.011,1.104,.154]
    ],([y,z,w,h,l,v],a,b,angle)=>[.008+w*a,y,z+b*h,a,b,l,.5+angle/tau,v,0])
   }
  }
  scalpCache.set(key,parts);
  return parts
 }
 function headFrame(g,t,key){
  const beat=g.phase*tau;
  const pose=g.quay,walker=pose?.smile!=null;
  const glance=.026*sin(beat-.58)+(walker?.083:.206-.16*(pose?.attention||0))*sin(t*.91+key*.93)+(pose?.yaw||0);
  const nod=(walker?.043:.081)+.024*cos(2*beat-.24)+.041*sin(1.28*t+key)+(pose?.pitch||0);
  const bank=.026*sin(beat-.74)+.027*sin(.76*t+.14*key)+(pose?.tilt||0);
  const s=sin(glance),c=cos(glance),sp=sin(nod),cp=cos(nod),sr=sin(bank),cr=cos(bank);
  return {s,c,sp,cp,sr,cr,headX:g.headX+.006*s,headZ:g.headZ+.002,base:g.headY}
 }
 // Mount hats or other rigid accessories supplied by a scene in the
 // same frame as the face. Input includes the unrotated head position.
 function headMount(g,t,key){
  const {s,c,sp,cp,sr,cr,headX,headZ,base}=headFrame(g,t,key);
  return (x,y,z)=>{
   x-=g.headX;y-=base+.106;z-=g.headZ;
   const h=y*cp-z*sp,forward=z*cp+y*sp,lateral=x*cr-sr*h;
   return [headX+lateral*c+forward*s,base+.106+cr*h+x*sr,headZ+forward*c-lateral*s]
  }
 }
 function headMesh(id,g,t,key,light,portrait,project,triangle,fine,eyeX,eyeZ,featured=false){
  const {u,v,tone}=light,beat=g.phase*tau;
  const pose=g.quay,walker=pose?.smile!=null||featured;
  const young=walker?pose.child||0:0;
  const smile=featured?pose.sailor?.13+.079*sin(t*1.827+key)+(pose.response||0):pose.smile:walker?pose.smile:0;
  const {s,c,sp,cp,sr,cr,headX,headZ,base}=headFrame(g,t,key);
  const wind=.013*sin(beat-.57)*(1-(pose?.settle||0))+(walker?.0041*sin(3.1*t+key):0);
  const lead=pose?.identity||null;
  for(const part of scalp(id,fine,!!pose&&(fine||featured),walker||!!pose?.sailor,lead,pose?.outing,featured)){
   const {texture,n,vertices}=part,pts=[],tex=texture||portrait;
   if(pose?.bareFace&&texture?.accessory==='shades'||pose?.sailor&&texture?.accessory==='cap')continue;
   for(let i=0;i<vertices.length;i++){
    let [x,y,z,a,b,l,tx,ty,anchor]=vertices[i];
    if(pose?.sailor&&texture&&tex.w>tex.h){
     // The pilot and apprentice supply their own peaked caps.
     const tuck=unit((y-.139)*32);
     x*=1-.063*tuck;y-=(id===26?.003:.013)*tuck;z*=1-.126*tuck
    }
    if(walker&&tex===portrait){
     // Move corners, nasolabial folds and lower lids with the smile.
     // The portrait material remains attached to the same vertices.
     const p=vertices[i];
     x+=smile*p[9];
     y+=smile*p[10]+young*p[12];
     z+=smile*p[11]+young*p[13]
    }
    if(walker&&texture&&tex.w>tex.h&&y<.114&&id===4){
     const low=unit((.114-y)*8.4);
     z-=low*(.006+.007*sin(t*3.11+key+tx*2.92));
     x+=low*.007*sin(t*2.41+ty*2.29+key)
    }
    const h=(y-.106)*cp-z*sp,forward=z*cp+(y-.106)*sp,lateral=x*cr-sr*h;
    const X=headX+lateral*c+forward*s,Y=base+.106+cr*h+x*sr,Z=headZ+forward*c-lateral*s;
    const pony=id===25&&!lead&&z<-.075?unit((.135-y)*12):0;
    const curls=g.quay&&texture&&tex.w>tex.h&&id===25?
     (lead?.0011:.0028)*sin(x*192+z*143+y*113):0;
    const ptr=project(X+anchor*(g.chestX+x-X)+(y<0?wind:pony*wind)+curls*a,
     Y+anchor*(g.chestY+y-Y)+.7*curls,Z+anchor*(g.chestZ+.02+z-Z)+.73*pony*wind+curls*b);
    let dx=a*c+b*s,dz=b*c-a*s;
    if(anchor&&(lead||pose?.outing||featured)){
     // The base of the throat is anchored to the chest. Its normal must
     // turn with the same weight so the light does not spin on the neck.
     dx+=anchor*(a-dx);dz+=anchor*(b-dz)
    }
    const direct=dx*u+dz*v;
    const facing=abs(dx*eyeX+dz*eyeZ);
    const glint=unit(1-facing)*max(0,direct);
    const f=walker&&tex===portrait?l*(.822+.242*direct+.092*abs(dx)):
     g.quay&&tex===portrait?l*(.884+.178*direct+.081*abs(dx)):
     l*(.856+.216*direct+.117*abs(dx));
    const hair=tex.w>tex.h,skin=tex===portrait||tex.w>8&&!hair;
    const warm=tone[0]>.95?(glint*glint+.13*sq(max(0,direct)))*
     (hair?37/outfits[id].hair[0]:skin?g.quay?.219:.317:.075):0;
    if(lead&&hair){
     // Temples silver first. Use the changing colour of the same curls
     // to carry their identity from the young family to the older pair.
     const grey=pose.silver*unit(.697+.251*ty+.114*abs(a)+.14*sin(tx*39+ty*5));
     const rgb=keepsakes[lead].hair;
     pts.push([ptr[0],ptr[1],ptr[2],tone[0]*f*(1+grey*(176/rgb[0]-1))+warm,
      tone[1]*f*(1+grey*(166/rgb[1]-1))+warm*.78,tone[2]*f*(1+grey*(150/rgb[2]-1))+warm*.58,
      ptr[2]*tx,ptr[2]*ty])
    }else pts.push([ptr[0],ptr[1],ptr[2],tone[0]*f+warm,tone[1]*f+warm*.72,tone[2]*f+warm*.49,ptr[2]*tx,ptr[2]*ty]);
    if(i<=n||i%(n+1)===0)continue;
    const A=pts[i-n-2],B=pts[i-n-1],C=pts[i],D=pts[i-1];
    if((B[0]-A[0])*(C[1]-A[1])>(C[0]-A[0])*(B[1]-A[1]))triangle(A,B,C,tex,false);
    if((C[0]-A[0])*(D[1]-A[1])>(D[0]-A[0])*(C[1]-A[1]))triangle(A,C,D,tex,false)
   }
  }
 }
 const harbour=Array.from({length:4},(_,i)=>({id:24+i,waterfront:i}));
 function waterfront(index){return harbour[index]||null}
 // Beyond the detail threshold the head spans only three or four pixels.
 // Keep the same pose, colours and depth ordering using tapered strips.
 function distant(o,g,pixels,tone,matched,project,triangle){
  const {skin,hair,coat,cloth,shoe}=o;
  const {hips,sway,chestX,chestY,chestZ,headX,headY,headZ,legs}=g;
  function shade(p,i,j,color,f){
   const t=color===cloth||color===coat?matched:tone;
   return [p[0]+i,p[1]+j,p[2],color[0]*t[0]*f,color[1]*t[1]*f,color[2]*t[2]*f,0,0]
  }
  function strip(a,b,r0,r1,tint,f=.86){
   // At road distance a calf can cover less than a pixel. Let adjacent
   // segments overlap fractionally so the knee survives between rows.
   const x=b[0]-a[0],y=b[1]-a[1],n=1/max(.06,hypot(x,y)),u=y*n,v=-x*n;
   const dx=.23*x*n,dy=.23*y*n;
   r0=max(.51,r0*pixels);r1=max(.51,r1*pixels);
   const i=shade(a,-u*r0-dx,-v*r0-dy,tint,f*.84),j=shade(a,u*r0-dx,v*r0-dy,tint,f),
         k=shade(b,u*r1+dx,v*r1+dy,tint,f*1.07),l=shade(b,-u*r1+dx,-v*r1+dy,tint,f*.91);
   triangle(i,j,k,null,false);triangle(i,k,l,null,false)
  }
  const along=project(0,hips,0),spread=abs(project(.1,hips,0)[0]-along[0])/pixels;
  const waist=.064+spread*.34,shoulder=.085+spread*.39;
  for(const leg of legs){
   const {x,y,z,kneeF,kneeY,kneeX,hipX,hipY,hipF,armX,armY,armZ,ex,ey,ez,wx,wy,wz}=leg;
   const ankle=project(x,y,z),knee=project(kneeX,kneeY,kneeF);
   const arm=project(armX,armY,armZ),elbow=project(ex,ey,ez);
   const hand=project(wx,wy-.063,wz+leg.curl);
   const heel=project(leg.heelX,leg.heelY+.022,leg.heelZ);
   const toe=project(leg.toeX,leg.toeY+.015,leg.toeZ);
   strip(heel,toe,.029,.017,shoe);
   strip(ankle,project(x,y-.03,z),.024,.034,shoe);
   if(!o.gown){
    strip(ankle,knee,.024,.033,o.short||o.dress?skin:cloth);
    if(!o.dress)strip(knee,project(hipX,hipY,hipF),.038,.051,cloth)
   }
   strip(hand,elbow,.018,.029,o.sleeves||o.bare?skin:coat);
   strip(elbow,arm,.029,.043,o.bare?skin:coat)
  }
  if(o.gown||o.dress)strip(project(sway,o.gown?.041:.245,.029),along,o.gown?.159:.123,waist,cloth);
  strip(project(sway,hips-.044,0),project(chestX,chestY+.024,chestZ),waist,shoulder,coat,.94);
  strip(project(chestX,chestY+.016,chestZ),project(headX,headY+.169,headZ+.008),.039,.05,skin);
  strip(project(headX,headY+.098,headZ-.03),project(headX,headY+.199,headZ-.029),o.long?.052:.038,.049,hair,.96);
  if(o.hat)strip(project(headX,headY+.151,headZ),project(headX,headY+.193,headZ),.086,.057,hair)
 }
 const heritage=[[1,1,1],[.84,.91,1.03],[.94,.79,.67],[.82,.82,.74]];
 // One articulated silhouette at every azimuth. Joint coordinates are in
 // fractions of stature. Project each ring through the real street camera
 // so a passing lamp or rail can hide part of the figure.
 function figure(a,g,pixels,t,key,light,project,triangle){
  if(a.waterfront!=null)a=waterfront(a.waterfront)||a;
  const quay=g.quay;
  if(quay?.outfit!=null){
   const id=quay.outfit;
   a={id,im:images[banks[+(id>=12)]],y:id%12*202}
  }
  const head=quay?.head??a.id;
  if(g.adapter)project=g.adapter(project,triangle,pixels,light);
  const o=profile(a.id,quay),{u,v,tone}=light,port=a.id>=24?a.id-24:-1;
  const personal=!!quay?.identity&&port>=0;
  const family=personal?1:quay?.outing==='lou'?2:quay?.outing==='baby'?3:quay?.outing==='jules'?4:0;
  const marine=port>=0,linen=port===0,coral=port===1,striped=port===3;
  const room=family===2?.009*quay.child:0;
  const historic=a.id===6||a.id===7||a.id===12||a.id===13;
  const pigment=historic?heritage[floor(noise(key+941)*4)]:null;
  const matched=pigment?tone.map((value,i)=>value*pigment[i]):tone;
  if(pixels<29)return distant(o,g,pixels,tone,matched,project,triangle);
  const near=pixels>51,close=pixels>123||!!quay&&pixels>71,fine=pixels>=512||!!quay&&pixels>=342,summer=close&&a.id===0;
  const {skin,hair,coat,cloth,shoe}=o;
  const {turn,roll,sway,hips,phase,chestTurn,chestX,chestY,chestZ}=g;
  const wide=o.short||o.tie||a.id===6||a.id===10?1.07:o.dress?.92:1;
  const bodyN=close?12:8,limbN=close&&!marine?8:near?6:4;
  // Recover the lens direction from its local basis. Only highlights
  // depend on this pair of scalars. The pose stays in world coordinates.
  let eyeX=0,eyeZ=0;
  if(close){
   const origin=project(0,.51,0)[0],across=project(.06,.51,0)[0]-origin;
   const along=project(0,.51,.06)[0]-origin,inv=1/max(.001,hypot(across,along));
   eyeX=along*inv;eyeZ=-across*inv
  }
  // One cached wardrobe across detail levels. Keep the close geometry
  // and warm highlights out of traffic-sized views.
  const atlas=marine||quay?.coat?null:a.id===0?close?null:summerWeave(o):close?clothMap(a).fitted:clothMap(a),front=a.id%2===0;
  const faceFine=fine||!!quay?.child&&pixels*(1+.35*quay.child+(quay.carried?.2:0))>=342;
  // Only the two crew and the photographer's exchange receive the
  // close portrait. Leave calendar characters and distant rigs intact.
  const featured=pixels>=240&&!!quay&&!personal&&!quay.outing&&!quay.coat&&!quay.child&&
   (quay.sailor&&(head===24||head===26)||quay.outfit!=null&&quay.noBag&&quay.smile!=null&&(head===10||head===21));
  const portraitMap=close||a.id===0&&pixels>=84?faceAt(head,t,key,faceFine,quay,featured):marine?null:portraitMapFor(a.id),beat=phase*tau;
  // Surface ring = height, lateral and fore-aft centre, radii, exposure,
  // optional texture row and axial slope. The actor remains fully opaque.
  // -1 collar, 0 solid, 1 atlas top, 2 face, 3 skirt, 4 boot, 5 shorts, 6 trousers,
  // 7 trainer, 8 calf, 9 forearm, 10 sleeve, 11 leather shoe, 12 cotton.
  // 13 skirt, 14..17 waterfront tops, 18 pinstripes, 19 sandal, 20..22 bags.
  function loft(tint,n,sections,kind=0,spin=0,tilt=0,boot=null,side=0){
   const circle=circles[(n-4)/2],ss=sin(spin),cc=cos(spin);
   const detail=kind>=5,top=kind===1||kind===12||kind>=14&&kind<=17;
   const wrap=kind===3||detail||a.id===0&&kind===1;
   const source=detail?material(kind,fine,(kind>=13&&kind<=15||kind===19)?family:0):
    kind===2?portraitMap:kind===1||kind===3?atlas:null,faceFront=kind===2||front;
   const rgb=quay?.jacket&&tint===coat?quay.jacket:
    quay?.lower&&tint===cloth?quay.lower:kind===1||kind===3||tint===coat||tint===cloth?matched:tone;
   const diffuse=kind===2||tint===skin;
   const dye=detail&&!source.albedo;
   const red=dye?tint[0]/178:1,green=dye?tint[1]/178:1,blue=dye?tint[2]/178:1;
   const inner=side*(kind===5||kind===10?.277:.163);
   let old;
   for(const row of sections){
    const [y,x,z,rx,rz,l,sy]=row,ring=[];
    const k=top?unit((y-hips)/(chestY-hips)):0;
    const bend=turn+(chestTurn-turn)*k;
    const s=top?sin(bend):ss,c=top?cos(bend):cc;
    const slope=top?roll*(1-k*1.47)/.054:0;
    const soft=family&&(kind===14||kind===15);
    const breath=soft?sin(t*1.427+.072*key)*.00164*edge((sy-.409)/.304):0;
    for(let i=0;i<n;i++){
     const [a,b]=circle[i],dx=a*c+b*s,dz=b*c-a*s;
     // Warm fill on skin preserves the eye sockets on the shaded side.
     const direct=dx*u+dz*v;
     const f=l*((diffuse?.844:.786)+(diffuse?.203:.279)*direct+.146*abs(dx)+min(0,dx*inner));
     let ptr;
     if(boot){
      // Rotate each vertex about the ankle. The short toe section
      // stays on the pavement when the heel pivots around the ball.
      const front=z+rz*b,flex=boot.rise<0?max(0,front-ball):0;
      const along=(front-flex)*boot.flat-(y-ankle)*boot.rise+flex;
      const high=boot.y+(y-ankle)*boot.flat+(front-flex)*boot.rise;
      ptr=project(boot.x+rx*a*c+along*s,high,boot.z+along*c-rx*a*s)
     }else if(kind===13&&quay){
      const fold=sin(4*tau*i/n+.39*beat+sy*1.73+quay.wind*sin(t*1.18));
      const float=sin(2*tau*i/n+.41*beat-sy*2.89);
      const gather=personal?.0036*edge((sy-.21)/.17)*sin(6*tau*i/n+.66):0;
      const ripples=.009*sy*fold+.0074*sy*float+gather;
      const breeze=.012*sy*quay.wind*sin(1.84*t+.331*i+sy*3.08);
      ptr=project(x+rx*a*c+rz*b*s+dx*ripples,
       y+(row[7]??tilt)*b+rx*a*slope+.0039*sy*fold,
       z+rz*b*c-rx*a*s+dz*ripples+breeze)
     }else if(soft){
      // The ribs rise and the open collar turns with each shoulder. The
      // sleeve does not carry this displacement, leaving its socket fixed.
      const seam=kind===14?.0025*edge((sy-.783)/.31)*sin(2*tau*i/n-.85*beat+sy*5.2):0;
      const tuck=kind===14?.008*edge((sy-.065)/.11)*edge((abs(a)-.4)/.42)*max(0,b):0;
      ptr=project(x+rx*a*c+rz*b*s+dx*seam,y+(row[7]??tilt)*b+rx*a*slope+tuck,
       z+rz*b*c-rx*a*s+dz*(seam+breath+tuck))
     }else ptr=project(x+rx*a*c+rz*b*s,y+(row[7]??tilt)*b+rx*a*slope,z+rz*b*c-rx*a*s);
     // A warm grazing highlight and the cool ambient fill on skin
     // separate the shaded forearm from a passing shirt or trouser.
     const rim=close&&tone[0]>.95?max(0,direct)*unit(1-abs(eyeX*dx+eyeZ*dz)):0;
     const warm=rim*rim*(tint===skin?.364:.164);
     const R=rgb[0]*f+warm,G=rgb[1]*f+warm*.69,B=rgb[2]*f+warm*.473+(close&&diffuse?.043:0);
     let pt=wrap?null:[ptr[0],ptr[1],ptr[2],tint[0]*R,tint[1]*G,tint[2]*B,0,0];
     if(source){
      const w=kind===3?min(.458,rx*3.28):min(.278,rx*2.93);
      const x0=kind===1?.492:.535;
      const px=kind===2?circle[i][2]:kind===12?.5-.5*a:detail?circle[i][3]:x0+(faceFront?-a:a)*w;
      const py=kind===2?(sy-12)/28:kind===12?(sy-40)/56:detail?sy:sy/source.h;
      const sample=[ptr[0],ptr[1],ptr[2],R*red,G*green,B*blue,px*ptr[2],py*ptr[2]];
      if(wrap)pt=sample;else pt.sample=sample
     }
     ring.push(pt)
    }
    if(old)for(let i=0;i<n;i++){
     const j=i+1===n?0:i+1;
     let A=old[i],B=old[j],C=ring[j],D=ring[i];
     const e=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);
     const h=(C[0]-A[0])*(D[1]-A[1])-(D[0]-A[0])*(C[1]-A[1]);
     if(e<=0&&h<=0)continue;
     const sample=source&&(wrap||(circle[i][1]+circle[j][1]>0)===faceFront?source:kind===1?source.reverse:null);
     if(sample&&!wrap){A=A.sample;B=B.sample;C=C.sample;D=D.sample}
     if(e>0)triangle(A,B,C,sample,false);
     if(h>0)triangle(A,C,D,sample,false)
    }
    old=ring
   }
   // Looking down into a collar can expose the open ring between the
   // shirt and neck. Close the upper surface with the same depth test.
   if(close&&(top&&(linen||!o.sleeves)||kind===-1)){
    const A=old[0];
    for(let i=1;i<n-1;i++){
     const B=old[i],C=old[i+1];
     if((B[0]-A[0])*(C[1]-A[1])>(C[0]-A[0])*(B[1]-A[1]))triangle(A,B,C,wrap?source:null,false)
    }
   }
  }
  const lap=sway,hem=coral?.14:o.gown?.034:.245;
  for(const leg of g.legs){
   const {x,y,z,sign,kneeF,kneeY,hipF,hipY,hipX,kneeX,toe}=leg;
   // Preserve the shoe rig's exact heel, toe and ball. Only the upper
   // changes profile as it rises away from that supporting base ring.
   const foot=coral&&close?[
    [0,0,.029,.027,.072,.76,1],
    [.004,0,.03,.029,.075,1,.866],
    [.008,0,.03,.029,.074,1.057,.767],
    [.018,0,.029,.027,.069,1.017,.569],
    [.029,0,.009,.023,.048,.982,.344],
    [.046,0,0,.02,.032,.977,.127],
    [.056,0,0,.014,.019,.883,.003]
   ]:close?[
    [0,0,.029,.027,.072,.76,1],
    [.007,0,.03,.03,.076,.99,.898],
    [.014,0,.03,.031,.077,1.03,.763],
    [.029,0,.027,.03,.071,1.05,.54],
    [.042,0,.011,.028,.052,.973,.331],
    [.056,0,.002,.025,.036,1.04,.133],
    [.061,0,.001,.012,.015,.76,.007]
   ]:[[0,0,.029,.027,.072,.48],[.016,0,.032,.03,.077,.88],
    [.034,0,.026,.029,.069,1.07],[.059,0,.002,.024,.035,.99],[.064,0,0,.008,.008,.74]];
   loft(shoe,limbN,foot,close?coral?19:shoe[0]>195?7:11:4,toe,0,leg,close?sign:0);
   if(!o.gown){
    const bare=o.short||o.dress;
    const shin=(q,rx,rz,l,dz=0)=>[y+q*(kneeY-y),x+q*(kneeX-x),z+q*(kneeF-z)+dz,rx,rz,l];
    let calf;
    if(marine&&bare){
     // The linen shorts sit above the kneecap. On the dress, terminate
     // the hidden shin inside the skirt rather than exposing a knee.
     const stop=coral?unit((hem+.021-y)/(kneeY-y)):1;
     calf=[[y-.007,x,z,.019,.024,.767,1],shin(.206*stop,.019,.024,.937,-.002),
      shin(.569*stop,.03,.035,1.01,-.008),shin(.736*stop,.032,.036,1,-.009),
      shin(.914*stop,.027,.031,.926,-.004),shin(stop,.029,.034,1.007,.002)];
     for(let i=1;i<calf.length;i++)calf[i].push(1-[0,.206,.569,.736,.914,1][i]*stop);
     if(!coral){
      calf.push([kneeY+.026,kneeX+.106*(hipX-kneeX),kneeF+.106*(hipF-kneeF)+.001,
       .031,.035,.981,.003,.099*(kneeF-hipF)]);
      calf.push([kneeY+.066,kneeX+.266*(hipX-kneeX),kneeF+.266*(hipF-kneeF),
       .037,.041,.739,.001,.14*(kneeF-hipF)])
     }
    }else if(bare&&close){
     // Broaden the calf behind the shin, taper into the Achilles and
     // let the kneecap lead its upper edge as the heel lifts.
     calf=[[y-.009,x,z,.019,.023,.69],shin(.088,.019,.023,.907),
      shin(.234,.02,.024,1,-.002),shin(.562,.032,.037,1.035,-.009),
      shin(.711,.033,.038,.994,-.009),shin(.922,.027,.032,.956,-.004),
      [min(kneeY+.017,o.dress?hem+.023:1),kneeX,kneeF+.001,.031,.034,.744]];
     for(let i=0;i<calf.length;i++){
      const row=calf[i];
      row.push([1,.892,.777,.462,.301,.122,.009][i]);
      row.push((z-kneeF)*row[4]*2.17)
     }
    }else{
     calf=[[y-.012,x,z,.022,.026,.76],[kneeY,kneeX,kneeF,.033,.036,.89]];
     if(!bare&&near)calf.splice(1,0,shin(.021,.024,.031,.96),
      shin(.131,.024,.03,.84),shin(.21,.025,.033,.96));
     calf.splice(-1,0,shin(.56,.034,.042,1,-.009));
     if(bare)calf[calf.length-1]=[min(kneeY+.013,o.dress?hem+.023:1),kneeX,kneeF,.033,.038,1]
    }
    if(bare)loft(skin,limbN,calf,close?8:0,0,0,null,close?sign:0);
    if(!o.dress){
     const legRows=bare?[[kneeY+.003,kneeX,kneeF,.043,.047,.78],
      [kneeY+.011,kneeX,kneeF,.044,.048,1.05],
      [kneeY+.021,kneeX,kneeF,.042,.048,.91]]:calf;
     legRows.push([kneeY*.39+hipY*.61,kneeX*.39+hipX*.61,kneeF*.39+hipF*.61,.043,.051,.97]);
     legRows.push([hipY-.006,hipX*.918,hipF,.041,.059,.73]);
     if(close){
      const end=legRows.at(-1),mid=legRows.at(-2);
      if(bare){
       legRows[0][3]=.046;legRows[1][3]=.047;legRows[1][5]=1.12;legRows[2][5]=1;
       mid[3]=.049;mid[4]=.058;end[3]=.048;end[4]=.057
      }
      const rows=bare?[1,.966,.914,.366,.018]:[1,.957,.895,.848,.669,.507,.18,.014];
      for(let i=0;i<legRows.length;i++)legRows[i].push(rows[i])
     }
     if(marine&&bare){
      const raise=linen?.053:.043;
      for(let i=0;i<3;i++){
       legRows[i][0]+=raise;legRows[i][1]+=(hipX-kneeX)*raise*4;
       legRows[i][2]+=(hipF-kneeF)*raise*4;
       legRows[i][3]=.044;legRows[i][4]=.049
      }
     }
     if(striped){
      loft(skin,limbN,[[y-.01,x,z,.018,.023,.816],shin(.188,.018,.022,.975)]);
      const flap=.004*sin(beat+sign*.263);
      legRows[0]=shin(.115,.044,.05,.801,flap);
      legRows[1]=shin(.145,.046,.051,1.038,flap);
      for(let i=2;i<legRows.length;i++){
       const row=legRows[i];
       row[3]=.043+.004*i/legRows.length;row[4]=.054+.005*i/legRows.length
      }
      if(near)legRows.splice(2,1);
      if(near)for(let i=0;i<legRows.length;i++)legRows[i][6]=[1,.967,.873,.68,.487,.185,.018][i]
     }
     if(bare)for(let i=0;i<3;i++)legRows[i][7]=(marine?.167:.112)*(kneeF-hipF);
     loft(cloth,limbN,legRows,striped&&near?18:close?bare?5:6:0,0,0,null,close?sign:0)
    }
   }
   // A parent or child sharing a hand target supplies the complete
   // reaching arm in the quay pass. The leg and foot keep their stride.
   if(leg.reach)continue;
   const {armY,armZ,ey:elbow,ez,wy:wrist,wz,curl}=leg;
   const pad=sign*.096*(wide-1);
   const armX=leg.armX+pad,ex=leg.ex+pad,wx=leg.wx+pad;
   const top=[[armY-.04,armX+sign*.006,armZ+.23*(ez-armZ),.036,.046,.99],
    [armY+.003,armX-sign*.004,armZ,.026,.038,1.05],
    [armY+.021,armX-sign*.015,armZ,.013,.022,1.14]];
   if(o.bare&&close)top.splice(0,3,
    [armY-.066,armX+sign*.009,armZ+.387*(ez-armZ),.026,.033,.946],
    [armY-.034,armX+sign*.005,armZ+.213*(ez-armZ),.029,.037,.991],
    [armY-.008,armX-sign*.001,armZ+.05*(ez-armZ),.031,.037,1.019],
    [armY+.009,armX-sign*.017,armZ,.026,.032,1.061],
    [armY+.019,armX-sign*.035,armZ,.019,.021,1.083]);
   const skinArm=o.sleeves||o.bare;
   let arm;
   if(close&&skinArm){
    const flex=(wz-ez)/.152;
    const muscle=(q,rx,rz,l,sy,offset=0)=>[wrist+(elbow-wrist)*q,wx+(ex-wx)*q,
     wz+(ez-wz)*q+offset,rx,rz,l,sy,rz*flex*.81];
    arm=[muscle(-.014,.014,.016,.936,1),muscle(.116,.015,.017,.968,.909),
     muscle(.498,.02,.024,1.016,.649,.002),muscle(.786,.024,.027,.992,.472,.002),
     muscle(.941,.024,.027,.931,.376,.001),
     [elbow+.004,ex,ez+.043*(wz+armZ-2*ez),.024,.027,.944,.313,.042*(ez-armZ)],
     [elbow+.029,ex-sign*.004,ez+.165*(armZ-ez),.025,.03,1,.193,.124*(ez-armZ)]]
   }else{
    arm=[[wrist,wx,wz,.017,.021,.71],[wrist+.014,wx,wz+(ez-wz)*.09,.019,.021,.97],
     [wrist*.39+elbow*.61,wx*.42+ex*.58,.39*wz+.61*ez,.025,.034,.94],
     [elbow-.014,ex,ez,.028,.032,.91],[elbow+.012,ex,ez+.001,.027,.034,.85]];
    if(close)for(let i=0;i<arm.length;i++)arm[i].push([1,.955,.738,.578,.495][i])
   }
   if(o.sleeves){
    const x=ex-sign*.009,z=.61*ez+.39*armZ;
    if(linen&&near){
     const slant=.161*(wz-ez)+.08*(ez-armZ),cuffZ=ez+.087*(wz-ez);
     const cuff=wrist*.091+elbow*.909;
     if(close)loft(skin,limbN,arm,9,0,0,null,sign);
     else loft(skin,limbN,arm);
     loft(coat,limbN,[[cuff,ex,cuffZ,.028,.032,.773,1],[cuff+.006,ex,cuffZ,.033,.036,1.121,.958],
      [cuff+.022,ex,ez,.034,.037,.987,.87],[cuff+.029,ex,ez,.032,.035,.814,.827],
      [elbow+.082,x,z,.037,.043,1.026,.51,.185*(ez-armZ)],
      [armY-.036,armX+sign*.002,armZ+.171*(ez-armZ),.038,.045,.988,.239,slant*.44],
      [armY-.009,armX-sign*.009,armZ,.033,.043,1.021,.137,slant*.225],
      [armY+.012,armX-sign*.03,armZ,.021,.03,1.049,.004,0]],10,0,slant,null,sign)
    }else if(close){
     const slant=.21*(ez-armZ);
     loft(skin,limbN,[...arm,[elbow+.079,x,z,.029,.033,.714,0,slant]],9,0,0,null,sign);
     loft(coat,limbN,[[elbow+.059,x,z,.031,.037,.659,1],[elbow+.064,x,z,.037,.043,.918,.967],
      [elbow+.078,x,z,.038,.045,1.018,.847],
      [armY-.046,armX+sign*.006,armZ+.264*(ez-armZ),.04,.048,.946,.443,slant*.73],
      [armY-.013,armX-sign*.007,armZ,.035,.043,1.016,.183,slant*.32],
      [armY+.012,armX-sign*.031,armZ,.018,.027,1.061,0,0]],10,0,slant,null,sign)
    }else{
     loft(skin,limbN,[...arm,[elbow+.074,x,z,.027,.033,.72]]);
     loft(coat,limbN,[[elbow+.047,x,z,.031,.039,.75],[elbow+.052,x,z,.036,.042,.93],
      [elbow+.067,x,z,.034,.043,1.01],...top],0,0,.165*(ez-armZ))
    }
   }else{
    if(close)for(let i=0;i<top.length;i++)top[i].push(o.bare?[.143,.09,.051,.019,0][i]:[.184,.078,0][i]);
    if(close&&o.bare&&family){
     // Roll the deltoid into the torso instead of terminating it in an
     // exposed ring that forms a flat patch when seen from the launch.
     top[3][5]=.973;top[4][5]=.916;
     top.push([chestY+.019,chestX+sign*.05,.6*armZ+.4*chestZ,.008,.013,.974,0],
      [chestY+.011,chestX+sign*.044,chestZ,.003,.006,.956,0])
    }
    loft(o.bare?skin:coat,limbN,[...arm,...top],close?o.bare?9:10:0,0,0,null,close?sign:0)
   }
   // Passive wrist rotation carries the thumb and fingertips with it.
   // The little finger ends sooner. All four tips curl toward the palm.
   if(close){
    const flex=quay?.smile!=null?.039+.779*(wz-ez)/.152:.13+.714*(wz-ez)/.152;
    const drop=sqrt(max(0,1-flex*flex));
    const hand=(down,inward,forward,rx,rz,l)=>[wrist-down*drop+forward*flex,
     wx-sign*inward,wz+flex*down+drop*forward,rx,rz,l,0,rz*flex];
    loft(skin,4,[hand(.047,.016,.023,.005,.006,.77),
     hand(.028,.012,.024,.008,.01,.943),hand(.012,.005,.013,.009,.012,.966)]);
    for(let i=0;i<4;i++){
     const spread=(i-1.5)*.0094,tip=.081-.0032*(i-2)**2,bend=.002*(3-i)+.003*flex;
     loft(skin,4,[hand(tip,.024+bend,spread-.005,.0038,.004,.811),
      hand(tip-.011,.014+bend,spread,.005,.0054,1.04),
      hand(.037,.006,spread,.007,.006,.928)])
    }
    loft(skin,6,[hand(.048,.009,0,.008,.017,.882),hand(.037,.006,0,.011,.022,.998),
     hand(.018,.002,0,.014,.021,.982),hand(-.007,0,0,.013,.015,.954)])
    if(marine&&quay?.smile!=null&&!quay.child&&pixels>174&&sign===(coral?1:-1)){
     // A wristwatch on the left, or a narrow brass bangle. Each ring
     // follows the same wrist frame as the flexing hand.
     const band=coral||striped,thick=band?.005:.014;
     loft(band?[199,151,77]:[53,44,38],6,[
      hand(-.004,0,0,.016,.018,.719),
      hand(-.006,0,0,.018,.02,1.094),
      hand(-.006-thick,0,0,.018,.02,1.037),
      hand(-.008-thick,0,0,.016,.018,.722)]);
     if(!band)loft([156,160,154],6,[hand(-.002,-.017,0,.003,.005,.766),
      hand(-.008,-.017,0,.004,.011,1.08),hand(-.017,-.017,0,.004,.009,1.23),
      hand(-.023,-.017,0,.002,.004,.769)])
    }
   }else loft(skin,limbN,[[wrist-.074,wx-sign*.011,wz+curl,.006,.011,.78],
    [wrist-.041,wx-sign*.007,wz+curl,.012,.022,1.03],
    [wrist-.022,wx-sign*.004,wz+.009,.015,.024,.96],
    [wrist-.002,wx,wz,.013,.018,.99],[wrist+.01,wx,wz,.012,.013,.88]])
  }
  const hipW=wide*.101;
  if(coral){
   const [left,right]=g.legs;
   const walking=quay?1-quay.settle:1;
   const spread=quay?.126+.013*sin(2*beat-.74):.139+.016*sin(2*beat-.74);
   const arc=quay?.146+.205*abs(left.z-right.z)+.047*abs(left.kneeF-right.kneeF):
    .168+.537*abs(left.z-right.z)*.5;
   const push=(left.z+right.z)*.354+walking*(-.017+.02*sin(beat-.887));
   const gust=family?quay.wind*(.55+.45*sin(t*1.92+key)):0;
   const drift=.017*sin(beat-.64)+.011*gust,lift=walking*(.016*sin(beat+.37)+.008*sin(2*beat+.37));
   const breeze=family?.04*gust+.011*walking*sin(beat-1.117):0;
   loft(cloth,bodyN,[
    [hem,lap+drift,push-breeze,spread,arc,.888,1,lift+.65*breeze],
    ...(personal?[[hem+.014,lap+drift*.92,push*.945-.88*breeze,spread*1.014,arc*.992,1.044,.971,lift+.42*breeze]]:[]),
    [hem+.036,lap+drift*.86,push*.87-.57*breeze,spread*.961,arc*.926,1.021,.913,lift*.73],
    [hem+.109,lap+drift*.72,push*.66,.127,arc*(quay?.863:.834),1.012,.767,lift*.48],
    ...(quay?[[hem+.136,lap+drift*.634,push*.584,.121,arc*.813,.958,.696,lift*.347],
      [hem+.176,lap+drift*.52,push*.472,.117,arc*.738,1.046,.595,lift*.221]]:[]),
    [hips-.158,lap+drift*.36,quay?.004+push*.331:.018+push*.172,.113,
      quay?.102+max(0,arc-.146)*.391:.132,.96,.516],
    [hips-.037,lap,.012,.106,quay?.093+max(0,arc-.146)*.087:.089,.992,.281],
    ...(family?[[hips+.008,lap,.008,.103,.087,1.022,.189],
     [hips+.052,lap,.005,.09,.077,.914,.087],[hips+.061,lap,.004,.083,.07,1.051,.065]]:[]),
    [hips+.082,lap,.005,.079+room,.065+room,.872,.035],
    [hips+.09,lap,.005,.076+room,.064+room,1.03,0]
   ],13,turn)
  }else if(o.gown||o.dress){
   const swing=.014*sin(beat-.8),spread=o.gown?.18:.118;
   const [a,b]=g.legs;
   const along=o.gown?.174+.418*max(abs(a.z),abs(b.z)):
    .082+.808*max(abs(a.kneeF),abs(b.kneeF));
   const swayZ=(a.kneeF+b.kneeF)*.5;
   const skirt=[[hem,lap+swing,swayZ*.42,spread,along,.77],[hem+.017,lap+swing,swayZ*.42,spread,.996*along,.97],
    [hips-.096,lap,swayZ*.42,hipW*1.067,.118,.94],[hips-.062,lap,.006,hipW*.94,.081,.9],
    [hips+.018,lap,.002,hipW*.86,.066,.87]];
   const hemRow=o.gown?189:a.id===22?136:118;
   for(const ring of skirt)ring.push(96+(hemRow-96)*(hips-ring[0])/(hips-hem));
   loft(cloth,bodyN,skirt,3,turn)
  }else if(close){
   // The top of each moving thigh overlaps a smaller crotch gusset.
   // Its lower edge stays between the legs through a long stride.
   loft(cloth,marine?8:10,[[hips-.084,lap,-.003,.018,.024,.64,.367],
    [hips-.052,lap,-.008,hipW*.68,.054,.825,.219],
    [hips+.007,lap,-.005,hipW*.852,.063,.746,.007]],striped?18:o.short?5:6,turn)
  }else loft(cloth,bodyN,[[hips-.068,lap,.002,hipW*.76,.062,.74],[hips-.045,lap,.001,hipW*.943,.074,.94],
   [hips+.009,lap,0,hipW*.89,.066,.81]],0,turn);
  const sleeve=o.bare?.77:1;
  const hemShift=.0021*sin(beat+.33),hemDepth=.087+.046*max(abs(g.legs[0].kneeF),abs(g.legs[1].kneeF));
  const shirt=summer?[
   [hips-.04,lap+hemShift,.003,hipW*1.045,hemDepth,.795,96,hemShift],
   [hips-.033,lap+hemShift,.003,hipW*1.073,hemDepth+.002,.977,94,hemShift],
   [hips+.004,lap,.003,hipW*1.017,.084,.994,87],
   [hips+.043,lap,-.001,hipW*.979,.077,.936,79],
   [chestY-.14,chestX,chestZ-.001,.098*wide,.076,.979,70],
   [chestY-.078,chestX,chestZ+.004,.109*wide,.08,1.006,60],
   [chestY-.026,chestX,chestZ+.003,.115*wide,.072,1.012,52],
   [chestY+.005,chestX,chestZ,.103*wide,.064,1.037,47,-.003],
   [chestY+.024,chestX,chestZ+.001,.054,.047,1.068,42,-.011]
  ]:[[hips-.047,lap,.001,hipW*1.13,.094,.79,96],
   [hips-.025,lap,-.002,hipW*1.14,.093,1,92],[hips+.052,lap,.003,hipW*.946,.077,.94,79],
   [hips+.063,lap,.004,hipW*.934,.076,1.01,77],
   [chestY-.067,chestX,chestZ+.006,.106*wide,.079,1,61],
   [chestY+.001,chestX,chestZ+.003,.123*wide*sleeve,.065,1.03,47],
   [chestY+.031,chestX,chestZ+.004,.062,.043,1.16,42]];
  if(marine){
   const tank=coral||striped;
   if(tank){
    const accent=striped?cloth:coat;
    if(striped)loft(accent,bodyN,[
     [hips-.016,lap,.003,.103,.078,.874,.207],[hips+.06,lap,.003,.088,.067,1.012,.043],
     [hips+.082,lap,.003,.082,.066,1.052,.017],[hips+.087,lap,.003,.079,.064,.977,0]
    ],18,turn);
    // Ease the waist into the ribs. The child's loose dress grows
    // gradually into the same cut without changing shoulder sockets.
    loft(coat,bodyN,[[hips+.075,lap,.004,.076+room,.062+room,.892,1],
     [hips+.102,lap,.006,.077+room,.064+room,.947,.862],
     ...(family?[[chestY-.141,chestX,.72*chestZ+.001,.082+room,.066+room,.908,.783]]:[]),
     [chestY-.104,chestX,chestZ+.006-room,.091,.074,1,.677],
     [chestY-.072,chestX,chestZ+.012-room,.099,.079-room,1.038,.522],
     [chestY-.049,chestX,chestZ+.008-room*.67,.101,.076-room*.56,1.047,.409],
     [chestY+.002,chestX,chestZ,.103,.062,1.001,.176],
     ...(family?[[chestY+.017,chestX,chestZ,.075,.047,1.094,.087]]:[]),
     [chestY+.027,chestX,chestZ+.002,.043,.039,.969,.003],
     ...(family?[[chestY+.033,chestX,chestZ+.001,.033,.033,.927,.002],
      [chestY+.037,chestX,chestZ+.001,.024,.022,.894,.001]]:[])],14+port)
   }else{
    const offset=linen?.023:.007;
    const body=[[hips-offset,lap+.002*sin(beat),.003,.111,.086,.842,1,.0023*sin(beat)],
     [hips+.011-offset,lap,.002,.113,.086,1,.964],
     [hips+.058,lap,.003,.101,.075,.961,.764],
     [chestY-.106,chestX,chestZ+.005,.108,.077,1.02,.432],
     [chestY-.028,chestX,chestZ+.003,.121,.072,1.018,.188],
     [chestY+.004,chestX,chestZ,.108,.065,1.037,.091],
     [chestY+.026,chestX,chestZ+.002,.052,.045,1.036,.005]];
    if(linen){
     body[6][0]-=.003;body[6][5]=.79;
     body.push([chestY+.038,chestX,chestZ-.001,.044,.04,1.083,0,-.013]);
     if(family){
      body.splice(2,1,[hips+.027,lap,.006,.109,.087,.927,.847],
       [hips+.046,lap,.006,.111,.089,1.035,.798],[hips+.072,lap,.003,.104,.085,.961,.754],
       [hips+.122,lap,.39*chestZ+.004,.104,.082,.952,.623],
       [chestY-.141,chestX,.831*chestZ+.002,.105,.08,.988,.546]);
      body.splice(-2,0,[chestY+.019,chestX,chestZ,.071,.05,.953,.044]);
      // The inner facing ends below the throat so a bright top cap
      // cannot draw a line across the open collar as Noé nods.
      body.push([chestY+.017,chestX,chestZ+.002,.027,.023,.747,.001,-.018])
     }
    }
    loft(coat,port===2?10:bodyN,body,14+port)
   }
  }else if(quay?.coat){
   // A slightly longer hem and a layered wool collar, closed at the neck.
   shirt[0][0]-=.035;shirt[1][0]-=.025;
   loft(coat,bodyN,shirt,12);
   const wrap=quay.coat==='noe'?[206,192,156]:quay.coat==='mina'?[235,166,59]:[110,62,49];
   loft(wrap,bodyN,[[chestY+.012,chestX,chestZ,.063,.052,.81],
    [chestY+.028,chestX,chestZ+.007,.067,.056,1.044],
    [chestY+.037,chestX,chestZ+.004,.059,.05,.907],
    [chestY+.045,chestX,chestZ+.002,.051,.045,1.032],
    [chestY+.048,chestX,chestZ+.002,.036,.038,.754]],-1,chestTurn,-.011)
  }else loft(coat,bodyN,shirt,summer?12:1);
  if(marine&&near&&!quay?.noBag){
   const drop=.004*sin(beat*2-.75),swing=.009*sin(beat-.73);
   const strap=(shade,d,across,width)=>{
    const side=across?-d:d,arm=chestX+d*.074;
    loft(shade,4,[
     [hips+.009,lap+side*.103,.012,.011,.005,.676],
     [hips+.106,lap+side*(across?.044:.096),.072,width,.009,1],
     [chestY-.107,chestX+(across?d*.007:d*.085),chestZ+(across?.085:.069),width,.007,1.053],
     [chestY-.05,chestX+(across?d*.041:d*.079),chestZ+(across?.096:.072),width,.008,1.051],
     [chestY-.01,arm,chestZ+.055,width,.007,1.07],
     [chestY+.026,arm,chestZ-.006,width,.009,1.121]
    ]);
    loft(shade,4,[
     [hips+.035,lap+side*.094,-.058,width,.008,.772],
     [chestY-.11,chestX+(across?0:d*.083),chestZ-.085,width,.008,.931],
     [chestY-.016,arm,chestZ-.061,width,.008,1.013],
     [chestY+.026,arm,chestZ-.006,width,.009,1.075]
    ])
   };
   if(coral){
    const bag=[184,132,76],leather=[116,69,38],z=chestZ-.121+swing;
    const top=chestY-.113+drop;
    loft(bag,8,[[top-.138,lap-.055,z,.041,.038,.863,1],
     [top-.116,lap-.057,z,.056,.048,1.012,.833],
     [top-.012,lap-.057,z,.063,.053,1.04,.073],
     [top,lap-.057,z,.06,.052,.857,0],
     [top+.002,lap-.057,z,.057,.048,1.044,.01],
     [top-.018,lap-.057,z,.043,.038,.451,.033],
     [top-.034,lap-.057,z,.001,.001,.294,.251]],20,chestTurn);
    for(const d of [-1,1]){
     // Stitch into opposite edges of the moving rim. Carry the strap
     // around the shoulder until both tips are inside the garment.
     const along=d*.055,across=d*.022;
     const x0=lap-.057+along*cos(chestTurn)+across*sin(chestTurn);
     const z0=z+across*cos(chestTurn)-along*sin(chestTurn);
     loft(leather,4,[
      [top-.026,(lap-.057)*.23+.77*x0,z*.23+.77*z0,.007,.006,.796],
      [top-.003,x0,z0,.006,.005,.915],
      [top+.008,x0+(chestX-.073+d*.019-x0)*.08,z0+(chestZ-.066-z0)*.08,.006,.005,1.048],
      [chestY-.036,chestX-.073+d*.019,chestZ-.066,.005,.004,1.052],
      [chestY+.012,chestX-.081,chestZ-.032,.006,.004,1.021],
      [chestY+.02,chestX-.077,chestZ,.006,.004,1.088],
      [chestY-.019,chestX-.068,chestZ+.031,.005,.004,.894]
     ])
    }
   }else if(port===2){
    const bag=[35,33,30],z=chestZ-.108+swing*.46,top=chestY-.025+drop;
    loft(bag,6,[[top-.248,lap,z,.065,.034,.774,1],[top-.227,lap,z,.09,.052,1.002,.893],
     [top-.079,chestX,z,.092,.054,1.072,.353],
     [top-.02,chestX,z+.009,.079,.045,1.127,.138],
     [top,chestX,z+.016,.047,.021,1.054,.008]],21,chestTurn);
    for(const d of [-1,1])strap(bag,d,false,.014)
   }else if(striped){
    const leather=[124,66,35],x=lap-.099,z=-.047+swing;
    strap(leather,1,true,.009);
    loft(leather,8,[
     [hips-.059+drop,x,z,.025,.039,.81,1],
     [hips-.05+drop,x,z,.032,.051,1,.894],
     [hips+.019+drop,x,z,.031,.053,1.034,.285],
     [hips+.044+drop,x,z,.026,.045,.972,.026]
    ],22,turn)
   }
  }
  const neckX=(chestX+g.headX)*.5,base=g.headY;
  if(close&&o.sleeves&&!linen)loft(coat,marine?8:10,[
   [chestY+.015,neckX,chestZ+.005,.064,.054,.85],[chestY+.021,neckX,chestZ+.004,.062,.055,1.031],
   [chestY+.029,neckX,chestZ+.005,.049,.044,.884]],-1,chestTurn,-.012);
  const glance=.026*sin(beat-.58)+.206*sin(t*.91+key*.93);
  const headX=g.headX+.006*sin(glance),headZ=g.headZ;
  if(close)headMesh(head,g,t,key,light,portraitMap,project,triangle,faceFine,eyeX,eyeZ,featured);
  else{
   loft(skin,limbN,[[chestY,neckX,chestZ+.006,.043,.042,.72],
    [base+.062,neckX,chestZ+.013,.034,.037,.87],[base+.097,neckX,g.headZ-.003,.031,.037,.63]]);
   loft(skin,bodyN,[[base+.064,headX,headZ+.019,.026,.031,.76,38],
    [base+.09,headX,headZ+.002,.043,.057,.95,32],[base+.122,headX,headZ,.048,.059,1,24],
    [base+.161,headX,headZ-.003,.045,.052,1.06,16],[base+.179,headX,headZ-.002,.027,.039,1,14]],2,glance);
   if(near){
    const x=headX+.051*sin(glance),z=headZ+.053*cos(glance);
    loft(skin,4,[[base+.093,x,z,.008,.008,.8],[base+.105,x,z,.012,.014,1],
     [base+.133,x,z,.004,.003,.94]],0,glance)
   }
   const long=o.long&&a.id!==22,back=base+(long?-.031:.081);
   const wind=.013*sin(beat-.57),curl=long?wind:0;
   loft(hair,bodyN,[[back,headX+curl,headZ-(long?.084:.047),long?.042:.03,.021,.83],
    [base+.107,headX,headZ-.043,.048,.031,.87],
    [base+.131,headX,headZ-.037,.054,.043,1],[base+.157,headX,headZ-.013,.056,.065,1.04],
    [base+.184,headX,headZ-.006,.044,.052,1.12],[base+.195,headX,headZ-.006,.008,.012,1.14]],0,glance);
   if(near&&(a.id===9||a.id===21||a.id===22)){
    const rise=a.id===22?.06:0,cap=base+.102+rise,z=headZ-.073+.41*rise;
    loft(hair,limbN,[[cap,headX,z,.017,.018,.89],[cap+.032,headX,z,.032,.033,1.05],
      [cap+.061,headX,z,.014,.013,1.16]])
   }
  }
  if(o.hat){
   const mat=a.id===6?hair:a.id===12?coat:[210,170,104];
   loft(mat,bodyN,[[base+.162,headX,headZ,.094,.095,.78],[base+.169,headX,headZ,.096,.097,1.1],
    [base+.172,headX,headZ,.06,.062,.84],[base+.209,headX,headZ,.053,.056,1.04],
    [base+.214,headX,headZ,.003,.003,1.16]])
  }
 }
 // Ground the moving feet and cast one softened silhouette on the road.
 // A shared coverage mask prevents overlapping limbs darkening a joint twice.
 // u/v are the horizontal light direction in the walker's own coordinates.
 function footprint(g,dress,u,v,length){
  const w=24,h=48,data=new Uint32Array(w*h),depth=length+.76;
  function at(x,y,z){return [.38-v*x+u*z,.38-u*x-v*z+y*length]}
  function mark(a,b,r){
   const dx=b[0]-a[0],dy=b[1]-a[1],inv=1/max(.000001,dx*dx+dy*dy);
   const sx=.76/w,sy=depth/h,p=max(sx,sy)*.69,edge=r+p;
   const x0=max(0,floor((min(a[0],b[0])-edge)/sx)),y0=max(0,floor((min(a[1],b[1])-edge)/sy));
   const x1=min(w-1,floor((max(a[0],b[0])+edge)/sx)),y1=min(h-1,floor((max(a[1],b[1])+edge)/sy));
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const ax=(x+.5)*sx-a[0],ay=(y+.5)*sy-a[1],f=min(1,max(0,(ax*dx+ay*dy)*inv));
    const d=(ax-f*dx)**2+(ay-f*dy)**2;
    if(d>edge*edge)continue;
    const q=(h-1-y)*w+x,m=min(255,(edge-sqrt(d))*127/p);
    if((data[q]>>>24)<m)data[q]=m<<24
   }
  }
  const {sway,hips,chestX,chestY,chestZ,headX,headY,headZ}=g,hip=at(sway,hips,0);
  mark(hip,at(chestX,chestY-.039,chestZ),.096);
  mark(at(chestX,chestY,chestZ),at(headX,headY+.137,headZ),.055);
  if(dress.gown||dress.dress)mark(hip,at(sway,dress.gown?.104:.304,.024),dress.gown?.134:.107);
  for(const leg of g.legs){
   const {x,y,z,kneeF,kneeY,kneeX,hipX,hipY,hipF}=leg;
   const knee=at(kneeX,kneeY,kneeF),ankle=at(x,y,z);
   if(!dress.gown){
    mark(at(leg.heelX,leg.heelY+.02,leg.heelZ),at(leg.toeX,leg.toeY+.017,leg.toeZ),.03);
    mark(ankle,knee,.029);mark(knee,at(hipX,hipY,hipF),.043)
   }
   const elbow=at(leg.ex,leg.ey,leg.ez);
   mark(elbow,at(leg.armX,leg.armY,leg.armZ),.035);
   mark(elbow,at(leg.wx,leg.wy-.061,leg.wz+leg.curl),.025)
  }
  return [{w,h,data}]
 }
 return {frame,pose,draw,banks,block,lane,progress,gait,profile,figure,footprint,waterfront,headMount,armFabric:(sleeve,fine)=>material(sleeve?10:9,fine)}
})();
