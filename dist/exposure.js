'use strict';
// The Old Port clock, weather and player position determine every frame.
// Street shading and the final atmospheric pass sample the same state.
const Exposure=(()=>{
 const {sin,cos,abs,floor,min,max,round,PI}=Math;
 const clamp=(v,a=0,b=1)=>min(b,max(a,v));
 const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
 const fract=v=>v-floor(v);
 const day=1440,start=17*60+45;
 const seasons={winter:[458,1024],spring:[362,1158],summer:[321,1216],autumn:[402,1120]};
 function clock(h,t){
  const raw=start+t/10;
  const actual=typeof h.dayTime==='string'?h.dayTime.match(/^(\d\d):(\d\d)$/):null;
  const m=actual?+actual[1]*60+ +actual[2]:null;
  // Restore second-level interpolation under the displayed HH:MM clock.
  // Explicit date-preview overrides can also set a fixed time of day.
  return m==null||m===floor(raw)%day?raw%day:m
 }
 function street(s){
  if(!s?.land?.harbour||!s.history?.weather)return null;
  const h=s.history,w=h.weather,t=h.elapsed||0;
  const season=h.season||w.season||'autumn',minute=clock(h,t);
  const [rise,set]=seasons[season]||seasons.autumn;
  const dawn=smooth((rise+33-minute)/72),dusk=max(dawn,smooth((minute-set+37)/74));
  const rain=clamp(w.rain||0),snow=clamp(w.snow||0),fog=clamp(w.fog||0),wind=clamp(w.wind??.32);
  const p=(s.x||0)*.031+(s.nz||0)*.013;
  const cloud=clamp(.42+.23*sin(t*.057+p)+.16*cos(t*.091-p*.62)+.13*cos(t*.021+2.7));
  const sun=clamp((w.sun??.82)*(1-.93*dusk)*(1-.28*cloud));
  const light=clamp(.83+.16*sun-.355*dusk-.136*rain-.084*snow-.047*cloud);
  let wet=rain;
  // Sample earlier weather instead of storing a paint counter. Drying
  // survives a jump, a parked interval and a reload of the same date.
  if(h.date&&typeof Almanac!=='undefined'&&Almanac.weather&&rain<.99&&season!=='winter'){
   for(const lag of [34,76,134]){
    if(t<lag)break;
    wet=max(wet,(1-lag/179)*Almanac.weather(h.date,t-lag).rain)
   }
  }
  return {wet:clamp(.946*wet+.22*snow),light,sun,rain,snow,fog,wind,dusk,cloud,minute}
 }
 // A small illumination field reads reciprocal depth at the centre of
 // each cell. Background mist can hide a skyline without whitening the car.
 let field;
 function surface(w,h){
  if(field&&field.w===w&&field.h===h)return field;
  const canvas=typeof document!=='undefined'?document.createElement('canvas'):
   typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null;
  if(!canvas)return null;
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  if(!ctx?.createImageData)return null;
  const image=ctx.createImageData(w,h);
  return field={canvas,ctx,image,w,h,across:new Float32Array(w),glow:new Float32Array(w)}
 }
 const weatherMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
 function veil(c,W,H,q,s,view,t){
  const scale=min(1/9,156/max(W,H)),w=max(26,round(W*scale)),h=max(26,round(H*scale));
  const f=surface(w,h);
  if(!f)return;
  const {depth,w:dw,h:dh}=view,valid=depth&&dw*dh<=depth.length,cy=view.van??view.cy??.439;
  const {rain,snow,fog,sun,cloud,dusk}=q;
  const target=view.sunX??-.92;
  const angle=view.yaw??s.yaw??0;
  const phase=t*.051+sin(angle)*3.15+(s.nz||0)*.009-(s.x||0)*.006;
  const shade=.4+.23*cloud,air=.005+.364*fog+.196*rain+.147*snow;
  const tone=.39*dusk+.09*rain+.052*snow;
  const storm=.152*rain+.104*snow;
  const sunY=cy-.128-.164*(1-dusk);
  const pixels=f.image.data;
  for(let i=0;i<w;i++){
   const x=(i+.5)/w;
   f.across[i]=sin(phase+x*5.41)+.56*cos(.57*phase-x*10.73)+.31*sin(15.5*x+phase*.33);
   f.glow[i]=1/(1+((x-target)*3.45)**2)
  }
  for(let j=0,k=0;j<h;j++){
   const y=(j+.5)/h,ridge=clamp(1-abs(cy-y)*1.7);
   const ground=smooth((y-cy)/.17),high=smooth((cy-y)*4.3);
   // A broad vertical falloff keeps tree branches and slender railings
   // resolved at full output size even with a coarse illumination field.
   const twilight=dusk*(.168*(1-ground)+.243*high);
   const skyTone=storm*(.44+.56*high)*(1-ground);
   const wave=.39*sin(6.9*y+phase*.54)+.23*cos(18.7*y-t*.037);
   const row=valid?floor(y*dh)*dw:0;
   const aureole=.174*sun*(1-.68*rain)/(1+((y-sunY)*3.27)**2);
   for(let i=0;i<w;i++){
    const inv=valid?depth[row+floor((i+.5)*dw/w)]:ground*.071;
    const sky=inv<.00001;
    const far=sky?.71+.29*ridge:clamp((1/max(inv,.0001)-5)/86);
    const shadow=clamp(shade+.235*f.across[i]+wave);
    const mist=air*far*(.35+1.31*ridge)*(1-.48*dusk);
    const cold=tone*(.72+.28*far)+skyTone+.078*shadow*ground*(1-dusk);
    const dim=twilight+.096*shadow*high+.095*dusk*far*(1-ground);
    const warmth=aureole*f.glow[i]*far*(1-.64*shadow);
    const a=mist+cold+dim+warmth,div=1/max(.001,a);
    pixels[k++]=(mist*(201-96*dusk)+cold*15+dim*18+warmth*255)*div;
    pixels[k++]=(mist*(214-100*dusk)+cold*31+dim*39+warmth*168)*div;
    pixels[k++]=(mist*(224-93*dusk)+cold*54+dim*78+warmth*83)*div;
    pixels[k++]=255*min(.91,a)
   }
  }
  f.ctx.putImageData(f.image,0,0);
  c.imageSmoothingEnabled=true;c.drawImage(f.canvas,0,0,W,H)
 }
 function glint(c,W,H,q,view){
  const x=view.sunX;
  if(!Number.isFinite(x)||x<-.26||x>1.26||q.sun<.18)return;
  const cy=(view.van??view.cy??.44)-.119-.164*(1-q.dusk);
  const {depth,w,h}=view;
  let exposure=.46;
  if(depth&&w*h<=depth.length&&x>=0&&x<1&&cy>=0&&cy<1){
   exposure=0;
   for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
    const k=clamp(floor(x*w+i*w*.008),0,w-1)+w*clamp(floor(cy*h+j*h*.01),0,h-1);
    exposure+=clamp(1-36*depth[k])/35
   }
  }
  const gain=exposure*q.sun*(1-.77*q.rain)*(1-.53*q.cloud);
  if(gain<.025)return;
  c.save();
  c.translate(x*W,cy*H);
  c.globalCompositeOperation='screen';
  c.globalAlpha*=gain;
  const r=H*.234;
  const halo=c.createRadialGradient(0,0,0,0,0,r);
  halo.addColorStop(0,'#fff4c999');halo.addColorStop(.091,'#ffd5956f');
  halo.addColorStop(.33,'#ffac5f38');halo.addColorStop(1,'#ff9a4700');
  c.fillStyle=halo;c.fillRect(-r,-r,2*r,2*r);
  c.scale(1.54,.044);c.globalAlpha*=.61;c.fillRect(-r,-r,2*r,2*r);
  c.restore()
 }
 // Stable component seeds keep a bead or flake on its own trajectory.
 // No simulation state advances in this pass.
 const grains=(()=>{
  let seed=0x5ba07;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  return Array.from({length:416},()=>[rand(),rand(),rand(),rand(),rand()])
 })();
 function precipitation(c,W,H,q,s,view,t){
  if(max(q.rain,q.snow)<.013)return;
  const snow=q.snow>q.rain,opacity=snow?q.snow:q.rain;
  const yaw=view.yaw??s.yaw??0,drift=.126*q.wind*cos(yaw-.64);
  const reach=clamp((s.speed||0)/122)*cos(yaw-(s.yaw||0));
  const ratio=W/H,travel=s.tyreTravel||0;
  const n=clamp(round(W*H/3160),119,382),k=clamp(H/816,.7,2.32);
  const alpha=c.globalAlpha;
  c.save();c.lineCap='round';
  for(let band=0;band<3;band++){
   const stride=.59+.46*band;
   c.globalAlpha=alpha*opacity*(snow?.34+.16*band:.195+.098*band);
   if(snow)c.fillStyle='#f5fbff';
   c.beginPath();
   for(let j=band;j<n;j+=3){
    const [a,b,r,z,d]=grains[j];
    const fall=t*(snow?.142:.874)*stride*(.85+.21*r);
    const age=fract(fall+b+travel*.0016*stride);
    const y=1.22*age-.12;
    // Keep gust displacement local to a single visible trajectory.
    // Multiplying the current gust by the entire elapsed time causes
    // violently accelerating particles on long visits and date restores.
    const u=a+.0078*t*stride*(.65+.32*d)+drift*age-.31*sin(yaw)-.052*sin(yaw*2);
    const wind=snow?.039*sin(2.2*t+39*z)+.018*sin(3.16*t+39*d):.001;
    const x=fract(u+wind+travel*.00171*(d-.5))-.5;
    const px=W*(.5+x*1.12+reach*(y-.44)*(d-.5)*.117),py=y*H;
    if(snow){
     const size=(.65+z)*k*stride;
     // Do not tessellate hundreds of disconnected curves as one
     // full-screen winding path on a software canvas.
     if(size<1.14)c.fillRect(px-size*.87,py-size*.87,size*1.74,size*1.74);
     else{c.beginPath();c.arc(px,py,size,0,2*PI);c.fill()}
    }else{
     const length=H*(.006+.013*z)*stride;
     const dx=length*(drift+.045*(d-.5)+reach*x*ratio*.51);
     c.moveTo(px,py);c.lineTo(px+dx,py+length*(1+.16*reach))
    }
   }
   if(!snow){c.lineWidth=(.61+.22*band)*k;c.strokeStyle='#d5e8fa';c.stroke()}
  }
  c.restore()
 }
 // Wet asphalt and visible geometry share reciprocal depth values.
 // Test both so specular streaks stop on kerbs, pedestrians and bodywork.
 function sparkle(c,W,H,q,s,view,t){
  const {depth,wetDepth,w,h}=view;
  if(!wetDepth||!depth||w*h>depth.length||w*h>wetDepth.length||q.wet<.024)return;
  const van=clamp(view.van??view.cy??.44,.05,.938);
  const yaw=view.yaw??s.yaw??0,travel=(s.tyreTravel||0)*cos(yaw-(s.yaw||0));
  const size=clamp(H/720,.65,2.34),alpha=c.globalAlpha*q.wet;
  const n=clamp(round(W*H/2830),108,400);
  c.save();
  for(let i=0;i<n;i++){
   const [u,v,r,d,b]=grains[i];
   const age=fract(v+travel*(.022+.008*r)),distance=.154/(1-.864*age);
   const x=.5+(u-.5)*(.34+1.47*distance)-.274*sin(yaw);
   const y=van+(1-van)*distance;
   if(x<0||x>=1||y>=1)continue;
   const k=floor(y*h)*w+floor(x*w);
   if(!wetDepth[k]||wetDepth[k]!==depth[k])continue;
   const strip=1/(1+((x-(view.sunX??-1))*6.7)**2);
   const amount=(.048+.088*b+.112*q.sun*strip)*(.72+.28*cos(2.14*t+d*46));
   const length=(1+3.3*d)*size*(.76+distance);
   c.globalAlpha=alpha*amount*clamp(age*5);
   c.fillStyle=r<.24?'#ffe2b4':'#e6f8ff';
   c.fillRect(W*x,H*y,length,size*(.44+.6*b))
  }
  c.restore()
 }
 function spray(c,W,H,q,s,view,t){
  const speed=clamp(((s.speed||0)-13)/76);
  if(q.wet<.045||!speed||s.reverse||!view.tyres||s.air>.11||
   cos((view.yaw??s.yaw??0)-(s.yaw||0))<.45)return;
  const journey=(s.tyreTravel||0)*.161;
  c.save();
  for(let j=0;j<2;j++){
   const tyre=view.tyres[j];if(!tyre)continue;
   const [x,y,k]=tyre,p=x*W,v=y*H,r=H*clamp(k,.032,.35),sd=j*2-1;
   if(x<-.08||x>1.08||y<.21||y>1.12)continue;
   const len=r*(.227+.397*speed);
   c.save();c.translate(p,v);c.rotate(sd*.37);
   c.globalAlpha*=q.wet*speed;
   const veil=c.createRadialGradient(0,0,0,0,0,len);
   veil.addColorStop(0,'#c0d7e36a');veil.addColorStop(.52,'#b3d0de30');veil.addColorStop(1,'#a0bcc800');
   c.save();c.scale(1,.32);c.fillStyle=veil;
   c.fillRect(-len,-len,len*2,len*2);c.restore();
   c.fillStyle='#d4ecff85';
   for(let i=0;i<32;i++){
    const [a,b,d,z]=grains[3*i+j],age=fract(a+t*2.3+journey);
    const dx=sd*len*(age*.63+.42*(b-.43)),dy=(age*.57-.83*d*4*age*(1-age))*len*.31;
    const size=.45+.71*z+.004*r;
    c.fillRect(dx,dy,size,.67*size)
   }
   c.restore()
  }
  c.restore()
 }
 function draw(s,c,w,h,view={}){
  const q=street(s);
  if(!q||!c||!(w>0&&h>0))return false;
  const quiet=weatherMotion?.matches||typeof Vistas!=='undefined'&&Vistas.reduced();
  const t=s.history.elapsed||0;
  const prev=c.fillStyle,stroke=c.strokeStyle;
  c.save();
  try{
   veil(c,w,h,q,s,view,quiet?0:t);
   glint(c,w,h,q,view);
   if(!quiet){
    sparkle(c,w,h,q,s,view,t);
    spray(c,w,h,q,s,view,t);
    precipitation(c,w,h,q,s,view,t)
   }
  }finally{
   c.restore();
   if(c.fillStyle!==prev)c.fillStyle=prev;
   if(c.strokeStyle!==stroke)c.strokeStyle=stroke
  }
  return true
 }
 return {street,draw}
})();
