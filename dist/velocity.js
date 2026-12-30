'use strict';
// Motion integrated with the same camera, lights, depth and exhaust anchors
// used by the road renderer. No capture canvas or per-frame pixel allocation.
const Velocity=(()=>{
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
 const threshold=s=>s.era===2?130:105;
 const active=s=>s.running&&s.era<3&&!s.reverse&&!photoMode&&Night.detail&&
  (s.speed>threshold(s)||s.boost>.012||s.jolt>.015||s.kick>.015||s.drift>.24);
 const pace=s=>ease((s.speed-threshold(s))/(219-threshold(s)));
 const kick=s=>clamp(s.shiftKick??s.shift??0,0,1)*(s.thrust||0);
 const rush=s=>ease(s.boost||0);
 function mount(s,cam,F,cy,w,h){
  if(reduced&&reduced.matches)return [F,cy];
  const fast=pace(s),boost=rush(s),hood=Night.hood,tracked=s.free&&Night.tracking&&!hood;
  const release=s.burst>0?4*boost*(1-boost):0;
  const shift=kick(s)*max(fast,boost);
  // Stock tracking mode already sits low. Ease the arm down on straights,
  // then lift for jumps and tight bends so the driver retains a sightline.
  const weight=(.51*fast+.49*boost)*(1-ease((s.air||0)/.68))*
   (1-.59*ease(abs(s.turnRate||0)/1.6))*(1-.8*ease(abs(Night.orbit)));
  const travel=hood?0:(tracked?.106:.374)*weight;
  cam[1]-=travel+shift*(hood?.011:.026);
  // A short pull on engagement, with a small, opposing kick at the shift.
  const zoom=(.021*fast+.034*boost+.067*release-.018*shift)*(hood?.71:1);
  const lower=travel*(tracked?.123:.157)+(!hood?.035:0)*zoom;
  return [F*(1-zoom),cy+min(h,w)*(lower+.005*shift)]
 }
 function motion(s,F,yaw,pitch,slope){
  // Project travel, not the car's heading. A lateral slide or an oblique
  // tracking shot should sweep the frame sideways, even at a 90° view.
  const dir=s.free?Arcade.heading(s.x,s.nz,s.course)-yaw:-yaw;
  return [cos(dir),F*sin(dir),F*(pitch-slope)]
 }
 function expose(s,{F,cx,cy,w,h,yaw,pitch,slope,depth,dst,tmp}){
  const fast=pace(s),boost=rush(s),drive=max(fast,boost);
  if(drive<.02||s.speed<32||Night.budget<418000||reduced&&reduced.matches)return false;
  const [forward,lateral,vertical]=motion(s,F,yaw,pitch,slope);
  const step=min(1,s.speed/149)*(.042+.038*fast+.054*boost);
  // One-sided shutter, closing at the current frame. Seven depth-scaled
  // samples run into the image from the edge. The centre gets two shares.
  // Split red/blue from green so packed averages retain dark surface detail.
  tmp.set(dst);
  for(let y=1;y<h-1;y++){
   const vy=(y-cy)*forward-vertical;
   for(let x=1,k=y*w+1;x<w-1;x++,k++){
    const z=depth[k];if(z<.021)continue;
    const q=min(.01,step*z);
    const u=(((x-cx)*forward-lateral)*q+256.5|0)-256;
    const v=(vy*q+256.5|0)-256;
    if(!(u||v)||x<6*u||x-6*u>=w||y<6*v||y-6*v>=h)continue;
    const d=u+v*w;
    const a=tmp[k],b=tmp[k-d],c=tmp[k-2*d],e=tmp[k-3*d],f=tmp[k-4*d],g=tmp[k-5*d],l=tmp[k-6*d];
    const rb=2*(a&0xff00ff)+(b&0xff00ff)+(c&0xff00ff)+(e&0xff00ff)+(f&0xff00ff)+(g&0xff00ff)+(l&0xff00ff);
    const gr=2*(a&0xff00)+(b&0xff00)+(c&0xff00)+(e&0xff00)+(f&0xff00)+(g&0xff00)+(l&0xff00);
    dst[k]=0xff000000|((rb+0x40004)>>>3&0xff00ff)|((gr+0x400)>>>3&0xff00)
   }
  }
  return true
 }
 const lights={amber:'#ffa551',white:'#ddedff',red:'#ff412c',green:'#60ffdf',blue:'#70baff',rose:'#ff5189'};
 function line(ctx,x,y,u,v,color,width,alpha){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
  ctx.lineWidth=width;ctx.globalAlpha=min(1,alpha);ctx.strokeStyle=color;ctx.stroke()
 }
 function streaks(s,r){
  const {ctx,glints,w,h,F,cx,cy,yaw,pitch,slope,depth,night}=r;
  const power=min(s.speed/165,1)*(.59*pace(s)+.76*rush(s));
  if(power<.04||reduced&&reduced.matches)return;
  const [forward,lateral,vertical]=motion(s,F,yaw,pitch,slope);
  const scale=max(.63,h/680);
  for(const [x,y,radius,c,a,d] of glints){
   if(d>70||d<7||a<.25||x<0||x>=w||y<0||y>=h||depth[floor(y)*w+floor(x)]>1/(d-.62))continue;
   const duration=min(.24,2.95*power/d);
   const u=((x-cx)*forward-lateral)*duration,v=((y-cy)*forward-vertical)*duration;
   if(u*u+v*v<13)continue;
   const color=lights[c]||lights.white;
   const alpha=min(1,a*power)*(night?1:.46),thick=clamp(radius*.053,scale,3.8*scale);
   line(ctx,x,y,x-u,y-v,color,thick*3.6,alpha*.085);
   line(ctx,x,y,x-u*.88,y-v*.88,color,thick,alpha*.32);
   line(ctx,x,y,x-u*.39,y-v*.39,'#fff6df',thick*.52,alpha*.46)
  }
 }
 const spriteCache=new Map();
 function halo(ctx,p,w,h,alpha,color){
  if(w<.25||h<.25||alpha<.003)return;
  let image=spriteCache.get(color);
  if(!image){
   image=document.createElement('canvas');image.width=image.height=96;
   const c=image.getContext('2d'),m=c.createRadialGradient(48,48,0,48,48,48);
   m.addColorStop(0,color+'ff');m.addColorStop(.35,color+'83');m.addColorStop(1,color+'00');
   c.fillStyle=m;c.fillRect(0,0,96,96);spriteCache.set(color,image)
  }
  ctx.globalAlpha=min(1,alpha);ctx.drawImage(image,p[0]-w,p[1]-h,w*2,h*2)
 }
 function exhaust(s,r,at,side){
  const {ctx,night}=r,boost=rush(s),shift=kick(s),future=s.era===2;
  const pop=future?0:ease((shift-.32)/.53)*ease((s.speed-100)/52);
  if(boost+pop<.03)return;
  const pulse=.88+.095*sin(s.time*37+side)+.065*sin(s.time*83+side*3);
  const width=s.era===1?.613:s.era===0?.621:.75;
  const base=s.era===1?.257:s.era===0?.131:.66+.044*sin(s.time*2.4);
  const z=s.era===1?-2.24:-1.92,x=side*width;
  const tint=pop>.25?'#ff8843':future?'#36eaff':'#4498ff';
  const p=at(x,base,z),power=clamp((boost+.6*pop)*pulse,0,1.1);
  if(!p)return;
  const f=p[2],road=at(x,.017,z-.44,true);
  if(road&&s.air<.48){
   const fade=power*(night?.77:.33)*(1-ease(s.air/.48));
   halo(ctx,road,f*.54,f*.37,fade*.56,tint);
   halo(ctx,road,f*.29,f*.11,fade*.56,tint)
  }
  halo(ctx,p,f*(future?.46:.29),f*.23,power*.71,tint);
  if(future){
   halo(ctx,p,f*.57,f*.049,power*.9,'#3de9ff');return
  }
  const q=at(x,base-.053,z-.93*power);
  if(!q)return;
  // The jets stay attached to the exhaust through body roll and camera yaw.
  const dx=q[0]-p[0],dy=q[1]-p[1];
  for(let n=0;n<7;n++){
   const t=n/7,rad=f*(1-.73*t)*.126;
   halo(ctx,[p[0]+t*dx,p[1]+t*dy],rad,rad*.92,power*(.94-.72*t),tint)
  }
  line(ctx,p[0],p[1],p[0]+dx*.49,p[1]+dy*.49,'#dffaff',f*.043,power*.84)
 }
 function scrape(s,r,at,side){
  const {ctx,h}=r;
  if(s.era===2||s.air>.06)return;
  const hit=s.jolt||0,drop=s.kick||0;
  if(max(hit,drop)<.03)return;
  const elapsed=hit>drop?(1-hit)/2.3:(1-drop)/3.4;
  // Particles are evaluated from the suspension pulse. The same arc plays
  // at low or high frame rates, with no particle history after a reset.
  for(let i=0;i<13;i++){
   const key=37*i+side*73,age=elapsed-.079*rand(key);
   if(age<0||age>.207)continue;
   const vel=3.6+rand(key+7)*6.9+s.speed*.028,off=.51+rand(key+2)*1.77;
   const vy=.53+rand(key+13)*2.21;
   const point=t=>at(side*(off*t+.74+.22*rand(key+26)),max(.03,.064+t*(vy-t*10)),-2.19-vel*t,true);
   const p=point(age),q=point(max(0,age-.016));
   if(!p||!q)continue;
   const fade=1-age/.207;
   line(ctx,p[0],p[1],q[0],q[1],'#ff7635',max(1,h*.0039),.31*fade);
   line(ctx,p[0],p[1],q[0],q[1],'#ffd097',max(.58,h*.00175),fade);
   halo(ctx,p,h*.009,h*.009,fade*.74,'#ff8c36')
  }
 }
 // Droplets leave the tyre contact patch. Index them by simulation time
 // so a saved take, a seek and an adaptive redraw see the same spray.
 function tyreWater(s,r,at,side){
  if(!r.wetTyres||s.era>1||s.reverse||s.air>.075||reduced&&reduced.matches)return;
  const pace=ease((s.speed-30)/82),impact=clamp(s.kick||0,0,1);
  const force=(1-ease((s.air||0)/.075))*clamp(.74*pace+.66*impact,0,1);
  if(force<.028)return;
  const {ctx,h}=r;
  const x=s.era===1?.94:.82,slip=sin((s.course??s.yaw)-s.yaw);
  const size=Night.budget>380000?1:.8;
  const origin=-1.56;
  ctx.globalCompositeOperation='source-over';
  for(let n=0;n<5;n++){
   const u=fract(s.time*2.55+n*.2+.054*side);
   const v=.19*u*sin(n*17.7+s.time*4);
   const behind=3.42*u,swirl=slip*behind;
   const p=at(side*(x+.46*u+v)-swirl,.07+u*(.56+.23*impact),origin-behind,true);
   if(!p)continue;
   const radius=(.25+u*.81)*p[2]*size;
   const weight=force*(1-u)*ease(u/.179)*.284;
   halo(ctx,p,radius,radius*.57,weight,s.braking?'#cfadbf':'#b4cfea')
  }
  // Keep tyre water fine enough that it cannot be mistaken for the
  // brighter orange sparks produced by a hard landing.
  const rays=size===1?22:8;
  for(let i=0;i<rays;i++){
   const t=i*7.33+side*63;
   const a=fract(s.time*(3.7+1.8*rand(t))+rand(t+3));
   const lifter=.13+rand(t+5)*(.37+.41*impact);
   const drift=.29+rand(t+6)*.61,throwBack=.78+2.52*rand(t+9);
   const u=side*drift-throwBack*slip;
   const dot=v=>at(side*x+u*v,.042+lifter*4*v*(1-v),origin-throwBack*v,true);
   const p=dot(a),q=dot(max(0,a-.071));
   if(!p||!q)continue;
   const size=clamp(.00086*h,.53,1.77);
   line(ctx,p[0],p[1],q[0],q[1],'#d5eaff',size,.39*force*(1-a))
  }
  ctx.globalCompositeOperation='lighter'
 }
 function smoke(s,r,at,side){
  if(s.era===2||s.air>.06||!(s.drift>.24))return;
  const {ctx,night}=r,power=ease((s.drift-.24)/.66)*ease((s.speed-24)/68);
  const slip=sin(s.course-s.yaw);
  ctx.globalCompositeOperation='source-over';
  for(let i=0;i<8;i++){
   const t=fract(s.time*1.83+i*.125),z=1.87+t*2.65;
   const swirl=t*.18*sin(i*8.74+side+s.time*5);
   const p=at(side*(.982+.26*t)+swirl-slip*(z-1.63),.086+.45*t,-z,true);
   if(!p)continue;
   const radius=(.42+.95*t)*p[2];
   halo(ctx,p,radius,radius*.69,power*(1-t)*.27,night?'#b5bbd7':'#ece4dd')
  }
  ctx.globalCompositeOperation='lighter'
 }
 function paint(s,r){
  const {ctx,hidden,slope,hero,P,screen,w,h,depth}=r;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  streaks(s,r);
  if(!hidden&&!Night.hood){
   const a=Night.slip,u=sin(a),v=cos(a);
   const tilt=slope+(s.front||0)-(s.era===1?Night.dive*.11:0);
   const roll=-.024*s.follow-.012*(s.drift||0)*s.steer;
   const at=(x,y,z,ground=false)=>{
    const rise=ground?slope*z-(s.air||0):z*tilt+x*roll-.052*(s.kick||0);
    const p=P(hero[0]+x*v+z*u,hero[1]+y+rise,hero[2]+z*v-x*u);
    if(p[2]<.58)return null;
    const q=screen(p),i=floor(q[0]),j=floor(q[1]);
    return i<0||i>=w||j<0||j>=h||depth[i+w*j]>1/(p[2]-.19)?null:q
   };
   for(const side of [-1,1]){
    tyreWater(s,r,at,side);smoke(s,r,at,side);exhaust(s,r,at,side);scrape(s,r,at,side)
   }
  }
  ctx.restore()
 }
 return {active,mount,expose,paint}
})();
