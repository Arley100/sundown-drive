'use strict';
// Mesh accessories for the street pass. The pose is sampled in the same
// body frame as StreetCast. All rendered points use the game's depth buffer.
const QuayDetails=(()=>{
 const {sin,cos,abs,sqrt,hypot,PI,min,max,floor}=Math,TAU=2*PI;
 const route=typeof RiverLife!=='undefined'?RiverLife:
  typeof module==='object'&&module.exports&&typeof require==='function'?require('./population.js'):null;
 const ground=.169;
 const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
 const add=(p,q,k=1)=>[p[0]+k*q[0],p[1]+k*q[1],p[2]+k*q[2]];
 const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]];
 const unit=p=>{const r=1/max(.00001,hypot(...p));return [p[0]*r,p[1]*r,p[2]*r]};
 const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
 const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
 const lerp=(p,q,k)=>add(p,sub(q,p),k);
 const tint=(c,k)=>[min(255,c[0]*k),min(255,c[1]*k),min(255,c[2]*k)];
 const red=[184,49,33],ink=[30,31,42],brass=[213,161,79],cream=[232,216,179];
 function joint(start,end,u,v,pole){
  const d=sub(end,start),len=max(.0001,hypot(...d)),axis=unit(d);
  const guide=unit(add(pole,axis,-dot(pole,axis)));
  const s=(len*len+u*u-v*v)/(2*len);
  return add(add(start,axis,s),guide,sqrt(max(0,u*u-s*s)))
 }
 function turn(g,x,y,z){
  const angle=g.twist*smooth((y-.503)/.241),s=sin(angle),c=cos(angle);
  return [x*c+z*s,y,z*c-x*s]
 }
 function grasp(g,sign,grip,raised,details,pole){
  const l=g.legs[sign>0?1:0],shoulder=[l.armX,l.armY,l.armZ];
  const elbow=joint(shoulder,grip,.177,.206,pole||[sign*.62,-.72-raised*.48,-.71+.83*raised]);
  const wrist=lerp(elbow,grip,.769);
  [l.ex,l.ey,l.ez]=elbow;[l.wx,l.wy,l.wz]=wrist;
  // StreetCast draws a bent sleeve around the ordinary swinging arm.
  // For a lifted wrist a different ring plane follows each forearm.
  l.reach=details;
  (g.grasps??=[]).push({sign,shoulder,elbow,wrist,grip})
 }
 // The optical axis starts at the viewfinder. It moves with the eye,
 // independently of the weight-bearing foot and the direction of travel.
 // Both grips and every camera part use the same lens basis.
 function photograph(a,g,t,details,up,sway){
  const meet=a.salute,hold=smooth((up-.015)/.95);
  const d=a.dwell,stage=smooth((d-.22)/.19)*smooth((.86-d)/.18);
  const lift=meet?meet.shoot:hold*(1-.58*smooth((d-.69)/.21));
  const review=meet?meet.check:.75*hold*smooth((d-.69)/.21);
  const press=meet?meet.press:stage*smooth((d-.483)/.02)*smooth((.541-d)/.03);
  g.twist=meet?meet.turn:hold*a.dz*(.97+.037*sway);
  const yaw=meet?max(-.91,min(.91,meet.target-g.twist)):.049*sway;
  const pitch=meet?.subject==='parcel' ? .135 : .039;
  g.quay={...a.quay,yaw:a.quay.yaw+(yaw-a.quay.yaw)*lift,
   pitch:a.quay.pitch+(pitch-.051-a.quay.pitch)*lift+.27*review*(meet?0:1)};
  const key=a.viewClock??t;
  const head=StreetCast.headMount(g,key,a.seed);
  const eye=head(g.headX+.015,g.headY+.124,g.headZ+.071);
  const resting=[g.chestX,.638+g.lift+.086*review,.147+.044*review+.005*sway];
  let pan=yaw,tilt=pitch;
  if(meet&&lift>0){
   const [x,y,z]=meet.subjectAt;
   const right=((x-a.x)*a.dz-(z-a.z)*a.dx)/a.height;
   const fwd=((x-a.x)*a.dx+(z-a.z)*a.dz)/a.height;
   const dx=cos(g.twist)*right-sin(g.twist)*fwd-eye[0];
   const dz=sin(g.twist)*right+cos(g.twist)*fwd-eye[2];
   pan=max(-.97,min(.97,Math.atan2(dx,dz)));
   tilt=Math.atan2(eye[1]-.034-(y-ground)/a.height,hypot(dx,dz))
  }
  pan*=lift;
  tilt=.125+(.549-.125)*review+lift*(tilt-.125);
  const s=sin(pan),c=cos(pan),u=sin(tilt),v=cos(tilt);
  const frame=(x,y,z)=>[c*x+s*(u*y+v*z),v*y-u*z,c*(u*y+v*z)-s*x];
  const raised=sub(eye,frame(0,.034,-.029));
  const p=g.prop=lerp(resting,raised,lift);
  p[2]+=.057*sin(PI*lift);
  const part=(x,y,z)=>add(p,frame(x,y,z));
  g.camera={eye,part,press,review,pan,tilt,lift,axis:frame(0,0,1)};
  grasp(g,1,part(.053,-.001,-.003),lift,details);
  grasp(g,-1,part(-.025,-.026,.045),lift,details)
 }
 function acknowledge(a,g,details){
  const {u,gesture,reply,bearing}=a.salute;
  g.twist=bearing;
  const open=gesture+reply;
  if(!a.waiting)return;
  const side=-1,arm=g.legs[0],s=sin(8.23*u+.45),r=sin(7.6*u-.68);
  const x=gesture*(-.239+.042*s)+reply*(-.173+.024*r);
  const y=gesture*(.907+.016*s)+reply*(.848+.009*r);
  const z=gesture*(.157+.007*r)+reply*(.149+.009*s);
  // Begin and finish on this very frame's swinging wrist. The shoulder
  // carries a broad wave to the boat and a smaller one to the camera.
  const wrist=[arm.wx,arm.wy,arm.wz],elbow=[arm.ex,arm.ey,arm.ez];
  const start=add(wrist,unit(sub(wrist,elbow)),.0476);
  const grip=[start[0]*(1-open)+x,start[1]*(1-open)+y,start[2]*(1-open)+z];
  const pole=lerp(unit(sub(elbow,[arm.armX,arm.armY,arm.armZ])),[side*.82,-1.06,-.53],open);
  grasp(g,side,grip,.75*open,details,pole);
  g.wave={open,lean:.418*s*gesture+.234*r*reply,reply}
 }
 // Angle the photographer's last free step toward the subject. At the
 // rail the other visitor changes direction with a real step, left foot
 // bearing the weight as the right shoe clears the pavement. Every point
 // of the supporting sole stays where it landed.
 function turnToFace(a,g){
  const {role,u}=a.salute,artist=role==='photographer';
  const weight=a.waiting;
  if(!weight)return;
  const shift=(dy,across)=>{
   g.hips-=dy;g.lift-=dy;g.chestY-=dy;g.headY-=dy;
   g.sway+=across;g.chestX+=across;g.headX+=across;
   for(const l of g.legs){
    l.hipY-=dy;l.armY-=dy;l.ey-=dy;l.wy-=dy;
    l.hipX+=across;l.armX+=across;l.ex+=across;l.wx+=across
   }
  };
  const step=(l,x,z,angle,h)=>{
   const s=sin(angle),c=cos(angle);
   for(const pair of ['toe','heel','contact']){
    const a=pair+'X',b=pair+'Z',dx=l[a]-l.x,dz=l[b]-l.z;
    l[a]=l.x+dx*c+dz*s+x;l[b]=l.z+dz*c-dx*s+z
   }
   l.x+=x;l.z+=z;l.toe+=angle;
   if(h>0){l.y+=h;l.heelY+=h;l.toeY+=h;l.clearance+=h;l.planted=false}
  };
  const turn=artist?a.salute.turn:a.salute.bearing;
  if(artist){
   const off=(a.metres-a.stop)/(g.stride*a.height);
   const k=smooth(off<0?1+off/.105:1-off/.275);
   if(k>0){
    const free=g.legs[0];
    if(!free.planted||a.waiting===1)step(free,-.047*k,.067*k,.423*k,0)
   }
   shift(.012*weight,.009*a.salute.shoot)
  }else{
   const k=smooth((u+.36)/.755)*smooth((3.956-u)/.715)*weight;
   const swing=4*k*(1-k);
   if(k>0)step(g.legs[1],.046*k,-.046*k,.574*k,.039*swing*swing);
   shift(.008*weight+.003*swing,-.021*swing)
  }
  g.turn+=.392*turn;
  for(const l of g.legs){
   l.hipX+=.054*l.sign*(cos(.392*turn)-1);
   l.hipF-=.054*l.sign*sin(.392*turn);
   // Same leg lengths and knee pole convention as the street gait.
   const knee=.17*l.toe+.032*l.sign+.28*turn;
   [l.kneeX,l.kneeY,l.kneeF]=joint([l.hipX,l.hipY,l.hipF],[l.x,l.y,l.z],.246,.241,
    [sin(knee),0,cos(knee)])
  }
 }
 function pose(a,g,t,details=true){
  const hold=a.waiting,up=a.shelter?0:hold,sway=sin(t*1.83+a.seed);
  if(a.salute)turnToFace(a,g);
  g.twist=0;
  if(a.kind==='camera'){
   photograph(a,g,t,details,up,sway)
  }else if(a.kind==='courier'){
   // Hold the load against the chest and present it on delivery.
   const offer=a.offer||0;
   const p=g.prop=[g.chestX*.65,.622+g.lift-.017*up+.003*sway+.019*offer,.174+.053*up-.028*offer];
   for(const side of [-1,1])grasp(g,side,add(p,[side*.106,-.038,.009]),0,details)
  }else if(a.kind==='dog'){
   const lift=a.lookBack||0;
   grasp(g,-1,[-.144,.548+g.lift-.013*hold+.023*lift,.139+.026*hold+.028*lift+.005*sway],0,details)
  }else if(a.umbrella){
   const lift=smooth(a.cover/.49),open=smooth((a.cover-.49)/.51);
   const grip=lerp([.154,.482+g.lift,.069],[.085,.722+g.lift,.137],lift);
   // Move the folded ribs in front of the brow before swinging the
   // handle down. The last part of the lift opens the dome overhead.
   grip[2]+=.116*lift*(1-open)+.056*sin(PI*open)**2+.02*sin(PI*lift);
   grasp(g,1,grip,.12,details);
   const angle=2.86-2.64*lift-.45*open+.021*open*sin(t*1.74+a.seed);
   g.canopy={grip,lift,open,angle,axis:unit([-.089*lift,cos(angle),sin(angle)])}
  }else if(a.salute)acknowledge(a,g,details);
  else if(a.boarding)g.twist=-.61*hold;
  if(g.twist)g.adapter=project=>(x,y,z)=>project(...turn(g,x,y,z))
 }
 // Walk in a four-beat sequence. Each paw has a fixed world anchor between
 // contacts, even as the back and shoulders turn. Half a human stride
 // divides each stop interval exactly, including across changes of trip.
 function dog(a,t){
  const step=.729*a.height*.5,travel=a.metres+1.077;
  const runway=q=>route.shape(q,a.mid,a.r,a.c,a.half);
  const center=runway(travel);
  const point=(p,u,v,w)=>[p.x+p.dz*u+p.dx*w,ground+v,p.z-p.dx*u+p.dz*w];
  const at=(u,v,w)=>point(center,u-.041,v,w);
  const rest=(a.metres-a.stop)/step,moving=1-a.waiting;
  const sniff=a.shelter?0:smooth(a.waiting),clock=t*5.38+a.seed;
  const bob=.014*sin(2*TAU*rest)*moving+.004*sin(clock*.421);
  const shoulder=.439+bob-.036*sniff,hip=.417-.69*bob;
  const paws=[];
  for(const fore of [-1,1])for(const side of [-1,1]){
   const phase=(fore>0?.355:.235)+(side>0?.5:0);
   const p=rest+phase-floor(rest+phase),support=.606;
   const q=(p-support)/(1-support);
   let contact=travel+step*(.301-p),lift=0;
   if(q>0){
    // A shortened last swing plants beside the supporting pair. On
    // departure the paw pushes off from that exact spot.
    const u=(phase-support)/(1-support),stop=travel-step*rest;
    if(u>0&&rest>support-phase&&rest<1-phase){
     const prev=contact;
     if(rest<=0){contact=prev+(stop-prev)*smooth(q/u);lift=.036*sin(PI*q/u)**2}
     else{const f=(q-u)/(1-u);contact=stop+(prev+step-stop)*smooth(f);lift=.039*sin(PI*f)**2}
    }else{
     contact+=step*smooth(q+.27*q*(1-q));
     lift=.056*sin(PI*q)**2
    }
   }
   const mark=runway(contact+fore*.178);
   const paw=point(mark,side*.064-.041,lift,0);
   // The shoulder blade slides along the rib cage. Unfold the lower
   // link toward the reach axis on a long step, then solve for a rigid
   // elbow or stifle. This also handles the outside foot in a tight turn.
   const foreleg=fore>0,offset=contact-travel;
   let top=at(side*.076,foreleg?shoulder:hip,fore*.173+offset*(foreleg?.32:.175));
   const upper=foreleg?.149:.158,lower=foreleg?.188:.167,distal=foreleg?.126:.156;
   const length=hypot(...sub(top,paw));
   const tension=length-(upper+lower+distal-.008);
   // Settle the scapula a little lower when reaching the outside of a
   // bend. A soft limit prevents a pop into a straight extended leg.
   if(tension>-.016){
    const give=tension>=.016?tension:(tension+.016)**2/.064;
    top=lerp(top,paw,give/length)
   }
   const back=foreleg?.095:.48;
   const toe=unit([-mark.dx*back,1,-mark.dz*back]);
   const axis=unit(sub(top,paw)),reach=hypot(...sub(top,paw));
   const along=dot(axis,toe),limit=(reach*reach+distal*distal-(upper+lower-.002)**2)/(2*distal*reach);
   const flex=max(along,limit);
   const plane=unit(add(toe,axis,-along));
   const ankle=add(add(paw,axis,distal*flex),plane,distal*sqrt(max(0,1-flex*flex)));
   const knee=joint(top,ankle,upper,lower,[-fore*center.dx,-.22,-fore*center.dz]);
   paws.push({fore,side,top,knee,ankle,paw,planted:q<=0||lift<1e-10,lift,mark,upper,lower,distal})
  }
  // A glance ends the sniff. Keep the head up when starting off again
  // instead of first dropping the muzzle back through the same arc.
  const curious=a.lookBack||0,lower=sniff*(1-smooth(((a.dwell||0)-.619)/.221));
  const head=at((.031*lower+.005)*sin(clock*.754)-.135*curious,
   .595+bob-.388*lower+.008*lower*sin(clock),.342+.101*lower-.191*curious);
  const tilt=.11+.68*lower+.039*sin(clock*.67)-.35*curious;
  const yaw=.162*sin(clock*.5)+.14*sniff*sin(clock*.86)-2.073*curious;
  const sn=sin(tilt),cs=cos(tilt),s=sin(yaw),c=cos(yaw);
  const muzzle=(u,v,w)=>{
   const h=cs*v-sn*w,f=cs*w+sn*v,x=c*u+s*f,z=c*f-s*u;
   return [head[0]+center.dz*x+center.dx*z,head[1]+h,head[2]-center.dx*x+center.dz*z]
  };
  const neck=at(0,shoulder+.042,.19);
  const collar=lerp(neck,head,.45);
  const clip=at(0,shoulder+.17,.114);
  const tail=[];
  for(let j=0;j<=6;j++){
   const s=j/6;
   const wag=(.096+.062*sniff+.025*curious)*sin(clock*1.3-1.61*s+.76*curious);
   tail.push(at(s*wag,hip+.053+.237*s-.057*sin(PI*s)+.025*s*sin(clock-.96*s),-.211-.35*s+.152*s**3))
  }
  return {center,at,shoulder,hip,paws,head,muzzle,neck,collar,clip,tail,sniff:lower,bob,curious}
 }
 // All primitives below have volume, except narrow lines such as a lead
 // or an awning seam. Reserve small features for walking distance.
 const rings=[];
 function circle(n){
  return rings[n]??=Array.from({length:n},(_,j)=>{
   const a=TAU*j/n,b=TAU*(j+.5)/n;
   return [sin(a),cos(a),sin(b),cos(b)]
  })
 }
 function geometry(P,beam,face,depth){
  const close=depth<5.8,near=depth<10.8,mid=depth<23.5;
  const count=close?8:near?7:mid?5:4;
  const line=(a,b,w,c)=>beam(P(...a),P(...b),w,c);
  const panel=(a,b,c,d,color)=>face(P(...a),P(...b),P(...c),P(...d),color);
  function box(at,x,y,z,w,h,l,col){
   const u=w/2,v=h/2,f=l/2;
   const r=(i,j,k)=>P(...at(x+u*i,y+v*j,z+f*k));
   const A=r(-1,-1,-1),B=r(1,-1,-1),C=r(1,-1,1),D=r(-1,-1,1);
   const E=r(-1,1,-1),F=r(1,1,-1),G=r(1,1,1),H=r(-1,1,1);
   face(A,B,C,D,tint(col,.54));face(A,B,F,E,tint(col,.83));
   face(B,C,G,F,tint(col,.73));face(C,D,H,G,col);
   face(D,A,E,H,tint(col,.93));face(E,F,G,H,tint(col,1.16))
  }
  function loft(rows,n,pt,colour){
   const angles=circle(n);
   let prev;
   for(let i=0;i<rows.length;i++){
    const ring=[];
    for(let j=0;j<n;j++){
     const a=angles[j];
     ring.push(P(...pt(rows[i],a[0],a[1])))
    }
    if(prev)for(let j=0;j<n;j++){
     const k=(j+1)%n,a=angles[j];
     face(prev[j],prev[k],ring[k],ring[j],colour(rows[i],a[2],a[3],i))
    }
    prev=ring
   }
  }
  const light=(c,a,b)=>tint(c,.901+.204*b-.139*a);
  function tube(a,b,r,s,color,n=count,round=false,thigh=false){
   const d=sub(b,a),w=unit(d),u=unit(cross(w,abs(w[1])<.9?[0,1,0]:[0,0,1])),v=cross(w,u);
   const end=(p,k)=>add(p,w,k);
   const rows=thigh&&close?[[end(a,-.83*r),.01*r],[end(a,-.59*r),.76*r],
    [a,r],[lerp(a,b,.29),r*1.04],[lerp(a,b,.73),.31*r+.64*s],
    [b,s],[end(b,.53*s),.73*s],[end(b,.79*s),.03*s]]:round&&near?
    [[end(a,-.79*r),.08*r],[end(a,-.49*r),.8*r],[a,r],[b,s],
    [end(b,.55*s),.72*s],[end(b,.78*s),.08*s]]:round&&mid?
     [[end(a,-.67*r),.33*r],[a,r],[b,s],[end(b,.66*s),.28*s]]:[[a,r],[b,s]];
   loft(rows,n,([p,t],x,y)=>[p[0]+t*(u[0]*x+v[0]*y),p[1]+t*(u[1]*x+v[1]*y),
    p[2]+t*(u[2]*x+v[2]*y)],(_,x,y)=>
    light(color,u[0]*x+v[0]*y,u[1]*x+v[1]*y))
  }
  function ball(at,x,y,z,rx,ry,rz,col,n=count){
   const rows=close&&n>=7?[[-1,.001],[-.86,.51],[-.55,.837],[0,1],[.55,.837],[.86,.51],[1,.001]]:
    near?[[-1,.001],[-.68,.733],[0,1],[.68,.733],[1,.001]]:
    [[-1,.05],[-.31,.96],[.43,.91],[1,.04]];
   loft(rows,n,([v,r],a,b)=>at(x+a*r*rx,y+b*r*ry,z+v*rz),([v],a,b)=>light(col,a,b-.69*abs(v)**3))
  }
  return {close,near,mid,count,line,panel,box,loft,light,tube,ball}
 }
 const world=(x,y,z)=>[x,y,z];
 function hound(g,rig,t,hand,shade,contact){
  const {close,near,mid,count,line,loft,light,tube,ball}=g;
  const {center,at,shoulder,hip,paws,head,muzzle,neck,collar,clip,tail,sniff,bob,curious}=rig;
  const saddle=[73,46,33],gold=[169,95,45],chest=[220,193,157],fur=[191,127,63];
  const dark=[43,30,28],white=[221,201,174];
  const x=abs(center.dx),z=abs(center.dz);
  if(contact)contact(center.x,center.z,center.dx,center.dz,.577,1.244,.36);
  else shade(center.x,center.z,.41+.58*x,.41+.58*z,.17,.89);
  for(const {fore,top,knee,ankle,paw,planted,mark} of paws){
   if(planted&&mid){
    if(contact)contact(paw[0],paw[2],mark.dx,mark.dz,.159,.223,.61);
    else shade(paw[0],paw[2],.128+.061*x,.128+.061*z,.172,.67)
   }
   if(mid){
    const shoulderRadius=fore>0?.055:.076;
    tube(top,knee,shoulderRadius,fore>0?.034:.046,gold,close?11:count,true,true);
    tube(knee,ankle,fore>0?.034:.043,.021,fore>0?fur:gold,count,true);
    tube(ankle,paw,.022,.019,chest,count);
    const foot=(u,v,w)=>[paw[0]+mark.dz*u+mark.dx*w,paw[1]+v,paw[2]-mark.dx*u+mark.dz*w];
    ball(foot,0,.023,.013,.032,.023,.053,white,close?8:5);
    if(close)for(const i of [-1,1])line(foot(.009*i,.027,.051),foot(.009*i,.01,.055),.003,[140,107,84])
   }else{
    tube(top,knee,.051,.032,gold,4);tube(knee,paw,.032,.022,chest,4)
   }
  }
  // Taper at the waist, widen at the ribs, then turn the white bib up
  // into the neck. The dark saddle only covers the upper back.
  const ribs=[[-.272,hip,.018,.049],[-.232,hip,.092,.105],[-.153,hip,.114,.124],
   [-.052,hip+.009,.097,.104],[.042,shoulder+.002,.111,.124],
   [.135,shoulder,.12,.152],[.203,shoulder+.004,.1,.135],[.261,shoulder+.01,.046,.073]];
  loft(ribs,near?12:count,([w,y,rx,ry],u,v)=>at(rx*u,y+v*ry,w),([w],u,v)=>
   light(w>.19||v<-.72?chest:v>(w<-.2?.34:-.08)?saddle:gold,u,v));
  tube(neck,head,.105,.084,chest,count,true);
  loft([.091,.124],near?14:count,(w,u,v)=>at(.125*u,shoulder+.157*v,w),(_,a,b)=>light(red,a,b));
  if(near)loft([.096,.101],14,(w,u,v)=>at(.126*u,shoulder+.159*v,w),(_,a,b)=>light(brass,a,b));
  const axis=unit(sub(head,neck));
  tube(add(collar,axis,-.023),add(collar,axis,.023),.104,.103,red,count);
  if(mid){
   tube(add(collar,axis,-.021),add(collar,axis,-.015),.105,.105,brass,count);
   ball(world,...add(collar,[0,-.112,0]),.018,.025,.017,brass,6)
  }
  const pant=near?(1-sniff)*(.78+.18*sin(7.18*t)+.04*sin(13*t)):0;
  ball(muzzle,0,0,0,.106,.111,.117,gold,near?14:count);
  if(near){
   ball(muzzle,0,-.056,.097,.062,.046,.073,dark,9);
   ball(muzzle,0,-.072-.019*pant,.107,.049,.027,.068,white,10);
   if(pant>.15){
    const pink=[178,78,72];
    ball(muzzle,0,-.071-.019*pant,.156,.026,.014,.034,pink,7);
    ball(muzzle,0,-.076-.023*pant,.176,.023,.012,.019,[207,105,94],7);
    line(muzzle(0,-.065-.019*pant,.164),muzzle(0,-.068-.023*pant,.19),.0021,[152,64,53])
   }
   loft([[.05,.058,.058,-.032],[.096,.065,.052,-.022],[.123,.062,.049,-.021],
    [.166,.05,.034,-.021],[.184,.032,.025,-.019],[.19,.002,.006,-.019]],
    12,([z,rx,ry,h],u,v)=>muzzle(u*rx,h+ry*v,z),(_,u,v)=>light(chest,u,v));
   ball(muzzle,0,-.012,.183,.037,.025,.028,dark,10);
   for(const side of [-1,1]){
    ball(muzzle,.019*side,-.014,.205,.008,.006,.005,[15,12,13],5);
    if(close){
     for(let j=0;j<3;j++)ball(muzzle,side*(.057-j*.0045),-.036+(j%2)*.009,.129+j*.012,.0026,.0024,.0026,[86,62,52],4)
    }
   }
  }else{
   ball(muzzle,0,-.035,.109,.069,.058,.091,chest);
   ball(muzzle,0,-.009,.183,.042,.027,.028,dark)
  }
  if(mid){
   ball(muzzle,0,.025,.094,.024,.071,.027,white);
   for(const side of [-1,1]){
    const flap=.016*sin(t*7+side)+.37*bob;
    if(near){
     // The base of each ear remains fixed to the skull as the tapered
     // end follows the weight of the head a fraction of a beat later.
     const f=flap-.011*curious;
     loft([[.068,.074,-.045,.022,.027],[.04,.098,-.038,.032,.056],
      [.004,.107,-.032,.027,.061],[-.064+f*.5,.118,-.043+.026*sniff,.021,.056],
      [-.123+f,.103,-.053+.043*sniff,.016,.036],[-.135+f,.098,-.056+.045*sniff,.005,.013]],
      9,([y,x,z,w,d],u,v)=>muzzle(side*(x+u*w),y,z+v*d),(_,u,v,i)=>
       light(tint(saddle,.873+.321*max(0,v)+.038*i),side*u,v*.46));
     const phase=t+(side>0?.009:0);
     const blink=smooth((.108-abs((phase+.3)%4.877-2.48))/.083);
     ball(muzzle,side*.066,.028,.084,.023,.019,.017,[105,60,32],7);
     ball(muzzle,side*.069,.027,.087,.016,.016-.014*blink,.017,dark,8);
     ball(muzzle,side*.076,.027,.1,.01,.011-.009*blink,.007,[39,24,18],6)
    }else{
     tube(muzzle(side*.078,.061,-.05),muzzle(side*.109,-.078+flap,-.036+.055*sniff),
       .051,.039,saddle,5,true);
     ball(muzzle,side*.067,.027,.085,.018,.017,.019,dark,7)
    }
    if(near){
     const blink=smooth((.108-abs((t+(side>0?.009:0)+.3)%4.877-2.48))/.083);
     if(blink<.8)ball(muzzle,side*.077,.031,.106,.004,.004,.005,white,5);
     ball(muzzle,side*.061,.056,.073,.022,.011,.015,fur,6);
     line(muzzle(side*.058,-.055,.084),muzzle(side*.039,-.048,.158),.006,dark)
    }
   }
  }
  if(near){
   const rows=tail.map((p,i)=>{
    const axis=unit(sub(tail[min(i+1,6)],tail[max(i-1,0)]));
    const side=unit(cross(axis,[center.dz,0,-center.dx])),normal=cross(axis,side);
    return [p,side,normal,i===6?.003:.037-.0043*i]
   });
   loft(rows,7,([p,side,normal,r],x,y)=>add(add(p,side,r*x),normal,r*y),
    (_,u,v,i)=>light(i>4?white:i<3?saddle:gold,u,v))
  }else for(let i=1;i<tail.length;i++)tube(tail[i-1],tail[i],.037-.0045*(i-1),.037-.0045*i,
   i>4?white:i<3?saddle:gold,4);
  // The same clip moves down with the collar as the dog follows a scent.
  const join=hand.end;
  let prev=join;
  for(let j=1,n=near?13:6;j<=n;j++){
   const p=leadPoint(rig,join,j/n);
   line(prev,p,.013,red);prev=p
  }
  if(mid){
   const [a,b]=hand.through;
   line(a,b,.018,red);
   for(const side of [a,b]){
    const near=add(side,sub(side,hand.grip),.293),tip=lerp(near,join,.292);
    line(side,tip,.016,red);line(tip,join,.015,red)
   }
   if(near){
    tube(lerp(join,a,.026),lerp(join,b,.208),.011,.01,brass,5);
    const ring=at(0,shoulder+.157,.114);
    tube(add(ring,[-.022,0,0]),add(ring,[.022,0,0]),.009,.008,brass,7)
   }
   tube(clip,at(0,shoulder+.143,.114),.011,.009,brass,6)
  }
 }
 // Finger targets are expressed on the thing being held. A fingertip
 // follows a shutter, lens barrel or parcel edge even as the wrist turns.
 // Units are fractions of stature, like the gait. Geometry is reserved
 // for close views. The coarser hand still uses the same palm position.
 function leadPoint(rig,join,u){
  const {clip,center}=rig,p=lerp(join,clip,u);
  // The harness is on top of the spine. Give the lead a soft sideways
  // bow toward the handler and keep its final tangent above the dog.
  const arc=4*u*(1-u),h=join[1]-clip[1];
  p[1]-=arc*max(.013,min(.084,.198*(h-.014)));
  p[0]-=.069*arc*center.dz;p[2]+=.069*arc*center.dx;
  return p
 }
 function fingerAxis(arm){
  const up=unit(sub(arm.grip,arm.wrist));
  return unit(cross(up,abs(up[2])<.895?[0,0,1]:[0,1,0]))
 }
 function fingers(g,arm){
  const {sign,grip:p,wrist}=arm;
  const fingers=[];
  const up=unit(sub(p,wrist));
  const root=lerp(wrist,p,.33);
  let thumb;
  if(g.camera){
   const at=g.camera.part;
   if(sign>0){
    // The right index rests over the release, the other fingertips
    // curl around the grip. The trigger compresses with this finger.
    fingers.push([at(.059,.013,.002),at(.057,.036,.004),at(.044,.046,.006),
     at(.033,.045-.004*g.camera.press,.005)]);
    for(let i=1;i<4;i++){
     const v=.0168-.0111*i,u=.033-i*.002;
     fingers.push([at(.057,v,-.002),at(.056,v+.002,.022),at(.051,v+.001,u+.007),at(.036+i*.002,v,u+.007)])
    }
    thumb=[at(.047,-.009,-.018),at(.043,.001,-.027),at(.028,.012,-.027)]
   }else{
    // The supporting palm cradles the focus ring, clear of the glass.
    for(let i=0;i<4;i++){
     const z=.061-.0104*i;
     fingers.push([at(-.012,-.029,z),at(.009,-.029,z),at(.023,-.019,z),at(.031,-.006-i*.0024,z)])
    }
    thumb=[at(-.03,-.023,.037),at(-.031,-.008,.031),at(-.029,.006,.033)]
   }
  }else if(g.prop){
   const at=(x,y,z)=>add(g.prop,[sign*x,y,z]);
   for(let j=0;j<4;j++){
    const d=.027-.011*j;
    fingers.push([at(.109,-.042,d),at(.105,-.051,d),at(.089,-.052,d),at(.073+.002*(j-1)**2,-.051,d)])
   }
   thumb=[at(.112,-.035,-.006),at(.113,-.019,.003),at(.112,-.006,.019)]
  }else if(g.wave){
   const {open,lean}=g.wave;
   const away=unit([.78,0,.63]);
   const along=unit(lerp(up,[lean,1,.048],.68*open));
   const across=unit(cross(along,away)),front=unit(cross(across,along));
   const point=(x,y,z)=>add(add(add(p,across,x),along,y),front,z);
   for(let i=0;i<4;i++){
    const dx=(1.5-i)*.011,length=[.037,.041,.039,.03][i],spread=1+.47*open;
    fingers.push([point(dx,0,0),point(dx*1.14,.014,.002),
     point(dx*spread,length*.783,.004+.009*(1-open)),point(dx*spread,length,.005+.014*(1-open))])
   }
   thumb=[point(.013,-.023,.003),point(.024,-.018,.009),point(.026+.012*open,-.003,.011)]
  }else{
   const axis=g.canopy?.axis||fingerAxis(arm);
   const forward=unit(add(up,axis,-dot(up,axis)));
   const inward=unit(cross(axis,forward));
   const point=(x,y,z)=>add(add(add(p,axis,x),forward,y),inward,z);
   for(let i=0;i<4;i++){
    const dx=(1.5-i)*.011;
    fingers.push([point(dx,.001,.014),point(dx,.014,.009),point(dx,.014,-.003),point(dx,.005,-.013)])
   }
   thumb=[point(.012,-.021,-.005),point(.017,-.012,-.01),point(.016,.003,-.014)]
  }
  return {fingers,thumb,root}
 }
 function hand(o,g,arm,place,size,skin){
  const {fingers:rows,thumb,root}=fingers(g,arm);
  const {wrist,grip}=arm;
  const center=lerp(rows[1][0],rows[2][0],.5);
  const axis=unit(sub(center,wrist)),fan=unit(sub(rows[0][0],rows[3][0]));
  const normal=unit(cross(axis,fan)),side=unit(cross(normal,axis));
  const edge=add(center,axis,.005);
  const n=o.close?8:6;
  const palm=[[add(wrist,axis,-.006),.013,.012,.848],[wrist,.0141,.0127,.958],
   [root,.0186,.0133,.978],[lerp(root,center,.64),.023,.012,1.019],
   [center,.0218,.0089,.962],[edge,.012,.004,.862]];
  o.loft(palm,n,([p,w,d],x,y)=>place(...add(add(p,side,x*w),normal,y*d)),
   ([,,,shade],x,y)=>o.light(tint(skin,shade),side[0]*x+normal[0]*y,side[1]*x+normal[1]*y));
  const connect=(a,b,from,to,k)=>o.tube(place(...lerp(a,b,-.104)),place(...lerp(a,b,1.11)),
   size*from,size*to,tint(skin,k),o.close?5:4);
  for(const [i,[a,b,c,d]] of rows.entries()){
   const r=i===3?.00468:.00521;
   connect(a,b,r*1.15,r*1.038,.971);
   if(o.close){
    connect(b,c,r*1.065,r*.92,1.051);
    connect(c,d,r*.973,r*.833,.988)
   }else connect(b,d,r*1.048,r*.796,.986)
  }
  connect(lerp(wrist,center,.203),thumb[0],.01,.0089,.971);
  connect(thumb[0],thumb[1],.0089,.0077,.953);
  connect(thumb[1],thumb[2],.0078,.0065,1.049)
 }
 function tailored(o,p,q,color,size,sign,short,upper,skin){
  const axis=unit(sub(q,p)),side=unit(cross(axis,abs(axis[2])>.92?[0,1,0]:[0,0,1])),front=cross(axis,side);
  const rows=skin?(upper?[
   [-.092,.008,.83],[0,.026,.987],[.203,.032,1.081],[.475,.029,.971],[.812,.023,.943],
   [.974,.024,.885],[1.073,.019,.847],[1.124,.003,.688]]:[
   [-.125,.006,.744],[-.065,.019,.877],[.003,.023,.925],[.169,.025,.996],[.404,.0235,1.004],
   [.509,.021,.976],[.849,.0157,.949],[.96,.0145,.921],[1.042,.014,.833]]):
   short?[[-.135,.006,.992],[-.092,.027,1.081],[.005,.039,1.16],[.194,.042,1.052],
   [.447,.039,.943],[.573,.037,.903],[.596,.038,.987],[.641,.037,.941],[.645,.029,.727]]:
   upper?[[-.136,.006,.896],[-.103,.028,1.09],[-.036,.038,1.093],
    [.071,.042,1.099],[.219,.041,1.044],[.499,.036,.974],
    [.671,.033,.854],[.717,.037,.998],[.774,.035,.911],[.879,.032,.881],
    [.987,.033,.811],[1.081,.027,.772],[1.145,.009,.73]]:
    [[-.124,.007,.767],[-.066,.024,.893],[.032,.033,.883],
     [.106,.032,.874],[.176,.034,.96],[.276,.031,.837],[.364,.032,.977],
     [.592,.029,.946],[.773,.027,.948],[.848,.026,.853],[.858,.024,.724],
     [.866,.0236,.871],[.965,.023,.804],[.97,.016,.632]];
  o.loft(rows,o.close?9:7,([k,r],x,y)=>{
   const wrinkle=skin?0:.06*sin(23*k+sign+3.4*y)*sin(k*PI);
   const point=lerp(p,q,k+wrinkle*.43),len=size*r*(1+wrinkle*.344);
   return add(add(point,side,x*len),front,y*len*(skin?.964:1.061))
  },([k,r,v],x,y)=>{
   const a=x*side[0]+y*front[0],b=x*side[1]+y*front[1];
   const stitch=!skin&&x*sign>.941?.947:1;
   return o.light(tint(color,v*stitch),a,b)
  })
 }
 function sleeves(o,g,a,place){
  const {mid,count,tube,line}=o;
  const size=a.height,wear=StreetCast.profile(g.quay.outfit),coat=wear.coat,skin=wear.skin;
  for(const arm of g.grasps){
   const {sign,shoulder,elbow,wrist,grip}=arm;
   const p=place(...shoulder),q=place(...elbow),r=place(...wrist),s=place(...grip);
   if(!mid){
    line(p,q,.076*size,coat);line(q,r,.047*size,wear.sleeves?skin:coat);line(r,s,.033*size,skin);continue
   }
   if(o.near){
    const bare=wear.sleeves||wear.bare;
    tailored(o,p,q,bare?skin:coat,size,sign,false,true,bare);
    if(wear.sleeves&&!wear.bare)tailored(o,p,q,coat,size,sign,true,true,false);
    tailored(o,q,r,bare?skin:coat,size,sign,false,false,bare);
    hand(o,g,arm,place,size,skin)
   }else{
    if(wear.sleeves||wear.bare){
     tube(p,q,.029*size,.024*size,skin,count,true);
     if(!wear.bare)tube(p,lerp(p,q,.655),.041*size,.036*size,coat,count,true)
    }else tube(p,q,.041*size,.033*size,coat,count,true);
    tube(q,r,(wear.sleeves?.024:.032)*size,(wear.sleeves?.015:.02)*size,
     wear.sleeves||wear.bare?skin:coat,count,true);
    tube(r,g.wave?add(s,unit(sub(s,r)),.046*size):s,.016*size,.022*size,skin,count,true)
   }
  }
 }
 function camera(o,g,a,h,place,local){
  const {box,tube,line,near,mid}=o,size=a.height;
  const old=h.year<1950,metal=old?brass:[133,141,145],leather=old?[80,47,30]:ink;
  const cylinder=(from,to,r,col)=>tube(local(0,0,from),local(0,0,to),r*size,r*size,col,near?12:6);
  box(local,0,0,0,.095,.061,.045,leather);
  box(local,.038,-.003,.009,.024,.062,.045,[50,45,44]);
  box(local,0,.026,0,.094,.011,.048,metal);
  box(local,0,.034,-.006,.032,.017,.041,ink);
  cylinder(.017,.076,.026,ink);
  if(near)cylinder(.036,.048,.0275,[38,41,52]);
  if(!mid)return;
  cylinder(.024,.029,.0276,metal);
  cylinder(.039,.05,.027,[57,60,65]);
  cylinder(.064,.067,.0268,red);
  cylinder(.074,.077,.025,[94,110,111]);
  const ring=(r,depth,col)=>{
   const p=k=>local(r*sin(k*TAU/12),r*cos(k*TAU/12),depth);
   for(let j=0;j<6;j++)o.panel(p(2*j),p(2*j+1),p(2*j+2),local(0,0,depth),col)
  };
  ring(.025,.077,ink);ring(.019,.0776,[35,66,83]);ring(.013,.078,[21,41,60]);
  box(local,.033,.036-.004*g.camera.press,.004,.012,.012,.014,metal);
  box(local,-.012,0,-.023,.058,.039,.004,h.year<1998?leather:[39,50,54]);
  if(near){
   box(local,0,.034,-.027,.024,.016,.006,[28,26,34]);
   box(local,0,.034,-.03,.014,.01,.002,[61,84,94]);
   const gold=old?[135,95,57]:[187,176,148];
   for(let i=0;i<9;i++){
    const theta=i*TAU/9;
    const at=d=>local(.0271*cos(theta),.0271*sin(theta),d);
    line(at(.039),at(.049),.0027,[31,32,40])
   }
   if(h.year>=1998){
    const q=g.camera.review;
    box(local,-.012,0,-.025,.053,.036,.002,[42+53*q,66+69*q,82+81*q]);
    box(local,-.012,-.006,-.026,.053,.009,.002,[28+15*q,45+44*q,63+38*q]);
    box(local,-.012,.009,-.026,.053,.005,.002,[94+96*q,89+57*q,83+36*q]);
    box(local,.0195,.011,-.023,.004,.004,.002,g.camera.press>.45?[214,135,65]:gold)
   }else{
    box(local,-.009,-.003,-.024,.029,.018,.003,gold);
    box(local,-.009,-.003,-.026,.024,.014,.002,[113,73,47])
   }
  }
  for(const i of [-1,1]){
   const p=place(g.chestX+i*.057,g.chestY+.027,g.chestZ-.011),q=local(.048*i,.016,0);
   const neck=place(g.chestX+i*.057,g.chestY+.031,g.chestZ+.03);
   const start=place(g.chestX+i*.073,g.chestY+.011,g.chestZ+.065);
   line(p,neck,.013,leather);line(neck,start,.013,leather);
   let previous=start;
   for(let j=1;j<=6;j++){
    const f=j/6,h=4*f*(1-f),pt=lerp(start,q,f);
    pt[1]-=h*(.029+.067*g.camera.lift);
    line(previous,pt,j===3?.016:.009,j===3?metal:leather);
    previous=pt
   }
  }
  if(near){
   box(local,-.009,.009,.079,.008,.006,.002,[143,198,198]);
   box(local,-.034,.036,-.003,.016,.01,.022,ink)
  }
 }
 function parcels(o,h,local){
  const {box,mid}=o,kraft=[175,116,67],label=[239,222,185];
  box(local,0,0,0,.214,.093,.141,kraft);
  box(local,.012,.072,-.006,.166,.05,.119,[211,161,98]);
  if(!mid)return;
  box(local,0,0,0,.022,.095,.143,[222,185,122]);
  box(local,.009,.073,-.006,.006,.052,.122,red);
  box(local,.011,.072,-.003,.168,.053,.005,red);
  box(local,-.053,.007,.071,.057,.039,.002,label);
  if(o.close){
   if(h.year>1977)for(let j=0;j<10;j++)
    box(local,-.074+.0045*j,.002,.0728,j%3?.0013:.0025,.014,.001,ink);
   box(local,-.061,.017,.0728,.032,.003,.001,[123,81,59]);
   box(local,.096,.022,.071,.024,.023,.002,[128,55,38]);
   box(local,.012,.075,-.006,.168,.004,.12,[151,99,54])
  }
 }
 // The runner and ribs turn about the handle before the canopy opens.
 // A closed umbrella stays in that hand when the rain lets up.
 function umbrella(o,g,a,t,place){
  const {grip,open,axis,angle}=g.canopy;
  const shade=[[121,40,52],[34,78,92],[189,116,28]][a.slot===1?0:a.slot===8?1:2];
  const x=unit(cross(axis,[0,-sin(angle),cos(angle)]));
  const z=cross(x,axis);
  const point=(distance,r=0,u=0)=>{
   const mark=add(add(add(grip,axis,distance),x,r*cos(u)),z,r*sin(u));
   return place(...mark)
  };
  const cap=.433,metal=[89,81,75];
  o.line(point(-.066),point(cap+.013),.012,metal);
  o.line(point(-.016),point(-.067),.028,[99,63,43]);
  const r=.018+.23*open,h=.12+.184*(1-open)**2,n=o.near?16:8;
  const seam=i=>i*TAU/n;
  for(let i=0;i<n;i++){
   const a=seam(i),b=seam(i+1);
   const arm=(angle,index)=>point(cap-h+(index%2?.006:0)*open,r,angle);
   const panel=tint(shade,.86+.16*sin(a)+.076*(i%2));
   const mid=u=>point(cap-.292*h,r*.67,u),tip=point(cap);
   o.panel(arm(a,i),arm(b,i+1),mid(b),mid(a),panel);
   o.panel(mid(a),mid(b),tip,tip,tint(panel,1.216));
   if(o.near&&open>.05&&i%2===0){
    o.line(point(cap-h),mid(a),.0056,metal);
    o.line(mid(a),arm(a,i),.0064,tint(shade,.76))
   }
  }
 }
 // Keep the scarves and collars close to the shirt through the turn.
 // Tailoring is tied to these three modern outfits, not to a camera angle.
 function collar(o,g,a,place){
  if(!o.near)return;
  const visitor=a.slot===5,photographer=a.slot===0;
  const cloth=visitor?[167,83,38]:photographer?[20,65,77]:[35,53,83];
  const trim=visitor?[230,177,98]:photographer?[64,122,128]:[151,152,141];
  const at=(x,y,z)=>{
   const h=g.chestY+y,twist=g.chestTurn+g.twist*(smooth((h-.503)/.241)-1);
   const c=cos(twist),s=sin(twist);
   return place(g.chestX+x*c+z*s,h,g.chestZ+z*c-x*s)
  };
  const high=visitor?.049:photographer?.043:.038;
  const rows=[[-.016,.09,.07,.72],[-.003,.109,.084,.936],[.016,.097,.076,1.081],
   [.018,.098,.077,1.234],[.021,.096,.074,1.096],[.03,.068,.06,.952],
   [high,.049,.047,1.056],[high+.003,.036,.034,1.016],[.006,.027,.028,.712]];
  o.loft(rows,o.close?14:10,([h,w,d],x,z)=>{
   const fall=max(0,z)*(.008+.018*smooth((.03-h)/.025));
   return at(x*w,h-fall+.008*x,.004+z*d)
  },([,,,shade],x,z,i)=>o.light(tint(i===3?trim:cloth,shade),x,z*.276));
  if(visitor){
   const drop=.003*sin(g.phase*TAU)+.006*g.quay.wind;
   const scarf=(x,y,d)=>at(x,y,.09+d+drop*(-y*5));
   o.panel(scarf(-.023,-.146,.002),scarf(.002,-.157,.004),
    scarf(.027,-.022,0),scarf(-.012,-.017,0),cloth);
   o.panel(scarf(-.019,-.127,.003),scarf(.007,-.138,.005),
    scarf(.008,-.133,.005),scarf(-.018,-.122,.003),trim);
   o.panel(scarf(.015,-.087,.004),scarf(.042,-.082,0),
    scarf(.016,-.014,.001),scarf(-.011,-.018,.001),tint(cloth,1.33));
   o.ball(at,.006,-.024,.084,.019,.016,.018,cloth,6)
  }else{
   for(const side of [-1,1]){
    const a=at(.065*side,.017,.063),b=at(.015*side,.006,.082);
    const c=at(.008*side,-.032,.089),d=at(.048*side,-.036,.081);
    o.panel(a,b,c,d,tint(cloth,side<0?1.18:1.097));
    o.line(b,c,.0037,trim)
   }
   o.line(at(0,-.023,.088),at(0,-.089,.091),.007,cloth);
   o.ball(at,0,-.048,.09,.003,.004,.003,trim,5)
  }
 }
 function held(a,h,P,beam,face,shade,contact){
  const g=a.pose;
  const tailor=a.block===0&&(a.slot===0&&a.outfit===10||a.slot===5&&a.outfit===21||a.slot===6&&a.outfit===3);
  if(!g||!g.grasps&&!tailor)return;
  const depth=P(a.x,ground,a.z)[2],o=geometry(P,beam,face,depth);
  // The torso can twist progressively from the waist up. Prop, grips
  // and bent elbows rotate as a single rigid frame at shoulder height.
  const co=cos(g.twist),si=sin(g.twist);
  const place=(x,y,z)=>{
   if(g.twist)[x,z]=[x*co+z*si,z*co-x*si];
   return [a.x+a.height*(a.dz*x+a.dx*z),ground+a.height*y,a.z+a.height*(a.dz*z-a.dx*x)]
  };
  if(tailor)collar(o,g,a,place);
  if(!g.grasps)return;
  sleeves(o,g,a,place);
  if(a.kind==='dog'){
   const rig=dog(a,h.elapsed);
   const arm=g.grasps[0],grip=place(...arm.grip);
   const axis=fingerAxis(arm);
   const through=[-1,1].map(i=>place(...add(arm.grip,axis,i*.025)));
   const end=place(...add(arm.grip,[.001,-.043,.028]));
   hound(o,rig,h.elapsed,{grip,through,end},shade,contact);
   return
  }
  if(g.canopy){umbrella(o,g,a,h.elapsed,place);return}
  if(g.wave)return;
  const p=g.prop,local=g.camera?(x,y,z)=>place(...g.camera.part(x,y,z)):(x,y,z)=>place(x+p[0],y+p[1],z+p[2]);
  if(a.kind==='camera')camera(o,g,a,h,place,local);
  else if(a.kind==='courier')parcels(o,h,local)
 }
 // Cantilever the roof from the rail side. The open span leaves both the
 // path and the view over the water clear. Each shelter is a permanent
 // landmark, including in dry weather when no one is waiting beneath it.
 function shelter(block,mid,h,P,beam,face,shade){
  if(!h.objects?.pier)return;
  const timber=h.objects.pier.state==='timber',future=h.objects.pier.state==='raised walk';
  const z=mid-15.5,x=338.43,depth=P(x,ground,z)[2];
  const o=geometry(P,beam,face,depth);
  const colors=[[137,46,33],[38,81,81],[51,75,116],[103,49,46],[88,105,67],[174,103,39]];
  const cloth=colors[block]||colors[0],post=timber?[107,69,46]:future?[113,132,147]:[57,60,64];
  const length=2.07+.19*(block%3),peak=2.98+.08*(block%2);
  const low=peak-(future?.13:.44),edge=x-2.06;
  const point=(u,v,d)=>[x+u,v,z+d];
  for(const side of [-1,1]){
   const d=side*(length-.24);
   o.box(point,0,(peak+ground)*.5,d,.099,peak-ground,.115,post);
   o.box(point,0,.295,d,.155,.264,.16,post);
   o.line(point(0,peak-.91,d),point(-1.29,low+.135,d),.063,post);
   o.line(point(.13,peak,d),point(-2.066,low-.02,d),.067,post);
   if(depth<32)shade(x,z+d,.44,.48,.173,.78)
  }
  const count=timber?10:future?4:12;
  for(let i=0;i<count;i++){
   const a=z-length+2*length*i/count,b=z-length+2*length*(i+1)/count;
   const panel=timber||block%2===0?i%2?cloth:cream:tint(cloth,i%2?1.1:.94);
   o.panel([x+.16,peak,a],[x+.16,peak,b],[edge,low,b],[edge,low,a],panel);
   const drop=future?.07:.17;
   o.panel([edge,low,a],[edge,low,b],[edge,low-drop,b],[edge,low-drop,a],tint(panel,.78))
  }
  o.line([edge,low,z-length],[edge,low,z+length],.043,post);
  o.line([x+.16,peak,z-length],[x+.16,peak,z+length],.068,post)
 }
 return {pose,dog,held,shelter,fingers,leadPoint}
})();
if(typeof module==='object'&&module.exports&&typeof document==='undefined')module.exports=QuayDetails;
