'use strict';

// Driver's eye for the 2026 GT. Local units are centred on the steering
// column. Camera state and simulation data are read only.
const Cabin=(()=>{
 const pi=Math.PI, {sin,cos,min,max,abs}=Math;
 const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x));
 const line=(c,x0,y0,x1,y1,...colors)=>{
  const g=c.createLinearGradient(x0,y0,x1,y1);
  for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i]);
  return g
 };
 const light=(c,x,y,r,...colors)=>{
  const g=c.createRadialGradient(x,y,0,x,y,r);
  for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i]);
  return g
 };
 function path(c,p,fill,edge,width=1){
  c.beginPath();c.moveTo(...p[0]);
  for(let i=1;i<p.length;i++){
   const a=p[i];
   if(a.length===2)c.lineTo(...a);
   else if(a.length===4)c.quadraticCurveTo(...a);
   else c.bezierCurveTo(...a)
  }
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
 }
 function disk(c,x,y,r,fill,edge,width=1){
  c.beginPath();c.arc(x,y,r,0,2*pi);
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
 }
 function arc(c,x,y,r,a,b,color,width){
  c.beginPath();c.arc(x,y,r,a,b);
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 function type(c,text,x,y,size,color,family='Mono, monospace'){
  c.font=size+'px '+family;c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=color;c.fillText(text,x,y)
 }

 // Street rain is drawn in the world pass. Water on the glass has a
 // different clock: beads drain under gravity and faster ones are pushed
 // outward by the slipstream. Sampling only time and signed wheel distance
 // keeps a paused, skipped or repeated frame independent of render order.
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
 let beads;
 function wetGlass(c,w,h,s,pan,lit){
  const intensity=s.land?.harbour?clamp(s.history?.weather?.rain||0):s.land?.id==='uk'?1:0;
  if(!s.free||intensity<.01||reduced?.matches||typeof Vistas!=='undefined'&&Vistas.reduced())return;
  if(!beads){
   let seed=5213;
   const unit=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
   beads=Array.from({length:214},(_,i)=>{
    const top=i%5<2,side=unit()<.5?-1:1,run=i%3===1;
    const x=top?.157+.686*unit():.5+side*(.307+.148*unit());
    return {x,y:top?.025+.185*unit():.046+.568*unit(),run,
     size:.68+3.28*unit()**2.25,offset:unit(),wind:.68+.74*unit(),lean:unit()-.5}
   })
  }
  const narrow=clamp((w/h-.53)/.96),tilt=clamp(pan*.47,-.44,.44);
  const a=.039+.105*narrow,b=-.052+.021*narrow;
  const t=s.time||0,road=s.tyreTravel||0,air=clamp(((s.speed||0)-12)/103);
  const k=clamp(min(w,h)/628,.68,3.6),alpha=c.globalAlpha;
  c.save();
  // Follow the same two pillar curves as the trim, seen from inside.
  c.scale(w,h);c.beginPath();c.moveTo(a+.034+tilt,-.036);
  c.bezierCurveTo(a+.003+tilt,.077,a-.005+tilt,.14,b+.009+.35*tilt,.658);
  c.lineTo(1-b-.009+.35*tilt,.658);
  c.bezierCurveTo(1-a+.005+tilt,.14,1-a-.003+tilt,.077,1-a-.034+tilt,-.036);
  c.closePath();c.clip();c.scale(1/w,1/h);c.lineCap='round';
  for(const q of beads){
   const phase=q.offset+q.wind*(q.run?t*.092+road*.017:t*.221+road*.0012);
   const age=phase-Math.floor(phase),fall=clamp((age-.29)/.71)**2;
   const side=q.x<.5?-1:1;
   const du=q.run?side*.073*q.wind:.012*q.lean;
   const dv=q.run?-.064:.041*q.wind;
   const y=q.y+fall*dv,x=q.x+fall*du+tilt*(1-clamp(y/.658)*.65);
   const r=k*q.size,trail=fall*(q.run?.49:.26);
   // Reserve the entire road-reading area, including the trailing edge
   // of each drop. Feather changes of coverage during a sideways glance.
   const clearX=abs(x-.5)-.31-abs(du)*trail-(2*r+2)/w;
   const clearY=.21-y-abs(dv)*trail-(2*r+2)/h;
   const cover=clamp(max(clearX/.04,clearY/.038));
   const life=clamp(age/.157)*clamp((1-age)/.29);
   const gain=intensity*cover*life*(q.run?.16+.78*air:.73);
   if(gain<.023)continue;
   const px=x*w,py=y*h,edge=lit*clamp(.72+.51*cos(q.offset*15));
   c.globalAlpha=alpha*gain;
   if(trail>.011){
    const tx=trail*du*w,ty=trail*dv*h;
    const wake=[[px-tx,py-ty],[px-.26*tx+q.lean*r,py-.24*ty,px,py]];
    path(c,wake,null,'#0a192d58',max(.9,r*.936));
    path(c,wake,null,'#bbd9ec79',max(.58,r*.39))
   }
   // A sagging drop refracts the bright sky into its lower edge.
   const roll=q.run?.74*side:-.18*q.lean;
   c.beginPath();c.ellipse(px,py,r*.925,r*(1+.57*fall),roll,0,2*pi);
   c.fillStyle='#061a2c83';c.fill();
   arc(c,px,py,r*.82,.16*pi,.86*pi,'#b4daf0b9',max(.56,r*.42));
   disk(c,px-r*.27,py-r*.38,max(.39,r*.264),'#ebf7ffee');
   c.globalAlpha*=edge;
   arc(c,px,py,r*.61,-.92*pi,-.36*pi,'#ffcf90c7',max(.55,r*.49))
  }
  c.restore()
 }

 // Tapered A-pillars, a fragment of the headliner and the edge of the glass.
 // Their vanishing points follow the player's yaw when looking sideways.
 function glass(c,w,h,night,pan,lit){
  const narrow=clamp((w/h-.53)/.96),tilt=clamp(pan*.47,-.44,.44);
  c.save();c.scale(w,h);
  c.fillStyle=line(c,0,0,0,.19,night?'#0c152e60':'#1425364c','#12273812','#0c192100');
  c.fillRect(0,0,1,.19);
  for(const side of [1,-1]){
   c.save();if(side<0){c.translate(1,0);c.scale(-1,1)}
   const d=tilt*side;
   const a=.039+.105*narrow+d,b=-.052+.021*narrow+d*.35;
   const width=.032+.024*narrow;
   const p=[[a+.028,-.036],[a-.004,.077,a-.013,.14,b,.658],[b-.01,.727],
    [b-width,.767],[a-width+.007,.11,a-width+.012,-.04]];
   path(c,p,line(c,a-width,0,a,.019,'#070810','#202432','#090915','#303640','#111321'));
   path(c,[[a+.025,-.04],[a-.004,.077,a-.013,.14,b,.658],[b-.01,.73]],null,
    night?'#080915':'#13151b',.009);
   path(c,[[a+.023,-.04],[a-.007,.077,a-.016,.14,b-.004,.658]],null,
    line(c,0,0,0,.61,'#161724',night?'#7288ae':'#9c989d','#1d212c'),.0022);
   path(c,[[a+.028,-.04],[a+.004,.076,a-.005,.14,b+.01,.658]],null,'#080a1763',.008);
   c.setLineDash([.0032,.0042]);
   path(c,[[a+.004,-.024],[a-.019,.077,a-.024,.14,b-.016,.658]],null,
    night?'#98a7c054':'#d6b99d64',.0011);
   c.setLineDash([]);
   c.globalAlpha*=lit*.42;
   path(c,[[a+.023,-.04],[a-.007,.077,a-.016,.14,b-.004,.658]],null,'#ffb474',.0035);
   c.restore()
  }
  const r=.032+.105*narrow;
  path(c,[[-.1,-.1],[1.1,-.1],[1.1,.014],[1-r+tilt,.013],
   [.72+tilt,.002,.54+tilt,-.001,.36+tilt,.002],[r+tilt,.014],[-.1,.019]],
   '#090b15','#111629',.005);
  c.restore()
 }

 // The reflected camera looks behind the car. Image right remains the
 // driver's right. Project road users through the same district bend as
 // the forward view. Do not spin to the nearest grid line at a corner.
 const rearF=.685,rearH=.253,rearVan=-.113;
 function rearLens(s){
  const x=s.x,z=s.nz,az=s.yaw||0,yaw=Arcade.heading(x,z,az);
  const [east,north]=Arcade.project(x,z),u=sin(yaw),v=cos(yaw);
  const ground=Arcade.rise(x,z),height=1.19+(s.air||0);
  const grade=(Arcade.rise(x-5*sin(az),z-5*cos(az))-ground)/5;
  function point(X,Z,h=0){
   const [a,b]=Arcade.project(X,Z),dx=a-east,dz=b-north;
   const d=-dx*u-dz*v,lateral=dx*v-dz*u;
   const down=height+grade*d+ground-Arcade.rise(X,Z)-h;
   return {d,lateral,down}
  }
  return {x,z,u,v,east,north,height,yaw,point}
 }
 // The mirror has its own tiny projection. Traffic and the finish on the
 // glass are live. Only the most recent fixed street view can be reused.
 let mirror;
 function rearTarget(width,scene){
  const w=width>380?408:width>237?292:196,h=Math.round(w*rearH);
  const bank=typeof images!=='undefined'?images:{};
  const k=['jp','it','eg','in','br','uk','fr','cn','no','au','ke','ca'].indexOf(scene.id);
  const regional=k>=0,source=bank[regional?'regions'+(k>>2):'strand'];
  const tree=bank[typeof foliage!=='undefined'?foliage[scene.L.kind]:'leaf-3'];
  if(mirror&&mirror.w===w&&mirror.net===scene.net&&mirror.source===source&&mirror.tree===tree)return mirror;
  const image=surface(w,h);if(!image)return;
  const c=image.getContext('2d'),ink=c.createImageData(w,h);
  let wall=null;
  if(source){
   const atlas=surface(118,80).getContext('2d',{willReadFrequently:true});
   atlas.drawImage(source,regional?(k&1)*768+5:3,regional?(k&2)*256+12:3,758,488,0,0,118,80);
   wall=atlas.getImageData(0,0,118,80).data
  }
  // Each junction owns one byte of live links, in clockwise order
  // north, east, south, west. Closed links are green banks, never road.
  const links=new Uint8Array(49);
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)links[(i+3)*7+j+3]=
   +Arcade.link(i,j,false)+2*Arcade.link(i,j,true)+4*Arcade.link(i,j-1,false)+8*Arcade.link(i-1,j,true);
  let crown;
  if(tree){
   crown=surface(['palm','desert'].includes(scene.L.kind)?192:96,108);
   const q=crown.getContext('2d');q.imageSmoothingQuality='medium';
   q.drawImage(tree,0,0,crown.width,crown.height)
  }
  return mirror={image,c,ink,w,h,links,tree,crown,wall,net:scene.net,source,depth:new Float32Array(w)}
 }
 function rearGround(target,lens,scene,sky){
  const {w,h,ink,links}=target,rgba=ink.data,{v,u,east,north,height}=lens;
  const horizon=(.5+rearVan)*h,rows=min(h,Math.ceil(horizon+rearF*w*height/142-.5));
  const rural=scene.rural,night=scene.night,amber=['us','br','ca','cn','no','jp'].includes(scene.id);
  // Upper rows share the same directed sky ring. The bank below the
  // horizon also covers the far end of an avenue.
  const {bearing,extent,ring}=scene.vehicleSky;
  for(let i=0;i<w;i++){
   const theta=lens.yaw+pi+bearing*extent-Math.atan(((i+.5)/w-.5)/rearF);
   const f=ring?theta/(2*pi):theta/(2*extent),a=f-Math.floor(f);
   const col=min(sky.w-1,Math.floor(sky.w*(ring?a:1-abs(2*a-1))));
   for(let y=0;y<rows;y++){
    const row=clamp(Math.floor((scene.L.hor-.15*max(0,1-y/horizon))*sky.h),0,sky.h-1);
    const p=(i+y*w)*4,b=sky.data[col+row*sky.w];
    rgba[p]=b&255;rgba[p+1]=(b>>8)&255;rgba[p+2]=(b>>16)&255;rgba[p+3]=255
   }
  }
  // Invert the district warp in two short steps. The tables are the
  // existing metre samples used by the forward street renderer.
  const bend=scene.bends;
  function offset(t,f){
   const k=640+f,i=k|0;
   return t[i]+(t[i+1]-t[i])*(k-i)
  }
  const outerSea=Arcade.shore(3,0,false,1),opposite=Arcade.shore(-3,0,false,-1);
  const farSea=Arcade.shore(0,3,true,1),nearSea=Arcade.shore(0,-3,true,-1);
  for(let y=rows;y<h;y++){
   const unit=height/(y+.5-horizon),d=unit*w*rearF,haze=clamp((d-13)/112);
   const left=east-d*u-.5*(w-1)*v*unit,back=north-d*v+.5*(w-1)*u*unit;
   for(let i=0;i<w;i++){
    let x=left+v*i*unit,z=back-u*i*unit;
    if(bend){
     const X=x,Z=z;
     x=X-offset(bend.x,Z);z=Z-offset(bend.z,x);
     x=X-offset(bend.x,z);z=Z-offset(bend.z,x)
    }
    const a=Math.round(x/108),b=Math.round(z/108),dx=x-108*a,dz=z-108*b;
    const across=min(abs(dx),abs(dz)),along=max(abs(dx),abs(dz));
    const link=abs(a)<=3&&abs(b)<=3&&(along<10||links[(a+3)*7+b+3]&(abs(dx)>abs(dz)?dx>0?2:8:dz>0?1:4));
    let r,g,b1;
    if(link&&across<10){
     const base=(night?29:53)+(night?13:41)*haze+min(.8,10/d)*(((x*2|0)*73^(z*4|0)*17)&7);
     let paint=0;
     if(!rural&&along>10){
      const edge=abs(across-9.5),centre=abs(across-.158);
      const dash=along%7.33<2.5?abs(across-4.8):100;
      // Integrate the line across its local pixel footprint. At a grazing
      // angle the row-to-row displacement dominates the horizontal one.
      const slope=abs(dx)<abs(dz)?abs(x-lens.x):abs(z-lens.z);
      const spread=.074+unit*(.66+.73*slope/height);
      paint=min(1,.19/spread)*(clamp(1-min(edge,centre,dash)/spread)+clamp(1-(across+.158)/spread));
      if(abs(along-13)<1.65&&across<9)paint=max(paint,clamp(1.6-abs(across/1.08-Math.round(across/1.08))*5)*min(1,16/d))
     }
     const yellow=amber&&across<.44;
     r=base+142*paint;g=base-2+(yellow?82:133)*paint;b1=base+(night?15:5)+(yellow?25:117)*paint
    }else if(link&&across<15||along<=15&&across<=10&&(abs(x)>334||abs(z)>334)){
     r=night?67:135;g=r-9;b1=r+(night?12:-21)
    }else if(x>339&&outerSea||x< -339&&opposite||z>339&&farSea||z< -339&&nearSea){
     const wave=(y*53+(i>>3)*7)%21;
     r=(night?27:93)+wave;g=r+19;b1=r+38
    }else{
     r=night?29:88;g=r+9;b1=r+(night?7:-22)
    }
    const p=(y*w+i)*4;
    rgba[p]=r;rgba[p+1]=g;rgba[p+2]=b1;rgba[p+3]=255
   }
  }
 }
 // Frontages use the same 108 m blocks as the main view. Short panels
 // approximate curved masonry. Store one depth per column so a car behind
 // a corner never bleeds through a shop window.
 function rearLots(target,lens,scene){
  const {depth,w,h,wall,ink}=target,rgba=ink.data;
  const F=rearF*w,van=(.5+rearVan)*h;
  const wallHeight=scene.rural?7.3:scene.id==='jp'?7.1:scene.id==='fr'?15.1:12.5;
  depth.fill(Infinity);
  function panel(a,b,shadow){
   if(max(a.d,b.d)<.6||min(a.d,b.d)>144)return;
   const dd=b.d-a.d,dx=b.lateral-a.lateral,dy=b.down-a.down;
   const clip=q=>.5*w+F*(a.lateral+dx*q)/(a.d+dd*q);
   const x0=clip(a.d<.6?(.6-a.d)/dd:0),x1=clip(b.d<.6?(.6-a.d)/dd:1);
   const lo=max(0,Math.ceil(min(x0,x1)-.5)),hi=min(w-1,Math.floor(max(x0,x1)-.5));
   for(let i=lo;i<=hi;i++){
    const t=((i+.5)-w*.5)/F,s=(t*a.d-a.lateral)/(dx-t*dd),d=a.d+dd*s;
    if(!(d>.59&&d<depth[i]))continue;
    depth[i]=d;
    const k=F/d,base=van+k*(a.down+s*dy-.12),top=base-wallHeight*k;
    const haze=.47*clamp((d-31)/92),gain=shadow*(1-haze),tx=clamp((118*s)|0,0,117);
    const start=max(0,Math.round(top)),end=min(h,Math.round(base));
    for(let y=start;y<end;y++){
     const v=min(79,max(0,(80*(y+.5-top)/(base-top))|0));
     const index=4*(v*118+tx),p=4*(y*w+i);
     rgba[p]=gain*(wall?wall[index]:152)+haze*134;
     rgba[p+1]=gain*(wall?wall[index+1]:118)+haze*126;
     rgba[p+2]=gain*(wall?wall[index+2]:97)+haze*117
    }
   }
  }
  // Only the two facing sides of nearby blocks can be seen.
  const a=max(-3,Math.floor((lens.x-144)/108)),b=min(2,Math.floor((lens.x+144)/108));
  const c=max(-3,Math.floor((lens.z-144)/108)),d=min(2,Math.floor((lens.z+144)/108));
  for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){
   if(Arcade.park(i,j))continue;
   const X=i*108+54,Z=j*108+54,dx=lens.x-X,dz=lens.z-Z;
   if(lens.u*dx+lens.v*dz< -65)continue;
   for(const vertical of [true,false]){
    const off=vertical?dx:dz;
    if(abs(off)<37.6)continue;
    const x=vertical?Math.sign(off):0,z=vertical?0:Math.sign(off);
    const wallPoint=k=>lens.point(X+37.6*x-18.8*z*k,Z+37.6*z+18.8*x*k);
    const shadow=scene.night?.79:.75+x*.16+z*.097;
    let prev=wallPoint(-2);
    for(let k=-1;k<=2;k++){
     const next=wallPoint(k);panel(prev,next,shadow);prev=next
    }
   }
  }
 }
 // The same kerb and spacing as cityWalk. A single crown sample is
 // enough in the glass. Trees outside the road network are not invented.
 function rearTrees(target,lens,scene){
  const {crown:tree,c,w,h,depth}=target;
  if(!tree)return;
  const F=rearF*w,van=(.5+rearVan)*h,visible=[];
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const x=108*i,z=108*j;
   if(abs(x+40-lens.x)>136||abs(z+40-lens.z)>136)continue;
   for(const rot of [false,true]){
    if(!Arcade.link(i,j,rot))continue;
    const X=x+(rot?54:0),Z=z+(rot?0:54);
    if(abs(X-lens.x)>144||abs(Z-lens.z)>144)continue;
    if((X-lens.x)*lens.u+(Z-lens.z)*lens.v>58)continue;
    for(let side=-1;side<=1;side+=2){
     const bank=scene.L.harbour&&!rot&&X+10*side>289;
     const palm=scene.L.kind==='palm'||scene.L.kind==='desert';
     const water=(rot?j:i)*side===3&&Arcade.shore(i,j,rot,side);
     const seed=((i+6)*13+j+131*scene.L.i)*(rot?4:2)+side;
     for(let k=-3;k<=3;k++){
      const key=abs(seed*17+k);
      if(k%2!==0&&!scene.alpine&&!(palm&&water)||scene.arid&&key%3!==1||scene.id==='jp'&&water&&k===0)continue;
      const px=X+(rot?k*13.55:11.04*side),pz=Z+(rot?11.04*side:k*13.55)+(bank?(rand(key+422)-.5)*2.48:0);
      const dx=px-lens.x,dz=pz-lens.z;
      if(dx*dx+dz*dz>10600)continue;
      const {lateral,down,d}=lens.point(px,pz);
      if(d<1||abs(lateral)>d*.75+10)continue;
      const x=w*.5+F*lateral/d,y=van+F*(down-.1)/d;
      if(depth[clamp(x|0,0,w-1)]<d-1)continue;
      const size=bank?(side<0?12.4+rand(key)*6.2:7.16+rand(key)*3.65):
       (palm?8:scene.id==='jp'?4.1:5.8)+rand(key)*(palm?5:3.3);
      visible.push({x,y,d,height:size*F/d,palm,key})
     }
    }
   }
  }
  c.save();c.globalAlpha=scene.night?.61:.91;
  for(const t of visible.sort((a,b)=>b.d-a.d)){
   const width=(t.palm?.75:scene.L.kind==='cypress'?.49:1.19)*t.height;
   if(t.palm)c.drawImage(tree,(t.key%2)*tree.width*.5,0,tree.width*.5,tree.height,t.x-width*.5,t.y-t.height,width,t.height);
   else c.drawImage(tree,t.x-width*.5,t.y-t.height,width,t.height)
  }
  c.restore()
 }
 // The Old Port rail is just above the reflected horizon. Split the
 // first run around the same gangway opening as the waterfront.
 function rearQuay(t,lens,pier){
  if(t.net.id!=='mtl'||lens.x<247)return;
  const {w,h,c,depth}=t,F=rearF*w,van=(.5+rearVan)*h;
  c.save();c.strokeStyle='#242632bc';
  for(let centre=-270;centre<324;centre+=108){
   if(abs(centre-lens.z)>118)continue;
   let prev;
   const post=(z,broken=false)=>{
    const p=lens.point(338.84,z);
    if(p.d<2||p.d>78||abs(p.lateral)>p.d*.73+4){prev=null;return}
    const k=F/p.d,x=w*.5+k*p.lateral,y=van+k*(p.down-1.18);
    if(depth[clamp(x|0,0,w-1)]<p.d){prev=null;return}
    c.beginPath();c.lineWidth=clamp(.091*k,.44,1.9);
    c.moveTo(x,y+k*1.03);c.lineTo(x,y);
    if(prev&&!broken){
     c.lineTo(prev.x,prev.y);
     c.moveTo(x,y+k*.63);c.lineTo(prev.x,prev.y+prev.k*.63)
    }
    c.stroke();prev={x,y,k}
   };
   for(let z=-44;z<=44;z+=4){
    post(centre+z);
    if(pier&&centre===-270&&z===0){post(centre+1.35);post(centre+3.35,true)}
   }
  }
  c.restore()
 }
 function rearStreet(c,s,sky,scene,width){
  if(!Number.isFinite(s.x+s.nz)||!sky?.data||!scene?.net||!scene.vehicleSky||typeof Arcade==='undefined'||!Arcade.project)return;
  const t=rearTarget(width,scene);
  if(!t)return;
  const pier=!!s.history?.objects?.pier;
  if(t.x!==s.x||t.z!==s.nz||t.yaw!==s.yaw||t.air!==s.air||t.sky!==sky||t.pier!==pier){
   t.lens=rearLens(s);
   rearGround(t,t.lens,scene,sky);
   rearLots(t,t.lens,scene);
   t.c.putImageData(t.ink,0,0);
   rearQuay(t,t.lens,pier);t.pier=pier;
   rearTrees(t,t.lens,scene);
   t.x=s.x;t.z=s.nz;t.yaw=s.yaw;t.air=s.air;t.sky=sky
  }
  c.drawImage(t.image,-.5,-.5,1,1);
  return t
 }
 // Same body colours, proportions and trial filtering as gridCars.
 const rearPaint=['#67809e','#d3b993','#9f261e','#434857','#beb5b0','#355f6a'];
 function rearTraffic(target,s){
  const {lens,depth,w}=target,visible=[];
  for(const car of Arcade.traffic(s.time)){
   if(s.trial&&!car.other)continue;
   const {lateral,d}=lens.point(car.x,car.z);
   if(d<2.5||d>105||abs(lateral)>d*.74+2.4)continue;
   const x=rearF*lateral/d;
   if(depth[clamp(((x+.5)*w)|0,0,w-1)]<d)continue;
   const u=sin(car.a),v=cos(car.a),a=lens.x-car.x,b=lens.z-car.z;
   visible.push({car,x,d,u,v,side:a*v-b*u>0?1:-1,face:a*u+b*v>0?1:-1})
  }
  return visible.sort((a,b)=>b.d-a.d)
 }
 function rearCars(c,t,s,dusk){
  for(const {car,d,u,v,side,face} of rearTraffic(t,s)){
   const p=(a,y,b)=>{
    const q=t.lens.point(car.x+v*a+u*b,car.z-u*a+v*b,y);
    const scale=rearF/max(.6,q.d);
    return [q.lateral*scale,rearVan+q.down*scale/rearH]
   };
   const body=rearPaint[car.key%6],tint='#1b2734';
   const windshield=(a,b,e,f)=>{
    panel(a,b,e,f,tint);
    if(d<43){
     panel(a,b,e,f,line(c,a[0],a[1],f[0],f[1],'#101822','#37455a','#1a2533'));
     path(c,[a,b],null,'#8e8f96',.04/d)
    }
   };
   const roof=1.304+.121*rand(car.key+71)+(rand(car.key+2)>.59?.145:0);
   const panel=(a,b,e,f,col)=>path(c,[a,b,e,f],col);
   panel(p(-1,0,-2.15),p(-1,0,2.15),p(1,0,2.15),p(1,0,-2.15),'#0e0c1899');
   for(const z of [-1.34,1.34])panel(p(.87*side,0,z-.3),p(.87*side,0,z+.3),
    p(.87*side,.45,z+.3),p(.87*side,.45,z-.3),'#16151a');
   panel(p(.91*side,.19,-2.11),p(.91*side,.19,2.11),p(.91*side,.85,2.11),p(.91*side,.85,-2.11),body);
   panel(p(-.91,.84,-2.12),p(-.91,.84,2.12),p(.91,.84,2.12),p(.91,.84,-2.12),body);
   windshield(p(.86*side,.81,-1.6),p(.86*side,.81,1.45),p(.67*side,roof,.63),p(.67*side,roof,-1));
   if(d<43){
    panel(p(.91*side,.19,-2.11),p(.91*side,.19,2.11),p(.91*side,.85,2.11),p(.91*side,.85,-2.11),'#1c111844');
    path(c,[p(.87*side,.81,-.15),p(.69*side,roof,-.15)],null,'#222128',.078/d);
    path(c,[p(.92*side,.58,-2.11),p(.92*side,.58,2.11)],null,'#ffddaf59',.03/d);
    for(const z of [-1.31,1.36]){
     panel(p(.921*side,.05,z-.29),p(.921*side,.05,z+.29),p(.921*side,.46,z+.28),p(.921*side,.46,z-.28),'#131416');
     panel(p(.923*side,.12,z-.19),p(.923*side,.12,z+.19),p(.923*side,.4,z+.18),p(.923*side,.4,z-.18),'#848587')
    }
   }
   const z=2.115*face,to=face>0?.64:-1;
   panel(p(-.9,.19,z),p(.9,.19,z),p(.9,.84,z),p(-.9,.84,z),body);
   windshield(p(-.85,.84,face*1.47),p(.85,.84,face*1.47),p(.67,roof,to),p(-.67,roof,to));
   if(d<43){
    panel(p(-.85,.84,face*1.47),p(.85,.84,face*1.47),p(.9,.84,z),p(-.9,.84,z),'#ffe0bb40');
    path(c,[p(-.9,.81,z),p(.9,.81,z)],null,'#ffe2c284',.031/d);
    panel(p(-.89,.2,z),p(.89,.2,z),p(.89,.32,z),p(-.89,.32,z),'#181c25aa')
   }
   path(c,[p(-.67,roof,to),p(.67,roof,to)],null,dusk>.5?'#a6bddb':'#ffe0b9',.078/d);
   panel(p(-.44,.34,z),p(.44,.34,z),p(.44,.56,z),p(-.44,.56,z),'#212433');
   if(d<39)panel(p(-.21,.32,z),p(.21,.32,z),p(.21,.434,z),p(-.21,.434,z),'#d4c8aa');
   if(dusk>.001){
    c.save();c.globalAlpha*=dusk*.51;
    panel(p(-.91,.19,z),p(.91,.19,z),p(.91,.84,z),p(-.91,.84,z),'#11162b');c.restore()
   }
   for(const a of [-1,1]){
    const color=face>0?'#ffedc0':'#fe5334';
    panel(p(.5*a,.54,z),p(.86*a,.54,z),p(.86*a,.74,z),p(.5*a,.74,z),color);
    if(dusk>.22){
     const [x,y]=p(.68*a,.64,z);
     c.save();c.globalAlpha*=dusk*.37;c.fillStyle=color;
     c.fillRect(x-.18/d,y-.69/d,.36/d,1.38/d);c.restore()
    }
   }
  }
 }
 function brightwork(c,w,h,p,night,r,top){
  const a=.04+.07*r;
  c.save();c.scale(w,h);
  const tint=line(c,0,top,0,.55,night?'#14294433':'#323b4924','#464d5d14','#363f5204');
  const points=[[-.055+p*.41,.75],[a-.032+p*.8,top+.052],[a-.022+p*.8,top+.016,a+.013+p*.8,top+.009],
   [.434+p*.8,top-.015,.818+p*.8,top,.991-a+p*.8,top+.014],
   [1.023-a+p*.8,top+.02,1.042-a+p*.8,top+.062],[1.067+p*.44,.76]];
  path(c,points,tint,'#101111',.018);
  path(c,points,null,line(c,0,top,0,.42,'#d9b893','#3e3024','#b99d83','#292522'),.011);
  c.translate(0,-.004);path(c,points,null,night?'#98aec8':'#fff3d8',.0035);
  c.restore();
 }
 // The stationary rail and the colour of the glass do not depend on
 // the moving road. Reuse one transparent panel at centre gaze. Pans,
 // camera changes and dimensions always retain the live geometry path.
 let rail;
 function openGlass(c,w,h,s,pan,night,passenger,sky,scene,dusk){
  const p=clamp(pan,-.42,.42),r=clamp(w/h-.62),top=.034+.027*r;
  if(!p&&w*h<=2400000){
   if(rail?.width!==w||rail.height!==h||rail.night!==night){
    const face=surface(w,Math.ceil(h*.79));
    if(face){
     brightwork(face.getContext('2d'),w,h,p,night,r,top);
     rail={face,width:w,height:h,night}
    }
   }
   if(rail?.width===w&&rail.height===h&&rail.night===night)c.drawImage(rail.face,0,0);
   else brightwork(c,w,h,p,night,r,top)
  }else brightwork(c,w,h,p,night,r,top);
  const width=min(.232*w,.304*h),height=width*.253;
  const x=w*((passenger?.344:.651)+.8*p),y=top*h+height*.82;
  c.save();c.translate(x,y);c.scale(width,height);
  path(c,[[0,-.91],[0,-.39]],null,'#242120',.041);
  path(c,[[.008,-.91],[.008,-.39]],null,'#c9bc9d',.009);
  c.beginPath();c.moveTo(-.424,-.452);c.lineTo(.424,-.452);
  c.quadraticCurveTo(.49,-.439,.487,-.107);c.lineTo(.48,.209);
  c.quadraticCurveTo(.47,.456,.407,.48);c.lineTo(-.41,.48);
  c.quadraticCurveTo(-.48,.462,-.485,.174);c.lineTo(-.49,-.17);
  c.quadraticCurveTo(-.488,-.439,-.424,-.452);c.closePath();
  c.strokeStyle='#151315';c.lineWidth=.064;c.stroke();
  c.strokeStyle=night?'#7887a5':'#af9170';c.lineWidth=.029;c.stroke();
  c.clip();
  c.fillStyle=night?line(c,0,-.5,0,.49,'#222636','#45567b','#121825','#161c24','#2e2832'):
    line(c,0,-.5,0,.49,'#74808a','#d7b792','#554941','#393036','#403635');
  c.fillRect(-.53,-.5,1.06,1.02);
  const street=rearStreet(c,s,sky,scene,width);
  if(street&&scene.lightAt){
   const {wet,fog}=scene.lightAt;
   if(wet>.01||fog>.08){
    c.save();c.globalAlpha*=clamp(.31*wet+.56*fog);
    c.fillStyle=line(c,0,-.43,0,.47,'#b3c0cf93','#9cadc8c2','#45588276');
    c.fillRect(-.52,-.49,1.04,.99);c.restore()
   }
  }
  if(dusk>.001){
   c.save();c.globalAlpha*=dusk;
   c.fillStyle=line(c,0,-.5,0,.5,'#0e213ec0','#12213d91','#10172b74');
   c.fillRect(-.53,-.5,1.06,1.02);c.restore()
  }
  if(street)rearCars(c,street,s,night?1:dusk);
  c.fillStyle=line(c,-.17,-.47,.11,.53,'#fff9ea28','#4c423706','#13101836');
  c.fillRect(-.5,-.49,1,.98);c.restore()
 }
 function vent(c,x,y,sz,night){
  c.save();c.translate(x,y);c.scale(sz,sz*.87);
  const chrome=line(c,-84,-56,84,65,'#131821','#adb9c7','#323b4b','#0e1015','#a2a2a7','#262630');
  disk(c,0,0,84,'#080b14','#394052',2);
  disk(c,0,0,79,chrome,'#646774',2);
  disk(c,0,0,73,line(c,0,-70,0,80,'#1d2535','#0a0c12','#414658'));
  disk(c,0,0,60,'#060810','#1a212c',3);
  for(let i=-2;i<=2;i++){
   const y=i*19,l=Math.sqrt(60*60-y*y)-4;
   path(c,[[-l,y+6],[-l+1,y],[l+1,y],[l-1,y+6]],line(c,0,y,0,y+6,'#56606e','#181e2b','#10151f'))
  }
  path(c,[[-20,1],[-19,-7],[22,-7],[24,1]],line(c,0,-8,0,0,'#b6bbc1','#3f4759','#11141c'));
  arc(c,0,0,72,pi*.88,pi*1.78,night?'#ec8849':'#c97944',2.8);
  c.restore()
 }

 function deck(c,b,night){
  // Body-coloured leading edge and a long, low dash with a leather brow.
  const sky=night?'#596786':'#e1c9b2',warm=night?'#a8674f':'#a75635';
  const dark=night?'#0a0d19':'#14161f';
  const hood=[[-b,15],[-b,-208],[-b*.71,-264,-b*.21,-302,40,-293],
   [b*.49,-285,b*.76,-270,b,-200],[b,20]];
  path(c,hood,line(c,0,-303,0,-207,sky,night?'#46465f':'#b68a74','#272331','#0c0e16'),sky,1.8);
  for(const d of [-1,1]){
   path(c,[[d*297,-286],[d*432,-282,d*589,-261],[d*767,-208],[d*489,-247]],
    line(c,0,-277,0,-225,'#15152525','#17192991'));
   path(c,[[d*319,-284],[d*491,-278,d*597,-257]],null,'#ffcaa880',2)
  }
  const apron=[[-b,610],[-b,-206],[-790,-244,-548,-250,-347,-249],
   [-204,-258,39,-259,204,-256],[436,-251,690,-235,b,-202],[b,610]];
  path(c,apron,line(c,0,-253,0,35,night?'#252c40':'#5b5758',
   night?'#181d30':'#32333e','#1b1e2c','#0c0d15','#080910'),dark,8);
  const upper=[[-b,-177],[-817,-197,-458,-184,-277,-223],
   [168,-199,356,-201,535,-173],[784,-139,b-178,-132,b,-150]];
  path(c,[...upper,[b,607],[-b,607]],line(c,0,-198,0,39,'#1e2330',dark,'#070810'));
  path(c,upper,null,'#070910',9);
  c.setLineDash([6,4]);c.lineDashOffset=1;
  c.translate(0,-9);path(c,upper,null,night?'#b17451':'#ae6b51',1.7);
  c.translate(0,9);c.setLineDash([]);
  const blade=[[-b,-102],[-725,-142,-590,-139,-295,-93],
   [320,-97],[531,-43,743,-78,b,-101]];
  path(c,blade,null,'#03060e',32);
  path(c,blade,null,line(c,-902,0,979,0,'#22283b','#868b94','#292932','#848da5','#1c2030'),15);
  c.translate(0,6);
  path(c,blade,null,'#17111a',7);
  path(c,blade,null,night?'#ff9855':'#c58052',2.6);
  c.translate(0,-6);
  vent(c,-592,-67,1.05,night);
  vent(c,521,-34,.95,night);
  vent(c,682,-44,.93,night);
  if(typeof Dashboard!=='undefined')Dashboard.trim(c,b,night);

  // The binnacle overhangs the dial faces. Keep the rim and gauge on
  // separate planes, so the instruments remain level with the car.
  const brow=[[-469,27],[-441,-139,-369,-278,-255,-310],
   [-126,-351,114,-349,257,-308],[366,-279,403,-158,441,31]];
  path(c,brow,line(c,0,-342,0,-78,night?'#43516b':'#806f69',
    night?'#222838':'#41434e','#1b1e2f','#10141e','#090b12'),dark,4);
  c.translate(0,14);
  path(c,brow,null,'#060a116b',3);
  c.setLineDash([6,5]);c.lineDashOffset=2;path(c,brow,null,warm,1.5);
  c.setLineDash([]);c.translate(0,-14);
  const recess=[[-406,85],[-379,-124,-353,-208,-276,-243],
   [-150,-303,142,-300,274,-247],[339,-220,368,-113,402,85]];
  path(c,recess,light(c,0,-70,291,'#162238','#060912','#03040b'),'#040611',14);
  path(c,recess,null,line(c,-301,-62,316,-121,'#424759','#0b0d13','#4e5664'),3);

  instrumentFaces(c,night)
 }

 // Curved column paddles follow the outside of the two small dials.
 // A pull tips the blade towards the driver, catching the warm fascia.
 function blade(c,side,pull){
  c.save();c.scale(side,1);
  c.translate(241,-61);c.rotate(.058*pull);c.scale(1-.06*pull,1-.092*pull);c.translate(-241,61);
  const metal=line(c,121,-213,226,-157,'#c4cbd2','#7e8fa4','#343d51','#131b29','#252f3a','#101621');
  const shape=[[253,-30],[239,-91],[246,-140,231,-181,192,-203],
   [178,-211,154,-206,131,-207],[117,-209,119,-231],[122,-265,170,-264],
   [223,-257,283,-201,286,-137],[291,-78,274,-45]];
  path(c,shape,metal,'#070a12',4);
  path(c,[[126,-247],[114,-206,141,-210],[185,-215,210,-199,231,-174],
   [247,-149,244,-116]],null,'#a7b6c8',2);
  if(pull){
   c.save();c.globalAlpha*=pull;
   path(c,shape,line(c,128,-234,231,-141,'#ffdfa9','#dd9a53','#97542d','#573927','#1b202a'));
   path(c,[[130,-212],[186,-216,208,-199,233,-172],[249,-149,245,-115]],null,'#ffdaa4',4);
   c.restore()
  }
  for(let i=0;i<3;i++){
   const x=167+6*i,y=-227+3*i;
   path(c,[[x,y],[x-5,y+8]],null,'#070b13ad',2.5)
  }
  // Keep the engraving inside the rim even with the blade tipped.
  for(const dy of [1.5,0]){
   c.fillStyle=dy?'#fff5dbbc':'#131722';c.fillRect(132,-229+dy,22,4.5);
   if(side>0)c.fillRect(140.75,-238+dy,4.5,22)
  }
  c.restore()
 }

 // Arcade.motor starts the up/down pulse at 1 or .79 and releases at
 // five units per second. Curl in 40 ms and soften the final 110 ms.
 function squeeze(s){
  if(s.reverse||s.velocity<0||!s.paddle||!(s.shift>0))return 0;
  const smooth=t=>t*t*(3-2*t);
  return smooth(clamp(((s.paddle>0?1:.79)-s.shift)/.2))*smooth(clamp(s.shift/.55))
 }

 // Both camera rigs use clockwise rotation in the driver's plane. The
 // rim follows the steering rack, and a grip can move independently of
 // its original spoke. Never accumulate pose in the paint callback.
 const smooth=x=>{const u=clamp(x);return u*u*(3-2*u)};
 // A short acceleration and deceleration at either end of a mostly
 // even slide. Bounded slope also matters on a quick countersteer.
 const slide=t=>t<=0?0:t>=1?1:t<.2?3.125*t*t:t>.8?1-3.125*(1-t)**2:1.25*t-.125;
 function steering(s){
  const input=clamp(s.turn??s.steer??0,-1,1);
  const turn=abs(input)<.00035?0:input,speed=abs(s.speed??s.velocity??0);
  const held=clamp(s.follow??turn,-1,1);
  const follow=abs(held)<.00035?0:held;
  const direct=turn*(.43+.125*turn*turn);
  let angle=direct;
  if(s.free&&!s.lastLight){
   // Arcade.motion already filters steering at 10.3/s and follow at 5/s.
   // Feed in the extra lock over the slower stroke. A tap or a lane
   // correction never needs a hand change. Unwind along the same curve.
   const tight=smooth((85-speed)/21);
   const fine=turn*(.38+.068*turn*turn);
   angle=fine+tight*(.265*turn+.682*follow-fine);
   angle*=1-.38*smooth((speed-105)/148);
   // Cruise can take the end of a street with the arrow keys released.
   if(s.cruise)angle+=.448*clamp((s.turnRate||0)/2.34,-1,1)*(1-abs(turn))*(1-abs(follow));
   // The street grid bends in world space. Even with the keys centred
   // the front wheels trace that bend. Sample the road on each side of
   // the front axle, independently of the wheel and camera animations.
   if(abs(angle)<.448&&s.land?.i&&typeof Arcade!=='undefined'&&Arcade.heading&&speed>0&&Number.isFinite(s.x+s.nz)){
    const a=s.yaw||0,u=sin(a),v=cos(a);
    const ahead=Arcade.heading(s.x+5*u,s.nz+5*v,a);
    const behind=Arcade.heading(s.x-3*u,s.nz-3*v,a);
    // Round only the background bend. At 1080p the resulting rim
    // error stays below .24 px in close-up and a gentle road can reuse
    // its last two meshes. Player steering keeps its full precision.
    const bend=clamp(1.6*(ahead-behind),-.12,.12)*smooth(speed/14);
    angle+=Math.round(bend*768)/768*(1-abs(angle)/.448)
   }
  }
  const amount=abs(angle),sign=Math.sign(angle);
  if(amount<=.45||!s.free||s.lastLight)return {angle,left:angle,right:angle,leftOpen:0,rightOpen:0};
  // The descending hand slides back up the rim while the opposite
  // hand pushes. Once it has closed, it pulls as the high hand resets.
  // These windows are disjoint. At least one grip is fixed to the rim.
  const feed=slide((amount-.45)/.229),reset=slide((amount-.68)/.223);
  const lower=angle-sign*.451*feed,upper=angle-sign*.404*reset;
  const moving=.2+.8*smooth(abs(turn-follow)*8);
  const openLower=4*feed*(1-feed)*moving,openUpper=4*reset*(1-reset)*moving;
  return {angle,left:sign>0?upper:lower,right:sign>0?lower:upper,
   leftOpen:sign>0?openUpper:openLower,rightOpen:sign>0?openLower:openUpper}
 }

 function instrumentFaces(c,night){
  const metal=line(c,-153,-239,143,-79,'#2b3544','#b8c3c9','#283040','#838fa2','#1e2331','#8a7981');
  for(let d of [-1,1]){
   const x=d*171;
   disk(c,x,-144,62,'#121628',metal,3);
   disk(c,x,-144,57,light(c,x,-160,63,'#202b3c','#040910'),'#040710',4);
   arc(c,x,-144,50,.76*pi,2.24*pi,'#313847',4);
   for(let i=0;i<=10;i++){
    const a=(.76+.148*i)*pi;
    arc(c,x,-144,47.5,a-.015,a+.015,'#92a9b9',5)
   }
   type(c,d<0?'LOAD':'GEAR',x,-170,12,'#aec3d0')
  }
  disk(c,0,-165,114,'#050813','#02040a',6);
  disk(c,0,-165,112,metal);
  disk(c,0,-165,108,'#070912','#05070e',2);
  disk(c,0,-165,103,light(c,0,-177,108,'#17273a','#0d1524','#05060c'),'#434e66',1.5);
  arc(c,0,-165,97,.73*pi,2.27*pi,'#354151',5);
  arc(c,0,-165,97,2*pi,2.27*pi,'#d83930',6);
  for(let i=0;i<=40;i++){
   const a=(.73+i*1.54/40)*pi,major=i%5===0;
   arc(c,0,-165,major?88:90,a-.011,a+.011,i>=34?'#ff8267':major?'#e4f3ff':'#8d9bac',major?12:6);
   if(major)type(c,i/5,72*cos(a),-165+72*sin(a),16,i>=34?'#fd7557':'#cad9e4')
  }
  path(c,[[-38,-108],[38,-108]],null,'#495368',1.4);
  type(c,'km/h',0,-125,13,'#c3d7e4');
  type(c,'×1000',0,-93,10,'#8e9aa7');
  // Sky reflected along the inner edge of the instrument glass.
  path(c,[[-98,-187],[-82,-264,-2,-287,66,-239],[49,-199,-22,-184,-98,-187]],
   line(c,0,-258,0,-187,night?'#566e8f1e':'#92a6c43c','#7388ab02'))
 }

 // The glass and chrome are fixed to the column. A passing lamp
 // traverses the bezels without ever veiling the speed or gear digits.
 function bezels(c,night,sweep,lit){
  c.save();c.lineCap='round';
  c.globalAlpha*=.23+.61*lit;
  const spot=-.5*pi+clamp(sweep/617,-.93,.93);
  for(const d of [-1,0,1]){
   const x=d*171,y=d?-144:-165,r=d?58:104;
   const a=spot-.17*d;
   arc(c,x,y,r,a-.37,a+.37,night?'#bfd4fe57':'#fce0c273',2.9);
   arc(c,x,y,r+3,a-.15,a+.095,night?'#ffe1afd7':'#fff1d6ec',1.65);
   arc(c,x,y,r,pi+a-.174,pi+a+.19,'#8099b968',1.5)
  }
  c.restore()
 }

 function revs(c,s){
  const rpm=clamp(s.rpm||0),speed=Math.round(abs(s.speed||0)),load=clamp(s.thrust||0);
  const a=(.73+1.54*rpm)*pi,x=cos(a),y=sin(a);
  const tint=rpm>.88?'#ff6d45':'#ffe2b8';
  arc(c,0,-165,97,.73*pi,a,rpm>.88?'#ff793c':'#ffae57',4.8);
  path(c,[[53*x-4*y,-165+53*y+4*x],[99*x,-165+99*y],[53*x+4*y,-165+53*y-4*x]],'#ff5c36','#ffac79',1);
  type(c,String(speed),0,-165,60,'#f2f9ff','Cond, Display, sans-serif');
  type(c,s.reverse||s.velocity<0?'R':String(s.gear||1),171,-134,46,tint,'Cond, Display, sans-serif');
  arc(c,171,-144,51,.76*pi,(.76+1.48*clamp((s.gear||1)/6))*pi,tint,3);
  arc(c,-171,-144,51,.76*pi,(.76+1.48*load)*pi,s.boost>.2?'#ffb264':'#6ce5e9',4);
  for(let i=0;i<7;i++){
   c.fillStyle=i<7*load?s.boost>.2?'#ffb264':'#8ceded':'#354559';
   c.fillRect(-195+i*7,-123-i*2.7,4,11+i*2.7)
  }
  const high=clamp((rpm-.5)*2);
  for(let i=0;i<11;i++){
   const x=(i-5)*12,y=-79+.0011*x*x;
   const active=high*11>i;
   c.fillStyle=active?(i<5?'#77ebe7':i<8?'#ffbc65':'#ff604e'):'#273242';
   c.fillRect(x-4.1,y,8.2,4.5)
  }
 }

 // Unroll the clean upper shoulder of the reference hide onto a torus.
 // The two rows of stitching, index mark and glints are separate from
 // the sampled grain, so they stay on the right side when steering.
 function hoop(c,night,material){
  const base=c.createRadialGradient(0,0,297,0,0,359);
  for(const [i,color] of [[0,'#040508'],[.12,'#1d1816'],[.33,'#100f10'],
    [.68,night?'#252733':'#2c2522'],[.91,night?'#444758':'#5c5047'],[1,'#121113']])base.addColorStop(i,color);
  disk(c,0,0,328,null,base,62);
  if(material&&c.getTransform){
   const {a:kx,d:ky,e:cx,f:cy}=c.getTransform(),src=material.data;
   const {width:w,height:h}=c.canvas,img=c.getImageData(0,0,w,h),p=img.data;
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5-cx)/kx,y=(j+.5-cy)/ky,r2=x*x+y*y;
    if(r2<298*298||r2>358*358)continue;
    const r=Math.sqrt(r2),theta=Math.atan2(y,x),f=(358-r)/60;
    const t=abs(theta)*4/pi,s=639+Math.floor(286*abs(t-2*Math.round(t/2)));
    const v=Math.floor(62+.00102*(s-780)**2+f*56),q=4*(v*1536+s);
    const rim=max(0,1-abs(f-.10)/.15)**2;
    const sky=clamp(.55-.24*x/r-.27*y/r),key=sky*(.4+.6*rim);
    const tone=.63+.53*sky,offset=4*(j*w+i);
    p[offset]=src[q]*tone*(night?.74:1.1)+key*(night?21:38);
    p[offset+1]=src[q+1]*tone+key*(night?27:30);
    p[offset+2]=src[q+2]*tone*(night?1.15:.93)+key*(night?40:23);
   }
   c.save();c.setTransform(1,0,0,1,0,0);c.putImageData(img,0,0);c.restore()
  }
  disk(c,0,0,359,null,'#04060bcc',2.5);
  disk(c,0,0,298,null,'#060711',3);
  disk(c,0,0,356,null,night?'#c0d3eb67':'#ffdfb877',1.9);
  disk(c,0,0,305,null,'#040408',4);
  c.setLineDash([6,4]);
  for(const [r,offset] of [[302,0],[308,4]]){
   c.lineDashOffset=offset;disk(c,0,0,r,null,night?'#ba8850':'#c48647',1.7)
  }
  c.setLineDash([]);c.lineDashOffset=0;
  for(const a of [-2.37,-.77,1.55]){
   arc(c,0,0,328,a-.008,a+.008,'#040507d6',59);
   arc(c,0,0,328,a-.014,a-.010,'#dcc1a56b',56)
  }
  arc(c,0,0,328,-pi*.5-.037,-pi*.5+.037,'#120e0b',59);
  arc(c,0,0,328,-pi*.5-.027,-pi*.5+.027,
   line(c,0,-357,0,-298,'#f7ca86','#bd7844','#945024','#64341e'),58);
  arc(c,0,0,328,-pi*.5-.018,-pi*.5+.018,
   line(c,0,-357,0,-298,'#ffe8b1','#d5914f','#a6612f','#6f361c'),57)
 }

 function spoke(c,night,side){
  const soft=night?'#95959d':'#af9b82',edge=night?'#d4dae1':'#ffe3ba';
  const brushed=line(c,35,-73,328,49,'#4f433a',soft,edge,soft,'#6b5d54','#403834');
  c.beginPath();c.moveTo(50,-43);
  c.bezierCurveTo(102,-14,168,-26,283,-51);
  c.quadraticCurveTo(309,-60,323,-51);c.lineTo(321,17);
  c.quadraticCurveTo(301,13,281,10);
  c.bezierCurveTo(170,12,133,28,43,63);
  c.closePath();
  // A real slot through the metal shows the binnacle at steering lock.
  c.moveTo(124,-3);c.lineTo(251,-27);
  c.bezierCurveTo(265,-29,266,-9,253,-8);
  c.lineTo(125,21);c.bezierCurveTo(104,26,103,1,124,-3);
  c.closePath();
  c.fillStyle=brushed;c.fill('evenodd');c.lineWidth=3;c.strokeStyle='#181619';c.stroke();
  c.save();c.clip('evenodd');
  c.fillStyle=line(c,0,-51,0,67,'#ffeed17e','#c6966421','#1c15244b','#15131b91');
  c.fillRect(30,-60,312,144);
  let seed=991+side*18;
  for(let i=0;i<165;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const x=45+seed%201,y=-34+(seed%143)*.96;
   path(c,[[x,y],[x+76,y-13]],null,i%2?'#160c0a17':'#fff8e723',.71);
  }
  c.restore();
  path(c,[[67,-36],[126,-15,181,-31,282,-50]],null,edge,2);
  path(c,[[123,23],[254,-6],[266,-10,262,-22]],null,'#fff2d59e',2.2);
  path(c,[[64,54],[156,22,189,16,290,12]],null,'#100d107d',4.4);
  path(c,[[123,-5],[252,-29]],null,'#57453dbd',2.5)
 }

 function spokes(c,night){
  c.save();c.translate(0,14);
  for(const side of [-1,1,0]){
   c.save();
   if(side)c.scale(side,1);
   else{c.rotate(pi*.5+.066);c.scale(.95,.87)}
   spoke(c,night,side);c.restore()
  }
  const metal=line(c,-77,-71,69,79,'#342c29','#eed7b9','#82766d','#423932','#b9a086','#241f1e');
  disk(c,0,0,86,'#161516','#09080a',5);
  disk(c,0,0,82,metal,night?'#919aab':'#d3b898',1.6);
  disk(c,0,0,62,'#191515','#d9c6ad',2.4);
  disk(c,0,0,58,light(c,-19,-49,111,'#413a35','#221f1f','#0d0d10'),'#090a0b',2);
  arc(c,0,0,55,-2.9,-.66,'#eed7b538',1.5);
  for(let i=0;i<6;i++){
   const a=i*pi/3+pi/6,x=71*cos(a),y=71*sin(a);
   disk(c,x,y,7,'#1a1616','#d6c4ad',1.6);
   disk(c,x,y,5,line(c,x-3,y-5,x+2,y+5,'#ffefd6','#8c8379','#221e1a'));
   disk(c,x,y,2.5,'#140f10')
  }
  c.translate(0,-17);c.scale(.77,.77);
  path(c,[[-26,5],[26,5],[21,11],[-21,11]],metal);
  path(c,[[-39,16],[-9,23],[0,39],[12,23],[38,16],[0,50]],metal);
  c.restore()
 }

 // The rim has a 328-unit centreline and a 31-unit section. Work in
 // right-hand wheel coordinates, then reflect the grip on the left.
 // These are the returns of the index and middle fingers on the far side
 // of the hoop. The hoop and spoke actually mask them, including at lock.
 // One vertex layout from the fingertip to the shoulder. Keep both
 // lighting inputs in place so posing never changes the object layout.
 function handPoint(x,y,z,u,v,skin=0,cloth=0,s=0,t=0,tint=1,gain=0,sun=0){
  return {x,y,z,u,v,skin,cloth,s,t,tint,gain,sun}
 }
 function cuffPoint(p,q){
  return handPoint(p.x,p.y,p.z,q.u,q.v,p.skin,p.cloth,p.s,p.t,p.tint,p.gain,p.sun)
 }
 function fingerPads(c,buf,tex,side,pull,angle,night,lit,release){
  if(!buf)return;
  if(!prepareHand(c,buf,tex,side,angle,pull,night,lit,release))return;
  for(let j=0;j<2;j++){
   // A curling fingertip projects into the aperture below the thumb.
   // The distal joints pull towards the column and roll back on release.
   const rows=[],reach=angle/.43;
   const x=231+17*j-6*pull-7*reach+(35-6*j)*release,y=-97+36*j+4*pull-6*release;
   for(let i=0;i<=6;i++){
    const row=[],a=pi*i/12,rad=sin(a);
    for(let l=0;l<=6;l++){
     const f=l/6,t=f*2-1;
     row.push(handPoint(x+88*(1-cos(a))+rad*t*4,y-13*(1-cos(a))+t*19*rad,
      -32-24*rad+14*rad*(1-t*t)+pull*13,
      side>0?1190+39*rad:463+31*rad,side>0?656+52*f:243+33*f))
    }
    rows.push(row)
   }
   strip(buf,rows,side,0,lit,true)
  }
  composite(c,buf,side,true)
 }

 // The glove is modelled in wheel coordinates. Each cross section has
 // two xyz edge points and a crown height. The last four pairs locate
 // the right and left leather on the driver's 1536 x 1024 source. Only
 // material inside each panel is sampled, never the road or instruments.
 const back=[
  [337,-166,2,344,-166,3, 3, 1291,515,1298,515, 517,125,508,119],
  [318,-153,17,367,-160,27, 17, 1290,537,1330,528, 489,123,461,106],
  [319,-122,27,388,-140,38, 26, 1291,571,1355,561, 459,148,399,125],
  [306,-95,45,404,-111,42, 37, 1282,612,1385,593, 440,209,348,135],
  [291,-62,53,419,-85,47, 38, 1211,681,1409,633, 452,276,308,153],
  [286,-31,48,427,-57,44, 48, 1193,732,1412,679, 440,336,263,218],
  [301,-5,44,432,-31,38, 50, 1202,749,1414,708, 415,375,242,255],
  [320,35,39,440,-9,35, 47, 1227,786,1412,750, 371,401,214,302]
 ];
 const thumb=[
  [233,-131,54,243,-136,57, 4, 1158,541,1178,529, 592,197,587,173],
  [222,-119,61,254,-136,65, 15, 1154,560,1196,530, 587,211,571,164],
  [220,-102,61,270,-129,67, 22, 1159,585,1219,557, 570,229,539,176],
  [236,-79,59,284,-113,70, 25, 1172,609,1229,575, 551,246,525,185],
  [247,-60,57,304,-99,77, 28, 1179,651,1256,605, 511,276,483,211],
  [261,-36,53,323,-94,76, 31, 1181,694,1288,616, 472,324,444,217],
  [274,-14,54,328,-65,82, 32, 1185,724,1295,649, 438,365,431,267],
  [292,1,50,322,-36,86, 27, 1197,749,1272,709, 416,377,421,310],
  [313,18,44,323,-11,83, 14, 1218,766,1234,750, 401,382,415,358]
 ];
 // Longitudinal offset, half width, depth, crown, then the source UV
 // arcs (inside, centre, outside) for the two independent cuffs.
 const forearm=[
  [-19,65,36,46, 1251,825,1320,782,1417,788, 342,398,279,324,200,324],
  [-4,69,34,47, 1259,879,1336,811,1421,816, 320,392,260,351,193,339],
  [0,68,32,45, 1263,891,1339,817,1418,819, 315,398,257,355,203,344],
  [2,65,28,42, 1283,880,1338,826,1387,820, 305,415,262,366,229,351],
  [15,66,26,44, 1294,873,1344,837,1393,822, 300,419,266,378,231,354],
  // The supplied frame crops the jacket at bottom right. Both sleeves
  // use different runs through the long cloth panel on the left.
  [16,68,22,52, 190,350,253,375,302,436, 303,438,257,382,196,349],
  [25,74,25,54, 174,356,246,385,306,451, 308,450,244,386,166,351],
  [36,77,29,55, 151,367,231,401,294,478, 307,463,238,386,153,354],
  [68,84,32,57, 83,402,188,428,277,517, 288,512,199,430,88,391],
  [89,84,34,57, 36,436,163,464,255,553, 272,543,178,448,58,411],
  [104,90,43,60, 18,466,149,489,242,582, 249,571,157,475,23,449],
  [155,97,57,67, 9,520,132,561,215,638, 226,632,126,534,9,485],
  [213,105,73,71, 8,588,109,628,186,705, 198,698,113,594,8,539],
  [312,121,99,77, 5,679,84,703,152,818, 163,767,83,699,6,615],
  [480,148,118,87, 7,783,51,848,104,940, 124,918,51,801,6,717],
  [1040,187,150,110, 5,904,26,976,56,1010, 56,1010,26,951,5,880]
 ];

 // A short bare wrist, a folded edge, the cuff seam and the looser
 // sleeve. Keep the original gauntlet contacts, then turn the cloth on
 // separate sections. Each row carries its distance down the arm, width,
 // crown base and height, light transmission and a bias for the gathers.
 const linen=forearm.slice(0,6);
 for(const data of [
    [24,66,24,47,.93], [30,66,24,47,.81], [33,68,24,48,.57],
    [35,75,26,52,.65], [39,79,30,54,.92], [46,79,31,54,.87],
    [67,80,33,55,.84], [84,82,34,57,.86], [91,83,35,59,.9],
    [95,83,35,58,.79], [99,81,33,57,.56], [104,81,35,58,.67,3],
    [116,86,42,59,.8,8], [136,94,48,68,.87,14],
    [153,94,48,65,.84,22], [168,91,46,64,.76,29],
    [188,101,55,68,.85,24], [218,106,68,72,.86,12],
    [251,108,73,70,.77,-3], [266,105,74,66,.8,-11],
    [287,117,84,73,.86,-19], [337,124,97,83,.81,-16],
    [366,128,102,83,.8,-5], [391,136,116,90,.85,15],
    [480,148,118,87,.79,10], [672,165,131,97,.77],
    [1040,187,150,110,.77]
 ]){
  const [d,width,z,rise,tone,gather=0]=data;
  // Reuse each side's jacket UV track for low-frequency fabric shading.
  const n=forearm.findIndex(b=>b[0]>=d),a=forearm[n-1],b=forearm[n];
  const t=(d-a[0])/(b[0]-a[0]);
  const row=[d,width,z,rise,...a.slice(4).map((u,i)=>u+t*(b[i+4]-u))];
  row.tone=tone;row.gather=gather;linen.push(row)
 }
 // Low-contrast broken twill, a doubled topstitch and the little shell
 // button over the placket. One local cloth map stays fixed in the UVs
 // as the driver moves the wheel and passes through the light.
 let fabric;
 function weave(){
  if(fabric)return fabric;
  const cloth=fabric=new Int8Array(192*512);
  let seed=276203;
  for(let y=0;y<512;y++)for(let x=0;x<192;x++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   let l=(seed>>>29)-4+((2*x+y)%5-2)*1.35+((y%3)-1)*1.8;
   // The facing is sewn down to one edge. A low shadow beneath the
   // shell stays attached to the cuff when the wrist changes direction.
   const hem=abs(y-43),edge=abs(y-87),seam=x-158+(y-72)*.12;
   if(y>=33&&y<96){
    if(hem<=1||edge<=1)l+=x%6<4?-23:9;
    if(y===45||y===89)l+=15;
    if(seam>0&&seam<6)l-=48-6*seam;
    if(abs(seam+2)<1.4)l+=19;
    const a=x-140,b=y-67,R=a*a+b*b;
    if((a-1)**2+(b-2)**2<87)l-=52;
    if(R<65){
     l=R>47?-37:24-a*2-b*2;
     if((abs(a)-2)**2+(abs(b)-2)**2<2)l=-86
    }
   }
   if(y>93&&y<259&&seam> -8&&seam<13)
    l+=clamp((259-y)/107)*(seam>0?-22*(1-seam/13):11*(1+seam/8));
   if(y>105){
    const along=y-173-.43*(x-94),z=along+.0021*(x-126)**2;
    const roll=clamp(1-abs(z)/21);
    l+=roll*clamp((x-19)/135)*(z>0?-17:8)
   }
   cloth[y*192+x]=l
  }
  return cloth
 }

 function hide(){
  const image=typeof images!=='undefined'&&images.driverhide;
  return image&&image.width===1536&&image.height===1024?image:null
 }
 let leather;
 function readHide(image){
  if(!image)return null;
  if(leather?.image===image)return leather;
  const canvas=surface(image.width,image.height);
  if(!canvas)return null;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.drawImage(image,0,0);
  leather={image,data:c.getImageData(0,0,image.width,image.height).data};
  return leather
 }
 // A small software depth buffer keeps the same mesh in the browser and
 // the offline film renderer. Retain only the last pose per side. The
 // buffers are cleared on a new pose. Neither pose depends on history.
 function meshTarget(k,reach,left=103,breadth=775,upper=345){
  const w=Math.ceil(breadth*k),top=Math.ceil(upper*k),inset=Math.floor(left*k);
  const height=Math.ceil(top+reach*k),canvas=surface(w,height);
  if(!canvas)return null;
  const c=canvas.getContext('2d');
  if(!c.createImageData||!c.putImageData)return null;
  const img=c.createImageData(w,height);
  return {c,canvas,w,h:height,k,top,inset,img,rgba:img.data,depth:new Float32Array(w*height)}
 }
 function composite(c,buf,side,changed){
  const {x0,x1,y0,y1,k,inset,top}=buf;
  if(x1<x0||y1<y0)return;
  const w=x1-x0+1,h=y1-y0+1;
  // Bilinear filtering reads across the crop. Clear a transparent
  // apron so a return to centre never picks up the previous sleeve.
  if(changed){
   const x=max(0,x0-3),y=max(0,y0-3);
   buf.c.putImageData(buf.img,0,0,x,y,min(buf.w,x1+4)-x,min(buf.h,y1+4)-y)
  }
  c.save();c.scale(side/k,1/k);
  c.drawImage(buf.canvas,x0,y0,w,h,inset+x0,y0-top,w,h);c.restore()
 }
 function prepareHand(c,buf,tex,side,angle,pull,night,lit,release){
  if(buf.angle===angle&&buf.pull===pull&&buf.lit===lit&&buf.release===release){
   composite(c,buf,side,false);return false
  }
  buf.angle=angle;buf.pull=pull;buf.lit=lit;buf.release=release;
  buf.x0=buf.w;buf.y0=buf.h;buf.x1=buf.y1=0;
  buf.rgba.fill(0);buf.depth.fill(-1000);buf.tex=tex?.data;
  buf.r=night?.77:1.03;buf.g=night?.94:1;buf.b=night?1.18:1.02;buf.cool=night?9:3;
  return true
 }
 function triangle(buf,a,b,c){
  const {w,h,rgba,depth,tex}=buf;
  const ax=a.x,ay=a.y,bx=b.x-ax,by=b.y-ay,cx=c.x-ax,cy=c.y-ay;
  const det=bx*cy-by*cx;
  if(abs(det)<.0001)return;
  const x0=max(0,Math.ceil(min(ax,b.x,c.x))),x1=min(w-1,Math.floor(max(ax,b.x,c.x)));
  const y0=max(0,Math.ceil(min(ay,b.y,c.y))),y1=min(h-1,Math.floor(max(ay,b.y,c.y)));
  if(x0>x1||y0>y1)return;
  buf.x0=min(buf.x0,x0);buf.x1=max(buf.x1,x1);buf.y0=min(buf.y0,y0);buf.y1=max(buf.y1,y1);
  const ux=cy/det,uy=-cx/det,vx=-by/det,vy=bx/det;
  const dz=b.z-a.z,ez=c.z-a.z,du=b.u-a.u,eu=c.u-a.u,dv=b.v-a.v,ev=c.v-a.v;
  const dg=b.gain-a.gain,eg=c.gain-a.gain,ds=b.sun-a.sun,es=c.sun-a.sun;
  // Fully leather and fully linen faces are constant regions of the
  // material mask. Only the transitions need the continuous wrist blend.
  const linen=buf.open&&a.cloth===1&&b.cloth===1&&c.cloth===1;
  const tinted=buf.open&&(a.cloth||b.cloth||c.cloth||a.skin||b.skin||c.skin);
  for(let y=y0;y<=y1;y++){
   let m=ux*(x0-ax)+uy*(y-ay),n=vx*(x0-ax)+vy*(y-ay),p=y*w+x0;
   for(let x=x0;x<=x1;x++,m+=ux,n+=vx,p++){
    if(m<-.0001||n<-.0001||m+n>1.0001)continue;
    const z=a.z+m*dz+n*ez;
    if(z<depth[p])continue;
    depth[p]=z;
    const u=a.u+m*du+n*eu,v=a.v+m*dv+n*ev;
    const gain=a.gain+m*dg+n*eg;
    const sun=a.sun+m*ds+n*es;
    let red=48,green=46,blue=45;
    if(tex){
     const i=u|0,j=v|0,h0=u-i,h1=v-j;
     const q=4*(j*1536+i),l=q+6144;
     const aa=(1-h0)*(1-h1),bb=h0*(1-h1),cc=(1-h0)*h1,dd=h0*h1;
     red=aa*tex[q]+bb*tex[q+4]+cc*tex[l]+dd*tex[l+4];
     green=aa*tex[q+1]+bb*tex[q+5]+cc*tex[l+1]+dd*tex[l+5];
     blue=aa*tex[q+2]+bb*tex[q+6]+cc*tex[l+2]+dd*tex[l+6]
    }else{
     const grain=((u*23+v*991)|0)%9;
     const pores=(u%13-6)**2+(v%12-6)**2<4?14:0;
     red=green=blue=35+grain-pores
    }
    if(tinted){
     // Fade out of the gauntlet into a short section of bare wrist
     // before the turned-back ivory cuff. Carry the weave and folds
     // from the sleeve material with the same 3D wrist deformation.
     const r=1-m-n,l=(red+2*green+blue)*.25;
     let cloth=1,skin=0,weave=0;
     if(!linen){
      const wrist=a.skin*r+b.skin*m+c.skin*n,cuff=a.cloth*r+b.cloth*m+c.cloth*n;
      cloth=clamp(13*cuff-5.8);skin=clamp((wrist+cuff)*4-1)*(1-cloth)
     }
     if(cloth>0){
      const X=(a.s*r+b.s*m+c.s*n)|0,Y=(a.t*r+b.t*m+c.t*n)|0;
      weave=fabric[min(511,Y)*192+min(X,191)];
     }
     if(linen){
      red=165+l*.44+weave;green=157+l*.43+weave;blue=147+l*.41+weave
     }else{
      const retain=1-skin-cloth;
      red=red*retain+(153+l*.17)*skin+(165+l*.44+weave)*cloth;
      green=green*retain+(103+l*.19)*skin+(157+l*.43+weave)*cloth;
      blue=blue*retain+(69+l*.18)*skin+(147+l*.41+weave)*cloth
     }
    }
    rgba[4*p]=red*gain*buf.r+sun;
    rgba[4*p+1]=green*gain*buf.g+sun*.76+1;
    rgba[4*p+2]=blue*gain*buf.b+sun*.55+buf.cool;
    rgba[4*p+3]=255
   }
  }
 }
 // Build each longitudinal strip in 3D, then light it from the
 // crossed surface tangents. The two hands keep separate material UVs.
 function strip(buf,rows,side,angle,lit,rear=false){
  const {k,top,inset}=buf,co=cos(angle),si=sin(angle);
  for(let j=0;j<rows.length;j++){
   const row=rows[j],prev=rows[max(0,j-1)],next=rows[min(rows.length-1,j+1)];
   for(let i=0;i<row.length;i++){
    const p=row[i],a=row[max(i-1,0)],b=row[min(row.length-1,i+1)];
    const q=prev[i],r=next[i];
    const ax=b.x-a.x,ay=b.y-a.y,az=b.z-a.z,bx=r.x-q.x,by=r.y-q.y,bz=r.z-q.z;
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
    const normal=(z<0?-1:1)/max(.01,Math.sqrt(x*x+y*y+z*z));
    const nx=(co*x-si*y)*normal*side,ny=(si*x+co*y)*normal,nz=z*normal;
    const key=max(0,-.56*nx-.7*ny+.43*nz);
    const gloss=max(0,-.36*nx-.46*ny+.81*nz);
    const tint=rear?.53:p.tint||1;
    p.gain=tint*(.61+.16*nz+(.41+.29*lit)*key);
    p.sun=tint*lit*(25*gloss**9+19*(1-nz)**3*key)
   }
  }
  // The shoulder is closer than the knuckles. Project towards a point
  // above the column and let the wrist roll with the steering plane.
  for(const row of rows)for(const p of row){
   const x=co*p.x-si*p.y,y=si*p.x+co*p.y;
   const z=p.z+.12*y;
   const f=1590/(1640-z);
   p.x=k*(rear?x:f*x)-.5-inset;
   p.y=top+k*(rear?y:.968*(f*(y+201)-201))-.5
  }
  for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
   const a=rows[i-1][j-1],b=rows[i-1][j],c=rows[i][j],d=rows[i][j-1];
   if(abs(a.u-d.u)>512){
    // The outside of the right cuff and the jacket live on different
    // material islands. Keep this narrow bridge on the cuff side. Only
    // duplicate the UV seam, so normals and the wrist remain continuous.
    const end=cuffPoint(c,b),start=cuffPoint(d,a);
    triangle(buf,a,b,end);triangle(buf,a,end,start)
   }else{triangle(buf,a,b,c);triangle(buf,a,c,d)}
  }
 }
 function smoothBands(rows){
  const bands=[];
  for(let i=0;i<rows.length-1;i++){
   const a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(rows.length-1,i+2)];
   bands.push(b);
   if(i>=7&&i<=13)continue;
   bands.push(b.map((p,j)=>{
    const q=c[j],curve=key=>(9*(p[key]+q[key])-a[j][key]-d[j][key])/16;
    return handPoint(curve('x'),curve('y'),curve('z'),(p.u+q.u)*.5,(p.v+q.v)*.5,
     (p.skin+q.skin)*.5,(p.cloth+q.cloth)*.5,(p.s+q.s)*.5,(p.t+q.t)*.5,
     ((p.tint||1)+(q.tint||1))*.5)
   }))
  }
  bands.push(rows.at(-1));return bands
 }
 function drawHand(c,buf,tex,side,angle,pull,night,lit,release){
  if(!buf||!prepareHand(c,buf,tex,side,angle,pull,night,lit,release))return;
  const rows=[],count=10;
  const skin=(sections,flex)=>{
   const mesh=[];
   for(let j=0;j<sections.length;j++){
    const band=sections[j],row=[],t=side>0?7:11;
    const curl=flex&&j<4?pull*[1,.85,.5,.18][j]:0;
    // Roll the thumb pad up from the inner lip. The heel still guides
    // the hoop, the knuckles rise and the two returning tips uncurl.
    const lift=release*(flex?.24+.43*smooth(j/4):.24+.76*smooth(1-j/8));
    for(let i=0;i<=count;i++){
     const f=i/count,b=4*f*(1-f);
     row.push(handPoint(
      band[0]*(1-f)+band[3]*f-curl*(11-4*f)+lift*(flex?13:28),
      band[1]*(1-f)+band[4]*f+curl*(6-2*f)-lift*(flex?5:15),
      band[2]*(1-f)+band[5]*f+band[6]*b+curl*9+lift*(flex?14:25),
      band[t]*(1-f)+band[t+2]*f,band[t+1]*(1-f)+band[t+3]*f
     ))
    }
    mesh.push(row)
   }
   return mesh
  };
  rows.push(...skin(back,true));
  if(buf.open)weave();
  for(const band of buf.open?linen:forearm){
   const [d,width,z,round]=band,row=[],t=side>0?4:10;
   // Bend through the glove heel, then direct the sleeve down towards
   // the shoulder. The web and the lower fingers never follow the pull.
   const wrist=release*clamp((160-d)/150);
   // The upper elbow turns down towards the seat even as the wrist
   // climbs. A straight continuation would run out of the side window.
   const elbow=.28*smooth((-angle-.34)/.34)*smooth((d-42)/405);
   const bend=.43+angle*(.38-.28*clamp((d+20)/118))+.088*wrist-elbow;
   const skin=buf.open&&d>=15&&d<35?1:0,cloth=buf.open&&d>=35?1:0;
   const co=cos(bend),si=sin(bend);
   for(let i=0;i<=count;i++){
    const f=i/count,b=4*f*(1-f);
    const u=band[t]*(1-f)+band[t+4]*f,v=band[t+1]*(1-f)+band[t+5]*f;
    // Pressed folds open toward the moving elbow. Their roots and
    // stitching follow the same cloth coordinates on every redraw.
    const twist=band.gather||0,crease=twist?sin(f*10+d*.019+side*1.37):0;
    const fold=twist?crease*(.81+.25*angle)*min(1,abs(twist)/12):0;
    const a=(2*f-1)*(width+3*fold);
    const roll=clamp(1-abs(d-13)/82);
    const r=d+(14+15*roll)*(1-b)-roll*4*f+twist*(f-.41);
    row.push(handPoint(392+co*a+si*r+8*wrist,24+co*r-si*a-3*wrist,
     z+round*b+5.5*fold+8*wrist,
     u+b*(band[t+2]-(band[t]+band[t+4])*.5),
     v+b*(band[t+3]-(band[t+1]+band[t+5])*.5),skin,cloth,191*f,d,
     buf.open&&d>=15?(band.tone||.92)+.052*fold:d<2?1:d<16?.86:side>0?.74:.91))
   }
   rows.push(row)
  }
  strip(buf,smoothBands(rows),side,angle,lit);
  strip(buf,smoothBands(skin(thumb,false)),side,angle,lit);
  composite(c,buf,side,true)
 }

 function contact(c){
  const edge=[[342,-148],[314,-153,334,-108,320,-94],[288,-93,267,-154,239,-128],
   [217,-116,256,-77,260,-41],[271,-4,306,12,342,40]];
  path(c,edge,null,'#04040b48',24);
  path(c,edge,null,'#03050d99',10)
 }

 function wheel(c,night,material){
  c.lineJoin='round';
  hoop(c,night,material);spokes(c,night)
 }
 // Sky and street lamps move across the machined edges independently
 // of the brushed grain. The slots and the rubber horn remain dark.
 function spokeLight(c,angle,sweep,night,lit){
  const aim=clamp(sweep/810,-.8,.8)-angle;
  c.save();c.translate(0,14);c.lineCap='round';
  c.globalAlpha*=lit;
  const edge=night?'#cbddfe9c':'#fff1cbcb';
  arc(c,0,0,80,aim-1.98,aim-1.15,edge,2.7);
  arc(c,0,0,63,aim+1.33,aim+1.81,edge,1.9);
  for(const d of [-1,1]){
   c.save();c.scale(d,1);
   const x=173+107*d*aim;
   const shine=light(c,x,-27,68,edge,'#ffd6a800');
   path(c,[[78,-30],[121,-16,194,-33,281,-51]],null,shine,3.1);
   path(c,[[125,21],[251,-8]],null,shine,1.9);
   c.restore()
  }
  c.restore()
 }

 // Retain only the active size, lighting and material.
 let cache;
 function surface(w,h){
  let canvas;
  if(typeof document!=='undefined'&&document.createElement)canvas=document.createElement('canvas');
  else if(typeof OffscreenCanvas!=='undefined')canvas=new OffscreenCanvas(w,h);
  if(canvas){canvas.width=w;canvas.height=h}
  return canvas
 }
 function tile(x,y,w,h,k,draw){
  const sx=Math.ceil(w*k),sy=Math.ceil(h*k);
  const canvas=surface(sx,sy);
  if(!canvas)return null;
  const c=canvas.getContext('2d');
  c.scale(sx/w,sy/h);c.translate(-x,-y);c.lineJoin='round';draw(c);
  // Fine, fixed grain keeps the leather and coatings from looking plastic.
  if(c.getImageData&&c.putImageData){
   c.setTransform(1,0,0,1,0,0);
   const ink=c.getImageData(0,0,sx,sy),data=ink.data;
   let seed=7727;
   for(let i=0;i<data.length;i+=4){
    if(data[i+3]<238)continue;
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    const v=seed>>29;
    data[i]+=v;data[i+1]+=v;data[i+2]+=v
   }
   c.putImageData(ink,0,0)
  }
  return {canvas,x,y,w,h}
 }
 function layer(c,a,fn){
  if(a)c.drawImage(a.canvas,a.x,a.y,a.w,a.h);else fn()
 }

 // The hidden dashboard does not depend on steering, lighting or location.
 // Keep the two full-size projections in sync with the live driver cameras.
 function viewBox(w,h,driver,passenger){
  const k=passenger?min(w/1008,h/1160):driver?min(w/955,h/966):min(w/955,h/1420);
  const portrait=clamp((1.23-w/h)/.68);
  const b=Math.ceil(max(1190,w/k*(passenger?1.21:.615)));
  return {k,portrait,b}
 }
 function panels({k,portrait,b},night,material){
  const q=clamp(k*1.08,.38,1.84);
  return {
   deck:tile(-b,-360,b*2,portrait>0?976:670,q,g=>deck(g,b,night)),
   wheel:tile(-372,-372,744,745,max(q,.88),g=>wheel(g,night,material))
  }
 }

 // Only the Montréal roadster asks for advance work, after first paint.
 // The worker sees the bundled hide and the two viewport dimensions.
 // No state, control data, photographs or coordinates cross this boundary.
 let pending,ready,failed;
 function same(a,w,h,image){return a?.w===w&&a.h===h&&a.image===image}
 function discard(sets){
  for(const set of sets||[])for(const name of ['deck','wheel']){
   const tile=set?.[name];
   if(tile!==cache?.[name])tile?.canvas?.close?.()
  }
 }
 function stop(job,error=false){
  if(!job||pending!==job)return;
  pending=null;if(error)failed={w:job.w,h:job.h,image:job.image};
  clearTimeout(job.timer);
  if(job.worker){
   job.worker.onmessage=job.worker.onerror=job.worker.onmessageerror=null;
   job.worker.terminate()
  }
 }
 function clearWarm(){
  stop(pending);discard(ready?.sets);ready=failed=null
 }
 if(typeof window!=='undefined')window.addEventListener?.('pagehide',clearWarm);
 async function start(job){
  const {w,h,image}=job;
  try{
   const bitmap=await createImageBitmap(image);
   try{
    if(pending!==job)return;
    const worker=job.worker=new Worker('cabin.js');
    worker.onerror=e=>{e.preventDefault?.();stop(job,true)};
    worker.onmessageerror=()=>stop(job,true);
    worker.onmessage=({data})=>{
     const {sets,pixels,cloth}=data||{};
     if(pending!==job||hide()!==image||!Array.isArray(sets)||sets.length!==2||
        !sets.every(a=>a?.deck?.canvas?.width&&a?.wheel?.canvas?.width)||
        pixels?.length!==1536*1024*4||cloth?.length!==192*512){
      if(Array.isArray(sets))discard(sets);
      stop(job,true);return
     }
     leather={image,data:pixels};fabric=cloth;
     ready={w,h,image,sets};stop(job)
    };
    worker.postMessage({w,h,bitmap},[bitmap])
   }finally{bitmap.close()}
  }catch{stop(job,true)}
 }
 function warm(w,h){
  if(typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||
     typeof OffscreenCanvas.prototype.transferToImageBitmap!=='function'||
     typeof createImageBitmap!=='function'||typeof FontFace!=='function')return false;
  const image=hide();
  if(!image||same(ready,w,h,image)||same(pending,w,h,image)||same(failed,w,h,image))return false;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<180||h<180||w*h>2100000||
     w/h>4||h/w>4||typeof navigator!=='undefined'&&(navigator.connection?.saveData||
     navigator.deviceMemory<4||navigator.connection?.effectiveType?.endsWith('2g')))return false;
  clearWarm();
  // The live camera may already have prepared its own surfaces.
  if(cache?.key===[w,h,false,false,false,true].join('/')&&cache.image===image)return false;
  const job=pending={w,h,image};
  job.timer=setTimeout(()=>stop(job,true),12000);
  start(job);return true
 }

 if(typeof DedicatedWorkerGlobalScope!=='undefined'&&self instanceof DedicatedWorkerGlobalScope){
  importScripts('dashboard.js');
  self.onmessage=async({data:{w,h,bitmap}})=>{
   try{
    // Match the small dial lettering on the document canvas.
    self.fonts.add(await new FontFace('Mono','url(fonts/DMMono_400Regular.ttf)').load());
    const material=readHide(bitmap),pixels=material.data,cloth=weave();
    const transfers=[pixels.buffer,cloth.buffer];
    const sets=[false,true].map(driver=>{
     const set=panels(viewBox(w,h,driver,false),false,material);
     for(const tile of [set.deck,set.wheel]){
      tile.canvas=tile.canvas.transferToImageBitmap();transfers.push(tile.canvas)
     }
     return set
    });
    self.postMessage({sets,pixels,cloth},transfers)
   }catch{self.postMessage(null)}
   finally{bitmap.close();self.close()}
  }
 }

 function draw(c,w,h,s,night=false,sky=null,scene=null){
  if(!c||s?.era!==1||!(w>0&&h>0))return;
  const orbit=typeof Night!=='undefined'?Night.orbit||0:0;
  const passenger=s.free&&s.vista==='passenger'&&!s.lastLight;
  const open=typeof Night!=='undefined'&&Night.roadster&&s.free&&!s.lastLight;
  const driver=!passenger&&typeof Night!=='undefined'&&Night.driverClose&&s.free;
  const quiet=reduced?.matches||typeof Vistas!=='undefined'&&Vistas.reduced();
  const box=viewBox(w,h,driver,passenger),{k,portrait,b}=box;
  const pan=-sin(orbit)*min(h*.92,w*1.06);
  const turn=clamp(s.turn||s.steer||0,-1,1),t=s.time||0;
  const speed=clamp((s.speed||0)/198);
  const ride=quiet?0:(s.kick||0)*10+(s.jolt||0)*6*sin(31*t)+speed*1.1*sin((s.tyreTravel||0)*.83);
  // Leave room for the lower hand when cornering. On short displays
  // the upper shoulder of the rim must still clear the road.
  const x=w*(passenger?.123-.092*portrait:.5)+pan-5*k*turn;
  const y=(passenger?h*(.846-.083*portrait):driver?h*(.78-.058*portrait):max(h*.598+k*363,h*(.77-.037*portrait)+k*108))+k*ride;
  const az=s.yaw||0,road=s.tyreTravel??s.z??s.nz??0;
  // Lamp spacing in the city grid is 27.1 m between paired fixtures.
  // Integrate along the tyre path so turns do not jump between highlights.
  const phase=road*2*pi/27.1;
  const port=s.land?.harbour&&typeof Exposure!=='undefined'?Exposure.street(s):null;
  const dusk=port?.dusk||0,lamps=night?1:dusk;
  const daylight=(.53+.38*sin(az+.32))*(1-.37*(port?.rain||0)-.13*(port?.cloud||0));
  const lit=(1-lamps)*daylight+lamps*(.24+.73*(.5+.5*cos(phase))**4);
  const key=[w,h,!!night,!!driver,!!passenger,!!open].join('/');
  const image=hide();
  if(!cache||cache.key!==key||cache.image!==image){
   const prebuilt=!night&&open&&!passenger&&same(ready,w,h,image)&&ready.sets[driver?1:0];
   if(!prebuilt&&open&&!passenger)stop(pending);
   const material=readHide(image),detail=clamp(k*1.12,.51,1.78);
   // At full lock the high forearm crosses the long side of a 21:9
   // display. Allow for both the outer sleeve and its perspective.
   const reach=(h-y)/k+ride+27;
   const breadth=min(1410,Math.ceil(763+1.44*reach));
   const pair=make=>({[-1]:make(),1:make()});
   cache={key,image,material,
    ...prebuilt||panels(box,night,material),
    mesh:pair(()=>meshTarget(detail,reach,61,breadth+42,366)),
    pads:pair(()=>meshTarget(detail,-28,208,130,148))}
  }
  // The local CPU canvas retains the latest style handles across restore().
  const beforeFill=c.fillStyle,beforeStroke=c.strokeStyle;
  c.save();
  try{
   c.setLineDash([]);c.lineCap='butt';
   c.globalAlpha*=clamp((1.15-abs(orbit))*3.85);
   if(night||s.land?.harbour)wetGlass(c,w,h,s,pan/w,lit);
   if(open)openGlass(c,w,h,s,pan/w,night,passenger,sky,scene,dusk);
   else glass(c,w,h,night,pan/w-(passenger?.102:0),lit);
   c.translate(x,y);c.scale(k,k);
   // The passenger sees the column obliquely, with a shorter apparent
   // wheel width. The same transform covers both grips and all gauges.
   if(passenger)c.transform(.82,.033,-.061,1,0,0);
   c.lineJoin='round';
   c.fillStyle='#090b13';c.fillRect(-w/k*2,172,w/k*4,h/k);
   layer(c,cache.deck,()=>deck(c,b,night));
   // The view can pan to either side. Extend the door below the side glass
   // when the far edge of the retained dash enters the picture.
   if(abs(pan)+w*.5>k*(b-55)){
    c.save();c.scale(pan>0?-1:1,1);
    const edge=(w/k)*2;
    path(c,[[b-48,490],[b-14,-201],[b+209,-163,edge,-210],[edge,490]],
     line(c,0,-201,0,120,'#39394a','#151827','#0a0d16','#070911'),'#0a0c16',6);
    path(c,[[b+20,-86],[b+198,-56,edge,-111]],null,night?'#d87f47':'#97573c',3);
    c.restore()
   }
   const sweep=lamps*b*(.61*sin(phase*.5))-(1-lamps)*430*sin(az+1.25);
   if(typeof Dashboard!=='undefined')Dashboard.light(c,b,night,sweep,lit);
   bezels(c,night,sweep,lit);
   revs(c,s);
   const pose=steering(s),angle=pose.angle;
   const grip=d=>d<0?pose.left:pose.right;
   const release=d=>d<0?pose.leftOpen:pose.rightOpen;
   const pull=squeeze(s)*(1-release(s.paddle));
   for(const d of [-1,1])blade(c,d,d===s.paddle?pull:0);
   // The moving spill is anchored to the windscreen.
   c.fillStyle=light(c,sweep,-174,440,night?'#f8b77b18':'#ffc29b20','#dbc4bc00');
   c.fillRect(sweep-440,-244,880,408);
   c.save();
   c.scale(1,.968);
   const glow=d=>Math.round(lit*clamp(.82+d*sweep/1540,.35,1)*64)/64;
   c.rotate(angle);
   for(const d of [-1,1]){
    c.save();c.rotate(grip(d)-angle);
    fingerPads(c,cache.pads[d],cache.material,d,d===s.paddle?pull:0,d*grip(d),night,glow(d),release(d));
    c.restore()
   }
   layer(c,cache.wheel,()=>wheel(c,night));
   spokeLight(c,angle,sweep,night,lit);
   const spot=-pi*.5+clamp(sweep/900-angle,-.4,.4);
   c.save();c.globalAlpha*=lit;
   arc(c,0,0,340,spot-.43,spot+.43,
    light(c,340*cos(spot),340*sin(spot),139,'#ffc1882e','#ffbf9100'),23);
   c.restore();
   for(const d of [-1,1]){
    c.save();c.rotate(grip(d)-angle);c.scale(d,1);
    const lift=release(d);c.globalAlpha*=1-.63*lift;
    c.translate(13*lift,-7*lift);contact(c);c.restore()
   }
   c.restore();
   // Tight moving highlight along the top shoulder.
   c.save();c.scale(1,.968);
   c.globalAlpha*=lit;
   const a=spot+angle;
   arc(c,0,0,354,a-.36,a+.36,light(c,354*cos(a),354*sin(a),138,'#ffc89498','#fed9b900'),4);
   c.restore();
   for(const d of [-1,1]){
    if(cache.mesh[d])cache.mesh[d].open=!!open;
    drawHand(c,cache.mesh[d],cache.material,d,d*grip(d),d===s.paddle?pull:0,night,glow(d),release(d))
   }
   if(dusk>.001){
    // From the top of the wheel down, ease into cool skylight. Keep
    // the street beyond the glass under the exterior exposure pass.
    const blue=c.createLinearGradient(0,-366,0,201);
    blue.addColorStop(0,'#0c1b3400');blue.addColorStop(.29,'#0e1d3558');blue.addColorStop(1,'#0a193670');
    c.globalAlpha*=dusk*(1-.37*lit);
    c.fillStyle=blue;c.fillRect(-2.4*w/k,-366,4.8*w/k,h/k+390)
   }
  }finally{
   c.restore();
   if(c.fillStyle!==beforeFill)c.fillStyle=beforeFill;
   if(c.strokeStyle!==beforeStroke)c.strokeStyle=beforeStroke
  }
 }
 return {draw,steering,warm}
})();
