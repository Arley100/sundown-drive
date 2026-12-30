'use strict';
// Canter · the exterior 1895 mount. Metres, +Y up, +Z forward. The game
// supplies motion, terrain transform, camera and the ordinary z-buffer.
// Every pose can be sampled independently, including a reversed replay.
const Canter=(()=>{
 const {sin,cos,sqrt,hypot,min,max,abs,PI}=Math, tau=PI*2;
 const clamp=(v,a=0,b=1)=>max(a,min(b,v)), frac=t=>t-Math.floor(t);
 const mix=(a,b,u)=>a+(b-a)*u;
 const ramp=(x,a=0,b=1)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const add=(p,d,t=1)=>[p[0]+d[0]*t,p[1]+d[1]*t,p[2]+d[2]*t];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const unit=a=>{const r=1/(sqrt(dot(a,a))||1);return [a[0]*r,a[1]*r,a[2]*r]};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const offset=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
 const sides=[-1,1];

 // Two-link motion solved in the sagittal plane. Carpus folds forward,
 // hock backward. A slightly yielding end range avoids a popping knee.
 function joint(a,b,top,bottom,side,straight=0){
  const y=b[1]-a[1],z=b[2]-a[2],len=hypot(y,z)||.001;
  const ratio=clamp(.5+(top*top-bottom*bottom)/(2*len*len),.11,.89);
  const room=top*top-ratio*ratio*len*len;
  const bend=side*sqrt((room+sqrt(room*room+mix(.000149,.000004,straight)))*.5)/len;
  return [mix(a[0],b[0],ratio),a[1]+y*ratio+z*bend,a[2]+z*ratio-y*bend]
 }

 // Bone origins, sole trajectory, independent head carriage and rider.
 // Use the sound team's shared footfall table as the contact reference.
 function pose(s,time=s.time||0){
  const speed=max(0,s.speed||0),stride=s.stride||0,a=tau*frac(stride);
  const lead=s.lead<0?-1:1,mode=s.gaitMode||0,effort=clamp(s.effort??speed/57);
  const walk=ramp(speed,.6,2.7),race=ramp(speed,14,36),trot=ramp(speed,7,10)*(1-ramp(speed,15,19));
  const air=max(0,s.air||0),kick=clamp(s.kick||0),post=kick?(1-kick)/3.4:0;
  const fall=kick?1:clamp(.5-(s.vy||0)/(8.8+min(2.8,speed*.108)));
  // The stride clock freezes during the leap. Keep the landing pose as
  // the ground comes up, then absorb the impact over the next 55 ms.
  const jump=air>0?max(ramp(s.airTime||0,0,.166),fall>=.5?1:ramp(air,.025,.779)):0;
  const touch=kick?ramp(post,0,.055)*(1-ramp(post,.055,.266)):0;
  const load=kick?1-ramp(post,.038,.221):jump;
  const run=walk*(1-load),turn=clamp(.62*(s.turnRate||0)+.31*(s.follow||0),-1,1);
  const leadAge=s.leadAt>=0?stride-s.leadAt:1;
  const leading=lead*(2*ramp(leadAge,0,.355)-1);
  const easeAtRest=.005*sin(time*1.84),sway=run*leading*(.02-.011*race)*sin(a+.8);
  const roll=.095*turn-.021*run*leading*sin(a-.4);
  const rhythm=mix(sin(a*2-1.21),-cos(a*2-1.57),trot);
  const cycle=mix(rhythm,cos(a+.88)-.13*cos(2*a-.31),race);
  const height=easeAtRest+run*(.025+.047*effort+.012*trot)*cycle-.096*touch;
  const tilt=run*(.01*sin(a+.87)+race*.061*sin(a-.11))+load*(s.front||0)*1.25-.043*touch;
  const ct=cos(tilt),st=sin(tilt),cr=cos(roll),sr=sin(roll);
  const base=(x,y,z)=>{
   const h=y-1.18,up=h*ct+z*st;
   return [sway+x*cr+up*sr,1.18+height+up*cr-x*sr,z*ct-h*st]
  };
  const metres=clamp(speed/(3.6*max(.35,s.strideRate||1)),.6,7.3);
  const duty=clamp((.89+.31*effort+.099*race)/metres,.174,.63);
  // Entering or leaving gallop moves the footfall table during stance.
  // Estimate the speed lag from Arcade.cadence's two slopes about 32 km/h.
  // The slope of the existing smoothstep is zero at both ends. Bound the
  // response when the rider switches between sprint and braking. No history
  // is kept, so seeking and sparse captures use the same planted position.
  const band=1.72,gap=speed-32,target=1.875+gap*(gap<0?.023:.018);
  const lag=(target-(s.strideRate||target))/.021;
  // Last Light caps speed after cadence, so its lag can be unrelated to acceleration.
  const tracking=!s.lastLight&&abs(gap)<band&&abs(lag)>1e-4&&abs(lag)<2?
   .75/band*(1-(gap/band)**2)*(1-ramp(abs(gap),.75*band,band))*lag/(1+2*lag*lag)*
   (1-ramp(abs(lag),1.4,2))*ramp(leadAge,.65,1):0;
  const parts=[];
  for(const front of [0,1])for(const side of sides){
   const onset=(k,d)=>footfalls[k].find(([_,dir,f])=>dir===side*d&&f===front)[0];
   const at=mode?onset(mode,lead):0;
   // Follow the short arc between gait tables, including across phase 1.
   // On a flying change, the new lead takes over one limb at a time.
   const continuous=(a,b,t)=>a+(frac(b-a+.5)-.5)*t;
   function beat(d){
    for(const [k,v,len] of [[1,9,1.43],[2,17,1.64],[3,32,band]]){
     if(abs(speed-v)<len)return continuous(onset(k,d),onset(k+1,d),ramp(speed,v-len,v+len))
    }
    return mode?onset(mode,d):0
   }
   let to=beat(lead);
   if(leadAge<1){
    const from=beat(-lead),delta=frac(to-from+.5)-.5;
    to=continuous(from,to,ramp(leadAge,0,.178+1.43*abs(delta)))
   }
   const phase=frac(stride-to+1e-9),direction=side*leading;
   const push=min(1,phase/duty),v=clamp((phase-duty)/(1-duty)),swing=sin(PI*v);
   const span=metres*duty,stepDir=s.reverse?-1:1;
   const reach=.025+.071*race*direction;
   const sweep=(.5-push+ramp(v)-(.128+.085*race)*sin(tau*v))*span;
   let correction=0;
   if(tracking){
    const from=onset(3,lead),next=onset(4,lead);
    // Use a point close to mid-stance and ease the extra reach back out
    // in swing. Do not retime the contact, lift, sound or shared stride.
    const offset=frac(phase-.5*duty+.5)-.5+.3*(to-continuous(from,next,.5));
    const response=.7+.2*gap*lag+12*offset/max(1.5,s.strideRate);
    correction=stepDir*metres*(from-next)*tracking*response*(1-ramp(min(v,1-v),.02,.32))
   }
   let advance=sweep*stepDir+reach+correction;
   // At gallop the leading knee climbs while the toe is still swept
   // back. Return it forward just before weight transfers to the foreleg.
   const extend=sin(PI*clamp((v-.48)/.52))**3*race;
   const pushOff=sin(PI*clamp(v/.41))**3*race;
   advance+=(front?.506:.012)*extend+(front?.219:-.237)*pushOff;
   advance-=front?.084*race*swing:0;
   const rest=front?.585:-.658,restStance=front?.047:-.071;
   let dz=mix(restStance*side,advance,walk);
   const room=ramp(v,0,.204)*(1-ramp(v,.665,.99));
   const drift=room*race*(front?-.047*ramp(-dz,.05,.42):.114*ramp(dz,-.15,.42));
   const clearance=front?.091+.358*race+.111*trot:.084+.278*race+.143*trot;
   const lift=clearance*swing**1.52*(1+(front?.31:-.25)*cos(PI*v));
   let y=.057+walk*lift+(front?.176*extend:.073*pushOff);
   let angle=walk*swing*((front?-.72:-.95)-.41*cos(PI*v))+(front?.73*extend:0);
   // Flight: tuck the forearms and trail the hinds. At descent use
   // the same left/right impact pair as sound.ride, 60 ms apart. Each
   // supporting shoe tracks the moving road until the game clock resumes.
   const brace=ramp(fall,.548,.934),tuck=ramp(fall,.09,.625);
   const second=side>0,delay=second?.06:0;
   const age=max(0,post-delay),next=ramp(post,0,.06);
   const approach=.422+.126*race+(second?.094*next:-.026);
   const strideOnLanding=min(1.24,age*speed/3.6);
   const gathered=front?mix(-.117-.07*tuck+direction*.083,approach-strideOnLanding,brace)
    :-.723+.565*tuck+direction*.083-.144*brace;
   const fold=front?.483*(1-brace)+(second?.098*(1-next)*brace:0)+.193*ramp(age,.072,.162)
    :.291*(.29+.71*tuck)-.102*ramp(post,0,.154);
   const settle=kick?1-ramp(post,front?.051+.68*delay:.037,front?.159+.67*delay:.155):jump;
   dz=mix(dz,gathered,settle);
   y=mix(y,.057+fold,settle);
   angle=mix(angle,front?-.91*(1-brace)-.49*ramp(age,.076,.173):-.91+.52*ramp(post,0,.157),settle);

   // The toe must clear the road even when it rotates towards the dirt.
   y=max(y,.057*cos(angle)-.009*sin(angle)+.078*abs(sin(angle))+.063*swing*walk*(1-settle));
   // A landing is independent of the gait phase at take-off. Keep a
   // passing hind shoe outside its fore partner during the rejoin.
   const passing=kick?ramp(post,.052,.097)*(1-ramp(post,.169,.238))*ramp((front?-dz:dz),.16,.47)*ramp(y,.063,.154):0;
   const x=side*((front?.163:.207)+passing*(front?-.026:.083))+(side*drift+sway*.16*swing)*(1-settle);
   const foot=[x,y,rest+dz],back=.058+.012*walk;
   const ankle=offset(foot,0,.136*cos(angle)-back*sin(angle),-.136*sin(angle)-back*cos(angle));
   const rootZ=front?.691:-.616;
   const root=base(side*(front?.197:.21),front?1.275:1.32,rootZ+dz*.119);
   const upper=base(side*(front?.196:.229),front?.964:.951,
    (front?.481:-.41)+clamp(dz*(front?.42:.49),-.251,.273)+load*(front?.213*(1-brace):.084));

   // The blade glides as the fetlock reaches. Keep the cannon length
   // stable under load, including the extended phase just before contact.
   const length=hypot(ankle[1]-upper[1],ankle[2]-upper[2]);
   const straight=front?mix(1-ramp(swing*walk,.06,.532),brace*(1-ramp(age,.052,.146)),settle):0;
   const target=front?mix(min(length,.779),.787,straight):min(length,.871);
   const reachRatio=1-target/max(.08,length);
   upper[1]+=reachRatio*(ankle[1]-upper[1]);
   upper[2]+=reachRatio*(ankle[2]-upper[2]);
   const knee=joint(upper,ankle,front?.443:.516,front?.343:.367,front?1:-1,straight);
   knee[0]+=side*(.006+.013*swing*walk*(1-settle));
   // The spot of ground struck at onset keeps moving back at road
   // speed while the leg recovers. It never follows a lifted hoof.
   const strike=rest+reach+stepDir*metres*(.5*duty-phase)+correction;
   parts.push({front,side,at,phase,duty,root,upper,knee,ankle,foot,angle,strike})
  }
  const nod=run*mix(.039*cos(2*a+.31),.063*sin(a-.47),race)+.012*sin(time*1.78)-.066*touch;
  const poll=base(.174*turn+run*.016*sin(a-.55)+.012*sin(time*.89),
    1.985-.16*effort+nod-.11*load,1.131+.202*effort+run*.062*sin(a-1.09)+.082*load);
  const bend=.547+.188*effort+.11*load+.06*sin(time*.92)+run*.046*cos(a-.12)+tilt;
  const cb=cos(bend),sb=sin(bend),head=.224*turn+.034*sin(time*1.33);
  const ch=cos(head),sh=sin(head);
  const face=(x,y,z)=>{
   const f=y*cb+z*sb;
   return offset(poll,x*ch+f*sh,y*sb-z*cb,f*ch-x*sh)
  };
  // The heels follow the horse. The seat, back and head settle a little
  // later. Let the rider post in trot and fold with the mount in flight.
  const spring=run*(.009*sin(2*a-.81)+trot*.044*sin(2*a-.54)+race*.016*sin(a-.88));
  const press=clamp(effort+.43*load+.17*touch);
  const seat=base(.042*turn,1.644+.093*press+spring-.31*height,.008+.056*press+.016*run*cos(a-.62));
  const crouch=.135+.824*press+.091*load+run*(.037*sin(a-.75)+.057*race*sin(a+.58))+.017*sin(time*1.5);
  const shoulder=offset(seat,.072*turn+run*.014*sin(a+.56),.509*cos(crouch),.509*sin(crouch));
  const cap=offset(shoulder,.011*turn,.182-.027*press+.009*sin(time*2)-.23*height,.042+.088*press);

  return {base,parts,run,walk,race,turn,load,height,tilt,roll,air,jump,touch,lead,
   stride,a,mode,effort,cycle,poll,face,seat,shoulder,cap,crouch,press}
 }

 // Weight in the stirrups follows the same beat as the rider's seat.
 // Solve the knees from the hip and ankle instead of locking both boots
 // to the barrel. With the shoe weighted, the heel sinks under the toe.
 function ridingLeg(m,d){
  const {base,seat,run,race,a,press,load,touch,turn}=m;
  const bounce=run*mix(cos(2*a-.41),sin(a-.79),race);
  const weight=clamp(.39+.24*press+.28*bounce+.35*touch-.12*load);
  const hip=offset(seat,.105*d,-.013,.013*d*turn);
  const ankle=base(.374*d,.944+.096*press+.025*load-.023*bounce,
   .029+.098*press+.038*load-.024*run*sin(a-.24)+.019*d*turn);
  // Project the two 3D bone lengths into the side plane after bracing
  // the knee against the pad. A banked turn cannot stretch the thigh.
  const outside=base(.346*d,1.36,0)[0]+.007*d*weight;
  const thigh=sqrt(max(.04,.486**2-(outside-hip[0])**2));
  const shin=sqrt(max(.04,.505**2-(outside-ankle[0])**2));
  const knee=joint(hip,ankle,thigh,shin,1,1);
  knee[0]=outside;
  const toe=offset(ankle,.026*d,-.044+.032*weight,.165);
  const heel=offset(ankle,.006*d,-.048-.037*weight,-.052);
  const foot=offset(ankle,.007*d,-.037,.052);
  return {hip,knee,ankle,foot,toe,heel}
 }

 // Short traces on loose ground. Read the existing 60 Hz gait and
 // landing clocks so scrubbing across a jump produces the same dust.
 function hoofDust(s,m,emit){
  const rate=s.strideRate||0,energy=ramp(s.speed,8,32);
  if(!energy||!rate||s.reverse)return;
  const post=s.kick?(1-s.kick)/3.4:1;
  for(const {phase,front,side,strike} of m.parts){
   const x=side*(front?.163:.207);
   const age=phase/rate+(s.air>0?s.airTime||0:0);
   const draw=(t,z,gain)=>{
    const u=t/.28;
    if(u<=0||u>=1||gain<=0)return;
    const opacity=energy*gain*ramp(u,0,.09)*(1-ramp(u,.12,1));
    emit(x+side*u*.096,z-u*.13,u,opacity)
   };
   if(s.kick&&front){
    const t=post-(side>0?.06:0);
    const spot=.585+.422+.126*m.race+(side>0?.094:-.026);
    draw(t,spot-t*s.speed/3.6,.89)
   }
   draw(age,strike,ramp(post,.135,.28)*(front?.41:.63))
  }
 }

 // A single connected skin around the moving pelvis, shoulders and neck.
 // Remove five patches from the rib cage. Stitch the leg and neck rings
 // to those open perimeters. Subdivision smooths the transition through
 // each root without leaving hard intersections between individual limbs.
 const barrel=[
  [-1.014,1.252,.041,.061],[-.982,1.246,.166,.182],[-.905,1.234,.276,.292],
  [-.784,1.212,.337,.349],[-.621,1.196,.36,.378],[-.428,1.174,.326,.357],
  [-.282,1.166,.312,.343],[-.105,1.154,.331,.36],[.101,1.157,.344,.376],
  [.28,1.18,.34,.397],[.42,1.219,.316,.409],[.546,1.24,.309,.408],
  [.68,1.197,.296,.339],[.792,1.117,.251,.172],[.846,1.117,.121,.097],
  [.864,1.114,.039,.034]
 ];
 const joins=[[2,7,14],[2,13,14],[9,7,14],[9,13,14],[9,2,7]];
 function topology(){
  const quads=[],edges=[],faces=[],keys=new Map(),around=[];
  const bands=barrel.length;
  const part=(z,t)=>16*z+(t%16);
  let count=16*bands;
  faces.push(circle(16).map((_,i)=>part(0,15-i)),
             circle(16).map((_,i)=>part(bands-1,i)));
  for(let z=0;z<bands-1;z++)for(let j=0;j<16;j++){
   if(joins.some(([a,b])=>z>=a&&z<a+4&&(j+16-b)%16<4))continue;
   faces.push([part(z,j),part(z,j+1),part(z+1,j+1),part(z+1,j)])
  }
  for(const [z,j,rings] of joins){
   let from=[];
   for(let i=0;i<4;i++)from.push(part(z,j+i));
   for(let i=0;i<4;i++)from.push(part(z+i,j+4));
   for(let i=0;i<4;i++)from.push(part(z+4,j+4-i));
   for(let i=0;i<4;i++)from.push(part(z+4-i,j));
   for(let i=0;i<rings;i++){
    const to=circle(16).map(()=>count++);
    for(let q=0;q<16;q++){
     const k=(q+1)%16;
     faces.push([from[q],from[k],to[k],to[q]])
    }
    from=to
   }
   faces.push(from)
  }
  const edgeOf=faces.map((f,j)=>f.map((a,i)=>{
   const b=f[(i+1)%f.length],key=min(a,b)*count+max(a,b);
   let e=keys.get(key);
   if(e==null){
    e=edges.length;edges.push([a,b,j]);keys.set(key,e)
   }else edges[e].push(j);
   if(!around[a])around[a]=[];
   around[a].push([b,j]);
   return count+e
  }));
  const mid=count+edges.length;
  faces.forEach((f,j)=>f.forEach((a,i)=>{
   quads.push([a,edgeOf[j][i],mid+j,edgeOf[j][(i+f.length-1)%f.length]])
  }));
  return {quads,edges,faces,around,count,mid}
 }
 let cage;
 function average(points,indices){
  let x=0,y=0,z=0,w=0;
  for(let i=0;i<indices.length;i++){
   const p=points[indices[i]];x+=p[0];y+=p[1];z+=p[2];w+=p[3]||0
  }
  const k=1/indices.length;return [x*k,y*k,z*k,w*k]
 }
 function smoothSkin(points,high){
  if(!cage)cage=topology();
  const {quads,faces,edges,around,count,mid}=cage;
  const p=high?new Array(mid+faces.length):points;
  if(high){
   for(let j=0;j<faces.length;j++)p[mid+j]=average(points,faces[j]);
   for(let j=0;j<edges.length;j++){
    const [i,k,a,b]=edges[j],u=points[i],v=points[k],s=p[mid+a],t=p[mid+b];
    p[count+j]=[(u[0]+v[0]+s[0]+t[0])*.25,(u[1]+v[1]+s[1]+t[1])*.25,(u[2]+v[2]+s[2]+t[2])*.25,((u[3]||0)+(v[3]||0)+s[3]+t[3])*.25]
   }
   for(let j=0;j<count;j++){
    const links=around[j];
    if(!links)continue;
    const n=links.length,k=1/(n*n),a=points[j],r=1-2/n;
    let x=0,y=0,z=0;
    for(let i=0;i<n;i++){
     const edge=links[i],b=points[edge[0]],q=p[mid+edge[1]];
     x+=b[0]+q[0];y+=b[1]+q[1];z+=b[2]+q[2]
    }
    p[j]=[x*k+a[0]*r,y*k+a[1]*r,z*k+a[2]*r,a[3]||0]
   }
  }
  const normals=new Float64Array(3*p.length),polys=high?quads:faces;
  for(let i=0;i<polys.length;i++){
   const f=polys[i],a=p[f[0]],b=p[f[1]],c=p[f[2]],d=p[f[3]];
   const ax=c[0]-a[0],ay=c[1]-a[1],az=c[2]-a[2];
   const bx=d[0]-b[0],by=d[1]-b[1],bz=d[2]-b[2];
   const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
   for(let j=0;j<f.length;j++){
    const k=3*f[j];
    normals[k]+=x;normals[k+1]+=y;normals[k+2]+=z
   }
  }
  return {p,polys,normals}
 }
 function skinCage(m,time,neck,detail){
  const {base,parts,effort}=m,ring=circle(16),points=[];
  const breath=.009*sin(time*2.11);
  for(const [z,y,w,h] of barrel)for(const [c,d] of ring){
   const ribs=clamp(1-abs(z)*2.7),breathe=breath*ribs*(1-.51*effort);
   points.push(base(c*(w+breathe)*(1+.043*d),y+h*d,z))
  }
  for(const {upper,knee,ankle,foot,side,front} of parts){
   const shift=front?upper[2]-.481:upper[2]+.41;
   const shallow=front?base(.171*side,1.203,.593+.31*shift):base(.19*side,1.149,-.608+.29*shift);
   const groove=front?base(.185*side,1.074,.562+.74*shift):base(.195*side,1.042,-.527+.698*shift);
   if(front){
    groove[1]=max(groove[1],upper[1]+.081);
    shallow[1]=max(shallow[1],groove[1]+.092)
   }
   const sock=(front&&side===-1)||(!front&&side===1);
   const path=[
    [shallow,front?.147:.162,front?.196:.269,front?.155:.18,0],
    [groove,front?.143:.166,front?.162:.264,front?.091:.127,.02],
    [upper,front?.108:.128,front?.129:.164,.031,.091],
    [blend(upper,knee,.23),front?.087:.104,front?.098:.127,.008,.15],
    [blend(upper,knee,.5),.062,front?.071:.093,0,.24],
    [blend(upper,knee,.815),.038,.052,0,.34],
    [blend(upper,knee,.963),.059,.07,0,.41],
    [knee,.059,front?.061:.075,0,.43],
    [blend(knee,ankle,.137),.044,.057,0,.5],
    [blend(knee,ankle,.417),.033,.048,0,.64],
    [blend(knee,ankle,.821),.032,.042,0,.75],
    [ankle,.061,.062,0,.826],
    [blend(ankle,foot,.511),.038,.043,0,.933],
    [foot,.052,.062,0,1]
   ];
   for(let k=0;k<path.length;k++){
    const [q,w,h,r,tone]=path[k],bone=unit(sub(path[min(k+1,path.length-1)][0],path[max(0,k-1)][0]));
    const rotation=ramp(k,1,3.8);
    const dy=mix(0,bone[2],rotation),dz=mix(1,-bone[1],rotation);
    for(let j=0;j<16;j++){
     const [u,v]=ring[(j+10)%16];
     const p=offset(q,u*w,u*r*side+v*dy*h,v*dz*h);p.push(sock?tone:-tone);
     points.push(p)
    }
   }
  }
  for(let i=1;i<neck.length;i++){
   const [q,w,f]=neck[i];
   for(let j=0;j<16;j++){
    const [u,v]=ring[(j+2)%16];
    points.push(add(offset(q,u*w,0,0),f,v))
   }
  }
  return smoothSkin(points,detail)
 }

 // Local Z runs from the poll to the nose. Fit the leather, markings,
 // eyelids and alar rims to the same changing cross-section as the jaw.
 const skull=[
  [-.088,.008,.013,.016],[-.051,-.006,.078,.083],[.012,-.008,.102,.098],
  [.095,-.017,.115,.132],[.165,-.022,.128,.156],[.235,-.036,.131,.166],
  [.295,-.033,.119,.151],[.354,-.013,.098,.122],[.405,-.003,.086,.105],
  [.47,.004,.082,.098],[.528,.005,.094,.108],[.573,.012,.099,.107],
  [.605,.014,.092,.099],[.628,.022,.075,.081],[.648,.034,.051,.065],
  [.661,.041,.022,.034],[.665,.043,.006,.009]
 ];
 function crossSection(rows,z){
  let i=0;
  while(i<rows.length-2&&rows[i+1][0]<z)i++;
  const a=rows[i],b=rows[i+1],t=clamp((z-a[0])/(b[0]-a[0]));
  return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)]
 }
 function features(m,time){
  const blink=frac((time+.672)/4.83);
  const opening=1-.96*(1-m.load)*ramp(blink,0,.014)*(1-ramp(blink,.017,.042));
  const puff=mix(.5+.5*sin(time*2.11),.5+.5*cos(m.a+.41),m.run);
  const cheek=(d,y,z,lift=0)=>{
   const [centre,w,h]=crossSection(skull,z);
   return m.face(d*(lift+w*sqrt(max(0,1-((y-centre)/h)**2))),y,z)
  };
  const bridge=(x,z,lift=0)=>{
   const [centre,w,h]=crossSection(skull,z);
   return m.face(x,centre+lift+h*sqrt(max(0,1-(x/w)**2)),z)
  };
  const lids=u=>{
   const arc=1-u*u,y=.045+.013*u-.009*arc;
   return [y,y+.029*opening*arc,.177+.026*u]
  };
  return {cheek,bridge,lids,opening,puff}
 }

 // Base sRGB swatches and lobe strengths. Keep the leather, hair, brass
 // and silks distinct as the sunset turns into the night palette.
 const chestnut=[123,60,35,.34],burnish=[141,75,41,.41],shade=[88,41,30,.28];
 const muzzle=[68,52,49,.11],black=[19,13,20,.17],hair=[49,26,25,.61],cord=[75,36,26,.42];
 const bridle=[68,36,29,.37],hide=[97,49,30,.38],saddle=[63,32,27,.46],brass=[231,157,69,1.09];
 const gold=[239,165,36,.52],lemon=[255,218,103,.38],boot=[38,29,35,.6],silk=[21,91,96,.52];
 const velvet=[16,54,65,.29],ivory=[184,166,143,.16],skin=[160,91,62,.21],rouge=[111,49,42,.12];
 const sole=[53,40,40,.34],bone=[198,165,128,.15],white=[246,226,188,.17];
 const yAxis=[0,1,0],zAxis=[0,0,1],xAxis=[1,0,0];
 const rings=new Map();
 function circle(n){
  if(!rings.has(n))rings.set(n,Array.from({length:n},(_,i)=>[cos(i*tau/n),sin(i*tau/n)]));
  return rings.get(n)
 }

 // Camera-independent proxy for a ground shadow. Never use the shaded
 // mesh for this: its far side is culled, and its vertices are projected
 // and clipped in place. Supply a closed sole even when the leg is raised.
 function shadowCage(m,tailAt){
  const {base,parts,face,poll,seat,shoulder,cap,press}=m,polys=[];
  function hull(rows,n=4,capEnd=false){
   const ring=circle(n);
   let prev;
   for(let i=0;i<rows.length;i++){
    const [p,w,h=w]=rows[i];
    const T=unit(sub(rows[min(i+1,rows.length-1)][0],rows[max(0,i-1)][0]));
    const B=unit(cross(T,xAxis)),A=cross(B,T);
    const row=ring.map(([u,v])=>add(add(p,A,w*u),B,h*v));
    if(prev)for(let j=0;j<n;j++){
     const k=(j+1)%n;polys.push([prev[j],prev[k],row[k],row[j]])
    }
    prev=row
   }
   if(capEnd)polys.push(prev)
  }
  hull([[base(0,1.22,-1.008),.095,.107],[base(0,1.213,-.72),.376,.397],
   [base(0,1.16,.042),.406,.419],[base(0,1.214,.525),.354,.437],
   [base(0,1.098,.847),.119,.175]],6);
  hull([[base(0,1.311,.561),.277,.325],[blend(base(0,1.30,.515),poll,.51),.191,.27],[poll,.116,.129]]);
  hull([[face(0,-.016,-.051),.074,.099],[face(0,-.023,.202),.143,.163],
   [face(0,.021,.63),.099,.103]],4,true);
  for(const d of sides){
   polys.push([face(.052*d,0,.014),face(.102*d,.028,-.047),offset(poll,.127*d,.183,.01)]);
   const {knee,heel,toe}=ridingLeg(m,d);
   polys.push([seat,knee,toe,heel]);
   const hand=base(d*.188,1.733,.491+.331*press);
   const arm=offset(shoulder,d*.166,-.03);
   const elbow=joint(arm,hand,.288,.297,-1);
   polys.push([arm,hand,offset(elbow,0,-.058),offset(arm,0,-.088,-.047)])
  }
  for(const {root,upper,knee,ankle,foot,angle} of parts){
   const sole=offset(foot,0,-.053*cos(angle),.053*sin(angle));
   hull([[root,.169,.237],[upper,.112,.151],[knee,.066,.071],
    [ankle,.054,.063],[sole,.064,.084]],4,true)
  }
  hull([[seat,.198,.149],[shoulder,.216,.138],[offset(cap,0,-.091),.084,.099],
   [offset(cap,0,.043),.13,.147],[offset(cap,0,.14),.044,.061]],4,true);
  hull([[tailAt(0,0),.077],[tailAt(.241,0),.115],[tailAt(.54,0),.134],
   [tailAt(.774,0),.098],[tailAt(1,0),.015]]);
  return polys
 }

 // Rotate the world shadow into the horse frame once. Both paint and
 // ground projection then use the same sun, regardless of the camera.
 // Dark plates have no sun. Use a broad blue fill fixed to the street.
 function keyLight(yaw,night,castX,castZ){
  const x=night?-.79:castX??1.64,z=night?-.43:castZ??-.86;
  const c=cos(yaw),b=sin(yaw),dx=x*c-z*b,dz=x*b+z*c;
  return {dx,dz,dir:unit([-dx,1,-dz])}
 }
 function draw(s,{P,vert,mesh,beam,eye,shadow,night=false,sun=[1.32,1.09,.87],
  castX,castZ,detail=true,time=s.time||0}){
  const model=pose(s,time);
  const {base,parts,run,turn,a,effort,poll,face,seat,shoulder,cap,crouch,press,load,touch}=model;
  const light=keyLight(s.yaw||0,night,castX,castZ),sunDir=light.dir;
  if(shadow)shadow(shadowCage(model,tailAt),light,model);
  // Cheap per-vertex half-vector specular. The warm grazing light separates
  // the chestnut from the dusty road. The sky fills the ear and neck edges.
  function paint(p,n,m){
   const ex=eye[0]-p[0],ey=eye[1]-p[1],ez=eye[2]-p[2],ev=1/(sqrt(ex*ex+ey*ey+ez*ez)||1);
   const nv=clamp((n[0]*ex+n[1]*ey+n[2]*ez)*ev);
   const nl=dot(n,sunDir),lv=(sunDir[0]*ex+sunDir[1]*ey+sunDir[2]*ez)*ev;
   const half=max(0,nl+nv),nh2=clamp(half*half/max(.001,2+2*lv));
   const nh4=nh2*nh2,nh8=nh4*nh4,nh16=nh8*nh8;
   const sunLit=max(0,.15+.85*nl),up=.5+.5*n[1],flank=max(0,-n[0]*sunDir[0]-.27*n[2]);
   const amb=(night?.273:.458)+up*(night?.255:.386)+flank*.114;
   const bounce=max(0,-n[1])*.088;
   const glint=(night?1.1:1)*m[3]*(41*nh16+36*nh8+37*nh16*nh16*nh16);
   const grazing=1-nv,edge=grazing*grazing*grazing;
   const rim=edge*max(0,nl+.63);
   const halo=edge*(.23+.77*up);
   const illum=clamp(p[1]*2,.62,1);
   return [
    min(255,illum*((amb+bounce+.54*sun[0]*sunLit)*m[0]+glint*1.07+rim*(night?57:101)+halo*19+4)),
    min(255,illum*((amb+bounce*.46+.51*sun[1]*sunLit)*m[1]+glint*.83+rim*(night?82:57)+halo*24+3)),
    min(255,illum*((amb*(night?1.41:1.09)+.56*sun[2]*sunLit)*m[2]+glint*.66+rim*(night?121:23)+halo*36+4))
   ]
  }
  function project(p){return P(p[0],p[1],p[2])}
  // night.mesh clips and projects immediately, mutating its input. Keep
  // the source rails intact and reuse four scratch vertices across quads.
  const scratch=Array.from({length:4},()=>[0,0,0,0,0,0,0,0]);
  function copyVertex(p,q){
   q[0]=p[0];q[1]=p[1];q[2]=p[2];q[3]=p[3];q[4]=p[4];q[5]=p[5];q[6]=p[6]??0;q[7]=p[7]??0
  }
  function quad(a,b,c,d){
   copyVertex(a,scratch[0]);copyVertex(b,scratch[1]);copyVertex(c,scratch[2]);copyVertex(d,scratch[3]);
   mesh(scratch)
  }
  // Closed rings sampled along a swept centreline. The normal follows both
  // the animal's changing girth and the loaded muscles.
  function loft(rows,material,n=10,adjust=null){
   const end=rows.length-1,circ=circle(n),samples=[];
   let closeStart=false,closeEnd=false;
   for(let i=0;i<=end;i++){
    const [p,u,v=u,normal]=rows[i];
    const T=normal||unit(sub(rows[min(i+1,end)][0],rows[max(0,i-1)][0]));
    const B=unit(cross(T,abs(T[0])>.976?yAxis:xAxis)),A=cross(B,T);
    const ring=[];
    for(let j=0;j<n;j++){
     const U=circ[j][0],V=circ[j][1],r=U*u,q=V*v;
     const k=[p[0]+A[0]*r+B[0]*q,p[1]+A[1]*r+B[1]*q,p[2]+A[2]*r+B[2]*q,0,0,0,0];
     if(adjust)adjust(k,i,U,V);
     ring.push(k)
    }
    samples.push(ring);
    if(i===0&&min(u,v)>.002)closeStart=dot(T,sub(eye,p))<0;
    if(i===end&&min(u,v)>.002)closeEnd=dot(T,sub(eye,p))>0
   }
   // Each sample holds position, normal and eye dot. Keep the projected
   // vertices separate because the rasterizer mutates its inputs.
   const nrm=[0,0,0],visible=new Array(n*rows.length);
   function at(i,j){
    const k=i*n+j;
    if(visible[k])return visible[k];
    const p=samples[i][j];
    nrm[0]=p[3];nrm[1]=p[4];nrm[2]=p[5];
    const swatch=typeof material==='function'?material(i,circ[j][0],circ[j][1],p):material;
    return visible[k]=vert(project(p),paint(p,nrm,swatch))
   }
   for(let i=0;i<=end;i++){
    const old=samples[max(0,i-1)],next=samples[min(end,i+1)],ring=samples[i];
    for(let j=0;j<n;j++){
     const p=ring[j];
     // A loft can have thousands of samples. Evaluate its two tangent
     // vectors in place rather than allocating four temporary arrays.
     const a=ring[(j+1)%n],b=ring[(j+n-1)%n],c=next[j],d=old[j];
     const x=a[0]-b[0],y=a[1]-b[1],z=a[2]-b[2];
     const X=c[0]-d[0],Y=c[1]-d[1],Z=c[2]-d[2];
     const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X;
     const r=1/(sqrt(nx*nx+ny*ny+nz*nz)||1);
     p[3]=nx*r;p[4]=ny*r;p[5]=nz*r;
     p[6]=p[3]*(eye[0]-p[0])+p[4]*(eye[1]-p[1])+p[5]*(eye[2]-p[2])
    }
    // Close exposed sections using the rim shading, including the toe,
    // saddle and muzzle. Hidden ends cost no extra rasterization.
    if((i===0&&closeStart)||(i===end&&closeEnd))mesh(circ.map((_,j)=>at(i,j).slice()));
    if(i)for(let j=0;j<n;j++){
     const k=(j+1)%n;
     if(max(ring[j][6],ring[k][6],old[j][6],old[k][6])<-.07)continue;
     quad(at(i-1,j),at(i-1,k),at(i,k),at(i,j))
    }
   }
  }
  function orb(p,x,y,z,m,n=detail?8:6){
   const steps=n<8?4:n<12?5:8,lines=[];
   for(let i=0;i<=steps;i++){
    const a=PI*(i/steps-.5),r=max(.003,cos(a));
    lines.push([offset(p,0,y*sin(a)),x*r,z*r,yAxis])
   }
   loft(lines,m,n)
  }
  function link(a,b,rad,m,ratio=1,n=detail?8:5){
   const k=blend(a,b,.32);
   loft([[a,rad*.86],[k,rad],[b,rad*ratio]],m,n)
  }
  function thread(p,q,size,color){beam(project(p),project(q),size,color)}
  function cordLine(p,q,mid,n,r,color){
   let a=p;
   for(let j=1;j<=n;j++){
    const t=j/n,b=blend(blend(p,mid,t),blend(mid,q,t),t);
    thread(a,b,r,color);a=b
   }
  }
  // Ribbon points are shared by neighbouring panels. Project each point
  // once, then give mesh its own mutable colour vertices.
  function panel(A,B,C,D,mat,light=1){
   const m=[mat[0]*light,mat[1]*light,mat[2]*light];
   mesh([vert(A,m),vert(B,m),vert(C,m),vert(D,m)])
  }
  function sheet(A,B,C,D,mat,light=1){
   panel(project(A),project(B),project(C),project(D),mat,light)
  }
  const hi=detail?16:10,mid=detail?11:7,fine=detail?8:5;

  // Hoof walls and soles follow the pastern rotation. One diagonal
  // carries light socks and a lighter horn colour.
  for(const {foot,front,side,angle} of parts){
   const sock=(front&&side===-1)||(!front&&side===1);
   const hoof=(y,z)=>offset(foot,0,y*cos(angle)+z*sin(angle),z*cos(angle)-y*sin(angle));
   const normal=[0,cos(angle),-sin(angle)];
   const shoe=[
    [-.057,.005,.004,.005],[-.057,.009,.061,.078],[-.048,.009,.061,.078],
    [-.031,.006,.062,.077],[.04,-.007,.053,.058],[.057,-.009,.045,.054]
   ].map(([y,z,u,v])=>[hoof(y,z),u,v,normal]);
   loft(shoe,i=>i<2?sole:sock?bone:muzzle,mid)
  }

  // Poll-to-withers sweep and the crest. Head reach and bend feed the
  // complete animal, the bridle and the eyes through the same head frame.
  const withers=base(0,1.576,.357),brisket=base(0,1.226,.849),temple=offset(poll,0,.076,-.008);
  const throat=face(0,-.087,.223);
  const neck=[];
  for(const [t,x] of [[0,.26],[.148,.211],[.308,.191],[.52,.163],[.71,.133],[.861,.112],[.99,.095],[1.056,.055]]){
   const u=sin(t*PI);
   const top=offset(blend(withers,temple,t),0,(.09+.005*effort)*u,0);
   const lower=offset(blend(brisket,throat,t),0,-.027*u,-.072*u);
   const centre=blend(top,lower,.5);
   const vertical=sub(top,centre);
   neck.push([centre,x,vertical])
  }
  const {p:cloth,polys,normals}=skinCage(model,time,neck,detail);
  const n=[0,0,0],coat=[0,0,0,0],facing=new Float64Array(cloth.length);
  // Determine facing on the skin cage first. Only transform and shade
  // vertices used by a visible quad, caching them across adjacent faces.
  const silhouette=new Array(cloth.length);
  for(let i=0;i<cloth.length;i++){
   const p=cloth[i];if(!p)continue;
   const q=i*3,x=normals[q],y=normals[q+1],z=normals[q+2];
   const r=1/(sqrt(x*x+y*y+z*z)||1);
   normals[q]=x*r;normals[q+1]=y*r;normals[q+2]=z*r;
   facing[i]=(x*(eye[0]-p[0])+y*(eye[1]-p[1])+z*(eye[2]-p[2]))*r
  }
  const neckScale=1/max(.3,poll[2]-.444);
  function skinVertex(i){
   if(silhouette[i])return silhouette[i];
   const q=i*3,p=cloth[i];
   n[0]=normals[q];n[1]=normals[q+1];n[2]=normals[q+2];
   const tone=p[3]||0,u=ramp(p[1],.73,1.49),sock=ramp(tone,.59,.77);
   const soft=1-.645*ramp(abs(tone),.26,.85);
   // Shade the underside of the neck, the edge of the pad and the
   // inside of each leg. The planes of the shoulder and haunch catch
   // softer highlights than the narrow crown of the neck.
   const ax=abs(p[0]),fore=p[2],high=p[1]-model.height;
   const covered=ramp(high,.91,1.27)*(1-ramp(abs(fore+.026),.31,.548));
   const inner=(1-ramp(ax,.101,.207))*(1-ramp(high,.71,1.12));
   const fold=(1-ramp(abs(high-.997-.34*fore),.018,.148))*ramp(fore,.431,.835);
   const flank=(1-ramp(abs(fore+.67),.11,.36))*ramp(high,.87,1.45);
   let value=1-.27*covered-.285*inner-.174*fold+.074*flank;
   let gloss=(.271+.121*u-.205*sock)*(1-.64*covered-.43*inner);
   if(detail&&high>.83){
    // The hair lies in the direction of the crest. Carry the soft band
    // of reflected sky between the moving withers and poll. Let it die
    // away under the mane and in the shade of the lower jaw.
    if(fore>.444){
     const t=clamp((fore-.444)*neckScale);
     const drop=mix(withers[1],poll[1],t)-p[1];
     const visible=ramp(t,0,.34);
     const ridge=1-ramp(abs(drop-.114),.009,.104);
     const shade=.222*ramp(t,.641,.979)+.175*(1-ramp(drop,.011,.091));
     value+=visible*(.139*ridge-shade);
     gloss+=visible*(.157*ridge-.49*shade)
    }else if(fore<-.31){
     // Short hair over the flank has a softer sheen and a dark dock.
     const hip=flank*ramp(n[1],-.42,.46);
     const dock=ramp(-fore,.753,1.012)*(1-ramp(ax,.067,.258));
     value+=.033*hip-.195*dock;
     gloss+=.181*hip-.168*dock
    }
   }
   value*=soft;
   coat[0]=mix((94+39*u)*value,191,sock);
   coat[1]=mix((38+27*u)*value,170,sock);
   coat[2]=mix((24+12*u)*value,143,sock);
   coat[3]=max(.04,gloss);
   return silhouette[i]=vert(project(p),paint(p,n,coat))
  }
  for(const poly of polys){
   if(poly.length===4){
    const a=poly[0],b=poly[1],c=poly[2],d=poly[3];
    if(max(facing[a],facing[b],facing[c],facing[d])<-.07)continue;
    quad(skinVertex(a),skinVertex(b),skinVertex(c),skinVertex(d))
   }else mesh(poly.map(i=>skinVertex(i).slice()))
  }

  function crest(q){
   const ix=clamp(q)*(neck.length-1),i=min(neck.length-2,Math.floor(ix)),u=ix-i;
   const peak=j=>add(neck[j][0],neck[j][2]);
   return blend(peak(i),peak(i+1),u)
  }
  // A compact dock, moving independently of the longer tail. Each lock
  // trails a different distance and turns with air flowing past the rump.
  function tailAt(t,wave){
   const lag=a-4.97*t,wind=clamp(.032+.875*effort+.229*load);
   const swish=.131*sin(2.11*time-2.96*t)+.066*sin(1.13*time-2.7*t);
   const x=t*(swish+run*.121*cos(lag)-turn*.303+wave*.064);
   const bounce=.092*run*t*sin(lag+.75)+.045*t*t*sin(time*5+wave-t*8);
   const lift=.074*sin(t*4.25)+.032*sin(t*8.13);
   return base(x,1.413-1.137*t*(1-wind*.515)+lift+bounce,
    -.829-t*(.313+wind*.951)-.174*sin(PI*t)+.081*wave*t*t)
  }
  // Fine tapered hair follows the changing tangent of a larger lock.
  // Align each narrow strip on the coat side of that lock. A join remains
  // shared across all views, including the turn from chase to profile.
  function edging(path,angle,light,width){
   const x=cos(angle),y=sin(angle);
   let prior;
   for(let j=0;j<path.length;j++){
    const [p,w,h]=path[j],u=j/(path.length-1);
    const tangent=unit(sub(path[min(path.length-1,j+1)][0],path[max(0,j-1)][0]));
    const rise=unit(cross(tangent,abs(tangent[0])>.976?yAxis:xAxis));
    const lateral=cross(rise,tangent);
    const ridge=add(add(p,lateral,x*w*1.013),rise,y*h*1.013);
    const size=min(w*.18,width*(1-.96*ramp(u,.38,1)));
    const edge=project(add(add(ridge,lateral,-y*size),rise,x*size));
    const tip=project(add(add(ridge,lateral,y*size),rise,-x*size));
    if(prior)panel(prior[0],edge,tip,prior[1],light,night?.69:.85+.14*sin(PI*u));
    prior=[edge,tip]
   }
  }
  const strands=detail?11:6,rows=detail?13:9;
  const tones=[[33,19,24,.45],[66,37,30,.42],[46,25,24,.31],[26,17,25,.37],[84,41,28,.49]];
  for(let k=0;k<strands;k++){
   const line=[],index=k?1+k*2.338:0;
   const len=k?.815+.215*(.5+.5*sin(31.79*k)):.956;
   for(let j=0;j<=rows;j++){
    const u=j/rows,t=u*len,twist=index+.297*cos(index+4.29*time-3.96*t)*u;
    const r=(.056+.031*sin(PI*t)+.027*u*u)*(1-.824*ramp(u,.817,1));
    const p=tailAt(t,k?.617*sin(twist):0);
    if(k){
     p[0]+=r*cos(twist)+.018*u*sin(index-t*12);
     p[1]+=r*sin(twist)+.034*u*sin(index*2-t*8.2+time*5);
     p[2]+=.081*u*sin(twist+.31)
    }
    const width=(k?.031+.009*cos(index):.083+.014*sin(PI*u))*(1-.958*ramp(u,.565,1));
    line.push([p,width,width*(k?1.28:1.14)])
   }
   loft(line,tones[k%tones.length],k?5:mid);
   if(detail&&k)edging(line,index,k%3?[81,44,33]:[34,21,26],.0046)
  }
  // The mane lies mostly to the right, without floating off the neck
  // when the poll turns. A few shorter locks part at the crown.
  const locks=[];
  for(let i=0;i<=7;i++)locks.push([crest(i/7),.071-.039*i/7,.064-.029*i/7]);
  loft(locks,hair,mid);
  for(let j=0,n=detail?25:12;j<n;j++){
   const t=.057+.939*j/n,axis=crest(t),left=(j%4===1);
   const f=.5+.5*sin(j*13.76),wave=sin(a-4.4*t+time*2.73);
   const root=offset(axis,0,.023,-.018);
   const dst=offset(root,left?-.081-.027*f:.103+.043*f,left?-.085-.049*f:-.164-.064*f,
     -.066-.049*f-.108*effort+.024*run*wave);
   const ctrl=offset(root,left?-.086:.141,.029+run*.023*wave,-.069-.029*f);
   const line=[];
   for(let k=0;k<=5;k++){
    const u=k/5,p=blend(blend(root,ctrl,u),blend(ctrl,dst,u),u);
    const w=(left?.029:.044)*(1-.965*ramp(u,.32,1));
    line.push([p,w*.54,w])
   }
   loft(line,tones[(j*3+1)%tones.length],5);
   if(detail&&j%2)edging(line,left?PI:.31,j%3?[76,37,30]:[37,20,22],.0037)
  }

  // Orient each cross-section in the poll's frame, including head yaw.
  // A world-fixed transverse axis would slide the tack across a turned jaw.
  const headAxis=unit(sub(face(0,0,.5),poll)),{cheek,bridge,lids,opening,puff}=features(model,time);
  const cheekLight=[135,66,37,.38],underJaw=[77,39,28,.24],nose=[88,52,41,.19];
  loft(skull.map(([z,y,x,h])=>[face(0,y,z),x,h,headAxis]),
    (i,u,v)=>i>=12?muzzle:i>=10?nose:v<-.53?underJaw:v<-.23?shade:
     i>8?chestnut:v>.55?burnish:i===4||i===5?cheekLight:chestnut,hi,
    (p,i,u,v)=>{
     const [z,y,w,h]=skull[i],q=face(u*w,y+v*h,z);
     p[0]=q[0];p[1]=q[1];p[2]=q[2]
    });
  // A small white lozenge and a narrow irregular blaze.
  let previous;
  for(const [z,width] of [[.106,.002],[.149,.033],[.178,.029],[.203,.017],[.254,.009],[.33,.011],[.398,.009],[.455,.006],[.49,.002]]){
   const centre=.007*sin(19*z);
   const l=bridge(centre-width,z,.004),r=bridge(centre+width,z,.004);
   if(previous)sheet(previous[0],l,r,previous[1],white,night?.67:.91);
   previous=[l,r]
  }
  const iGold=night?[129,96,61]:[188,114,58];
  function band(z,width,mat){
   const n=detail?18:10;
   let prev;
   const rim=at=>{
    const [dy,w,h]=crossSection(skull,at);
    return (u,v)=>face((w+.008)*u,dy+(h+.008)*v,at)
   };
   const inner=rim(z-width*.5),outer=rim(z+width*.5);
   for(let j=0;j<=n;j++){
    const t=j*tau/n,u=sin(t),v=cos(t),A=inner(u,v),B=outer(u,v);
    if(prev){
     sheet(prev[0],A,B,prev[1],mat,(night?.68:1)*(.93+.34*v-.24*u));
     if(detail)thread(prev[0],A,.0036,iGold)
    }
    prev=[A,B]
   }
  }
  band(.069,.034,bridle);band(.459,.039,hide);
  if(detail){
   // Slightly irregular parted forelock, from the poll to the browband.
   for(let j=-1;j<=1;j++){
    let edge;
    for(let k=0;k<=6;k++){
     const t=k/6,z=-.032+(.176+.017*j)*t,x=.019*j+.021*sin(PI*t)+.009*run*cos(a-.6*j)*t;
     const width=.013*(1-.98*ramp(t,.38,1)),rise=.001+.007*sin(PI*t);
     const left=bridge(x-width,z,rise),right=bridge(x+width,z,rise);
     if(edge)sheet(edge[0],left,right,edge[1],j===1?hair:cord,night?.69:.89);
     edge=[left,right]
    }
   }
  }
  const bits={};
  for(const side of sides){
   const h=(x,y,z)=>face(side*x,y,z);
   const earRoot=h(.075,.015,-.031);
   const beat=frac((time+side*.772)/(side>0?4.76:5.32));
   const flick=ramp(beat,0,.036)*(1-ramp(beat,.04,.108));
   const direction=.048+.101*flick+.019*max(0,-side*turn)+run*.011*sin(a+side*1.57);
   const ear=(u,v,w=0)=>offset(earRoot,side*(u*direction+w),u*(.189-.059*flick),v+u*(.04-.115*flick+.017*sin(4*time+side)));
   loft([[ear(0,0),.038,.029],[ear(.26,.003),.049,.033],[ear(.53,.006),.045,.027],
    [ear(.81,.003),.026,.018],[ear(1,-.009),.006,.006]],
    (i,u,v)=>i>3?hair:v<-.4?shade:chestnut,fine);
   if(detail)sheet(ear(.16,.034),ear(.46,.034,-.028),ear(.91,.016),ear(.47,.034,.026),cord,.83);
   const fit=(y,z,f=.007)=>cheek(side,y,z,f);
   // A narrow almond opening meets at the canthi. Both lid margins travel
   // on the curved cheek. The reflection vanishes behind the upper lid.
   const shadowTone=[74,35,26],lightTone=night?[132,81,53]:[171,80,41];
   const iris=night?[44,32,29]:[57,34,22],pupil=[18,13,18];
   let prev;
   const steps=detail?8:5;
   for(let j=0;j<=steps;j++){
    const u=j*2/steps-1,k=1-u*u,[low,high,z]=lids(u),rise=.004+k*.008;
    const row=[detail?project(fit(low-.013*k,z,.004)):null,project(fit(low,z,rise)),
     project(fit(mix(low,high,.28),z,rise+.003*k)),project(fit(high,z,rise+.001*k)),
     project(fit(high+.011*k,z,.004))];
    if(prev){
     panel(prev[1],row[1],row[2],prev[2],iris);
     panel(prev[2],row[2],row[3],prev[3],pupil);
     panel(prev[3],row[3],row[4],prev[4],shadowTone);
     if(detail)panel(prev[0],row[0],row[1],prev[1],shade,night?.63:1.19)
    }
    prev=row
   }
   if(opening>.31){
    const [low,high,z]=lids(.31),y=mix(low,high,.67);
    thread(fit(y,z-.003,.018),fit(y,z+.003,.018),.0065*opening,night?bone:white)
   }
   // The nostril opens along the bridge, with a curved upper wing.
   // Keeping its dark interior on the muzzle avoids a floating black bead
   // when this side turns to the silhouette.
   prev=null;
   const nares=detail?11:7,centre=project(fit(.063,.556,.002));
   for(let j=0;j<=nares;j++){
    const t=j*tau/nares,u=sin(t),v=cos(t);
    const dy=(.016+.008*puff)*v*(1-.19*u)-.009*u,dz=(.026+.006*puff)*u+.007*v;
    const A=project(fit(.063+dy,.556+dz,.005)),B=project(fit(.063+dy*1.31,.556+dz*1.23,.008));
    if(prev){
     panel(centre,A,prev[0],centre,black);
     panel(prev[0],A,B,prev[1],v>0?lightTone:shadowTone,.68)
    }
    prev=[A,B]
   }
   // The cheekpiece follows the jaw to the bit. Draw a continuous strap
   // across sections instead of a chord that clips through the cheek.
   function strap(nodes,width,mat,gilt=false){
    let pair;
    for(const [y,z] of nodes){
     const A=project(fit(y-width,z,.008)),B=project(fit(y+width,z,.008));
     if(pair){
      panel(pair[0],A,B,pair[1],mat,night?.74:1.18);
      if(gilt&&detail)beam(pair[1],B,.0038,iGold)
     }
     pair=[A,B]
    }
   }
   strap([[.006,.012],[-.009,.069],[-.017,.103],[-.03,.165],[-.031,.235],
    [-.027,.295],[-.018,.354],[-.011,.405],[-.008,.459],[-.012,.528],[-.015,.564]],.012,bridle,true);
   strap([[-.026,.067],[-.086,.1],[-.127,.131],[-.16,.179],[-.183,.237]],.011,saddle);
   const buckle=fit(-.029,.265,.013);
   const bit=bits[side]=fit(-.015,.564,.014);
   if(detail){
    const lip=[[-.015,.564],[-.012,.59],[-.009,.605],[-.006,.62],[.004,.64],[.009,.648],[.019,.657]];
    for(let i=1;i<lip.length;i++)thread(fit(...lip[i-1],.005),fit(...lip[i],.005),.007,black);
    thread(fit(-.027,.077,.014),fit(-.014,.068,.014),.012,brass);
    orb(buckle,.008,.018,.016,brass,6);
    let old=offset(bit,0,.039,0);
    for(let i=1;i<=10;i++){
     const p=offset(bit,0,.039*cos(i*tau/10),.039*sin(i*tau/10));
     thread(old,p,.008,brass);old=p
    }
   }
  }

  // A flattened side panel wraps over the barrel. Sample the same
  // surface for the embroidery and welt so they stay clear in a bank.
  const padRows=[
   [1.062,-.047,.352,.29],[1.073,-.044,.357,.319],[1.095,-.045,.354,.331],
   [1.129,-.045,.359,.349],[1.21,-.045,.369,.378],[1.37,-.043,.341,.395],
   [1.465,-.041,.282,.397],[1.53,-.011,.208,.362],[1.575,-.012,.076,.303]
  ];
  const wrap=(w,u,v)=>w*u*(1+v*v*(.45+.229*v*v));
  loft(padRows.map(([y,z,w,h])=>[base(0,y,z),w,h,yAxis]),
   i=>i<1?velvet:i<3?gold:velvet,detail?24:14,
   (p,i,u,v)=>{
    const [y,z,w,h]=padRows[i],q=base(wrap(w,u,v),y,z-h*v);
    p[0]=q[0];p[1]=q[1];p[2]=q[2]
   });
  // Extend the emblem over the curvature of the cloth. A single flat
  // chord through the badge would disappear into the horse or jacket.
  const badge=(at,r)=>{
   const light=night?.78:1,n=detail?12:8;
   let prior;
   for(let j=0;j<=n;j++){
    const a=PI*j/n,x=r*cos(a);
    const low=project(at(x,0)),high=project(at(x,r*sin(a)));
    if(prior)panel(prior[0],prior[1],high,low,gold,light);
    prior=[low,high]
   }
   for(let row=0;row<3;row++){
    const w=r*(1.27-.26*row),y=-r*(.238+.257*row);
    for(let j=-2;j<=2;j++){
     const x=j*w*.5,high=project(at(x,y)),low=project(at(x,y-.12*r));
     if(j>-2)panel(prior[0],high,low,prior[1],row?gold:lemon,light);
     prior=[high,low]
    }
   }
  };
  loft([[base(0,1.148,.176),.356,.092],[base(0,1.207,.183),.365,.121],
   [base(0,1.329,.191),.349,.157],[base(0,1.476,.174),.281,.209],
   [base(0,1.537,.122),.224,.173]],saddle,hi);
  const seatRows=[
   [-.32,1.568,.07,.041],[-.264,1.569,.168,.065],[-.133,1.534,.208,.064],
   [.08,1.522,.211,.063],[.221,1.552,.174,.066],[.306,1.597,.073,.034]
  ];
  loft(seatRows.map(([z,y,u,v])=>[base(0,y,z),u,v,zAxis]),hide,mid);
  for(const d of sides){
   const q=(x,y,z)=>base(x*d,y,z);
   const seam=(y,z,f=.005)=>{
    const [mid,w,h]=crossSection(padRows,y),v=(z-mid)/h;
    return q(wrap(w,sqrt(max(0,1-v*v)),v)+f,y,z)
   };
   badge((u,v)=>seam(1.274+v,-.133+u),.066);
   // A continuous girth with a shaded underside. Each side returns to
   // the same seam beneath the chest, even when the camera pans.
   const stepsAround=detail?12:7;
   let edge;
   for(let j=0;j<=stepsAround;j++){
    const t=j/stepsAround*1.896,x=.353*sin(t),y=1.175-.396*cos(t);
    const z=.221+.012*cos(t),A=project(q(x,y,z-.046)),B=project(q(x,y,z+.046));
    if(edge){
     const light=(night?.62:1)*(.54+.42*sin(t));
     panel(edge[0],A,B,edge[1],saddle,light);
     if(detail)beam(edge[0],A,.006,hide)
    }
    edge=[A,B]
   }
   if(detail){
    const pin=seam(1.397,.057,.012);
    let prior;
    for(const y of [1.398,1.433,1.465,1.495,1.53,1.548]){
     const a=seam(y,.034,.008),b=seam(y,.077,.008);
     if(prior)sheet(prior[0],a,b,prior[1],saddle,night?.76:1);
     prior=[a,b]
    }
    orb(pin,.013,.017,.016,brass,6);
    const welt=t=>seam(1.108+.011*t*t,-.048+.229*t);
    for(let j=-3;j<3;j++)thread(welt(j/3),welt((j+1)/3),.006,[234,178,81])
   }
   thread(q(.226,1.505,.116),q(.405,1.322,.219),.036,hide);
   // Jodhpurs, knee, tall leather boot, seam and separate stirrup iron.
   const {hip,knee,ankle,foot,toe,heel}=ridingLeg(model,d);
   const kneeFlare=offset(knee,.014*d,-.033,-.004);
   const start=offset(hip,.071*d,-.045,.068);
   const calf=blend(kneeFlare,ankle,.38),cuff=blend(kneeFlare,ankle,.211);
   loft([[offset(hip,-.079*d,.007,-.042),.089,.091],[hip,.119,.123],
    [start,.111,.112],[blend(start,knee,.44),.093,.115],
    [blend(start,knee,.696),.076,.102],[blend(start,knee,.87),.072,.089],
    [offset(knee,-.004*d,.011,-.008),.069,.081],
    [kneeFlare,.064,.069],[cuff,.059,.064],[calf,.044,.055]],ivory,mid);
   loft([[blend(kneeFlare,ankle,.181),.067,.082],[cuff,.069,.081],
    [blend(cuff,calf,.55),.065,.077],[calf,.065,.069],[blend(calf,ankle,.74),.045,.052],
    [ankle,.042,.052],[foot,.043,.036]],(i)=>i<2?hide:boot,fine);
   loft([[heel,.035,.036],[blend(heel,foot,.34),.047,.053],
    [foot,.051,.056],[blend(foot,toe,.787),.049,.043],[toe,.041,.026]],boot,fine);
   const outs=(p,r)=>offset(p,d*r,0,0);
   // Leather through the crown of a curved stirrup iron. The tread
   // passes under the ball of the foot, in the boot's moving frame.
   const ball=blend(foot,toe,.46),keeper=q(.409,1.325,.219);
   const arch=t=>offset(ball,d*(.071*sin(t)+.042*cos(t)),.137*cos(t)-.054,.031*sin(t));
   thread(keeper,arch(0),.025,hide);
   if(detail)thread(outs(keeper,.002),outs(arch(0),.003),.007,[178,114,66]);
   const steps=detail?10:6;
   for(let i=0;i<steps;i++){
    const a=PI*(i/steps-.5);
    thread(arch(a),arch(a+PI/steps),.012,i<steps*.5?saddle:brass)
   }
   thread(arch(-PI*.5),arch(PI*.5),.02,brass);
   if(detail){
    thread(outs(blend(cuff,ankle,.116),.066),outs(blend(cuff,ankle,.71),.053),.009,[83,60,53]);
    thread(offset(heel,.044*d,-.028),offset(toe,.043*d,-.027,-.011),.015,black)
   }
   if(detail)thread(outs(cuff,.067),outs(ankle,.043),.006,[134,89,58]);
  }
  orb(seat,.168,.106,.123,ivory,mid);

  // The sternum pitches forward into a two-point seat while the instep
  // remains in the stirrup. The shoulders follow the rise in the saddle.
  const upBody=unit(sub(shoulder,seat)),frontBody=[0,-sin(crouch),cos(crouch)];
  const backCurve=(h)=>sin(PI*clamp(h/.515))*(.023+.047*press+.009*run*cos(a-.38));
  const body=(x,h,z)=>add(offset(add(seat,upBody,h),x),frontBody,z-backCurve(h));
  const jacket=[
   [-.057,.173,.135],[-.038,.174,.139],[.007,.168,.136],[.052,.155,.122],
   [.056,.156,.123],[.09,.146,.113],[.094,.147,.114],[.111,.149,.113],
   [.135,.138,.104],[.184,.145,.103],[.237,.157,.109],[.307,.171,.119],
   [.385,.188,.126],[.446,.199,.119],[.478,.191,.109],[.504,.163,.089],
   [.525,.121,.079],[.534,.078,.068]
  ];
  loft(jacket.map(([h,r,d])=>[body(0,h,0),r,d,upBody]),
   (i,u,v)=>i===4||i===5?boot:i===6?gold:i<2||i>15?velvet:silk,detail?22:12,
   (p,i,u,v)=>{
    const k=(i<4?.025:0)*v+(i>10?.032*u*turn:0);
    p[1]-=k*upBody[1];p[2]-=k*upBody[2]
   });
  // Stitched medallion on the back, visible from the playable chase mount.
  badge((x,y)=>{
   const h=.324+y;
   const width=.175+.15*(h-.324),depth=.123+.076*(h-.324);
   return body(x,h,-.009-depth*sqrt(max(0,1-(x/width)**2)))
  },.075);
  if(detail){
   const front=(x,y)=>body(x,y,.126-1.37*x*x);
   thread(front(.001,.212),front(.001,.422),.008,velvet);
   for(let j=0;j<4;j++){
    const y=.258+.049*j;
    thread(front(-.005,y),front(.005,y),.011,brass)
   }
  }
  link(shoulder,cap,.077,skin,.97,fine);
  for(const d of sides){
   // A two-piece sleeve bends at the elbow. Keeper and paired reins
   // share the wrist anchor, and tension follows the direction of travel.
   const shoulderRoot=body(.157*d,.482,.025-.042*d*turn);
   const grip=base(d*(.182+.041*press+.024*d*turn),1.715+.041*press-.029*load+.019*run*cos(a),
    .493+.329*press+.056*load+.021*run*sin(a+.79)-.068*d*turn);
   const wrist=offset(grip,.014*d,.018,-.044);
   const elbow=joint(shoulderRoot,wrist,.284,.264,-1);
   elbow[0]+=d*(.04+.021*press+.012*cos(a-.91)*run);
   const upper=t=>blend(shoulderRoot,elbow,t),lower=t=>blend(elbow,wrist,t);
   const fold=t=>blend(blend(upper(.672),elbow,t),blend(elbow,lower(.341),t),t);
   const sleeve=[
    [offset(shoulderRoot,-.026*d,.061,.015),.026,.03],
    [offset(shoulderRoot,-.009*d,.033,.006),.061,.064],
    [shoulderRoot,.082,.078],[upper(.171),.082,.077],
    [upper(.302),.077,.071],[upper(.311),.077,.071],
    [upper(.456),.07,.068],[upper(.472),.07,.067],
    [upper(.516),.067,.066],[upper(.538),.066,.065],[upper(.586),.065,.065],
    [upper(.606),.063,.064],[upper(.672),.062,.062],
    [fold(.213),.062,.059],[fold(.411),.064,.066],[fold(.637),.063,.064],
    [fold(.812),.064,.063],[lower(.341),.061,.065],[lower(.58),.052,.053],
    [lower(.749),.047,.047],[lower(.764),.047,.047],[lower(.835),.046,.046],
    [lower(.849),.046,.046],[wrist,.044,.043],[grip,.041,.034]
   ];
   loft(sleeve,i=>i===5||i===6||i===9||i===10||i===20||i===21?gold:i===22?velvet:i>22?boot:silk,mid);
   orb(grip,.044,.043,.069,boot,fine);
   const slack=blend(grip,bits[d],.48);
   slack[0]+=d*(.116-.052*d*turn);
   slack[1]-=.205-.13*press+.062*d*turn+.032*run*sin(a-.44);
   cordLine(grip,bits[d],slack,detail?14:8,.015,saddle);
   if(detail){
    const under=p=>offset(p,d*.009,-.026,0);
    cordLine(under(grip),bits[d],under(slack),12,.008,hide);
    orb(offset(grip,-.022*d,.026,.007),.021,.017,.043,hide,6)
   }
  }

  // A short period racing cap, brass-rimmed glass, tied silk at the neck.
  const glance=turn*.405+.054*cos(time*1.51),hc=cos(glance),hs=sin(glance);
  const chin=clamp(-.021+.037*press+.024*run*cos(a+.33)-.081*touch,-.33,.15);
  function head(x,y,z){
   const u=cos(chin)*z-sin(chin)*y;
   return offset(cap,x*hc+hs*u,cos(chin)*y+sin(chin)*z,hc*u-x*hs)
  }
  const axis=unit(sub(head(0,1,0),cap));
  const faceRows=[
   [-.131,.049,.032,.03],[-.106,.033,.061,.063],[-.061,.018,.073,.082],
   [-.017,.011,.086,.093],[.035,.009,.088,.095],[.084,-.006,.073,.08],
   [.098,-.009,.03,.043]
  ];
  loft(faceRows.map(([y,z,u,v])=>[head(0,y,z),u,v,axis]),
    (i,u,v)=>v>.36?hair:i<1?rouge:skin,mid);
  orb(head(0,-.048,.1),.016,.027,.023,skin,6);
  cordLine(head(-.021,-.082,.093),head(.024,-.082,.093),head(.002,-.081,.103),5,.005,rouge);
  orb(head(0,-.043,-.054),.092,.091,.062,black,mid);
  for(const d of sides){
   orb(head(.085*d,-.038,.001),.017,.03,.02,skin,5);
   if(detail){
    thread(head(.092*d,-.012,.004),head(.066*d,-.014,.091),.019,saddle);
    thread(head(.019*d,-.015,.109),head(0,-.012,.111),.008,brass);
    orb(head(.091*d,-.038,.004),.008,.018,.011,rouge,6)
   }
   orb(head(.039*d,-.016,.087),.041,.032,.025,detail?[iGold[0],iGold[1],iGold[2],.42]:saddle,fine);
   orb(head(.04*d,-.015,.094),.035,.026,.024,velvet,fine);
   if(detail)thread(head(d*.02,-.008,.116),head(d*.051,-.005,.115),.005,lemon);
   thread(head(.097*d,.023,-.021),head(.058*d,-.086,.048),.016,boot);
   thread(head(.058*d,-.086,.048),head(.006*d,-.129,.044),.011,boot)
  }
  const hat=[
   [-.009,-.014,.111,.111],[.023,-.008,.118,.126],[.044,-.008,.117,.125],
   [.089,-.009,.102,.112],[.124,-.014,.074,.076],[.139,-.015,.039,.043],
   [.142,-.02,.004,.004]
  ];
  loft(hat.map(([y,z,u,v])=>[head(0,y,z),u,v,axis]),(i,u,v)=>i===0?boot:abs(u)<.25?velvet:gold,hi);
  orb(head(0,.144,-.021),.016,.012,.015,velvet,6);
  orb(head(0,.026,.103),.108,.014,.088,boot,mid);
  const collar=offset(shoulder,0,.057,.046*press);
  loft([[offset(collar,0,-.054),.099,.088],[offset(collar,0,-.042),.114,.101],
   [offset(collar,0,-.004),.121,.095],[offset(collar,0,.017),.116,.093],
   [offset(collar,0,.026),.09,.079]],i=>i===3?lemon:gold,mid);
  // Silk follows a pair of twisting centre lines. Draw narrow hem strips
  // on both sides, shading across the fold instead of each entire panel.
  const anchor=offset(collar,-.069,-.011,-.071);
  orb(anchor,.044,.041,.045,gold,8);
  for(const side of sides){
   let prev;
   const n=detail?28:13,wind=clamp(.13+effort*.926);
   for(let i=0;i<=n;i++){
    const t=i/n,phase=time*7.47-t*8.38+side*.61;
    const flutter=sin(phase),curl=sin(phase*1.343+.36);
    const size=.407+.089*side;
    const p=offset(anchor,(-.164+.084*side-.111*turn)*t+.047*flutter*t,
      ((.068+.075*flutter)*wind-.245*(1-wind))*t-.021*sin(PI*t),
      -size*t*(.315+.685*wind)+.019*curl*t);
    const width=(.013+.031*sin(t*1.91))*(side>0?1:.743);
    const twist=1.06*cos(phase*.83)+.38*side;
    const q=add(p,[sin(twist),cos(twist),-.41*flutter],width);
    const line=[];
    for(const u of [-1,-.74,.031,.71,1]){
     const k=blend(p,q,u);
     k[2]+=.013*t*curl*(1-u*u)+.033*ramp(t,.88,1)*(1-abs(u));
     const light=(night?.767:.981)+.16*flutter+.13*u*curl+.078*(1-u*u);
     const hue=abs(u)>.9?lemon:u>.69?gold:[240,153,23];
     line.push(vert(project(k),[min(255,hue[0]*light),min(255,hue[1]*light),hue[2]*light]))
    }
    if(prev)for(let k=1;k<line.length;k++)quad(prev[k-1],prev[k],line[k],line[k-1]);
    prev=line
   }
  }
  return model;
 }
 return {pose,draw,keyLight,ridingLeg,hoofDust}
})();
