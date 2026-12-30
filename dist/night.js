'use strict';
// Sundown's causeway. Camera-space geometry and a reciprocal depth buffer.
// No GL context, remote tiles, credentials or third-party libraries required.
const Night=(()=>{
const {atan,atan2,round,ceil,exp,hypot}=Math;
const {span,watson,cut,off,town,north,west,belle,shore,alton,fifth,marina,star,palm:palmExit}=Miami;
const tau=2*PI,mod=(s,n)=>(s%n+n)%n,wave=(z,k,o=0)=>sin(z*k*tau/span+o);
const bump=(z,a,b,r)=>ease((z-a+r)/r)*ease((b+r-z)/r);
const rampEnd=north-192,ramp=z=>bump(mod(z,span),off,rampEnd,96);
const roadEdge=z=>6.28-3.74*ramp(z);
const laneLimit=z=>min(3.98,roadEdge(z)-1.41);
const lower=z=>bump(mod(z,span),off+72,rampEnd-72,72);
const flank=(z,x)=>x+Math.sign(x)*6.3*lower(z);
const descent=z=>-4.7*lower(z);
const onRamp=z=>mod(z,span)>=off&&mod(z,span)<rampEnd;
const lampPower=z=>{
 const d=mod(z,span);
 return (d>160&&d<265||d>cut+154&&d<cut+272||d>town&&d<town+105||d>star+218&&d<star+332)?.045:round(d/24)%6===1?.55:1
};
function roadY(s){
 if(scene?.grid)return 0;
 if(scene)return altitude(s);
 const z=mod(s,span);
 const sea=z>span/2?z-span:z;
 return 2.53+7.2*bump(sea,-125,119,298)+12*bump(z,cut+222,cut+282,295)+8.4*bump(z,off+135,rampEnd-124,202)+3.8*bump(z,west+241,west+304,168)+4.3*bump(z,belle-161,belle-139,179)+10.6*bump(z,marina-369,marina-301,284)+.22*wave(s,19)
}
const grade=z=>(roadY(z+1)-roadY(z-1))*.5,heading=Miami.yaw;
function district(z){
 const d=mod(z,span);
 return d<watson?'PortMiami':d<cut?'Watson Island':d<off?'Biscayne Bay':d<rampEnd?'Biscayne ramp':d<west?'Downtown':d<west+600?'Venetian Cswy':d<west+1400?'Biscayne Island':d<west+2020?'San Marco':d<west+2570?'San Marino':d<west+2890?'Di Lido':d<belle?'Rivo Alto':d<shore?'Belle Isle':d<alton?'Dade Blvd':d<fifth?'Alton Road':d<fifth+192?'5th Street':d<marina?'MacArthur Cswy':d<star+312?'Star Island':d<palmExit-220?'MacArthur Cswy':'Palm Island'
}
const deck=new Uint8Array(span/24);
for(const [a,b] of [...Miami.bridges,[off,rampEnd]])deck.fill(1,a/24,b/24);
const bridge=z=>!!deck[floor(mod(z,span)/24)];
const sodium=z=>{let p=mod(z,span);return p<watson||p>cut-144&&p<town||p>west&&p<belle||p>fifth};
function cruise(z){
 const turn=max(abs(Miami.turn(z-20,z+24)),abs(Miami.turn(z+18,z+72)),abs(Miami.turn(z+68,z+116)));
 const d=mod(z,span);
 return min(96-21*max(ramp(z),ramp(z+46)),96-55*ease((turn-.078)/.38),d>west+500&&d<fifth?67:96)
}
// Every point on this frame uses a single tangent basis anchored at the car.
// Transform lane offsets along the cross section normal at each sample.
let origin=Miami.sample(0);
function roadX(z){
 const p=Miami.sample(z);
 return (p.y-origin.y)*origin.u-(p.x-origin.x)*origin.v
}
function worldPoint(x,y,z,along=0){
 if(scene?.grid)return P(x,y,z+along);
 if(scene)return routePoint(x,y,z,along);
 const p=Miami.sample(z);
 const east=p.x-origin.x-x*p.v+along*p.u,south=p.y-origin.y+x*p.u+along*p.v;
 return P(south*origin.u-east*origin.v,y,at+east*origin.u+south*origin.v)
}

const col=(r,g,b)=>(255<<24)|((b>255?255:b)<<16)|((g>255?255:g)<<8)|(r>255?255:r);
const rgb=(r,g=r,b=g)=>[r,g,b],mul=(a,x)=>[a[0]*x,a[1]*x,a[2]*x];
let w,h,F,cx,cy,cam,yaw,pitch,cs,sn,cp,sp,bank,co,si,buf3,ctx,frame,dst,depth,at,time,glints=[],hero;
let skyline,seaLine,storedScale,streakBuffer,falloff;
// Downsampled lens scatter. Only high luminance samples spill onto adjacent
// pixels. Bilinear reconstruction works independently of CSS filters.
let bloom,glowImage;
function scatter(){
 const n=6,W=ceil(w/n),H=ceil(h/n);
 if(!bloom||bloom.width!==W||bloom.height!==H){
  bloom=buf(W,H,()=>{});glowImage=bloom.getContext('2d').createImageData(W,H)
 }
 const data=glowImage.data;
 let i=0;
 for(let y=0;y<h;y+=n)for(let x=0;x<w;x+=n){
  let r=0,g=0,b=0;
  for(let j=y;j<min(y+n,h);j+=2){
   for(let k=j*w+x,end=j*w+min(x+n,w);k<end;k+=2){
    const c=dst[k],R=c&255,G=c>>8&255,B=c>>>16&255;
    const f=max(0,(R+G+G+B-570)*.000125);
    r+=R*f;g+=G*f;b+=B*f
   }
  }
  data[i++]=r;data[i++]=g;data[i++]=b;data[i++]=255
 }
 bloom.getContext('2d').putImageData(glowImage,0,0);
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.59;
 ctx.drawImage(bloom,0,0,W*n,H*n);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
}
// A linear-light layer on top of the software rasterizer. Match normal,
// roughness and relief UVs to each diffuse mip, including cobblestones.
let surfaceData,filmMode=true;
const linear=Float32Array.from({length:256},(_,x)=>((x/255)**2.2));
const display=Uint8Array.from({length:8192},(_,x)=>{
 const l=x/4096,t=l<.76?l:.76+.24*(1-exp(-4.17*(l-.76)));
 return round(255*t**(1/2.2))
});
function expose(x){return display[clamp(x*4096|0,0,8191)]}
function prepareRelief(mat,id=0,tiles=0){
 const im=images.aggregate;
 if(!im||mat[0].relief)return;
 const sq=id?256:512,srcX=id?(id-1)*256:0,srcY=id?512:0;
 for(const l of mat){
  const target=buf(l.w,l.h,(c,W,H)=>{
   const repeat=tiles||(id?4:3),across=tiles||2;
   for(let i=0;i<across;i++)for(let j=0;j<repeat;j++)c.drawImage(im,srcX,srcY,sq,sq,i*W/across,j*H/repeat,W/across,H/repeat)
  });
  l.relief=new Uint32Array(target.getContext('2d').getImageData(0,0,l.w,l.h).data.buffer)
 }
}
// Trowbridge-Reitz GGX distribution with Smith masking and Schlick Fresnel.
// Inputs are direction cosines and perceptual roughness. Output is BRDF*N.L.
function ggx(nl,nv,nh,vh,rough,f0){
 if(nl<=.001||nv<=.001||nh<0)return 0;
 const a=rough*rough,a2=a*a,top=nh*nh*(a2-1)+1;
 const distribution=a2/(PI*top*top);
 const visibility=.5/(nl*sqrt(nv*nv*(1-a2)+a2)+nv*sqrt(nl*nl*(1-a2)+a2));
 const u=1-clamp(vh,0,1),fr=f0+(1-f0)*u*u*u*u*u;
 return nl*distribution*visibility*fr
}
// Cache the direct specular lobe in bins of slope offset and roughness.
// Sky reflection uses the actual occluders already drawn in this frame.
const gloss=Float32Array.from({length:48*512},(_,i)=>{
 const alpha=.155+(i>>9)*.014,off=(i&511)/512;
 return min(1.75,ggx(.19,.19,sqrt(1-off),.19,alpha,.034))
});
function pavementLight(){
 if(!filmMode||!images.aggregate||!surfaceData)return;
 const dark=scene?scene.night:true,old=scene?.old;
 const van=scene?scene.van:round(cy+F*Math.tan(pitch)),wx=scene?scene.lightX:w*.61;
 const wet=scene?scene.wet:.82;
 const grid=!!scene?.grid;
 const Lx=grid?sin(scene.vehicleSky.sunDir-yaw):clamp((wx-cx)/F,-2.8,2.8),Ly=scene?.desert?.175:.113;
 const sun=dark?.016:scene?.id==='jp'?.065:.134;
 const source=scene?scene.sun:[.56,.64,.81];
 const a0=clamp(van+1,1,h);
 const widthScale=grid?clamp(F/890,.48,3):1;
 const damp=old?.65:.97,skyGain=dark?1.2:.57,bumpGain=dark?.57:1.13;
 const red=source[0],green=source[1],blue=source[2];
 const road=wetDepth,z=depth,pixels=dst,surface=surfaceData;
 const lastSky=min(h-1,van-1),horizon=van*w;
 for(let y=a0;y<h;y++){
  const grazing=(y-van)/F,q=1-min(1,grazing),fres=.031+.969*q*q*q*q*q;
  const v=2*van-y,vertical=(grazing-Ly)*.66;
  const reflection=.93*wet*(.346+.62*fres),fade=clamp(v/(.17*h),0,1);
  const nfactor=clamp(grazing*9,0,1);
  const ripple=grid?widthScale*(.089+.411*nfactor):1;
  const spread=grid?max(1,round(widthScale*(1+6*nfactor)))*w:0;
  const moveX=2+nfactor,moveY=1.02+nfactor*.83;
  for(let x=0,k=y*w;x<w;x++,k++){
   const d=road[k];
   if(!d||d!==z[k])continue;
   const m=surface[k],nx=(m&255)-127,ny=(m>>8&255)-127,relief=(m>>>24)-158,r=m>>>16&255;
   const wetness=wet?clamp(wet*(1.33-.0051*r+.88*max(0,-relief*.016)),0,1):0;
   const micro=(.00277-.0017*wetness)*nfactor;
   const grad=(nx*Lx-ny)*micro;
   const light=clamp(1+grad*bumpGain+relief*.00118,.55,1.41);
   const dx=((x-wx)/F)*.65+nx*micro,dy=vertical+ny*micro;
   const colIndex=min(511,((dx*dx+dy*dy)*4700)|0);
   const row=clamp((r*.174+7-30*wetness)|0,0,47);
   const specular=gloss[(row<<9)+colIndex]*sun*(.48+.52*wetness);
   const base=pixels[k];
   // Dry roads and rows beyond the reflection still receive direct light.
   let sky=0,weight=0;
   if(wet&&v>0){
    const t=clamp(1.15-r*.0027,.2,1);
    const sx=clamp((x+nx*moveX*.26*ripple)|0,0,w-1);
    const sy=clamp((v+(ny*moveY+relief*.22)*ripple)|0,0,lastSky);
    const index=sy*w+sx;
    sky=pixels[index];
    // Three-tap tent with constant angular width across resolutions.
    if(grid&&index>=spread&&index+spread<horizon){
     sky=((sky>>>1)&0x7f7f7f)+((pixels[index-spread]>>>2)&0x3f3f3f)+((pixels[index+spread]>>>2)&0x3f3f3f)
    }
    weight=reflection*t*damp*(.37+.57*wetness)*fade
   }
   const albedo=light*light*(1-.19*wetness)*(1-weight*.44);
   const reflected=weight*skyGain;
   const R=linear[base&255]*albedo+linear[sky&255]*reflected+specular*red;
   const G=linear[(base>>8)&255]*albedo+linear[(sky>>8)&255]*reflected+specular*green*.81;
   const B=linear[(base>>16)&255]*albedo+linear[(sky>>16)&255]*reflected+specular*blue*.61;
   // expose() already returns a byte from the display table.
   pixels[k]=0xff000000|(expose(B)<<16)|(expose(G)<<8)|expose(R)
  }
 }
}
// Oblique reflections of the local sky and lit buildings move across glass.
// The dielectric top layer and metallic base have separate highlight widths.
function varnish(dotEye,nl,viewLight,glass,metal){
 if(nl<.003)return 0;
 const nv=max(.005,abs(dotEye)),f=1/sqrt(max(.0001,2+2*viewLight));
 const vhd=clamp(f*(1+viewLight),0,1),nh=clamp((nl+dotEye)*f,0,1);
 return min(2.7,ggx(nl,nv,nh,vhd,glass?.115:.213,.046)+
   (glass?0:.17*ggx(nl,nv,nh,vhd,metal?.325:.43,metal?.71:.36)))
}

// Refracted backdrop plus a shallow-angle reflection on the sea plane.
// Transform camera rays into local east/north so the ripples stay in place
// when the driver changes direction. Two independent travelling wave sets.
const chop=Float32Array.from({length:4096},(_,i)=>sin(tau*i/4096));
function shoreline(){
 if(scene.desert)return;
 const {van,lightX,night,sun,id,side}=scene;
 const {x,y,u,v}=scene.A.o,top=max(0,van+1);
 const originE=x+u*(cam[2]-at)-v*cam[0],originS=y+v*(cam[2]-at)+u*cam[0];
 const ang=u*cs-v*sn,dir=v*cs+u*sn;
 const movement=time*350,light=night?.54:1.12;
 const warm=['fr','jp','us','in'].includes(id),misty=['ca','no'].includes(id);
 for(let j=top;j<h;j++){
  const dp=(j-van)/F;
  const d=cam[1]/dp;
  if(d>488)continue;
  const X=originE+d*ang,Y=originS+d*dir,a=d/F;
  const g=ease((dp-.006)*19),coverage=g*(.28+.42*(1-min(1,dp))**5);
  const scale=min(.061*h,1+(j-van)*.268);
  for(let i=0,k=j*w;i<w;i++,k++){
   if(depth[k])continue;
   const east=X-dir*(i-cx)*a,south=Y+ang*(i-cx)*a;
   const normal=chop[(east*277+south*473+movement)&4095]+.69*chop[(south*718-east*484-1.45*movement)&4095]+.38*chop[(south*1466+east*825+3.8*movement)&4095];
   const detail=chop[(east*2203-south*4327+normal*504+2.63*movement)&4095];
   const ny=.79*normal+.29*detail,nx=detail+.4*normal;
   const colX=clamp(round(i+scale*.46*nx),0,w-1);
   const rowY=clamp(round(van-(j-van)*.87+scale*ny),0,min(h-1,van-1));
   const base=dst[k],reflect=dst[rowY*w+colX];
   const ros=clamp(coverage*(.56+.31*ny),.0,.72);
   const sky=ros*(night?1.29:1),tone=(1-ros)*(.94-.084*ny);
   const delta=(i-lightX)/F+.093*nx;
   const glint=light*max(0,1-abs(delta)*15)*max(0,ny-.89)**3;
   const q=glint*145+g*(night?1.3:7.2);
   dst[k]=col((base&255)*tone+(reflect&255)*sky+q*sun[0],(base>>8&255)*tone+(reflect>>8&255)*sky+q*(warm?.83:1),(base>>16&255)*tone+(reflect>>16&255)*sky+q*(misty?1.1:warm?.61:.87))
  }
 }
}
// Separate hull, mast, boom and billowing sails. The near shore occludes
// the keel naturally as the route climbs above the lake.
// Distances are expressed in metres. Track the hull in the same world
// frame as the road, including through a change in compass bearing.
function passage(z,x,j,dir,id,era,night){
 const n=Marina.boatType(id,era,j),im=Marina.sprite(n,night,era);
 if(!im)return;
 const mid=worldPoint(x,0,z);
 const L=[18.1,13.7,21.4,12.7][n]*(1+.28*rand(j+33));
 if(mid[2]<1||mid[2]>306||abs(mid[0])-L>mid[2]*cx/F)return;
 const d=mid[2],size=L*ease((306-d)/72);
 if(size<=.1)return;
 const facing=-dir*(x>0?1:-1),sway=sin(time*1.3+j)*.026+.012*sin(time*1.71+j);
 const bob=.17*sin(time*1.47+j)+.055*sin(time*2.3+j);
 const H=size*im.height/im.width;
 const p=(u,v,w=0)=>worldPoint(x+facing*(.38*u*size+.94*w),v+bob+u*size*sway,z,dir*(.93*size*u-.38*w));
 const name='craft-'+n+night+(era===2);
 const body=cached(name,()=>buf(im.width,im.height,c=>c.drawImage(im,0,0)),5);
 const reflection=cached(name+' mirrored',()=>buf(312,156,c=>{c.globalAlpha=.43;c.drawImage(im,0,0,312,156)}),4);
 const ud=(u,v,f)=>vert(p(u,(.97-v)*H*f,1.31*(1-4*u*u)),night?rgb(.91,.96,1.12):rgb(1),u+.5,v);
 const pieces=d<140?6:3;
 for(let k=0;k<pieces;k++){
  const a=k/pieces-.5,b=(k+1)/pieces-.5;
  mesh([ud(a,0,1),ud(b,0,1),ud(b,1,1),ud(a,1,1)],body,true)
 }
 // A separate mirror pass broken into strips by the wake. Alpha composites
 // over the lake colour and stays behind the rail and shoreline rocks.
 const bands=d<124?18:8;
 const rx=(u,t)=>vert(p(u+.028*sin(j+time*3.1+t*25),-H*t*.92),night?rgb(.84,.93,1.11):rgb(.78,.83,.91),u+.5,.96-t*.957);
 for(let k=0;k<bands;k++){
  const a=k/bands,b=(k+1)/bands;
  mesh([rx(-.5,a),rx(.5,a),rx(.5,b),rx(-.5,b)],reflection,true)
 }
 const foam=night?[92,134,155]:[201,218,217];
 for(let k=0;k<(d<150?44:17);k++){
  const h=fract(time*(.22+rand(j+k)*.11)+rand(k+71)),s=rand(k*8+37)-.5;
  const u=.395-h*1.71,v=(.05+sin(14*h+time*4+k)*.067),span=(1+4.6*h)*s;
  beam(p(u,v,span),p(u-.04-.146*h,v*.38,span+.05),.084+.18*(1-h),mul(foam,1-h*.62))
 }
 if(night||era===2){
  spark(p(.38,.086*size),1.52,era===2?'blue':'amber',.91);
  spark(p(-.31,.18*size),.74,'red',.76)
 }
}
function shippingLane(){
 if(scene.desert||!images.vessels)return;
 const {id,night,era,side}=scene;
 const speed=era>=3?1.73:era===2?6.12:3.94;
 for(const dir of [-1,1]){
  const gap=dir>0?159:127,phase=time*speed*dir+(dir>0?126:76);
  const first=floor((at-phase-32)/gap);
  for(let j=first;j<=first+3;j++){
   const z=j*gap+phase,dist=dir>0?55:34;
   if(z<at-28||z>at+301||abs(tourTurn(z-40,z+40))>.94)continue;
   passage(z,side*(dist+2.7*sin(j+time*.123)),j+(dir>0?2:0),dir,id,era,night)
  }
 }
}
// The same cast is visible from the road. Distant tables share an atlas.
// When near enough to see a gesture, sample the animated close-up rig.
function roadsidePlay(s,n,z,p,size,people,site=null,hist=null){
 if(scene?.L?.harbour&&!hist)return true;
 const st=hist&&n===0?OldPort.terraceStyle(hist):hist&&n===2?2:styleOf(s.era),id=stories[n];
 if(!images[id])return false;
 if(scene?.grid&&!site)p=[p[0],p[1],p[2]-.45];
 // shadowPeople draws a single card. Reject the same invisible card here
 // before posing and reading three textures for someone behind the lens.
 if(outsideCard(p,size*.796))return true;
 const px=F*size/p[2];
 const imminent=(hist|| (filmMode?p[2]<24:px>70&&p[2]<17))&&typeof Performers!=='undefined';
 let m;
 if(imminent){
  const close=site&&px>268;
  const fps=hist&&px<40?4:hist&&px<79?8:filmMode||px>148?30:15;
  const stamp=hist?(n===2&&hist.chapter==='beyond'?0:Chronicle.actorClock(hist,n,hist.elapsed)):time;
  const tt=floor(stamp*fps+1e-6)/fps,name='activePeople'+st+'-'+n+(close?'-near':'')+(hist?'-quay':'');
  const edition=hist?hist.date+hist.line+hist.chapter+hist.game+(hist.objects?.bench?.plaque||''):'';
  let a=poses.get(name);
  if(!a||a.tt!==tt||a.edition!==edition){
   const width=close?264:156,small=close?'near':true;
   const tile=buf(width,width,c=>hist?
    OldPort.perform(c,hist,n,st,tt,.5*width,width*153/156,width,small):
    Performers.paint(c,n,st,tt,.5*width,width*153/156,width,false,small));
   a={m:texture(tile,2),tt,edition};poses.set(name,a)
  }
  m=a.m
 }else m=cached('friends'+n+' '+st,()=>buf(156,156,c=>atlas(c,id,st,78,153,156,n===1?133:153)));
 if(site){
  // Stay behind the intervening palm and ahead of the quay railing. The
  // scene sits on the pavement even when the camera tilts into a crane shot.
  // The seated diners and chess players occupy different fractions of
  // their original cells. Both are shorter than the standing proposal.
  const [x,z]=site,d=size*[.294,.356,.357][n],L=2*d;
  const support=typeof Performers!=='undefined'&&Performers.seats?Performers.seats(m):null;
  const cut=L*(1-(support?.baseline??.98));
  if(support&&scene.shadows&&p[2]<42){
   const A=1.2*d,B=.32*d;
   placeShade(support.pad,x-A*cs-B*sn,z+A*sn-B*cs,2*A*cs,-2*A*sn,
    A*sn,A*cs,.72*ease((42-p[2])/15));
   if(!scene.night&&Night.budget>265000){
    const u=scene.castX,v=scene.castZ;
    // Keep the near edge of the shadow directly under the shoes and
    // chair legs, independent of which way the camera sees this group.
    if(hypot(u,v)>.12)placeShade(support.shade,x-d*cs-u*cut,z+d*sn-v*cut,
     L*cs,-L*sn,L*u,L*v,.349*ease((35-p[2])/12))
   }
  }else if(!support||!scene.shadows)cityShade(x,z,L,.65*L);
  const corner=(u,v)=>P(x+cs*d*u,.163-cut+d*v,z-sn*d*u);
  map(corner(-1,2),corner(1,2),corner(1,0),corner(-1,0),m,people,true)
 }else shadowPeople(p,size,people,m);
 return true
}
function shadowPeople(p,size,people,im){
 card(p,size*.796,size*.796,im,people)
}

function sailboats(){
 const {id,desert,side,old,night}=scene;
 if(desert||images.vessels)return;
 const first=floor((at-40)/107);
 for(let j=first;j<=first+3;j++){
  const z=j*107+61;
  if(z<at-26||z>at+241||abs(tourTurn(z-42,z+42))>.61)continue;
  const offset=side*(30+18*rand(j+19)+3.1*sin(.078*time+j));
  const h=ease((240+at-z)/59)*(.77+.58*rand(j+911));
  if(h<.05)continue;
  const tilt=sin(1.33*time+j)*.052,bob=.15*sin(1.58*time+j);
  const p=(u,y,v=0)=>worldPoint(offset+h*(u*.86-y*tilt-v*.53),bob+h*(y+tilt*u),z,(u*.53+v*.86)*h);
  const cloth=night?[99,116,152]:[227,220,206];
  const hull=old?[75,43,30]:night?[46,58,73]:[212,207,189],dark=[44,42,47];
  face(p(-4,.99),p(4.38,1.28),p(3.27,.04),p(-3.6,-.1),hull);
  beam(p(-4,.8,-.05),p(4.22,1.06,-.05),.17,old?[175,126,71]:[31,54,78]);
  beam(p(0,.89),p(0,11.7),.138,dark);beam(p(-3.8,1.84),p(0,1.8),.094,dark);
  for(const sd of [-1,1]){
   const hh=sd>0?9.47:11.24;
   const q=(u,v)=>p(sd*(.16+3.5*u)*(1-v),1.99+(hh-1.99)*v+.45*u*(1-v),-.53*(1-v)*sin(u*PI+tilt));
   for(let i=0;i<6;i++){
    const a=i/6,b=(i+1)/6;
    face(q(a,0),q(b,0),q(b,.99),q(a,.99),mul(cloth,.94+.14*cos(a*PI)*sd))
   }
  }
  beam(p(-.05,11.51),p(-1.14,11.21+.16*sin(time),-.04),.241,[177,39,31]);
  if(night)spark(p(0,11.91),2.66,'amber',.92)
 }
}
function veranda(z,sd,m){
 const {night,old,future,id}=scene;
 const floorY=altitude(z)+.124;
 const q=(x,y,d=0)=>routePoint((8.69+x)*sd,floorY+y,z,d);
 const wall=night?[94,72,61]:old?[49,52,39]:[161,130,98];
 const post=old?[42,55,45]:future?[77,71,119]:[71,49,37],awning=old?[125,39,28]:future?[74,96,139]:id==='jp'?[144,44,37]:[46,63,57];
 const gold=future?[105,246,255]:[255,200,114];
 const height=4.96;
 face(q(.06,height,.09),q(6.3,height,.09),q(6.3,-.81,.09),q(.06,-.81,.09),wall);
 face(q(.06,height,.05),q(.06,height,7.44),q(.06,-.81,7.44),q(.06,-.81,.05),mul(wall,.73));
 face(q(0,height),q(6.4,height),q(6.4,height,7.44),q(0,height,7.44),post);
 const tint=night?rgb(1.12,.99,.89):rgb(1);
 const left=sd>0?-.18:6.62,right=sd>0?6.62:-.18;
 map(q(left,5.6),q(right,5.6),q(right,-.17),q(left,-.17),m,tint,true);
 map(q(0,5.6,-.2),q(0,5.6,7.61),q(0,-.17,7.61),q(0,-.17,-.2),m,mul(tint,.83),true);
 if(z-at>98)return;
 // Cornice, canopy and a pair of freestanding columns.
 for(const y of [4.9,5.03]){
  beam(q(-.19,y,-.18),q(6.6,y,-.18),.18,mul(wall,1.36));beam(q(-.19,y,-.18),q(-.19,y,7.6),.18,wall)
 }
 for(const x of [-.36,6.1]){
  beam(q(x,-.56,-2.02),q(x,3.54,-2.02),.109,post);
  beam(q(x,.03,-2.02),q(x,.43,-2.02),.24,post);
  beam(q(x,3.19,-2.02),q(x,3.42,-2.02),.224,gold)
 }
 for(let k=0;k<17;k++){
  const l=-.72+7.3*k/17,r=l+7.3/17;
  const col=k%2||future?awning:mul(awning,1.43);
  face(q(l,3.85),q(r,3.85),q(r,3.39,-2.36),q(l,3.39,-2.36),col);
  face(q(l,3.39,-2.36),q(r,3.39,-2.36),q(r,3.18,-2.36),q(l,3.18,-2.36),mul(col,.82))
 }
 face(q(-.09,3.85),q(-.09,3.85,7.44),q(-1.26,3.39,7.44),q(-1.26,3.39),awning);
 beam(q(-1.27,3.36),q(-1.27,3.36,7.44),.19,awning);
 const line=t=>q(6.49-7.17*t,3.21-.54*sin(t*PI),-2.39);
 for(let i=0;i<=12;i++){
  const a=line(i/12);if(i)beam(line((i-1)/12),a,.026,post);
  const b=[a[0],a[1]-.16,a[2]];beam(a,b,.084,gold);
  spark(b,.76,future?'blue':'amber',night?.88:.54)
 }
 settle(sd*9.56,z-1.58,2.99,2.79,.165)
}
function parapet(q,z,b,edge){
 const future=scene.future,jp=scene.id==='jp',dark=jp?[59,32,27]:[46,48,53];
 const main=future?[48,55,91]:jp?[145,47,29]:[99,69,55];
 const shine=future?[77,205,239]:jp?[241,111,57]:[180,133,98];
 const p=(dx,y,t=z)=>q(edge+dx,y,t);
 for(let i=0;i<2;i++){
  const t=z+3*i;
  beam(p(0,.096,t),p(0,1.14,t),.183,main);
  beam(p(0,1.1,t),p(0,1.31,t),.24,dark);
  beam(p(0,1.29,t),p(0,1.34,t),.181,shine)
 }
 for(const h of [.36,.71,.99]){
  beam(p(0,h),p(0,h,b),h>.9?.157:.093,main);
  beam(p(-.04,h+.064),p(-.04,h+.064,b),.031,shine)
 }
 if(jp&&mod(z,18)===6){
  beam(p(0,1.32),p(0,2.12),.124,dark);
  beam(p(0,1.62),p(0,2.07),.35,[255,166,94]);
  beam(p(-.26,2.14),p(.26,2.14),.119,dark);
  beam(p(-.11,2.25),p(.11,2.25),.115,dark);
  spark(p(0,1.82),1.32,'amber',.76)
 }
}

// The engine works in metres. Hold building faces off the wall so a
// driver's view into the window recess changes as the camera passes it.
function groundLevel(q,sd,width,depth,top,k,style,high){
 if(!images.collins||top<4.1||style==='wood')return;
 const {id,old,night,future}=scene;
 const shop=style==='villa'?1:style==='brick'||style==='paris'?mod(k,2)?1:3:old?1:mod(k,4);
 const store=towerMaterial(shop),scale=high?6.36:min(5.6,top*.39);
 const tint=night?rgb(1.07,.97,1.08):rgb(1.1,.98,.96);
 const frame=night?[57,52,61]:style==='villa'?[181,161,141]:[126,110,107];
 const start=sd>0?0:width,end=width-start;
 map(q(start,scale,-.076),q(end,scale,-.076),q(end,-.26,-.076),q(start,-.26,-.076),store,tint);
 const shops=depth>18?2:1;
 for(let i=0;i<shops;i++){
  const u=depth*i/shops,v=depth*(i+1)/shops;
  const x=sd>0?v:u,y=v+u-x;
  map(q(-.08,scale,x),q(-.08,scale,y),q(-.08,-.21,y),q(-.08,-.21,x),store,mul(tint,.89));
  beam(q(-.15,-.08,u),q(-.15,scale,u),.3,frame);
  if(night)spark(q(-.76,2.94,(u+v)*.5),2.18,future?'blue':'amber',.71,1.18)
 }
 // Limestone sill, horizontal shadow gap, and metal coping.
 for(let j=0;j<3;j++){
  const t=scale-.21+j*.149,col=mul(frame,[.42,1.38,.86][j]);
  beam(q(-.33,t,-.35),q(width,t,-.35),.164,col);beam(q(-.33,t,-.35),q(-.33,t,depth),.169,col)
 }
 if(!high&&top>10&&style!=='harbour'){
  const iron=night?[32,31,44]:[50,53,53];
  for(let j=0;j<3;j++){
   const start=depth*(.04+.332*j),end=start+depth*.255;
   const y=scale+.28;
   face(q(-.08,y,start),q(-1.13,y,start),q(-1.13,y,end),q(-.08,y,end),mul(frame,.79));
   beam(q(-1.13,y,start),q(-1.13,y,end),.23,frame);
   beam(q(-1.1,y+.85,start),q(-1.1,y+.85,end),.083,iron);
   for(let i=0;i<=9;i++){
    const d=lerp(start,end,i/9);
    beam(q(-1.1,y,d),q(-1.1,y+.85,d),.043,iron)
   }
  }
 }
}
function ryokan(q,width,depth,top,seed){
 const tile=[45,42,48],cedar=[84,43,31],ridge=[113,100,102],lantern=[255,110,57];
 const m=cached('paperScreen',()=>buf(224,144,(c,w,h)=>{
  c.fillStyle=gradient(c,0,0,0,h,'#592319','#ffb45a','#ffde96','#64331c');c.fillRect(0,0,w,h);
  c.fillStyle='#532b22';for(let i=0;i<w;i+=14)c.fillRect(i,0,2,h);
  for(let i=0;i<h;i+=18)c.fillRect(0,i,w,2);
  for(let i=0;i<w;i+=56)c.fillRect(i,0,5,h);
  c.fillRect(0,24,w,6)
 }));
 const roof=(point,L,H)=>{
  const n=6;
  const at=(i,level)=>{
   const t=i/n,y=level?H:H-.82+.75*(t*2-1)**4;
   return point((L+1.76)*t-.88,y,level?.16:-1.59)
  };
  for(let j=0;j<n;j++){
   face(at(j,0),at(j,1),at(j+1,1),at(j+1,0),tile);
   beam(at(j,0),at(j+1,0),.22,ridge);
   beam(at(j,0),at(j,1),.084,ridge)
  }
 };
 for(const side of [true,false]){
  const p=side?(x,y,d)=>q(d,y,x):(x,y,d)=>q(x,y,d);
  const length=side?depth:width;
  roof(p,length,top+.18);
  // A fully closed gable and a curved inner eave.
  const r=length*.5,peak=top+1.92;
  face(p(0,top-.92,-.08),p(r,peak,-.08),p(length,top-.92,-.08),p(length,top-1.16,-.08),cedar);
  face(p(-.34,top,-.47),p(r,peak+.09,-.47),p(r,peak+.09,length*.48),p(-.34,top,length*.48),tile);
  beam(p(-.34,top,-.47),p(r,peak+.11,-.47),.183,ridge);
  beam(p(r,peak+.11,-.47),p(length+.31,top,-.47),.183,ridge);
  beam(p(0,top,-.22),p(length,top,-.22),.19,cedar);
  if(top<5)continue;
  roof(p,length,3.72);
  for(let j=0;j<4;j++){
   const x=length*j/4,v=x+length/4;
   map(p(x,2.93,-.12),p(v,2.93,-.12),p(v,.04,-.12),p(x,.04,-.12),m,rgb(.56+.38*rand(seed+j)));
   beam(p(x,-.14,-1.2),p(x,3.25,-1.2),.174,cedar);
   const l=p(x+.47,2.54,-1.48);
   beam(l,p(x+.47,2.1,-1.48),.34,lantern);
   beam(p(x+.47,2.59,-1.48),p(x+.47,2.87,-1.48),.058,tile);
   spark(l,1.61,'amber',.72)
  }
 }
}
// Covered sections follow the actual bend and gradient. The inland wall,
// crown and open piers share the same cross sections as the pavement.
function gallery(z){
 if(scene.grid)return 0;
 return coverAt(z-scene.start,scene.L,scene.era)
}
function coverAt(z,land,era){
 if(!filmMode||era>=3||(land.id!=='ca'&&land.id!=='no'&&land.id!=='it'))return 0;
 const d=mod(z-144,594);
 return d<54?min(1,d/6,(54-d)/6):0
}
function rockShed(){
 if(!scene.terrain||scene.old)return;
 const sd=-scene.side,stone=material(scene.id==='it'?'mesa':'stone');
 const shade=scene.night?rgb(.27,.36,.54):rgb(.66,.67,.71),warm=scene.future?[119,239,255]:[255,211,154];
 const soot=mul(shade,75),caseColor=mul(shade,157);
 const start=scene.start+144+floor((at-scene.start-216)/594)*594;
 for(const s of [start,start+594]){
  if(s-at>189||s-at<-68)continue;
  let height=7.05*ease((185+at-s)/35);
  if(height<.4)continue;
  const q=(x,y,t)=>track(sd*x,y,t);
  for(let j=0;j<9;j++){
   const a=s+6*j,b=a+6,H=height;
   const side=(x,y,u,v,mt,tone)=>map(q(x,y,a),q(x,y,b),q(u,v,b),q(u,v,a),mt,tone);
   side(9.37,-.16,9.37,H,stone,shade);
   side(9.37,H,6.31,H-1.22,tex.wall,mul(shade,1.44));
   side(9.37,H,-9.58,H,tex.wall,mul(shade,.78));
   side(-9.58,H,-9.58,H+.96,tex.wall,shade);
   if(j===0||j===8){
    const z=j===0?a:b;
    map(q(9.6,H+1.52,z),q(-9.62,H+1.52,z),q(-9.62,H,z),q(9.6,H,z),stone,mul(shade,1.53));
    beam(q(-9.6,H,z),q(9.58,H,z),.25,caseColor)
   }
   for(let x of [-8.52,8.52]){
    const u=x-.44,v=x+.44;
    map(q(u,H,a),q(v,H,a),q(v,0,a),q(u,0,a),tex.wall,mul(shade,1.42));
    const dx=x<0?v:u;
    map(q(dx,H,a),q(dx,H,a+1),q(dx,0,a+1),q(dx,0,a),tex.wall,shade);
    beam(q(x,H-2.62,a),q(.68*x,H,a),.79,soot);
    beam(q(x,.14,a),q(x,.58,a),1.01,caseColor)
   }
   beam(q(8.75,H-.29,a),q(-8.72,H-.29,a),.65,soot);
   for(const x of [-4.1,4.1]){
    const light=q(x,H-.81,a+1.14);
    beam(light,q(x,H-.81,a+4.81),.21,warm);
    spark(light,1.83,scene.future?'blue':'amber',.89,1.71)
   }
  }
 }
}

// Rigid, indexed models. Transform the shared vertices once per instance.
// Older saves and the lightweight artwork fallback can run without this atlas.
const rockTone=[1,.93,.88],bankTone=[.79,.87,.97];
function prop(i,x,y,z,size,angle=0,color=rgb(1),stretch=1,wide=1){
 if(!images.fieldwork||typeof Fieldwork==='undefined'||size<.01)return false;
 const model=Fieldwork[i],bounds=model.half,up=size*bounds[1]*stretch,foot=size*max(bounds[0]*wide,bounds[2]);
 const O=track(x,y,z),Z=O[2],px=F/max(.15,Z);
 if(Z+foot<.35||abs(O[0])-foot*.83>(Z+foot*.7)*cx/F||px*max(up,foot)<4)return false;
 const key='survey'+i;
 let mats=tex[key];
 if(!mats)mats=tex[key]=texture(buf(512,512,c=>c.drawImage(images.fieldwork,(i%4)*512,(i>>2)*512,512,512,0,0,512,512)),6);
 const nearZ=Z-foot*.48;
 const m=mats[clamp(floor(Math.log2(420*max(.5,nearZ)/(F*max(up,foot*.6)))),0,6)];
 const C=cos(angle),D=sin(angle),bx=size*wide/8192,by=size*stretch/8192,bz=size/8192;
 const [X,T,U,V]=sectionAt(z),r=C*U-D*V,t=C*V+D*U;
 const vs=model.vertices,triangles=model.triangles;
 const pts=[];
 for(let j=0;j<vs.length;j+=3){
  const a=vs[j]*bx,b=vs[j+1]*by,d=vs[j+2]*bz;
  const v=P(X+x*U+a*r+d*t,altitude(z)+y+b,at+T-x*V-a*t+d*r);
  if(v[2]>=near){
   const f=1/v[2];v.push(cx+v[0]*f*F,cy-v[1]*f*F,f)
  }
  pts.push(v)
 }
 const {sun,night,light,shade}=scene;
 const xSun=(light-.5)*1.58,ySun=night?.8:.51,zSun=sqrt(max(.035,1-ySun*ySun-xSun*xSun));
 const illumination=night?.44+.29*sin(.104*z)**2:.88+.22*canopy(x,z);
 const shadows=night?rgb(.27,.32,.51):mul(shade,.69);
 const direct=night?[.77,.57,.34]:sun;
 const s0=[0,0,0,0,0,0,0,0],s1=s0.slice(),s2=s0.slice();
 for(let j=0;j<triangles.length;j+=12){
  const a=pts[triangles[j]],b=pts[triangles[j+1]],c=pts[triangles[j+2]];
  if(a[2]<near&&b[2]<near&&c[2]<near)continue;
  const nx=triangles[j+3]/wide,ny=triangles[j+4]/stretch,nz=triangles[j+5],norm=1/max(1,hypot(nx,ny,nz));
  const u=(nx*r+nz*t)*norm,v=(nz*r-nx*t)*norm,l=ny*norm;
  const facing=(cs*u-sn*v)*a[0]+(cp*l-sp*(u*sn+v*cs))*a[1]+(sp*l+cp*(u*sn+v*cs))*a[2];
  if(facing>0&&i<4)continue;
  const incident=max(0,u*xSun+l*ySun+zSun*v);
  const q=illumination*(.53+.55*incident+.26*l),base=.58+.25*l;
  const red=color[0]*(shadows[0]*base+direct[0]*q),gr=color[1]*(shadows[1]*base+direct[1]*q),blue=color[2]*(shadows[2]*base+direct[2]*q);
  const points=[a,b,c];
  if(a[2]<near||b[2]<near||c[2]<near){
   mesh(points.map((p,jj)=>vert(p,[red,gr,blue],triangles[j+6+jj*2]/8192,triangles[j+7+jj*2]/8192)),mats);continue
  }
  const dest=[s0,s1,s2];
  for(let ii=0;ii<3;ii++){
   const p=points[ii],out=dest[ii],f=p[5]/8192;
   out[0]=p[3];out[1]=p[4];out[2]=p[5];
   out[3]=red;out[4]=gr;out[5]=blue;out[6]=f*triangles[j+6+2*ii];out[7]=f*triangles[j+7+2*ii]
  }
  tri(s0,s1,s2,m,false)
 }
 return true
}
function settle(x,z,rx,rz,y=.158){
 const shade=cached('resting',()=>buf(96,96,c=>{
  const a=c.createRadialGradient(48,48,0,48,48,48);
  a.addColorStop(0,'#080716d0');a.addColorStop(.45,'#0c0b1b90');a.addColorStop(1,'#17152a00');c.fillStyle=a;c.fillRect(0,0,96,96)
 }));
 const p=(u,v)=>track(x+u*rx,y,z+v*rz);
 map(p(-1,1),p(1,1),p(1,-1),p(-1,-1),shade,rgb(1),true)
}
// Sloped scree on the inland bank and groups of water-worn boulders at the shore.
function outcrops(){
 const {id,side,terrain,desert,night}=scene,sd=-side;
 const park=['jp','in','br'].includes(id);
 const faceTone=id==='ca'||id==='no'?bankTone:id==='ke'||id==='eg'?[1.46,1.19,.87]:id==='it'?[1.39,1.34,1.22]:rockTone;
 const start=floor((at-18)/14);
 for(let k=start;k<=start+12;k++){
  const t=k*14,d=t-at,h0=rand(k+944*scene.L.i),h1=rand(k*71+scene.L.i*173),height=ease((146-d)/44);
  if(height<.005)continue;
  if(terrain||desert){
   const weight=desert?(id==='ke'?.16:.33):id==='no'?.54:1;
   const scale=height*(.56+.52*sin(.031*t+.45)+.14*h1);
   if(scale>.024){
    const piece=mod(k,4)<2?1:0,S=weight*scale*(8.1+h0*6);
    const where=sd*(14.3+.87*S);
    prop(piece,where,-.89,t,S,(sd<0?PI/2:-PI/2)+h1*.59,faceTone,1.16,1.22);
    prop(2,sd*(12.5+S*.42),-.46,t+5.7,(.75+S*.76),sd*1.42+h1*.17,faceTone,1.16);
   }
  }
  if(d>82||d<-11)continue;
  if(park||terrain||desert){
   const n=h0<.31?2:0,sz=ease((82-d)/25)*(n===2?3.41:1.19)*(.84+.56*h1);
   const inland=sd*(park?10.8:11.06+h1*1.22);
   if(h1<.86){
    prop(n,inland,-.16,t+1.9,sz,h1*5.9,faceTone);
    settle(inland,t+1.9,sz*1.12,sz*.95,desert||id==='ca'||id==='no'?.066:.17);
    prop(3,inland-sd*1.39,-.03,t+.46,.59+.19*h1,4*h1,faceTone)
   }
   if(!desert&&(terrain||park)&&h1<.72){
    const a=height*min(1,(82-d)/25);
    prop(0,side*(11.43+h1),-1.45,t+6.48,2.1*a,h1*4.6,faceTone,1+.32*h0);
    prop(2,side*12,-1.22,t+2.17,4.48*a,h0*6.28,faceTone)
   }
  }
 }
}
function streetscape(){
 const {id,side,night,urban,old}=scene;
 const step=26,first=floor((at-7)/step),green=night?[.66,.73,.9]:[1.13,.97,1.03];
 for(let j=first;j<first+4;j++){
  const z=j*step,k=mod(j,6);
  const x=side*8.33,curb=(urban||id==="jp"||id==="in"||id==="br"||id==="it")?.139:.031;
  if(z<at-7||z>at+72)continue;
  if(!scene.desert&&k!==4&&!gallery(z)){
   const angle=-side*PI*.5;
   if(prop(4,x,curb,z,1.56,angle,mul(green,.78),.84))settle(x,z,.84,1.52,curb+.012);
   if(urban||id==='jp'||id==='it'){
    const v=-side*8.22,y=z+11.5;
    if(gallery(y)||abs(mod(y-34-(side>0?39:0)+40.5,81)-40.5)<9)continue;
    if(prop(7,v,.135,y,1.91,angle,mul(green,1.48),.71))settle(v,y,1,1.83);
    const tone=id==='jp'?'rose':'poppy';
    const flowers=cached('garden'+tone,()=>buf(192,128,(c,W,H)=>{
     let seed=3421;const rnd=()=>rand(seed++);
     for(let j=0;j<390;j++){
      const t=rnd()*tau,r=sqrt(rnd()),u=cos(t)*r,d=sin(t)*r,x=96+u*81,y=72+d*47;
      const rose=tone==='rose',petal=j>257&&rnd()>.42&&d<.42;
      const pal=petal?(rose?['#993653','#f69097','#ffe1e4','#ffe8db']:['#9a1e17','#fb4935','#ffd4a0','#ff8361']):['#102915','#244525','#567439','#8a954f'];
      c.fillStyle=pal[clamp(floor(1.5-1.46*d+1.88*(rnd()-.5)),0,3)];
      c.beginPath();c.ellipse(x,y,petal?5:4,petal?5:12,t,0,tau);c.fill()
     }
    }),4);
    for(let g=-1;g<=1;g++){
     const p=track(v+g*.12,.575,y+.58*g);
     card(p,1.19,.74+.06*rand(j+g),flowers,night?rgb(.79,.72,.91):rgb(1),.5,0,g===1)
    }
   }
  }
  if(!old&&!gallery(z)&&(id==='eg'||id==='ke'||id==='ca'||id==='no')&&k===4)
   for(let u=0;u<3;u++)prop(5,-side*6.93,.042,z+u*3.27,3.28,PI*.5,green,.7)
 }
}

const tex={},near=.32;
function texture(canvas,levels=0){
 let levelsOut=[];
 for(let i=0;i<=levels;i++){
  const w=canvas.width,h=canvas.height;
  const data=new Uint32Array(canvas.getContext('2d').getImageData(0,0,w,h).data.buffer);
  levelsOut.push({w,h,data});
  if(i<levels){const prev=canvas;canvas=buf(max(1,w>>1),max(1,h>>1),c=>c.drawImage(prev,0,0,w>>1,h>>1))}
 }
 return levelsOut
}
function size(W,H,full){
 // Dissolves draw both scenes. Share a pixel budget between the passes.
 const limit=S.transition?max(265000,Night.budget*.64):Night.budget;
 const q=min(1,sqrt((full?2400000:limit)/(W*H)));
 const nw=max(1,round(W*q)),nh=max(1,round(H*q));
 if(nw===w&&nh===h)return;
 w=nw;h=nh;
 buf3=document.createElement('canvas');buf3.width=w;buf3.height=h;ctx=buf3.getContext('2d',{alpha:false});
 frame=ctx.createImageData(w,h);dst=new Uint32Array(frame.data.buffer);depth=new Float32Array(w*h);wetDepth=new Float32Array(w*h);rough=new Uint8Array(w*h);
 streakBuffer=new Uint32Array(w*h);surfaceData=new Uint32Array(w*h);
 falloff=ctx.createRadialGradient(w*.5,h*.49,.17*min(w,h),w*.5,h*.49,.575*hypot(w,h));
 falloff.addColorStop(0,'#05091c00');falloff.addColorStop(.63,'#05091c0a');falloff.addColorStop(1,'#03061474')
}
// Critically damped camera arm. Steering, horizon, spring travel and pitch
// settle at different rates. The closed form stays stable at uneven frame rates.
const rig={at:null,film:0,turn:0,grade:0,lean:0,heave:0,kick:0,lag:0,pan:0,accel:0};
function spring(key,target,rate,dt){
 const vel=key+'Vel',x=rig[key]-target,j=(rig[vel]||0)+rate*x,f=exp(-dt*rate);
 rig[key]=target+(x+j*dt)*f;rig[vel]=((rig[vel]||0)-rate*j*dt)*f
}
function follow(s,dt){
 const z=s.z,v=s.speed/3.6,r=0,rise=grade(z),turn=(scene?tourTurn:Miami.turn)(z-4,z+4)*.125;
 if(rig.at===null||abs(z-rig.at)>6){
  for(const k of Object.keys(rig))if(k.endsWith('Vel'))rig[k]=0;
  Object.assign(rig,{turn:r,grade:rise,lean:0,lag:s.tire,heave:0,pan:0,kick:0,accel:0,speed:v})
 }
 const acc=clamp((v-rig.speed)/max(dt,.001),-13,9);rig.speed=v;rig.at=z;
 spring('accel',acc,6,dt);spring('film',+s.film,4.4,dt);
 spring('turn',clamp(-.14*v*turn,-.11,.11),12.5,dt);
 spring('grade',.62*rise+.38*grade(z+10),9,dt);
 spring('lag',s.tire,8.8,dt);spring('pan',Night.orbit,13,dt);
 spring('lean',clamp(turn*v*v*.003,-.027,.027)+Night.slip*.076,7.7,dt);
 const seam=mod(z,36);
 spring('heave',.008*sin(z*.73)+.007*cos(z*1.78)+.006*sin(z*4.22)+(bridge(z)?exp(-seam*6)*.039:0),24,dt);
 spring('kick',.0061*rig.accel,7.5,dt)
}
function lens(s){
 const v=min(1,s.speed/165),portrait=w<h,waiting=!s.running&&!photoMode;
 const film=photoMode?1:rig.film,hood=Night.hood&&!waiting&&!photoMode;
 const tilt=grade(at),turn=0,curve=(scene?tourTurn:Miami.turn)(at,at+15);
 const sim=s.running&&rig.at!==null&&abs(at-rig.at)<6;
 const idle=waiting?1:photoMode?0:1-ease(Night.launch/2.9);
 const aim=sim?rig.turn:turn,limited=scene?6.3:roadEdge(at);
 const swing=(sim?rig.pan:Night.orbit)*(scene&&s.era!==1?.27:1)+film*.037*sin(at/77)*ease(Night.launch/4)+idle*(.236+.018*sin(time*.47));
 const d=(scene?(portrait?6.96:6.64):portrait?6.5:6.3)+idle*1.18+v*.49-.46*film+rig.kick;
 const side=clamp((s.tire-rig.lag)*(sim?.66:0)+d*sin(swing)-s.follow*.17,s.tire-limited+.64,s.tire+limited-.64);
 const arm=sqrt(max(2,d*d-side*side)),ox=sin(aim)*arm+cos(aim)*side,oz=cos(aim)*arm-sin(aim)*side;
 const body=turn+Night.slip;
 const height=(scene?(portrait?2.21:2.05):portrait?1.86:1.96)+idle*.20-.145*film+rig.heave-rig.kick+.014*sin(time*.943);
 cam=[hero[0]-ox,hero[1]+height-oz*tilt,at-oz];
 if(hood)cam=[hero[0]+1.08*sin(body),hero[1]+1.216+tilt+rig.heave*.65,at+1.08*cos(body)];
 yaw=hood?turn+Night.slip*.53:atan2(ox,oz)+.23*(turn-aim)+.16*curve;
 const rise=s.air||0;
 if(s.era!==3){
  cam[1]+=(hood?rise:.57*(s.camLift||0)+.17*rise)-.082*(s.kick||0);
  hero[1]+=rise
 }
 pitch=atan(sim?rig.grade:tilt)*cos(swing)+.25*rig.kick+(s.front||0)*(hood?.64:.084);
 bank=sim?rig.lean:0;cs=cos(yaw);sn=sin(yaw);cp=cos(pitch);sp=sin(pitch);co=cos(bank);si=sin(bank);
 F=min(h*(1.006-.068*v+.027*film),w*(1.155-.049*v));
 F*=1-.103*(s.boost||0);
 cx=w*.5;cy=h*(hood?.504:portrait?.442+.039*film:.431-idle*.011+.037*film);
 if(!portrait&&!hood&&innerHeight<=530)cy-=h*(.039*(1-film)+.024*idle);
 if(!hood&&F/h<.79)cy+=.034*h;
 if(scene&&s.era===3)saddle(s);
 if(typeof Velocity!=='undefined'&&Velocity.active(s)){[F,cy]=Velocity.mount(s,cam,F,cy,w,h)}
}
function P(x,y,z){
 let dx=x-cam[0],dy=y-cam[1],dz=z-cam[2];
 if(scene?.bends){
  const m=scene.bends;
  dx+=lookup11(m.x,z)-m.x0;dz+=lookup11(m.z,x)-m.z0;
  dy+=lookup11(m.h,x)+lookup11(m.y,z)-m.lift
 }
 const a=dx*cs-dz*sn,b=dx*sn+dz*cs,c=dy*cp-b*sp;
 return [a*co+c*si,c*co-a*si,b*cp+dy*sp]
}
function track(x,y,z){return worldPoint(x,roadY(z)+y,z)}
function screen(v){
 const q=F/v[2];return [cx+v[0]*q,cy-v[1]*q,q]
}
// XYZ in camera space, RGB in display space, optional normalised UV.
const vert=(v,c,u=0,t=0)=>[v[0],v[1],v[2],c[0],c[1],c[2],u,t];
function clip(poly){
 const out=[];let a=poly[poly.length-1];
 for(const b of poly){
  if((a[2]<near)!==(b[2]<near)){
   const f=(near-a[2])/(b[2]-a[2]);
   out.push(a.map((x,i)=>lerp(x,b[i],f)))
  }
  if(b[2]>=near)out.push(b);
  a=b
 }
 return out
}
function mesh(v,texture=null,alpha=false){
 for(let i=0;i<v.length;i++){
  if(v[i][2]<near){v=clip(v);if(v.length<3)return;break}
 }
 let l=w,r=0,t=h,b=0,q=0;
 for(const p of v){
  const f=1/p[2],sx=cx+p[0]*f*F,sy=cy-p[1]*f*F;
  p[0]=sx;p[1]=sy;p[2]=f;
  p[6]*=f;p[7]*=f;
  l=min(sx,l);r=max(sx,r);t=min(sy,t);b=max(sy,b);q=max(q,f)
 }
 if(r<=0||l>=w||b<=0||t>=h||r-l<.22||b-t<.22)return;
 let m=null;
 if(texture){
  const zoom=max((r-l)/texture[0].w,(b-t)/texture[0].h);
  // Pick a pavement mip per strip, not per triangle. Prevent seams
  // where a driving lane and the shoulder meet at different angles.
  const lod=texture[0].coachwork?(F>=1380?0:F>=660?1:2):texture[0].asphalt?(q*F>72?0:q*F>19?1:q*F>6?2:3):floor(-Math.log2(zoom)+.18);
  m=texture[clamp(lod,0,texture.length-1)]
 }
 for(let i=2;i<v.length;i++)tri(v[0],v[i-1],v[i],m,alpha)
}
// Interpolate all three channels of an opaque texel. Each horizontal
// weight sums to 256, so its red and blue bytes cannot carry into one
// another. Use only on materials where the camera can approach closely.
function smoothSample(data,W,H,x,y){
 const a=clamp(x-.5,0,W-1),b=clamp(y-.5,0,H-1),u=a|0,v=b|0;
 const t=u+v*W,i=t+(u+1<W?1:0),j=t+(v+1<H?W:0),k=i+j-t;
 const fx=((a-u)*256)|0,fy=((b-v)*256)|0;
 const l=data[t],r=data[i],p=data[j],q=data[k],m=0xff00ff,n=0xff00;
 const s=256-fx,e=256-fy;
 const top=(((l&m)*s+(r&m)*fx)>>>8)&m,low=(((p&m)*s+(q&m)*fx)>>>8)&m;
 const green=((l&n)*s+(r&n)*fx)*e+((p&n)*s+(q&n)*fx)*fy;
 return (0xff000000|(((top*e+low*fy)>>>8)&m)|((green>>>16)&n))>>>0
}
// Opaque faces dominate dense vehicles and walkers. Keep this span free
// of texture state and texture-coordinate interpolation.
function solid(a,b,c){
 if(a[1]>b[1]){const x=a;a=b;b=x}
 if(b[1]>c[1]){const x=b;b=c;c=x}
 if(a[1]>b[1]){const x=a;a=b;b=x}
 const bx=b[0]-a[0],by=b[1]-a[1],cx0=c[0]-a[0],cy0=c[1]-a[1],det=bx*cy0-by*cx0;
 if(abs(det)<.018)return;
 const first=max(0,ceil(a[1]-.5)),bottom=min(h,ceil(c[1]-.5));
 if(first>=bottom)return;
 const za=b[2]-a[2],zb=c[2]-a[2],z1=(za*cy0-zb*by)/det,z2=(zb*bx-za*cx0)/det;
 const ra=b[3]-a[3],rb=c[3]-a[3],r1=(ra*cy0-rb*by)/det,r2=(rb*bx-ra*cx0)/det;
 const ga=b[4]-a[4],gb=c[4]-a[4],g1=(ga*cy0-gb*by)/det,g2=(gb*bx-ga*cx0)/det;
 const ba=b[5]-a[5],bb=c[5]-a[5],b1=(ba*cy0-bb*by)/det,b2=(bb*bx-ba*cx0)/det;
 const rise=cx0/cy0,ab=by?bx/by:0,bc=cy0===by?0:(cx0-bx)/(cy0-by);
 for(let y=first;y<bottom;y++){
  const j=y+.5-a[1],p=a[0]+rise*j,q=j<by?a[0]+ab*j:b[0]+bc*(j-by);
  let x=max(0,ceil(min(p,q)-.5)),end=min(w,ceil(max(p,q)-.5));
  if(x>=end)continue;
  const i=x+.5-a[0];
  let z=a[2]+z1*i+z2*j,R=a[3]+r1*i+r2*j,G=a[4]+g1*i+g2*j,B=a[5]+b1*i+b2*j;
  for(let k=x+y*w;x<end;x++,k++,z+=z1,R+=r1,G+=g1,B+=b1){
   if(z<depth[k])continue;
   dst[k]=col(R,G,B);depth[k]=z
  }
 }
}
// Most city atlas triangles have one tint. Keep the same coverage,
// strict depth test, mip selection and alpha thresholds as tri().
function fixedColour(a,b,c,tex,blend){
 if(a[1]>b[1]){const x=a;a=b;b=x}
 if(b[1]>c[1]){const x=b;b=c;c=x}
 if(a[1]>b[1]){const x=a;a=b;b=x}
 const bx=b[0]-a[0],by=b[1]-a[1],cx0=c[0]-a[0],cy0=c[1]-a[1],det=bx*cy0-by*cx0;
 if(abs(det)<.018)return;
 const first=max(0,ceil(a[1]-.5)),bottom=min(h,ceil(c[1]-.5));
 if(first>=bottom)return;
 const za=b[2]-a[2],zb=c[2]-a[2],z1=(za*cy0-zb*by)/det,z2=(zb*bx-za*cx0)/det;
 const R=a[3],G=a[4],B=a[5];
 const stamp=typeof scene!=='undefined'&&scene?.parked&&parkEntry(scene.parked,a,b,c,tex,blend);
 if(stamp?.ready)return reapplyPark(stamp,R,G,B);
 const ua=b[6]-a[6],ub=c[6]-a[6],u1=(ua*cy0-ub*by)/det,u2=(ub*bx-ua*cx0)/det;
 const va=b[7]-a[7],vb=c[7]-a[7],v1=(va*cy0-vb*by)/det,v2=(vb*bx-va*cx0)/det;
 const rise=cx0/cy0,ab=by?bx/by:0,bc=cy0===by?0:(cx0-bx)/(cy0-by);
 // Use integer addresses only. Depth and perspective UVs keep full precision.
 const width=w|0,pixels=dst,zBuffer=depth;
 // Read the texture metadata once and refresh it only at a mip change.
 const rows=tex.roadRows;
 let level=tex,tw=tex.w|0,th=tex.h|0,td=tex.data;
 let ground=!!tex.ground,filter=!!tex.filter,asphalt=!!tex.asphalt,relief=tex.relief,foliage=!!tex.foliage;
 for(let y=first;y<bottom;y++){
  const j=y+.5-a[1],p=a[0]+rise*j,q=j<by?a[0]+ab*j:b[0]+bc*(j-by);
  const x=max(0,ceil(min(p,q)-.5)),end=min(width,ceil(max(p,q)-.5));
  if(x>=end)continue;
  if(rows&&rows[y]!==level){
   level=rows[y];
   tw=level?level.w|0:1;th=level?level.h|0:1;td=level?level.data:null;
   ground=!!level?.ground;filter=!!level?.filter;asphalt=!!level?.asphalt;relief=level?.relief;foliage=!!level?.foliage
  }
  const start=x+y*width|0,stop=end+y*width|0;
  const i=x+.5-a[0];
  let z=a[2]+z1*i+z2*j;
  let u=a[6]+u1*i+u2*j,v=a[7]+v1*i+v2*j;
  if(stamp&&td&&parkScan(stamp,level,start,stop,z,z1,u,v,u1,v1))continue;
  if(!td){
   const tint=col(R,G,B);
   for(let k=start;k<stop;k++,z+=z1){
    if(z<zBuffer[k])continue;
    pixels[k]=tint;zBuffer[k]=z
   }
   continue
  }
  // Select the cutout path once per span. Most atlas pixels and all
  // unblended pavement can skip destination reads and interpolation.
  if(!ground&&!filter&&!blend){
   for(let k=start;k<stop;k++,z+=z1,u+=u1,v+=v1){
    if(z<zBuffer[k])continue;
    const index=min(th-1,max(0,v*th/z|0))*tw+min(tw-1,max(0,u*tw/z|0))|0;
    const px=td[index];
    if((px>>>24)<104)continue;
    if(asphalt){wetDepth[k]=z;rough[k]=px&255;if(relief)surfaceData[k]=relief[index]}
    pixels[k]=col((px&255)*R,((px>>8)&255)*G,((px>>16)&255)*B);
    zBuffer[k]=z
   }
   continue
  }
  if(ground){
   // A cast shadow has constant colour. Reject sky and vertical
   // foreground before fetching the projected silhouette.
   const gap=scene.receiverGap,shadow=R/255;
   for(let k=start;k<stop;k++,z+=z1,u+=u1,v+=v1){
    const d=zBuffer[k];if(z<d||z-d>z*gap)continue;
    const A=td[min(th-1,max(0,v*th/z|0))*tw+min(tw-1,max(0,u*tw/z|0))|0]>>>24;
    if(A<3)continue;
    const shade=A*shadow,o=pixels[k];
    pixels[k]=col((o&255)*(1-.94*shade),(o>>8&255)*(1-.77*shade),(o>>16&255)*(1-.46*shade))
   }
   continue
  }
  if(filter){
   for(let k=start;k<stop;k++,z+=z1,u+=u1,v+=v1){
    if(z<zBuffer[k])continue;
    const px=smoothSample(td,tw,th,u*tw/z,v*th/z);
    pixels[k]=col((px&255)*R,((px>>8)&255)*G,((px>>16)&255)*B);
    zBuffer[k]=z
   }
   continue
  }
  for(let k=start;k<stop;k++,z+=z1,u+=u1,v+=v1){
   if(z<zBuffer[k])continue;
   const index=min(th-1,max(0,v*th/z|0))*tw+min(tw-1,max(0,u*tw/z|0))|0;
   const px=td[index],A=px>>>24;
   if(A<3)continue;
   if(asphalt){wetDepth[k]=z;rough[k]=px&255;if(relief)surfaceData[k]=relief[index]}
   const rr=(px&255)*R,gg=((px>>8)&255)*G,bb=((px>>16)&255)*B;
   if(A<254){
    const f=A/255,o=pixels[k];
    pixels[k]=col(lerp(o&255,rr,f),lerp(o>>8&255,gg,f),lerp(o>>16&255,bb,f));
    // Tree cutouts never quite reach 255. Keep soft frond edges but
    // let the trunk conceal later dancers, vehicles and railings.
    if(foliage&&A>=139)zBuffer[k]=z;
    continue
   }
   pixels[k]=col(rr,gg,bb);
   zBuffer[k]=z
  }
 }
 if(stamp)reapplyPark(stamp,R,G,B)
}
function tri(a,b,c,tex,blend){
 if(!tex)return solid(a,b,c);
 if(a[3]===b[3]&&a[4]===b[4]&&a[5]===b[5]&&a[3]===c[3]&&a[4]===c[4]&&a[5]===c[5])return fixedColour(a,b,c,tex,blend);
 if(a[1]>b[1]){const x=a;a=b;b=x}
 if(b[1]>c[1]){const x=b;b=c;c=x}
 if(a[1]>b[1]){const x=a;a=b;b=x}
 const bx=b[0]-a[0],by=b[1]-a[1],cx0=c[0]-a[0],cy0=c[1]-a[1],det=bx*cy0-by*cx0;
 if(abs(det)<.018)return;
 const first=max(0,ceil(a[1]-.5)),bottom=min(h,ceil(c[1]-.5));
 if(first>=bottom)return;
 // Match solid() and fixedColour() without two gradient closures per face.
 const za=b[2]-a[2],zb=c[2]-a[2],z1=(za*cy0-zb*by)/det,z2=(zb*bx-za*cx0)/det;
 const ra=b[3]-a[3],rb=c[3]-a[3],r1=(ra*cy0-rb*by)/det,r2=(rb*bx-ra*cx0)/det;
 const ga=b[4]-a[4],gb=c[4]-a[4],g1=(ga*cy0-gb*by)/det,g2=(gb*bx-ga*cx0)/det;
 const ba=b[5]-a[5],bb=c[5]-a[5],b1=(ba*cy0-bb*by)/det,b2=(bb*bx-ba*cx0)/det;
 const ua=b[6]-a[6],ub=c[6]-a[6],u1=(ua*cy0-ub*by)/det,u2=(ub*bx-ua*cx0)/det;
 const va=b[7]-a[7],vb=c[7]-a[7],v1=(va*cy0-vb*by)/det,v2=(vb*bx-va*cx0)/det;
 const rise=cx0/cy0,ab=by?bx/by:0,bc=cy0===by?0:(cx0-bx)/(cy0-by);
 const width=w|0,pixels=dst,zBuffer=depth;
 // Read the texture metadata once and refresh it only at a mip change.
 const rows=tex.roadRows;
 let level=tex,tw=tex.w|0,th=tex.h|0,td=tex.data;
 let ground=!!tex.ground,filter=!!tex.filter,asphalt=!!tex.asphalt,relief=tex.relief,foliage=!!tex.foliage;
 for(let y=first;y<bottom;y++){
  const j=y+.5-a[1],p=a[0]+rise*j,q=j<by?a[0]+ab*j:b[0]+bc*(j-by);
  const x=max(0,ceil(min(p,q)-.5)),end=min(width,ceil(max(p,q)-.5));
  if(x>=end)continue;
  if(rows&&rows[y]!==level){
   level=rows[y];
   tw=level?level.w|0:1;th=level?level.h|0:1;td=level?level.data:null;
   ground=!!level?.ground;filter=!!level?.filter;asphalt=!!level?.asphalt;relief=level?.relief;foliage=!!level?.foliage
  }
  const start=x+y*width|0,stop=end+y*width|0;
  const i=x+.5-a[0];
  let z=a[2]+z1*i+z2*j,R=a[3]+r1*i+r2*j,G=a[4]+g1*i+g2*j,B=a[5]+b1*i+b2*j;
  let u=a[6]+u1*i+u2*j,v=a[7]+v1*i+v2*j;
  if(ground){
   // A cast shadow has constant colour. Reject sky and vertical
   // foreground before fetching the projected silhouette.
   const gap=scene.receiverGap;
   for(let k=start;k<stop;k++,z+=z1,u+=u1,v+=v1,R+=r1){
    const d=zBuffer[k];if(z<d||z-d>z*gap)continue;
    const A=td[min(th-1,max(0,v*th/z|0))*tw+min(tw-1,max(0,u*tw/z|0))|0]>>>24;
    if(A<3)continue;
    const shade=A*(R/255),o=pixels[k];
    pixels[k]=col((o&255)*(1-.94*shade),(o>>8&255)*(1-.77*shade),(o>>16&255)*(1-.46*shade))
   }
   continue
  }
  if(filter){
   for(let k=start;k<stop;k++,z+=z1,R+=r1,G+=g1,B+=b1,u+=u1,v+=v1){
    if(z<zBuffer[k])continue;
    const px=smoothSample(td,tw,th,u*tw/z,v*th/z);
    pixels[k]=col((px&255)*R,((px>>8)&255)*G,((px>>16)&255)*B);
    zBuffer[k]=z
   }
   continue
  }
  for(let k=start;k<stop;k++,z+=z1,R+=r1,G+=g1,B+=b1,u+=u1,v+=v1){
   if(z<zBuffer[k])continue;
   if(td){
    const index=min(th-1,max(0,v*th/z|0))*tw+min(tw-1,max(0,u*tw/z|0))|0;
    const px=td[index],A=px>>>24;
    if(!blend&&A<104||A<3)continue;
    if(asphalt){wetDepth[k]=z;rough[k]=px&255;if(relief)surfaceData[k]=relief[index]}
    const rr=(px&255)*R,gg=((px>>8)&255)*G,bb=((px>>16)&255)*B;
    if(blend&&A<254){
     const f=A/255,o=pixels[k];
     pixels[k]=col(lerp(o&255,rr,f),lerp(o>>8&255,gg,f),lerp(o>>16&255,bb,f));
     // Tree cutouts never quite reach 255. Keep soft frond edges but
     // let the trunk conceal later dancers, vehicles and railings.
     if(foliage&&A>=139)zBuffer[k]=z;
     continue
    }
    pixels[k]=col(rr,gg,bb)
   }else pixels[k]=col(R,G,B);
   zBuffer[k]=z
  }
 }
}
function face(a,b,c,d,color){mesh([vert(a,color),vert(b,color),vert(c,color),vert(d,color)])}
function map(a,b,c,d,im,color=rgb(1),alpha=false){
 if(im)mesh([vert(a,color),vert(b,color,1),vert(c,color,1,1),vert(d,color,0,1)],im,alpha)
}
function beam(a,b,width,color){
 // Camera-facing ribbon of constant world-space width.
 if(a[2]<=near&&b[2]<=near)return;
 const dx=b[0]*a[2]-a[0]*b[2],dy=b[1]*a[2]-a[1]*b[2],q=width*.5/(hypot(dx,dy)||1);
 const edge=(v,s)=>[v[0]+dy*q*s,v[1]-dx*q*s,v[2]];
 face(edge(a,-1),edge(b,-1),edge(b,1),edge(a,1),color)
}
function spark(p,r,color,energy=1,streak=0){
 if(p[2]<near)return;
 const [x,y,q]=screen(p),px=clamp(q*r,2,h*.4);
 if(x<-px||x>w+px||y<-px||y>h+px)return;
 glints.push([x,y,px,color,energy*min(1,.07+q*r*.25),p[2],streak])
}
function flares(s,hidden){
 // Spray responds to wheel speed well below the engine's speed-shake
 // threshold. Do not lower that threshold for the lens or shutter.
 const wetTyres=scene?.grid&&scene.id==='uk'&&s.running&&s.era<2&&!s.reverse&&
  !hidden&&!Night.hood&&!photoMode&&Night.detail&&s.speed>30;
 if(typeof Velocity!=='undefined'&&(wetTyres||Velocity.active(s)))Velocity.paint(s,{
  hidden,ctx,glints,w,h,F,cx,cy,yaw,pitch,slope:grade(at),hero,at,P,screen,depth,
  night:scene?scene.night:true,wetTyres
 });
 ctx.globalCompositeOperation='lighter';
 for(let [x,y,r,c,a,d,streak] of glints){
  const k=floor(y)*w+floor(x);
  if(x>=0&&x<w&&y>=0&&y<h&&depth[k]>1/max(.1,d-.62))continue;
  const im=tex['light'+c];
  ctx.globalAlpha=min(1,a);ctx.drawImage(im,x-r,y-r,r*2,r*2);
  if(streak){ctx.globalAlpha=min(1,a*.75);ctx.drawImage(im,x-r*streak,y-r*.078,r*2*streak,r*.156)}
 }
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1
}
// The vertical wear marks run the full height of an opaque road. Blend
// them over each possible channel value once per column. Sampling the
// result preserves the browser's own antialiasing and rounding per stroke.
function roadStreaks(width){
 const strip=buf(width,256,(c,W,H)=>{
  const ramp=c.createImageData(W,H),rows=new Uint32Array(ramp.data.buffer);
  for(let y=0;y<H;y++)rows.fill(0xff000000+y*0x010101,y*W,(y+1)*W);
  c.putImageData(ramp,0,0);
  c.fillStyle='#13172b0c';
  for(let i=0;i<1500;i++)c.fillRect(rand(i*57)*W,0,1,H)
 });
 return strip.getContext('2d').getImageData(0,0,width,256).data
}
function roadGrain(c,W,H,f,streaks){
 const a=c.getImageData(0,0,W,H),b=a.data;
 let seed=4215;
 for(let i=0;i<b.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)|0;
  const v=seed/2147483648*f;
  if(streaks){
   const x=(i>>2)%W;
   b[i]=streaks[4*(b[i]*W+x)]+v;
   b[i+1]=streaks[4*(b[i+1]*W+x)+1]+v;
   b[i+2]=streaks[4*(b[i+2]*W+x)+2]+v
  }else{b[i]+=v;b[i+1]+=v;b[i+2]+=v}
 }
 // This scratch surface is complete. Drop its recorded strokes before
 // mip generation so deferred canvases won't rasterize them twice.
 if(streaks&&c.canvas?.width===W)c.canvas.width=W;
 c.putImageData(a,0,0)
}
// Free drives draw their own cityAsphalt. Only the tour and Miami Nights
// sample these two highway textures and their relief maps.
function routeTextures(){
 textures();
 if(tex.road&&tex.grit===images.grit&&tex.aggregate===images.aggregate)return;
 // Twenty-four metres of aggregate, repaired seams, lane paint and tyre tracks.
 let single;
 const road=texture(buf(1024,1536,(c,W,H)=>{
  c.fillStyle='#45464e';c.fillRect(0,0,W,H);
  if(images.grit){
   c.save();c.globalCompositeOperation='overlay';c.globalAlpha=.82;
   for(let x=0;x<2;x++)for(let y=0;y<3;y++)c.drawImage(images.grit,x*512,y*512,512,512);
   c.restore()
  }
  for(let i=0;i<13500;i++){
   const x=rand(i)*W,y=rand(i+17133)*H;
   c.fillStyle=i%2?'#1412140d':'#e2e7ea0c';c.fillRect(x,y,rand(i+651)*6,rand(i+374)*24)
  }
  // Thin aggregate follows the road and breaks the light into short flecks.
  for(let n=0;n<3800;n++){
   c.fillStyle=n%4?'#a7bac816':'#edf3fb28';
   c.fillRect(rand(n+222)*W,rand(n+30)*H,rand(n+2)*3+.4,rand(n*33)*4+.4)
  }
  const meter=W/13.6;
  for(const x of [-3.6,0,3.6]){
   for(let sd of [-1,1]){
    const u=W/2+meter*(x+.81*sd);
    c.fillStyle=gradient(c,u-39,0,u+39,0,'#15172200','#19171f49','#15172200');
    c.fillRect(u-39,0,78,H)
   }
  }
  for(let i=0;i<15;i++){
   let x=rand(i+55)*W,y=rand(i*8)*H;
   for(let j=0;j<13;j++){
    let a=x+rand(i*27+j)*15-9,b=y+rand(i*8+j)*26;
    stroke(c,[x,y,a,b],'#1616259a',rand(i+j)*1.85);x=a;y=b
   }
  }
  single=texture(buf(512,1024,(q,W,H)=>{
   q.drawImage(c.canvas,306,0,412,1536,0,0,W,H);
   q.fillStyle='#ffc444';q.fillRect(60,0,11,H);
   q.fillStyle='#e1e3d8';q.fillRect(443,0,10,H);roadGrain(q,W,H,14)
  }),6);
  for(let sd of [-1,1]){
   let u=512+sd*5.55*meter;
   c.fillStyle=sd<0?'#ffb639':'#ebe9de';c.fillRect(u-4,0,9,H);
   u=512+sd*1.8*meter;
   for(let i=0;i<2;i++){
    c.fillStyle='#e8e6df';c.fillRect(u-4,i*768+200,9,220);
    c.fillStyle='#fbfcff';c.fillRect(u-5,i*768+441,10,6)
   }
  }
  roadGrain(c,W,H,12,roadStreaks(W))
 }),7);
 for(const m of [...road,...single])m.asphalt=true;
 prepareRelief(road);prepareRelief(single);
 tex.road=road;tex.single=single;
 tex.grit=images.grit;tex.aggregate=images.aggregate
}
function miamiTextures(){
 routeTextures();
 if(tex.signs)return;
 tex.wash=texture(buf(64,128,c=>{
  const a=c.createRadialGradient(32,24,0,32,24,32);
  a.addColorStop(0,'#ffffff9a');a.addColorStop(.54,'#ffffff3b');a.addColorStop(1,'#ffffff00');
  c.scale(1,2.17);c.fillStyle=a;c.fillRect(0,0,64,59)
 }),3);
 tex.hazard=texture(buf(64,160,(c,W,H)=>{
  c.fillStyle='#161613';c.fillRect(0,0,W,H);
  for(let y=0;y<H+60;y+=54)stroke(c,[-5,y,69,y-47],'#ffbd38',21)
 }),4);
 tex.turn=texture(buf(112,148,(q,W,H)=>{
  q.fillStyle='#17171b';q.fillRect(0,0,W,H);q.fillStyle='#ffd23d';q.fillRect(3,3,W-6,H-6);
  poly(q,[8,4,51,4,105,74,51,144,8,144,61,74],'#10121b')
 }),4);
 tex.chain=texture(buf(512,128,(q,W,H)=>{
  for(let i=-140;i<650;i+=11){
   stroke(q,[i,0,i+128,128],'#414654a4',1.6);stroke(q,[i,0,i-128,128],'#293442a1',1.5)
  }
 }),4);
 tex.signs=signs.map(signTex)
}
function textures(){
 const assets=(images.towers?1:0)|(images.collins?2:0)|(images.port?4:0)|(images.slab?16:0);
 if(tex.assets===assets)return;
 skyline=null;tex.towers=[];
 for(const [id,color] of Object.entries({red:'#ff1609',amber:'#ff952e',blue:'#63aaff',white:'#d6e9ff',rose:'#ff316b',green:'#00ffbc'})){
  tex['light'+id]=buf(128,128,c=>{
   const f=c.createRadialGradient(64,64,0,64,64,64);
   for(const [k,v] of [[0,'ff'],[.05,'c7'],[.14,'64'],[.3,'30'],[.62,'10'],[1,'00']])f.addColorStop(k,color+v);
   c.fillStyle=f;c.fillRect(0,0,128,128)
  })
 }
 tex.wall=texture(buf(512,128,(c,W,H)=>{
  c.fillStyle=gradient(c,0,0,0,H,'#d9d2bd','#968a86','#7f756e','#88827b','#5e5557','#241f2b');c.fillRect(0,0,W,H);
  if(images.slab){c.save();c.globalCompositeOperation='overlay';c.globalAlpha=.88;c.drawImage(images.slab,0,0,1024,315,0,0,W,H);c.restore()}
  for(let i=0;i<200;i++){c.fillStyle='#231f2b13';c.fillRect(rand(i)*W,0,rand(i*5)*8,rand(i*3)*89)}
  c.fillStyle='#25283a';c.fillRect(0,0,3,H);
  c.fillStyle='#f4efcc';c.fillRect(3,0,2,H);c.fillRect(0,1,W,4);
  for(let i of [48,460])for(let j of [21,87])circle(c,i,j,2.6,'#3b3634');
  roadGrain(c,W,H,21)
 }),5);
 for(let k=0;k<2;k++){
  tex['palm'+k]=texture(buf(384,512,c=>c.drawImage(images.palm,k*images.palm.width/2,0,images.palm.width/2,images.palm.height,0,0,384,512)),5);
 }
 tex.tag=texture(buf(216,96,c=>{
  c.fillStyle='#a2bdc8';c.fillRect(0,0,216,96);
  c.fillStyle='#f5fcf6';c.fillRect(4,4,208,88);c.textAlign='center';
  c.font='bold 17px Arial';c.fillStyle='#35756b';c.fillText('S U N D O W N',108,22);
  c.fillStyle='#113055';c.font='bold 53px Arial';c.fillText('SD • 026',108,75,188)
 }),4);
 tex.shadow=texture(buf(128,128,c=>{
  const d=c.createRadialGradient(64,64,0,64,64,64);
  d.addColorStop(0,'#000009ff');d.addColorStop(.6,'#000009ee');d.addColorStop(1,'#00000a00');c.fillStyle=d;c.fillRect(0,0,128,128)
 }),4);
 tex.assets=assets
}
// Daylight streets often need no high-rise facades. A lit street or a
// reflection in the bodywork can request just the facade it samples.
function towerMaterial(k){
 if(tex.towers[k])return tex.towers[k];
 if(k<4&&images.collins)tex.towers[k]=texture(buf(764,508,c=>c.drawImage(images.collins,k%2*768+2,floor(k/2)*512+2,764,508,0,0,764,508)),6);
 else if(k>=4&&k<8&&images.towers)tex.towers[k]=texture(buf(380,1024,c=>c.drawImage(images.towers,(k-4)*384+2,0,380,1024,0,0,380,1024)),6);
 else tex.towers[k]=towerTex(k)
 return tex.towers[k]
}
function towerTex(k){
 const n=k%2?11:8,m=k<4?5:24,W=32*n,H=32*m;
 return texture(buf(W,H,c=>{
  let s=k*1409,r=()=>rand(s++);
  const accent=['#ffd397','#ff445c','#54deed','#9fb0ff','#ff6a9c','#ffcb8f','#2485ee','#e5d3ab','#ada7f9','#caedfc'][k];
  c.fillStyle=k%3?'#171c2a':'#272538';c.fillRect(0,0,W,H);
  for(let j=0;j<m;j++){
   const y=j*32;
   const row=r()<.14;
   for(let i=0;i<n;i++){
    const x=i*32,lit=r()<(row?.64:.29),pane=lit?['#f9ca88','#ffebc9','#e5f4ff','#94b3e4','#fff6de'][floor(5*r())]:r()<.5?'#243040':'#14202d';
    c.fillStyle='#0b0e18';c.fillRect(x+1,y+4,30,26);
    c.globalAlpha=lit?.25+r()*.66:.7;
    c.fillStyle=gradient(c,0,y+4,0,y+27,pane,pane,'#242232');c.fillRect(x+3,y+6,26,22);
    if(lit){
     c.fillStyle=pane;c.fillRect(x+7,y+7,13,2);
     c.fillStyle='#0d1425a6';c.fillRect(x+3,y+7,r()*18,23);c.fillRect(x+18,y+21,11,6);
     if(r()<.36)c.fillRect(x+22,y+9,7,14);
    }
    c.globalAlpha=1;c.fillStyle='#090e19';c.fillRect(x+15,y+5,1.3,24)
   }
   if(k%2===0){
    c.fillStyle='#080f19';c.fillRect(0,y+26,W,6);c.fillStyle='#485060';c.fillRect(0,y+25,W,1.6)
   }
   if(j<2||k===6&&j%6===0){c.fillStyle=accent;c.fillRect(0,y,W,1.3)}
  }
  if(k%3===1){c.fillStyle=accent;for(let i of [0,4,W-6])c.fillRect(i,0,2,H)}
  if(k<4){
   c.fillStyle='#c4b9b5';c.fillRect(0,0,W,4);c.fillRect(0,29,W,3);
   c.fillStyle='#1b1a29';c.fillRect(0,H-44,W,44);
   for(let i=3;i<W;i+=48){
    c.fillStyle=gradient(c,0,H-33,0,H,r()<.4?'#ffe4b1':'#d9e1ff','#695851','#191a1f');
    c.fillRect(i,H-32,44,32)
   }
   c.fillStyle=accent;c.fillRect(0,H-45,W,3);c.shadowColor=accent;c.shadowBlur=6;
   c.font='bold 18px Arial';c.textAlign='center';
   c.fillText(['B A Y V I E W   C A F É','P A L M S   H O T E L','M A R I N A','T H E   A S T E R'][k],W/2,H-49,W*.88)
  }
 }),5)
}
const signs=[
 [108,'WEST    A1A','Downtown Miami','Watson Island','PortMiami'],
 [watson+288,'WEST    395','Miami','Miami Airport','Port Tunnel'],
 [cut-72,'INTERSTATE    395','Downtown','Biscayne Blvd','PortMiami'],
 [off-144,'WEST     395','Miami Airport','I-95','Biscayne Blvd'],
 [west-72,'EAST','Miami Beach','Venetian Cswy','The Bay'],
 [west+492,'EAST','Venetian Islands','Miami Beach','Biscayne Is'],
 [belle-384,'EAST','Miami Beach','Belle Isle','Island Ave'],
 [shore+144,'SOUTH','Alton Road','5th Street','Dade Blvd'],
 [fifth-240,'WEST    A1A','Downtown','MacArthur Cswy','5th Street'],
 [marina-96,'A1A    WEST','Miami','PortMiami','Star Island'],
 [palmExit-408,'A1A    WEST','Watson Island','PortMiami','Palm Island']
];
function signTex(s){
 return texture(buf(1024,224,(c,W,H)=>{
  c.fillStyle='#172737';c.fillRect(0,0,W,H);
  c.textAlign='center';
  for(let j=0;j<2;j++){
   let x=j?582:0,d=j?442:570;
   c.fillStyle=gradient(c,x,0,x,224,'#104938','#147158','#0b5346');c.fillRect(x,0,d,H);
   c.lineWidth=4;c.strokeStyle='#dcf6df';c.strokeRect(x+5,5,d-10,H-10);
   c.font='bold 31px Arial';c.fillStyle='#e6f7eb';c.fillText(j?'EXIT   2':s[1],x+d/2,43);
   c.font='bold 51px Arial';c.fillText(j?s[4]:s[2],x+d/2,105,d*.9);
   if(!j){
    c.font='bold 38px Arial';c.fillText(s[3],x+d/2,151,d*.92);
    for(let u of [128,422])poly(c,[u-6,168,u+6,168,u+6,187,u+21,183,u,211,u-21,183,u-6,187],'#edfffa')
   }else{
    c.fillStyle='#ffc642';c.fillRect(x+6,162,d-12,56);c.font='bold 35px Arial';c.fillStyle='#151c28';c.fillText('EXIT   ONLY',x+d/2,203)
   }
  }
 }),5)
}
function backdrop3D(){
 const im=images.port||images.skyline;
 // Maintain the far field in compass space. The road and foreground use metres.
 const scale=min(2.4,max(.42,w*.00059,min(w*1.15,h)*.00114));
 if(!skyline||scale!==storedScale){
  storedScale=scale;const W=round(im.width*scale),H=round(im.height*scale);
  skyline=texture(buf(W,H,c=>{
   c.drawImage(im,0,0,W,H);c.fillStyle='#10234b21';c.fillRect(0,0,W,H);
   c.fillStyle=gradient(c,0,0,0,H*.221,'#050d1efd','#070f1c58','#08152000');c.fillRect(0,0,W,H*.221);
  }))[0];seaLine=round(H*(images.port?.854:.752))
 }
 const {w:sw,h:sh,data}=skyline;
 const compass=heading(at)+yaw;
 const x0=round(sw*(.44+(compass-3.55)/PI)-w/2),top=cy+pitch*F-seaLine-6;
 const start=mod(x0,sw*2);
 for(let y=0;y<h;y++){
  const row=y-top,j=row-seaLine;
  if(row<0){dst.fill(0xff1e0d05,y*w,y*w+w);continue}
  const y0=min(floor(row),sh-1);
  const o=j>0?round((sin(j*.56+time*1.33)+.46*sin(j*2.3-time*2.5))*(1+min(9,j*.09))):0;
  let dest=y*w,x=mod(start+o,2*sw),n=w;
  while(n>0){
   const k=min(n,sw-(x%sw));
   if(x<sw)dst.set(data.subarray(y0*sw+x,y0*sw+x+k),dest);
   else for(let a=0;a<k;a++)dst[dest+a]=data[(y0+2)*sw-1-x-a];
   dest+=k;n-=k;x=(x+k)%(sw*2)
  }
 }
 depth.fill(0);wetDepth.fill(0);harbour();coast();
}
// Extract a coarse shore mask once from the same satellite data as the map.
// Exclude the drive corridor, where the near-field geometry has priority.
// Only use this for distant banks. Building style and height are artistic.
let banks;
function coast(){
 if(!images.bay)return;
 if(!banks){
  const land=buf(800,480,c=>c.drawImage(images.bay,300,250,800,480,0,0,800,480));
  const pix=land.getContext('2d').getImageData(0,0,800,480).data;
  const cells=new Uint8Array(100*60),nearRoad=cells.slice(),m=Miami.metres;
  for(let t=0;t<span;t+=16){
   const [x,y]=Miami.line[t],cell=floor((x-300)/8)+floor((y-250)/8)*100;
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)nearRoad[cell+j*100+i]=1
  }
  for(let j=1;j<59;j++)for(let i=1;i<99;i++){
   let n=0;
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const k=((j*8+y)*800+i*8+x)*4;
    if(pix[k]>73&&pix[k]>pix[k+2]*.72&&pix[k]>pix[k+1]*.67)n++
   }
   if(n>=27)cells[j*100+i]=1
  }
  banks=[];
  for(let j=1;j<59;j++)for(let i=1;i<99;i++){
   const k=j*100+i,x=304+8*i,y=254+8*j;
   if(!cells[k]||nearRoad[k]||cells[k+1]&&cells[k-1]&&cells[k+100]&&cells[k-100])continue;
   const port=x>464&&x<899&&y>509+.395*(x-479);
   const condos=x<439||x>915||x>827&&y<407;
   const H=condos?(rand(k*9)>.29?21+rand(k)*64:10+rand(k)*9):port?3+rand(k)*5:4+rand(k)*9;
   banks.push([x*m,y*m,H,k,condos?4+k%4:k%4,port])
  }
 }
 const cosA=origin.u*cs-origin.v*sn,sinA=origin.v*cs+origin.u*sn;
 const margin=cx/F+.1;
 for(let j=0;j<banks.length;j++){
  const [x,y,H,key,style,port]=banks[j],a=x-origin.x,b=y-origin.y;
  const fwd=a*cosA+b*sinA,side=b*cosA-a*sinA;
  if(fwd<28||fwd>1820||abs(side)>fwd*margin+62)continue;
  const range=hypot(a,b),fade=ease((1850-range)/710);
  const X=b*origin.u-a*origin.v,Z=at+a*origin.u+b*origin.v;
  const q=(u,v,t)=>P(X+u*origin.u+t*origin.v,v,Z-u*origin.v+t*origin.u);
  const l=35.3,c=.73*fade;

  const dy=origin.y-y>0?l:-l,dx=origin.x-x>0?l:-l;
  const base=q(-l,1.5,-l),end=q(l,1.5,l);
  face(base,q(l,1.5,-l),end,q(-l,1.5,l),[14,20,26]);
  const h0=[12,17,25];
  face(q(dx,1.5,l),q(dx,1.5,-l),q(dx,-2,-l),q(dx,-2,l),h0);
  face(q(l,1.5,dy),q(-l,1.5,dy),q(-l,-2,dy),q(l,-2,dy),h0);
  // Anchor the skyline in one connected planted waterfront, with a
  // seawall below the terraces and windows above the water line.
  const top=port?2.9:style<4?3.9:6+rand(key+11)*6;
  const edge=style>=4?[14,20,30]:[9,18,22];
  const span1=38;
  face(q(dx,top,span1),q(dx,top,-span1),q(dx,0,-span1),q(dx,0,span1),edge);
  face(q(span1,top,dy),q(-span1,top,dy),q(-span1,0,dy),q(span1,0,dy),edge);
  const size=style>=4?11+rand(key+22)*13:20,sign=dx>0?1:-1;
  const x1=size*sign,y1=size*Math.sign(dy);
  const glow=(.205+c*(.42+rand(key+37)*.38))*(1-.45*ease(range/1320));
  map(q(x1,H,-size),q(x1,H,size),q(x1,1.45,size),q(x1,1.45,-size),towerMaterial(style),rgb(glow));
  map(q(-size,H,y1),q(size,H,y1),q(size,1.45,y1),q(-size,1.45,y1),towerMaterial(style),rgb(glow*.79));
  if(H<cam[1])face(q(-size,H,-size),q(size,H,-size),q(size,H,size),q(-size,H,size),[20,27,32]);
  if(fade>.14){
   const lamp=port?'amber':style%3?'white':'amber';
   const front=(u,v)=>abs(a)>abs(b)?q(dx*1.07,v,u):q(u,v,dy*1.07);
   const edgeGlow=[87*fade,77*fade,54*fade];
   beam(front(-35,2.4),front(35,2.4),.73,edgeGlow);
   for(let i=-2;i<=2;i++){
    const p=front(i*14,3.2+rand(i+key)*1.5);
    const colour=lamp==='white'?[178,211,253]:[227,172,95];
    beam(p,[p[0]+1.47,p[1],p[2]],.85,mul(colour,fade));spark(p,6,lamp,.93*fade)
   }
  }
 }
}

let wetDepth,rough;
function harbour(){
 if(!images.watson)return;
 // Project the actual Watson Island photograph onto a curved downtown
 // horizon. Work in compass bearings so the skyline leaves the windshield
 // naturally on the northbound turn. Its apparent size depends on range.
 const east=417*Miami.metres-origin.x,south=470*Miami.metres-origin.y;
 const angle=atan2(south,east)-atan2(origin.v,origin.u),d=hypot(east,south);
 const arc=clamp(2190/(d+795),.43,1.24),R=2400;
 if(cos(angle-yaw)<cos(min(PI,arc*.5+atan(cx/F)+.16)))return;
 if(!tex.watson){
  const im=images.watson;
  tex.watson=texture(buf(im.width,im.height,(c,W,H)=>{
   c.drawImage(im,0,0);
   // Luminance key preserves the moving cloud deck at the horizon.
   const plate=c.getImageData(0,0,W,H),d=plate.data;
   for(let i=0;i<d.length;i+=4){
    const y=(i>>2)/W/H;
    const value=d[i]*.3+d[i+1]*.5+d[i+2]*.2;
    const a=max(ease((y-.25)/.39),ease((value-9)/21));
    d[i+3]=255*a;
    d[i]+=5;d[i+1]+=10;d[i+2]+=17
   }
   c.putImageData(plate,0,0);
   c.globalCompositeOperation='destination-in';
   const mask=(x,y,a)=>{const g=c.createLinearGradient(0,0,x,y);for(const [k,f] of a)g.addColorStop(k,'rgba(0,0,0,'+f+')');c.fillStyle=g;c.fillRect(0,0,W,H)};
   mask(W,0,[[0,0],[.044,.67],[.113,1],[.87,1],[.955,.72],[1,0]]);
   mask(0,H,[[0,0],[.05,.95],[.09,1],[.83,1],[.99,0]])
  }),4)
 }
 const intensity=.971-.31*ease((d-840)/3300);
 const tint=rgb(intensity,intensity*1.04,intensity*1.065);
 const point=(u,t)=>{
  const a=angle+(u-.5)*arc;
  return vert(P(R*sin(a),R*arc*.389*(.815-t),at+R*cos(a)),tint,u,t)
 };
 const N=32;
 let a=point(0,0),b=point(0,1);
 for(let k=1;k<=N;k++){
  const c=point(k/N,0),q=point(k/N,1);
  mesh([a.slice(),c.slice(),q.slice(),b.slice()],tex.watson,true);a=c;b=q
 }
}
// Mirror each point light in the local road plane. The microtexture is
// keyed to the same UV coordinates as the asphalt so it travels with it.
function rainSheen(){
 function streak(x,y,rx,ry,red,green,blue,amplitude){
  const lo=max(0,floor(y-ry)),hi=min(h,ceil(y+ry)),L=max(0,floor(x-rx)),R=min(w,ceil(x+rx));
  if(lo>=hi||L>=R)return;
  for(let row=lo;row<hi;row++){
   const v=(row-y)/ry,fall=(1-v*v)**2*amplitude;
   for(let i=L,k=row*w+i;i<R;i++,k++){
    if(!wetDepth[k]||wetDepth[k]!==depth[k])continue;
    const t=rough[k],s=(i-x)/rx+(t-67)*.003;
    if(s<=-1||s>=1)continue;
    const q=1/(1+39*s*s),e=fall*(q-.025)*(.18+min(1.77,abs(t-62)*.041)),c=dst[k];
    dst[k]=col((c&255)+red*e,(c>>8&255)+green*e,(c>>>16&255)+blue*e)
   }
  }
 }
 // The boulevard and the free-driving map have separate lamp positions.
 // Mirror each actual grid lamp at its mounting height on wet asphalt.
 if(scene?.grid){
  for(const [source,mirror] of scene.lampReflections){
   if(source[2]<2||source[2]>69||mirror[2]<1)continue;
   const [u,v]=screen(source);
   if(u>=0&&u<w&&v>=0&&v<h&&depth[(v|0)*w+(u|0)]>1/(source[2]-.4))continue;
   const [x,y,q]=screen(mirror);
   const f=(scene.old?.247:.53)*scene.wet*ease((69-source[2])/28);
   streak(x,y,max(4,q*1.08),q*4.54,scene.future?110:255,scene.future?204:177,scene.future?255:91,f)
  }
 }else for(let j=floor(at/24);j<=floor(at/24)+5;j++){
  const z=j*24,delta=z-at,side=j%2?1:-1;
  if(delta<-5)continue;
  const a=track(side*(onRamp(z)?.53:4.27),-7.8,z);
  if(a[2]<2)continue;
  const [x,y,q]=screen(a),amber=sodium(z);
  streak(x,y,max(4,q*2.78),q*9.3,255,amber?152:217,amber?74:255,.91*lampPower(z)*min(1,36/a[2]))
 }
 for(const [x,y,r,c,e,d] of glints){
  if(d<6||d>73||c!=='red'&&c!=='green'&&c!=='blue')continue;
  if(x>=0&&x<w&&y>=0&&y<h&&depth[floor(y)*w+floor(x)]>1/(d-.64))continue;
  const s=F/d,t=c==='red';
  streak(x,cy+pitch*F+2.82*s,max(3,s*.93),s*(t?2:5),t?239:52,c==='green'?240:25,t?19:217,e*.5)
 }
 if(!scene?.grid&&Night.stopGlow>0&&!Night.hood)for(let sd of [-1,1]){
  const a=track(hero[3]+sd*.76,-.71,at-2.12);
  if(a[2]<.6)continue;
  const [x,y,q]=screen(a);
  // The hovercar's jets stay blue on the tour. Its red light bar
  // takes over as braking demand rises, just as in a free drive.
  if(scene?.future){
   const stop=clamp((Night.stopGlow-.21)/.87,0,1);
   streak(x,y,q*.79,q*.99,38,162,242,.34*(1-.71*stop));
   if(stop>0)streak(x,y,q*.83,q*.97,245,17,7,1.58*stop)
  }else streak(x,y,q*.85,q*.99,245,17,7,Night.stopGlow*1.96)
 }
}

let aimSlope=0;
function lightAt(x,z,wall=false){
 const j=floor(z/24),d=z-j*24,sd=j%2?1:-1;
 const ahead=z-at,dx=x+roadX(z)-hero[0]-aimSlope*ahead;
 const width=1.26+max(0,ahead)*.19,beamCenter=abs(dx)-.89;
 const high=clamp((ahead-1.86)*.48,0,1)*clamp((46-ahead)*.044,0,1);
 const cone=high/(1+(beamCenter/width)**4);
 const ax=x-4.3*sd,bx=x+4.3*sd;
 const lx=hero[3]+(sd*4.3-hero[3])*.35,ly=hero[3]-(sd*4.3+hero[3])*.35;
 const a=(1/(1+.024*ax*ax+.024*d*d)+.68/(1+1.32*(x-lx)**2+.033*(d+4)**2))*lampPower(j*24);
 const b=(1/(1+.024*bx*bx+.024*(24-d)**2)+.68/(1+1.32*(x-ly)**2+.033*(d-20)**2))*lampPower(j*24+24);
 const warm=a*(sodium(j*24)?1:0)+b*(sodium(j*24+24)?1:0),cool=a+b-warm;
 const f=wall?.59:1,H=cone*(wall?.55:.92)*(.93+.11*sin(z*.79)),wet=.951+.049*cos(z*1.17)+.032*sin(z*.54);
 // Specular reflection from the next luminaire, projected onto the lane.
 let spec=0;
 if(!wall&&ahead>-6&&ahead<36){
  const k=floor(at/24)+1,dz=k*24-at,dir=k%2?1:-1;
  const dist=x-.76*hero[3]-.24*dir*(onRamp(z)?.53:4.27);
  const l=ahead+4.68-dz*.204;
  const a=1/(1+dist*dist*8.2+l*l*.076);
  spec=.69*a*a*lampPower(k*24)*ease(dz/5)*ease((24-dz)/5)
 }
 const red=(!wall&&ahead<-.64&&ahead>-5.2)?max(0,1-abs(beamCenter)*.78)*max(0,1-abs(ahead+2.44)*.38)*Night.stopGlow:0;
 const rim=wall&&ramp(z)>.78?.175*high:0;
 return [f*(.129+warm*1.21+cool*.572)*wet+.91*H+red+rim+spec,f*(.16+warm*.706+cool*.638)*wet+H+rim+spec*(sodium(at)?.69:.94),f*(.208+warm*.329+cool*.764)*wet+1.07*H+rim+spec*(sodium(at)?.41:1)]
}
// Secondary carriageways split off while the camera stays on the upper deck.
function parallelLanes(z,b,sd){
 const pt=(x,h,z)=>track(flank(z,x*sd),h+descent(z),z);
 const outer=sd<0?17.6:6.28;
 const L=lightAt(4*sd,z,true),R=lightAt(4*sd,b,true);
 mesh([vert(pt(2.54,-.028,z),mul(L,72)),vert(pt(2.54,-.028,b),mul(R,72)),vert(pt(outer,-.028,b),mul(R,62)),vert(pt(outer,-.028,z),mul(L,62))]);
 for(const x of (sd<0?[outer,2.54,6.28]:[outer,2.54])){
  mesh([vert(pt(x,.72,z),L),vert(pt(x,.72,b),R,1),vert(pt(x,-.76,b),R,1,1),vert(pt(x,-.76,z),L,0,1)],tex.wall);
  beam(pt(x,.73,z),pt(x,.73,b),.18,mul(L,158));
  if(sd<0&&x===6.28)continue;
  beam(pt(x+(x===outer?-.61:.56),.012,z),pt(x+(x===outer?-.61:.56),.012,b),.12,mul(L,191))
 }
 if(sd<0&&mod(z,12)===0)for(let x of [9.2,12.8,16.6])beam(pt(x,.012,z),pt(x,.012,z+3.3),.122,mul(L,219))
}
function road(s){
 const lanes=[-6.8,-5.38,-4.15,-3,-1.84,-.94,0,.94,1.84,3,4.15,5.38,6.8];
 let start=floor((at-24)/24)*24;
 for(let i=0;i<14;i++){
  const a=start+i*24,urban=!bridge(a),single=onRamp(a),steps=i<4?12:i<7?5:2,pts=i<6?lanes:[-6.8,-3.45,0,3.45,6.8];
  let prev;
  for(let j=0;j<=steps;j++){
   let z=a+j*24/steps,t=j/steps;
   const row=pts.map(u=>{const x=single?u*.398:u;return {pt:track(x,0,z),c:lightAt(x,z),u:(u+6.8)/13.6,v:t}});
   if(prev)for(let k=1;k<pts.length;k++){
    let p=[prev[k-1],prev[k],row[k],row[k-1]];
    mesh(p.map(o=>vert(o.pt,o.c,o.u,o.v)),single?tex.single:tex.road)
   }
   prev=row
  }
  for(let d=0;d<24;d+=6){
   const z=a+d,b=z+6;
   const rect=(u,v,y,col)=>face(track(u,y,z),track(u,y,b),track(v,y,b),track(v,y,z),col);
   if(mod(z,36)===0&&bridge(z)){
    const m=single?2.54:6.28;
    face(track(-m,.006,z),track(m,.006,z),track(m,.006,z+.048),track(-m,.006,z+.048),[27,27,33])
   }
   if(single){
    parallelLanes(z,b,-1);parallelLanes(z,b,1)
   }else{
    const leftLight=lightAt(-4,z,true);
    const roadColor=mul(leftLight,76);
    mesh([vert(track(-17.7,-.01,z),roadColor),vert(track(-17.7,-.01,b),mul(lightAt(-4,b,true),76)),vert(track(-6.66,-.01,b),mul(lightAt(-4,b,true),79)),vert(track(-6.66,-.01,z),roadColor)]);
    const edge=(u,y,t)=>track(u,y,t);
    map(edge(-17.6,.61,z),edge(-17.6,.61,b),edge(-17.6,-.01,b),edge(-17.6,-.01,z),tex.wall,mul(leftLight,.65));
    beam(edge(-17.6,.62,z),edge(-17.6,.62,b),.125,mul(leftLight,175));
    for(let x of [-9.2,-12.8,-16.6])if(d%12===0)beam(track(x,.02,z),track(x,.02,z+3.3),.12,rgb(125,131,148));
   }
   for(const sd of [-1,1]){
    const x=sd*(single?2.54:6.28),y=single?1.04:urban&&sd===1?.19:urban?.5:.84;
    const L=lightAt(x,z,true),R=lightAt(x,b,true);
    mesh([vert(track(x,y,z),L),vert(track(x,y,b),R,1),vert(track(x,0,b),R,1,1),vert(track(x,0,z),L,0,1)],tex.wall);
    rect(x,x+sd*.4,y,mul(L,157));
    if(urban){
     const outer=sd>0?32:-43,inner=sd>0?x:-17.6;
     const k=sd>0?1:-1;
     const t=(u,v,d=0)=>track(inner+k*u,y+v,z+d);
     const hot=.45+.46*rand(floor(z/12));
     mesh([vert(t(3,.018),rgb(30,30,40)),vert(t(3,.018,6),rgb(34,33,42)),vert(t(10,.018,6),mul([100,80,73],hot)),vert(t(10,.018),mul([90,73,68],hot))]);
     if(d===0&&z-at<85){
      for(let a=0;a<3;a++){
       const p=t(1.32,.88,1+a*1.7);
       beam(p,t(1.32,.04,1+a*1.7),.135,[36,38,46]);
       beam(p,t(1.32,.77,1+a*1.7),.136,[148,145,130])
      }
     }
     mesh([vert(track(inner,y,z),mul(L,86)),vert(track(inner,y,b),mul(R,86)),vert(track(outer,y,b),rgb(25,24,36)),vert(track(outer,y,z),rgb(25,24,36))]);
     beam(track(inner,y+.01,z),track(outer,y+.01,z),.026,[19,20,25]);
     beam(track(inner+sd*2.6,y+.01,z),track(inner+sd*2.6,y+.01,b),.031,[32,31,31]);
    }
    const where=mod(z,span);
    if(single){
     face(track(x,0,z),track(x,0,b),track(x,-1.48,b),track(x,-1.48,z),[28,32,43]);
     if(d===0){
      const p=(u,y,t)=>track(u,y,t);
      face(p(-.87,-.59,z),p(.87,-.59,z),p(.87,-16,z),p(-.87,-16,z),[30,32,38]);
      for(const u of [-.87,.87])face(p(u,-.59,z),p(u,-.59,z+1.65),p(u,-16,z+1.65),p(u,-16,z),[24,26,33])
     }
    }
    if(!single&&ramp(z)>.01){
     const p=sd*(roadEdge(z)-.45),q=sd*(roadEdge(b)-.45);
     beam(track(p,.044,z),track(q,.044,b),.15,mul(L,225));
     if(ramp(z)>.33)beam(track(p,.043,z),track(x,.043,b),.22,mul(L,123))
    }
    if(single&&where===off){
     const p=(u,y)=>track(x+sd*u,y,z-.03);
     map(p(0,1.044),p(.398,1.044),p(.398,0),p(0,0),tex.hazard,rgb(.82))
    }
    if(single&&d===0&&abs(Miami.turn(z-24,z+36))>.047){
     const dir=Miami.turn(z-12,z+12)>0?1:-1;
     if(sd===-dir){
      const p=(dx,h)=>track(x+sd*.15+dx*dir,h,z);
      beam(p(0,y),p(0,2.04),.042,[93,86,78]);
      map(p(-.335,2.25),p(.335,2.25),p(.335,1.36),p(-.335,1.36),tex.turn,rgb(.78))
     }
    }
    if(where>=cut&&where<cut+282&&sd<0){
     beam(track(x,y,z),track(x,y+1.43,z),.055,[59,62,71]);
     beam(track(x,y+1.43,z),track(x,y+1.43,b),.052,[70,72,80]);
     map(track(x,y+1.43,z),track(x,y+1.43,b),track(x,y,b),track(x,y,z),tex.chain,rgb(.97),true)
    }
    if(!urban&&!single&&sd>0){
     beam(track(x+.13,y+.29,z),track(x+.13,y+.29,b),.098,mul(L,135));
     beam(track(x+.13,y,z),track(x+.13,y+.31,z),.094,mul(L,97))
    }
    if(a-at<100){
     let v=track(x-sd*.023,y*.73,z);
     beam(v,track(x-sd*.023,y*.73+.095,z),.084,sd<0?[255,169,55]:[247,248,241]);
     spark(v,.32,sd<0?'amber':'white',.68);
    }
   }
  }
 }
}
function lampPost(z,j){
 const offset=onRamp(z)?3.74:0,side=j%2?1:-1,y=7.8,amber=sodium(z);
 const lamp=track((4.27-offset)*side,y,z),frame=[65,67,74],lit=amber?[255,182,79]:[196,218,255];
 const pt=(u,v)=>track((u-offset)*side,v,z);
 beam(pt(6.46,.18),pt(6.46,1.24),.25,[50,48,52]);
 beam(pt(6.46,.3),pt(6.46,7.37),.125,frame);
 beam(pt(6.42,.78),pt(6.42,7.35),.035,mul(lit,.54));
 beam(pt(6.46,7.32),pt(6.31,7.65),.123,frame);
 beam(pt(6.33,7.62),pt(5.96,7.83),.114,frame);
 beam(pt(6,7.83),pt(4.27,y+.04),.094,frame);
 beam(pt(4.79,y),pt(3.94,y),.19,[37,39,43]);
 if(lampPower(z)<.08)return;
 beam(pt(4.68,y-.086),pt(4,y-.086),.12,[255,241,210]);
 spark(lamp,3.74,amber?'amber':'white',.86*lampPower(z),1.4);spark(lamp,1.25,amber?'amber':'white',.82)
}
function gantry(z,n){
 const pt=(x,y,l=0)=>track(x,y,z+l),c=[89,90,95];
 for(const i of [-6.48,6.58]){
  beam(pt(i,0),pt(i,8.26),.25,c);
  beam(pt(i-.096,.69),pt(i-.096,8.25),.048,[136,132,122])
 }
 for(let y of [5.32,6.1,7.87])beam(pt(-6.65,y),pt(6.65,y),.13,c);
 for(let j=0;j<15;j++){
  let x=j*.86-6.45;
  beam(pt(x,5.32),pt(x+.86,6.1),.08,[86,84,80]);
  beam(pt(x,6.1),pt(x+.86,5.32),.08,c)
 }
 const fx=.69+.48*ease((88-z+at)/75);
 map(pt(-5.93,8.27,-.2),pt(5.93,8.27,-.2),pt(5.93,5.68,-.2),pt(-5.93,5.68,-.2),tex.signs[n],rgb(fx,fx*1.05,fx));
 for(let x of [-4.4,-.83,3.51]){
  const a=pt(x,5.49,-.84);
  beam(pt(x,5.33),a,.12,c);beam(pt(x-.51,5.5,-.84),pt(x+.51,5.5,-.84),.09,[196,198,177]);
  spark(a,.88,'white',.51)
 }
}
function parcelEdge(z,x,D,k){
 const sd=Math.sign(x),front=sd>0?6.6:17.9;
 let setback=abs(x);
 const p=Miami.sample(z);const sample=t=>{const q=Miami.sample(t);return sd*((q.y-p.y)*p.u-(q.x-p.x)*p.v)+front+6.3*lower(t)};
 let limit=sample(z+D);
 for(let i=0;i<D;i+=3)limit=max(limit,sample(z+i));
 // Leave room for the sidewalk, lower road and base of a waterfront tower.
 return sd*max(setback,limit+(k>=4?13.4:bridge(z)?2.2:5.4))
}
function building(z,x,W,D,H,k){
 x=parcelEdge(z,x,D,k);
 // Axis-aligned parcels on the quay, independent of the bend of the roadway.
 let X=x,Y=roadY(z)-.27;if(bridge(z))Y=k<4?.26:-4;
 const sx=Math.sign(x),a=X+sx*W,Z=z+D;
 const q=(u,v,b=z)=>worldPoint(u,Y+v,z,b-z);
 // Cull off-screen lots before transforming individual shop fittings.
 const centre=q((X+a)*.5,H*.5,z+D*.5);
 const radius=.55*hypot(W,D)+.12*H;
 if(centre[2]<-radius||abs(centre[0])-radius>(centre[2]+radius)*w*.5/F)return;
 const haze=1/(1+.0018*max(0,centre[2]-51));
 let v=(.66+.30*rand(mod(z,span)*12+round(x)))*haze;
 if(k===6)v*=.88;
 const im=towerMaterial(k),tone=rgb(v,v,v*1.05);
 const l=min(X,a),r=max(X,a),start=sx>0?Z:z,end=sx>0?z:Z;
 map(q(l,H),q(r,H),q(r,0),q(l,0),im,tone);
 map(q(X,H,start),q(X,H,end),q(X,0,end),q(X,0,start),im,mul(tone,.81));
 if(k<4&&z-at<112){
  const u=X-sx*.26,ledge=H*.33;
  face(q(u,ledge),q(X,ledge),q(X,ledge,Z),q(u,ledge,Z),[36,29,37]);
  for(const f of [.17,.5,.83]){
   const t=z+D*f;
   beam(q(u,.23,t),q(u,ledge,t),.106,[35,29,28]);
   spark(q(u,ledge-.1,t),1.76,k===3?'rose':k===0?'blue':'amber',.43)
  }
  if(images.dinners&&(k===1||k===3)){
   if(!tex.meal)tex.meal=texture(buf(384,256,c=>atlas(c,'dinners',2,192,256,384,256)),4);
   const mid=z+D*.675,n=1.33*sx;
   map(q(u,2.17,mid+n),q(u,2.17,mid-n),q(u,.52,mid-n),q(u,.52,mid+n),tex.meal,rgb(.77,.68,.63))
  }
 }
 if(bridge(z)&&k>=4){
  const pad=(u,y,t)=>q(u,y,t);
  const quay=Y<0?4.31:.25;
  face(pad(l-12,quay,z-7),pad(r+12,quay,z-7),pad(r+12,quay,Z+7),pad(l-12,quay,Z+7),[24,27,37]);
  face(pad(l-12,quay,z-7),pad(r+12,quay,z-7),pad(r+12,-8,z-7),pad(l-12,-8,z-7),[19,24,35]);
  for(let u=l-10;u<r+11;u+=7){
   const p=q(u,quay+.76,z-6.8);
   beam(p,q(u,quay,z-6.8),.12,[83,76,66]);
   beam(p,q(u+.33,quay+.76,z-6.8),.173,[206,179,138]);
   spark(p,2.44,'amber',.79)
  }
  face(q(l-6,6,z-.6),q(r+6,6,z-.6),q(r+6,-8,z-.6),q(l-6,-8,z-.6),[29,34,46]);
  face(q(l-6,6,z-.6),q(l-6,6,Z),q(l-6,-8,Z),q(l-6,-8,z-.6),[26,31,42]);
  face(q(r+6,6,z-.6),q(r+6,6,Z),q(r+6,-8,Z),q(r+6,-8,z-.6),[32,38,47]);
  face(q(l-6,6,z-.6),q(r+6,6,z-.6),q(r+6,6,Z),q(l-6,6,Z),[33,39,49]);
  beam(q(l-6,6.11),q(r+6,6.11),.48,[195,164,133])
 }
 face(q(X,H),q(X,H,Z),q(a,H,Z),q(a,H),[36,40,52]);
 if(k>=4){
  const y=H+1.7;
  face(q(X+sx*W*.25,y),q(X+sx*W*.78,y),q(X+sx*W*.78,H),q(X+sx*W*.25,H),[21,21,34]);
  const p=q(X+sx*W*.49,y+3);
  beam(p,q(X+sx*W*.49,y),.19,[57,55,68]);
  if(sin(time*2+z)>.13){spark(p,3.1,'red',1);spark(p,1.2,'red',.9)}
 }
}
function palm(z,x,k,H){
 let p=track(x,.15,z),a=H*.75;
 if(p[2]<.4||abs(F*p[0])>w*p[2]*.54+a*F)return;
 const u=k?.596:.39;
 const X=(i,j)=>[p[0]+(i-u)*a,p[1]+H*j,p[2]];
 const s=.38+.23*rand(z);
 map(X(0,1),X(1,1),X(1,0),X(0,0),tex['palm'+k],rgb(s,s+.028,s+.067));
 const f=track(x,.36,z);
 spark(f,.96,'amber',.57)
}
// One camera-space foot anchor, used by the tour, the city and the night drive.
const walkFrames=new Map();
// A soft mask shared by pedestrian contacts. The ground pass modulates
// opacity per mark and tests the receiver depth against the street.
const walkMask=(()=>{
 const w=32,h=32,data=new Uint32Array(w*h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const dx=(i+.5)*2/w-1,dz=(j+.5)*2/h-1;
  const q=max(0,1-dx*dx-dz*dz);
  data[i+j*w]=(255*q*q)<<24
 }
 return [{w,h,data,ground:true}]
})();
function walkContact(x,z,dx,dz,width,length,power){
 const u=dz*width,v=-dx*width,a=dx*length,b=dz*length;
 placeShade(walkMask,x-(u+a)*.5,z-(v+b)*.5,u,v,a,b,power)
}
function walker(p,seed,dir,step,height=1.74,era=1,place='us',night=false,partner=0,path=null){
 if(typeof StreetCast==='undefined')return false;
 if(p[2]<.5||abs(p[0])-.69>p[2]*cx/F||height*F/p[2]<3)return true;
 const px=F*height/p[2];
 // Which costume the walker wears is independent of which way the
 // camera points. The path and walk cycle are in world metres.
 if(path&&StreetCast.figure){
  const {x,z,y,dx,dz,metres}=path,grid=scene?.grid;
  const gait=path.pose||StreetCast.gait(metres,height,seed+partner*19,path.route);
  if(path.quay)gait.quay=path.quay;
  const a=path.waterfront!==undefined&&StreetCast.waterfront?StreetCast.waterfront(path.waterfront):
    StreetCast.frame(seed,seed%2?1:-1,gait.phase,era,place,partner);
  if(!a)return false;
  const base=grid?P:track,along=base(x+dx*height,y,z+dz*height);
  const side=base(x+dz*height,y,z-dx*height);
  const Lx=side[0]-p[0],Ly=side[1]-p[1],Lz=side[2]-p[2];
  const Fx=along[0]-p[0],Fy=along[1]-p[1],Fz=along[2]-p[2];
  const Ux=height*cp*si,Uy=height*cp*co,Uz=height*sp;
  const project=(u,h,v)=>{
   const inv=1/max(.32,p[2]+u*Lz+h*Uz+v*Fz),q=F*inv;
   return [cx+q*(p[0]+u*Lx+h*Ux+v*Fx),cy-q*(p[1]+u*Ly+h*Uy+v*Fy),inv]
  };
  const castX=scene?.castX??-.63,castZ=scene?.castZ??-.67;
  const length=max(.1,hypot(castX,castZ));
  const u=(dx*castZ-dz*castX)/length,v=-(dx*castX+dz*castZ)/length;
  const glow=night?.032*(1+sin(x*.27+z*.31)):0;
  const tone=night?rgb(.721+glow,.746+glow*.7,.873):rgb(1.065,.991,.943);
  if(grid&&p[2]<44){
   if(!night&&scene.shadows&&length>.12&&p[2]<35&&Night.budget>265000){
    const mat=StreetCast.footprint(gait,StreetCast.profile(a.id),u,v,length);
    const U=castX/length,V=castZ/length,breadth=.76*height,span=(length+.76)*height;
    placeShade(mat,x-(U+V)*breadth*.5,z-(V-U)*breadth*.5,V*breadth,-U*breadth,
     U*span,V*span,.475*ease((35-p[2])/13))
   }
   walkContact(x,z,dx,dz,.82,.98,.19*ease((44-p[2])/9));
   if(px>29)for(const foot of gait.legs){
    // A rolling shoe has a short contact patch. Broaden and fade the
    // shadow as the toe leaves the road, retaining its planted heading.
    const lift=ease((foot.clearance??(foot.y-.049))/.025);
    if(lift>=1)continue;
    const s=sin(foot.toe),c=cos(foot.toe),roll=foot.rocker??0;
    const uu=height*(foot.contactX??(foot.x+.033*s)),vv=height*(foot.contactZ??(foot.z+.033*c));
    walkContact(x+dz*uu+dx*vv,z-dx*uu+dz*vv,dx*c+dz*s,dz*c-dx*s,
     height*(.134+.04*lift),height*(.264-.137*roll+.05*lift),
     (.61-.09*roll)*(1-lift)*ease((px-29)/16))
   }
  }
  StreetCast.figure(a,gait,px,time,seed,{u,v,tone},project,tri);
  return true
 }
 const a=StreetCast.frame(seed,dir,step,era,place,partner);if(!a)return false;
 const low=F*height/p[2]<44,key=2*a.key+ +low;
 let mat=walkFrames.get(key);
 if(!mat){
  const d=low?2:1;
  mat=texture(buf(118/d,202/d,(c,w,h)=>c.drawImage(a.im,a.x,a.y,118,202,0,0,w,h)),low?2:3);
  if(walkFrames.size>=115)walkFrames.delete(walkFrames.keys().next().value);
  walkFrames.set(key,mat)
 }
 const s=height/186;
 const light=night?rgb(.72,.731,.866):rgb(1.01,.97,.94);
 const q=[p[0],p[1]-s*4,p[2]];
 card(q,s*118,s*202,mat,light,.5,0,p[0]<0);
 return true
}
function streetLife(z,sd,partner=0){
 if(typeof StreetCast!=='undefined'){
  const seed=round(z*2)+sd*193,metres=time*(.97+.22*rand(seed+11))+z*.817;
  const leg=StreetCast.lane(metres,.29,15.12,sd);
  const walkZ=z+leg.z+partner*.57;
  const walkX=sd*((sd>0?7.13+rand(z)*.29:19.3)+partner*.81+leg.off-2.09);
  const level=sd<0?.504:.202;
  if(walkZ-at<37&&!bridge(walkZ))settle(walkX,walkZ,.44,.54,level+.024);
  if(walker(track(walkX,level,walkZ),seed,leg.along,time*.86,1.63+.193*rand(seed+partner*5),1,'us',true,partner,
   {x:walkX,y:level,z:walkZ,dx:sd*leg.across,dz:leg.along,metres,route:leg}))return
 }
 const id=castOf(1)[mod(round(z/12)+sd+partner,3)],im=images['walk-'+id];if(!im)return;
 const p=z+3*sin(time*.32+z)+partner*.53,x=(sd>0?7.4+rand(z)*1.68:-19)+partner*sd*.91;
 const key='walk'+id;
 const frame=floor(fract(time*.82+z*.377+partner*.38)*12);
 const k=key+'-'+frame;
 if(!tex[k]){
  const q=im.width/6;
  tex[k]=texture(buf(112,112,c=>c.drawImage(im,(frame%6)*q,(2+floor(frame/6))*q,q,q,0,0,112,112)),2)
 }
 const pt=(u,y)=>track(x+u,(sd<0?.5:.2)+y,p);
 map(pt(-1,1.96),pt(1,1.96),pt(1,0),pt(-1,0),tex[k],rgb(.69,.73,.86))
}
function yacht(z,x,j){
 const len=7.8+3.7*rand(j*2),bob=.11*sin(time*1.68+j);
 // Three-quarter profile, dark hull, lit salon and flying bridge.
 const p=(u,v,a=0)=>worldPoint(x+u*len+.35*a,.17+v+bob+.13*u*sin(time*1.07+j),z,a-u*len*.39);
 const rail=(u,v,x,y,w,c)=>beam(p(u,v,-.04),p(x,y,-.04),w,c);
 const metal=[123,133,153],hull=[40,51,72],warm=[243,188,118];
 face(p(-1,1.33),p(1,1.95),p(.75,.12),p(-.94,.03),hull);
 face(p(-.87,2.42),p(.27,2.39),p(.68,1.76),p(-.89,1.38),metal);
 face(p(-.54,3.33),p(.17,3.21),p(.46,2.36),p(-.67,2.37),[71,83,102]);
 face(p(-.58,3.19,-.03),p(.15,3.1,-.03),p(.4,2.49,-.03),p(-.65,2.52,-.03),[16,23,34]);
 rail(-1,1.36,1,1.99,.11,[187,183,158]);
 rail(-.61,3.35,.25,3.27,.155,metal);
 rail(-.96,.44,.78,.54,.089,metal);
 for(let i=0;i<7;i++){
  const u=-.71+i*.152;
  rail(u,2,u+.12,2.009,.34,i%3?warm:[27,33,44]);
  rail(u,.94,u+.06,.96,.146,[12,19,31]);
  if(i%3)spark(p(u,2),1.46,'amber',.75)
 }
 rail(-.16,3.37,-.16,5.1,.097,metal);rail(-.34,4.28,-.03,4.28,.124,metal);
 spark(p(-.16,5.1),1.61,'white',.94);spark(p(.86,1.97),1.4,'red',.88)
}
// Reflect the visible far shore in the water. Reconstruct shoreline depth
// from the horizon ray and scatter light across travelling capillary waves.
function water(){
 if(!bridge(at))return;
 const base=cy+Math.tan(pitch)*F,H=F*cam[1],tilt=Math.tan(bank);
 const horizon=round(base),rows=min(floor(.35*h),floor(H*.036));
 if(rows<=4)return;
 for(let x=0;x<w;x++){
  const level=round(horizon+tilt*(x-cx));
  if(level<3||level>=h-1)continue;
  const edge=min(rows,h-level-1,level-1);
  let dist=depth[level*w+x];if(dist>.048)continue;
  // At a clear horizon the existing far-field reflection is already visible.
  if(dist<.00033){
   dist=depth[(level+floor(edge*.2))*w+x];if(dist<.00033||dist>.04)continue
  }
  const cut=max(1,round(H*dist));
  const phase=.71*sin(.034*x+time*1.34)+.4*sin(.088*x-time*.58);
  for(let r=cut;r<=edge;r++){
   const k=(level+r)*w+x;
   if(depth[k]>r/H+.0004)break;
   const f=r-cut,offset=round((sin(r*1.5+time*2.45+phase)+sin(r*4.41+phase-time*2.23))*(1.5+.053*f));
   const v=max(0,level+cut-f-abs(offset)),u=clamp(x+offset,0,w-1);
   const ref=dst[v*w+u];
   const a=.31+.145*sin(phase+r*.92-time*1.91);
   dst[k]=col(4+a*(ref&255),9+a*((ref>>>8)&255),16+a*((ref>>>16)&255));
   depth[k]=r/H
  }
 }
}
function crossing(z){
 const paint=[137,138,146];
 for(let x=-5.1;x<5.3;x+=.9){
  face(track(x,.022,z),track(x+.43,.022,z),track(x+.43,.021,z+3),track(x,.021,z+3),paint)
 }
 const a=(x,y)=>track(x,y,z+4),post=[45,52,58];
 beam(a(6.43,0),a(6.43,6.98),.178,post);beam(a(6.5,6.89),a(-4.13,6.89),.138,post);
 beam(a(6.43,6.1),a(4.36,6.89),.068,post);
 for(let x of [-3.6,0,3.6]){
  beam(a(x,5.32),a(x,6.9),.5,[17,17,21]);
  for(let y of [5.62,6.02,6.42]){
   const p=track(x,y,z+3.72);
   beam(p,track(x,y+.05,z+3.72),.281,y===5.62?[74,255,165]:[58,42,36]);
   if(y===5.62)spark(p,1.85,'green',.93,1.5)
  }
 }
}
// Shoreline, stacked cabins and amber floodlights along the port channel.
function liner(z,x,j){
 const p=(u,y,d=0)=>worldPoint(x+u,y+.18*sin(time*.8+j),z,d);
 const beamAt=(y,d1,d2,width,color,u=0)=>beam(p(u,y,d1),p(u,y,d2),width,color);
 face(p(-3,7,-68),p(0,7,63),p(0,-.25,51),p(-3,-.25,-60),[17,26,43]);
 face(p(-3,7,-68),p(0,7,-48),p(0,0,-42),p(-3,0,-60),[32,38,58]);
 face(p(0,7,-54),p(0,7,52),p(-3,22,42),p(-3,22,-33),[74,78,87]);
 for(let i=0;i<5;i++){
  const y=8+i*3,d1=-49+i*4,d2=51-i*2;
  beamAt(y,d1,d2,1.94,[12,22,35],.2);
  beamAt(y+1.4,d1,d2,.53,[164,178,191],.2);
  for(let d=d1;d<d2;d+=3)if(rand(j+d+i*34)>.29)beamAt(y,d,d+1.5,1,rand(i+d)>.48?[251,199,131]:[149,187,216],1)
 }
 for(const d of [-26,-11,4,19,34]){
  const light=p(.55,22,d);beam(p(.55,20,d),light,.48,[135,146,166]);spark(light,6,'white',.72)
 }
 beamAt(23,-15,-4,7,[57,52,66]);beamAt(26,-15,-4,1.14,[221,58,46]);
 beam(p(0,22,30),p(0,31,30),.25,[156,157,171]);spark(p(0,31,30),3,'red',.91)
}
function city(){
 if(images.vessels){
  const start=floor((at+time*4.66-32)/124);
  for(let j=start;j<start+4;j++){
   const z=j*124-time*4.66;
   if(bridge(z)&&abs(Miami.turn(z-44,z+45))<.45)passage(z,43+5.2*sin(.29*time+j),j,-1,'us',1,true)
  }
 }
 const base=floor(at/48);
 for(let j=base-2;j<=base+10;j++){
  const z=j*48,i=mod(j,span/48),d=i*48,land=!bridge(z);
  const hub=d>=off&&d<west||d>=shore&&d<fifth+192;
  const island=d>=west&&d<shore;
  const bend=abs(Miami.turn(z-22,z+62));
  if(land||hub){
   for(let sd of [-1,1]){
    const k=i*3+sd;
    if(hub&&bend<.41&&rand(k*3)>.21&&abs(Miami.turn(z-96,z+106))<.72)
     building(z,sd*(34+rand(k)*32),21+rand(k+6)*14,28,39+rand(k*4)*72,4+floor(rand(k*9)*5));
    if(j<base+7&&land&&bend<.52){
     const open=d<cut&&sd<0;
     if(!open&&(hub||rand(k*731)>.31))building(z,sd*(sd<0?29:16),17,21,(island?5:8)+rand(k+74)*5,mod(k,4));
     if(hub&&i%4!==1)building(z+24,sd*(sd<0?30:17),18,21,9+rand(k+182)*5,mod(k+2,4))
    }
   }
  }
  if((d>star+172||d<watson)&&i%10===3)liner(z,-165,i);
  if(!images.vessels&&!land&&!hub&&i%4===1&&j<base+8)yacht(z,50+sin(time*.21+i)*15,i)
 }
 for(let j=floor(at/24)-1;j<=floor(at/24)+14;j++){
  let z=j*24;lampPost(z,j);
  if([watson+312,cut-192,north+24,west+864,belle+168,shore+120,alton+432,alton+1080,fifth-48].includes(mod(z,span)))crossing(z+11);

  if(!bridge(z)&&z<at+168){
   for(let sd of [-1,1]){
    palm(z+5,sd>0?8.1:-18.3,mod(j,2),7.2+rand(j)*5.6);
    palm(z+16,sd>0?10.62:-21,mod(j+1,2),9.7+rand(j*8)*3.9);
    if(z<at+74){
     streetLife(z+9,sd);if(rand(j+sd*7)>.51)streetLife(z+9,sd,1);
     if(rand(j*13+sd)>.61)streetLife(z+18,sd)
    }
   }
  }
 }
 for(let i=0;i<signs.length;i++){
  const z=round((at-signs[i][0])/span)*span+signs[i][0];
  if(z>at-10&&z<at+312)gantry(z,i)
 }
}
// The Luma GT is lofted from a set of cross sections. Normals for glass,
// fenders and bumper come from the surface tangents, in vehicle space.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const unit=a=>mul(a,1/(hypot(...a)||1));
function normal(a,b){
 return unit([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]])
}
function shape(x,arr){
 const t=clamp(x,0,1)*(arr.length-1),i=min(arr.length-2,floor(t)),u=t-i;
 const a=arr[max(i-1,0)],b=arr[i],c=arr[i+1],d=arr[min(i+2,arr.length-1)];
 return b+u*.5*((c-a)+u*((2*a-5*b+4*c-d)+u*(3*b-a-3*c+d)))
}
function surface(uN,vN,fn,material,reverse=false){
 let out=[];
 for(let i=0;i<=vN;i++){
  let row=[];
  for(let j=0;j<=uN;j++){
   const u=j/uN,v=i/vN,pos=fn(u,v);
   let du=diff(fn(u+.001,v),fn(u-.001,v)),dv=diff(fn(u,v+.001),fn(u,v-.001));
   row.push([pos,reverse?normal(dv,du):normal(du,dv),typeof material==='function'?material(u,v):material])
  }
  out.push(row)
 }
 return out
}
const section=t=>shape(t,[.928,1.013,1.021,.947,.94,.958,.98,.963,.87]);
const shoulder=t=>shape(t,[.866,.958,1.003,.96,.95,.924,.902,.823,.675]);
const front=(u,v)=>[u*shape(v,[.893,.959,.97,.962,.955,.963,.952,.939,.922]),.139+v*.739+.061*abs(u)**3*v,-shape(v,[2.16,2.135,2.149,2.18,2.188,2.162,2.122,2.135,2.095])+.24*u**4+.024*u*u];
const roof=(u,t)=>[u*shape(t,[.764,.761,.713,.679,.658,.65,.661,.69,.779]),shape(t,[.917,1.03,1.137,1.241,1.302,1.315,1.277,1.159,.892])-(.033+.117*sin(PI*t))*u**6,-1.85+3.04*t+.176*u**4*(1-2*t)];
// A deep nose closes the last loft station. A real front is necessary for
// tracking and reverse angles, especially when both axles leave the road.
function fascia(u,v){
 const a=abs(u),t=shape(v,[.836,.86,.861,.869,.87,.852,.767]);
 return [u*t,.139+v*(.518+.015*a**3),2.034+
  (1-.968*a**3)*shape(v,[.127,.143,.128,.111,.132,.092,.006])-.008*a**4]
}
let shells;
function sculpt(){
 const list=[];
 list.push(surface(32,20,(u,v)=>front(2*u-1,v),(u,v)=>v<.17?'rubber':v<.252?'grill':v>.654&&v<.82?'grill':'paint',true));
 for(const sd of [-1,1]){
  const body=(u,v)=>{
   const z=u*4.15-2.11,xx=section(u),y=shoulder(u),f=abs(z-1.29)<abs(z+1.31)?z-1.29:z+1.31;
   const base=.165+sqrt(max(0,.425**2-f*f))+(1-ease((abs(f)-.374)/.07))*.139;
   const a=shape(v,[.969,.953,.969,.993,1,.969,.875,.585,0]);
   return [sd*xx*a,shape(v,[base,base+.047,lerp(base,y,.41),lerp(base,y,.65),y-.115,y-.039,y,y-.017,y-.024]),z+(1-u)**16*.231*a**4]
  };
  list.push(surface(30,14,body,(u,v)=>v<.07?'rubber':'paint',sd>0));
  list.push(surface(22,5,(u,v)=>{
   const a=roof(sd,u);
   return [a[0]+sd*.125*v,lerp(a[1],.868,v),a[2]]
  },(u,v)=>u<.27||u>.94||u>.54&&u<.615||v>.94?'paint':'glass',sd<0))
 }
 list.push(surface(22,20,(u,v)=>roof(2*u-1,v),(u,v)=>abs(u-.5)>.432||v>.36&&v<.71||v<.021?'paint':'glass',true));
 list.push(surface(32,14,(u,v)=>fascia(u*2-1,v),(u,v)=>v<.14?'rubber':'paint'));
 // The windshield wraps back into the cowl right across the dash.
 for(const t of [1,0])list.push(surface(26,3,(u,v)=>{
  const p=roof(2*u-1,t);
  return [p[0],p[1]-.198*v,p[2]+(t?.045:-.033)*v]
 },'rubber',!t));
 return list
}
// The GT's filtered pitch lags the vertical motion. Near touchdown the
// tyres meet the road first. The chassis can then move inside the 39 mm
// arch clearance while the wheels stay planted. No simulation state or
// previous render is needed, including when a camera is sampled sparsely.
function gtSuspension(s,dive){
 const air=s.air||0,front=s.front||0,kick=s.kick||0;
 if(s.onRamp||s.era!==1)return null;
 const load=ease((max(abs(front),.12*kick)-.001)/.011);
 // Blend over the last tenth of a second of travel. The minimum reach
 // also covers short jumps whose nose or tail is already close to road.
 const contact=load*(1-ease(air/max(.5,.10*abs(s.vy||0))));
 if(!contact)return null;
 const pitch=front-.11*dive,roll=-.024*s.follow-.012*(s.drift||0)*s.steer;
 const stroke=.032-.017*kick;
 const lean=lerp(1,stroke/(stroke+1.31*abs(pitch)+abs(roll)),contact);
 // Leave 17 mm of the original 52 mm compression on the body. Its
 // exhaust follows the adjusted pose. Ground sparks retain the real kick.
 const body={...s,air:air+.035*kick*contact,front:pitch*lean+.11*dive,
  follow:s.follow*lean,steer:s.steer*lean};
 const axle=(x,z)=>air+(1-contact)*(z*pitch+x*roll-.052*kick);
 return {body,axle}
}
// Use the simulated yaw rate and 2.6 m wheelbase to turn the front axle.
// Near rest, ease into the held steering input. Reverse reverses yaw too.
function motorSteer(s){
 const v=(s.velocity??s.speed??0)/3.6;
 const command=.20*(s.steer||0);
 const rolling=atan(2.6*(s.turnRate||0)/(v||1));
 return clamp(lerp(command,rolling,ease((abs(v)-1)/4)),-.20,.20)
}
function player(s,axleHeight){
 const theta=Night.slip,sx=sin(theta),cz=cos(theta),tilt=grade(at)-Night.dive*.11+(s.front||0);
 const roll=-.024*s.follow-.012*(s.drift||0)*s.steer;
 const car=(x,y,z)=>P(hero[0]+x*cz+z*sx,hero[1]+y+z*tilt+x*roll-.052*(s.kick||0),at+z*cz-x*sx);
 const tyre=axleHeight?(x,y,z)=>P(hero[0]+x*cz+z*sx,axleHeight(x,z)+y,at+z*cz-x*sx):car;
 if(Night.shot&&Night.measure){
  // Actual model-space wheel hubs, roof and deck. Capture even occluded
  // points so a change in viewpoint cannot silently drop a landmark.
  const points=[[-1,.36,-1.31],[1,.36,-1.31],[-.962,.36,1.29],[.962,.36,1.29],
   [0,1.33,-.13],[0,.67,2.09],[0,.78,-2.18]].map((p,i)=>{
    const v=(i<4?tyre:car)(...p),[u,y]=screen(v);return [u/w,y/h,v[2]]
   });
  Night.measure({points,width:w,height:h})
 }
 const pos=diff(cam,hero),eye=[pos[0]*cz-pos[2]*sx,pos[1],pos[2]*cz+pos[0]*sx];
 // Keep the same roadster on a tripod or on the Montréal director rig.
 // Existing matched-grid cuts use the original coupé landmark set.
 if(Night.roadster&&s.free&&s.era===1&&!s.lastLight&&(!Night.shot||s.land.harbour&&!Night.shot.matchGrid)&&typeof Roadster!=='undefined'){
  // A parked car can reuse projected geometry only while its complete
  // camera, district bend and suspension transforms remain identical.
  const m=scene.bends;
  const pose=s.parked&&!axleHeight?[...cam,cs,sn,cp,sp,co,si,hero[0],hero[1],at,sx,cz,tilt,roll,s.kick||0,
   m,m?.x0,m?.z0,m?.lift]:null;
  const raster={w,h,cx,cy,F,near,tri,pose,depth,parkedPrefix:scene?.parked&&parkedPrefix};
  if(Roadster.draw(s,{car,tyre,eye,mesh,vert,beam,spark,cached,buf,scene,skyline,F,steer:motorSteer(s),raster}))return
 }
 const lights=[];
 const harbourPlate=scene?null:tex.watson?.[3];
 const reflected=atan2(470*Miami.metres-origin.y,417*Miami.metres-origin.x)-heading(at)-theta;
 const sky=scene?.vehicleSky,street=sky?theta+sky.bearing*sky.extent:0;
 const metres=s.free&&Number.isFinite(s.tyreTravel)?s.tyreTravel:at;
 const passage=.5+.5*cos(.173*metres);
 let ambient=.227;
 if(scene&&!scene.night){
  const a=canopy(s.tire||0,at)*(1-gallery(at)),sun=scene.sun;
  ambient=.62+.34*a;
  const key=sky?sky.sunDir-theta:atan((scene.light-.5)*127/51);
  const height=sky?1/max(1.15,hypot(scene.castX??0,scene.castZ??0)):.47;
  lights.push({p:[57*sin(key),57*height,57*cos(key)],color:mul(sun,.82),f:.38+.5*a});
  lights.push({p:[-9,14,-22],color:[.72,.81,1.0],f:.22+.05*a})
 }else if(scene?.grid){
  // Actual street lamps are already in camera space. Subtract the hero
  // and undo the camera basis, retaining local road bends and elevation.
  const origin=P(...hero.slice(0,3));
  const azimuth=yaw-theta,ss=sin(azimuth),cc=cos(azimuth);
  ambient=.43;
  for(const [lamp] of scene.lampReflections||[]){
   const x=lamp[0]-origin[0],y=lamp[1]-origin[1],d=lamp[2]-origin[2];
   const r=x*x+y*y+d*d;
   if(r>529)continue;
   const m=x*co-y*si,n=x*si+y*co,t=d*cp-n*sp;
   const p=[m*cc+t*ss,n*cp+d*sp,t*cc-m*ss],f=ease((529-r)/329)/(1+.014*r);
   lights.push({p,color:[1,.834,.62],f});
   ambient+=.13*f
  }
  lights.push({p:[-9,11,7],color:[.59,.74,1],f:.37})
 }else for(let i=-1;i<=1;i++){
  const j=round(at/24)+i,d=j*24-at,x=(j%2?1:-1)*(onRamp(j*24)?.53:4.27)-hero[3],f=lampPower(j*24)/(1+.024*d*d+.011*x*x);
  lights.push({p:[x,7.8,d],color:sodium(j*24)?[1,.654,.361]:[.75,.877,1],f});
  ambient+=f*.56
 }
 const underpass=scene?gallery(at):0;
 if(underpass){
  const lamp=3-mod(at-scene.start,6);
  for(const side of [-1,1])lights.push({p:[4.1*side,6.3,lamp],color:scene.future?[.45,.85,1]:[1,.84,.6],f:underpass*.43})
 }
 // Integrate moving illumination in vehicle space. The contour and
 // every point of bodywork remain at the current shutter position.
 // Hold the visual brake lamp through brief pulses of assisted
 // braking. The motor, brake command and recorded controls remain live.
 let stop=s.braking?1:0;
 if(filmMode&&scene?.grid&&!photoMode&&!Night.shot?.matchGrid){
  const m=cineMount;
  if(m.reset)m.lastStop=-1;
  if(s.braking)m.lastStop=time;
  stop=1-ease((time-(m.lastStop??-1)-.073)/.108)
 }
 const glossDrive=filmMode&&scene?.grid&&(scene.night||filmShutter())&&!photoMode&&s.speed>18;
 const dt=glossDrive?cineMount.dt:0;
 const decay=dt>0&&dt<.14?exp(-dt*11):0;
 function coat(o){
  const p=o[0],n=o[1],mt=o[2];
  const ex=eye[0]-p[0],ey=eye[1]-p[1],ez=eye[2]-p[2];
  const es=1/(hypot(ex,ey,ez)||1),ex0=ex*es,ey0=ey*es,ez0=ez*es;
  const k=n[0]*ex0+n[1]*ey0+n[2]*ez0,two=2*k;
  const rx=n[0]*two-ex0,ry=n[1]*two-ey0,rz=n[2]*two-ez0;
  const glass=mt==='glass',black=mt==='rubber'||mt==='grill',silver=mt==='alloy';
  const top=clamp(n[1]+.16,0,1),rim=(1-abs(k))**3;
  let shade=black?6:glass?9:(silver?90:57)*(.52+.64*top)*ambient;
  let r=shade*.93,g=shade,b=shade*1.14+3;
  const reflection=(.26+.74*rim)*(black?.086:glass?.92:1.18);
  // Each reflection ray uses the street's panorama projection. The
  // complete ring and the folded single plate have different seams.
  const heading=atan2(rx,rz),bearing=heading+street;
  const u=sky?(sky.ring?mod(bearing/tau,1):1-abs(mod(bearing/sky.extent,2)-1)):
   mod(.46+heading*.292+(scene?.16*sin(scene.azimuth):at*.00063),1);
  const v=clamp(seaLine/skyline.h-.94*ry,0,1);
  const sample=skyline.data[floor(v*(skyline.h-1))*skyline.w+floor(u*(skyline.w-1))];
  const ribbon=max(0,1-abs(ry-.095)/.109);
  const stripe=ribbon*ribbon*(.33+.67*sin(rx*11+metres*.059)**2)*66*(.23+ambient);
  const fade=reflection*(ry<0?.31:1)*(scene&&!scene.night?.82:1);
  r+=fade*((sample&255)*.76+stripe);g+=fade*((sample>>8&255)*.82+stripe);b+=fade*((sample>>16&255)+stripe);
  if(underpass&&!black&&ry>.05){
   const scale=(6.31-p[1])/ry;
   const x=abs(p[0]+rx*scale),z=at-scene.start+p[2]+rz*scale;
   const stripe=underpass*max(0,1-abs(mod(z,6)-3)*.39)/(1+(x-4.1)**2*2.86);
   const top=1-.59*underpass,warm=scene.future?58:151;
   r=r*top+stripe*warm;g=g*top+stripe*117;b=b*top+stripe*(scene.future?172:73)
  }
  if(filmMode&&glass){
   const tint=clamp(.21+.81*rim,0,1);
   const d=clamp(1-abs(.21-ry)*.97,0,1)*tint;
   r+=d*(sample&255)*.74;g+=d*(sample>>8&255)*.84;b+=d*(sample>>16&255);
  }
  if(harbourPlate&&!black&&ry>-.04&&ry<.53){
   const az=atan2(rx,rz)-reflected;
   const u0=mod(az+PI,tau)-PI;
   if(abs(u0)<.63){
    const y=clamp(.82-ry*1.84,0,.998),q=harbourPlate;
    const pix=q.data[floor(y*q.h)*q.w+floor((.5+u0*.79)*q.w)];
    const k0=reflection*(pix>>>24)/255*(glass?.97:.81);
    r+=k0*(pix&255);g+=k0*(pix>>8&255);b+=k0*(pix>>16&255)
   }
  }
  for(const lamp of lights){
   const lx0=lamp.p[0]-p[0],ly0=lamp.p[1]-p[1],lz0=lamp.p[2]-p[2];
   const scale=1/(hypot(lx0,ly0,lz0)||1),lx=lx0*scale,ly=ly0*scale,lz=lz0*scale;
   const diffuse=max(0,lx*n[0]+ly*n[1]+lz*n[2]),glint=max(0,lx*rx+ly*ry+lz*rz);
   const sp=glint**29;
   const lacquer=filmMode&&!black?varnish(k,diffuse,ex0*lx+ey0*ly+ez0*lz,glass,silver):0;
   const energy=(diffuse*(black?3:glass?5:83)+sp*(black?7:66)+sp**6*(black?13:filmMode?169:667)+lacquer*156)*lamp.f;
   r+=lamp.color[0]*energy;g+=lamp.color[1]*energy;b+=lamp.color[2]*energy
  }
  // Approximate the reflection of a lit shopfront in each body normal.
  if(scene?scene.night&&scene.urban:!bridge(at)||onRamp(at)){
   const sd=rx<0?-1:1,len=(sd*13-p[0]-hero[3])/(rx||.001);
   if(len>0&&len<63){
    const t=at+rz*len,sy=p[1]+ry*len;
    if(sy>0&&sy<14){
     const m=towerMaterial(mod(floor(t/24)+sd,4))[4];
     const px=m.data[min(m.h-1,floor((1-sy/14)*m.h))*m.w+floor(fract(t/24)*m.w)];
     const strength=reflection*.62;
     r+=strength*(px&255);g+=strength*((px>>8)&255);b+=strength*((px>>>16)&255)
    }
   }
  }
  if(p[2]<-1.78){
   const a=abs(p[1]-.693-.056*p[0]**4);
   const plate=1/(1+49*p[0]**2+265*(p[1]-.44)**2);
   r+=plate*17;g+=plate*28;b+=plate*37;
   r+=max(0,1-a*5.6)**3*(86+83*stop)
  }
  if(!glass&&!black){
   // Cool rim, rear valance occlusion and a narrow highlight on the deck.
   const rimline=21*rim*max(.1,top)+max(0,1-abs(p[1]-.88)*27)*max(0,-p[2]-1)*39*ambient;
   r+=rimline*.69;g+=rimline*.82;b+=rimline;
   if(p[2]<-1.61&&p[1]>.76&&p[1]<.97){
    const shade=.83+.17*abs(p[0]);r*=shade;g*=shade;b*=shade
   }
  }
  if(glass){
   // Project a shallow pair of headrests through the tinted glass. Their
   // silhouette changes with the viewpoint rather than sliding with the pane.
   const across=abs(ex0)>abs(ez0);
   const distance=across?(p[0]-Math.sign(ex0)*.36)/ex0:(p[2]+.23)/(ez0||1);
   if(distance>0&&distance<2.87){
    const offset=across?abs(p[2]-ez0*distance+.23):abs(abs(p[0]-ex0*distance)-.36);
    const height=p[1]-ey0*distance;
    const block=(1-ease((offset-.112)/.075))*(1-ease((height-1.06)/.059))*ease((height-.71)/.14);
    const seat=block*.46*(1-rim);
    r=lerp(r,14,seat);g=lerp(g,18,seat);b=lerp(b,27,seat)
   }
   const edge=28*max(0,1-abs(ry-.28)*4)**3*(.73+.27*cos(p[0]*5+metres*.1));
   r+=edge*.72;g+=edge*.85;b+=edge
  }
  if(p[1]<.34){r*=.69;g*=.69;b*=.69}
  if(s.free&&mt==='paint'){
   // Tinted base under a neutral clear coat. The strong break under the
   // beltline reflects the darker ground below the sky-facing shoulder.
   const v=.31*r+.54*g+.15*b,shine=ease((v-112)/130);
   const up=max(0,n[1]),side=abs(n[0]),mid=p[1]-.57;
   const sill=(1-ease((mid+.21)/.25))*side;
   const sweep=max(0,1-abs(ry-.072)/.139)*(.72+.28*passage);
   const flank=max(0,1-abs(mid-.14-.06*p[2])/.12)*side;
   const gloss=clamp(.084+.89*shine+rim*.16+.094*flank,.09,.97);
   const spec=(flank*17+sweep*31+rim*22)*(.57+.43*ambient);
   const red=21+v*(1.41+.46*up+.13*side)-sill*9;
   r=lerp(red,r,gloss*.82)+spec;
   g=lerp(4+.132*v,g,gloss)+spec*.91;
   b=lerp(11+.141*v,b,gloss)+spec*.86;
   // Keep colour roll-off on bright shoulder and roof highlights.
   if(r>214)r=214+(r-214)/(1+(r-214)/41);
   if(g>206)g=206+(g-206)/(1+(g-206)/49);
   if(b>206)b=206+(b-206)/(1+(b-206)/49)
  }
  if(glossDrive&&!black){
   const q=o[3]||(o[3]=[0,0,0,-1]);
   if(decay&&abs(time-q[3]-dt)<.00001){
    r+=decay*(q[0]-r);g+=decay*(q[1]-g);b+=decay*(q[2]-b)
   }
   q[0]=r;q[1]=g;q[2]=b;q[3]=time
  }
  return vert(car(p[0],p[1],p[2]),[r,g,b])
 }
 if(!shells)shells=sculpt();
 // A director can pan away from the car. Keep vertices in eye space until
 // clipping when the shell's bounding sphere intersects the near plane.
 const clipShell=car(0,.71,0)[2]<near+3.6;
 for(let k=0;k<shells.length;k++){
  // In chase view the opposite flank sits behind the solid bodywork.
  if((k===2&&eye[0]>.55)||(k===4&&eye[0]<-.55))continue;
  if(k===6&&eye[2]<-2.2&&abs(eye[0])<1.6)continue;
  const surface=shells[k];
  let prev;
  for(let row of surface){
   if(clipShell){
    const v=row.map(coat);
    if(prev)for(let i=1;i<row.length;i++){
     if(max(prev[i-1][2],prev[i][2],v[i][2],v[i-1][2])<near)continue;
     mesh([prev[i-1].slice(),prev[i].slice(),v[i].slice(),v[i-1].slice()])
    }
    prev=v;continue
   }
   // Normal drive. Project each shared vertex only once.
   let v=row.map(o=>{
    const pt=coat(o),f=1/pt[2];
    pt[0]=cx+pt[0]*f*F;pt[1]=cy-pt[1]*f*F;pt[2]=f;
    return pt
   });
   if(prev)for(let i=1;i<row.length;i++){
    tri(prev[i-1],prev[i],v[i],null,false);
    tri(prev[i-1],v[i],v[i-1],null,false)
   }
   prev=v
  }
 }
 const bar=(a,b,width,color)=>beam(car(...a),car(...b),width,color);
 const steel=mul([125,139,166],ambient),black=[8,9,14],red=[255,42,20],white=[255,235,207];
 const panel=(a,b,c,d,color)=>face(car(...a),car(...b),car(...c),car(...d),color);
 // The keyline and lamp pods use the same local coordinates as the nose.
 // Lens, grill and side markers are real surfaces, with highlights at separate depths.
 if(eye[2]>-2||abs(eye[0])>1.6){
  const lit=scene&&!scene.night?[243,245,246]:[255,248,228],iridium=mul(steel,.81);
  const on=(u,v,d=.009)=>{const a=fascia(u,v);a[2]+=d;return a};
  const over=(a,b,lo,hi,d,c)=>panel(on(a,lo,d),on(b,lo,d),on(b,hi,d),on(a,hi,d),c);
  const under=[7,8,13],grill=[10,13,19];
  for(let i=-20;i<20;i++){
   const a=i/20,b=(i+1)/20;
   const lip=(v,n)=>[v*(.878+n*.012),.11+.018*n+.017*v**4,2.242-.19*v**4-.17*n];
   panel(lip(a,0),lip(b,0),lip(b,1),lip(a,1),under);
   bar(lip(a,0),lip(b,0),.018,mul(steel,.58));
   over(a,b,0,.142,.01,under);
   if(i>=-11&&i<11){
    const path=(u,v,d)=>on(u*(1-.225*v),.12+.47*v,d);
    panel(path(a,0,.016),path(b,0,.016),path(b,1,.016),path(a,1,.016),grill);
    bar(path(a,1,.022),path(b,1,.022),.014,iridium);
    for(let n=1;n<5;n++)bar(path(a,n/5,.021),path(b,n/5,.021),.007,mul(steel,.33));
    if(i%2===0)bar(path(a,.08,.026),path(a,.96,.026),.008,[18,20,28])
   }
  }
  for(const side of [-1,1]){
   const pod=(x,y,d)=>on(side*(.412+.55*x),.622+.13*x+y*(.223-.08*x),d);
   const vent=(x,y,d)=>on(side*(.62+.297*x-.048*y),.134+.39*y+.046*x,d);
   for(let i=0;i<10;i++){
    const u=i*.1,v=u+.1;
    const point=(x,y,z)=>pod(x,y,z);
    panel(point(u,-.02,.015),point(v,-.02,.015),point(v,1,.015),point(u,1,.015),[9,13,24]);
    bar(point(u,1,.023),point(v,1,.023),.012,iridium);
    bar(point(u,.82,.025),point(v,.82,.025),.018,lit);
    bar(point(u,.13,.019),point(v,.13,.019),.007,[123,146,172]);
    if(i===9)bar(point(v,.84,.024),point(v,.16,.024),.02,[255,151,72]);
    if(i===2||i===5||i===7){
     bar(point(u,.42,.024),point(v+.029,.42,.024),.031,[179,206,226]);
     bar(point(u,.42,.03),point(v,.42,.03),.017,lit)
    }
    panel(vent(u,0,.02),vent(v,0,.02),vent(v,1,.02),vent(u,1,.02),grill);
    for(const f of [.25,.54,.83])bar(vent(u,f,.03),vent(v,f,.03),.017,mul(steel,.54));
   }
   bar(vent(0,.95,.023),vent(0,.03,.023),.023,iridium);
   bar(pod(.01,.82,.025),pod(.13,.2,.025),.021,lit);
   if(eye[2]>2.1)spark(car(...pod(.53,.53,.06)),scene&&!scene.night?.28:.72,'white',scene&&!scene.night?.29:.85,1.23);
   // Shadow lines beneath hood, sills and side glass. Flush door pulls.
   bar([side*.94,.2,-.81],[side*.923,.196,.822],.074,under);
   bar([side*.956,.19,-.825],[side*.94,.19,.822],.011,iridium);
   bar([side*.943,.78,-.618],[side*.953,.78,-.387],.026,[32,22,31]);
   bar([side*.953,.788,-.618],[side*.959,.788,-.405],.009,iridium);
   const crease=[[-.8,.857,.938],[-.754,.76,.958],[-.682,.602,.955],[-.614,.302,.932],[.694,.309,.944],[.79,.77,.985]];
   const edge=([z,y,x])=>[side*x,y,z];
   for(let i=1;i<crease.length;i++)bar(edge(crease[i-1]),edge(crease[i]),.009,[39,17,26]);
   for(let i=0;i<20;i++){
    const sill=t=>{const p=roof(side,t);return [p[0]+side*.129,.881,p[2]]};
    bar(sill(i/20),sill((i+1)/20),.014,mul(steel,.72))
   }
   bar([side*.96,.412,.724],[side*.976,.693,.525],.053,under);
   bar([side*.971,.685,.525],[side*.963,.686,.73],.024,under);
   bar([side*.916,.687,1.765],[side*.913,.679,1.844],.017,[241,126,53])
  }
  const blaze=(x,v)=>on(x,v,.019);
  bar(blaze(-.066,.772),blaze(0,.709),.024,steel);bar(blaze(.066,.772),blaze(0,.709),.024,steel);
  bar(blaze(-.04,.817),blaze(.04,.817),.018,iridium)
 }
 // Wheel wells and the outer lip mate with the curved side panels.
 if(eye[2]>-1.9||abs(eye[0])>1.6){
  for(const side of [-1,1]){
   for(let i=0;i<12;i++){
    const u=i/12,v=(i+1)/12;
    const corner=a=>[side*.841,.145+.518*a,2.016];
    panel(fascia(side,u),fascia(side,v),corner(v),corner(u),[87,15,22])
   }
   panel([side*.835,.165,2.031],[side*.843,.65,2.031],[side*.69,.65,2.031],[side*.69,.165,2.031],[86,17,23]);
   for(const z of [1.29,-1.31]){
    const well=(n,d)=>[side*d,.328+.429*sin(n*PI/20),z+.445*cos(n*PI/20)];
    for(let i=0;i<20;i++)panel(well(i,.94),well(i+1,.94),well(i+1,.568),well(i,.568),[13,12,17]);
    panel([side*.603,.135,z-.449],[side*.603,.641,z-.45],[side*.603,.641,z+.45],[side*.603,.135,z+.449],[13,12,17])
   }
  }
 }
 // A continuous dark floor keeps the chassis solid on a jump.
 panel([-.781,.155,-2.05],[.781,.155,-2.05],[.777,.155,2.091],[-.777,.155,2.091],[11,11,15]);
 // The diffuser slopes inward, exposing the rear tread. Its top edge picks
 // up passing lights while the recessed underside stays in contact shadow.
 for(let i=-16;i<16;i++){
  const trim=(j,t)=>{const u=j/16;return [u*(.848+.089*t),.102+.121*abs(u)**4+.173*t,-2.126-.055*t+.246*u**4]};
  panel(trim(i,0),trim(i+1,0),trim(i+1,1),trim(i,1),[10,11,16]);
  bar(trim(i,0),trim(i+1,0),.019,mul(steel,.37));
  bar(trim(i,1),trim(i+1,1),.014,mul(steel,.64));
 }
 for(let i=-13;i<13;i++){
  const silhouette=j=>{const p=front(j/14,.44);return [p[0],p[1]+.062,p[2]-.014]};
  bar(silhouette(i),silhouette(i+1),.009,mul(steel,.66));
 }
 if(!filmMode)for(let j=0;j<7;j++){
  const line=u=>{const a=roof(u,.051+j*.038);a[1]+=.005;return a};
  for(let x=-6;x<6;x++)bar(line(x*.13),line((x+1)*.13),.004,[26,29,36])
 }
 for(let sd of [-1,1]){
  for(let z of [-1.31,1.29]){
   if(z>0&&eye[2]<-1.6&&(abs(eye[0])<1.36||eye[0]*sd<-.45))continue;
   const x=sd*(z<0?1:.962),center=tyre(x,.36,z);
   const angle=z>0?motorSteer(s):0,pc=cos(angle),ps=sin(angle);
   const wheel=(a,r,b=0)=>tyre(x+sd*b*pc+cos(a)*r*ps,.36+sin(a)*r,z+cos(a)*r*pc-sd*b*ps);
   const display=sd*eye[0]>.14||eye[2]>-1.6;
   const travel=s.free&&Number.isFinite(s.tyreTravel)?s.tyreTravel:at;
   const blur=ease((s.speed-7)/64);
   const axle=wheel(0,0,.039),hot=scene?.night?.72:.93;
   const rotor=mul([81,86,94],ambient*.86+.13);
   const axleSheen=clamp(.41+.66*ambient,.49,1.08);
   for(let j=0;j<24;j++){
    const a=tau*j/24,b=a+tau/24,m=(a+b)*.5;
    const t=Math.pow(.5+.5*sin(m+.45*sd),3);
    const rim=mul([163,176,197],axleSheen*(.47+.76*t));
    const rubber=mul([22,23,29],hot*(.64+.54*t));
    face(wheel(a,.358),wheel(b,.358),wheel(b,.358,-.294),wheel(a,.358,-.294),rubber);
    if(z<0&&cos(a)<-.15){
     for(const n of [-.22,-.145,-.072])beam(wheel(a,.359,n),wheel(b,.359,n),.009,[6,6,8])
    }
    face(wheel(a,.355),wheel(b,.355),wheel(b,.257,.012),wheel(a,.257,.012),mul(rubber,1.32));
    face(wheel(a,.257,.012),wheel(b,.257,.012),center,center,[22,24,32]);
    beam(wheel(a,.261,.02),wheel(b,.261,.02),.020,rim);
    if(display){
     const disc=mul(rotor,.81+.22*sin(m)+.21*cos(2*m+.22));
     face(wheel(a,.219,.012),wheel(b,.219,.012),wheel(b,.092,.026),wheel(a,.092,.026),disc);
     beam(wheel(a,.171,.016),wheel(b,.171,.016),.005,mul(steel,.68));
     if(j>=9&&j<=13)face(wheel(a,.216,.024),wheel(b,.216,.024),wheel(b,.156,.025),wheel(a,.156,.025),[184,47,20]);
     face(wheel(a,.081,.042),wheel(b,.081,.042),axle,axle,[36,40,51]);
     beam(wheel(a,.079,.044),wheel(b,.079,.044),.009,rim);
     beam(wheel(a,.03,.046),wheel(b,.03,.046),.006,mul(rim,.83));
     if(j%4===0&&blur<.87){
      const bolt=a-travel/.358;
      beam(wheel(bolt,.046,.047),wheel(bolt,.061,.047),.012*(1-blur),rim)
     }
     if(blur>.01){
      // At speed the polished rim sweeps a stationary annular highlight.
      // Preserve the fixed brake caliper underneath the spinning spokes.
      const groove=mul(rim,.43*blur+.15);
      beam(wheel(a,.232,.031),wheel(b,.232,.031),.037*blur,groove);
      beam(wheel(a,.113,.031),wheel(b,.113,.031),.018*blur,mul(rim,.43))
     }
    }
   }
   // A phase-locked wheel can appear frozen at road speed. Sweep the
   // spokes over a wider arc as they accelerate and lower their contrast.
   // Texture RGB multiplies the display-space tint, so use unit channels.
   const spokeAlpha=(round(255-207*blur)<<24)|0x010101;
   const shutter=[{w:1,h:1,data:[spokeAlpha]}];
   function spoke(a,bend,inner,outer,tint){
    const tip=(a,r,h)=>vert(wheel(a,r,h),tint);
    mesh([tip(a-inner,.075,.035),tip(a+inner,.075,.035),
     tip(a+bend+outer,.242,.034),tip(a+bend-outer,.242,.034)],shutter,true)
   }
   for(let i=0;i<10;i++){
    const a=i*tau/10-travel/.358;
    const shade=axleSheen*(1+.26*sin(a+.45*sd));
    const polished=mul([155,162,177],shade*(1-.44*blur));
    spoke(a,.23,.195+.09*blur,.058+.113*blur,polished);
    spoke(a,.54,.084+.054*blur,.028+.116*blur,mul(polished,.78))
   }
  }
  // Thin rubber seals follow the actual window surface. A satin B pillar
  // separates the opening from the fixed quarter glass.
  if(sd*eye[0]>.21){
   const pane=(u,v)=>{
    const q=roof(sd,u);
    return [q[0]+sd*(.013+.125*v),lerp(q[1],.868,v),q[2]]
   };
   for(let k=0;k<19;k++){
    const a=.234+k*.037,b=a+.037;
    bar(pane(a,.065),pane(b,.065),.015,[32,27,34]);
    bar(pane(a,.776),pane(b,.776),.015,mul(steel,.59))
   }
   panel(pane(.537,.07),pane(.611,.07),pane(.611,.816),pane(.537,.816),[23,24,33]);
   bar(pane(.611,.09),pane(.611,.811),.009,mul(steel,.52))
  }
  // Tapered mirror housing and recessed glass. A crosswise line
  // becomes a pinprick at exactly ninety degrees to the flank.
  bar([sd*.79,.918,.58],[sd*1.065,1.01,.483],.044,black);
  const mirror=(a,k)=>{
   const x=cos(a),y=sin(a);
   return [sd*(1.069+.128*x*(1-k*.75)),1.041+.047*y*(1-k*.7)+.012*x,.391+.163*k+.026*x]
  };
  for(let n=0;n<12;n++){
   const a=tau*n/12,b=tau*(n+1)/12;
   const A=mirror(a,0),B=mirror(b,0);
   panel(A,B,mirror(b,1),mirror(a,1),n<6?mul([173,26,27],.36+ambient*.72):black);
   panel(A,B,[sd*1.069,1.04,.392],[sd*1.069,1.04,.392],mul(steel,.68));
   bar(A,B,.011,[13,14,21]);
   if(n<6)bar(mirror(a,.39),mirror(b,.39),.009,mul(steel,.91))
  }
  bar([sd*1.037,1.031,.553],[sd*1.101,1.045,.558],.025,black);
  // Leave a thin bright line on the sill as the sun skims the door.
  bar([sd*.946,.244,-.792],[sd*.948,.241,.741],.009,mul([255,173,92],ambient));
  bar([sd*.597,.842,-1.67],[sd*.592,1.107,-1.926],.054,[17,18,24]);
  bar([sd*.784,.24,-.808],[sd*.956,.202,.84],.053,black);
  // Keep the aft vents seated on the bumper at oblique camera angles.
  for(let i=0;i<3;i++){
   const vent=u=>{
    const p=front(sd*u,.36+i*.057+.19*(u-.76));
    p[2]-=.008;return p
   };
   for(let j=0;j<3;j++)bar(vent(.76+.051*j),vent(.811+.051*j),.019,black)
  }
  // Floating aerofoil, dual stanchions and highlighted end plates.
  bar([sd*.58,.878,-1.764],[sd*.59,1.101,-1.975],.045,black);
  bar([sd*.59,.919,-1.66],[sd*.59,1.104,-1.95],.034,[45,46,53]);
  const fin=[[sd*.956,1.056,-1.8],[sd*.956,1.176,-1.883],[sd*.956,1.19,-2.164],[sd*.956,1.072,-2.134]];
  panel(...fin,[21,22,31]);
  bar(fin[1],fin[2],.016,mul(steel,.7));bar(fin[2],fin[3],.014,[102,36,42]);
  for(let i=0;i<4;i++)bar([sd*(.18+i*.07),.113,-2.18],[sd*(.18+i*.07),.24,-2.146],.021,[26,27,36]);
  if(s.boost>.16){
   const r=(.14+.069*sin(time*58))*s.boost;
   spark(car(sd*.613,.26,-2.28),r*2.35,'blue',s.boost*.91);
   bar([sd*.613,.26,-2.25],[sd*.612,.238,-2.25-r*2.06],r*.41,[134,198,255])
  }
  const exhaust=(u,t,depth=0)=>car(sd*.613+t*cos(u),.257+.72*t*sin(u),-2.219+depth);
  for(let i=0;i<22;i++){
   const a=i*tau/22,b=(i+1)*tau/22;
   face(exhaust(a,.098),exhaust(b,.098),exhaust(b,.107,.231),exhaust(a,.107,.231),mul(steel,.34+.13*sin(a)));
   face(exhaust(a,.098),exhaust(b,.098),exhaust(b,0),exhaust(a,0),[3,3,6]);beam(exhaust(a,.098),exhaust(b,.098),.019,mul(steel,.63+.34*sin(a)))
  }
 }
 for(let j=-15;j<15;j++){
  const xy=(i,f)=>[.956*i/15,1.088+.033*(i/15)**4+f*.041,-1.803-f*.301+.064*(i/15)**4];
  panel(xy(j,0),xy(j+1,0),xy(j+1,1),xy(j,1),mul(steel,.41));
  bar(xy(j,1),xy(j+1,1),.037,[22,23,31]);bar(xy(j,0),xy(j+1,0),.014,steel);
  bar(xy(j,1.043),xy(j+1,1.043),.010,mul(steel,.72))
 }
 // Continuous curved light bar, light pipes, vents and a recessed plate.
 for(let j=-24;j<24;j++){
  const tail=(i,y)=>{
   let p=front(i/24,.733);p[1]+=y;p[2]-=.06;return p
  };
  for(const [y,d,c,offset] of [[0,.079,[49,7,11],0],[0,.034,red,-.006],
   [.003,.014+.015*stop,[255,111+82*stop,71+64*stop],-.013],[.087,.009,black,0]]){
   const light=(i,u)=>{const t=tail(i,u);t[2]+=offset;return t};
   panel(light(j,y-d/2),light(j+1,y-d/2),light(j+1,y+d/2),light(j,y+d/2),c)
  }
  if(j%4===0||abs(j)>18)spark(car(...tail(j,0)),.242+.114*stop,'red',(.133+.145*stop)*ease((1.92-eye[2])/3.7),abs(j)>18?1.34:0)
 }
 if(stop>.01)bar([-.36,1.206,-.815],[.36,1.206,-.815],.044*stop,red);
 panel([-.284,.552,-2.205],[.284,.552,-2.205],[.251,.286,-2.199],[-.251,.286,-2.199],[15,17,28]);
 map(car(-.191,.502,-2.214),car(.191,.502,-2.214),car(.19,.335,-2.213),car(-.19,.335,-2.213),tex.tag,rgb(.832,.863,.91));
 spark(car(0,.507,-2.224),.28,'white',.28);
 bar([-.051,.585,-2.211],[0,.562,-2.214],.013,steel);bar([0,.562,-2.214],[.051,.585,-2.211],.013,steel);
 for(let j=0;j<5;j++){
  let z=-1.779+j*.058,y=.956+j*.019;
  bar([-.554,y,z],[.554,y,z],.033,black)
 }
}
function shadow(z,x,orientation=0){
 const a=sin(orientation),b=cos(orientation);
 const q=(u,t)=>track(x+u*b+t*a,.039,z+t*b-u*a);
 motorGround({era:scene?.era??1},q)
}
function traffic(s){
 function auto(z,x,key,incoming){
  if(z<at-8||z>at+302)return;
  const near=z-at<49,close=z-at<22;
  const t=atan((flank(z+1,x)-flank(z-1,x))*.5),u0=flank(z,x),v0=roadY(z)+descent(z),s=sin(t),c=cos(t),e=grade(z)+.5*(descent(z+1)-descent(z-1));
  const p=(u,v,d)=>worldPoint(u0+c*u+s*d,v0+v+e*d,z,d*c-u*s),h=1.29+.29*rand(key+2);
  const l=lightAt(x,z),base=[[93,117,142],[172,165,157],[136,29,28],[46,52,62],[188,185,166]][mod(key,5)];
  const paint=base.map((v,i)=>v*min(l[i],1.28)+5);
  const sections=[
   [.71,.16,.838],[.89,.23,.928],[.947,.482,1],[.923,.801,1.02],[.873,.89,.95],[.721,h,.76],[.675,h+.042,.94]
  ];
  const back=incoming?[-1.986,-2.04,-2.11,-2.068,-1.63,-.49,-.213]:[-1.94,-2.038,-2.069,-2.056,-1.81,-.806,-.447];
  const front=incoming?[1.92,2,2.098,1.97,1.68,.87,.57]:[1.911,2.061,2.11,2.05,1.52,.53,.29];
  const rings=sections.map(([r,y],j)=>{
   const a=back[j],b=front[j],v=j===5?.09:.045;
   return [p(-r*.74,y,a),p(r*.74,y,a),p(r*.95,y,a+v),p(r,y,a+.25),p(r,y,b-.26),p(r*.92,y,b+.003),p(-r*.92,y,b+.003),p(-r,y,b-.26),p(-r,y,a+.25),p(-r*.95,y,a+v)]
  });
  for(let j=0;j<6;j++){
   const a=rings[j],b=rings[j+1],k=[.22,.53,.66,1.01,.55,1.13][j];
   for(let i=0;i<10;i++){
    const glass=j===4&&(i===0||i===3||i===7||i===5),u=(i+1)%10;
    const color=glass?[20,29,46]:mul(paint,k*[1,1,.82,.63,.51,.52,.54,.68,.78,.92][i]);
    face(a[i],a[u],b[u],b[i],color)
   }
  }
  mesh(rings[6].map(pt=>vert(pt,mul(paint,1.11))));
  for(const sd of [-1,1]){
   let dx=sd*.897;
   const A=p(dx*.91,.734,-2.099),B=p(dx*.57,.734,-2.115);
   beam(A,B,near?.118:.17,incoming?[240,246,255]:[255,44,22]);
   spark(A,incoming?2.47:1.02,incoming?'white':'red',1.06,2.3);
   if(z-at<67&&z-at>2&&ramp(z)<.01){
    // Light thrown onto the pavement beside passing cars.
    const tail=incoming?5.8:3.45;
    const patch=(x,d)=>track(x,.031,z+d);
    const c=incoming?rgb(.5,.59,.73):rgb(.58,.08,.035);
    map(patch(x+sd*.7-.64,-1.98),patch(x+sd*.7+.64,-1.98),
        patch(x+sd*.7+.92,-1.98-tail),patch(x+sd*.7-.92,-1.98-tail),
        tex.wash,c,true)
   }
   if(near){
    beam(A,B,.037,incoming?[255,255,245]:[255,142,85]);
    beam(p(sd*.805,1,.479),p(sd*1.073,1.022,.414),.121,mul(paint,.64));
    beam(p(sd*.792,.885,.112),p(sd*.711,h,.121),.066,[10,11,22]);
    beam(p(sd*.885,.175,-1.59),p(sd*.882,.175,1.58),.066,[15,17,25]);
    for(let d of [-1.29,1.33]){
     const hub=p(dx,.334,d),n=close?14:8;
     const rim=(i,r=.334,v=0)=>p(sd*(.946-v),.334+r*sin(i*tau/n),d+r*cos(i*tau/n));
     for(let i=0;i<n;i++){
      face(rim(i),rim(i+1),rim(i+1,.334,.237),rim(i,.334,.237),[10,12,18]);
      face(rim(i),rim(i+1),hub,hub,[18,19,22]);
      if(close){
       face(rim(i,.217,-.014),rim(i+1,.217,-.014),rim(i,0,-.015),rim(i,0,-.015),i%2?[87,97,117]:[52,59,70]);
       beam(rim(i,.218,-.019),rim(i+1,.218,-.019),.016,[154,153,150])
      }
     }
    }
   }
  }
  if(near){
   if(ramp(z)<.04)shadow(z,x);
   beam(p(-.747,.267,-2.077),p(.747,.267,-2.077),.067,[10,15,28]);
   beam(p(-.835,.88,-1.825),p(.835,.88,-1.825),.023,mul(paint,1.18));
   for(const i of [-1,1]){
    beam(p(i*.725,.885,-1.79),p(i*.643,h-.015,-.55),.053,mul(paint,.8));
    beam(p(i*.847,.25,-1.91),p(i*.847,.42,-1.99),.035,[27,29,36])
   }
   if(incoming){
    beam(p(-.44,.547,-2.136),p(.44,.547,-2.136),.184,[15,18,21]);
    beam(p(-.44,.634,-2.147),p(.44,.634,-2.147),.026,[96,98,117])
   }else{
    beam(p(-.62,.775,-2.087),p(.62,.775,-2.087),.045,[48,19,27]);
    beam(p(-.52,.792,-2.11),p(.52,.792,-2.11),.011,[207,32,28]);
    for(let i of [-1,1])beam(p(.63*i,.197,-2.063),p(.49*i,.197,-2.063),.063,[59,65,78])
   }
  }
  if(!incoming)map(p(-.19,.57,-2.129),p(.19,.57,-2.129),p(.19,.4,-2.129),p(-.19,.4,-2.129),tex.tag)
 }
 let top=floor((at-s.stream-37)/carSpacing);
 for(let j=top;j<=top+3;j++)auto(carAt(s,j),j%2?-3.61:3.61,j,false);
 const a=at+time*20;
 for(let i=floor(a/67);i<=floor(a/67)+5;i++)auto(i*67-time*20,i%3?-8.48:-12.21,i,true)
}
// A short exposure. Reproject near scenery along the relative translation
// vector. Distant geometry and the tracked coupe stay sharp.
// The speed shutter covers straight-line travel. On a moving external
// camera, include the pan and the carriage itself. Measure the horizontal
// screen motion of the world behind the car, before shading the car.
// A row prefix sum covers all samples even during a very fast pan.
let rowExposure;
const reducedPan=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
function trackingLens(){return filmMode&&scene?.grid&&Night.shot?.matchGrid&&!photoMode&&!reducedPan?.matches}
function panExposure(s){
 const m=cineMount,prev=m.lens;
 const now=m.lens={yaw,x:cam[0],z:cam[2],F,cx,time};
 // Start cuts in focus. Never smear a jump in time or a reset lens.
 const live=prev&&!m.reset&&m.dt>0&&m.dt<=.1&&abs(time-prev.time-m.dt)<.0001&&
  abs(Arcade.wrap(yaw-prev.yaw))<=.145&&abs(F-prev.F)<=F*.08;
 const old=live?prev:now,angle=Arcade.wrap(yaw-old.yaw);
 const dx=cam[0]-old.x,dz=cam[2]-old.z;
 const across=F*(dx*cs-dz*sn),ahead=dx*sn+dz*cs;
 const pan=old.cx-cx+F*angle*cp,scale=(old.F-F)/F;
 if(!rowExposure||rowExposure.length<3*(max(w,h)+1))rowExposure=new Uint32Array(3*(max(w,h)+1));
 const a=rowExposure,q=1/F,limit=.052*w,aperture=.0088*w;
 const focal=hypot(cam[0]-s.x,cam[1]-(Night.shot.aim?.[1]??.74)-(s.air||0)*(Night.shot.rise??1),cam[2]-s.nz);
 for(let y=0;y<h;y++){
  const start=y*w;
  for(let x=0,i=3;x<w;x++,i+=3){
   const c=dst[start+x];
   a[i]=a[i-3]+(c&255);a[i+1]=a[i-2]+(c>>8&255);a[i+2]=a[i-1]+(c>>16&255)
  }
  const sweep=pan+angle*(y-cy)*sp;
  for(let x=0,k=start;x<w;x++,k++){
   const u=x-cx;
   const flow=sweep+u*(scale+u*angle*cp*q)+(across-u*ahead)*depth[k];
   const rad=min(limit,sqrt(flow*flow*.25+(min(1.45,abs(1-focal*depth[k]))*aperture)**2))+.5|0;
   if(!rad)continue;
   const left=max(0,x-rad)*3,right=min(w,1+x+rad)*3,f=3/(right-left);
   dst[k]=col((a[right]-a[left])*f+.5,(a[right+1]-a[left+1])*f+.5,(a[right+2]-a[left+2])*f+.5)
  }
 }
 // The tracking lens is focused on the car. Scene detail farther
 // from the focal plane should lose high-frequency contrast before
 // it crosses the sensor, especially in an orbit past window grids.
 for(let x=0;x<w;x++){
  for(let y=0,i=3;y<h;y++,i+=3){
   const c=dst[y*w+x];
   a[i]=a[i-3]+(c&255);a[i+1]=a[i-2]+(c>>8&255);a[i+2]=a[i-1]+(c>>16&255)
  }
  for(let y=0,k=x;y<h;y++,k+=w){
   const rad=.5+min(1.45,abs(1-focal*depth[k]))*aperture|0;
   if(!rad)continue;
   const top=max(0,y-rad)*3,bot=min(h,1+y+rad)*3,f=3/(bot-top);
   dst[k]=col((a[bot]-a[top])*f+.5,(a[bot+1]-a[top+1])*f+.5,(a[bot+2]-a[top+2])*f+.5)
  }
 }
}
// Build a compact background-only sampling pyramid. Downsample in
// two axes to keep closely spaced lines from turning into dotted trails.
let exposurePyramid;
function motionLevels(){
 const top=w>=2900?5:w>=1450?4:w>=720?3:2;
 if(!exposurePyramid||exposurePyramid[0].w!==w||exposurePyramid[0].h!==h){
  exposurePyramid=Array.from({length:top+1},(_,i)=>{
   const width=ceil(w/(1<<i)),height=ceil(h/(1<<i));
   return {w:width,h:height,scale:1/(1<<i),data:i?new Uint32Array(width*height):null,
    sweep:i?new Uint32Array(width*height):null}
  })
 }
 const p=exposurePyramid;
 streakBuffer.set(dst);p[0].data=streakBuffer;
 for(let level=1;level<=top;level++){
  const a=p[level-1],t=a.data,b=p[level],o=b.data;
  for(let y=0;y<b.h;y++){
   const u=2*y*a.w,v=min(2*y+1,a.h-1)*a.w;
   for(let x=0,k=y*b.w;x<b.w;x++,k++){
    const i=x+x,j=min(i+1,a.w-1),q=t[u+i],r=t[u+j],s=t[v+i],m=t[v+j];
    const rb=(q&0xff00ff)+(r&0xff00ff)+(s&0xff00ff)+(m&0xff00ff)+0x20002;
    const g=(q&0xff00)+(r&0xff00)+(s&0xff00)+(m&0xff00)+0x200;
    o[k]=0xff000000|(rb>>2&0xff00ff)|(g>>2&0xff00)
   }
  }
 }
 return p
}
// Optional film shutter for free-drive and relay footage. Reproject
// static scenery through the previous lens, including road bends,
// bank and camera motion. Never composite the previous image.
function filmShutter(){
 return filmMode&&scene?.grid&&!photoMode&&!reducedPan?.matches&&
  Number.isFinite(Night.shutterAngle)&&Night.shutterAngle>0&&!Night.shot?.matchGrid
}
function motionShutter(s){
 const m=cineMount,prev=m.exposureView,b=scene.bends;
 const view=m.exposureView={
  origin:b?[cam[0]+b.x0,cam[1]+b.lift,cam[2]+b.z0]:cam.slice(),
  right:[cs*co-sn*sp*si,cp*si,-sn*co-cs*sp*si],
  down:[cs*si+sn*sp*co,-cp*co,-sn*si+cs*sp*co],
  front:[sn*cp,sp,cs*cp],
  time,F,cx,cy,w,h,mode:Night.shot?'external':s.vista||''
 };
 if(!prev||m.reset||m.dt<=0||m.dt>.11||abs(time-prev.time-m.dt)>.0001||
    view.mode!==prev.mode||w!==prev.w||h!==prev.h||abs(prev.F-F)>F*.12||
    dot(prev.front,view.front)<.985)return;
 const shift=diff(view.origin,prev.origin);
 if(dot(shift,shift)>36)return;
 // Current pixel ray and reciprocal depth give a world point,
 // projected onto each of the old screen axes. Sky has zero depth.
 function axis(v){
  const a=dot(v,view.right)/F,d=dot(v,view.down)/F;
  return [a,d,dot(v,view.front)-a*cx-d*cy,dot(v,shift)]
 }
 const X=axis(prev.right),Y=axis(prev.down),Z=axis(prev.front);
 const pyramid=motionLevels(),radius=min(360,Night.shutterAngle)/720,limit=w*.054;
 // Resolve the long streaks at their natural scale first. Coarser
 // samples cover a longer path with the same small kernel. Upsample
 // once per pixel, not once per tap, to avoid blocky trails.
 for(let j=pyramid.length-1;j>=0;j--){
  const map=pyramid[j],next=pyramid[j+1],p=map.data,q=map.scale;
  const W=map.w,H=map.h,out=j?map.sweep:dst,scale=1<<j,bias=scale>>1;
  for(let v=0;v<H;v++){
   const y=min(h-1,v*scale+bias),ax=X[2]+y*X[1],ay=Y[2]+y*Y[1],az=Z[2]+y*Z[1];
   for(let u=0,k=v*W;u<W;u++,k++){
    const x=min(w-1,u*scale+bias),z=depth[y*w+x],d=az+x*Z[0]+z*Z[3];
    if(d<=.15){out[k]=p[k];continue}
    const f=prev.F/d;
    const a=prev.cx-x+(ax+x*X[0]+z*X[3])*f;
    const b=prev.cy-y+(ay+x*Y[0]+z*Y[3])*f;
    const travel=sqrt(a*a+b*b),length=min(limit,travel*radius)*q;
    if(length<(j?2:.55)){out[k]=p[k];continue}
    if(length>=8&&next){
     const L=next.sweep,n=next.w,s=u>>1,t=v>>1;
     const i=clamp(s+((u&1)?1:-1),0,n-1),m=clamp(t+((v&1)?1:-1),0,next.h-1);
     const r=L[t*n+s],l=L[t*n+i],g=L[m*n+s],o=L[m*n+i];
     const rb=(r&0xff00ff)*9+((l&0xff00ff)+(g&0xff00ff))*3+(o&0xff00ff)+0x80008;
     const gr=(r&0xff00)*9+((l&0xff00)+(g&0xff00))*3+(o&0xff00)+0x800;
     out[k]=0xff000000|(rb>>4&0xff00ff)|(gr>>4&0xff00);
     continue
    }
    const taps=min(7,ceil(length)),step=length/(travel*taps),dx=a*step,dy=b*step;
    let rb=0,g=0,n=0;
    for(let t=-taps;t<=taps;t++){
     const ix=(u+.5+t*dx)|0,iy=(v+.5+t*dy)|0;
     if(ix<0||ix>=W||iy<0||iy>=H)continue;
     const c=p[ix+iy*W];rb+=c&0xff00ff;g+=c>>8&255;n++
    }
    out[k]=col((rb&65535)/n+.5,g/n+.5,(rb>>>16)/n+.5)
   }
  }
 }
}
function exposure(s){
 if(trackingLens())return panExposure(s);
 if(typeof Velocity!=='undefined'&&Velocity.active(s)&&Velocity.expose(s,{F,cx,cy,w,h,yaw,pitch,slope:grade(at),depth,dst,tmp:streakBuffer}))return;
 if(s.speed<22||photoMode||!s.running||Night.budget<418000)return;
 const direction=s.free?Arcade.wrap(s.course-yaw):-yaw,dx=cx+F*Math.tan(direction),dy=cy+F*(pitch-grade(at));
 const scale=min(.103,s.speed/1250+(s.boost||0)*.019),start=max(2,floor(cy-h*.21));
 const tmp=streakBuffer;
 tmp.set(dst);
 for(let y=start;y<h-2;y++){
  const oy=y-dy;
  for(let x=2,k=w*y+2;x<w-2;x++,k++){
   const zz=depth[k];if(zz<.034)continue;
   const q=min(.016,zz*scale);
   const u=(((x-dx)*q+256.5)|0)-256,v=((oy*q+256.5)|0)-256;
   if(!(u||v)||x-u<0||x+u<0||x-u>=w||x+u>=w||y+v>=h||y-v>=h)continue;
   const d=u+v*w;
   const a=tmp[k],b=tmp[k-d],c=tmp[k+d];
   const mix=((b&0xfefefe)>>>1)+((c&0xfefefe)>>>1);
   dst[k]=0xff000000|(((mix&0xfefefe)>>>1)+((a&0xfefefe)>>>1))
  }
 }
}
// Resolve high-contrast stair steps on body trim without reducing dashboard
// or license-plate resolution. The three channels share the same pixel taps.
function smoothBody(){
 if(w<4||h<5)return;
 const tmp=streakBuffer,top=max(2,floor(cy-.07*F)),bot=min(h-2,ceil(cy+.56*F));
 const left=max(1,floor(cx-.41*F)),right=min(w-1,ceil(cx+.41*F));
 tmp.set(dst.subarray((top-1)*w,(bot+1)*w),(top-1)*w);
 for(let y=top;y<bot;y++){
  for(let k=y*w+left,end=y*w+right;k<end;k++){
   if(depth[k]<.097)continue;
   const a=tmp[k],b=tmp[k-1],c=tmp[k+1],d=tmp[k-w],e=tmp[k+w];
   const gx=abs((b&255)-(c&255)),gy=abs((d&255)-(e&255));
   if(gx+gy<50)continue;
   const p=gx>gy?d:b,q=gx>gy?e:c;
   const mix=((p&0xfefefe)>>>1)+((q&0xfefefe)>>>1);
   dst[k]=0xff000000|(((mix&0xfcfcfc)>>>2)+((a&0xfcfcfc)>>>2)+((a&0xfefefe)>>>1))
  }
 }
}
// World Tour shares the reciprocal-depth rasterizer, camera springs, and
// paint model with Miami. Route-specific coordinates stay in metres.
let scene=null;
const palettes={
 // sunlight, shade, atmospheric extinction colour, light source in panorama, road moisture
 us:[[1.38,1.09,.91],[.47,.48,.60],[235,147,126],.335,.46],
 jp:[[1.37,1.13,1.13],[.58,.66,.85],[245,200,210],.195,.44],
 it:[[1.57,1.51,1.31],[.66,.81,1],[197,224,239],.217,.14],
 eg:[[1.52,1.19,.87],[.65,.53,.52],[230,166,116],.8,.04],
 br:[[1.51,1.24,.94],[.53,.59,.67],[243,184,123],.856,.51],
 no:[[.39,.51,.71],[.18,.26,.39],[53,90,121],.56,.68],
 in:[[1.43,1.16,.98],[.64,.52,.61],[233,176,164],.204,.21],
 uk:[[.52,.58,.79],[.22,.27,.38],[80,102,153],.74,.95],
 au:[[1.5,1.43,1.29],[.72,.79,.95],[199,213,225],.286,.16],
 ke:[[1.38,1.06,.81],[.58,.45,.43],[216,143,94],.29,.02],
 fr:[[1.22,1,.94],[.48,.49,.61],[239,175,155],.79,.57],
 ca:[[1.36,1.34,1.26],[.53,.64,.75],[179,201,217],.29,.11],
 cn:[[.44,.47,.78],[.17,.21,.37],[37,68,125],.49,.86]
};
function setupTour(s){
 const L=s.land,id=L.id,era=s.era,plate=backdrop(L,era),[sun,shade,haze,light,wet]=palettes[id];
 const old=era>=3,future=era===2,night=['no','uk','cn'].includes(plate),urban=['fr','cn','uk','au','us'].includes(id);
 const terrain=['ca','no','it'].includes(id),desert=dry(id);
 const R=Tour.route(L),start=s.origin||0;
 const active=S.transition?Tour.route(S.land):R,target=S.transition?Tour.route(lands[S.transition.to]):R;
 const progress=S.transition?ease(S.transition.t):0;
 const offset=S.transition?S.origin||0:start,next=S.transition?S.transition.origin||0:start;
 const path=(r,d)=>{const o=r.frame(s.z-d);return {o,r,d}};
 const A=path(active,offset),B=progress?path(target,next):null;
 const height=({it:1.77,no:1.18,ca:1.36,ke:.61,eg:1.04,uk:.36,fr:.38,cn:.43})[id]||.82;
 return {L,id,era,plate,old,future,night,urban,terrain,desert,sun,shade,haze,light,wet:old?wet*.21:wet,R,start,
  height,A,B,progress,z:s.z,side:R.side,local:s.z-start,cache:new Map(),azimuth:Math.atan2(A.o.v,A.o.u)}
}
function routeFrame(f,z){
 const r=f.r.frame(z-f.d),p=f.o,dx=r.x-p.x,dy=r.y-p.y;
 return [(dy*p.u-dx*p.v),dx*p.u+dy*p.v,p.u*r.u+p.v*r.v,p.u*r.v-p.v*r.u]
}
function sectionAt(z){
 let m=scene.cache.get(z);if(m)return m;
 m=routeFrame(scene.A,z);
 if(scene.B){
  const b=routeFrame(scene.B,z);
  for(let i=0;i<4;i++)m[i]=lerp(m[i],b[i],scene.progress)
 }
 scene.cache.set(z,m);return m
}
function routePoint(x,y,z,along=0){
 const [X,Z,u,v]=sectionAt(z);
 return P(X+u*x+v*along,y,at+Z-v*x+u*along)
}
function tourTurn(a,b){
 const u=sectionAt(a),v=sectionAt(b);
 return atan2(u[2]*v[3]-u[3]*v[2],u[2]*v[2]+u[3]*v[3])
}
function altitude(z){
 return 4+scene.height*(1.76*sin(z/95)+.44*sin(z/36+.81)+.11*sin(z/15-.36))
}
function canopy(x,z){
 const v=sin(z*.0807+x*.086)+.56*sin(.16*z+.19*x+1.22)+.26*sin(z*.291-.06*x);
 return scene.desert?.94+.055*sin(.07*z):.19+.81*ease(.67+v*.51)
}
function tourLight(x,z,wall=false){
 const {old,night,future,sun,shade}=scene;
 const cover=gallery(z),k=cover?(1-cover)*canopy(x,z):canopy(x,z),d=z-at,dx=x+sectionAt(z)[0]-hero[0]-aimSlope*d;
 const a=mod(z+16,32)-16,f=1/(1+.038*a*a+.026*(abs(x)-4.8)**2);
 const cone=night&&!old?ease((d-2)/4)*ease((42-d)/25)/(1+(dx/(2.24+.14*max(0,d)))**4):0;
 const light=(night?.87*f:.044*f)+.48*cover/(1+.34*(mod(z,6)-3)**2);
 const neon=future?1/(1+(abs(x)-5.18)**2*4):0;
 const ground=wall?.88:1;
 const red=d<-.7&&d>-5?Night.stopGlow*max(0,1-abs(abs(dx)-.79))*ease((4.86+d)/1.2):0;
 return [
  ground*(lerp(shade[0],sun[0],k)+light+.83*cone+red+.13*neon),
  ground*(lerp(shade[1],sun[1],k)+.68*light+cone+.74*neon),
  ground*(lerp(shade[2],sun[2],k)+.41*light+1.19*cone+1.66*neon)
 ]
}
// The panoramic plates end just above the tallest mountains and towers.
// Extend only a clear cloud bank at the zenith, keeping landmarks upright
// on a tall phone, on jumps and when the camera rolls through a corner.
function crown(plate,base,width,height){
 const im=images[plate];
 const [x,y,span,tall]=({
  it:[.003,.01,.284,.296],ca:[.352,.01,.296,.129],
  uk:[.23,.009,.337,.142],fr:[.01,.012,.54,.221],
  cn:[.052,.012,.351,.261],auold:[.32,.011,.306,.211],
  eg:[.312,.004,.328,.208],ke:[.01,.004,.354,.203]
 })[plate]||[.067,.004,.723,.188];
 return buf(width,height,c=>{
  // At row zero we meet the existing panorama. Match its actual colour,
  // including the back-facing hemisphere, before blending up into the sky.
  c.drawImage(base,0,0,base.width,1,0,0,width,height);
  c.globalCompositeOperation='destination-in';
  c.fillStyle=gradient(c,0,0,0,height*.135,'#fff','#ffffff00');c.fillRect(0,0,width,height);
  c.globalCompositeOperation='destination-over';
  c.translate(0,height);c.scale(1,-1);
  const tile=()=>c.drawImage(im,x*im.width,y*im.height,span*im.width,tall*im.height,0,0,width*.5,height);
  tile();c.translate(width,0);c.scale(-1,1);tile();
  c.globalCompositeOperation='source-over';
  c.fillStyle=gradient(c,0,0,0,height,'#0c1b3ba2','#14275424','#1d276100');c.fillRect(0,0,width,height)
 })
}
const skies=new Map();
function tourSky(){
 const {L,id,plate,desert,old,future,light}=scene,im=images[plate],key=plate+'-'+w+'-'+h+'-'+(future?2:+old);
 const horizon=({usold:.81,auold:.76,cnold:.75})[plate]||L.hor;
 const focus=({usold:.715,auold:.62,cnold:.56})[plate]||L.focus;
 const full=max(h*(w<h?.684:id==='it'||id==='ca'?.721:.584),w*(id==='it'||id==='ca'?.396:.338)),tw=ceil(max(w*1.34,full*3.04)),th=ceil(full);
 let field=skies.get(key);
 if(!field){
  const top=max(0,ceil(h*.66-horizon*th)),N=top+th;
  const image=buf(tw,N,(c,W,H)=>{
   if(top){
    const sky=crown(plate,im,W,max(top,round(th*.64)));
    c.save();c.translate(0,top);c.scale(1,-1);c.drawImage(sky,0,0);c.restore()
   }
   c.drawImage(im,0,top,W,th);
   if(old||future){c.fillStyle=old?'#ffb35f12':'#3325a229';c.fillRect(0,0,W,H)}
  });
  field={im:texture(image)[0],cut:round(top+th*horizon)};
  if(skies.size>=2)skies.delete(skies.keys().next().value);
  skies.set(key,field)
 }
 skyline=field.im;seaLine=field.cut;storedScale=-1;
 const {data}=skyline;
 const bearing=p=>.55*p.o.v+.45*p.o.u;
 const turn=scene.B?lerp(bearing(scene.A),bearing(scene.B),scene.progress):bearing(scene.A);
 // Include recent change of heading as the lens swings around a turn.
 const past=sectionAt(at-36);
 const pan=F*(yaw*.83+.29*turn-.286*past[3]+.058*sin(at*.0023))+.013*w*sin(time*.04);
 const sx=clamp(round(tw*focus-cx+pan),0,tw-w);
 const van=round(cy+F*Math.tan(pitch));
 scene.lightX=tw*light-sx;scene.van=van;
 const lower=skyline.h-1-seaLine;
 for(let y=0;y<h;y++){
  let v=y-van,rx=sx,r=seaLine+v;
  if(v>0&&!desert){
   const k=v/(.0019*h+1),s=.56*sin(k*.93+time*2.3)+.44*sin(k*.37-time*1.55);
   const off=sin(k*2.83+time*1.81)+.66*sin(k*.811-time*2);
   rx=clamp(sx+round(off*(.0022*w+min(9,v*.07))),0,tw-w);
   r=seaLine+clamp(round(lower*.91*(1-exp(-v/(.156*h)))+s*(1+v*.055)),0,lower)
  }
  const from=clamp(r,0,skyline.h-1)*tw+rx;
  dst.set(data.subarray(from,from+w),y*w)
 }
 depth.fill(0);wetDepth.fill(0)
}
const atlasCache=new Map();
function cached(name,make,levels=4){
 let t=atlasCache.get(name);
 if(!t){
  // Retain shared surfaces. Signs and building styles cycle on long tours.
  if(atlasCache.size>82){
   for(const key of atlasCache.keys())if(key.startsWith('board')||key.startsWith('front:')){atlasCache.delete(key);break}
  }
  t=texture(make(),levels);atlasCache.set(name,t)
 }
 return t
}
function material(id){
 if(!images[id])return tex.wall;
 return cached(id,()=>buf(768,768,c=>c.drawImage(images[id],0,0,768,768)),5)
}
function pathSurface(){
 const {desert,old,urban}=scene;
 if(!old)return tex.road;
 const id=urban?'cobbles':desert?'trail':'dirt';
 if(!images[id])return tex.road;
 const mat=cached('road-'+id,()=>buf(768,1536,(c,W,H)=>{
  for(let j=0;j<4;j++)for(let i=0;i<2;i++)c.drawImage(images[id],i*384,j*384,384,384);
  for(let x of [-.32,-.21,-.053,.053,.21,.32]){
   const u=W*(.5+x);
   c.fillStyle=gradient(c,u-19,0,u+19,0,'#21131000','#24100e4c','#21131000');c.fillRect(u-19,0,38,H)
  }
 }),6);
 for(const l of mat)l.asphalt=true;prepareRelief(mat,urban?1:desert?3:2);return mat
}
// Four physical surface types. Lane markings and joints live in material UVs.
// Wall heights and the shadow strip follow the section normal through bends.
function tourRoad(){
 const {id,old,urban,terrain,side,desert,future,night}=scene,asphalt=pathSurface();
 const start=floor((at-13)/24)*24,stone=material(id==='it'||id==='eg'?'mesa':'stone');
 const pavement=material(desert?'sand':urban?'cobbles':'turf');
 const sidewalk=urban||id==='jp'||id==='in'||id==='br'||id==='it';
 const xs=[-6.8,-5.54,-4.28,-3.24,-1.87,-.86,0,.86,1.87,3.24,4.28,5.54,6.8];
 for(let block=0;block<17;block++){
  const a=start+block*24,N=block<4?12:block<7?6:3,X=block<6?xs:[-6.8,-3.3,0,3.3,6.8];
  let prev;
  for(let i=0;i<=N;i++){
   const z=a+24*i/N;
   const row=X.map(x=>vert(track(x,0,z),tourLight(x,z),(x+6.8)/13.6,i/N));
   if(prev)for(let j=1;j<X.length;j++){
    mesh([prev[j-1].slice(),prev[j].slice(),row[j].slice(),row[j-1].slice()],asphalt)
   }
   prev=row
  }
  for(let j=0;j<4;j++){
   const z=a+j*6,b=z+6;
   for(const sd of [-1,1]){
    const bank=sd===side,rail=!desert&&(bank||!urban&&id!=='it'),L=tourLight(sd*5.6,z,true);
    const q=(x,y,t=z)=>track(sd*x,y,t);
    const flat=(x,X,y,tone,mat)=>map(q(x,y,z),q(X,y,z),q(X,y,b),q(x,y,b),mat,tone);
    const wall=(x,y,X,Y,mat,tone)=>map(q(X,Y),q(X,Y,b),q(x,y,b),q(x,y),mat,tone);
    const kerb=sidewalk?.138:.027;
    const path=bank?9.43:12.2;
    flat(5.91,path,kerb,mul(L,urban?.77:1.03),pavement);
    wall(5.86,-.1,5.94,kerb,tex.wall,mul(L,1.14));
    if(!old&&z-at<120)beam(q(5.93,kerb),q(5.93,kerb,b),.087,mul(L,173));
    if(desert||!bank){
     const edge=(t,r)=>desert?.49+2.6*(.5+.5*sin(t*.051+r))**2:1.6+2.1*cos(t*.037+r);
     const developed=urban||filmMode&&id==='jp';
     const t0=developed?.14:edge(z,sd),t1=developed?.14:edge(b,sd),rock=terrain&&!bank&&id!=='no';
     map(q(path,kerb),q(path,kerb,b),q(22,rock?t1*1.5:t1,b),q(22,rock?t0*1.5:t0),rock?stone:pavement,mul(L,rock?1.22:1));
     if(rock||desert){
      const mound=t=>desert?1.1+2.2*sin(.034*t+sd):5+9*(.5+.5*cos(t*.025))**2;
      map(q(22,rock?t0*1.5:t0),q(22,rock?t1*1.5:t1,b),q(38,mound(b),b),q(38,mound(z)),rock?stone:pavement,mul(L,1.13))
     }
    }else wall(path,-6,path,kerb,tex.wall,mul(L,.52));
    if(rail&&(!urban||bank)&&z-at<180){
     const edge=bank?9.11:9.94;
     if(filmMode&&(id==='jp'||terrain)&&z-at<138)parapet(q,z,b,edge);
     else {
     const dark=mul(L,old?65:81);
     const timber=old||terrain;
     const c=timber?mul([98,73,59],L[0]):dark;
     beam(q(edge,.17),q(edge,.97),timber?.17:.089,c);
     beam(q(edge,.51),q(edge,.51,b),timber?.067:.035,c);
     beam(q(edge,.92),q(edge,.92,b),timber?.108:.073,c);
     beam(q(edge,.97),q(edge,.97,b),.026,mul(L,194));
     if(urban&&z-at<63){for(let x=1;x<6;x++)beam(q(edge,.17,z+x),q(edge,.92,z+x),.035,dark)}
    }
    }
    if(future&&z-at<201){
     beam(q(5.21,.03),q(5.21,.03,b),.105,[88,250,255]);
     beam(q(5.10,.03),q(5.10,.03,b),.042,[77,137,255])
    }
    if(!old&&j%2===0&&z-at<140){
     const p=q(5.68,.034);beam(p,q(5.77,.034),.054,sd<0?[255,193,55]:[253,245,221]);
     if(night||future)spark(p,.237,future?'blue':'amber',.49)
    }
   }
  }
 }
}

// Roadside foliage, people and animals are anchored to local road
// coordinates and depth tested against road structures, vehicles and walls.
function outsideCard(p,W){return p[2]<.26||abs(p[0])-W>p[2]*cx/F}
function card(p,W,H,im,tone=rgb(1),base=.5,lean=0,flip=false){
 if(!im||outsideCard(p,W))return;
 const point=(u,v)=>[p[0]+(u-base)*W+lean*v,p[1]+v*H,p[2]];
 map(point(+flip,1),point(+!flip,1),point(+!flip,0),point(+flip,0),im,tone,true)
}
// Fibre ridges wrap around a whole trunk. Bands vary with height and line
// up at u = 0 and 1. The full crown still comes from the local tree atlas.
function palmBark(){
 return cached('palm scars',()=>buf(256,768,(c,W,H)=>{
  const img=c.createImageData(W,H),d=img.data;
  let state=104729;
  const fuzz=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)-.5;
  for(let x=0;x<W;x++){
   const u=x*tau/W,fibre=6*fuzz()+2*sin(26*u)+2*sin(61*u);
   const warp=.22*sin(2*u)+.071*cos(6*u)+.035*sin(14*u)+.038*fuzz();
   let v=0;
   for(let y=0,i=x*4;y<H;y++,i+=W*4){
    if(y%9===0)v+=.044;
    const band=y/19+.7*sin(y*.016)+warp+.12*cos(u*3+v);
    const k=band-floor(band),grain=31*fuzz()+16*fuzz()+fibre;
    const ring=k<.13?-36:k<.24?39:k<.7?13-46*(k-.3):-47*(k-.746);
    const notch=sin(7*u+floor(band)*4+sin(u*13))>.76&&k<.27?-28:0;
    const a=grain+ring+notch+11*sin(floor(band)*12.78)+13*cos(3*u-v);
    d[i]=102+a;d[i+1]=78+.872*a;d[i+2]=74+.76*a;d[i+3]=255
   }
  }
  c.putImageData(img,0,0)
 }),6)
}
function palmStreet(x,z,size,key,t,atlas,lit){
 // The trunk is fixed in world space so an orbit cannot spin it across a
 // walker. Branches sway about the top joint. Only the fronds face camera.
 const turn=key*2.17,ux=cos(turn),uz=sin(turn);
 const r=size*.0165,lean=(.038+.04*rand(key+151))*size;
 const jointX=x+lean*ux,jointZ=z+lean*uz,foot=.07;
 const tip=P(jointX,foot+size*.5,jointZ);
 const d=hypot(x-cam[0],z-cam[2]),px=F*r/max(.25,d);
 const pivot=(t?201:188)/384,wind=.009*size*sin(key*13+time*.63),span=.75*size;
 const ray=(u,v)=>{
  const a=(u-pivot)*span+wind*v;
  return P(jointX+a*cs,foot+size*(.5+.5*v),jointZ-a*sn)
 };
 if(tip[2]>-size*.32){
  mesh([vert(ray(0,1),lit,0,0),vert(ray(1,1),lit,1,0),
   vert(ray(1,0),lit,1,.5),vert(ray(0,0),lit,0,.5)],atlas,true)
 }
 const bottom=P(x,foot,z);
 if(max(tip[2],bottom[2])<near-2*r||
  min(abs(bottom[0]),abs(tip[0]))-2*r>max(tip[2],bottom[2])*cx/F&&bottom[0]*tip[0]>0)return;
 if(d<42)cityShade(x,z,2.11,1.45,.179,.73);
 if(px<3.3){
  const mid=P(x+lean*.15*ux,foot+.237*size,z+lean*.15*uz);
  const dark=mul([65,44,57],.86+.28*rand(key));
  beam(bottom,mid,2.53*r,dark);beam(mid,tip,1.98*r,dark);
  return
 }
 const bark=palmBark(),segments=px>14?11:7;
 if(!bark[0].filter)bark[0].filter=true;
 const sun=scene.vehicleSky.sunDir;
 const dx=cam[0]-x,dz=cam[2]-z;
 const ring=(a,u)=>{
  const sn=sin(a),cs=cos(a),nl=cs*sin(sun)+sn*cos(sun);
  const key=max(0,nl),rim=key**3;
  const facing=(cs*dx+sn*dz)/max(.07,d),edge=(1-max(0,facing))**2;
  const back=edge*(.44+.56*max(0,nl+.43)),shore=max(0,cs*.97-sn*.23);
  const t=scene.night?rgb(.402,.411,.631):
    rgb(.475+1.1*key+.37*rim+.91*back+shore*.273,.403+.714*key+.21*rim+.53*back+.072*shore,
     .633+.447*key+.13*rim+.41*back+.133*shore);
  return [[0,0,1.66,.52],[.061,-.018,1.286,.89],[.24,.144,1,1],
   [.51,1.046,.898,.854]].map(([h,q,R,light])=>
    [P(x+q*lean*ux+cs*R*r,foot+h*size,z+q*lean*uz+sn*R*r),mul(t,light),u,1-h/.51])
 };
 let v=ring(0,0);
 for(let i=1;i<=segments;i++){
  const a=(i-.5)*tau/segments,cosine=cos(a)*dx+sin(a)*dz;
  if(cosine+lean+1.6*r<0){v=null;continue}
  if(!v)v=ring((i-1)*tau/segments,(i-1)/segments);
  const next=ring(i*tau/segments,i/segments);
  for(let j=0;j<3;j++){
   mesh([vert(...v[j+1]),vert(...next[j+1]),vert(...next[j]),vert(...v[j])],bark)
  }
  v=next
 }
}
// The leaf layers have different centres in world space. A second leader
// therefore moves past the far boughs when looking out of the side window.
function riverTree(z,x,key,size,p,bark,m,tone,season,wind,wide){
 const n=mod(key,4),winter=season==='winter',u=rand(key+53);
 const close=p[2]<39,stem=size*.016;
 const X=sin(key*.928)*.117*size,Z=cos(key*.928)*.118*size;
 const breeze=(.009+.018*wind)*(.39*sin(time*.825+key)+.37*sin(time*1.42+11*key));
 const glow=scene.lightAt?.sun??.81;
 if(!winter&&size>5.5){
  const spread=P(x+X,.151+size*.068,z+Z);
  const mul0=mul(tone,.67+.24*glow);
  if(spread[2]>.2&&spread[2]<125){
   // The secondary leader shares the root, so trim away the duplicate
   // trunk. Map only the crown and ease it deeper into the branches.
   const q=(u,t)=>[spread[0]+wide*(u-.5)*.773+size*(breeze*.53-.031)*t,spread[1]+size*.848*t,spread[2]];
   // Let the lower sprays taper naturally instead of cutting a horizontal
   // edge through the crown. The last span bends into the central fork.
   const attach=P(x+.22*X,.15+size*.225,z+.22*Z);
   const foot=u=>[attach[0]+wide*(u-.5)*.736,attach[1],attach[2]];
   const V=(u,t)=>vert(t===0?foot(u):q(u,t),mul0,1-u,1-t);
   mesh([V(0,1),V(1,1),V(1,.319),V(0,.319)],m,true);
   mesh([V(0,.319),V(1,.319),V(1,0),V(0,0)],m,true)
  }
 }
 const dx=.031*size*sin(key*1.8),dz=.023*size*cos(key*1.4);
 if(close&&size>3.6){
  // A tapered, bent trunk encloses the root. The sun catches the bark
  // from one physical side even when the player changes heading.
  const r0=stem*(1.13+.19*u),r1=stem*.716;
  let lower,upper;
  for(let j=0;j<=6;j++){
   const a=j*tau/6,ux=sin(a),vz=cos(a),t=.7+.32*ux+.24*vz;
   const lo=P(x+r0*ux,.118,z+r0*vz);
   const hi=P(x+dx+r1*ux,.17+size*.263,z+dz+r1*vz);
   if(j)face(lower,lo,hi,upper,mul(bark,t));
   lower=lo;upper=hi
  }
  const joint=P(x+dx,.17+size*.26,z+dz);
  if(!winter)for(const s of [-1,1]){
   const fork=P(x+X*.473*s,.15+size*.361,z+Z*.491*s);
   beam(joint,fork,r1*(s<0?.96:1.15),s<0?mul(bark,.72):mul(bark,.61));
   beam(fork,P(x+X*1.127*s,.15+size*.447,z+Z*1.23*s),r1*.37,mul(bark,.71))
  }
  cityShade(x,z,r0*7.85,r0*5.97,.186,.79)
 }
 card(p,wide,size,m,tone,.5,size*breeze,!!(n&1))
}
function trees(z,x,key,size,lindenAge){
 const {L,night,light,desert,id}=scene,kind=L.kind;
 const veld=scene.savanna&&max(abs(x),abs(z))>334;
 const p=track(x,veld?veldY(x,z)-.11-.009*max(0,max(abs(x),abs(z))-352):.099,z);
 const visible=p[2]>=.3&&abs(p[0])-size<=p[2]*cx/F;
 const casting=scene.grid&&!night&&!veld&&p[2]>-size*2.38&&p[2]<91&&
  abs(p[0])<max(0,p[2])*cx/F+size*3.2;
 if(!visible&&!casting)return;
 const palmType=kind==='palm'||kind==='desert',grass=kind==='acacia';
 const im=images[foliage[kind]];
 if(!palmType&&!grass&&!im)return;
 const port=L.harbour&&typeof Garden!=='undefined'&&S.history;
 const t=mod(key,grass||port?4:2),W=size*(port?1.12+.31*rand(key*7):grass?1.65:palmType?.75:kind==='cypress'?.49:kind==='fir'||kind==='autumn'?.81:1.29);
 const linden=port&&lindenAge!==undefined?'linden-'+port.season+min(9,lindenAge):'';
 const m=linden?cached(linden,()=>Garden.linden(port.season,lindenAge),6):
  port?cached('maple-'+port.season+t,()=>Garden.crown(port.season,7+t),6):
  palmType?tex['palm'+t]:grass?cached('acacia'+t,()=>tree('acacia',t)):cached('leaf'+kind,()=>buf(600,638,(c,w,h)=>c.drawImage(im,0,0,w,h)),6);
 const base=palmType?t?.596:.39:.5;
 if(!m[0].foliage)for(const layer of m)layer.foliage=true;
 if(casting){
  const shadow=cached('street-crown-'+(linden||(port?port.season:kind)+t),()=>buf(168,192,c=>{
   const l=m[1],a=c.createImageData(l.w,l.h);
   new Uint32Array(a.data.buffer).set(l.data);
   const leaf=buf(l.w,l.h,q=>q.putImageData(a,0,0));
   c.drawImage(leaf,0,0,168,192)
  }),4);
  const lx=scene.castX,lz=scene.castZ,n=hypot(lx,lz)||1;
  const dx=-lz*W/n,dz=lx*W/n;
  const shade=(port?.35+.19*(port.weather.sun??.81):palmType?.49:.32)*ease((91-p[2])/32);
  if(port&&!shadow[0].crown)for(const level of shadow)level.crown=true;
  placeShade(shadow,x-dx*base,z-dz*base,dx,dz,lx*size,lz*size,shade)
 }
 if(!visible)return;
 if(!scene.grid&&z-at<62&&!night&&(!veld||p[2]<52)){
  const oc=cached('canopy-'+kind+t,()=>buf(230,230,c=>{
   const u=m[1],q=c.createImageData(u.w,u.h);new Uint32Array(q.data.buffer).set(u.data);
   const tmp=buf(u.w,u.h,g=>g.putImageData(q,0,0));c.drawImage(tmp,0,0,230,230);
   c.globalCompositeOperation='source-in';c.fillStyle=desert?'#331c1552':'#11152968';c.fillRect(0,0,230,230)
  }));
  const dx=(light<.5?1:-1)*size*1.05;
  const q=(u,t)=>{
   const a=x+(u-base)*W+dx*t,b=z-t*size*.68+(u-base)*W*.39;
   return track(a,veld?veldY(a,b)+.066:scene.savanna?.212:filmMode&&(scene.urban||['it','jp','in','br'].includes(id))?.153:.04,b)
  };
  map(q(0,1),q(1,1),q(1,0),q(0,0),oc,rgb(1),true)
 }
 if(!scene.grid&&filmMode&&!palmType&&!grass&&z-at<(Night.budget<407000?39:62)&&z>at-4){
  const half=W*.414,angle=key*2.431;
  const o=(u,v)=>routePoint(x+cos(angle)*u*half*.51,altitude(z)+.085+size*v*.94,z,sin(angle)*u*half);
  const tone=night?rgb(.34,.41,.54):rgb(.86,.81,.88);
  map(o(-1,1),o(1,1),o(1,0),o(-1,0),m,tone,true);
  settle(x,z,min(2.56,half),1.8,(scene.urban||['it','br','jp','in'].includes(id))?.153:.037)
 }
 const f=night?.47+.097*sin(key):.76+.21*rand(key+83);
 const lit=night?rgb(f*.82,f*.92,f*1.23):palmType?rgb(1.22,1.19,1.07):grass?rgb(1.27,1.18,.89):rgb(f*1.09,f,f*1.03);
 if(port)return riverTree(z,x,key,size,p,[96,75,61],m,rgb(f*1.19,f*1.02,f*.925),port.season,port.weather.wind,W);
 if(palmType&&scene.grid)return palmStreet(x,z,size,key,t,m,lit);
 card(p,W,size,m,lit,base,size*.014*sin(key*13+time*.63),!palmType&&!!t)
}
function tourPole(z,sd){
 const {night,id,old,future}=scene;
 const brass=['fr','uk','in','jp','it'].includes(id)||old;
 const X=brass?8.45:6.11,Y=brass?4.15:6.66;
 const p=(u,y,t=0)=>track((X+u)*sd,y,z+t),metal=night?[26,30,40]:[56,55,63];
 beam(p(0,0),p(0,Y),.086,metal);beam(p(.034,.4),p(.034,Y),.029,night?[102,111,126]:[171,163,149]);
 beam(p(0,.11),p(0,.79),.21,metal);
 if(brass&&filmMode&&images.fieldwork&&z>at-6&&z<at+81){
  prop(6,sd*X,.122,z,4.66,sd*.28,night?rgb(.96):rgb(1.3));
  spark(p(0,Y+.23),1.61,id==='jp'?'amber':'white',night?.92:.32,1.44);
  beam(p(0,Y-.07),p(0,Y+.34),.126,id==='jp'?[254,143,76]:[254,229,164]);
  return
 }
 if(brass){
  for(const y of [.61,.84,Y-.12,Y])beam(p(-.09,y),p(.09,y),.055,[132,107,79]);
  const bright=id==='jp'?[255,121,63]:[255,231,157];
  beam(p(-.22,Y+.54),p(.22,Y+.54),.11,metal);
  beam(p(0,Y),p(0,Y+.48),.28,bright);
  for(let s of [-1,1])beam(p(s*.11,Y),p(s*.165,Y+.53),.026,metal);
  beam(p(0,Y+.5),p(0,Y+.69),.12,metal);
  spark(p(0,Y+.28,-.18),1.4,'amber',night?.97:.45,2)
 }else{
  beam(p(0,Y),p(-.42,Y+.44),.086,metal);
  beam(p(-.42,Y+.44),p(-1.59,Y+.44),.076,metal);
  beam(p(-1.85,Y+.38),p(-1.14,Y+.38),.133,[212,216,207]);
  if(future||night)spark(p(-1.45,Y+.31),2.28,future?'blue':'white',.88,2.4)
 }
}
function milestone(z,j){
 const {L,id,old,future,night,side}=scene;
 const name=mod(j,3)===0?L.road:mod(j,3)===1?L.city:L.nation;
 const board=cached('board'+name+scene.era,()=>buf(512,164,(c,W,H)=>{
  const fg=future?'#a2fffe':old?'#ffe9be':'#ffffeb';
  c.fillStyle=old?'#52392a':future?'#111f40':id==='it'||id==='fr'||id==='jp'?'#204e84':'#12564e';c.fillRect(0,0,W,H);
  c.lineWidth=6;c.strokeStyle=fg;c.strokeRect(8,8,W-16,H-16);
  c.fillStyle=fg;c.textAlign='center';c.font='bold 67px DM,Arial';c.fillText(name,W*.5,90,W*.93);
  c.font='bold 31px DM,Arial';c.fillText(L.nation.toUpperCase()+'     •     '+years[scene.era],W*.5,137,W*.87)
 }));
 const p=(u,y)=>track(-side*7.76+u,y,z);
 for(let s of [-1,1])beam(p(s*.97,0),p(s*.97,2.51),.086,old?[74,56,34]:[113,122,131]);
 map(p(-1.68,3.11),p(1.68,3.11),p(1.68,2.03),p(-1.68,2.03),board,rgb(night?.78:1))
}
function gate(z){
 const {id,future,side}=scene;
 const xz=(x,y,d=0)=>track(x,y,z+d);
 if(future){
  for(let s of [-1,1]){
   const joint=(j,d)=>xz(s*(6.9*cos(j*.098)+d),.2+8.1*sin(j*.098));
   for(let i=0;i<16;i++){
    beam(joint(i,0),joint(i+1,0),.31,[25,48,72]);
    beam(joint(i,-.11),joint(i+1,-.11),.099,[98,255,252])
   }
   spark(joint(5,0),1.81,'blue',.9,1.38)
  }
 }else if(id==='jp'){
  const red=[165,47,22],ink=[36,27,33];
  for(let s of [-1,1]){
   beam(xz(6.91*s,0),xz(6.32*s,8.27),.51,red);
   beam(xz(6.65*s,.16),xz(6.12*s,7.96),.044,[228,95,51]);
   beam(xz(6.91*s,0),xz(6.83*s,.92),.63,ink);
   for(let i=0;i<8;i++){
    const t=(j,y)=>xz(j*1.17*s,y+.54*(j/8)**5);
    beam(t(i,8.14),t(i+1,8.14),.41,red);beam(t(i,8.49),t(i+1,8.49),.32,ink)
   }
  }
  beam(xz(-7.34,6.79),xz(7.34,6.79),.33,red);beam(xz(0,6.75),xz(0,8.22),.53,red)
 }else{
  // A narrow suspension span. Cables run in the travel direction.
  for(let s of [-1,1]){
   const w=8.44*s,R=[68,79,89],L=[137,154,163];
   beam(xz(w,.1),xz(w,16.1),.52,R);
   beam(xz(w-.21*s,.1),xz(w-.21*s,16.1),.064,L);
   for(let i=-7;i<7;i++){
    const cable=j=>xz(w,4.25+11.2*(1-abs(j)/7)**2,j*4);
    beam(cable(i),cable(i+1),.11,L);
    beam(xz(w,.41,i*4),cable(i),.043,R)
   }
   spark(xz(w,16.19),.76,'red',.81)
  }
  for(let y of [10.86,15.2])beam(xz(-8.45,y),xz(8.45,y),.51,[84,98,109])
 }
}
// Shaded facades fit into the slope behind the footway. Each district has
// a small set of reusable materials. Geometry follows the local street grid.
function frontage(style,variation){
 return cached('front:'+style+variation,()=>buf(432,378,(c,W,H)=>{
  let seed=362+variation*323;const rnd=()=>rand(seed++);
  const stone=style==='paris'||style==='brick',timber=style==='wood',white=style==='villa',warm=style==='brick'||style==='paris';
  const colors={paris:['#ccb396','#ebd8b5','#d1c5b1'],brick:['#984e39','#b39180','#98685c'],wood:['#502f24','#774033','#513b33'],villa:['#e2b498','#e4d9c0','#efc07a'],harbour:['#c7c4b8','#a5b9c0','#e0cbaf']};
  const paint=colors[style][variation];
  const rect=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h)};
  rect(0,0,W,H,paint);
  if(images.slab){c.globalAlpha=.57;c.globalCompositeOperation='overlay';c.drawImage(images.slab,0,0,W,H);c.globalCompositeOperation='source-over';c.globalAlpha=1}
  for(let j=0;j<H;j+=timber?7:style==='brick'?5:13){
   rect(0,j,W,1,'#38243032');
   for(let i=(j%2)*10;i<W;i+=20)rect(i,j,19,5,rnd()<.5?'#220d1512':'#fff1ca11')
  }
  const rows=timber||white?3:4,dy=(H-111)/rows;
  for(let j=0;j<rows;j++){
   const y=16+dy*j;
   rect(0,y-15,W,9,gradient(c,0,y-15,0,y-6,'#17091c88','#1c0e2000'));
   for(let i=0;i<7;i++){
    const x=17+i*61,lit=rnd()<(style==='brick'?.52:.27);
    rect(x-3,y-3,37,51,'#f5e3cb73');
    rect(x,y,31,46,'#17141c');
    rect(x+2,y+3,28,42,gradient(c,0,y,0,y+47,...(lit?['#ffc16b','#ffe1a6','#783e23']:['#1a202d','#425264','#181e26'])));
    rect(x+2+11*rnd(),y+3,8+rnd()*12,41,'#11152396');
    rect(x+15,y,1.8,45,paint);rect(x,y+14,30,2,paint);
    if(white||timber)for(let d of [-10,32])rect(x+d,y,9,46,white?'#315449':'#221a17');
    rect(x-5,y+45,41,4,'#f3ddbd');rect(x-4,y+49,40,5,'#1f18174d');
    if(warm||white&&j===0){
     rect(x-6,y+31,43,2,'#232129');
     for(let t=0;t<=10;t++)rect(x-6+t*4.1,y+31,1.5,15,'#28252b')
    }
   }
   if(stone||!timber)rect(0,y+dy-18,W,4,'#f6e4cc9a')
  }
  rect(0,H-101,W,8,'#ffedc084');rect(0,H-93,W,93,'#241e20');
  for(let i=0;i<12;i++){
   const x=i*36+3,y=H-65;
   rect(x,y,30,61,gradient(c,0,y,0,H,rnd()<.7?'#ffe5a5':'#98c5d8','#c38453','#3e2d26'));
   rect(x+3,y+4,23,3,'#fffad9');rect(x+1,y+6,8*rnd()+8,56,'#23121c67');rect(x,y+16,30,3,'#231920');
   for(let r=0;r<7;r++)rect(x+r*4,H-11-rnd()*23,4,32,'#170f16ab')
  }
  for(let i=0;i<3;i++){
   const x=i*144+4;
   rect(x,H-89,137,22,variation===1?'#2f4443':'#612826');
   rect(x,H-89,137,2,'#ffdda3');
   c.font='bold 12px DM,serif';c.fillStyle='#ffe6c4';c.textAlign='center';
   c.fillText((style==='paris'?['BRASSERIE','FLEURS','HÔTEL']:style==='villa'?['GELATO','PENSIONE','CAFFÈ']:['HOTEL','SUNDOWN','CAFE'])[(i+variation)%3],x+69,H-73)
  }
 }),5)
}
function neighbourhood(z,k){
 const {id,side,night,old,urban,future}=scene;
 const sd=-side,group=mod(k,21);
 const metro=id==='cn'||id==='us'||id==='au';
 const dense=urban||id==='it';
 const limit=dense?216:151;
 if(z-at>limit||z<at-32)return;
 const seed=k+scene.L.i*592,coin=rand(seed);
 const style=({uk:'brick',fr:'paris',it:'villa',jp:'wood',no:'wood',ca:'wood',br:'harbour'})[id]||'harbour';
 const tower=future&&!scene.desert||!old&&metro&&id==='cn'&&coin<.67;
 if(!tower&&!dense&&!['jp','no','ca','br'].includes(id))return;
 if(!tower&&(!dense&&group>3||dense&&group>=12&&group<=17))return;
 if(!tower&&style==='wood'&&(coin<.46||z<105)&&!(filmMode&&id==='jp'&&z>29))return;
 const high=tower&&coin<.78;
 const tier=style==='wood'?8.2:style==='villa'?11:16.6;
 const height=(high?31+42*rand(seed+63):tier*(.83+coin*.37))*ease((limit-(z-at))/66);
 if(height<.1)return;
 const width=12+coin*5,depth=style==='wood'?14:20.4;
 const setback=style==='villa'?15:style==='wood'?18:13.4;
 const top=height,base=altitude(z)+.09;
 const corner=sectionAt(z);
 let edge=sd*setback;
 for(let v=0;v<=depth+1;v+=4){
  const p=sectionAt(z+v),bend=(p[0]-corner[0])*corner[2]-(p[1]-corner[1])*corner[3];
  if(sd*bend>0)edge=sd*max(abs(edge),setback+sd*bend);
 }
 const q=(u,y,d=0)=>routePoint(edge+u*sd,base+y,z,d);
 const center=q(width*.5,top*.5,depth*.5),radius=width*.55+depth*.56+height*.11;
 if(center[2]<-radius||abs(center[0])-radius>(center[2]+radius)*cx/F)return;
 const m=high?towerMaterial(4+mod(k,4)):frontage(style,mod(k,3));
 const ambient=night?high?rgb(.78,.77,.97):rgb(.63,.64,.81):rgb(.97,.88,.83);
 const sideTone=mul(ambient,.68+.24*coin);
 const v=sd>0?0:width,V=width-v,a=sd>0?depth:0,b=depth-a;
 map(q(v,top),q(V,top),q(V,-1.27),q(v,-1.27),m,ambient);
 map(q(0,top,a),q(0,top,b),q(0,-1.27,b),q(0,-1.27,a),m,sideTone);
 if(z-at>110||height<3)return;
 if(filmMode){
  groundLevel(q,sd,width,depth,top,k,style,high);
  if(id==='jp'&&!high){
   face(q(0,top),q(width,top),q(width,top,depth),q(0,top,depth),[46,36,39]);
   ryokan(q,width,depth,top,seed);return
  }
 }
 const ledge=high?[56,69,103]:night?[52,50,57]:[159,144,119];
 for(const t of [top,high?top*.89:top*.24]){
  beam(q(-.13,t,-.16),q(width,t,-.16),.32,ledge);
  beam(q(-.13,t,-.16),q(-.13,t,depth),.32,ledge)
 }
 if(high){
  const emit=future?[110,236,255]:k%2?[246,153,97]:[155,179,235];
  beam(q(-.1,2,-.12),q(-.1,top,-.12),.093,emit);
  spark(q(0,top+.36),.84,'red',.71);
  return
 }
 if(['paris','brick','wood','villa'].includes(style)){
  const roof=style==='villa'?[143,75,49]:[46,48,58],ridge=top+(style==='wood'?3.1:2.3);
  face(q(-.47,top),q(width*.5,ridge),q(width*.5,ridge,depth),q(-.47,top,depth),roof);
  face(q(-.46,top),q(width*.5,ridge),q(width+.35,top),q(width,top-.1),mul(roof,.79));
 }
 for(let t=0;t<3;t++){
  const x=t*depth/3+.27,y=x+depth/3-.54,l=filmMode?min(4.49,top*.28):top*.19;
  const cloth=(t+k)%2?[90,32,32]:[22,52,49];
  face(q(-1.22,l-.28,x),q(0,l+.29,x),q(0,l+.29,y),q(-1.22,l-.28,y),cloth);
  beam(q(-1.22,l-.27,x),q(-1.22,l-.27,y),.067,[234,186,128]);
  if(night)spark(q(-.43,l-.43,x+2.2),1.97,'amber',.31,1.27)
 }
}

function tourTown(){
 const {side,urban,id,night,desert,future,old,L}=scene;
 const begin=floor((at-32)/12);
 for(let j=begin;j<begin+25;j++){
  const z=j*12,k=j+L.i*317;
  if(gallery(z+2)||gallery(z+9))continue;
  if(j%2===0)neighbourhood(z,j/2);
  if(!desert&&z>at-8&&z-at<211&&j%(old?4:3)===1){
   tourPole(z+1,-side);if(urban||j%2===1)tourPole(z+1,side)
  }
  if(mod(j,23)===5)milestone(z+4,floor(j/23));
  if(future&&mod(j,26)<4)gate(z);
  else if(!future&&(id==='jp'&&mod(j,53)===9||!old&&['au','uk','us','br','cn'].includes(id)&&mod(j,76)===22))gate(z);
  if(z>at+188||z<at-14)continue;
  for(const sd of [-1,1]){
   const u=rand(k*9-sd),v=rand(k*29+sd);
   let size=5.9+v*3.14;
   if(id==='ca'||id==='it')size*=1.33;
   const inland=sd!==side;
   if(desert?u<.26:inland?u<.85:u<(urban?.41:.22)){
    const pos=desert?9+u*40:inland?9.16+v*1.84:8.63;
    trees(z+2+u*7,pos*sd,k+sd,size)
   }
   if(inland&&!urban&&u<.77&&(!filmMode||id!=='jp'))trees(z+8,-side*(14+u*8),k+8,size*1.4)
  }
 }
}
// A single texture per pose. Distant performers share the same frame cache.
// Keep the atlas bounded on devices with limited memory.
const poses=new Map();
function actor(key,im,x,y,w,h,dim=96){
 if(!im)return;
 if(!poses.has(key)){
  if(poses.size>=158)poses.delete(poses.keys().next().value);
  poses.set(key,texture(buf(dim,dim,c=>c.drawImage(im,x,y,w,h,0,0,dim,dim)),2))
 }
 return poses.get(key)
}
function travellers(s){
 const {night,old,side,urban,desert}=scene;
 const people=night?rgb(.76,.75,.8):rgb(.92,.89,.89);
 street(s,at,(z,sd,type,off,size,n)=>{
  if(z<at-6||z>at+156||type!=='traffic'&&gallery(z))return;
  const ground=urban||['jp','in','br','it'].includes(scene.id)?.14:.032;
  const p=track(sd*off,ground,z);
  if(p[2]<.42||abs(p[0])-size>p[2]*cx/F)return;
  if(type==='ped'){
   if(z-at<48)settle(sd*off,z,.398,.546,ground+.016);
   if(walker(p,n.seed,n.dir,n.step,size,s.era,scene.id,night,n.partner,
    {x:sd*off,y:ground,z,dx:0,dz:n.dir,metres:z*n.dir}))return;
   const im=images['walk-'+n.id];if(!im)return;
   if(z-at<42){
    const mat=cached('footfall',()=>buf(64,64,c=>{
     const d=c.createRadialGradient(32,32,0,32,32,32);
     d.addColorStop(0,'#0d0921d2');d.addColorStop(.4,'#1f142e72');d.addColorStop(1,'#1b152e00');
     c.fillStyle=d;c.fillRect(0,0,64,64)
    }),3);
    const p=(u,v)=>track(sd*off+u,.154,z+v);
    map(p(-.47,.57),p(.47,.57),p(.47,-.57),p(-.47,-.57),mat,rgb(1),true)
   }
   const j=floor(fract(n.step)*12)+(n.dir<0?0:12),q=im.width/6;
   const m=actor('p'+n.id+'-'+j,im,(j%6)*q,floor(j/6)*q,q,q);
   card(p,size*1.07,size*1.07,m,people,.5,0,n.flip)
  }else if(type==='cafe'){
   if(!images.bistros||sd===side&&!desert||desert&&mod(floor(z/81),4)!==0)return;
   const st=styleOf(s.era),m=cached('cafe'+st,()=>buf(512,396,c=>atlas(c,'bistros',st,256,396,512,396)));
   if(filmMode)veranda(z,sd,m);else card(p,7.18,size,m,night?rgb(.96,.88,.83):rgb(1));
   if(night)spark(track(sd*10.27,2.68,z-.49),2.4,'amber',.41)
  }else if(type==='play'){
   if(z-at<48)settle(sd*off,z,.98,.87,ground+.017);
   if(roadsidePlay(s,n,z,p,size,people))return;
   const st=styleOf(s.era),im=images['act-'+st];if(!im)return;
   const t=n===2?clamp((60-(z-at))/55,.01,.714):time/(n?4.3:3.5)+z*.061;
   const j=floor(fract(t)*24)+24*n,q=im.width/8;
   const m=actor('a'+st+'-'+j,im,j%8*q,floor(j/8)*q,q,q,144);
   card(p,size,size,m,people)
  }else if(type==='pigeon'){
   const i=n.i,im=images[i?'bird0':'bird1'];if(!im)return;
   const fly=n.launch>.015,j=floor(fract(time*(fly?3.66:.61)+i*.23)*12)+(fly?12:0),q=im.width/6;
   const m=actor('b'+(!i)+'-'+j,im,j%6*q,floor(j/6)*q,q,q,72);
   card(track(sd*off,n.y-.16,z),.81,.81,m,people,.5,0,sd>0)
  }else if(type==='traffic'){
   const [a,b,iw,ih,w]=trafficFrames[n],hover=s.era===2;
   const m=cached('traffic'+n,()=>buf(iw,ih,c=>c.drawImage(images.traffic,a,b,iw,ih,0,0,iw,ih)));
   const y=hover?.55+.068*sin(2*time+z):.022;
   shadow(z,sd*off);
   card(track(sd*off,y,z),w,w*ih/iw,m,night?rgb(.8,.78,.87):rgb(.99));
   if(!old)for(let k of [-1,1])spark(track(sd*off+k*w*.335,y+.59,z-.1),.72,hover?'blue':'red',night?.84:.39,1.7)
  }
 })
}

// Atmosphere is distance based. Reflect the resolved sky, tower fronts,
// treeline and passing cars across the road plane, modulated by the grit UV.
const mist=Float32Array.from({length:1026},(_,j)=>min(.92,(1/(1+j*135/25600))**1.6));
function air(){
 const {van,haze,wet,night,lightX,old}=scene;
 const top=max(0,floor(van-F*.79)),bottom=min(h,ceil(van+.11*F));
 for(let y=top;y<bottom;y++){
  for(let x=0,k=y*w;x<w;x++,k++){
   const z=depth[k];if(!z||z>.040)continue;
   const v=dst[k],f=mist[(z*25600)|0];
   dst[k]=col(lerp(v&255,haze[0],f),lerp(v>>8&255,haze[1],f),lerp(v>>16&255,haze[2],f))
  }
 }
 if(filmMode&&images.aggregate&&(!scene.grid||Night.budget>380000||photoMode)){
  pavementLight();if(night||scene.future)rainSheen();return
 }
 if(wet<.10)return;
 const diff=max(12,F*.118);
 for(let y=max(1,van);y<h;y++){
  const y0=2*van-y;
  if(y0<1)break;
  const strength=wet*min(.81,.028+.57/(1+(y-van)/diff));
  for(let x=0,k=y*w;x<w;x++,k++){
   if(!wetDepth[k]||wetDepth[k]!==depth[k])continue;
   const grit=rough[k],r=grit&15,dy=(grit-68)*.2;
   const j=clamp(floor(y0+dy*1.75+(r-8)*.82),0,van-1)*w+clamp(x+((r-7)>>1),0,w-1);
   const ref=dst[j],q=dst[k],alpha=strength*(.53+.043*r);
   const h0=night?1.21:.84;
   const back=1-.77*alpha,lo=alpha*h0;
   dst[k]=col((q&255)*back+(ref&255)*lo,(q>>8&255)*back+(ref>>8&255)*lo,(q>>16&255)*back+(ref>>16&255)*lo)
  }
 }
 if(night||scene.future)rainSheen()
}
// Flocks and distant vehicles are atmospheric elements. Sample depth at their
// wing tips as well as their centres before compositing onto the final sky.
function openSky(x,y,r){
 if(y<=0||y>=h)return false;
 for(const q of [-1,-.5,0,.5,1]){
  for(const t of [-.42,.42]){
   const i=floor(x+q*r),j=floor(y+t*r);
   if(i>=0&&i<w&&j>=0&&j<h&&depth[j*w+i]>.0125)return false
  }
 }
 return true
}
// Distant bodies use a fixed world bearing and the same horizon as the
// panorama. The earlier screen-relative motion stuck to the rotating lens.
function skyBearing(angle,lift,size){
 const rel=angle-(scene.grid?yaw:0);
 if(cos(rel)<=0)return null;
 const x=cx+F*Math.tan(rel),r=F*size/max(.57,cos(rel));
 if(x<-r*2.2||x>w+r*2.2)return null;
 const y=scene.van-lift*F+(scene.grid?(x-cx)*Math.tan(bank):0);
 return y< -r||y>h+r?null:[x,y,r]
}
function airRoute(){
 for(let i=0;i<19;i++){
  const dir=i%2?1:-1;
  const theta=i*tau/19+dir*(time*.036+rand(i+131)*.16);
  const v=skyBearing(theta,.157+.239*rand(i+1)+.005*sin(time*.83+i),.011+rand(i+21)*.018);
  if(!v)continue;
  const [x,y,r]=v;
  if(!openSky(x,y,r))continue;
  // Hull, canopy and crossed fin. The brighter engine is aft.
  const u=r*dir;
  poly(ctx,[x-.85*u,y+.07*r,x-.73*u,y-.29*r,x-.4*u,y-.08*r,x+.41*u,y-.092*r,
   x+.94*u,y+.018*r,x+.5*u,y+.115*r,x-.35*u,y+.107*r],i%2?'#263758':'#283250');
  stroke(ctx,[x-.27*u,y-.086*r,x+.16*u,y-.16*r,x+.48*u,y-.074*r],'#768ab5',max(.57,.068*r));
  const tone=i%2?'#74edff':'#ff97f9';
  glow(ctx,x-.75*u,y,r*.93,r*.19,tone,.45);
  stroke(ctx,[x-1.09*u,y,x-.55*u,y],tone,max(.48,r*.061));
  if(fract(time*.97+i*.411)>.912)glow(ctx,x+.36*u,y-.1*r,r*.28,r*.23,'#fff1bc',.91)
 }
}
function thermals(){
 for(let j=0;j<3;j++){
  const bearing=[-.18,2.61,-2.06][j]+.019*time+(scene.id==='ke'?.755:0);
  for(let i=0;i<7;i++){
   // The leading pair glide while the trailing birds work to catch up.
   const row=(i+1)>>1,t=i+j*71,dir=i%2?-1:1;
   const drift=.007*sin(t+time*.87),rise=.005*sin(t*3+time*.8);
   const v=skyBearing(bearing-row*(.036+rand(t+82)*.018)+drift,
    .237+dir*.013*row+.006*rand(t+271)+rise,.0042+rand(t*12+88)*.0051);
   if(!v)continue;
   const [x,y,r]=v;
   if(!openSky(x,y,r))continue;
   const a=.5+.5*sin(time*2.17+t*1.59);
   const up=r*(.314+.67*a*sin(time*(7.8+i*.47)+t));
   stroke(ctx,[x-r,y-up,x-.38*r,y-up*.74-r*.12,x,y,
    x+.38*r,y-up*.74-r*.12,x+r,y-up],'#231e2e9c',max(.56,r*.178))
  }
 }
}
function accents(s){
 if(gallery(at-3))return;
 const {id,van,old,future,lightX,desert,night}=scene;
 if(!night&&!future){
  const y=van-.104*F+(scene.grid?(lightX-cx)*Math.tan(bank):0);
  if(lightX>-.15*w&&lightX<w*1.15&&y>0){
   const clear=!depth[floor(y)*w+clamp(floor(lightX),0,w-1)],scale=clear?1:.27;
   ctx.save();ctx.globalCompositeOperation='lighter';
   glow(ctx,lightX,y,.52*F,.32*F,'#ffac6d',scale*(desert||id==='br'||id==='fr'?.21:.075));
   glow(ctx,lightX,y,.44*F,.022*F,'#ffd5ac',scale*.051);
   for(let j=0;j<3;j++){
    const t=.75+j*.34,r=F*(j===0?.042:j===1?.085:.018);
    glow(ctx,lerp(lightX,cx,t),lerp(y,cy,t),r,r,j===1?'#89b0ff':'#9cffca',.052*scale)
   }
   ctx.restore()
  }
 }
 if(id==='no'){
  ctx.save();ctx.globalCompositeOperation='lighter';
  const tilt=scene.grid?Math.tan(bank):0;
  for(let j=0;j<60;j++){
   const x=w*(j+.5)/60,arc=(scene.grid?yaw:0)+Math.atan((x-cx)/F);
   const y=van+(x-cx)*tilt-F*(.248+.055*sin(arc*7+time*.47));
   if(!openSky(x,y,.025*w))continue;
   glow(ctx,x,y,w*.034,F*(.18+.053*sin(arc*19+time*.43)),'#3ce3b8',.033+.025*sin(time*.77+arc*13))
  }
  ctx.restore()
 }
 if(future)airRoute();
 else if(!night)thermals()
}
// Ground light is projected in metres beneath the car, independently of
// its camera. A wheel touching the street has a tight contact core. A car
// in the air keeps its moving penumbra but loses the contact cores.
const motorMasks=new Map();
function motorMask(kind,opacity){
 const size=48;
 let m=motorMasks.get(kind);
 if(!m){
  const n=size*size;
  const data=new Uint32Array(n),mask=new Uint8Array(n);
  const tire=kind==='tire',chassis=kind==='chassis',cast=kind==='cast';
  const colour=kind==='jet'?[37,177,245]:kind==='tail'?[242,26,15]:
   tire?[3,4,7]:cast?[23,22,45]:[7,9,17];
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
   const u=abs((x+.5)*2/size-1),v=abs((y+.5)*2/size-1);
   const r=u*u+v*v;
   const box=max(u,v)+max(0,min(u,v)-.52)*.31;
   const a=cast?1-ease((box-.57)/.43):chassis?1-ease((box-.42)/.58):
    tire?1-ease((r-.08)/.86):(.42*(1-ease(r))+.58*(1-ease(r*4.3)));
   mask[i]=round(250*a)
  }
  m={image:[{w:size,h:size,data,contact:true}],mask,colour:col(...colour)&0xffffff,step:-1};
  motorMasks.set(kind,m)
 }
 // Each stamp draws immediately. Bound storage to five small masks even
 // through a long jump and avoid allocating or uploading Canvas images.
 const step=round(clamp(opacity,0,1)*255);
 if(step!==m.step){
  const data=m.image[0].data;
  for(let i=0;i<data.length;i++)data[i]=m.colour|((m.mask[i]*step/255)<<24);
  m.step=step
 }
 return m.image
}
function motorGround(s,q){
 const trike=s.era===4,fly=s.era===2,gt=s.era===1;
 const air=max(0,s.air||0),rise=air+(fly?.29+.044*sin(time*2.4):0);
 const yaw=Night.slip,b=sin(yaw),c=cos(yaw);
 const wet=scene?.wet??.82,night=!scene||scene.night;
 const lightX=scene?.castX??((.5-(scene?.light??.5))*3),lightZ=scene?.castZ??-1.24;
 const dx=lightX*c-lightZ*b,dz=lightX*b+lightZ*c;
 function patch(k,alpha,x,z,rx,rz,a=0,b=1){
  if(alpha<.01)return;
  const vertex=(u,v)=>q(x+u*b+v*a,z+v*b-u*a);
  map(vertex(-rx,rz),vertex(rx,rz),vertex(rx,-rz),vertex(-rx,-rz),
   motorMask(k,alpha),rgb(1),true)
 }
 const width=trike?.65:fly?1.1:1.03;
 const length=trike?1.23:gt?2.19:2.02;
 const rear=trike?-1.22:gt?-.05:-.27;
 // Project the lower sill and cabin separately in the same direction as
 // the street furniture. Widen and soften the cast as its distance grows.
 const fade=1/(1+.48*rise+.11*rise*rise);
 const key=(night?.084:.35)*fade;
 patch('cast',key,dx*(rise+.51),rear+dz*(rise+.51),width*1.20+.14*rise,length*1.16+.15*rise);
 patch('cast',key*.86,dx*(rise+1.02),rear+dz*(rise+1.02),width+.21*rise,length*.73+.23*rise);
 patch('chassis',(trike?.54:fly?.53:.79)/(1+2.9*rise),0,rear,width*1.27+.36*rise,length*1.19+.3*rise);
 if(!fly){
  const seat=.93*(1-ease(air/.19));
  if(trike){
   patch('chassis',.26*seat,0,-.41,1.04,.44);
   patch('tire',seat,0,-2.13,.151,.31)
  }
  for(const side of [-1,1]){
   if(trike)patch('tire',seat*.91,side*.753,-.41,.143,.31);
   else{
    patch('tire',seat,side*(gt?.852:.753),gt?-1.31:-1.46,.309,.451);
    patch('tire',seat,side*(gt?.815:.735),gt?1.29:1.027,.29,.438)
   }
  }
 }
 if(!scene?.grid)return;
 // At night a wet street catches the tail lamps. Move the reflection
 // toward the actual viewing position, suppressing it from ahead.
 const eyeX=(cam[0]-hero[0])*c-(cam[2]-hero[2])*b;
 const eyeZ=(cam[0]-hero[0])*b+(cam[2]-hero[2])*c;
 const view=ease((-eyeZ-1.2)/2.61);
 const brake=clamp((Night.stopGlow-.19)/.76,0,1);
 const reflection=(night?.42:.172)*(.22+.78*wet)*(.17+.83*brake)/(1+4*air);
 if(fly)patch('jet',.19*ease(1-air/.88),0,-1.395,1.49,1.42);
 for(const sd of [-1,1]){
  const lamp=sd*(trike?.366:fly?.75:gt?.746:.58);
  const shift=clamp(.61/(max(.1,cam[1])+.61),0,.47);
  const u=eyeX-lamp,v=eyeZ+2;
  const dist=hypot(u,v)||1,bias=min(1.86,dist*shift);
  const a=lamp+(u/dist)*bias,d=-2+(v/dist)*bias;
  patch('tail',reflection*view,a,d,.41+.34*wet,.69+1.65*wet,u/dist,v/dist);
  if(fly){
   const thrust=(night?.37:.25)*(1+.24*(s.boost||0))*ease(1-air/1.26);
   patch('jet',thrust,sd*.763,-1.74,.66+.22*rise,.96+.39*wet+.23*rise);
   patch('jet',thrust*.42,sd*.763,-1.74,.225,.73+.44*wet)
  }
 }
}
// A swept, continuous upper hull for the hovercar. The winglets and the
// canopy follow distinct curves and catch the sky at different angles.
function glideDeck(s,body,light,view){
 const rows=[[-1.63,.995,.51,.75],[-1.31,1.032,.52,.93],[-.99,.994,.49,1.114],
  [-.67,.951,.455,1.236],[-.38,.926,.447,1.263],[-.07,.9,.42,1.182],
  [.28,.851,.393,.997],[.64,.813,.369,.706],[.95,.763,.335,.53],
  [1.28,.69,.304,.43],[1.47,.6,.287,.364],[1.58,.522,.277,.33],
  [1.789,.319,.231,.277],[1.854,.206,.218,.254],[1.91,.061,.21,.239],
  [1.925,0,.21,.238]];
 const position=s.free&&Number.isFinite(s.tyreTravel)?s.tyreTravel:at;
 for(const sd of [-1,1]){
  let prev;
  for(const [z,r,y,top] of rows){
   const spec=.55+.45*sin(1.41*z+sd*.73*min(1,r/.41)+.65*sin(view));
   const sheen=light*(.74+.26*spec);
   const tile=(x,h,col,k=1)=>vert(body(sd*x*r,h,z),mul(col,k*sheen));
   const seam=.44+.56*ease(abs(z-.04)/.142);
   const window=mul([54,76,105],seam*(.76+.35*cos(view+z)));
   // The chine must keep descending under the rail even at the tapered
   // bow. End the cyan inlay before it projects to a broken, subpixel line.
   const glow=1-ease((z-1.22)/.503);
   const ridge=.24+.76*glow;
   // Form the running light in the shoulder. A camera-facing strip
   // here would stand clear of the body in low profile shots.
   const lamp=ease((z-1.47)/.11)*(1-ease((z-1.79)/.064));
   const lit=lamp/sheen;
   const wall=min(1,(y-.046*ridge-.058)/.221);
   const keel=h=>.041+(h-.041)*wall;
   const highlight=1+.54*cos(2*z-view*2+position*.078);
   const row=[
    vert(body(0,top,z),mul([19,28,46],light*.81*seam)),tile(.28,top-.014,window),
    tile(.46,lerp(y,top,.84),[36,48,64]),tile(.566,lerp(y,top,.656),[128,149,163],highlight),
    tile(.648,lerp(y,top,.28)+.048*lamp,[15+127*lit,24+181*lit,31+199*lit]),
    tile(.666,y+.023*lamp,[52+100*lit,61+148*lit,74+165*lit]),
    tile(.701,y+.009,[42+61*glow,59+134*glow,73+148*glow]),tile(.718,y+.022,[34,40,52]),
    tile(.876,y+.113*ridge,[141,147,165],highlight),tile(.972,y+.154*ridge,[174,187,196]),
    tile(1,y+.124*ridge,[54,65,84]),tile(.971,y+.056*ridge,[31,41,53]),
    tile(.964,y+.046*ridge,[27+47*glow,46+176*glow,63+185*glow]),tile(.918,y-.046*ridge,[17,24,30]),
    tile(.917,keel(.262),[52,71,93]),tile(.944,keel(.207),[88,112,124],highlight),
    tile(.928,keel(.194),[26,38,57]),tile(.893,keel(.147),[18,26,42]),
    tile(.833,keel(.13),[86,98,119]),tile(.793,keel(.074),[52,65,71]),tile(.6,.041,[14,18,34]),
    tile(0,.041,[13,19,26])
   ];
   if(prev){
    for(let j=0;j<row.length-1;j++)
     mesh([prev[j].slice(),prev[j+1].slice(),row[j+1].slice(),row[j].slice()]);
    if(z<=1.47)beam(prev[4],row[4],.016,[15,24,36]);
    if(z>-.4&&z<.22)beam(row[0],row[2],.027,[13,17,24])
   }
   prev=row
  }
 }
}
// Rounded upright lamps sit above the wide rubber impact strip.
function coupeNose(side,shade,rim){
 const dark=[18,17,25],chrome=mul([174,174,189],shade);
 const red=mul([184,26,37],shade),edge=mul([246,76,62],shade);
 const band=[[.126,1.70,dark],[.178,1.805,dark],[.258,1.819,red],
  [.314,1.812,red],[.345,1.873,dark],[.418,1.884,[39,32,37]],
  [.447,1.861,dark],[.468,1.827,red],[.526,1.788,red],[.574,1.764,mul(edge,.79)]];
 // Join the valance to the actual bonnet vertices. Each housing is
 // formed by the rising fender, with no flat cylinder intersecting it.
 const positions=[0,.447,.605,.687,.782,.885,.957,1];
 const nose=(u,y,z)=>side(.705*u,y,z-(z-1.702)*u*u*.94);
 let last;
 for(let i=0;i<positions.length;i++){
  const u=positions[i];
  const column=band.map(([y,z,c])=>vert(nose(u,y,z),mul(c,1-.14*u*u)));
  column.push(rim[rim.length-1-i]);
  if(last)for(let j=1;j<column.length;j++)
   mesh([last[j-1].slice(),column[j-1].slice(),column[j].slice(),last[j].slice()]);
  last=column
 }
 // Close the corner all the way around the bumper. Two valance bands
 // share the same return at the bottom of the flared wheel arch.
 const corner=[0,1,2,2,3,4,5,6,7,8,9];
 for(let j=0;j<band.length;j++)
  mesh([last[j].slice(),rim[corner[j]].slice(),rim[corner[j+1]].slice(),last[j+1].slice()]);
 const grate=(x,y,z)=>side(x,y,z-.047*x*x);
 for(const y of [.207,.247,.287])beam(grate(0,y,1.827),grate(.312,y,1.827),.025,dark);
 const indicator=(u,t)=>vert(nose(u,.251+.051*t,1.826-.008*t),mul([249,127,39],(.82+.25*t)*(1.35-.5*u)));
 for(const [a,b] of [[.62,.72],[.72,.851]])
  mesh([indicator(a,0),indicator(b,0),indicator(b,1),indicator(a,1)]);
 const lens=(a,r,z=0)=>{
  const t=r*sin(a);return side(.551+r*cos(a),.608+t*.98,1.76-.31*t+z)
 };
 const light=scene.night?[241,237,207]:[126,144,159];
 const reflector=a=>vert(lens(a,.124,.009),mul(light,.61+.28*sin(a)+.14*cos(3*a+.37)));
 for(let i=0;i<20;i++){
  const a=i*tau/20,b=(i+1)*tau/20;
  face(lens(a,.136),lens(b,.136),lens(b,.136,-.023),lens(a,.136,-.023),dark);
  mesh([reflector(a),reflector(b),vert(lens(0,0,.028),mul(light,.93))]);
  beam(lens(a,.128),lens(b,.128),.017,chrome);
  beam(lens(a,.107,.017),lens(b,.107,.017),.009,dark);
  if(i>=3&&i<=6)beam(lens(a,.073,.023),lens(b,.073,.023),.024,[235,235,215])
 }
}
// The crane and boom can see both sides and the nose. Build continuous
// cross-sections in metres from the aft wheel arches to the front bumper.
// Keep the wheel cylinders clear of the curved rear panel in chase view.
function classicFlanks(s,body,level,view){
 const fly=scene.future,tint=scene.night?.69:.87+.15*level;
 const travel=s.free&&Number.isFinite(s.tyreTravel)?s.tyreTravel:at;
 const env=scene.vehicleSky;
 const key=env?env.sunDir-Night.slip:scene.light-.5;
 if(fly){glideDeck(s,body,tint,view);return}
 const dark=[13,14,22],edge=[27,31,45];
 const base=[193,23,39];
 const bright=[250,85,83];
 const rim=[255,167,138];
 const accent=[81,12,22];
 const hood=[187,34,56];
 const colour=(a,b,f)=>[lerp(a[0],b[0],f),lerp(a[1],b[1],f),lerp(a[2],b[2],f)];
 for(const sd of [-1,1]){
  const side=(x,y,z)=>body(sd*x,y,z);
  const keySide=.71+.29*max(0,sd*sin(key));
  const radiance=tint*keySide;
  if(sd*sin(view)>-.18)for(const [pivot,track] of [[-1.46,.753],[1.027,.735]]){
   const phase=travel/.312;
   const tire=(a,r,offset=0)=>side(track+(pivot<0?.133:.102)+offset,.314+sin(a)*r,pivot+cos(a)*r);
   const hub=tire(0,0,.011);
   for(let i=0;i<20;i++){
    const a=i*PI/10,b=a+PI/10;
    face(tire(a,.312),tire(b,.312),tire(b,.312,-.204),tire(a,.312,-.204),[15,15,21]);
    face(tire(a,.312),tire(b,.312),hub,hub,[21,20,27]);
    beam(tire(a,.204,.012),tire(b,.204,.012),.020,mul([139,150,173],tint*(.79+.28*sin(a))))
   }
   for(let i=0;i<5;i++){
    const a=i*tau/5-phase;
    beam(tire(a,.028,.017),tire(a,.183,.017),.039,mul([112,124,140],tint))
   }
  }
  let prev;
  for(let i=0;i<=24;i++){
   const t=i/24,z=-1.54+t*3.24;
   const width=.877+.057*cos(2.67*z+2.92)-.17*ease((z-.995)/.773);
   const d=min(abs(z+1.46),abs(z-1.027));
   const arch=.13+.565*(1-ease((d-.20)/.25));
   const line=.756-.217*ease((z-.67)/1.03);
   const glass=1-ease((z-.022)/.729);
   const crown=line+.058+.317*glass-.297*(1-ease((z+1.54)/.935));
   const w=width*(1-.187*glass);
   const strip=(x,y,c,glow=1)=>vert(side(x,y,z),mul(c,radiance*glow));
   const sun=.54+.46*cos(view+.68*sd+z*.83);
   const flare=(.5+.5*sin(travel*.124+sd*.6+z*1.95))**5;
   const heat=.655+.31*sun+.29*flare;
   const window=colour([17,26,47],scene.night?[64,94,124]:[161,104,131],.5*sun+.26*flare);
   const finish=colour(hood,rim,(.31+.39*flare)*sun);
   const pane=colour(finish,window,ease((z+1.384)/.36)*glass);
   const band=(i===7||i===8||i===14||i===15);
   const fender=ease((z-.79)/.91);
   const row=[
    strip(width*.872,arch*.97,edge),strip(width*.953,arch,accent),
    strip(width*.981,lerp(arch,line,.23),base,.58),strip(width,lerp(arch,line,.65),base,heat),
    strip(width,lerp(arch,line,.885),bright,.94),strip(width*.99,line,rim,.89),
    strip(width*.921,line+.026,base),strip(width*.90,line+.036,glass>.27?dark:hood),
    strip(lerp(width*.88,w,.33),lerp(line+.04,crown,.27),band?dark:pane),
    strip(w*.96,lerp(line+.045,crown,.71)+.043*fender,band?dark:pane),
    strip(w*(.88+.041*fender),lerp(line+.045,crown,.90)+.087*fender,colour(dark,base,fender),.89)
   ];
   const frontGlass=ease((z+.156)/.12)*(1-ease((z-.56)/.11));
   const upper=colour(finish,window,frontGlass);
   // Both flanks must share the same paint along their centreline.
   const centre=colour(hood,rim,.164+.088*sin(travel*.124+z*1.95));
   const top=colour(centre,scene.night?[26,39,62]:[42,48,69],frontGlass);
   row.push(strip(w*(.861-.011*fender),crown-.011+.14*fender,colour(bright,finish,fender)),
    strip(w*(.734+.018*fender),crown+.002+.149*fender,upper,1.41-.29*fender),
    strip(w*(.65+.009*fender),crown+.009+.119*fender,upper,1.29-.34*fender),
    strip(w*.581,crown+.016+.056*fender,upper,1.2-.36*fender),
    strip(w*.428,crown+.029,upper),vert(side(0,crown+.043,z),mul(top,tint*.768)));
   if(prev)for(let j=0;j<row.length-1;j++){
    const a=prev[j],b=prev[j+1],c=row[j+1],d=row[j];
    mesh([a.slice(),b.slice(),c.slice(),d.slice()])
   }
   if(prev){
    const xy=(a,j)=>a[j].slice(0,3);
    beam(xy(prev,7),xy(row,7),.015,glass>.4?dark:mul(rim,radiance*.68));
    beam(xy(prev,1),xy(row,1),.016,mul(base,.68));
    if(i===7||i===15)beam(xy(row,4),xy(row,1),.018,[51,8,24]);
    if(i===8)beam(xy(row,7),xy(row,10),.026,dark);
    if(i===11||i===16){
     const v=side(w*.758,crown+.023,z);
     beam(v,side(0,crown+.052,z),.029,edge)
    }
    if(i===9)beam(xy(row,4),xy(prev,4),.033,edge)
   }
   prev=row
  }
  coupeNose(side,tint*(.827+.114*cos(view)),prev)
 }
}
// The period rear plate supplies the leather and wood detail. A narrow
// three-wheeler, its suspension and a goggled driver support it in profile.
function cycleFrame(s,body,light,view){
 const travel=s.free&&Number.isFinite(s.tyreTravel)?s.tyreTravel:at;
 const key=(scene.vehicleSky?.sunDir??0)-Night.slip;
 const brass=mul([194,139,71],light),glint=mul([251,211,141],light);
 const pine=mul([29,64,54],light),leather=mul([54,31,24],light);
 const rubber=[22,21,23],steel=mul([87,79,71],light);
 const cell=(a,b,c,d,t)=>face(body(...a),body(...b),body(...c),body(...d),t);
 const line=(a,b,d,t)=>beam(body(...a),body(...b),d,t);
 // A sewn boat-tail body wraps under the seat and into the radiator.
 for(const sd of [-1,1]){
  const shade=light*(.68+.32*max(0,sd*sin(key)));
  let prev;
  for(const [z,w,y,top] of [[-2.024,.086,.567,.588],[-1.85,.218,.541,.642],
   [-1.58,.329,.412,.774],[-1.22,.424,.376,.997],[-.927,.443,.363,1.065],
   [-.607,.427,.356,1.036],[-.402,.367,.36,1.007],[-.214,.315,.39,.967],[.094,.267,.412,.89]]){
   const pt=(u,v,c)=>vert(body(sd*u*w,lerp(y,top,v),z),mul(c,shade));
   const seat=z>=-1.22&&z<=-.607;
   const band=[pt(0,0,[11,18,17]),pt(.71,.017,[19,34,24]),pt(.99,.41,[34,65,42]),
    pt(1,.67,[41,79,68]),pt(.99,.83,[79,109,88]),pt(.965,.95,[18,37,38]),
    pt(.932,.99,[53,36,29]),pt(.863,1,[103,80,59]),pt(.808,.947,seat?[29,24,21]:[33,64,38]),
    pt(0,seat?.87:1.016,seat?[23,21,19]:[91,132,112])];
   if(prev){
    for(let j=0;j<band.length-1;j++)mesh([prev[j].slice(),prev[j+1].slice(),band[j+1].slice(),band[j].slice()]);
    beam(prev[6],band[6],.02,brass)
   }
   prev=band
  }
  line([sd*.29,.37,-1.57],[sd*.28,.31,-.227],.045,steel);
  line([sd*.15,.356,-2.13],[sd*.29,.4,-1.43],.034,steel);
  for(const y of [.316,.426])line([sd*.706,.352,-.41],[sd*.218,y,-.643],.041,steel);
  const axle=[sd*.302,.684,.113];
  line([sd*.215,.442,.079],axle,.031,brass);
  line(axle,[sd*.302,.684,.197],.153,brass);
  const ring=a=>body(sd*.302+.065*cos(a),.684+.065*sin(a),.204);
  const bulb=body(sd*.302,.684,.211);
  for(let i=0;i<10;i++){
   const a=ring(i*PI/5),b=ring((i+1)*PI/5);
   face(a,b,bulb,bulb,glint);beam(a,b,.015,brass)
  }
  line([sd*.307,1.012,-.47],[sd*.307,1.453,-.525],.02,brass)
 }
 cell([-.261,.419,.097],[.261,.419,.097],[.261,.897,.097],[-.261,.897,.097],rubber);
 for(let i=-8;i<=8;i++)line([.028*i,.461,.105],[.028*i,.856,.105],i%8?.009:.022,i%8?steel:brass);
 line([-.237,.435,.102],[.237,.435,.102],.029,brass);
 line([-.237,.875,.102],[.237,.875,.102],.029,glint);
 line([-.738,.35,-.41],[.738,.35,-.41],.056,steel);
 for(const sd of [-1,0,1]){
  const r=sd?.348:.332,z=sd?-.41:-2.13,x=.753*sd,outer=sd||1;
  const wheel=(a,k,d=0)=>body(x+d*outer,r+.002+k*sin(a),z+k*cos(a));
  for(let j=0;j<20;j++){
   const a=j*PI/10,b=a+PI/10;
   const tread=(q,d,k=r)=>wheel(q,k,d);
   const shade=mul([36,32,30],.71+.29*sin(a));
   face(tread(a,-.054),tread(b,-.054),tread(b,.054),tread(a,.054),shade);
   for(const d of [-.018,.018])beam(tread(a,d,r+.001),tread(b,d,r+.001),.009,rubber);
   for(const side of [-.054,.054]){
    face(tread(a,side),tread(b,side),tread(b,side,r-.062),tread(a,side,r-.062),[29,24,23]);
    beam(tread(a,side,r-.063),tread(b,side,r-.063),.018,steel)
   }
   const t=a-travel/r;
   beam(wheel(t,.036),wheel(t,r-.06,j%2?.041:-.041),.007,steel);
   if(sd&&j<=9)face(tread(a,-.084,r+.056),tread(b,-.084,r+.056),tread(b,.084,r+.056),tread(a,.084,r+.056),pine)
  }
  beam(wheel(0,0,-.082),wheel(0,0,.078),.104,brass)
 }
 // A small lathe describes the wool coat, turned collar and flying cap.
 const coat=[164,107,61];
 function profile(parts){
  let prev;
  for(const [y,x,z,r,tint] of parts){
   const row=[];
   for(let j=0;j<12;j++){
    const a=j*PI/6,q=.73+.37*max(0,cos(a-key))+.08*cos(a-view);
    row.push(vert(body(x*sin(a),y,z+r*cos(a)),mul(tint,q*light)))
   }
   if(prev)for(let j=0;j<12;j++){
    const i=(j+1)%12;mesh([prev[j].slice(),prev[i].slice(),row[i].slice(),row[j].slice()])
   }
   prev=row
  }
 }
 profile([[.893,.251,-.969,.111,coat],[1.135,.325,-.955,.145,coat],
  [1.279,.315,-.965,.137,coat],[1.334,.204,-.964,.113,[191,136,85]],
  [1.361,.137,-.961,.112,[121,81,51]],[1.396,.137,-.956,.119,[183,127,73]],
  [1.413,.124,-.951,.134,[117,40,21]],[1.435,.092,-.944,.126,[101,39,22]]]);
 profile([[1.417,.075,-.929,.105,[107,68,39]],[1.46,.108,-.948,.129,[156,94,54]],
  [1.492,.121,-.941,.127,[177,109,71]],[1.507,.124,-.951,.136,[44,27,23]],
  [1.546,.126,-.954,.14,[45,33,25]],[1.559,.123,-.953,.143,[96,60,32]],
  [1.614,.113,-.963,.126,[101,62,43]],[1.653,.064,-.971,.069,[121,84,58]],
  [1.671,.002,-.977,.002,[152,102,63]]]);
 line([0,1.513,-.807],[0,1.478,-.783],.032,mul([187,123,79],light));
 for(const sd of [-1,1]){
  const elbow=[sd*.341,1.119,-.851],hand=[sd*.181,1.208,-.629];
  line([sd*.25,1.237,-.969],elbow,.126,mul(coat,light));
  line(elbow,hand,.116,mul(coat,.83*light));
  line(hand,[sd*.195,1.242,-.619],.087,leather);
  line([sd*.015,1.531,-.802],[sd*.091,1.531,-.832],.079,brass);
  line([sd*.019,1.531,-.79],[sd*.086,1.531,-.816],.058,[24,32,45]);
  line([sd*.028,1.549,-.786],[sd*.064,1.549,-.797],.009,[163,181,176]);
  line([sd*.115,1.539,-.905],[sd*.093,1.437,-.918],.033,leather);
  line([sd*.181,1.177,-.616],[0,1.137,-.612],.022,brass)
 }
 line([-.307,1.453,-.525],[.307,1.453,-.525],.019,glint);
 const glass=(x,y,z)=>vert(body(x,y,z),[147,174,182]);
 mesh([glass(-.305,1.036,-.474),glass(.305,1.036,-.474),glass(.305,1.445,-.525),glass(-.305,1.445,-.525)],
   [{w:1,h:1,data:[0x39010101]}],true);
 for(let i=0;i<16;i++){
  const wheel=a=>body(.208*cos(a),1.166+.196*sin(a),-.626-.068*sin(a));
  beam(wheel(i*PI/8),wheel((i+1)*PI/8),.027,leather)
 }
}
// The three historic/future rear skins each have a different footprint.
// Return a point on the unstressed vehicle in metres. The cyclecar's
// outboard wheels meet the ground at a different depth to the driven one.
function motorSkin(era,u,v,crane){
 const trike=era===4,fly=era===2,a=2*u-1,b=1-v;
 const w=trike?1.84:fly?2.26:2.09;
 if(trike){
  const outer=ease((abs(a)-.52)/.148);
  const y=w*.91*(b-.241*outer);
  const deck=-2.13+1.016*ease((b-.26)/.49)+.087*a*a;
  const radius=outer>.5?.348:.332;
  const tire=outer>.5?ease((abs(a)-.711)/.084):ease((.101-abs(a))/.034);
  const arc=Math.sqrt(max(0,y*(2*radius-y)));
  const z=lerp(deck,-.41,outer)-tire*arc;
  return [w*a*.5,y,z]
 }
 const deck=(fly?1.046:crane?.697:.484)*b*b*(1-.42*a*a);
 const tread=fly?0:ease((abs(a)-.68)/.21)*ease((v-.689)/.20);
 return [w*a*(.5-.033*tread),w*(fly?.567:.576)*b-(fly?0:.020),
  -2+.31*a*a+.66*b**5+deck+.158*tread]
}
function classic(s,crane=false){
 const {era,night,future}=scene,ride=rides[era],im=images[ride.asset];if(!im)return;
 const m=cached('body-'+era,()=>buf(1032,688,c=>c.drawImage(im,0,0,1032,688)),4);
 m[0].coachwork=true;
 const trike=era===4,boost=s.boost||0;
 const turn=Night.slip,st=sin(turn),ct=cos(turn);
 const hover=future?.29+.044*sin(time*2.4):.002;
 const steer=s.follow||0,ground=1-ease((s.air||0)/.44);
 const pitch=(s.front||0),lean=(future?.046:.019)*steer;
 const open=canopy(s.tire||0,at)*(1-gallery(at));
 const angle=scene.vehicleSky?scene.vehicleSky.sunDir-turn:scene.light-.5;
 const key=sin(angle),view=atan2((cam[0]-hero[0])*ct-(cam[2]-hero[2])*st,
  (hero[2]-cam[2])*ct+(hero[0]-cam[0])*st);
 // Keep the tread planted while the sprung mass follows lean, pitch and
 // landing compression. The coasting hovercar banks through a corner.
 function body(x,y,z){
  const suspension=pitch*z-x*lean-.041*(s.kick||0);
  const travel=future?suspension:lerp(suspension,
   clamp(suspension,-.055,.055)*ease((y-.03)/.65),ground);
  return P(hero[0]+x*ct+z*st,hero[1]+hover+y+grade(at)*z+travel,at+z*ct-x*st)
 }
 function point(u,t){return body(...motorSkin(era,u,t,crane))}
 if(trike)cycleFrame(s,body,night?.74:.86+.16*open,view);
 else classicFlanks(s,body,open,view);
 const paint=night?rgb(.72,.75,.87):rgb(.85+.17*open,.79+.18*open,.78+.17*open);
 const edge=.5+.36*sin(.39*view+.71*angle);
 const pass=.5+.41*sin((s.free&&Number.isFinite(s.tyreTravel)?s.tyreTravel:at)*.063+view*.72);
 const fall=night?.56:1;
 // Keep an extra row at each axle. The inboard and outboard tyres are
 // separate surfaces, with a rigid line of brass between the wheels.
 const rows=trike?20:10,cols=trike?40:20;
 let prev;
 for(let i=0;i<=rows;i++){
  const v=trike&&i===15?.759:i/rows,row=[];
  for(let j=0;j<=cols;j++){
   const u=j/cols;
   const spec=.42*max(0,1-abs(u-edge)/.24)**3+.22*max(0,1-abs(u-pass)/.19)**2;
   const metal=trike?ease((.31-abs(u-.5))/.1)*ease((v-.25)/.12):1;
   const shine=spec*(1-v)*metal*(.54+.46*open);
   const wrap=.89+.13*(.5+key*(u-.5))-.165*ease((v-.78)/.16);
   const colour=[paint[0]*wrap+shine*(.52+.48*fall),paint[1]*wrap+shine*.91,
    paint[2]*wrap+shine*(1.04-.27*fall)];
   row.push(vert(point(u,v),colour,u,v))
  }
  if(prev)for(let j=0;j<cols;j++)mesh([prev[j].slice(),prev[j+1].slice(),row[j+1].slice(),row[j].slice()],m,true);
  prev=row
 }
 const stop=clamp((Night.stopGlow-.21)/.79,0,1);
 for(const sd of [-1,1]){
  if(trike){
   // Brass lamps are mounted beside the tail, not on the driver's shoulders.
   const x=.5+sd*.197;
   spark(point(x,.546),.235+.098*stop,'red',.29+.56*stop);
   spark(point(x,.493),.081,'amber',night?.61:.32)
  }else if(future){
   // Four exposed thrusters and the swept red light bar use distinct cues.
   // A brake application brightens the red strip, boost feeds the jets.
   for(const [dx,dy,diameter] of [[.353,.606,.38],[.324,.778,.52]])
    spark(point(.5+sd*dx,dy),diameter*(1+.31*boost),'blue',.49+.34*boost,1.22);
   for(const d of [.13,.26,.39])
    spark(point(.5+sd*d,.642-.368*d),.22+.16*stop,'red',.096+.55*stop,1.45)
  }else{
   spark(point(.5+sd*.238,.68),.34+.17*stop,'red',.25+.72*stop,1.32);
   spark(point(.5+sd*.323,.68),.28+.18*stop,'red',.22+.52*stop,1.25)
  }
 }
}
// Rider camera and horse share the same stride clock. The rising trot has
// two vertical impulses, the gallop a longer suspension and a single gather.
// Separate camera travel from neck flexion to keep the horizon easy to read.
function saddle(s){
 const a=Number.isFinite(s.stride)?tau*fract(s.stride):s.gait||0;
 const pace=clamp(s.effort??s.speed/rides[3].max,0,1);
 const air=s.air||0,land=s.kick||0,free=scene.grid;
 const run=ease(s.speed/6)*(1-ease(air/.36))*(1-.67*land);
 const trot=ease((s.speed-6)/5)*(1-ease((s.speed-15)/6));
 // Hoof contacts arrive at 0 and .5 on the trot, and .43 and .59 for
 // the leading forelegs at speed. Load the saddle then rise in suspension.
 const race=ease((s.speed-16)/12);
 const gallop=.91*cos(a+.75)-.22*cos(2*a-1.52);
 const gait=lerp(lerp(sin(a-.38)+.27*sin(2*a+.72),gallop,race),-cos(2*a-.61),trot);
 const lift=run*(.014+.031*pace)*gait+.005*sin(time*1.88);
 const lateral=run*(.018-.009*pace)*sin(a+.81);
 const turn=clamp(free?.64*(s.turnRate||0)+.28*(s.follow||0):Night.slip*2.1+.55*(s.follow||0)+tourTurn(at,at+13)*1.1,-1,1);
 const look=(free?cineMount.orbit:Night.orbit)*.81+.088*turn;
 const angle=free?s.yaw:Night.slip*.66;
 const tilt=free?0:atan(grade(at));
 const leap=(s.front||0)*.4-.033*land;
 const sway=lateral+.08*turn+.003*cos(time*1.24);
 cam=[hero[0]+sway*cos(angle),hero[1]+2.19+lift-.085*land,at-(free?0:.3)-sway*sin(angle)];
 yaw=angle+look+.17*lateral;
 pitch=tilt+leap-.009+.127*lift;
 bank=-.053*turn+.26*lateral;
 cs=cos(yaw);sn=sin(yaw);cp=cos(pitch);sp=sin(pitch);co=cos(bank);si=sin(bank);
 F=min(h*(.997-.061*pace),w*1.176);cx=w*.5;cy=h*.48;
 scene.rider={a,pace,run,trot,lift,lateral,turn,look,leap,land,air}
}

// The coat, browband and reins are projected onto the curved neck in the
// rider's local coordinates. The poll moves about the withers. Each ear
// can swivel on its own base, and the reins sag on the outside of a bend.
function horse(s){
 if(!images.horse)return;
 const {a,pace,run,trot,lift,lateral,turn,look,leap,land,air}=scene.rider;
 const side=sin(look),front=cos(look);
 const size=min(.545*h,.92*w)/F;
 const top=max((.545+.012*pace)*h,h+.084*F-size*F);
 const drop=(top-cy)/F;
 const gather=lerp(sin(a+.6)+.15*sin(2*a+1.3),-.63*cos(2*a+.27),trot);
 const nod=(.025+.024*pace)*run*gather+.009*sin(time*1.88-.35)-.053*land;
 const reach=.027*run*sin(a-.86)+.035*ease(air/.64);
 const bend=.118*turn+run*.013*sin(a-.42)+.009*sin(time*.92)+.005*cos(time*2.29);
 const flick=sd=>{
  const t=mod(time+sd*1.42,sd<0?5.12:6.8);
  return (.27+.18*cos(time*.8))*ease(t/.13)*ease((.52-t)/.23)
   +.14*max(0,-turn*sd)+.055*sin(time*2.2+sd)+.045*run*sin(a+.42*sd)
 };
 const left=flick(-1),right=flick(1);
 const light=canopy(hero[0],at)*(1-gallery(at));
 const sun=scene.night?.17+.12*cos(.43*at):light;
 const coat=cached('chestnut',()=>buf(1024,1024,c=>c.drawImage(images.horse,0,0,1024,1024)),3);
 // Use one mip for the entire coat. Neighbouring facets must agree at a seam.
 const skin=[coat[clamp(round(Math.log2(1024/(F*size))),0,3)]];
 const base=rgb(.64+.4*sun,.7+.33*sun,.87+.17*sun);
 if(scene.night){base[0]*=.76;base[1]*=.8;base[2]*=.91}
 function neck(u,v){
  const x=u-.5,k=abs(x),sd=x<0?-1:1;
  const joint=1-ease((v-.19)/.88);
  const ear=max(0,.195-v)*ease((k-.048)/.056)*(sd<0?left:right);
  const rein=ease((v-.59)/.26)*ease((k-.18-(v-.59)*.24)/.076);
  const tension=rein*(1-.68*sd*turn);
  const mane=ease((.126-k)/.081)*ease((v-.18)/.15);
  const ripple=.011*sin(a-6*v)+.007*sin(time*14-11*v)+.005*sin(time*7.3-17*v);
  // Radius diminishes up the neck, with the raised crest closer to the eye.
  const depth=1.106-.514*v+.098*ease((k-.056)/.14)+.071*rein;
  const z=depth+joint*reach-.55*ear;
  const X=size*x*depth+joint*bend-lateral+sd*ear+pace*mane*(ripple-.045*turn)
   +sd*tension*(.013*run*sin(a+sd-.9)+.012);
  const Y=-(drop+v*size)*depth+joint*nod-lift*.49-.34*ear
   +turn*x*.049-tension*(.021+.013*run*sin(a+sd*.55));
  const dx=X*front-z*side,dz=X*side+z*front,dy=Y+dz*(leap*.47-.005);
  return [dx*co+dy*si,dy*co-dx*si,dz]
 }
 const n=filmMode?24:16;
 let prev;
 for(let i=0;i<=n;i++){
  const v=i/n,row=[];
  for(let j=0;j<=n;j++){
   const u=j/n;
   const sheen=1+.052*sin(6*u+2*v+turn)*sun+.034*sin(9*v-a)*run;
   row.push(vert(neck(u,v),mul(base,sheen),u,v))
  }
  if(prev)for(let j=0;j<n;j++){
   mesh([prev[j].slice(),prev[j+1].slice(),row[j+1].slice(),row[j].slice()],skin,true)
  }
  prev=row
 }
 scene.rider.neck=neck;scene.rider.sun=sun
}

// Flyaway hair trails behind the crest. Anchor the roots to the projected
// withers, so a glance to either side moves the whole animal out of view.
function mane(s){
 const {neck,sun,pace,a,turn,run}=scene.rider;
 if(!neck||!filmMode)return;
 const wind=pace*run;
 ctx.save();ctx.lineCap='round';
 // A trace of loose grit near the forelegs. Follow the lead change and
 // let each cloud fall away before the next stride. Keep stone roads clean.
 if((scene.desert||!scene.grid&&!scene.urban&&!scene.night)&&s.gaitMode>=3&&(s.air||0)<.04&&Number.isFinite(s.stride)){
  const force=wind*ease((s.speed-19)/24),cycle=s.stride;
  const contacts=typeof footfalls!=='undefined'?footfalls[s.gaitMode]:null;
  if(contacts)for(const [beat,foot,front] of contacts){
   if(!front)continue;
   const d=fract(cycle-beat),sd=foot*(s.lead||1);
   const seed=floor(cycle-beat)*57+sd*13;
   const edge=screen(neck(.5+.34*sd,.835));
   for(let j=0;j<9;j++){
    const p=fract(d+rand(seed+j)*.12),r=rand(seed+j+21);
    const x=edge[0]+sd*F*(.066+p*(.22+.28*r));
    const y=h+F*(.042-p*(1-p)*(.26+.5*r)),q=F*(.079+.16*p);
    if(x+q<0||x-q>w||y-q>h)continue;
    const strength=force*sin(p*PI)**2;
    if(j<3){ctx.globalAlpha=1;glow(ctx,x,y+q*.53,q,q*.78,'#edb778',strength*.105)}
    ctx.globalAlpha=strength*.47;
    ctx.strokeStyle=j%2?'#ffe7b1':'#62382b';
    ctx.lineWidth=max(.7,.0022*F*r);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+sd*F*.008,y+F*.018*(p-.5));ctx.stroke()
   }
  }
 }
 const count=Night.budget>412000?76:36;
 for(let i=0;i<count;i++){
  const r=rand(i+159),v=.171+.507*rand(i+542);
  const u=.51+(r-.57)*.104,p=neck(u,v);
  if(p[2]<near)continue;
  const sd=r>.71?1:-1,d=.07+.211*rand(i+116);
  const t=time*(7.81+.6*r)-v*8;
  const wave=sin(t)+.52*sin(t*1.6+4*r)+.52*sin(a-v*7);
  const dx=sd*(.054+.04*r+wind*.052)+wind*(.047*wave-.11*turn);
  const end=neck(u+dx,v+d);
  if(end[2]<near)continue;
  const [x,y]=screen(p),[ex,ey]=screen(end);
  const f=min(h*.58,w*.92);
  ctx.lineWidth=max(.54,f*(.0014+.0026*rand(i+224)));
  ctx.globalAlpha=.27+.29*rand(i+526);
  ctx.strokeStyle=i%4?'#170f0f':sun>.56?'#97603c':'#4e332b';
  ctx.beginPath();ctx.moveTo(x,y);
  ctx.bezierCurveTo(x+dx*f*.75,y-f*.059*wind,ex-dx*f*.6,ey-f*.073,ex,ey);ctx.stroke()
 }
 ctx.restore()
}
function tourFrame(s,hidden){
 if(!images[backdrop(s.land,s.era)]||!images.palm||!images.grit)return false;
 size(W,H,photoMode);routeTextures();
 at=s.z;time=s.time;scene=setupTour(s);
 try{
  hero=[s.tire,altitude(at),at,s.tire];aimSlope=Math.tan(Night.slip*.75);
  Night.stopGlow=hidden||scene.era===3?0:s.braking?1.08:.21;
  lens(s);glints.length=0;tourSky();tourRoad();
  shippingLane();if(filmMode){sailboats();outcrops();streetscape();rockShed()}
  tourTown();travellers(s);shoreline();
  air();exposure(s);
  const hood=Night.hood&&!photoMode&&s.running&&s.era!==3;
  if(!hidden&&s.era===3)horse(s);
  if(!hidden&&!hood&&s.era!==3){
   shadow(at,s.tire,Night.slip);
   if(s.era===1)player(s);else classic(s);
   smoothBody()
  }
  ctx.putImageData(frame,0,0);if(scene.night&&Night.budget>412000)scatter();
  flares(s,hidden);accents(s);
  if(hood&&!hidden){
   ctx.fillStyle=gradient(ctx,0,h*.94,0,h,scene.night?'#172036':'#718096','#111525');
   ctx.beginPath();ctx.moveTo(0,h);ctx.quadraticCurveTo(cx,h*.88,w,h);ctx.fill()
  }
  if(!hidden&&s.era===3)mane(s);
  ctx.fillStyle=falloff;ctx.fillRect(0,0,w,h);
  g.drawImage(buf3,0,0,W,H);
  if(['uk','jp','ca','no'].includes(scene.id)){
   const cover=gallery(at-3);
   if(cover<.999){
    g.save();g.globalAlpha=1-cover;particles(scene.id,time,s.speed);g.restore()
   }
  }
  return true
 }finally{scene=null}
}
function tourDrive(s,dt){
 scene=setupTour(s);try{drive(s,dt)}finally{scene=null}
}

function render(s,hidden){
 if(!images.skyline||!images.palm)return false;
 size(W,H,photoMode);miamiTextures();
 at=s.z;time=s.time;origin=Miami.sample(at);
 hero=[roadX(at)+s.tire,roadY(at),at,s.tire];
 aimSlope=Math.tan(Night.slip*.68);Night.stopGlow=hidden?0:s.braking?.98:.28;
 lens(s);glints.length=0;backdrop3D();
 road(s);city();water();traffic(s);pavementLight();rainSheen();exposure(s);
 if(!hidden){
  shadow(at,s.tire,Night.slip);
  if(!Night.hood||photoMode||!s.running){player(s);smoothBody()}
 }
 ctx.putImageData(frame,0,0);if(Night.budget>412000||photoMode)scatter();flares(s,hidden);
 if(Night.hood&&!hidden&&!photoMode&&s.running){
  ctx.fillStyle=gradient(ctx,0,h*.93,0,h,'#161928','#080c19');ctx.beginPath();
  ctx.moveTo(0,h);ctx.quadraticCurveTo(cx,h*.886,w,h);ctx.fill()
 }
 ctx.fillStyle=falloff;ctx.fillRect(0,0,w,h);
 g.drawImage(buf3,0,0,W,H);
 return true
}
function drive(s,dt){
 Night.launch+=dt;follow(s,dt);
 const ang=clamp((s.tire-(s.priorTire??s.tire))/max(dt,.001)/max(17,s.speed/3.6),-.21,.21);
 s.priorTire=s.tire;
 Night.slip=lerp(Night.slip,ang,1-exp(-dt*6));
 Night.dive=lerp(Night.dive,s.braking&&s.speed>3?.082:keys.up?-.04:0,1-exp(-dt*5));
 if(!Night.drag)Night.orbit*=exp(-dt*3.5)
}

// DISTRICT-BEGIN
// Montréal estates use the same local frame and dimensions as gridCars.
// Reuse the alloy face and tyre sidewall. The shallow spoke contrast
// softens aliasing at road speed between shutter samples.
function quayAlloy(){
 if(quayAlloy.insert)return quayAlloy.insert;
 const n=192,data=new Uint32Array(n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(2*i+1)/n-1,y=(2*j+1)/n-1,r=hypot(x,y),t=atan2(y,x);
  const a=abs(mod((t+.13*r)*7+PI,tau)-PI);
  let value=52+10*cos(103*r)+21*r;
  if(r<.18){
   const k=mod(t*5+PI,tau)-PI;
   value=hypot(r-.126,k*.118)<.026?39:r<.065?68:r<.081?217:156
  }else if(r>.754)value=31+4*cos(115*r)+6*cos(17*r);
  else if(r>.643)value=r>.73?91:r>.697?221:r>.665?156:43;
  else{
   // Seven paired spokes, machined edge, recessed rotor and a dark well.
   const blade=ease((.64-.34*r-a)/.28)+.55*ease((.34-abs(a-.448-.33*r))/.21);
   value=(r>.56?21:value)+blade*104
  }
  data[j*n+i]=col(value*.966,value,value*1.04)
 }
 return quayAlloy.insert=[{w:n,h:n,data,filter:true}]
}
function quayAxle(p,sd,d,phase,light,paint,detail){
 const rim=quayAlloy(),steps=detail?24:12,centre=p(sd*.982,.329,d);
 // Adjacent bevels share the same camera-space points. Rotate the rim's
 // texture coordinates only, so highlights stay fixed in the light's frame.
 const section=i=>{
  const t=i*tau/steps,c=cos(t),s=sin(t);
  const at=(r,u)=>p(sd*u,.329+r*s,d+r*c);
  return [at(.334,.724),at(.334,.937),at(.304,.97),at(.333,.946),at(.362,.957),
   at(.382,.945),detail?at(.369,.958):null,rgb(light*(.88+.19*s+.13*cos(t*2))),
   .5+.5*cos(t-phase),.5+.5*sin(t-phase)]
 };
 const rimPoint=a=>vert(a[2],a[7],a[8],a[9]);
 let a=section(0);
 for(let i=0;i<steps;i++){
  const b=section(i+1),k=.5*(i*tau/steps+(i+1)*tau/steps),s=sin(k);
  const shade=light*(.8+.22*cos(2*k-.9)+.15*s);
  if(s<.25)face(a[0],b[0],b[1],a[1],mul([17,18,22],.84+.28*s));
  face(a[1],b[1],b[2],a[2],mul([38,38,42],shade));
  mesh([rimPoint(a),rimPoint(b),vert(centre,rgb(light*.84),.5,.5)],rim);
  if(s>-.143){
   face(a[3],b[3],b[4],a[4],[14,12,16]);
   face(a[4],b[4],b[5],a[5],mul(paint,light*(.57+.67*s)));
   if(detail)face(a[4],b[4],b[6],a[6],mul([203,171,140],light*(.22+.43*s)))
  }
  a=b
 }
}
// One reusable reflection strip, consumed immediately by mesh. Pan the
// active panorama with the reflected view, then lay in the current season's
// canopy at a nearer, moving depth. This is a local environment approximation,
// not a recursive view of every passing object.
function quayFinish(env,nx,nz,glass){
 const {side,along,a,x,z,tree,light,paint,detail}=env;
 const W=detail?(nx?120:88):44,H=detail?(glass?40:26):16;
 const scratch=quayFinish.scratch??=new Uint32Array(120*40);
 const sky=scene.vehicleSky,offset=a+sky.bearing*sky.extent;
 const horizon=seaLine/skyline.h,normal=atan2(nx,nz);
 const reach=nx?.83:1.72,span=nx?(glass?2.76:3.74):1.42;
 const cross=x*cos(a+normal)-z*sin(a+normal);
 const facing=abs(nx*side+nz*along)/(hypot(side,along)||1);
 const sheen=.266+.303*(1-facing)**2;
 // Row terms are invariant across a strip. Keep double precision here so
 // the same input angles address the same source texels at every quality.
 const rows=quayFinish.rows??=new Float64Array(4*40);
 for(let j=0;j<H;j++){
  const t=(j+.5)/H,y=glass?t:(t<.28?t*2.7:.78+.21*t);
  rows[j]=horizon-.513+.551*y;
  rows[j+40]=.113+.88*y;
  rows[j+80]=glass?light*(.398+.11*(1-facing)+.07*(1-t)):
   sheen*(.20+1.15*max(0,1-abs(t-.147)*5.43)+.23*max(0,1-abs(t-.389)*8));
  rows[j+120]=((nz<0?151:105)+63*(1-facing)+23*(1-t))<<24
 }
 const tw=tree?.w||0,th=tree?.h||0,td=tree?.data,sw=skyline.w,sh=skyline.h,sd=skyline.data;
 for(let i=0;i<W;i++){
  const s=(i+.5)/W-.5;
  const ray=2*normal-atan2(side-nx*reach+nz*span*s,along-nz*reach-nx*span*s)-.34*s;
  const u=mod((offset+ray)/tau,1)*(skyline.w-1);
  const tu=tree?mod(cross*.106-s*span*.106+.64*sin(ray-normal)+.19,1)*(tree.w-1):0;
  const shift=.105*s*s+.044*sin(ray+.1)+.051*(1-facing);
  const gleam=(.5+.5*cos(a+ray-sky.sunDir))**54;
  for(let j=0;j<H;j++){
   const v=clamp(rows[j]+shift,.01,.994);
   const sample=sd[(v*sh|0)*sw+(u|0)];
   const leaf=td?td[(clamp(rows[j+40]+shift,0,.999)*th|0)*tw+(tu|0)]:0;
   const f=(leaf>>>24)/292,g=1-f;
   const r=(sample&255)*g+(leaf&255)*f,b=(sample>>16&255)*g+(leaf>>16&255)*f;
   const green=(sample>>8&255)*g+(leaf>>8&255)*f;
   const flash=gleam*g*max(0,1-abs(v-horizon+.17)*6);
   let pixel;
   if(glass){
    const k=rows[j+80];
    pixel=col(7+k*r+72*flash,13+k*green+58*flash,21+k*b+44*flash);
    pixel=(pixel&0xffffff)|rows[j+120]
   }else{
    const spec=rows[j+80];
    pixel=col(paint[0]+spec*r+87*flash,paint[1]+spec*green+69*flash,paint[2]+spec*b+44*flash)
   }
   scratch[i+W*j]=pixel
  }
 }
 return [{w:W,h:H,data:scratch,filter:!glass}]
}
function quayEstate(s,p,x,z,a,side,along,key,paint,roof,travel,light,tag){
 const range=hypot(side,along)||1,detail=F/range>40,night=scene.night;
 const front=along/range;
 const black=[15,16,20],trim=mul([185,183,171],light),steel=mul(trim,.61);
 const sun=scene.vehicleSky.sunDir-a;
 const farTop=mul([197,204,212],light),farBase=mul([83,98,106],light);
 const tree=s.history&&typeof Garden!=='undefined'?
  cached('maple-'+s.history.season+0,()=>Garden.crown(s.history.season,7),6)[2]:null;
 const env={side,along,a,x,z,tree,light,paint,detail};
 const rim=(w,y,rear,nose)=>[
  p(-w*.786,y,rear),p(w*.786,y,rear),p(w*.923,y,rear+.026),p(w*.982,y,rear+.102),
  p(w,y,rear+.235),p(w,y,nose-.235),p(w*.982,y,nose-.102),p(w*.923,y,nose-.026),
  p(w*.786,y,nose),p(-w*.786,y,nose),p(-w*.923,y,nose-.026),p(-w*.982,y,nose-.102),
  p(-w,y,nose-.235),p(-w,y,rear+.235),p(-w*.982,y,rear+.102),p(-w*.923,y,rear+.026)
 ];
 const shape=[
  [.782,.147,-1.929,1.936,.125],[.898,.211,-2.046,2.041,.266],
  [.925,.301,-2.098,2.082,.472],[.941,.378,-2.115,2.109,.764],
  [.94,.405,-2.098,2.099,.482],[.944,.579,-2.063,2.073,.647],
  [.948,.754,-2.051,2.034,.925],[.942,.81,-2.031,2.01,1.152],
  [.919,.865,-1.991,1.918,.889],[.86,.941,-1.918,1.536,1.01],
  [.715,roof,-1.493,.646,.718],[.687,roof+.041,-1.432,.591,1.171],
  [.582,roof+.064,-1.29,.462,1.027]
 ];
 const panels=shape.map(row=>rim(...row));
 const final=panels.at(-1);
 mesh(final.map(v=>vert(v,mul(paint,light*1.04))));
 const normals=[PI,2.98,2.61,2.07,PI/2,1.34,.96,.39,0,-.39,-.96,-1.34,-PI/2,-2.07,-2.61,-2.98];
 const panes=[];
 // A shell vertex is used by four adjacent panels. Project once using
 // mesh's order of operations. Keep arbitrary clipping on the full path.
 const projected=panels.map(row=>row.map(v=>{
  const f=1/v[2];
  return [cx+v[0]*f*F,cy-v[1]*f*F,f]
 }));
 const columns=shape.map(r=>(.941-r[1])/.794);
 const vertex=(q,c,u,v)=>[q[0],q[1],q[2],c[0],c[1],c[2],u*q[2],v*q[2]];
 for(let i=0;i<16;i++){
  const j=(i+1)%16,axis=i%4===0;
  const nx=i===4?1:i===12?-1:0,nz=i===8?1:i===0?-1:0;
  const facing=nx*side+nz*along,visible=axis&&facing>(nx?.71:1.33);
  const brightness=t=>light*(.77+.26*max(0,cos(t-sun)));
  const k=brightness(normals[i]),edge=brightness(normals[j]);
  const reflection=.22*(.5+.5*cos(normals[i]-sun))**12;
  const start=side*sin(normals[i])+along*cos(normals[i])<0?7:1;
  let gloss;
  const tone=(row,e,lacquer)=>{
   const gain=shape[row][4]*e;
   if(lacquer)return rgb(gain);
   const k=.076+max(0,1-abs(row-7)*.441)*.141+reflection;
   return [paint[0]*gain+62*k,paint[1]*gain+69*k,paint[2]*gain+75*k]
  };
  for(let r=start;r<shape.length;r++){
   const A=panels[r-1],B=panels[r],U=projected[r-1],V=projected[r];
   const a=U[i],b=U[j],c=V[j],d=V[i];
   const clipped=min(A[i][2],A[j][2],B[i][2],B[j][2])<near;
   if(!clipped&&!(r===10&&axis)){
    const l=min(w,a[0],b[0],c[0],d[0]),right=max(0,a[0],b[0],c[0],d[0]);
    const t=min(h,a[1],b[1],c[1],d[1]),bottom=max(0,a[1],b[1],c[1],d[1]);
    if(right<=0||l>=w||bottom<=0||t>=h||right-l<.22||bottom-t<.22)continue
   }
   if(r===10&&axis){
    if(visible)panes.push({i,nx,nz});
    else mesh([vert(A[i],farBase),vert(A[j],farBase),vert(B[j],farTop),vert(B[i],farTop)]);
    continue
   }
   // Materialize a strip only once an on-screen panel needs it.
   const lacquer=r<=9&&visible?(gloss??=quayFinish(env,nx,nz,false)):null;
   const ca=tone(r-1,k,lacquer),cb=tone(r-1,edge,lacquer),cc=tone(r,edge,lacquer),cd=tone(r,k,lacquer);
   const v=columns[r-1],t=columns[r];
   if(clipped)mesh([vert(A[i],ca,0,v),vert(A[j],cb,1,v),vert(B[j],cc,1,t),vert(B[i],cd,0,t)],lacquer);
   else{
    const A=vertex(a,ca,0,v),B=vertex(b,cb,1,v),C=vertex(c,cc,1,t),D=vertex(d,cd,0,t);
    tri(A,B,C,lacquer?.[0],false);tri(A,C,D,lacquer?.[0],false)
   }
  }
 }
 // Opaque cabin first so a change of angle reveals headrests and driver
 // in parallax. The facing panes are the only translucent surfaces.
 face(p(-.79,.936,-1.865),p(.79,.936,-1.865),p(.79,.936,1.517),p(-.79,.936,1.517),black);
 if(detail){
  // A small loft keeps the silhouette round from either side. Keep facial
  // values subdued behind the reflecting glass at this viewing distance.
  const loft=(x,z,rows,segments,coat)=>{
   let previous;
   for(let j=0;j<rows.length;j++){
    const [y,w,r,d]=rows[j],row=[];
    for(let i=0;i<segments;i++){
     const t=tau*i/segments;
     row.push(p(x+w*sin(t),y,z+d+r*cos(t)))
    }
    if(j)for(let i=0;i<segments;i++){
     const k=(i+1)%segments;
     face(previous[i],previous[k],row[k],row[i],coat(j,cos((i+.5)*tau/segments)))
    }
    previous=row
   }
  };
  for(const sd of [-1,1])for(const behind of [true,false]){
   const x=sd*.414,z=behind?-.947:-.089;
   const at=(y,d=0)=>p(x,y,z+d);
   beam(at(.881),at(1.071,-.067),.37,[27,23,25]);
   beam(at(1.046,-.06),at(1.191,-.089),.089,steel);
   const top=behind?1.255:1.309;
   loft(x,z,[[1.128,.101,.047,-.1],[top-.034,.115,.066,-.123],[top,.081,.051,-.13],
    [top+.012,0,0,-.134]],6,(j,k)=>mul([39,34,31],.81+.25*k+.09*j))
  }
  const person=(y,z)=>p(-.409,y,z);
  beam(person(.876,-.009),person(1.155,.08),.307,[28,37,46]);
  beam(person(1.065,.077),person(1.267,.119),.109,[81,54,41]);
  loft(-.409,.114,[[1.219,.036,.045,.05],[1.253,.071,.082,.02],[1.321,.087,.106,.011],
   [1.38,.093,.113,.001],[1.425,.079,.089,-.003],[1.447,.041,.051,-.004],[1.454,0,0,-.004]],
   8,(j,k)=>j>=4||k<-.32?mul([44,33,28],.86+.17*k):
    mul([117,78,53],(.68+.28*k)*(j===1?.67:1)));
  beam(person(1.303,.213),person(1.326,.209),.024,[108,72,49]);
  beam(p(-.486,1.336,.196),p(-.333,1.336,.196),.024,[46,37,32]);  for(let i=0;i<8;i++){
   const wheel=t=>p(-.409+.163*cos(t),.976+.157*sin(t),.618-.044*sin(t));
   beam(wheel(i*PI/8),wheel((i+1)*PI/8),.026,black)
  }
  for(const sd of [-1,1]){
   beam(p(-.409+sd*.148,1.102,.075),p(-.409+sd*.159,.969,.354),.093,[36,48,54]);
   beam(p(-.409+sd*.159,.969,.354),p(-.409+sd*.131,1.074,.562),.062,[81,53,36])
  }
 }
 for(const {i,nx,nz} of panes){
  const j=(i+1)%16,A=panels[9],B=panels[10];
  map(B[i],B[j],A[j],A[i],quayFinish(env,nx,nz,true),rgb(1),true);
  beam(A[i],A[j],.047,black);beam(B[i],B[j],.073,black);
  beam(A[i],B[i],.061,black);beam(A[j],B[j],.061,black);
  if(nx){
   const divide=(z0,z1,size)=>{
    beam(p(nx*.867,.941,z0),p(nx*.719,roof,z1),size,black);
    beam(p(nx*.877,.941,z0-size*.32),p(nx*.724,roof,z1-size*.32),.011,steel)
   };
   divide(-.263,-.26,.096);divide(-1.117,-.968,.078);
   beam(p(nx*.879,.941,-1.68),p(nx*.879,.941,1.293),.019,trim);
   beam(p(nx*.729,roof-.014,-1.28),p(nx*.729,roof-.014,.425),.013,trim)
  }else if(nz<0){
   if(detail)for(let k=1;k<7;k++){
    const t=k/8,y=lerp(.94,roof,t),d=lerp(-1.931,-1.506,t);
    beam(p(-.552,y,d),p(.552,y,d),.003,[70,62,57])
   }
   beam(p(-.108,.974,-1.919),p(.463,1.031,-1.881),.024,black);
   beam(p(-.09,.971,-1.937),p(.199,1.002,-1.923),.029,black);
   beam(p(-.36,roof-.009,-1.525),p(.36,roof-.009,-1.525),.026,[184,29,27])
  }
 }
 // Roof rails, painted fender lips, mirrors and door shut lines.
 for(const sd of [-1,1]){
  const at=(x,y,z)=>p(sd*x,y,z);
  beam(at(.574,roof+.071,-1.302),at(.574,roof+.071,.471),.044,black);
  beam(at(.574,roof+.087,-1.258),at(.574,roof+.087,.43),.019,trim);
  beam(at(.843,.956,.758),at(.997,1.028,.657),.051,black);
  beam(at(.936,1.041,.646),at(1.067,1.061,.614),.102,mul(paint,light*.87));
  beam(at(1.054,1.059,.614),at(1.097,1.062,.611),.076,mul(paint,light*.74));
  beam(at(.929,1.029,.606),at(1.074,1.051,.55),.074,black);
  beam(at(.946,1.03,.595),at(1.072,1.052,.536),.049,steel);
  beam(at(.937,1.078,.61),at(1.083,1.085,.576),.015,trim);
  if(sd*side>-.95){
   for(const d of [-1.29,1.33])quayAxle(p,sd,d,-travel/.334,light,paint,detail);
   beam(at(.931,.237,-.954),at(.931,.237,.991),.075,black);
   beam(at(.944,.271,-.954),at(.944,.271,.991),.018,steel);
   if(detail){
    for(const [z,y] of [[-.269,-.235],[-1.126,-.833],[.888,.897]]){
     const seal=mul(paint,.37);
     beam(at(.872,.936,z),at(.928,.865,z),.01,seal);
     beam(at(.928,.865,z),at(.958,.81,z),.01,seal);
     beam(at(.958,.81,z),at(.957,.599,z),.01,seal);
     beam(at(.957,.599,z),at(.951,.351,y),.01,seal)
    }
    for(const h of [-1.011,-.147]){
     beam(at(.961,.752,h),at(.961,.752,h+.196),.052,mul(paint,.29));
     beam(at(.974,.763,h),at(.974,.763,h+.18),.024,trim);
     beam(at(.976,.774,h),at(.976,.774,h+.112),.011,[241,232,205])
    }
    beam(at(.954,.677,-.996),at(.954,.677,1.01),.011,mul(trim,.69));
    beam(at(.954,.666,-.996),at(.954,.666,1.01),.014,mul(paint,.372))
   }
  }
  for(const end of [-1,1]){
   if(front*end<-.826)continue;
   const head=end>0,lens=head?[249,243,219]:[255,47,25],shell=head?[37,39,48]:[75,11,19];
   const lamp=(u,y,d=0)=>at(u,y,end*((head?2.066:2.085)+d));
   const strip=(u,v,y,h,d,col)=>face(lamp(u,y,d),lamp(v,y,d),lamp(v,y+h,d),lamp(u,y+h,d),col);
   strip(.399,.802,.584,.166,0,shell);
   strip(.419,.784,.607,.123,.006,head?steel:[157,17,15]);
   strip(.426,.781,.684,.033,.012,lens);
   strip(.719,.774,.626,.082,.013,lens);
   strip(.453,.547,.629,.036,.013,head?lens:[224,154,128]);
   strip(.568,.691,.629,.032,.013,head?lens:[245,39,24]);
   const turn=(y,d=0)=>at(.925+d,y,end*(head?1.941:1.963));
   const tip=(y,d=0)=>at(.958+d,y,end*(head?1.813:1.75));
   face(lamp(.801,.584),turn(.6),turn(.757),lamp(.801,.75),shell);
   face(turn(.6),tip(.657),tip(.751),turn(.757),shell);
   const marker=head?[229,133,33]:[234,39,25];
   face(lamp(.786,.627,.016),turn(.638,.014),turn(.716,.014),lamp(.786,.716,.016),marker);
   face(turn(.638,.014),tip(.692,.005),tip(.718,.005),turn(.716,.014),marker);
   const glare=ease((front*end-.09)/.63);
   if(glare>.003)spark(lamp(.698,.699,.026),head?(night?1.18:.68):.81,head?'white':'red',
    glare*(head?(night?.74:.16):(night?.466:.19)),1.53)
  }
 }
 if(front>0){
  face(p(-.409,.715,2.089),p(.409,.715,2.089),p(.369,.436,2.111),p(-.369,.436,2.111),black);
  for(let i=0;i<6;i++){
   const y=.47+.046*i,z=2.122-i*.005;
   beam(p(-.368,y,z),p(.368,y,z),i===5?.026:.013,i===5?trim:steel)
  }
  beam(p(-.743,.298,2.112),p(.743,.298,2.112),.091,black);
  beam(p(-.081,.579,2.123),p(.081,.579,2.123),.04,trim);
  beam(p(-.034,.579,2.127),p(.034,.579,2.127),.064,trim);
  for(const sd of [-1,1]){
   beam(p(sd*.76,.316,2.096),p(sd*.601,.315,2.126),.037,steel);
   beam(p(sd*.66,.792,2.037),p(sd*.589,.877,1.918),.011,mul(paint,.53))
  }
 }else{
  beam(p(-.624,roof+.014,-1.527),p(.624,roof+.014,-1.527),.043,mul(paint,.72));
  beam(p(-.766,.265,-2.114),p(.766,.265,-2.114),.089,black);
  beam(p(-.712,.319,-2.127),p(.712,.319,-2.127),.017,trim);
  beam(p(-.654,.392,-2.129),p(.654,.392,-2.129),.021,mul(paint,.38));
  beam(p(-.312,.481,-2.121),p(.312,.481,-2.121),.199,mul(paint,.471));
  beam(p(-.556,.773,-2.078),p(.556,.773,-2.078),.024,trim);
  beam(p(-.095,.674,-2.091),p(.095,.674,-2.091),.029,trim);
  beam(p(-.045,.665,-2.093),p(.045,.665,-2.093),.057,trim);
  beam(p(-.04,.665,-2.098),p(.04,.665,-2.098),.019,black);
  map(p(-.209,.554,-2.136),p(.209,.554,-2.136),p(.209,.394,-2.136),p(-.209,.394,-2.136),
   tag(key),rgb(night?.72:.94))
 }
}
function gridCars(s){
 if(scene.old)return;
 const night=scene.night,wet=scene.wet||0;
 const palette=[[103,128,158],[211,185,147],[159,38,30],[67,72,87],[190,181,176],[53,95,106]];
 const chrome=night?[114,132,156]:[163,164,164];
 const darkness=[16,17,25];
 // The traffic generator has a fixed set of lane keys. Keep the tiny
 // number plates independent of the limited shopfront texture cache.
 function tag(key){
  const tags=gridCars.tags??=new Map();
  if(!tags.has(key))tags.set(key,texture(buf(90,36,q=>{
   q.fillStyle='#172736';q.fillRect(0,0,90,36);
   q.fillStyle='#f0eacd';q.fillRect(3,3,84,30);
   q.font='bold 21px Arial';q.fillStyle='#243749';
   q.textAlign='center';q.fillText('SD '+key,45,26,76)
  }),3));
  return tags.get(key)
 }
 // Keep the car in the traffic simulation's own frame, with +z at its
 // nose. A change in camera bearing must never swap its axles or lights.
 function auto({x,z,a,key,speed,travel}){
  if(!nearCell(x,z,3.7,179))return;
  const center=P(x,.45,z);
  if(center[2]<1.8||!Night.hood&&center[2]<4.5&&abs(center[0])<1.3)return;
  const near=center[2]<44,close=center[2]<21;
  const b=sin(a),c=cos(a);
  const p=(u,v,d)=>P(x+c*u+b*d,.012+v,z+c*d-b*u);
  const side=(cam[0]-x)*c-(cam[2]-z)*b,along=(cam[0]-x)*b+(cam[2]-z)*c;
  const range=hypot(side,along)||1;
  const eye=side/range,front=along/range;
  const station=rand(key+2)>.59,paint=palette[mod(key,6)];
  const roof=1.304+.121*rand(key+71)+(station?.145:0);
  const keyLight=(scene.vehicleSky?.sunDir??0)-a;
  const sx=sin(keyLight),sz=cos(keyLight);
  const ref=.5+.5*cos(x*.084+z*.056+2*eye);
  const light=night?.53+.23*ref:.89+.104*ref;
  // A low-frequency wash of passing facades plus a narrower sun glint.
  const glint=(.5+.5*(eye*sx+front*sz))**12;
  const sky=night?[64,93,135]:[143,147,179];
  const stripe=mul(sky,.28+.29*ref+.24*glint);
  const baseGlass=night?[10,17,31]:[22,29,42],glassEdge=mul(stripe,1.38);
  if(near){
   // The road receives one moving penumbra, contact cores and, when
   // wet, two soft reflections at the visible end of the vehicle.
   const stamp=(mask,u,d,w,l,tint=rgb(1))=>{
    const q=(i,j)=>p(u+i*w,.026,d+j*l);
    map(q(-1,1),q(1,1),q(1,-1),q(-1,-1),mask,tint,true)
   };
   const dx=scene.castX??-.4,dz=scene.castZ??-1.27;
   stamp(motorMask('cast',night?.09:.27),.63*(dx*c-dz*b),.63*(dx*b+dz*c),1.19,2.31);
   stamp(motorMask('chassis',.74),0,0,1.21,2.42);
   for(const sd of [-1,1]){
    if(close)for(const d of [-1.29,1.33])stamp(motorMask('tire',.86),sd*.829,d,.28,.418);
    if(wet>.22&&abs(front)>.17){
     const head=front>0,m=head?1:-1;
     const fall=(night?.262:.097)*wet*ease((abs(front)-.17)/.65);
     // The jet stamp has a blue core. Neutralize its RGB for headlamps.
     const tint=head?[229/37,229/177,212/245]:rgb(1);
     stamp(motorMask(head?'jet':'tail',fall),sd*.66+eye*.51,m*2.68,.53,1.71,tint)
    }
   }
  }
  if(near&&station&&scene.L?.harbour&&s.era===1&&!s.trial&&Number.isFinite(travel)){
   quayEstate(s,p,x,z,a,side,along,key,paint,roof,travel,light,tag);
   return
  }
  const sill=station?.941:.884;
  const form=[
   [.704,.147,-1.938,1.925],[.891,.234,-2.04,2.038],[.943,.471,-2.081,2.106],
   [.931,.769,-2.067,2.002],[.859,sill,station?-1.918:-1.767,1.536],
   [.715,roof,station?-1.369:-.866,.546],[.662,roof+.059,station?-1.219:-.696,.364]
  ];
  const directions=[-sz,.61*sx-.79*sz,.89*sx-.46*sz,sx,.84*sx+.54*sz,sz,
   -.84*sx+.54*sz,-sx,-.89*sx-.46*sz,-.61*sx-.79*sz];
  const lows=[0,.19,.41,.53,1.173,.49,1.08],highs=[0,.33,.487,.879,.86,.72,1.27];
  let last;
  for(let j=0;j<form.length;j++){
   const [r,y,u,v]=form[j],k=j===5?.092:.045;
   const ring=[p(-r*.745,y,u),p(r*.745,y,u),p(r*.949,y,u+k),p(r,y,u+.25),
    p(r,y,v-.26),p(r*.855,y,v),p(-r*.855,y,v),p(-r,y,v-.26),p(-r,y,u+.25),p(-r*.949,y,u+k)];
   if(last)for(let i=0;i<10;i++){
    const n=(i+1)%10,glazed=j===5&&(i===0||i===3||i===5||i===7);
    if(glazed){
     if(close){
      const pane=(u,t)=>last[u].map((v,k)=>lerp(v,ring[u][k],t));
      const horizon=.44+.16*eye;
      const l=pane(i,horizon),r=pane(n,horizon+.037);
      const gloss=mul(stripe,.72+.19*cos(i+ref));
      mesh([vert(last[i],baseGlass),vert(last[n],baseGlass),vert(r,gloss),vert(l,stripe)]);
      mesh([vert(l,glassEdge),vert(r,stripe),vert(ring[n],baseGlass),vert(ring[i],stripe)])
     }else mesh([vert(last[i],baseGlass),vert(last[n],darkness),vert(ring[n],stripe),vert(ring[i],stripe)]);
    }else{
     const exposure=light*(.78+.31*max(0,directions[i]));
     const a=mul(paint,lows[j]*exposure),q=mul(paint,highs[j]*exposure);
     mesh([vert(last[i],a),vert(last[n],a),vert(ring[n],q),vert(ring[i],q)])
    }
   }
   last=ring
  }
  mesh(last.map(pt=>vert(pt,mul(paint,light*(1.04+.26*glint)))));
  // Draw the housings at both ends. Only the flare depends on viewing
  // angle. It fades away at grazing incidence instead of crossing over.
  for(const sd of [-1,1]){
   for(const head of [false,true]){
    const end=head?1:-1;
    const lens=head?(night?[203,214,236]:[146,156,168]):[163,19,17];
    const lamp=(u,v,h=0)=>p(sd*u,v,((head?2.075:2.099)+h)*end);
    const A=lamp(.786,.709);
    if(near){
     // Recess each lens in a fixed, shallow wrap at the fender.
     const line=(u,v,y,h,t,col)=>face(lamp(u,y,t),lamp(v,y,t),lamp(v,y+h,t),lamp(u,y+h,t),col);
     line(.444,.833,.616,.15,0,head?darkness:[64,14,18]);
     line(.463,.811,.645,.087,.005,mul(lens,.576));
     line(.463,.818,.713,.024,.009,head?[242,238,218]:[255,48,31]);
     line(.512,.618,.665,.044,.009,lens);
     line(.661,.781,.665,.033,.009,head?[245,232,208]:[255,92,57]);
     const corner=h=>p(sd*.927,h,end*(head?1.961:2.037));
     const side=h=>p(sd*.949,h,end*(head?1.852:1.879));
     const indicator=head?[197,88,27]:[138,18,12];
     face(lamp(.832,.63),corner(.645),corner(.736),lamp(.832,.74),indicator);
     face(corner(.645),side(.661),side(.735),corner(.736),indicator)
    }else beam(A,lamp(.469,.698),.143,lens);
    const glare=ease((front*end-.09)/.63);
    if(glare>.003)spark(A,head?(night?1.18:.68):.81,head?'white':'red',
     glare*(head?(night?.74:.16):(night?.466:.19)),1.53)
   }
   if(!near)continue;
   beam(p(sd*.802,.921,.614),p(sd*.987,1.026,.655),.046,darkness);
   beam(p(sd*.936,1.024,.677),p(sd*1.095,1.038,.612),.093,mul(paint,.912*light));
   beam(p(sd*.927,1.019,.603),p(sd*1.06,1.032,.561),.052,stripe);
   beam(p(sd*.87,sill,-.245),p(sd*.72,roof,-.24),.069,darkness);
   beam(p(sd*.902,.238,-1.07),p(sd*.902,.238,1.05),.062,darkness);
   beam(p(sd*.876,sill,-1.489),p(sd*.876,sill,1.257),.023,chrome);
   if(close){
    beam(p(sd*.941,.739,-1.082),p(sd*.94,.737,-.91),.021,chrome);
    beam(p(sd*.94,.736,-.125),p(sd*.939,.729,.085),.028,chrome);
    beam(p(sd*.945,.76,-.221),p(sd*.955,.399,-.221),.012,darkness);
    beam(p(sd*.951,.588,-1.03),p(sd*.951,.61,1.04),.018,mul(paint,light*1.16));
    beam(p(sd*.93,.282,-.961),p(sd*.93,.282,.96),.032,mul(paint,light*.47))
   }
   for(const d of [-1.29,1.33]){
    const n=close?16:8;
    const tire=(u,r=.334,q=0)=>p(sd*(.949+q),.329+r*sin(u),d+r*cos(u));
    const hub=tire(0,0,.021);
    for(let j=0;j<n;j++){
     const a=j*tau/n,b=(j+1)*tau/n;
     face(tire(a),tire(b),tire(b,.334,-.225),tire(a,.334,-.225),darkness);
     face(tire(a),tire(b),hub,hub,[23,24,29]);
     if(close&&sd*eye>-.3){
      if(j<n/2)beam(tire(a,.356,.016),tire(b,.356,.016),.026,mul(paint,light*(.78+.37*sin(a))));
      const shaft=mul([80,86,94],light*(.8+.19*sin(a)));
      face(tire(a,.211,.019),tire(b,.211,.019),hub,hub,shaft);
      beam(tire(a,.214,.024),tire(b,.214,.024),.017,mul(chrome,.83+.24*sin(a)))
     }
    }
    if(close&&sd*eye>-.3)for(let j=0;j<6;j++){
     const phase=j*tau/6-s.time*speed/.334;
     beam(tire(phase,.051,.03),tire(phase,.194,.03),.041,mul(chrome,.76))
    }
   }
  }
  if(near){
   beam(p(-.747,.281,-2.09),p(.747,.281,-2.09),.073,darkness);
   face(p(-.431,.646,2.123),p(.431,.646,2.123),p(.393,.43,2.123),p(-.393,.43,2.123),darkness);
   for(const y of [.467,.524,.581,.643])beam(p(-.413,y,2.132),p(.413,y,2.132),.016,mul(chrome,y>.6?.86:.29));
   beam(p(-.693,.296,2.092),p(.693,.296,2.092),.084,darkness);
   beam(p(-.306,.455,-2.114),p(.306,.455,-2.114),.21,mul(paint,light*.54));
   beam(p(-.57,.761,-2.086),p(.57,.761,-2.086),.04,[55,20,21]);
   beam(p(-.53,.783,-2.088),p(.53,.783,-2.088),.012,[202,42,32])
  }
  if(near&&front<0)map(p(-.209,.55,-2.119),p(.209,.55,-2.119),p(.209,.39,-2.119),p(-.209,.39,-2.119),
   tag(key),rgb(night?.72:.94))
 }
 for(const v of Arcade.traffic(s.time)){
  if(!s.trial||v.other)auto(v)
 }
}

// The Strand. Each lot has an address-independent material identity. The
// corners wrap, so a building stays the same as the driver rounds a turn.
const strandSides=[[0,-1],[1,0],[0,1],[-1,0]];
const strandSigns=['AZURE','BRISA','GELATO','HOTEL','CASA','PALMS','LUNA','CUBA'];
const strandColors=['#064e54','#542f2c','#66332b','#103f45','#3b2734','#452438','#212b3e','#2d4532'];
function strandFacade(k,tower){
 const image=images[tower?'strandrise':'strand'];
 if(!image||k>3)return towerMaterial((tower?4:0)+(k&3));
 return cached('strand-'+(tower?4:0)+k,()=>{
  const nw=tower?384:768,nh=tower?1024:512;
  const x=tower?k*nw:(k%2)*nw,y=tower?0:(k>>1)*nh;
  return buf(nw-6,nh-6,(q,w,h)=>{
    q.drawImage(image,x+3,y+3,w,h,0,0,w,h);
    // Recessed ground floor and contact shadows under each cornice.
    q.fillStyle=gradient(q,0,0,w,0,'#22192a28','#e9985d03','#17193222');q.fillRect(0,0,w,h);
    if(!tower){
      q.fillStyle=gradient(q,0,h*.91,0,h,'#40313d00','#32203344');q.fillRect(0,h*.91,w,h*.09);
      q.fillStyle=gradient(q,0,0,0,17,'#16132770','#17092300');q.fillRect(0,0,w,17)
    }
  })
 },5)
}
function strandBlade(k){
 return cached('strand-blade-'+k,()=>buf(89,440,(q,w,h)=>{
  q.fillStyle='#221c22';q.fillRect(0,0,w,h);
  q.fillStyle=strandColors[k];q.fillRect(3,3,w-6,h-6);
  const m=strandSigns[k],col=['#61f7f2','#ffc97b','#ffcea0','#cceeff','#ffd27b','#ffb990','#d0f9ff','#ffa278'][k];
  q.shadowBlur=9;q.shadowColor=col;q.lineWidth=2.5;q.strokeStyle=col;q.strokeRect(7,7,w-14,h-14);
  q.fillStyle=col;q.textAlign='center';q.textBaseline='middle';q.font='bold 58px DM, sans-serif';
  for(let t=0;t<m.length;t++)q.fillText(m[t],w*.5,19+(h-38)*(t+.5)/m.length,62)
 }),4)
}
function strandLinen(k){
 return cached('strand-awning-'+k,()=>buf(384,89,(c,w,h)=>{
  c.fillStyle=['#22615e','#894339','#64452f','#36515e'][k];c.fillRect(0,0,w,h);
  c.fillStyle=(k&1)?'#f5e5cc':'#1026274a';
  for(let x=0;x<w;x+=32)c.fillRect(x,0,(k&1)?16:3,h);
  c.fillStyle=gradient(c,0,0,0,h,'#050f305f','#ffcca033','#19142632');
  c.fillRect(0,0,w,h);c.fillStyle='#efcca3';c.fillRect(0,h-5,w,3)
 }),5)
}
function strandLight(nx,nz,d){
 const sun=.48-.35*nx+.32*nz;
 const fog=ease((d-34)/242);
 return [.77+.34*sun-.105*fog,.747+.227*sun+.012*fog,.795+.117*sun+.105*fog]
}
function strandShop(x,z,nx,nz,variant,seed,lot,cornice){
 const ortho=(cam[0]-x)*nx+(cam[2]-z)*nz;
 if(ortho < -1.7)return;
 const C=P(x,4,z),d=hypot(x-cam[0],z-cam[2]);
 if(C[2]<-12||abs(C[0])>13+max(0,C[2]+12)*(cx/F+.025))return;
 const p=(u,y,n=0)=>P(x-nz*u+nx*n,y,z+nx*u+nz*n);
 const tone=strandLight(nx,nz,d),k=variant&3;
 const cap=[208*tone[0],190*tone[1],168*tone[2]],r=9.4,b=.147;
 const mat=strandFacade(variant,false);
 const lintel=variant>=4?[.31,.43,.36,.37][k]:[.263,.264,.336,.325][k];
 const a=cornice-.05,level=a*lintel;
 map(p(-r,a),p(r,a),p(r,b),p(-r,b),mat,mul(tone,variant>3?1.18:1));
 if(d>128)return;
 // Return walls, corner quoin, roof parapet, limestone belt course.
 const dark=mul(cap,.53),gold=mul(cap,1.06);
 if(d<90){
  const adj=cam[2]*nx-cam[0]*nz-z*nx+x*nz;
  const side=adj<0?-1:1;
  if(abs(adj)>r){
   const e=side*r;
   map(p(e,a),p(e,a,-2.9),p(e,b,-2.9),p(e,b),mat,mul(tone,.67));
   face(p(e,a,.08),p(e,a,-.4),p(e,b,-.4),p(e,b,.08),dark)
  }
 }
 beam(p(-r,a,.135),p(r,a,.135),.25,cap);
 beam(p(-r,a-.24,.16),p(r,a-.24,.16),.145,dark);
 if(d>76)return;
 for(const sd of [-1,1]){
  beam(p(sd*(r-.11),.18,.041),p(sd*(r-.11),a,.041),.29,cap);
  beam(p(sd*(r-.34),.18,.041),p(sd*(r-.34),a,.041),.09,dark)
 }
 if(variant!==2&&variant!==5){
  face(p(-r,level+.09,.33),p(r,level+.09,.33),p(r,level-.03,.33),p(-r,level-.03,.33),gold);
  face(p(-r,level-.03,.33),p(r,level-.03,.33),p(r,level-.03),p(-r,level-.03),dark)
 }
 // Glass canopies, awnings and perpendicular signs are independent meshes
 // at street scale. The layer nearest the camera changes as it passes.
 const cloth=variant===2||variant===1&&lot%3;
 if(d<64){
   const shadow=cached('strand contact',()=>buf(16,128,(c,w,h)=>{
    c.fillStyle=gradient(c,0,0,0,h,'#0f081fad','#180f214f','#1a091a21','#27132b00');
    c.fillRect(0,0,w,h)
   }));
   map(p(-r,.167,.015),p(r,.167,.015),p(r,.167,2.3),p(-r,.167,2.3),shadow,rgb(1),true);
   if((seed&2)&&d<48)strandPots(p,variant,tone,d);
 }
 if(cloth){
  const awning=strandLinen((seed>>1)&3),width=variant===5?2.85:2.76;
  const rim=variant===5?level-.82:level-.45;
  for(let j=-1;j<=1;j++){
   const center=j*(variant===5?6.05:6.22),a=center-width,v=center+width;
   map(p(a,rim+.23,.03),p(v,rim+.23,.03),p(v,rim-.23,1.27),p(a,rim-.23,1.27),awning,tone);
   map(p(a,rim-.23,1.27),p(v,rim-.23,1.27),p(v,rim-.45,1.27),p(a,rim-.45,1.27),awning,mul(tone,.76));
   if(d<39){
    face(p(a,rim+.23,.02),p(a,rim-.4,1.26),p(a,rim-.42,.02),p(a,rim+.15,.02),dark);
    face(p(v,rim+.23,.02),p(v,rim-.4,1.26),p(v,rim-.42,.02),p(v,rim+.15,.02),dark);
    for(let i of [a+.13,v-.13])beam(p(i,rim-.85,.03),p(i,rim-.34,1.16),.057,[65,56,54])
   }
  }
 }else if(variant!==4&&variant!==7&&variant!==5){
   const width=2.72,trim=level-.21;
   face(p(-width,trim,.08),p(width,trim,.08),p(width,trim,1.31),p(-width,trim,1.31),dark);
   face(p(-width,trim,1.31),p(width,trim,1.31),p(width,trim+.17,1.31),p(-width,trim+.17,1.31),cap);
   beam(p(-width,trim-.025,1.32),p(width,trim-.025,1.32),.041,[251,199,136]);
   for(let sd of [-1,1]){
    const u=width*sd;
    beam(p(u,trim+.55,.01),p(u,trim+.13,1.28),.052,[53,51,52]);
    if(d<36)spark(p(u*.69,trim-.10,.88),.43,'amber',.43,1.65)
   }
 }
 if((seed&3)===1||variant===2)return;
 const u=seed%2?8.21:-8.21,hi=(seed%3===1?7.8:7.12),lo=hi-3.77;
 const dir=((cam[2]-z)*nx-(cam[0]-x)*nz>u)?1:-1;
 const sign=strandBlade((seed>>5)&7),outer=1.25,inner=.36;
 const i=dir>0?outer:inner,o=dir>0?inner:outer;
 for(let e of [hi-.25,lo+.22])beam(p(u,e),p(u,e,.51),.09,[52,46,46]);
 map(p(u,hi,i),p(u,hi,o),p(u,lo,o),p(u,lo,i),sign,rgb(1.08,1.05,1.04));
 beam(p(u,lo,outer),p(u,hi,outer),.093,[77,61,56]);
 if(d<42)spark(p(u,hi-.3,outer+.075),.829,k===3?'blue':'amber',.19)
}
// Sunlit boxwood clipped into individual ceramic planters. Canopy and
// masonry are separate, with short shadows on the limestone pavement.
function strandPots(p,k,tone,d){
 if(!images['leaf-3'])return;
 const m=cached('strand laurel',()=>buf(196,162,(c,w,h)=>{
  const im=images['leaf-3'];
  c.drawImage(im,0,0,im.width,im.height*.816,0,0,w,h);
  c.globalCompositeOperation='source-atop';
  c.fillStyle=gradient(c,0,0,0,h,'#ffd29030','#253f190f','#141726b0');c.fillRect(0,0,w,h)
 }));
 for(let sd of [-1,1]){
  const x=sd*(k===2?3.11:6.52),a=x-.37,b=x+.37;
  const paint=k%2?[116,69,49]:[177,153,122],slab=mul(paint,.68);
  map(p(a-.27,.17,.19),p(b+.28,.17,.19),p(b+.28,.17,1.39),p(a-.27,.17,1.39),tex.shadow,rgb(.74),true);
  face(p(a,.78,1.05),p(b,.78,1.05),p(b-.06,.17,.99),p(a+.06,.17,.99),paint);
  for(let q of [-1,1]){
   const v=x+q*.37;
   face(p(v,.78,.31),p(v,.78,1.05),p(v-.06*q,.17,.99),p(v-.06*q,.17,.37),slab);
   beam(p(v,.78,.31),p(v,.78,1.05),.059,paint)
  }
  beam(p(a,.78,1.05),p(b,.78,1.05),.068,[202,173,135]);
  card(p(x,.724,.68),1.11,.87,m,mul(tone,.86));
  if(d<29)card(p(x,.677,.67),.693,1.22,m,mul(tone,.9))
 }
}
function strandTower(x,z,half,base,n,style,seed){
 const d=hypot(x-cam[0],z-cam[2]),radius=half*1.43;
 const c=P(x,7,z);
 if(c[2]<-radius-1||abs(c[0])>radius+max(0,c[2]+radius)*(cx/F+.026))return;
 const mat=strandFacade(style,true);
 const mid=base+(style%2?26.3:28.9)*n;
 for(let a=0;a<4;a++){
  const [nx,nz]=strandSides[a];
  if((cam[0]-x)*nx+(cam[2]-z)*nz<half-.06)continue;
  const p=(u,y,off=0)=>P(x+nx*(half+off)-nz*u,y,z+nz*(half+off)+nx*u);
  const tone=strandLight(nx,nz,d),rows=d<185?2:1;
  const c0=style===0?[52,55,65]:style===2?[128,82,58]:[194,182,157];
  for(let j=0;j<n;j++){
   const y=lerp(base,mid,j/n),end=lerp(base,mid,(j+1)/n);
   if(y>cam[1]+(c[2]+radius)*(cy/F+.22))break;
   for(let k=0;k<rows;k++){
    const l=lerp(-half,half,k/rows),r=lerp(-half,half,(k+1)/rows);
    const luma=mul(tone,.86+rand(seed+9*j+k)*.12);
    map(p(l,end),p(r,end),p(r,y),p(l,y),mat,luma)
   }
   if(d<105){
    beam(p(-half-.11,end,.21),p(half+.11,end,.21),.38,c0);
    if(style%2&&j===0){
     for(let v=1;v<8;v++){
      const e=lerp(y,end,v/8);
      beam(p(-half-.14,e,.29),p(half+.14,e,.29),.145,c0)
     }
    }
   }
  }
  if(d<137){
   for(let k of [-1,1])beam(p(half*k,base,.05),p(half*k,mid,.05),.18,mul(c0,.71))
  }
  if(d<185&&n>1&&a%2===0&&sin(time*4.1+seed)>.21)spark(p(half,mid+.14),.71,'red',.51)
 }
}
function cityBlock(x,z,i,j){
 const hash=Math.imul(i+7,13549)^Math.imul(j+9,33797)^22841;
 const c=P(x,7,z);
 if(c[2]<-61||abs(c[0])>61+max(0,c[2]+61)*(cx/F+.028))return;
 const seed=hash&0xffffff;
 // Four individually lit frontages line each edge of the block. Corner
 // addresses share the same height and wall on both street elevations.
 for(let k=0;k<4;k++){
  const [nx,nz]=strandSides[k];
  const ortho=(cam[0]-x)*nx+(cam[2]-z)*nz;
  if(ortho<36.15)continue;
  const row=(cam[0]-x)*-nz+(cam[2]-z)*nx;
  for(let m=0;m<4;m++){
   const offset=18.8*(m-1.5);
   const cx=x+37.6*nx-nz*offset,cz=z+37.6*nz+nx*offset;
   const lot=8+1.5*nx-(m-1.5)*nz+4*(1.5*nz+(m-1.5)*nx);
   const key=seed+floor(lot)*563;
   const main=(mod(i*3-j*2,7)+m+floor(rand(seed+k*225)*4))%4;
   const variant=(floor(rand(key+67)*4)+(rand(key+940)<.33?4:0));
   const type=variant>3?variant-4:variant;
   const cornice=(variant<4?[13.62,13.85,11.33,11.74]:[11.04,9.77,11.11,10.9])[type]*(.97+.088*rand(key+204));
   strandShop(cx,cz,nx,nz,variant,87109+floor(rand(key+59)*77514),main,cornice)
  }
 }
 // A varied setback maintains sightlines down the avenue. On low blocks
 // a small roof pavilion is all that rises above the shops.
 const r=rand(seed);
 if(r<.21){
  strandTower(x,z,10,3,1,2,seed);
 }else{
  const total=r<.44?1:r<.83?2:3;
  const rotate=mod(i+2*j,4);
  for(let k=0;k<total;k++){
   const [nx,nz]=strandSides[(k+rotate)%4];
   const u=total===1?0:nx*16.1-nz*16.1,v=total===1?0:nz*16.1+nx*16.1;
   const floors=1+floor(rand(seed+k*13+11)*2.4);
   const st=mod(floor(rand(seed+711)*4)+k*3,4);
   strandTower(x+u,z+v,11.2+3.23*rand(seed-332+k),5.1,floors,st,seed+61*k)
  }
 }
}

// Separate two-dimensional road network in a world-space, metre based frame.
// All geometry, even signs, shore traffic and shadows, uses the game depth test.
function nearCell(x,z,r,limit=278){
 const dx=x-cam[0],dz=z-cam[2],depth=dx*sn+dz*cs;
 return depth>=-r&&depth<limit+r&&abs(dx*cs-dz*sn)<(depth+r)*cx/F+r
}
// The camera carriage follows the suspension, with separate damping on the
// lens, arm, gimbal and roll axis. All distances here are in world metres.
const cineMount={};
function cityCamera(s){
 const calm=typeof Vistas!=='undefined'&&Vistas.reduced?.();
 const openTop=Night.roadster&&s.free&&s.era===1&&!s.lastLight&&!Night.shot&&!Night.hood&&!Night.tracking;
 const m=cineMount,hood=Night.hood&&!photoMode&&s.running,tracked=!!Night.tracking&&!hood;
 const elapsed=time-m.stamp;
 const reset=!Number.isFinite(elapsed)||elapsed<0||elapsed>.45||m.id!==scene.id||
   abs(s.x-m.x)+abs(s.nz-m.z)>max(8,elapsed*121)||s.launch+.001<m.launch||
   hood!==m.hood||tracked!==m.tracked||photoMode!==m.photo;
 const dt=reset?0:elapsed,velocity=(s.reverse?-1:1)*s.speed/3.6;
 const acc=dt>.001?clamp((velocity-m.velocity)/dt,-15,15):m.acc||0;
 function damp(key,to,hz){
  const k=key+'V';
  if(reset||m[key]==null){m[k]=0;return m[key]=to}
  // Closed-form critical damping avoids overshoot and frame-rate dependence.
  const err=m[key]-to,j=m[k]+hz*err,f=exp(-hz*dt);
  m[k]=(m[k]-hz*j*dt)*f;
  return m[key]=to+(err+j*dt)*f
 }
 Object.assign(m,{stamp:time,id:scene.id,x:s.x,z:s.nz,velocity,acc:reset?0:acc,hood,tracked,launch:s.launch,photo:photoMode,dt,reset});
 const fast=ease(s.speed/245),boost=damp('boost',s.boost||0,13),brake=damp('brake',s.braking?1:0,11);
 const pull=damp('pull',m.acc/15,9),reverse=damp('reverse',s.reverse?1:0,7);
 const lean=damp('lean',clamp(s.turnRate*.35,-1,1),12);
 const opening=s.running?1-ease(s.launch/2.35):1,portrait=w<h;
 const mount=tracked?.29+.084*sin(time*.356)+.027*sin(time*.735+.76):opening*(.235+.031*sin(time*.37));
 const orbit=damp('orbit',Night.orbit||0,21);
 const lag=Arcade.wrap(s.camYaw-s.yaw);
 const drift=Arcade.wrap(s.course-s.yaw);
 // Blend the waterline look-ahead as the road bends out of the quays.
 const bankSide=scene.L.harbour&&openTop?ease((s.x-277)/36)*ease((cos(s.yaw)-.4)/.56):0;
 const framing=openTop?(.257-.100*bankSide)+clamp(.51*lag+.047*drift,-.1,.11):mount+clamp(lag*(tracked?1.16:.97)+.056*drift,-.46,.46);
 const goal=clamp(framing+orbit,-1.11,1.11);
 const arm=(openTop?6.35:tracked?7.84:6.78+.72*opening)+fast*.66+boost*.41+.19*pull+.38*reverse;
 // Retract from solid façades, and flatten lateral swing before a palm or
 // storefront crosses the line of sight. Let the arm extend back out slowly.
 const blocked=(a,d)=>Arcade.offRoad(s.x-sin(a)*d,s.nz-cos(a)*d);
 const room=blocked(s.yaw+goal,arm);
 const suppress=orbit===0&&room>.24?ease((room-.24)/1.71):0;
 const swing=goal*(1-.86*damp('shield',suppress,18));
 const a=s.yaw+swing;
 let reach=arm;
 for(let r=4.2;r<arm;r+=.28){
  if(blocked(a,r)>3.42){reach=max(4.15,r-.22);break}
 }
 let dist=min(reach,damp('reach',reach,8));
 if(m.reach>reach){m.reach=reach;m.reachV=0}
 const grip=(1-ease(s.air/.27))*ease(s.speed/53);
 // Low frequency road seams feed the arm, not the horizon. Faster engine
 // vibration is deliberately confined to the hood camera.
 const ripple=calm?0:damp('surface',grip*(.018*sin(s.tyreTravel*.48)+.008*cos(s.tyreTravel*1.17)+.004*sin(s.tyreTravel*1.83)),24);
 const jig=calm?0:s.jolt*(.025*sin(time*21)+.015*cos(time*32));
 const drop=damp('landing',s.kick||0,23);
 const heave=clamp(.6*s.camLift+.196*s.air,s.air-1.04,s.air+.58);
 const handheld=calm||s.parked?0:(tracked?.027:.008)*(.81*sin(time*1.96)+.53*sin(time*3.25+1.3));
 const rest=(openTop?(1.861-.156*bankSide):tracked?1.47+.105*cos(time*.52):2.04+.11*opening)+.15*fast+.55*reverse;
 const y=rest+heave+ripple+jig+handheld-.144*drop-.063*pull-.055*boost;
 cam=[s.x-dist*sin(a),y,s.nz-dist*cos(a)];
 const pan=clamp(-.188*lag+.029*lean,-.113,.113)*(portrait?.73:1);
 const gaze=openTop?(.023+.057*bankSide):tracked?-.236*mount+.011*sin(time*.52):-.048*mount;
 yaw=a+pan+gaze;
 pitch=-.022+.015*pull-.016*brake+.021*s.front-.043*reverse+.015*drop;
 bank=calm?0:clamp((tracked?.016:.025)*lean+.007*s.jolt*sin(time*27)+(tracked?.0028*sin(time*.818):0),-.037,.037);
 if(hood){
  cam=[s.x+.83*sin(s.yaw),1.255+s.air+ripple+jig+(calm?0:.002*grip*sin(time*44)),s.nz+.83*cos(s.yaw)];
  yaw=s.yaw+orbit;pitch=s.front*.49-.028*brake+.011*pull;
  if(!calm)bank+=.008*s.follow
 }
 cs=cos(yaw);sn=sin(yaw);cp=cos(pitch);sp=sin(pitch);co=cos(bank);si=sin(bank);
 // Keep the near rear wheel inside the frame on a narrow display.
 const lens=openTop?(1.12+.064*bankSide):tracked?1.245+.026*sin(time*.24):hood?.945:1.026;
 F=min(h*(lens-(calm?0:.079*fast+.045*boost+.068*reverse)),w*((tracked?1.27:1.177)-.084*fast-.11*abs(swing)));
 if(!hood)F*=max(.59,(dist-1.75)/(arm-1.75));
 // The low eyeline makes room for a close study of grip and steering.
 // Move the optical centre with the dashboard instead of covering the lane.
 const driver=hood&&Night.driverClose&&s.era===1&&typeof Cabin!=='undefined';
 const horizon=driver?min(.476,.269+max(0,1.04-w/h)*.262):.503;
 cx=w*.5;cy=h*(hood?horizon:portrait?.464:tracked?.453:.424+.04*bankSide);
 if(!hood&&innerHeight<530&&w>h)cy-=h*.032
 if(typeof Velocity!=='undefined'&&Velocity.active(s)){[F,cy]=Velocity.mount(s,cam,F,cy,w,h)}
 if(!hood){
  // Protect the bumper and outside wheel even when a tight corner and a
  // landing coincide. Project the four vehicle corners in the local basis
  // before applying the district's curvature. A soft knee avoids hard stops.
  const unit=F/w,scale=F/h,dx=dist*sin(a-yaw),dz=dist*cos(a-yaw);
  const u=sin(s.yaw-yaw),v=cos(s.yaw-yaw);
  let left=.5,right=.5,nearY=0;
  for(let i=0;i<4;i++){
   const x=i&1?1.03:-1.03,z=i&2?2.02:-2.16;
   const side=dx+x*v+z*u,front=dz+z*v-x*u,up=s.air+z*s.front-y;
   const Y=up*cp-front*sp,Z=max(1,front*cp+up*sp);
   const screenX=.5+unit*(side*co+Y*si)/Z;
   left=min(left,screenX);right=max(right,screenX);
   nearY=max(nearY,cy/h+scale*(side*si-Y*co)/Z)
  }
  const softness=.052;
  const bound=x=>x>softness?x:x>-softness?(x+softness)*(x+softness)/(.208):0;
  yaw+=atan((bound(right-.921)-bound(.079-left))/unit)*.87;
  pitch-=atan(bound(nearY-(innerHeight<530&&w>h?.827:.86)-.04*bankSide)/scale)*.92;
  cs=cos(yaw);sn=sin(yaw);cp=cos(pitch);sp=sin(pitch)
 }
}

// Per-channel response plus a small cross-channel component. The lookup
// entries are packed already, so a full exposure pass needs three reads.
const filmR=new Uint32Array(256),filmG=new Uint32Array(256),filmB=new Uint32Array(256);
function cityGrade(s){
 if(!filmMode)return;
 const night=scene.night,m=cineMount;
 const dim=night||scene.id==='no',hot=scene.id==='eg'||scene.id==='ke'||scene.id==='us';
 let meter=0,count=0;
 const xstep=max(1,w>>5),ystep=max(1,h>>4);
 for(let y=h*.172|0;y<h*.79;y+=ystep){
  for(let x=w*.159|0;x<w*.841;x+=xstep){
   const c=dst[y*w+x];
   // Average reflected light around the subject. Cap individual lamp
   // readings so that passing a street lamp does not darken the exposure.
   meter+=min(170,((c&255)*3+(c>>8&255)*6+(c>>16&255))*.1);
   count++
  }
 }
 const target=clamp(((dim?76:103)-meter/max(count,1))*.00145,-.043,.09);
 // A matched orbit cuts to its own lens. Meter it afresh on the cut,
 // then keep adapting within the take. The prior shutter may have
 // changed which highlights crossed the sampling grid.
 const grid=!!Night.shot?.matchGrid;
 const old=m.reset||grid!==m.irisGrid||!isFinite(m.iris)?target:m.iris;
 m.irisGrid=grid;
 const iris=m.iris=old+(target-old)*(1-exp(-m.dt*(target>old?1.47:2.4)));
 const sat=night?.93:hot?.914:.942,soft=1-sat;
 for(let i=0;i<256;i++){
  const v=i/255,taper=(1-v)*(1-v);
  const u=i*(1+iris*(1-.94*v)+(.235-.048*+dim)*(2*v-1)*(1-v));
  const red=clamp(u*(hot?.986:1)+1.8*taper,0,251);
  const green=clamp(u*1.009+(dim?4.1:3.6)*taper,0,253);
  const blue=clamp(u*(hot?.981:.996)+(dim?4.7:5.2)*taper,0,251);
  const r=round(red*soft*.25),g=round(green*soft*.64),b=round(blue*soft*.11);
  filmR[i]=0xff000000+round(red*sat)+r*65793;
  filmG[i]=(round(green*sat)<<8)+g*65793;
  filmB[i]=(round(blue*sat)<<16)+b*65793
 }
 for(let i=0,l=dst.length;i<l;i++){
  const c=dst[i];dst[i]=filmR[c&255]+filmG[c>>8&255]+filmB[c>>>16&255]
 }
}
// Luminous details breathe into the lens. Work on a small sensor grid and
// convolve only the bright pass, leaving faces and lane detail sharp.
let cityHalo;
function cityFinish(s){
 if(!filmMode||!photoMode&&Night.budget<353000)return;
 const step=max(5,round(w/150)),u=ceil(w/step),v=ceil(h/step);
 if(!cityHalo||cityHalo.u!==u||cityHalo.v!==v){
  const canvas=buf(u,v,()=>{}),c=canvas.getContext('2d'),im=c.createImageData(u,v);
  cityHalo={canvas,c,im,u,v,samples:new Uint32Array(im.data.buffer),bright:new Uint32Array(u*v)}
 }
 const {canvas,c,im,samples,bright}=cityHalo;
 const stride=max(2,round(step*.46)),nights=scene.night||scene.id==='no';
 const gate=nights?545:667;
 for(let j=0,p=0;j<v;j++){
  const y=min(j*step,h-1),next=min(h-1,y+stride)*w,row=y*w;
  for(let i=0;i<u;i++,p++){
   const x=min(i*step,w-1),y1=min(w-1,x+stride);
   let R=0,G=0,B=0;
   for(let a=0;a<4;a++){
    const k=dst[(a<2?row:next)+(a%2?x:y1)],r=k&255,g=k>>8&255,b=k>>>16&255;
    const gain=max(0,(r+g+g+b-gate)*.00056);
    R+=gain*r;G+=gain*g;B+=gain*b
   }
   // Each channel has two guard bits for the tent convolution.
   bright[p]=min(63,round(R*.3))+(min(63,round(G*.296))<<8)+(min(63,round(B*.29))<<16)
  }
 }
 for(let j=0,p=0;j<v;j++){
  const up=j?u:0,down=j<v-1?u:0;
  for(let i=0;i<u;i++,p++){
   const m=bright[p],x=m*2+bright[i?p-1:p]+bright[i<u-1?p+1:p];
   const y=m*2+bright[p-up]+bright[p+down];
   samples[p]=0xff000000|((x&0xfefefe)>>>1)+((y&0xfefefe)>>>1)
  }
 }
 c.putImageData(im,0,0);
 ctx.save();ctx.globalCompositeOperation='lighter';
 ctx.globalAlpha=nights?.19:.115;
 ctx.drawImage(canvas,-step*.26,-step*.26,u*step,v*step);
 ctx.restore()
}

// Project every road edge, person and facade into the same continuous street
// coordinates. Tabulated offsets avoid evaluating trigonometry for each vertex.
let worldBends=null;
const lookup11=(table,x)=>{
 const n=clamp(x+640,0,1279.99),a=n|0;
 return table[a]+(table[a+1]-table[a])*(n-a)
};
function bendCamera(s){
 // The match camera requests the underlying orthogonal street grid. The
 // optional bend pass warps both scenery and vehicles by city. Skipping
 // that pass keeps metres and actor scale consistent across locations.
 const n=Arcade.region;if(!n.i||Night.shot?.matchGrid)return;
 if(worldBends?.index!==n.id){
  const table=f=>Float32Array.from({length:1281},(_,i)=>f(i-640));
  worldBends={index:n.id,x:table(Arcade.east),z:table(Arcade.north),h:table(i=>Arcade.rise(i,0)),y:table(i=>Arcade.rise(0,i)-Arcade.rise(0,0))}
 }
 const m=scene.bends=worldBends;
 m.x0=lookup11(m.x,cam[2]);m.z0=lookup11(m.z,cam[0]);m.lift=lookup11(m.h,cam[0])+lookup11(m.y,cam[2]);
 const heave=(Arcade.rise(cam[0]+sn*5,cam[2]+cs*5)-m.lift)/5;
 const dir=Arcade.heading(s.x,s.nz,yaw);
 m.bearing=dir-yaw;m.original=yaw;m.oldBank=bank;
 pitch+=heave*.91;
 yaw=dir;cs=cos(yaw);sn=sin(yaw);cp=cos(pitch);sp=sin(pitch)
}
function districtScene(s){
 const L=s.land,id=L.id,era=s.era,plate=backdrop(L,era),[sun,shade,haze,light,wet]=palettes[id];
 const old=era>=3,future=era===2,night=['no','uk','cn'].includes(plate);
 const net=Arcade.region,arid=!net.p[5],alpine=id==='ca'||id==='no',rural=arid||alpine;
 const urban=!rural,stone=old?'cobbles':arid?'sand':alpine?'stone':'slab';
 const half=night?rgb(.49,.52,.67):old?rgb(1.1,.97,.83):rgb(1.07,1.04,1.02);
 const lightAt=L.harbour&&typeof Exposure!=='undefined'?Exposure.street(s):null;
 const moisture=lightAt?lightAt.wet:old?(arid?.04:wet*(night?.78:.48)):wet;
 return {grid:true,net,arid,alpine,desert:arid,rural,lightAt,savanna:id==='ke'&&era===3,L,id,era,plate,urban,sun,shade,haze,light,wet:moisture,azimuth:s.yaw,start:0,height:0,night,old,future,stone,half}
}
function castIron(x,z,top,ornate){
 const d=hypot(x-cam[0],z-cam[2]);
 if(d>26||!nearCell(x,z,.69,28))return false;
 const px=F/max(1,d),base=ornate?[87,75,64]:[73,79,88];
 const cap=scene.future?[116,211,225]:[159,130,92];
 const profile=px>56?
  [[.154,.182,.53],[.211,.182,.83],[.233,.147,1.3],[.641,.117,.8],[.701,.146,1.06],
   [.744,.145,.61],[.81,.104,1],[.861,.071,1.27],[top,.055,1]]:
  [[.155,.175,.62],[.711,.124,.84],[.813,.072,1],[top,.055,1]];
 const count=px>78?10:6,sky=scene.vehicleSky.sunDir;
 const section=i=>{
  const a=i*tau/count,c=cos(a),s=sin(a);
  const nl=c*sin(sky)+s*cos(sky),eye=(c*(cam[0]-x)+s*(cam[2]-z))/max(.05,d);
  const rim=(1-clamp(eye,0,1))**3,light=scene.night?.412:.693;
  const hot=light+.62*max(0,nl)+.47*rim+.36*max(0,nl+eye-1)**8;
  return profile.map(([h,r,p],j)=>{
   const rgb=mul(profile.length>5&&(j===4||j===5)?cap:base,hot*p);
   rgb[0]*=scene.night?.946:1.09;rgb[2]*=scene.night?1.21:.91;
   return [P(x+c*r,h,z+s*r),rgb]
  })
 };
 let last=section(0);
 for(let i=1;i<=count;i++){
  const a=(i-.5)*tau/count;
  if(cos(a)*(cam[0]-x)+sin(a)*(cam[2]-z)<-.21){last=null;continue}
  if(!last)last=section(i-1);
  const next=section(i);
  for(let j=1;j<profile.length;j++)mesh([vert(...last[j-1]),vert(...last[j]),vert(...next[j]),vert(...next[j-1])]);
  last=next
 }
 if(px>54)for(let k=0;k<4;k++){
  const x1=x+.16*cos(k*PI/2),z1=z+.16*sin(k*PI/2);
  beam(P(x1,.202,z1),P(x1,.24,z1),.037,[122,117,107])
 }
 cityShade(x,z,.72,.72,.178,.84);
 if(!scene.night){
  const u=scene.castX,v=scene.castZ,f=1/(hypot(u,v)||1),r=.081;
  const axis=cached('post shade',()=>buf(12,64,(c,w,h)=>{
   c.fillStyle=gradient(c,0,0,w,0,'#00000000','#160e20c1','#00000000');
   c.fillRect(0,0,w,h)
  }),2);
  placeShade(axis,x-r*v*f,z+r*u*f,2*r*v*f,-2*r*u*f,u*top,v*top,.48*ease((26-d)/8))
 }
 return true
}
function districtLamp(u,v,a,b,d){
 const {night,old,future,arid,alpine,id}=scene;
 const h=old?3.08:alpine||arid?4.38:5.33;
 const base=P(a,.02,b),top=P(a,h,b),post=old?[57,47,37]:night?[21,28,40]:[53,59,63];
 const ornate=['fr','uk','it','jp','in'].includes(id)||old;
 if(!castIron(a,b,h,ornate)){
  beam(base,top,.109,post);
  beam(base,P(a,.81,b),.233,post)
 }
 const glass=future?[120,237,255]:[255,221,164];
 if(ornate){
  const glow=P(a,h+.18,b);
  beam(P(a,h-.08,b),P(a,h+.35,b),.29,old?[255,185,106]:glass);
  beam(P(a,h+.36,b),P(a,h+.42,b),.45,post);
  beam(P(a,h+.42,b),P(a,h+.55,b),.24,post);
  beam(P(a,h+.54,b),P(a,h+.71,b),.078,post);
  if(night||future||scene.lightAt?.dusk>.07){
   spark(glow,2.1,future?'blue':'amber',night||future?.95:.93*scene.lightAt.dusk);
   scene.lampReflections.push([glow,P(a,-h-.18,b)])
  }
 }else{
  const q=P(u,h+.42,v);
  beam(P(a,h-.39,b),q,.087,post);beam(top,q,.076,post);
  beam(q,P(u+.041,h+.44,v+.34),.24,glass);
  if(night||future){
   spark(q,2.32,future?'blue':'amber',1);
   scene.lampReflections.push([q,P(u,-h-.42,v)])
  }
 }
}
function districtSign(x,z,rot,d,seed){
 const {id,net,old,night,future}=scene;
 if(abs(seed)%3===1)return;
 const along=d*35.3,across=d*11.6*(net.left?-1:1),u=x+(rot?along:across),v=z+(rot?across:along);
 if(!nearCell(u,v,4,68))return;
 const i=mod(abs(seed),5),name=net.p[i];
 const board=cached('wayfinding-'+id+i+'-'+scene.era,()=>buf(512,110,c=>{
  const pigment=old?'#58362c':future?'#142034':({jp:'#185885',fr:'#16366a',uk:'#144759',it:'#224989',ca:'#266040',eg:'#614838',ke:'#4f552e'})[id]||'#065157';
  c.fillStyle=pigment;c.fillRect(0,0,512,110);c.strokeStyle=future?'#59f6f5':'#fff5e1';c.lineWidth=5;c.strokeRect(5,5,502,100);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=future?'#92fffa':'#fffefa';
  c.font='bold 54px DM,Arial,sans-serif';c.fillText(name,256,56,456)
 }),4);
 // The sign is printed on both faces. Choose its lettering direction
 // from the side of the post actually facing the lens.
 const side=(rot?u-cam[0]:v-cam[2])<0?-1:1;
 const p=(a,h)=>P(u+(rot?0:a)*side,h,v-(rot?a:0)*side);
 beam(p(0,.13),p(0,2.93),.093,[69,72,74]);
 const q=night?rgb(.84,.87,.97):rgb(1);
 map(p(-1.41,3.34),p(1.41,3.34),p(1.41,2.73),p(-1.41,2.73),board,q);
}
function naturalBank(x,z,rot,sd,seed,blocked=false){
 const {night,arid,id,net,half,alpine,old}=scene;
 const turf=material(arid?id==='ke'?'trail':'sand':'turf');
 const tone=night?rgb(.27,.36,.54):arid?rgb(1.16,.99,.79):rgb(.94,.96,.81);
 const point=(a,d)=>rot?[x+d,z+sd*a]:[x+sd*a,z+d];
 const width=blocked?(scene.savanna?30.6:20.1):94;
 for(let k=-2;k<2;k++){
  const [a,b]=point(blocked?0:46,k*22+11);
  plaza(a,b,rot?22.1:width,rot?width:22.1,.118,turf,tone,rot)
 }
 if(blocked){
  const [a,b]=point(0,0);
  plaza(a,b,rot?88.12:3.05,rot?3.05:88.12,.139,material('trail'),half,rot);
  for(let end of [-1,1]){
   for(let i=-3;i<=3;i++){
    const [u,v]=point(i*2.67,43*end);
    beam(P(u,.01,v),P(u,.97,v),.215,[67,58,54]);
    if(!old)beam(P(u,.72,v),P(u,.86,v),.23,[255,177,59])
   }
  }
 }
 const count=blocked?7:9;
 for(let k=0;k<count;k++){
  const key=abs(seed*91+k+321),[u,v]=point(blocked?4.6*(k%2?1:-1):5+rand(key)*24,((k+.5)/count-.5)*84);
  if(!nearCell(u,v,10,149))continue;
  if((id!=='eg'||k%5===0)&&(id!=='ke'||k%3===0))trees(v,u,key,5.41+rand(key+8)*7)
 }
 if(!blocked&&(arid||alpine||id==='it'||id==='jp')){
  const m=material(arid?'mesa':'stone');
  for(let j=0;j<4;j++){
   const meshP=(k,t)=>{
    const key=round((rot?x:z)+k*22);
    const [u,v]=point(22+t*49+11*rand(key),k*22);
    const H=(arid?4:alpine?15:9)*(.28+.81*rand(key+15));
    return P(u,-.33+H*t**1.3,v)
   };
   const k=j-2;
   map(meshP(k,1),meshP(k+1,1),meshP(k+1,0),meshP(k,0),m,night?rgb(.48,.52,.63):arid?rgb(1,.83,.67):rgb(.91,.98,.97))
  }
 }
}
function districtPark(X,Z,i,j){
 const {arid,id,night,old}=scene;
 const soft=arid?(id==='eg'?'sand':'trail'):'turf',tone=night?rgb(.31,.39,.59):arid?rgb(1.32,1.09,.77):rgb(1.04,1.03,.87);
 const key=(i+5)*87+(j+4)*277+scene.L.i*548;
 for(let l=-1;l<=1;l++)for(let k=-1;k<=1;k++){
  const u=X+l*25.7,v=Z+k*25.7,m=key+l*19+k*41;
  if(!scene.savanna)plaza(u,v,24.79,24.8,.188,material(soft),tone);
  if(!nearCell(u,v,19,135))continue;
  if(!scene.L.harbour&&k===0&&l===0&&!arid&&images.bistros){
   const q=cached('terrace',()=>buf(512,396,c=>atlas(c,'bistros',2,256,396,512,396)));
   card(P(u,.193,v),10,7.79,q,night?rgb(.91,.82,.76):rgb(1))
  }else{
   const treesHere=id==='eg'?+(m%3===0):arid?1:scene.alpine?4:2;
   for(let n=0;n<treesHere;n++){
    const id=m*3+n;
    trees(v+18*rand(id+58)-9,u+19*rand(id)-9,id,6.3+rand(id+7)*9)
   }
   if(!scene.L.harbour&&images.gamers&&!arid&&m%3===0&&nearCell(u,v,4,53)){
    cityShade(u,v,3.5,2.43,.204);roadsidePlay(S,mod(m+1,3),v,P(u,.23,v),2.65,night?rgb(.71,.75,.86):rgb(1,.97,.96))
   }
  }
 }
}
// World-space ground across the fringe of the Amboseli circuit.
// Rise from beneath the road shoulder into low, irregular hills.
function veldY(x,z){
 const a=max(abs(x),abs(z))-324;
 return -.078+.243*ease((a-8.8)/3.9)+ease((a-15)/42)*(.69+.48*sin(.073*x+.036*z)+.45*cos(.075*z-.059*x))
  +ease((a-36)/99)*(3.62+1.18*cos(.039*z+.027*x))
}
// Seed heads and bent stems are drawn just once. Their small mip maps
// share the same reciprocal-depth test as the acacia and the walkers.
function straw(style){
 return cached('veld-'+style,()=>buf(272,110,c=>{
  const s=style*607,tones=['#6a3921','#894d26','#9d6129','#be7d3a','#d79843','#f4c474'];
  for(let i=0;i<21;i++){
   const k=s+i*91,root=22+222*(i+rand(k+1))/21;
   const h=(.47+.63*rand(k+33))*(.38+.65*sin(root*PI/274))*(1+.23*cos(i*1.86+s));
   for(let j=0;j<16;j++){
    const a=k+j*13,d=rand(a+35)-.5,b=113-18*rand(a+71);
    const x=root+22*d,y=b-(16+65*rand(a+8))*h,l=19*d+17*rand(a+86);
    const t=rand(a+21);
    c.beginPath();c.moveTo(x,b);c.quadraticCurveTo(x+.22*l,b*.63+y*.37,x+l,y);
    c.lineWidth=1.04+2.11*rand(a+55);c.strokeStyle=tones[floor(t*4.83)];c.stroke();
    if(j%4===0){
     c.beginPath();c.moveTo(x+l,y);c.lineTo(x+1.3*l,y-6-8*t);
     c.lineWidth=2.32;c.strokeStyle=tones[4+(j%3===0)];c.stroke()
    }
   }
  }
  c.globalCompositeOperation='destination-in';
  c.fillStyle=gradient(c,0,43,0,110,'#ffff','#fffe','#fff9','#fff0');
  c.fillRect(0,0,272,110)
 }),5)
}
// An edge block spans 108 m. Close the old 20 m gaps at intersections
// and fan the last blocks into the corners. Cache world-space samples so
// a camera change or replay never reseeds the plants.
const veldBlocks=new Map();
function veldBlock(x,z,rot,sd,seed){
 const point=(a,d)=>{
  const k=(rot?x:z)+d;
  const u=k+signum(k)*a*clamp((abs(k)-270)/54,0,1);
  return rot?[u,z+a*sd]:[x+a*sd,u]
 };
 const grid=[],trees=[],grass=[];
 for(const a of [8.76,12.7,19,31,49,78,122,182]){
  const dry=ease((a-10)/8);
  for(let i=0;i<=8;i++){
   const d=i*13.5-54;
   const [u,v]=point(a<10?a+.39-.28*sin(.53*((rot?x:z)+d)):a,d);
   const f=.932+.109*sin(u*.45-v*.17)+.088*cos(v*.28+u*.21);
   const c=[f*(1.17+dry*.53),f*(.941+dry*.403),f*(.916+dry*.16)];
   grid.push({u,v,y:veldY(u,v),c,p:null,out:0})
  }
 }
 for(let i=0;i<3;i++){
  const k=abs(seed*91+i*3+321),[u,v]=point(20+rand(k)*24,(i/3-.445)*84);
  trees.push([u,v,k,5.41+rand(k+8)*7])
 }
 for(let i=0;i<5;i++){
  const k=seed*115+i*63,[u,v]=point(69+rand(k)*47,(i+rand(k+1)-2.5)*21.6);
  trees.push([u,v,k,2.51+rand(k+8)*4.9])
 }
 for(const [start,spread,n,size] of [[31,37,17,1.09],[16,12,25,1.06],[12,5,27,.78],[10,2,18,.29]]){
  for(let i=0;i<n;i++){
   const k=seed*171+start*37+i*91;
   const [u,v]=point(start+spread*rand(k+17),108*((i+rand(k))/n-.5));
   const h=size*(.52+.64*rand(k+7)),f=.819+.28*rand(k+61);
   const w=h*(1.62+rand(k+12)*1.03),angle=(rot?PI/2:0)+1.9*(rand(k+27)-.5);
   const rx=w*sin(angle),rz=w*cos(angle);
   const y0=veldY(u-rx,v-rz)-.037,y1=veldY(u+rx,v+rz)-.037;
   grass.push({u,v,rx,rz,y0,y1,h,c:rgb(f,f*.987,f*.9),k})
  }
 }
 return {grid,trees,grass}
}
function grassBank(x,z,rot,sd,seed){
 if(!nearCell(x+(rot?0:sd*74),z+(rot?sd*74:0),133,248))return;
 const key=seed*2+rot;
 if(!veldBlocks.has(key))veldBlocks.set(key,veldBlock(x,z,rot,sd,seed));
 const patch=veldBlocks.get(key),grid=patch.grid,turf=material('turf');
 for(let i=0;i<grid.length;i++){
  const D=grid[i],p=D.p=P(D.u,D.y,D.v);
  // A shared bit rejects only cells wholly outside one clip plane.
  D.out=(p[2]<.09?1:p[2]>257?2:0)|(p[0]*F< -cx*p[2]?4:0)|(p[0]*F>(w-cx)*p[2]?8:0);
  if(i<10||i%9===0)continue;
  const A=grid[i-10],B=grid[i-9],C=grid[i-1];
  if(A.out&B.out&C.out&D.out)continue;
  const s=(i%9)%2,t=floor(i/9)%2;
  mesh([vert(A.p,A.c,s,t),vert(B.p,B.c,1-s,t),vert(D.p,D.c,1-s,1-t),vert(C.p,C.c,s,1-t)],turf)
 }
 for(const [u,v,k,h] of patch.trees)if(nearCell(u,v,10,152))trees(v,u,k,h);
 const fine=filmMode&&Night.budget>395000;
 for(const a of patch.grass){
  if((!fine&&(a.h<.384||a.k%3===0))||!nearCell(a.u,a.v,4,84))continue;
  const {u,v,rx,rz,y0,y1,h,c,k}=a;
  const l=P(u-rx,y0,v-rz),r=P(u+rx,y1,v+rz);
  const t=h*clamp((175-l[2]-r[2])*.038,0,1);
  if(t>.012&&abs(l[0]*r[2]-r[0]*l[2])*F>3.7*l[2]*r[2]){
   const wind=t*.13*sin(time*1.57+.48*v+.31*u);
   map(P(u-rx+wind,y0+t,v-rz),P(u+rx+wind,y1+t,v+rz),r,l,straw(k%3),c,true)
  }
 }
}
function perimeter(x,z,rot,sd,seed){
 if(scene.savanna)return grassBank(x,z,rot,sd,seed);
 if(!nearCell(x,z,52,184))return;
 if(!Arcade.shore(round((x-54*rot)/108),round((z-54*!rot)/108),rot,sd)){
  naturalBank(x+(rot?0:15)*sd,z+(rot?15:0)*sd,rot,sd,seed);
 }
}


// Local street performances. Each of the twelve actors has four AI-generated
// photographic poses, sampled from a foot-registered contact sheet.
// Timing is in seconds; no joint distortion or interpolated image warping.
const localPlays={
 us:[0,1,2,3,6,0,2],jp:[2,4,1,5,3,0,6],it:[3,0,1,2,6,7],
 eg:[7,3,1,6,2,0],br:[1,0,3,6,2,7],no:[4,5,2,4,5,0],
 in:[6,3,7,1,2,0],uk:[5,0,2,6,3,4],au:[2,7,1,0,3,6],
 ke:[7,1,6,3,4,7],fr:[3,0,5,1,6,2],ca:[4,5,2,7,4,5],cn:[5,2,3,0,6,4]
};
const localSequence=[
 // Millisecond intervals between gestures, including glances and pauses.
 [[0,1,0,1,0,1,2,3,2,3,2,3],[285,265,280,262,270,260,252,235,246,270,255,263]],
 [[0,1,2,3,2,1],[2090,209,590,895,530,252]],
 [[0,1,2,3,2,3,2,1],[2290,550,262,370,302,451,310,570]],
 [[0,1,0,1,2,3,2,1],[1260,750,1300,550,620,1580,870,310]],
 [[0,1,2,3,2,1],[1750,278,1470,1750,1400,310]],
 [[0,1,2,3,2,3,2,1],[1950,570,880,448,320,430,1320,690]],
 [[0,1,2,3,2,3,2,1],[3390,274,300,288,290,285,229,232]],
 [[0,1,2,3,2,1],[2400,1350,770,1160,780,1320]],
 [[0,1,2,3,2,1],[291,305,267,258,271,302]],
 [[0,1,2,3,2,1],[1470,685,530,1130,480,830]],
 [[0,1,2,3,2,1],[3180,301,319,826,344,330]],
 [[0,1,2,3,2,3,2,3,2,1],[880,352,410,340,304,401,320,401,305,350]]
].map(([poses,durations])=>({poses,durations,period:durations.reduce((a,b)=>a+b,0)}));
function cornerActor(role,off,d,key,point){
 const [x,z]=point(off,d);
 if(!nearCell(x,z,2.5,67))return;
 const p=P(x,.174,z),bank=images[role<4?'cornerlife':role<8?'streetacts':'oldstreet'];
 if(!bank||p[2]<.78||abs(p[0])>cx/F*p[2]+1.15)return;
 const seq=localSequence[role];
 let n=0,t=mod((time*(.94+.12*rand(key+60))+rand(key)*12.4)*1000,seq.period);
 while(n<seq.poses.length-1&&t>=seq.durations[n])t-=seq.durations[n++];
 const pose=seq.poses[n],mirrored=rand(key+20)<.5;
 const last=[306,622,933,1248,305,618,933,1247,308,620,933,1252][role];
 const anchor=[159,158,162,157,160,158,163,157,177,172,176,174][role]+(role<8?[0,314,628,942]:[0,308,619,927])[pose];
 const H=[1.84,1.68,1.79,1.66,1.76,1.83,1.67,1.8,1.76,1.89,1.78,1.665][role]*(.984+.038*rand(key+59));
 const W=H*228/308;
 const image=cached('streetpose'+role+':'+pose,()=>buf(150,202,(c,w,h)=>{
  c.drawImage(bank,anchor-114,last-308,228,308,0,0,w,h)
 }),3);
 const night=scene.night;
 const sun=night?rgb(.79,.785,.896):scene.id==='eg'||scene.id==='ke'?rgb(1.12,1.025,.938):rgb(1.04,.996,.96);
 if(p[2]<44){
  cityShade(x,z,role===2?1.46:.86,.69,.176);
  // Project the actor's silhouette onto the ground in the district light.
  if(!night&&scene.shadows&&p[2]<35&&Night.budget>265000){
   const u=scene.castX,v=scene.castZ,n=hypot(u,v),side=mirrored?-1:1;
   if(n>.12){
    const mask=image.map(({w,h,data})=>({w,h,data}));
    const dx=side*W*v/n,dz=-side*W*u/n;
    placeShade(mask,x-.5*dx,z-.5*dz,dx,dz,u*H,v*H,.412*ease((35-p[2])/13))
   }
  }
 }
 card(p,W,H,image,sun,.5,0,mirrored);
 if(role===1&&n===3&&t<75){
  spark([p[0]+(mirrored?-.113:.113),p[1]+H*.908,p[2]-.038],.65,'white',.52*(1-t/75))
 }
 if(p[2]>30)return;
 const at=(u,v,y)=>{const [a,b]=point(off+u,d+v);return P(a,.171+y,b)};
 function drum(u,v,bottom,top,lower,upper,length,tone,n=8){
  const edge=(i,r,y)=>at(u+r*cos(2*PI*i/n),v+r*length*sin(2*PI*i/n),y);
  const cap=[];
  for(let i=0;i<n;i++){
   const a=edge(i,lower,bottom),b=edge(i+1,lower,bottom),c=edge(i+1,upper,top),d=edge(i,upper,top);
   const shine=.81+.16*cos(2*PI*i/n)+.09*sin(8*PI*i/n);
   face(a,b,c,d,mul(tone,shine));cap.push(vert(d,mul(tone,1.15)))
  }
  mesh(cap)
 }
 function contact(u,v,w,h){
  const [a,b]=point(off+u,d+v);
  cityShade(a,b,w,h,.182)
 }
 if(role===0){
  // Portable amplifier, cable and the open instrument case on the paving.
  const a=at(-.26,.78,.025),b=at(.065,.78,.025),c=at(.065,1.28,.025),d1=at(-.26,1.28,.025);
  const e=at(-.26,.78,.465),f=at(.065,.78,.465),g1=at(.065,1.28,.465),h=at(-.26,1.28,.465);
  face(a,b,f,e,[42,30,31]);face(b,c,g1,f,[31,27,36]);face(c,d1,h,g1,[52,42,41]);
  face(d1,a,e,h,[89,71,64]);face(e,f,g1,h,[86,61,46]);
  beam(e,h,.041,[216,178,113]);beam(a,d1,.038,[172,138,96]);
  beam(at(-.12,.91,.476),at(-.12,1.14,.476),.041,[30,23,26]);
  beam(at(-.26,.77,.02),at(-.48,.36,.016),.022,[21,20,22]);
  beam(at(-.48,.36,.016),at(.04,.1,.026),.023,[22,21,24]);
  contact(-.103,1,.93,.91);
  for(let i=0;i<5;i++){
   const yy=.115+i*.061;
   beam(at(-.267,.814,yy),at(-.267,1.25,yy),.018,[58,48,44])
  }
  contact(-.61,.15,1.38,1.25);
  const q=(v,w)=>at(-.61+w,v,.095);
  const ash=[54,36,34],velvet=[111,54,48];
  const outline=[[-.36,.11],[-.29,.18],[-.16,.192],[.03,.129],[.145,.151],[.243,.086],[.29,.052],[.644,.068],[.677,.041]];
  const rim=(a,d,s)=>at(-.61+a[1]*s,a[0],d);
  for(let i=1;i<outline.length;i++){
   const a=outline[i-1],b=outline[i];
   for(const side of [-1,1]){
    face(rim(a,.015,side),rim(b,.015,side),rim(b,.107,side),rim(a,.107,side),ash);
    beam(rim(a,.111,side),rim(b,.111,side),.013,[201,160,120]);
    if(i%3===2)beam(rim(a,.065,side*1.04),rim(a,.12,side*1.04),.049,[201,152,88])
   }
   face(q(a[0],a[1]),q(b[0],b[1]),q(b[0],-b[1]),q(a[0],-a[1]),velvet)
  }
  for(const edge of [outline[0],outline[8]])face(rim(edge,.015,1),rim(edge,.107,1),rim(edge,.107,-1),rim(edge,.015,-1),ash);
 }else if(role===3){
  // Fresh flower buckets, with separate stems, corollas and height variation.
  for(let m=0;m<2;m++){
   const off=m?.62:-.62,ht=m?.36:.28;
   contact(-.18,off,.67,.67);
   drum(-.18,off,.01,ht,.11,.154,1,m?[117,142,152]:[175,103,73]);
   drum(-.18,off,ht-.041,ht,.16,.16,1,[182,171,157]);
   for(let f=0;f<8;f++){
    const q=key+m*9+f,v=off+.38*(rand(q)-.5),u=-.18+.32*(rand(q*61)-.5),y=ht+.21+rand(q*3)*.22;
    const head=at(u,v,y);
    beam(at(-.18,off,ht-.04),head,.039,[67,103,49]);
    const color=[[242,109,90],[255,210,94],[248,238,211],[231,82,126]][(m+floor(rand(q+3)*3))%4];
    if(p[2]<16){
     drum(u,v,y-.065,y,.013,.051,1,color,5);
     beam(at(u,v,y-.009),at(u,v,y+.021),.051,[239,187,75])
    }else beam(at(u,v,y-.067),head,.086,color)
   }
  }
 }
}
// Small flocks forage, then spring away on car approach. Each bird has
// a body, neck, tail, two hinged wing segments per side and a ground shadow.
const alleyFlights=new Map();
function cornerFlight(key,point,along){
 const [a,b]=point(.12,along);
 if(!nearCell(a,b,17,48))return;
 let at=alleyFlights.get(key);
 if(at!==undefined&&(time<at||time-at>18)){at=undefined;alleyFlights.delete(key)}
 if(at===undefined&&S.running&&S.speed>7&&hypot(S.x-a,S.nz-b)<17+S.speed*.052){
  at=time;alleyFlights.set(key,time);
  if(alleyFlights.size>64)alleyFlights.delete(alleyFlights.keys().next().value)
 }
 if(at!==undefined&&time-at>3.9)return;
 const count=3+floor(rand(key)*3);
 for(let j=0;j<count;j++){
  const r=key+j*107,sgn=rand(r+81)<.5?-1:1;
  const t=at===undefined?0:max(0,time-at-.064*j-rand(r+66)*.085);
  const f=t*.88+sin(t*.92)*.21;
  const pace=6.2+rand(r)*2.7;
  const h=t?(3.3+rand(r+22)*2.1)*f*(1-.11*f):0;
  const [x,z]=point(.36+.62*rand(r+11)-min(15.5,pace*f*(.45+.48*rand(r+98))),along+(rand(r+19)-.5)*3.4+sgn*(pace*f*.49+.31*sin(time*.77+r)));
  if(!nearCell(x,z,.88,38))continue;
  const p=P(x,h+.29,z);
  if(p[2]<.81||abs(p[0])>cx/F*p[2]+.62)continue;
  const rot=atan2(x-a,z-b),u=t?sin(rot):sgn,v=t?cos(rot):0;
  const q=(dx,y,dz)=>P(x+v*dx+u*dz,h+.29+y,z-u*dx+v*dz);
  if(h<1.6)cityShade(x,z,.54,.27,.182);
  const base=scene.night?[153,157,152]:j%3?[92,101,115]:[199,193,184];
  beam(q(0,0,-.135),q(0,.043,.117),.12,base);
  const nod=t?.019:.023+.037*sin(time*6.7+r);
  beam(q(0,.033,.068),q(0,.074+nod,.148),.079,mul(base,.66));
  beam(q(0,.023,-.067),q(0,-.012,-.195),.066,mul(base,.73));
  if(!t)continue;
  const phase=t*(31+rand(r)*11)+j,flap=sin(phase),tip=sin(phase-.82);
  for(const side of [-1,1]){
   const e=side*.16*(1-.33*abs(flap)),w=side*.34*(1-.22*abs(tip));
   const elbow=q(e,.17*flap+.055,.054),wrist=q(e,.17*flap+.055,-.069);
   face(q(0,.055,.085),elbow,wrist,q(0,.034,-.102),mul(base,.91+.11*flap));
   face(elbow,q(w,.25*tip+.063,.055),q(w*.97,.26*tip+.045,-.008),wrist,mul(base,.76+.14*tip))
  }
 }
}
function localLife(x,z,rot,side,seed,water,point){
 if(!nearCell(x,z,41,68))return;
 const choices=scene.era>=3?(['cn','jp','in'].includes(scene.id)?[11,9,8,11,10]:[8,9,10,11]):localPlays[scene.id]||localPlays.us;
 const k=abs(seed*137+(rot?65:0)+(side+4)*37+(scene.L?.i||0)*251);
 const open=water||scene.id==='ke'||scene.id==='no'||scene.id==='ca'||scene.id==='eg';
 // Keep the centre of the block and entrances free for the café tables.
 let seen=-1;
 for(let i=0;i<2;i++){
  const key=k*2+i+667;
  const chance=open?(water?.82:.46):.68;
  const d=(i?1:-1)*(18+rand(key+9)*5);
  if(rand(key)<chance){
   let id=seen;
   for(let slot=0;slot<choices.length&&id===seen;slot++){
    id=choices[(floor(k/17)+i*3+slot)%choices.length];
    if(scene.era===0&&id===5)id=3
   }
   seen=id;cornerActor(id,3.37,d,key,point)
  }
  if(i===0&&rand(key+830)<(water?.66:.31))cornerFlight(key,point,-d+7)
 }
}

// Regional shop houses, terraces, inns and timber lodges. One material per
// country with separate roof profiles, upper-storey cuts, shadows and trim.
// index, height to cornice, ground floor share, repeats, roof rise,
// facade detail colour, upper-storey course, number of units per block face.
const regionElevations={
 jp:[0,7.05,.455,0,1.93,[104,71,51],0,5],
 it:[1,10.52,.363,1,0,[241,204,147],.291,5],
 eg:[2,10.34,.448,1,0,[202,160,104],0,4],
 in:[3,10.83,.456,1,0,[210,137,103],0,4],
 br:[4,13.62,.287,3,0,[231,221,196],.239,4],
 uk:[5,14.29,.363,1,0,[145,100,82],.209,4],
 fr:[6,15.13,.316,1,0,[222,197,158],.214,4],
 cn:[7,12.86,.399,4,0,[56,98,142],.273,4],
 no:[8,6.65,.483,0,2.46,[202,195,181],0,4],
 au:[9,10.67,.416,1,0,[168,166,139],.246,4],
 ke:[10,7.09,.505,0,1.61,[170,108,69],0,3],
 ca:[11,7.24,.436,0,2.52,[119,81,55],0,4]
};
function regionWall(id){
 const k=regionElevations[id][0],im=images['regions'+(k>>2)];
 if(!im)return null;
 const a=(k&1)*768+5,b=(k&2)*256+12;
 return cached('localShop:'+id,()=>buf(758,488,(q,W,H)=>{
  q.drawImage(im,a,b,W,H,0,0,W,H);
  q.fillStyle=gradient(q,0,0,0,H,'#100c207b','#18111f00','#15152800','#16162800','#10071b46');q.fillRect(0,0,W,H);
  q.fillStyle=gradient(q,0,0,W,0,'#110b2540','#09081700','#26180000','#16113224');q.fillRect(0,0,W,H);
 }),5)
}
function regionPanel(a,b,c,d,im,t,top=0,bottom=1,left=0,right=1){
 mesh([vert(a,t,left,top),vert(b,t,right,top),vert(c,t,right,bottom),vert(d,t,left,bottom)],im)
}
function regionBlock(x,z,i,j){
 const id=scene.id,section=regionElevations[id];
 if(!section)return;
 const blockPhoto=regionWall(id);
 if(!blockPhoto)return;
 const [index,levels,sill,maxReps,rise,material,belt,units]=section;
 const mid=P(x,8,z);
 if(mid[2]<-69||abs(mid[0])>77+max(0,mid[2]+72)*(cx/F+.095))return;
 const seed=719+363*(i+6)+91*(j+4)+index*511;
 const rough=Night.budget<400000&&!photoMode;

 const rural=rise>0&&id!=='jp',night=scene.night;
 const space=75.2/units;
 const ambient=night?[.87,.895,1.036]:id==='uk'?[.94,.982,1.025]:[1.045,.998,.967];
 const contact=cached('houseShadow',()=>buf(16,128,(q,w,h)=>{
  q.fillStyle=gradient(q,0,0,0,h,'#16091bc6','#1a12255a','#1f172a1e','#110b1700');q.fillRect(0,0,w,h)
 }));
 const thin=id==='jp'||id==='it';
 // Four frontages use consistent lot seeds where they meet at a corner.
 for(let dir=0;dir<4;dir++){
  const [nx,nz]=strandSides[dir];
  const ortho=(cam[0]-x)*nx+(cam[2]-z)*nz;
  if(ortho<(rural?21:32))continue;
  const slope=(cam[2]-z)*nx-(cam[0]-x)*nz;
  const sun=night?.04:(.44*nx+.3*nz)*(.28+.16*(scene.light||.5));
  const light=mul(ambient,.918+sun);
  for(let k=0;k<units;k++){
   const u=k-(units-1)*.5,m=(units-1)*.5;
   const address=seed+round(183*(nx*m-nz*u+units*(nz*m+nx*u)));
   const key=address+dir*17;
   const store=scene.L.harbour&&nx===1&&i===2&&typeof PortShops!=='undefined'&&PortShops.lot(S.history,j,k);
   const photo=store&&store.panel!==id?regionWall(store.panel)||blockPhoto:blockPhoto;
   // Give the village some air. An end lot can front either street.
   if(rural&&((abs(u)===m&&dir%2===floor(rand(address+145)*2))||abs(u)<m&&rand(address-11)<.26)){
    const qx=x+nx*29-nz*u*space,qz=z+nz*29+nx*u*space;
    if(nearCell(qx,qz,9,126))trees(qz,qx,key,9+rand(key+17)*7);
    continue
   }
   const detached=rural||id==='jp'&&rand(address+67)>.56;
   const inset=detached?1.13+rand(address+81)*(rural?5.2:1.71):.04+.39*rand(address+71);
   const pos=u*space+(detached?(rand(key+3)-.5)*1.32:0);
   const X=x+nx*(37.6-inset)-nz*pos,Z=z+nz*(37.6-inset)+nx*pos;
   const c=P(X,4,Z);
   if(c[2]<-17||abs(c[0])>17+max(0,c[2]+18)*(cx/F+.062))continue;
   const d=hypot(c[0],c[2]);
   if(d>269)continue;
   const p=(s,y,o=0)=>P(X-nz*s+nx*o,y,Z+nx*s+nz*o);
   const r=detached?(id==='ke'?7.3:5.25)+rand(address+18)*1.56:space*.5+.025;
   const height=levels*(.932+.15*rand(address+6)),base=.14;
   const n=floor(rand(address+855)*(maxReps+(maxReps<2?.47:.93)));
   const rep=height*(1-sill),capY=height+n*rep,ledge=sill*height;
   const tint=rand(address+92),v=.846+.24*rand(address+12),warm=.153*(2*tint-1);
   const tone=[light[0]*(v+warm),light[1]*(v+.037-warm*.35),light[2]*(v+.049-warm*.44)];
   if(id==='no'&&tint<.28){tone[0]*=.55;tone[1]*=1.18;tone[2]*=1.41}
   if(id==='no'&&tint>.68){tone[0]*=1.26;tone[1]*=1.42;tone[2]*=1.12}
   if(id==='ca'&&tint<.37){tone[0]*=.793;tone[1]*=.85;tone[2]*=.91}
   const t=mul(material,min(1.22,.96+sun+.16*(v-.935))),shadow=mul(t,.42);
   // Real return walls at setbacks, with a dark lower plinth and timber gable.
   const facing=slope-pos>0?1:-1,edge=facing*r;
   const retreat=detached?10.64:thin?11.2:12.5;
   if(abs(slope-pos)>r-.02){
    const back=retreat;
    const mm=mul(tone,.633);
    regionPanel(p(edge,height),p(edge,height,-back),p(edge,base,-back),p(edge,base),photo,mm,.015,.994,.052,.828);
    for(let y=height;y<capY-.02;y+=rep){
     regionPanel(p(edge,y+rep),p(edge,y+rep,-back),p(edge,y,-back),p(edge,y),photo,mm,.016,.95-sill,.052,.828)
    }
    if(rise){
     mesh([vert(p(edge,capY),mm,0,.39),vert(p(edge,capY+rise,-retreat*.5),mm,.5,.058),vert(p(edge,capY,-retreat),mm,1,.39)],photo)
    }
   }
   const flip=rand(key+46)<.411&&index!==5&&index!==7&&index!==8;
   const crop=detached?.011:rand(key+61)*.097;
   const left=flip?1-crop:crop,right=flip?crop:1-crop;
   {
    regionPanel(p(-r,height),p(r,height),p(r,base),p(-r,base),photo,tone,0,1,left,right);
    for(let l=0;l<n;l++){
     const y=height+l*rep;
     if(y>cam[1]+(c[2]+16)*(cy/F+.28))break;
     regionPanel(p(-r,y+rep),p(r,y+rep),p(r,y),p(-r,y),photo,mul(tone,1.05),.012,.961-sill,left,right)
    }
   }
   if(store)PortShops.draw(S.history,store,p,r,ledge,d,{map,face,beam,cached,spark});
   // Eaves with genuine depth. Ridge caps, corbels, stone courses and
   // small projecting details drop out independently as the driver recedes.
   if(rise){
    const over=r+.35;
    const roof=id==='ke'?[133,99,59]:id==='ca'?[53,58,51]:[51,55,65];
    face(p(-over,capY+.04,.64),p(over,capY+.04,.64),p(over,capY+rise,-retreat*.5),p(-over,capY+rise,-retreat*.5),roof);
    if(d<116){
     const ridge=mul(roof,1.55);
     if(d<63){
      for(let a of [-1,1]){
       beam(p(a*over,capY+.076,.67),p(a*over,capY+rise+.016,-retreat*.5),.134,id==='no'?t:ridge);
       beam(p(a*over,capY+.063,-retreat),p(a*over,capY+rise+.021,-retreat*.5),.127,id==='no'?t:ridge)
      }
     }
     beam(p(-over,capY,.65),p(over,capY,.65),.218,shadow);
     beam(p(-over,capY+rise,-retreat*.5),p(over,capY+rise,-retreat*.5),.204,roof);
     if(id!=='ke'&&rand(address+144)>.58)beam(p(r*.58,capY,-3.57),p(r*.58,capY+rise+.85,-3.57),.53,shadow)
    }
   }
   if(d>(rough?82:115))continue;
   if(!rise){
    const cap=mul(t,1.04);
    beam(p(-r,capY,.16),p(r,capY,.16),.28,cap);
    beam(p(-r,capY-.18,.17),p(r,capY-.18,.17),.107,shadow);
    if(id==='uk'||id==='fr'){
     const attic=id==='fr'?1.73:.46;
     face(p(-r,capY),p(r,capY),p(r,capY+attic,-.74),p(-r,capY+attic,-.74),[64,71,86]);
     for(let a of [-.61,.61]){
      const q=r*a,pow=rand(address+92+a);
      if(pow>.26)beam(p(q,capY,-.98),p(q,capY+attic+.29+pow,-.98),.48,t)
     }
    }
   }
   if(d>(rough?58:79))continue;
   if(detached)for(let a of [-1,1]){
    beam(p(a*(r-.12),.16,.07),p(a*(r-.12),capY,.07),.214,t);
    beam(p(a*(r-.26),.16,.07),p(a*(r-.26),capY,.07),.052,shadow)
   }
   if(belt||id==='eg'||id==='in'){
    const ledgeColor=id==='cn'?[54,133,189]:mul(t,1.07);
    beam(p(-r,ledge,.18),p(r,ledge,.18),.22,ledgeColor);
    beam(p(-r,ledge-.134,.21),p(r,ledge-.134,.21),.078,shadow);
    if((id==='fr'||id==='br'||id==='it'||id==='au')&&d<60){
     const h=height*(sill+belt);
     face(p(-r+.2,h,.02),p(r-.2,h,.02),p(r-.2,h,.59),p(-r+.2,h,.59),shadow);
     beam(p(-r+.2,h,.6),p(r-.2,h,.6),.141,mul(t,1.13))
    }
   }
   const lip=id==='jp'||id==='ca'||id==='ke'||id==='au';
   if(lip){
    face(p(-r-.15,ledge+.339),p(r+.15,ledge+.339),p(r+.15,ledge-.055,1.06),p(-r-.15,ledge-.055,1.06),shadow);
    beam(p(-r-.15,ledge-.06,1.06),p(r+.15,ledge-.06,1.06),.15,t);
    for(let a of [-.9,.9])beam(p(r*a,.19,.843),p(r*a,ledge,.843),.177,shadow)
   }
   if(detached&&d<61){
    // Stone porch edge, turned stair posts and shaded steps.
    const width=min(4.6,r*.89);
    for(let l=0;l<2;l++){
     const v=1.95-.62*l,top=.265+.101*l;
     face(p(-width,top,v),p(width,top,v),p(width,top,v-.641),p(-width,top,v-.641),mul(t,.65));
     face(p(-width,top,v),p(width,top,v),p(width,top-.101,v),p(-width,top-.101,v),shadow)
    }
    for(let a of [-1,1]){
     const q=a*width;
     beam(p(q,.17,1.77),p(q,1.113,1.77),.108,shadow);
     beam(p(q,1.092,1.77),p(q,1.442,.25),.073,t)
    }
   }
   if(d>(rough?37:54))continue;
   map(p(-r,.176),p(r,.176),p(r,.176,2.37),p(-r,.176,2.37),contact,rgb(1),true);
   // A port tenant already has a dated awning. Generic cloth would cover its sign.
   if(!store&&(id==='fr'||id==='it'||id==='uk'||id==='br'||id==='eg'||id==='in')&&rand(key+18)>.292){
    const type=id==='fr'?1:id==='uk'?0:floor(rand(key+77)*4);
    const cloth=strandLinen(type);
    const y=min(4.09,ledge-.12),reach=1.31;
    for(let a of [-1,1]){
     if(rand(key+311+a*23)<.227)continue;
     const u=(a-.877)*r*.5,v=(a+.877)*r*.5;
     map(p(u,y),p(v,y),p(v,y-.34,reach),p(u,y-.34,reach),cloth,tone);
     map(p(u,y-.34,reach),p(v,y-.34,reach),p(v,y-.58,reach),p(u,y-.58,reach),cloth,mul(tone,.81));
     for(let s of [u,v])beam(p(s,y-.91,.075),p(s,y-.4,reach),.048,[56,51,48])
    }
   }
   if(id==='cn'){
    const glow=rand(key+33)<.45?[113,207,255]:[255,101,151];
    const u=r*.89;
    beam(p(u,.45,.13),p(u,ledge*1.42,.13),.122,glow);
    beam(p(-r,ledge,.211),p(r,ledge,.211),.039,glow);
    spark(p(u,ledge,.26),.85,glow[0]>155?'red':'blue',.53)
   }
   if(id==='jp'||id==='cn'||id==='no'||id==='ke'||id==='ca'||id==='uk'){
    for(let a of [-1,1]){
     const q=r*a*(.43+.22*rand(key+4));
     const v=ledge-(id==='jp'?.56:1.04),w=lip?.95:.51;
     beam(p(q,v+.52),p(q,v+.52,w),.053,shadow);
     beam(p(q,v+.51,w),p(q,v+.398,w),.051,shadow);
     beam(p(q,v+.39,w),p(q,v,w),id==='jp'?.31:.17,id==='jp'?[212,60,40]:[253,195,110]);
     spark(p(q,v+.166,w+.06),id==='jp'?.85:.55,id==='jp'?'red':'amber',.57)
    }
   }
  }
 }
 // Planting and back lots keep roof lines varied in the fishing villages.
 if(rural||id==='jp'){
  if(mid[2]>-14&&mid[2]<136){
   for(let k=-1;k<=1;k++){
    const a=seed+k*41;
    trees(z+k*11.51,x+25*rand(a+81)-12,a,11+rand(a+172)*9)
   }
  }
 }
}

const reverseRows={
 jp:[2,353,297],it:[360,347,661],eg:[712,298,968],in:[1015,237,1208],
 br:[2,336,279],uk:[343,309,601],fr:[658,325,929],cn:[989,263,1192],
 no:[2,309,266],au:[316,308,576],ke:[629,308,901],ca:[943,309,1192]
};
// The wide front view ends midway down the right shoulder of
// Kilimanjaro. Continue its slope around the bend until the much
// shallower escarpment in the western view takes over. The ridge
// lives in panorama space so it stays still across camera moves.
function acaciaRidge(c,f,lap,h){
 const a=f-lap-5,length=round(lap*2.29);
 const rise=t=>.333+.187*t+.101*ease((t-.21)/.67)+.026*sin(3.5*t)-
  .0079*sin(t*17.7)-.0027*cos(t*39)-.0021*sin(t*121);
 c.save();
 c.beginPath();c.moveTo(a,h*.78);
 for(let i=0;i<=length;i++){
  const y=h*rise(i/length)+.91*rand(33000+i);
  c.lineTo(a+i,y)
 }
 c.lineTo(a+length,h*.78);c.closePath();c.clip();
 // Compare against the rear hills before the foreground acacia. The
 // warm hue of the obscuring air increases with the sightline.
 for(let i=0;i<=length;i+=3){
  const t=i/length;
  const glow=ease((t-.07)/.82);
  const x=a+i,y=h*(rise(t)+.015);
  const band=c.createLinearGradient(0,y-12,0,min(h*.741,y+h*.242));
  const red=round(124+glow*79),green=round(106+glow*49),blue=round(123+glow*17);
  const opacity=1-ease((t-.66)/.326);
  band.addColorStop(0,'rgba('+red+','+green+','+blue+','+opacity+')');
  band.addColorStop(.34,'rgba('+(red+14)+','+(green+9)+','+(blue+6)+','+opacity*.90+')');
  band.addColorStop(1,'#bb888100');
  c.fillStyle=band;c.fillRect(x,0,3,h)
 }
 c.restore()
}
function skyRing(front,back,row,frac,hor){
 const h=628,w=4704,f=round(w*frac),lap=round(f*.188);
 const [top,high,horizon]=row;
 const edge=round(hor*h);
 const strip=buf(f,h,c=>{
  c.drawImage(front,0,0,f,h);
  // Angle the feather toward the horizon. High edges fade into the
  // adjoining sky before the bases of hills or the opposite shore.
  c.globalCompositeOperation='destination-in';
  for(const right of [false,true]){
   const edge=right?f:0,sign=right?-1:1,k=row===reverseRows.ke?.128:.078;
   const x=edge+sign*4,y=h;
   // The gradient must be fully opaque before the reverse plate ends,
   // even on the top row. Otherwise the overlap leaves a vertical cut.
   const span=(lap-11-y*k)/(1+k*k);
   const alpha=c.createLinearGradient(x,y,x+sign*span,y+span*k);
   for(let i=0;i<=12;i++){
    const a=i/12;alpha.addColorStop(a,'rgba(255,255,255,'+(a*a*(3-2*a))+')')
   }
   c.fillStyle=alpha;c.fillRect(0,0,f,h)
  }
 });
 return buf(w,h,c=>{
  const total=w-f+lap*2,mid=round(total*.485),marge=round(total*.096);
  const plate=buf(total,h,p=>{
   const stretch=(x,len)=>{
    p.drawImage(back,0,top,back.width,horizon-top,x,0,len,edge);
    p.drawImage(back,0,horizon,back.width,high+top-horizon,x,edge,len,h-edge)
   };
   stretch(mid-marge,total-mid+marge);
   const tail=p.createLinearGradient(mid-marge,0,mid+marge,0);
   tail.addColorStop(0,'#fff0');tail.addColorStop(.22,'#ffffff18');tail.addColorStop(.78,'#ffffffed');tail.addColorStop(1,'#fff');
   p.fillStyle=tail;p.globalCompositeOperation='destination-in';p.fillRect(0,0,total,h);
   p.globalCompositeOperation='destination-over';stretch(0,mid+marge)
  });
  c.drawImage(plate,f-lap,0);c.drawImage(plate,f-lap-w,0);
  if(row===reverseRows.ke)acaciaRidge(c,f,lap,h);
  c.drawImage(strip,0,0)
 })
}
let lastLandscape=null,cityCols;
function citySky(s){
 const {plate,net,old,future,arid,night,L}=scene;
 const pano=L.harbour?.57:{us:1.01,jp:.56,it:.53,eg:.492,br:.595,no:.63,in:.527,uk:.50,au:.62,ke:.555,fr:.417,ca:.542,cn:.478}[L.id];
 const kPan=min(pano,w>h?max(.41,.60*h/F):1.22);
 const bearing=({usold:.675,auold:.60,cnold:.53,ke:.395,fr:.506,eg:.226})[plate]??net.p[11];
 const van=round(cy+F*Math.tan(pitch)),lens=3*kPan*F,extent=L.id==='us'?3.09*pano:Math.max(1.61,3.09*pano);
 const opposite=L.harbour&&s.history&&typeof Riverfront!=='undefined';
 const rear=images['reverse'+net.p[10]],ring=opposite||!!(rear&&net.i),key='horizon-'+plate+(ring?'-full':'')+(opposite?Riverfront.key(s.history):'');
 if(lastLandscape!==key){if(lastLandscape)atlasCache.delete(lastLandscape);lastLandscape=key}
 const hor=({usold:.81,auold:.76,cnold:.75})[plate]||L.hor;
 const sky=cached(key,()=>opposite?Riverfront.ring(s.history,images[plate]):
  ring?skyRing(images[plate],rear,reverseRows[L.id],extent/tau,hor):buf(2496,832,c=>c.drawImage(images[plate],0,0,2496,832)),0)[0];
 if(opposite)Riverfront.illuminate(sky,s.history,scene.lightAt);
 skyline=sky;seaLine=floor(sky.h*hor);storedScale=-1;
 const src=sky.data,sw=sky.w;
 const sunDir=(scene.light-bearing)*extent;
 scene.vehicleSky={bearing,extent,ring,sunDir};
 // One ground vector per metre of height. The camera can orbit independently.
 // Broad skylight softens cast shadows, especially on the hazy coasts.
 const length=night?0:({us:2.36,fr:2.08,br:2.07,ke:1.96,in:1.71,eg:1.74})[L.id]??1.32;
 scene.castX=-sin(sunDir)*length;scene.castZ=-cos(sunDir)*length;
 scene.van=van;scene.lightX=cx+F*Math.tan(Arcade.wrap(sunDir-yaw));
 if(cos(yaw-sunDir)<0||['ca','au','jp','it'].includes(L.id))scene.lightX=-w*3;
 if(!cityCols||cityCols.length!==w)cityCols=new Int32Array(w);
 const cols=cityCols,aim=yaw+bearing*extent;
 for(let x=0;x<w;x++){
  const theta=aim+Math.atan((x-cx)/F);
  cols[x]=floor(ring?mod(theta/tau,1)*sw:(1-abs(mod(theta/extent,2)-1))*(sw-1))
 }

 // Positive bank drops the horizon to the right, as in P and screen.
 const ky=sky.h/(lens/3),tilt=-Math.tan(bank),roll=tilt*ky,half=max(cx,w-cx);
 if(!sky.cap&&seaLine-van*ky-abs(roll)*half<1){
  const base=buf(sw,1,c=>{
   const data=c.createImageData(sw,1);
   new Uint32Array(data.data.buffer).set(src.subarray(0,sw));c.putImageData(data,0,0)
  });
  sky.cap=texture(crown(plate,base,sw,160))[0].data
 }
 if(opposite&&sky.lighting?.step)scene.harbourLens={w,h,cx,van,ky,roll,aim,F,depth,line:seaLine};
 const capRow=r=>(159*r/(r-.86*sky.h)|0)*sw;
 const range=max(1,338.6-max(abs(cam[0]),abs(cam[2])));
 const rows=clamp(ceil(van+abs(tilt)*half+7+net.p[8]*F/130+(F+half*half*.58/F)*cam[1]/range),0,h);
 dst.fill(0xff433644,rows*w);
 const limit=coastRows(sky,rows,van,abs(tilt)*half);
 const sea=L.harbour?[38,68,98]:Marina.color[L.id],H=cam[1]+.82;
 const swells=['ca','jp'].includes(L.id)?.62:['it','br','au'].includes(L.id)?1.15:.89;
 const e0=cam[0]+(scene.bends?.x0||0),n0=cam[2]+(scene.bends?.z0||0);
 const lit=!night&&scene.lightX>-F*.5&&scene.lightX<w+F*.5;
 if(!arid&&!windGrid)windGrid=waveTable();
 const phase=time,texels=sky.h-seaLine-4,vf=F*ky,travel=abs(s.speed||0)*.0021;
 // These stay fixed across a frame. Keep buffer offsets integral and the
 // wave rays in full precision on a banking turn.
 const pixels=dst,width=w|0,line=seaLine|0,sunX=scene.lightX,red=sea[0],green=sea[1],blue=sea[2];
 for(let y=0;y<rows;y++){
  const r=y-van,row=line+r*ky;
  if(!roll&&r<=0){
   const k0=row<0?capRow(row):(row|0)*sw,source=row<0?sky.cap:src;
   for(let x=0,k=y*width|0;x<width;x++,k++)pixels[k]=source[(k0+cols[x])|0];
   continue
  }
  if(arid&&r>abs(tilt)*half){
   const base=min(sky.h-1,line+floor((sky.h-line-1)*(1-exp(-r*.014))))*sw;
   for(let x=0,k=y*width|0;x<width;x++,k++)pixels[k]=src[base+cols[x]];
   continue
  }
  const below=clamp(row|0,line+1,sky.h-1)*sw;
  for(let x=0,k=y*width|0;x<width;x++,k++){
   const ay=row+(x-cx)*roll;
   if(ay<=line){
    pixels[k]=ay<0?sky.cap[capRow(ay)+cols[x]]:src[(ay|0)*sw+cols[x]]
   }else{
    // Silhouettes, sloping streets and seams can leave tiny openings.
    // Show the original waterfront there instead of a blank matte.
    if(arid||y>limit[x]){pixels[k]=src[(below+cols[x])|0];continue}
    if((x&1)&&y<=limit[x-1]&&ay>line+abs(roll)){pixels[k]=pixels[k-1];continue}
    // Invert P at the waterline. Waves stay on the water through a
    // steering input, a banking orbit or a change to a longer lens.
    const v=(ay-line)/vf,dx=(x-cx)/F,dy=(y-cy)/F;
    const across=dx*co+dy*si,down=dy*co-dx*si,forward=cp+sp*down;
    const d=H/max(.0001,cp*down-sp);
    const east=e0+d*(sn*forward+cs*across),north=n0+d*(cs*forward-sn*across);
    // Suppress short crossing waves before their projected wavelengths
    // fall below a pixel or blur with the speed of the car.
    const footprint=d*d/(F*H)+travel;
    const lift=swells/(1+.48*footprint),detail=swells*max(0,1.16/(1+2.39*footprint)-.16);
    const a=wind(east*7.3+phase*13,north*6.7+phase*3.7);
    const b=wind(north*8.4-phase*11.1,east*9.3+phase*5.3);
    const c=detail?wind(east*24.1+phase*20.7+3*b,north*23.4-phase*7.95+2*a):0;
    const e=detail?wind(north*42.9-phase*25.3+3*b,east*54.7+phase*12.2+2*a):0;
    const cap=detail*(c+.76*e);
    const nx=lift*(.49*a+.35*b)+detail*(.24*c+.26*e);
    const nz=lift*(.52*a-.49*b)+detail*(.57*c-.47*e);
    const sx=clamp(cols[x]+round((1+18*v)*nx),0,sw-1)|0;
    const j=clamp((line-(ay-line)*.66+(5+v*71)*nz)|0,1,line)|0;
    const pix=src[(j*sw+sx)|0],refl=max(.04,(night?.42:.315)+.054*nx+.093*nz+.039*cap);
    const dist=min(.88,v*1.94),gain=.685-.17*dist-.052*nx+.039*cap;
    const q=clamp((line+2+texels*(dist+.11*nz+.053*nx))|0,line+1,sky.h-1)|0;
    const tint=src[(q*sw+sx)|0],body=.31*dist;
    const strip=lit?max(0,1-abs((x-sunX)/F+.069*nx)*6.65):0;
    const shine=strip*strip*max(0,1-abs(nz-.36)*2.15)*115;
    pixels[k]=col(refl*(pix&255)+gain*(tint&255)+body*red+shine,
      refl*(pix>>8&255)+gain*(tint>>8&255)+body*green+shine*.83,
      refl*(pix>>16&255)+gain*(tint>>16&255)+body*blue+shine*.56)
   }
  }
 }
 depth.fill(0);wetDepth.fill(0);
 // Draw the harbour before even the partially transparent tree edges.
 if(!arid)quayTraffic()
}
function coastRows(sky,rows,van,edgeTilt){
 const {net,arid}=scene;
 const limit=sky.edge?.length===w?sky.edge:(sky.edge=new Int32Array(w));
 if(arid||max(abs(cam[0]),abs(cam[2]))>=333)limit.fill(rows);
 else{
  // Project the island through the same street bends as the road. Water
  // behind the promenade gets a cheap fallback, even on a banked turn.
  limit.fill(ceil(van+edgeTilt+6+F*(net.p[8]*.006+cam[1]/162)));
  for(const side of [-334,334])for(const edge of [0,1]){
   let a;
   for(let q=-336;q<=336;q+=24){
    const b=edge?P(q,-.12,side):P(side,-.12,q);
    if(a&&(a[2]>.15||b[2]>.15)){
     let v=a,t=b;
     if(v[2]<.15||t[2]<.15){
      const p=[lerp(v[0],t[0],(.15-v[2])/(t[2]-v[2])),lerp(v[1],t[1],(.15-v[2])/(t[2]-v[2])),.15];
      if(v[2]<.15)v=p;else t=p
     }
     const ax=cx+F*v[0]/v[2],bx=cx+F*t[0]/t[2];
     const lo=max(0,ceil(min(ax,bx))),hi=min(w-1,floor(max(ax,bx)));
     if(hi>=lo&&abs(bx-ax)>.0001){
      const ay=cy-F*v[1]/v[2],dy=(cy-F*t[1]/t[2]-ay)/(bx-ax);
      for(let x=lo;x<=hi;x++)limit[x]=max(limit[x],ceil(ay+(x-ax)*dy+6))
     }
    }
    a=b
   }
  }
 }
 return limit
}
// One small periodic spectrum. The wind and chop layers drift
// independently so that nearby ripples break up instead of forming stripes.
let windGrid;
function waveTable(){
 const grid=new Float32Array(256*256);
 for(let k=0;k<29;k++){
  const angle=rand(k+157)*2.6-1.3,rate=2+15*rand(k+76);
  const U=16*round(rate*cos(angle)),V=16*round(rate*sin(angle)),seed=4096*rand(77+k*16)|0;
  const amp=.232-.036*rand(k+117);
  for(let y=0;y<256;y++){
   const phase=V*y+seed;
   for(let x=0,i=y*256;x<256;x++,i++)grid[i]+=amp*chop[(phase+x*U)&4095]
  }
 }
 return grid
}
function wind(x,y){
 return windGrid[(floor(y*2+.5)&255)*256+(floor(x*2+.5)&255)]
}
// The two lanes run continuously past the ends of the quay. Crossing a
// street boundary never duplicates a vessel or changes its wake direction.
function quayTraffic(){
 if(!images.vessels)return;
 for(const rot of [false,true])for(const side of [1,-1]){
  const edge=334*side;
  if(abs((rot?cam[2]:cam[0])-edge)>222||
     !Arcade.shore(rot?0:3*side,rot?3*side:0,rot,side))continue;
  const centre=rot?cam[0]:cam[2];
  const point=(u,t)=>rot?[t,edge+side*u]:[edge+side*u,t];
  if(scene.L.harbour&&Marina.harbourTraffic){
   // The Old Port visit and the parked view share a clock and a berth.
   const fleet=Marina.harbourTraffic(S,time);
   serviceDock(point,S.history,S.history?.elapsed??time);
   for(const boat of fleet){
    const {off,drift,key,dir}=boat;
    if(abs(drift-centre)>235)continue;
    const [p,q]=point(off,drift);
    if(nearCell(p,q,19,211))quayVessel(point,off,drift,p,q,key,dir,rot,side,boat)
   }
   continue
  }
  for(const dir of [-1,1]){
   const gap=dir>0?198:217,speed=scene.old?1.66:scene.future?4.15:2.92;
   const phase=(dir>0?-148:58)+43*scene.L.i+time*speed*dir;
   const n=round((centre-phase)/gap);
   for(let j=n-1;j<=n+1;j++){
    const drift=phase+j*gap;
    if(abs(drift-centre)>235)continue;
    const key=j+scene.L.i*57+dir*27+17*side+(rot?67:0);
    const off=dir>0?23+rand(key)*1.84:36+3.3*rand(key);
    const [p,q]=point(off,drift);
    if(nearCell(p,q,19,211))quayVessel(point,off,drift,p,q,key,dir,rot,side)
   }
  }
 }
}
// Place the same 8.44 metre berth and its covered exhibit at the physical
// wharf, without adding a whole street of copies when the camera moves.
function serviceDock(point,history,time){
 const [x,z]=point(7.53,-268);
 if(!nearCell(x,z,13,102)||history?.objects&&!history.objects.pier)return;
 const timber=history?.objects?.pier?.state==='timber'||!history&&scene.old;
 const snow=history?.season==='winter',glass=history?.boat?.state==='exhibit'||!history&&scene.future;
 const lift=timber?0:.022*sin(time*1.63+1.7);
 const at=(u,v,h)=>{const [a,b]=point(v,-262.7-u);return P(a,h-.82+lift,b)};
 const shade=(r,g=r,b=g)=>[r*255,g*255,b*255];
 const edge=shade(.28,.26,.25),metal=shade(.15,.17,.22),pale=shade(.9,.82,.71);
 const top=.38,step=timber?.175:.24;
 const grain=Marina.deckTile?cached('clock-quay-plank',Marina.deckTile):null;
 face(at(3.63,6.75,-.03),at(3.63,8.44,-.03),at(3.63,8.44,top),at(3.63,6.75,top),edge);
 face(at(13,6.75,-.03),at(13,8.44,-.03),at(13,8.44,top),at(13,6.75,top),edge);
 face(at(3.63,6.75,-.03),at(13,6.75,-.03),at(13,6.75,top),at(3.63,6.75,top),metal);
 for(let q=3.63,i=0;q<13;q+=step,i++){
  const k=.47+rand(i*7.43)*.24;
  const deck=snow?shade(.85,.91,.98):timber?shade(k*.77,k*.54,k*.43):shade(k,k*.81,k*.63);
  const b=min(q+step,13);
  if(grain)map(at(q,6.75,top),at(q,8.44,top),at(b,8.44,top),at(b,6.75,top),grain,mul(deck,1/191));
  else face(at(q,6.75,top),at(q,8.44,top),at(b,8.44,top),at(b,6.75,top),deck)
 }
 beam(at(3.63,6.75,top),at(13,6.75,top),.041,pale);
 for(const q of [3.94,6.12,8.45,10.79]){
  const v=timber?.91:.64;
  beam(at(q,8.18,top),at(q,8.18,v),.14,metal);
  beam(at(q-.09,8.18,v),at(q+.09,8.18,v),.043,pale);
  beam(at(q,6.7,-.035),at(q,6.7,.41),.18,edge)
 }
 // Keep the ramp outside both footpaths. Use the same moving deck as
 // the waterfront observer, converting still-water heights exactly once.
 if(Marina.gangways){
  const boat=Marina.inspectBoat({history,era:scene.era},{t:time});
  const world=([q,d,y])=>at(q,d,y-lift);
  Marina.gangways(boat.present?boat:null,lift,timber,snow,
   (a,b,c,d,t)=>{
    if(grain&&a[0]!==b[0]&&a[1]!==d[1])map(world(a),world(b),world(c),world(d),grain,mul(t,1/191));
    else face(world(a),world(b),world(c),world(d),t)
   },
   (a,b,r,t)=>beam(world(a),world(b),r,t))
  for(const q of [3.95,5.95]){
   const lamp=at(q,4.84,1.803-lift);
   beam(at(q,4.84,1.78-lift),at(q,4.84,1.826-lift),.068,[252,201,124]);
   spark(lamp,.2,'amber',.29)
  }
  for(const a of boat.people||[])if(a.stand>.97){
   const pad=(x,y)=>at(a.q+x,a.off+y,Marina.boardHeight(boat,a.q+x,a.off+y)-lift+.009);
   map(pad(-.37,-.178),pad(.27,-.178),pad(.27,.178),pad(-.37,.178),walkMask,rgb(.587))
  }
  if(Marina.waterfowl)for(const bird of Marina.waterfowl({history,era:scene.era},{t:time}))
   Marina.gull(bird,(a,b,c,d,t)=>face(world(a),world(b),world(c),world(d),t));
  if(boat.present&&Marina.wakeTrace){
   const trail=Marina.wakeTrace({history,era:scene.era},{t:time});
   Marina.crests(trail,(q,d,u,v,l,b,alpha,index)=>{
    const shade=min(6,round(alpha*6));
    if(!shade)return;
    const mid=at(q,d,-lift);
    if(mid[2]<.5||abs(mid[0])-l>mid[2]*cx/F)return;
    const foam=cached('stern-'+shade+'-'+index,()=>buf(192,48,c=>{
     c.globalAlpha=shade/6;c.drawImage(Marina.roller(index),0,0)
    }));
    const corner=(x,y)=>at(q+(u*x*l-v*y*b)*.5,d+(v*x*l+u*y*b)*.5,.023-lift);
    map(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),foam,rgb(.94,.969,1),true)
   })
  }
 }
 if(glass){
  for(const q of [.83,3.81,6.79,9.77])for(const off of [8.52,11.45])
   beam(at(q,off,.02),at(q,off,2.13),.056,metal);
  face(at(.78,8.4,2.13),at(.78,11.69,2.13),at(9.82,11.69,2.13),at(9.82,8.4,2.13),
   snow?shade(.95,.97,1):shade(.33,.45,.49));
  beam(at(.78,8.4,2.14),at(9.82,8.4,2.14),.073,pale)
 }
}
function quayVessel(point,off,drift,p,q,key,dir,rot,side,service){
 const vessel=service?service.vessel:scene.old?1:mod(key,4);
 const boat=service?service.boat:Marina.sprite(vessel,scene.night,scene.era);
 if(!boat)return;
 const len=service?service.len:[13.1,10.6,15.3,10.8][vessel]*(.92+.23*rand(key*7));
 const phase0=time*1.51+key;
 const wl=-.82+(service?.rise??(.065*sin(phase0)+.028*sin(1.53*phase0)));
 // A close street shot can frame the crew with the hull less than
 // six metres away. Keep the original clipping for profile traffic.
 const depth=P(p,wl,q)[2];
 if(depth<(service?.id==='hirondelle'?2.85:6))return;
 const span=F*len/depth;if(span<3.15)return;
 const tone=scene.night?rgb(.87,.91,1.07):scene.id==='us'?rgb(.98,.84,.74):rgb(1,.98,.98);
 const name=service?service.name:'quay-'+vessel+'-'+Number(scene.night)+'-'+Number(scene.future);
 const body=cached(name,()=>buf(boat.width,boat.height,c=>c.drawImage(boat,0,0)));
 const h=len*boat.height/boat.width,rock=service?.trim!=null?len*service.trim:.124*sin(phase0*.77);
 const across=service?.across||0,along=service?.along;
 const coord=(u,v,y)=>{
  const [a,b]=along!=null?point(off+(u*across+v*along)*len,drift-(u*along-v*across)*len):
   point(off+v*len,drift+dir*u*len);
  return P(a,y,b)
 };
 // Preserve a minimum physical beam when looking along the hull.
 const tip=coord(.5,0,wl),tail=coord(-.5,0,wl);
 if(tip[2]<.35||tail[2]<.35)return;
 const width=abs(tip[0]/tip[2]-tail[0]/tail[2])*depth/len;
 const beamWidth=max(0,.27-width)*len*(along==null?dir:-along)*(rot?side:-side);
 const vertex=(u,v,wobble=0)=>{
  const t=coord(u,0,wl+h*v+rock*u);
  t[0]+=u*beamWidth+wobble;
  return t
 };
 if(span>17){
  const mirror=cached(name+'-reflection',()=>buf(240,120,c=>{
   for(let r=0;r<120;r++){
    const v=r/120,f=1-v;
    const wobble=(1+rand(r)*4+9*v)*sin(.77*r+rand(3*r));
    c.globalAlpha=(.58+.32*rand(17*r))*f*f;
    c.drawImage(boat,0,boat.height*.966*f-2,boat.width,3,12+wobble,r,216,1);
   }
  }));
  const waves=span>70?8:4,cast=scene.night?rgb(.84,.92,.98):rgb(.67,.73,.79);
  for(let i=0;i<waves;i++){
   const v=i/waves,v1=(i+1)/waves;
   const a=len*.019*sin(phase0+v*28),b=len*.019*sin(phase0+v1*28);
   mesh([vert(vertex(-.55,-v*.82,a),cast,0,v),vert(vertex(.55,-v*.82,a),cast,1,v),
     vert(vertex(.55,-v1*.82,b),cast,1,v1),vert(vertex(-.55,-v1*.82,b),cast,0,v1)],mirror,true)
  }
  const wake=cached('quay-wake',()=>buf(384,144,c=>{
   c.fillStyle='#11162e73';c.beginPath();c.ellipse(292,72,77,14,0,0,tau);c.fill();
   c.fillStyle='#f1ffff';
   for(const side of [-1,1])for(let i=1;i<680;i++){
    const d=rand(i*19),a=rand(i*2),b=rand(i+8);
    const edge=5+56*d,cross=side*(edge+(.5-a)*(4+18*d));
    const u=363-351*d,v=72+cross+sin(d*62)*1.48;
    c.globalAlpha=(1-d)*(.066+.49*b*b)*(.4+.6*abs(sin(d*27)));
    c.beginPath();c.ellipse(u,v,1.2+4*b,1.5*a+.42,.03-side*.17,0,tau);c.fill()
   }
   for(let i=1;i<510;i++){
    const d=rand(i*16),a=rand(i*13);
    c.globalAlpha=.42*(1-d)*a;
    c.beginPath();c.ellipse(224-211*d,72+(rand(i*6)-.5)*(15+29*d),1+4*a,1.4,.09*sin(i),0,tau);c.fill()
   }
  }));
  const power=service?service.wake:1;
  const bow=.588,end=(service?-.58-1.33*power:-1.91)+sin(phase0)*.072;
  const shimmer=(.5+.015*sin(1.63*phase0))*(.35+.65*power);
  if(power>.034&&service?.id!=='hirondelle')map(coord(end,-shimmer,wl),coord(bow,-shimmer,wl),coord(bow,shimmer,wl),coord(end,shimmer,wl),
    wake,scene.night?rgb(.43,.62,.75):rgb(.91,.98,1),true)
  if(service?.id==='hirondelle'&&power>.11){
   const froth=cached('port-spray',()=>buf(192,48,c=>{
    const pic=c.createImageData(192,48),p=new Uint32Array(pic.data.buffer);
    for(let k=0;k<p.length;k++){
     const x=(k%192)/96-1,y=(k/192|0)/24-1;
     const n=rand(k*17.21),bump=.116*sin(8*x)+.109*sin(15*x)+.178*rand((k>>2)%48);
     const dy=y+bump,a=clamp((.91-x*x-dy*dy*1.95)*1.47,0,1);
     p[k]=(a*(66+133*n)<<24)|0xf2f8ff
    }
    c.putImageData(pic,0,0)
   }));
   const shift=(S.history?.elapsed??time)*1.07;
   for(let i=0;i<16;i++){
    const f=mod(shift*.625+i/16,1),d=.35-f*.94;
    const offset=(i%2?1:-1)*(.071+.107*f)*power,t=.173+.133*rand(i);
    const z=wl+.015+.043*sin(i*4.32+phase0*1.72);
    const a=offset-.046,b=offset+.046;
    map(coord(d-t,a,z+.11),coord(d+t,a,z+.11),coord(d+t,b,z-.013),coord(d-t,b,z-.013),froth,rgb(.94,.96,.99),true)
   }
  }
 }
 let model=false;
 if(service?.id==='hirondelle'&&span>22&&Marina.launchMesh){
  const world=(u,d,y)=>{const [a,b]=point(d,-262.7-u);return P(a,y-.82,b)};
  const project=(u,d,y)=>{
   const a=world(u,d,y),inv=1/max(.32,a[2]);
   return [cx+F*a[0]*inv,cy-F*a[1]*inv,inv]
  };
  const clock=S.history?.elapsed??time;
  model=Marina.launchMesh(service,clock,project,tri);
  if(model)Marina.crewMesh(service,clock,project,(u,d,y)=>F/max(.32,world(u,d,y)[2]),tri)
 }
 // Dynamic paddle, rigging and pot hauler. Local coordinates are metres.
 if(service?.kind>0&&span>19&&Marina.workDeck){
  model=Marina.workDeck(service,(u,v,h)=>coord(u/len,v/len,h-.82),face,beam,true)
 }
 if(!model)map(vertex(-.5,.965),vertex(.5,.965),vertex(.5,-.035),vertex(-.5,-.035),body,tone,true);
 if(span>29&&(scene.night||scene.future)&&service?.state!=='exhibit'&&service?.kind!==5){
  spark(vertex(.34,.141),.68,scene.future?'blue':'amber',.73);
  spark(vertex(-.27,.215),.38,'red',.52)
 }
}
function plaza(x,z,width,depth,y,mat,f=rgb(1),rot=false,alpha=false){
 const u=width*.5,v=depth*.5;
 // A single chord puts the curb and its texture up to several metres
 // apart on the waterfront. Share UVs over short strips and only
 // subdivide within the distance where the bend can be resolved.
 if(scene.L.harbour&&depth>6&&abs(x-cam[0])+abs(z-cam[2])<155+u+v){
  const n=round(depth/5.5);
  if(n>1){
   let a=P(x-u,y,z+v),b=P(x+u,y,z+v);
   for(let k=1;k<=n;k++){
    const u0=(k-1)/n,u1=k/n,t=z+v-depth*u1;
    const c=P(x+u,y,t),d=P(x-u,y,t);
    if(!mat)face(a,b,c,d,f);
    else if(rot)mesh([vert(b,f,u0,0),vert(c,f,u1,0),vert(d,f,u1,1),vert(a,f,u0,1)],mat,alpha);
    else mesh([vert(a,f,0,u0),vert(b,f,1,u0),vert(c,f,1,u1),vert(d,f,0,u1)],mat,alpha);
    a=d;b=c
   }
   return
  }
 }
 const a=P(x-u,y,z+v),b=P(x+u,y,z+v),c=P(x+u,y,z-v),d=P(x-u,y,z-v);
 if(!mat)face(a,b,c,d,f);
 else if(rot)map(b,c,d,a,mat,f,alpha);else map(a,b,c,d,mat,f,alpha)
}
function cityShade(x,z,w,l,y=.19,r=.69){
 const mat=cached('car contact',()=>buf(96,96,c=>{
  let f=c.createRadialGradient(48,48,1,48,48,48);
  f.addColorStop(0,'#060719fb');f.addColorStop(.48,'#110e26bb');f.addColorStop(.77,'#140d312c');f.addColorStop(1,'#06051b00');
  c.fillStyle=f;c.fillRect(0,0,96,96)
 }));
 plaza(x,z,w,l,y,mat,rgb(r),false,true)
}
// Staggered blue-grey pavers and flush guide inlays. The crossing uses
// the same bond without running the lane guides through the junction.
function quietStone(junction){
 const key=junction?'square':scene.future?'lit':'ivory';
 return cached('river-stone-'+key,()=>buf(768,864,(c,W,H)=>{
  c.fillStyle='#656371';c.fillRect(0,0,W,H);
  c.globalCompositeOperation='overlay';c.globalAlpha=.5;
  for(let i=0;i<4;i++)c.drawImage(images.slab,i%2*384,floor(i/2)*432,384,432);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  for(let j=0;j<16;j++)for(let i=0;i<=8;i++){
   const x=i*96-(j%2)*48,y=j*54;
   c.fillStyle=rand(j*8+i%8+131)>.51?'#e9dacc11':'#151a270f';c.fillRect(x,y,96,54);
   c.fillStyle='#1918265a';c.fillRect(x,y,96,2);c.fillRect(x,y,2,54);
   c.fillStyle='#fff6da40';c.fillRect(x+2,y+2,94,1);c.fillRect(x+2,y+2,1,52)
  }
  if(junction)return;
  for(const side of [-1,1]){
   c.fillStyle=scene.future?'#8be8e3':'#f1dfb3';
   c.fillRect(381+side*5,0,6,H);c.fillRect(381+side*364,0,6,H);
   for(let y=0;y<H;y+=108)c.fillRect(381+side*192,y+4,6,46)
  }
 }),6)
}
function cityAsphalt(junction=false){
 if(scene.savanna&&images.trail&&images.dirt)return cached('veld-track',()=>buf(896,896,(c,W,H)=>{
  c.drawImage(images.trail,0,0,W,H);c.globalAlpha=.506;
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)c.drawImage(images.dirt,i*W/3,j*H/3,300,300)
 }),6);
 if(scene.avenue==='quiet stone')return quietStone(junction);
 if(scene.unpaved){
  const ground=scene.arid||scene.avenue==='earth'?'dirt':'cobbles';
  return cached('oldtown-'+ground,()=>buf(1024,1024,c=>{
   const N=ground==='dirt'?4:8,dim=1024/N;
   for(let i=0;i<N;i++)for(let j=0;j<N;j++)c.drawImage(images[ground],i*dim,j*dim,dim,dim);
   // Dirt in the mortar, and a worn pair of tracks in each carriageway.
   for(const x of [104,216,363,458,566,661,808,920]){
    c.fillStyle=gradient(c,x-67,0,x+67,0,'#2b203000','#231e2728','#2b203000');
    c.fillRect(x-67,0,134,1024)
   }
   c.fillStyle=gradient(c,0,0,1024,0,'#1c1a2859','#411f2300','#201c3159');
   c.fillRect(0,0,1024,1024)
  }),6)
 }
 if(scene.id==='ke')return material('trail');
 const amber=['us','br','ca','cn','no','jp'].includes(scene.id);
 return cached(scene.future?'avenue-neon':amber?'avenue':'avenue-white',()=>buf(768,944,(c,W,H)=>{
  c.fillStyle='#54505a';c.fillRect(0,0,W,H);
  c.globalCompositeOperation='overlay';
  for(let k=0;k<6;k++)c.drawImage(images.grit,k%2*384,floor(k/2)*315,384,316);
  c.globalCompositeOperation='source-over';
  for(let i=0;i<8;i++){
   let x=(floor(i/2)+.5)*192+(i%2?36:-36);
   c.fillStyle=gradient(c,x-42,0,x+42,0,'#14172800','#1b1a3040','#14172800');
   c.fillRect(x-42,0,84,H)
  }
  for(let i=0;i<7500;i++){
   c.fillStyle=i%2?'#221b210b':'#f3c0b70f';c.fillRect(W*rand(i),H*rand(i+398),1+rand(i)*2,rand(i+84)*9)
  }
  for(let side of [-1,1]){
   // Open drainage channel. Dark tar at the join, pale concrete at the kerb.
   const left=side<0?0:W-14;
   c.fillStyle='#100e1e49';c.fillRect(left,0,14,H);
   c.fillStyle='#cfb89650';c.fillRect(left+(side<0?0:3),0,11,H);
   for(let u=0;u<8;u++){
    c.fillStyle='#22172277';c.fillRect(left,118*u,14,2);
    c.fillStyle='#ffffff22';c.fillRect(left,118*u+2,14,1)
   }
   c.globalAlpha=scene.future?.97:.85;
   c.fillStyle=scene.future?'#80efec':amber?'#deab57':'#f7f3ec';c.fillRect(381+side*6,0,5,H);
   c.fillStyle='#f5e7d3';c.fillRect(381+side*364,0,6,H);
   const x=381+side*184;
   for(let j=0;j<3;j++){c.fillRect(x,j*315+42,6,104);c.fillStyle='#f1e6d5';c.fillRect(x-3,j*315+173,10,5)}
   c.globalAlpha=1
  }
  // Wear is fixed to the asphalt. Never introduce frame-wise noise.
  c.globalAlpha=scene.future?.11:.205;
  for(let k=0;k<6;k++)c.drawImage(images.grit,k%2*384,floor(k/2)*315,384,316);
  c.globalAlpha=1
 }),6)
}
// Long, foreshortened surfaces can span the front fender and the horizon in
// the same triangle. Use a single footprint per scanline across every strip,
// including the relief map. This keeps road wear anchored during a turn.
function streetMip(mat){
 if(scene.id==='ke'&&!scene.old)return mat; // the trail doubles as a verge texture
 if(mat[0].sweep===scene.sweep)return mat;
 const rows=mat[0].roadRows||[],density=mat[0].w*.05;
 const eye=max(.65,cam[1]);
 for(let y=0;y<h;y++){
  const down=max(1,y+.5-scene.van);
  const stretch=min(3.4,sqrt(max(1,F/down)));
  const lod=clamp(round(Math.log2(density*eye*stretch/down)-.38),0,mat.length-1);
  rows[y]=mat[lod]
 }
 rows.length=h;
 for(const layer of mat){layer.roadRows=rows;layer.sweep=scene.sweep}
 const unpaved=scene.unpaved??scene.old;
 if((!unpaved||!scene.arid&&scene.avenue!=='earth')&&scene.id!=='ke'){
  for(const layer of mat)layer.asphalt=true;
  prepareRelief(mat,unpaved?1:0,unpaved?8:0)
 }else for(const layer of mat)layer.filter=true;
 return mat
}
let sweepNumber=0;
function roadMarkings(x,z,rot,point){
 if(scene.rural||scene.unpaved||!nearCell(x,z,47,80))return;
 const salt=(x*23+z*51+scene.L.i*11+(rot?67:0))|0;
 const side=rand(salt+15)<.5?1:-1;
 // Service plates turn with the street. A narrow joint catches the light.
 if(rand(salt+201)>.31){
  const [cx,cz]=point(side*(2.77+rand(salt*3)*1.25),rand(salt+22)*41-20);
  if(nearCell(cx,cz,2,52)){
   const lid=cached('iron-cover',()=>buf(112,112,(c,W,H)=>{
    const ring=(radius,tone)=>{c.fillStyle=tone;c.beginPath();c.arc(56,56,radius,0,tau);c.fill()};
    ring(53,'#71655c69');ring(49,'#302e32e5');ring(46,'#726664e7');ring(44,'#25242ccb');
    ring(41,'#4a4850ef');c.save();c.clip();
    for(let u=-8;u<13;u++){
     stroke(c,[0,u*12-12,112,u*12+100],'#837875a2',2);
     stroke(c,[112,u*12-12,0,u*12+100],'#161723bc',2)
    }
    c.restore();ring(19,'#252328ae');ring(16,'#676265ea');ring(14,'#3d3d45f6');
    c.fillStyle='#211e25f3';for(const u of [24,84])c.fillRect(u,50,4,12)
   }),5);
   const t=scene.night?.69:.91;
   plaza(cx,cz,.897,.897,.011,lid,rgb(t,t,t*1.05),rot,true)
  }
 }
 const drain=cached('rain-grate',()=>buf(64,144,c=>{
  c.fillStyle='#100f1ad2';c.fillRect(0,0,64,144);
  c.fillStyle='#615765';c.fillRect(3,3,58,138);
  for(let j=0;j<10;j++){
   c.fillStyle='#181523';c.fillRect(6,j*13+7,52,8);
   c.fillStyle='#908683';c.fillRect(6,j*13+6,52,1)
  }
 }),4);
 for(const i of [-1,1]){
  const [a,b]=point(i*9.785,side*i*32);
  if(nearCell(a,b,1.7,45))plaza(a,b,rot?.812:.325,rot?.325:.812,.016,drain,rgb(scene.night?.62:.86),rot)
 }
}
function wornPaint(){
 return cached('crosswalk',()=>buf(32,176,(c,W,H)=>{
  c.fillStyle='#eddfcecc';c.fillRect(0,0,W,H);
  for(let i=0;i<500;i++){
   const x=W*rand(i+114),y=H*rand(i+333);
   c.fillStyle=i%2?'#564c5466':'#9785804a';
   c.fillRect(x,y,.5+1.5*rand(i+92),1+5*rand(i*33+427))
  }
  for(let j of [0,1,30,31]){c.fillStyle='#624c5380';c.fillRect(j,0,1,H)}
 }),4)
}
// The lateral axis changes sign when the street turns east. Paint and signal
// heads use the same inbound lane that traffic and the start grid use.
function approachSide(rot,d,left){return (rot?-d:d)*(left?-1:1)}
function crossingLights(point,rot,d,side){
 const post=scene.night?[45,55,70]:[85,76,74],lit=scene.future?[78,147,173]:[145,127,109];
 const rib=scene.night?[27,34,53]:[54,51,57],bar=[30,29,36];
 const p=(u,y,q=0)=>{const [a,b]=point(u*side,(43+q)*d);return P(a,y,b)};
 const base=p(10.49,.142);
 beam(base,p(10.49,6.8),.136,post);beam(base,p(10.49,.837),.285,rib);
 beam(p(10.49,.7),p(10.49,.87),.252,post);
 beam(p(10.49,6.49),p(.719,6.49),.144,post);
 beam(p(10.49,5.23),p(8.66,6.49),.082,post);
 beam(p(10.49,6.56),p(.719,6.56),.04,lit);
 const phase=mod(time+(rot?9:0),18),state=phase<7.7?2:phase<9?1:0;
 const value=[[255,82,52],[255,195,53],[72,245,168]][state];
 for(const u of [1.84,6.34]){
  const head=p(u,5.95);
  if(head[2]<-.76||abs(head[0])-1.07>head[2]*cx/F)continue;
  beam(p(u,6.49),p(u,6.23),.082,rib);
  beam(p(u,6.33),p(u,5.44),.438,bar);
  const front=(rot?cam[0]:cam[2]),[x,z]=point(u*side,43*d);
  if(((rot?x:z)-front)*d<.13)continue;
  const y=6.17-.287*state;
  if(head[2]<52){
   const part=(a,h,t)=>p(u+a,h,t);
   const l=part(-.217,6.34,-.11),r=part(.217,6.34,-.11);
   const a=part(-.217,5.442,-.11),b=part(.217,5.442,-.11);
   face(l,r,b,a,scene.future?[28,47,57]:[68,55,41]);
   for(const offset of [-.217,.217]){
    face(part(offset,6.34,.076),part(offset,6.34,-.11),
     part(offset,5.442,-.11),part(offset,5.442,.076),rib)
   }
   for(let k=0;k<3;k++){
    const center=6.17-.287*k;
    beam(p(u,center+.122,-.129),p(u,center-.119,-.129),.264,[17,21,29]);
    beam(p(u-.137,center+.135,-.24),p(u+.137,center+.135,-.24),.036,rib)
   }
  }
  const light=p(u,y,-.176);
  beam(p(u,y+.094,-.176),p(u,y-.094,-.176),.181,value);
  spark(light,.608,['red','amber','green'][state],scene.night?.65:.43)
 }
}
function cityStreet(x,z,rot){
 if(!nearCell(x,z,46,303))return;
 const mat=streetMip(cityAsphalt());
 const point=(a,d)=>rot?[x+d,z+a]:[x+a,z+d];
 for(let j=-2;j<2;j++){
  const [xx,zz]=point(0,j*22+11);
  if(!nearCell(xx,zz,15,271))continue;
  const sun=scene.savanna?1.027:(.86+.11*sin(xx*.174+zz*.086)+.08*cos(zz*.22))*(scene.night?.69:scene.id==='ke'?1.23:1);
  const light=scene.night?rgb(sun*.961,sun*.993,sun*1.163):
   scene.savanna?rgb(sun*1.1,sun*.965,sun*.99):rgb(sun*(.888+.144*scene.sun[0]),
    sun*(.856+.117*scene.sun[1]),sun*(.817+.17*scene.sun[2]));
  plaza(xx,zz,rot?22.07:20.045,rot?20.045:22.07,.003,mat,light,rot)
 }
 roadMarkings(x,z,rot,point);
 for(let d of [-1,1]){
  const [a,b]=point(0,41*d);
  if(!nearCell(a,b,12,114))continue;
  districtSign(x,z,rot,d,(x*7+z*9+d*19+scene.net.i*23)|0);
  if(scene.unpaved||scene.rural)continue;
  if(scene.old){
   // The newly paved cyclecar street uses paired edge lines.
   for(const offset of [-1.58,1.58]){
    const [xx,zz]=point(0,41*d+offset);
    plaza(xx,zz,rot?.18:17.8,rot?17.8:.18,.018,null,[198,184,164])
   }
   continue
  }
  for(let i=-8;i<=8;i++){
   const [xx,zz]=point(i*1.08,41*d);
   // Road paint loses contrast with the asphalt at
   // grazing angles. Keep the near crossing distinct.
   const wear=(trackingLens()||filmShutter())? .69+.29*ease((15-hypot(xx-cam[0],zz-cam[2]))/7):1;
   const brightness=wear*(scene.night?.77:.979);
   if(filmMode&&Night.budget>=380000)plaza(xx,zz,rot?3.3:.52,rot?.52:3.3,.018,wornPaint(),rgb(brightness),rot,true);
   else plaza(xx,zz,rot?3.3:.52,rot?.52:3.3,.018,null,[190*brightness,181*brightness,176*brightness])
  }
  const side=approachSide(rot,d,scene.net.left);
  const [u,v]=point(4.94*side,37*d);
  plaza(u,v,rot?.24:8.69,rot?8.69:.24,.018,null,[208,201,189]);
  if(scene.id==='us'||scene.id==='cn')crossingLights(point,rot,d,side)
 }
}
function cityPark(x,z,i,j){
 if(scene.net.i)return districtPark(x,z,i,j);
 const turf=material('turf');
 for(let l=-1;l<=1;l++)for(let k=-1;k<=1;k++){
  const u=x+l*25.7,v=z+k*25.7;
  plaza(u,v,24.2,24.2,.175,turf,rgb(.96,.89,.63));
  if(!nearCell(u,v,17,135))continue;
  const m=(375+u+v*4)|0;
  trees(v+3,u+7,m,8+rand(m)*6);trees(v-6,u-9,m+1,10+rand(m+1)*6);
  if(l===0&&k===0){
   const q=cached('terrace',()=>buf(512,396,c=>atlas(c,'bistros',2,256,396,512,396)));
   if(images.bistros)card(P(u,.19,v),13,10,q,rgb(1.04))
  }else if(images.gamers){
   cityShade(u,v,3.3,1.8);
   roadsidePlay(S,mod(m,3),v,P(u,.18,v),2.46,rgb(1,.94,.9))
  }
 }
}
// Five metres across. The kerb, expansion joints and drain covers give a
// reliable sense of scale and carry parallax under a low handheld camera.
function flagstones(){
 if(scene.stone!=='slab'||!images.slab)return material(scene.stone);
 const mat=cached('promenade',()=>buf(384,1536,(c,w,h)=>{
  for(let j=0;j<h;j+=384)c.drawImage(images.slab,0,j,w,w);
  c.globalAlpha=.145;c.globalCompositeOperation='overlay';
  for(let j=0;j<h;j+=512)c.drawImage(images.grit,0,j,w,512);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  const joint=(x,y,b,d)=>{
   c.fillStyle='#13142234';c.fillRect(x,y,b,d);
   c.fillStyle='#fff2ce20';c.fillRect(x+1,y+1,b,d)
  };
  for(let x=0;x<w;x+=96){
   for(let y=0;y<h;y+=128){
    const seed=51+x*13+y*7;
    c.fillStyle=rand(seed)>.39?'#fcd7c3':'#201e35';c.globalAlpha=.086*rand(seed+1);
    c.fillRect(x,y,96,128);c.globalAlpha=1;
    joint(x,y,96,1.3);
    const l=rand(seed+3)*61;
    c.fillStyle='#14132421';c.fillRect(x+l,y,3+rand(seed+4)*24,1.6)
   }
   joint(x,0,1.4,h)
  }
  for(let x of [0,w-18]){
   c.fillStyle='#f9d0b517';c.fillRect(x,0,18,h);
   joint(x===0?18:x,0,2,h);
   for(let y=0;y<h;y+=64)joint(x,y,18,2)
  }
 }),6);
 if(mat[0].sweep===scene.sweep)return mat;
 // A long strip almost parallel to the viewer can span the frame and
 // still be subpixel at the far kerb. Filter by distance from horizon.
 const rows=mat[0].roadRows||[],eye=max(.48,cam[1]-.16);
 for(let y=0;y<h;y++){
  const down=max(1,y+.5-scene.van);
  const ratio=74*eye*min(4,sqrt(max(1,F/down)))/down;
  rows[y]=mat[clamp(round(Math.log2(ratio)-.36),0,mat.length-1)]
 }
 rows.length=h;
 for(const layer of mat){
  layer.roadRows=rows;layer.sweep=scene.sweep;
  layer.filter=layer.w>=192
 }
 return mat
}
// The quay has one set of addresses. The same actor clocks feed the
// neighbourhood, observation cameras and recorded takes.
function inTripod(p){
 if(p[2]<.65||p[2]>55)return false;
 const [x,y]=screen(p);
 return x>w*.018&&x<w*.982&&y>h*.02&&y<h*.98
}
function quayPeople(s,z){
 const h=s.history;
 if(!h||typeof RiverLife==='undefined')return;
 const block=round((z+270)/108),site=RiverLife.sites(h)[block];
 if(typeof QuayLights!=='undefined')QuayLights.draw(h,block,P,beam,face,spark,nearCell,scene.lightAt);
 if(block===2)for(const [kind,offset,seed] of [['maple',1.06,829],['linden',9.31,411]]){
  const item=h.objects[kind];if(!item)continue;
  const height=RiverLife.tree(item.age);
  trees(z+offset,338.055,seed,height,kind==='linden'?item.age:undefined);
  // Check the adult trunk at eye level too. The crown can grow past a
  // fixed lens from one photograph to the next.
  if(s.tripod&&(inTripod(P(338.055,.17+min(1.02,height*.23),z+offset))||
     inTripod(P(338.055,.17+height*.31,z+offset))))Tripod.credit(s,null,undefined,kind)
 }
 if(typeof QuayDetails!=='undefined'&&QuayDetails.shelter&&nearCell(337.4,z-15.5,4,95))QuayDetails.shelter(block,z,h,P,beam,face,cityShade);
 if(site?.exists&&nearCell(site.x,site.z,2.7,91)){
  const {x,z,kind,size}=site;
  roadsidePlay(s,kind,z,P(x,.168,z),size,rgb(1,.958,.918),[x,z],h);
  if(s.tripod&&inTripod(P(x,1.01,z)))Tripod.credit(s,null,kind)
 }
 if(!nearCell(336,z,48,72))return;
 const family=(block===0||block===2)&&typeof QuayWalk!=='undefined'&&QuayWalk.street?
  QuayWalk.street(s).filter(a=>abs(a.z-z)<45):[];
 const locals=RiverLife.residents(s,block,family);
 for(const a of locals.concat(family)){
  const {x,z,seed,height}=a;
  const dog=a.kind==='dog';
  if(!nearCell(x,z,dog?2.1:1.8,72))continue;
  const p=P(x,.169,z);
  if(p[2]<.76||abs(p[0])-(dog?2.1:1.36)>p[2]*cx/F)continue;
  if(!a.pose)a.pose=RiverLife.stance(a,h.elapsed,p[2]<44&&typeof QuayDetails!=='undefined');
  a.y=.169;
  if(a.kind==='camera'||a.kind==='courier')a.quay=a.pose.quay;
  walker(p,seed,a.dz,0,height,s.era,scene.id,scene.night,0,a);
  if(s.tripod&&a.id&&inTripod(P(x,.17+height*.78,z)))Tripod.credit(s,a.id)
  if(p[2]<44&&typeof QuayDetails!=='undefined'){
   QuayDetails.held(a,h,P,beam,face,cityShade,walkContact)
  }
 }
}
function riverKerb(x,z,width,depth,y){
 // Close the raised paving at street ends. Both faces share the
 // crossing's height and subdivisions, including the return over water.
 const n=max(1,round(depth/5.5)),a=x-width*.5,b=x+width*.5;
 for(const u of [a,b])for(let i=0;i<n;i++){
  const p=z-depth*.5+depth*i/n,q=z-depth*.5+depth*(i+1)/n;
  face(P(u,-.58,p),P(u,y,p),P(u,y,q),P(u,-.58,q),u>334?[82,78,80]:[145,134,126]);
  beam(P(u,y+.009,p),P(u,y+.009,q),.052,[213,185,142])
 }
 for(const v of [z-depth*.5,z+depth*.5])
  face(P(a,-.3,v),P(a,y,v),P(b,y,v),P(b,-.3,v),[120,105,94])
}
function cityWalk(x,z,rot,side,seed,water=false){
 if(!nearCell(x,z,52,214))return;
 const point=(a,d)=>rot?[x+d,z+a*side]:[x+a*side,z+d];
 const [cx0,cz0]=point(2.5,0);
 const width=water&&scene.L.harbour?5.06:water?5.5:5.02;
 for(let k=0;k<4;k++){
  const [a,b]=point(2.5,(k-1.5)*22);
  if(scene.savanna){
   if(abs(rot?z:x)<333){
    const p=(u,v,y)=>{const [a,b]=point(u,v);return P(a,y,b)};
    const d=(k-2)*22,e=d+22;
    map(p(-.32,d,-.046),p(1.18,d,.164),p(1.18,e,.164),p(-.32,e,-.046),material('trail'),scene.half);
    map(p(1.18,d,.164),p(5.32,d,.164),p(5.32,e,.164),p(1.18,e,.164),material('turf'),rgb(1.4,1.07,.9))
   }
  }else plaza(a,b,rot?22.02:width,rot?width:22.02,.162,flagstones(),scene.half,rot);
 }
 if(scene.L.harbour&&!rot&&water){
  riverKerb(cx0,cz0,width,88,.162)
 }else if(!scene.savanna){
  const step=scene.L.harbour&&!rot?5.5:88;
  for(let d=-44;d<44;d+=step){
   const [x1,z1]=point(0,d),[x2,z2]=point(0,d+step);
   face(P(x1,0,z1),P(x1,.162,z1),P(x2,.162,z2),P(x2,0,z2),[142,129,121]);
   beam(P(x1,.173,z1),P(x2,.173,z2),.057,[235,203,151])
  }
 }
 for(let k=-3;k<=3;k++){
  const [a,b]=point(1.04,k*13.55),j=abs(seed*17+k);
  if(!nearCell(a,b,scene.night?7:31,177))continue;
  const palm=scene.L.kind==='palm';
  if((k%2===0||water&&palm||scene.alpine)&&(!scene.arid||j%3===1)&&!(scene.id==='jp'&&water&&k===0)){
   const bank=scene.L.harbour&&!rot&&x>289;
   const height=bank?(side<0?12.4+rand(j)*6.2:7.16+rand(j)*3.65):
    (palm?8:scene.id==='jp'?4.1:5.8)+rand(j)*(palm?5:3.3);
   // Leave the landing gate and the view to the gatekeeper unobstructed.
   const gate=bank&&water&&x===334&&z===-270&&side===1;
   const inset=gate&&k===0?16.41:gate&&k===2?7.24:0;
   trees(b+inset+(bank?(rand(j+422)-.5)*2.48:0),a,j,height)
  }
  if(!nearCell(a,b,6,93))continue;
  if(abs(k)===1){
   const [aa,bb]=point(.36,k*13.55+2.1),[xx,zz]=point(-2.68,k*13.55+2.1);
   districtLamp(xx,zz,aa,bb,k)
  }

 }
 if(water){
  // The floating landing meets the promenade at quay offset 4.84.
  // Both horizontal rails and all posts must leave its threshold open.
  const entry=scene.L.harbour&&S.history?.objects?.pier&&side===1&&!rot&&z===-270;
  const gateA=1.35,gateB=3.35;
  for(let d=-44;d<=44;d+=4){
   if(entry&&d>=gateA&&d<=gateB)continue;
   const [a,b]=point(4.84,d);
   beam(P(a,.15,b),P(a,1.18,b),.081,[46,42,57]);
   if(abs(a-cam[0])+abs(b-cam[2])<26){
    beam(P(a,.164,b),P(a,.242,b),.174,[56,54,67]);
    beam(P(a,1.119,b),P(a,1.18,b),.107,[105,90,88]);
    beam(P(a,1.173,b),P(a,1.196,b),.096,scene.night?[116,113,137]:[228,159,113]);
    cityShade(a,b,.42,.39,.18,.79)
   }
  }
  if(entry)for(const t of [gateA,gateB]){
   const [a,b]=point(4.84,t);
   beam(P(a,.16,b),P(a,1.18,b),.106,[42,44,50]);
   beam(P(a,1.14,b),P(a,1.195,b),.149,[175,128,88])
  }
  for(let h of [.43,1.11])for(const range of entry?[[-54,gateA],[gateB,54]]:[[-54,54]]){
   for(let p=range[0];p<range[1];){
    const q=scene.L.harbour&&!rot?min(range[1],min(54,(floor(p/4)+1)*4)):range[1];
    const [a,b]=point(4.84,p),[c,d]=point(4.84,q);
    beam(P(a,h,b),P(c,h,d),.068,[64,53,62]);
    beam(P(a,h+.025,b),P(c,h+.025,d),.015,scene.night?[114,115,146]:[185,130,101]);
    p=q
   }
  }
 }
 if(scene.L.harbour&&water&&!rot&&x===334&&side===1){
  quayPeople(S,z);
  return
 }
 if(!scene.L.harbour&&images.gamers&&(seed+1)%5<2&&!scene.arid){
  // Resolve the railing first so anti-aliased cloth never clips behind
  // it. Leave room for passing people between the table and the palms.
  const [px,pz]=point(3.68,-6.41);
  if(nearCell(px,pz,2.3,93)){
   // The furniture and both sets of feet carry their own contact shadows.
   roadsidePlay(S,mod(seed+scene.L.i,3),pz,P(px,.168,pz),2.46,
    scene.night?rgb(.65,.69,.86):rgb(1,.95,.91),[px,pz])
  }
 }
 if(typeof StreetCast!=='undefined'&&StreetCast.block&&nearCell(x,z,52,72)){
  const route=StreetCast.block(seed,scene.rural?3:water?10:7);
  for(const person of route.slots){
   const id=person.id,metres=StreetCast.progress(person,route.speed,time);
   const leg=StreetCast.lane(metres,.416,82,rot?-side:side);
   const {off,z:from,across,along}=leg;
   const [px,pz]=point(off,from);
   if(!nearCell(px,pz,1.7,72))continue;
   const p=P(px,.169,pz);
   if(p[2]<.97)continue;
   const dx=rot?along:side*across,dz=rot?side*across:along;
   walker(p,id,along,0,1.6+.29*rand(id+35),scene.era,scene.id,scene.night,0,
    {x:px,y:.169,z:pz,dx,dz,metres,route:leg})
  }
 }
 if(!scene.L.harbour)localLife(x,z,rot,side,seed,water,point);
}
// Ground marks are drawn after the last street tile. Perspective and depth
// come from the same bent coordinate grid as the kerbs and the vehicles.
function placeShade(mat,x,z,dx,dz,lx,lz,power){
 if(!scene.shadows||power<.012)return;
 if(!mat[0].ground)for(const level of mat)level.ground=true;
 scene.shadows.push([mat,x,z,dx,dz,lx,lz,power])
}
function streetShadows(){
 if(!scene.shadows.length)return;
 scene.receiverGap=.068/max(.5,cam[1]);
 for(const [mat,x,z,dx,dz,lx,lz,power] of scene.shadows){
  const tint=rgb(power);
  for(const y of [.032,.184]){
   map(P(x+lx,y,z+lz),P(x+dx+lx,y,z+dz+lz),P(x+dx,y,z+dz),P(x,y,z),mat,tint,true)
  }
 }
}
function cityGround(s){
 scene.sweep=++sweepNumber;
 scene.shadows=[];
 scene.lampReflections=[];
 // A vehicle era may span more than one paving project. Keep changes
 // local to the street so scenery and traffic retain their own clocks.
 scene.avenue=scene.L.harbour?Arcade.avenue(s):null;
 scene.unpaved=scene.avenue?scene.avenue==='earth'||scene.avenue==='cobbles':scene.old;
 const slate=material(scene.savanna?'turf':scene.stone);
 const square=scene.unpaved||scene.avenue==='quiet stone'||scene.id==='ke'?cityAsphalt(true):cached('crossroad',()=>buf(544,544,c=>{
  c.fillStyle='#4d4954';c.fillRect(0,0,544,544);c.globalCompositeOperation='overlay';c.drawImage(images.grit,0,0,544,544)
 }));
 streetMip(square);
 for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
  const x=i*108,z=j*108,seed=(i+6)*13+j+131*scene.L.i;
  if(nearCell(x,z,16,317)){
   plaza(x,z,20.08,20.08,.004,square,scene.savanna?rgb(1.13,.991,1.017):scene.night?rgb(.57,.62,.73):rgb(.97,.91,.9));
   if(scene.L.harbour&&abs(i)===3){
    const u=x+signum(i)*12.5;
    plaza(u,z,5.06,20.1,.162,flagstones(),scene.half);
    riverKerb(u,z,5.06,20.1,.162)
   }else if(!scene.savanna&&abs(i)===3)plaza(x+signum(i)*12.5,z,5.12,20.1,.151,slate,rgb(1.18,1.11,1.08));
   if(!scene.savanna&&abs(j)===3)plaza(x,z+signum(j)*12.5,20.1,5.12,.151,slate,rgb(1.18,1.11,1.08));
  }
  if(j<3){
   if(abs(i)===3)perimeter(x,z+54,false,signum(i),seed);
   if(Arcade.link(i,j,false)){
    cityStreet(x,z+54,false);
    for(let sd of [-1,1])cityWalk(x+10*sd,z+54,false,sd,seed*2+sd,i*sd===3&&Arcade.shore(i,j,false,sd))
   }else if(nearCell(x,z+54,48,194))naturalBank(x,z+54,false,1,seed,true)
  }
  if(i<3){
   if(abs(j)===3)perimeter(x+54,z,true,signum(j),seed);
   if(Arcade.link(i,j,true)){
    cityStreet(x+54,z,true);
    for(let sd of [-1,1])cityWalk(x+54,z+10*sd,true,sd,seed*4+sd,j*sd===3&&Arcade.shore(i,j,true,sd))
   }else if(nearCell(x+54,z,48,194))naturalBank(x+54,z,true,1,seed,true)
  }
  if(i===3||j===3)continue;
  const X=x+54,Z=z+54;
  if(!nearCell(X,Z,64,214))continue;
  if(scene.savanna)plaza(X,Z,83,83,.049,slate,rgb(1.51,1.18,.94));
  else plaza(X,Z,78.05,78.05,.157,slate,scene.half);
  if(Arcade.park(i,j))cityPark(X,Z,i,j);
  else if(scene.net.i&&typeof regionBlock!=='undefined')regionBlock(X,Z,i,j);
  else if(!scene.net.i)cityBlock(X,Z,i,j);
  else districtPark(X,Z,i,j);
 }
 streetShadows();
 if(scene.era!==3)for(const r of Arcade.ramps){
  const {x,z,u,v}=r;
  if(!nearCell(x,z,15,139))continue;
  // The physics accepts a launch from the uphill side only. Stow
  // the one-way deck as we approach the back, keeping the steel pad
  // visible without driving a cockpit camera through the raised lip.
  const toward=(s.reverse?-1:1)*cos((s.course??s.yaw)-r.a);
  const rise=1-ease((-toward-.15)/.68)*ease((36-hypot(x-s.x,z-s.nz))/20);
  const p=(dx,d,y)=>P(x+dx*v+u*d,.021+(y-.021)*rise,z-dx*u+v*d);
  const Y=d=>.015+(d+14)*.096;
  const design=cached('jump deck steel',()=>buf(384,1024,(c,W,H)=>{
   c.fillStyle=gradient(c,0,0,W,0,'#32303a','#555964','#353640');c.fillRect(0,0,W,H);
   c.globalAlpha=.26;c.globalCompositeOperation='overlay';
   for(let y=0;y<H;y+=256)c.drawImage(images.grit,0,y,W,256);
   c.globalCompositeOperation='source-over';c.globalAlpha=1;
   for(let j=0;j<H;j+=16){
    c.fillStyle='#12182364';c.fillRect(0,j,W,4);
    c.fillStyle='#cdc9bc3c';c.fillRect(0,j+4,W,1)
   }
   for(let side of [0,1]){
    const x=side?W-26:0;
    c.fillStyle='#24252f';c.fillRect(x,0,26,H);
    c.fillStyle='#e6a252';c.fillRect(x+5,0,16,H);
    for(let j=-17;j<H;j+=72){
     stroke(c,[x+4,j,x+22,j+(side?16:-16)],'#282432',14);
    }
    const u=side?W-27:22;
    c.fillStyle='#aba89c';c.fillRect(u,0,5,H);
    c.fillStyle='#bfb9b66c';c.fillRect(x+6,0,2,H);
   }
   for(let j=0;j<H;j+=128){
    c.fillStyle='#969b9e';c.fillRect(21,j+3,W-42,2);
    c.fillStyle='#222633';c.fillRect(21,j,W-42,3);
    for(let u of [32,45,185,198,339,352]){
     c.fillStyle='#242330';c.fillRect(u,j+9,6,6);
     c.fillStyle='#b6aea6';c.fillRect(u+1,j+10,4,3)
    }
   }
   for(let j=0;j<7;j++){
    const k=27+j*144;
    stroke(c,[53,k+74,192,k,331,k+74],'#20232d',30);
    stroke(c,[53,k+74,192,k,331,k+74],'#70d8cd',17);
    stroke(c,[53,k+72,192,k-2,331,k+72],'#c7fcea',4)
   }
   for(const x of [111,273]){
    c.fillStyle=gradient(c,x-37,0,x+37,0,'#11141f00','#11141f6b','#11141f00');
    c.fillRect(x-37,0,74,H)
   }
  }),6);
  const steel=scene.night?rgb(.73,.855,.976):rgb(1.06,1,.92);
  map(p(-2.17,0,Y(0)),p(2.17,0,Y(0)),p(2.17,-14,.02),p(-2.17,-14,.02),design,steel);
  if(rise<.045)continue;
  // Ribbed side panels, a steel base and maintenance markings on
  // the far side stay visible from low tracking angles.
  const deckTone=scene.night?.66:.965;
  for(const d of [-2.17,2.17]){
   face(p(d,0,0),p(d,0,Y(0)),p(d,-14,.02),p(d,-14,0),mul([42,46,57],deckTone));
   const side=d*1.003;
   beam(p(side,0,Y(0)-.038),p(side,-13.9,.022),.071,mul([232,160,64],deckTone));
   beam(p(side,0,.063),p(side,-13,.036),.06,mul([93,96,108],deckTone));
   for(let j=0;j<12;j++){
    const y=Y(-j);
    beam(p(side,-j,.066),p(side,-j,y-.059),.054,mul([119,124,134],deckTone));
    beam(p(side,-j-.04,.058),p(side,-j-.95,Y(-j-.95)-.059),.049,mul([74,79,92],deckTone));
    if(j%2===1)beam(p(side,-j+.18,y-.11),p(side,-j-.16,y-.141),.044,[254,161,60])
   }
  }
  face(p(-2.17,0,.01),p(-2.17,0,Y(0)),p(2.17,0,Y(0)),p(2.17,0,.01),mul([30,33,45],deckTone));
  for(let i=-4;i<=4;i++){
   const dx=i*.432;
   beam(p(dx,.012,.29),p(dx-.325,.012,1.21),.213,mul([246,150,45],deckTone))
  }
  for(const side of [-1,1]){
   beam(p(2.11*side,.025,.26),p(2.11*side,.025,1.25),.039,[249,98,45]);
   beam(p(2.05*side,.025,.18),p(1.79*side,.025,.18),.073,[241,87,32])
  }
 }
 const trail=s.trail;
 for(let i=1;i<trail.length;i++){
  const a=trail[i-1],b=trail[i];
  if(time-a[3]>12||b[3]-a[3]>.23||!nearCell(a[0],a[1],3,54))continue;
  for(let sd of [-.8,.8]){
   const r=(v,u)=>P(v[0]-1.33*sin(v[2])+u*cos(v[2]),.031,v[1]-1.33*cos(v[2])-u*sin(v[2]));
   face(r(a,sd),r(a,sd+.136),r(b,sd+.136),r(b,sd),[32,30,44])
  }
 }
 if(s.trial)cityGate(s);
 if(s.lastGate&&s.time<s.lastGate.until)cityGate(s.lastGate,s)
}
const signum=Math.sign;
// The timing loop is a 14.9 m circle. A driver exiting a hairpin can
// pass through the position of a former side marker. Sweep both lights
// up to the header on collection. Only the view changes, never the gate.
function gateLift(s,car,dx,dz){
 if(!car)return .05;
 const elapsed=car.time-(s.until-2.6);
 if(elapsed>=.3)return 7.54;
 const x=car.x-s.gateX,z=car.nz-s.gateZ;
 const distance=min(hypot(x-dx*9,z-dz*9),hypot(x+dx*9,z+dz*9));
 // Arm’s length matters more than the clock on a fast diagonal exit.
 const a=clamp(max(elapsed/.3,(6-distance)/3),0,1);
 return .05+7.49*a*a*(3-2*a)
}
function cityGate(s,car){
 const x=s.gateX,z=s.gateZ,heading=s.approach,dx=cos(heading),dz=-sin(heading);
 const p=(a,b)=>P(x+dx*a,b,z+dz*a);
 const col=s.gate===12?[113,252,212]:[255,189,83];
 const banner=cached('rally'+s.gate,()=>buf(512,76,c=>{
  c.fillStyle='#161629';c.fillRect(0,0,512,76);
  for(let i=0;i<2;i++)for(let j=0;j<4;j++){
   c.fillStyle=(i+j)%2?'#ffcf77':'#1d1627';
   for(let a of [0,436])c.fillRect(j*19+a,i*38,19,38)
  }
  c.textAlign='center';c.fillStyle='#ffdb91';c.font='bold 50px Arial';
  c.fillText(s.gate===12?'FINISH':'GATE '+String(s.gate+1).padStart(2,'0'),256,56)
 }));
 const from=gateLift(s,car,dx,dz);
 if(from<7.54)for(let d of [-9,9]){
  beam(p(d,from),p(d,7.6),.29,col);
  if(from<6.4)spark(p(d,6.4),2.25,'amber',.81*min(1,(6.4-from)*.68));
  for(let i=1;i<4;i++)if(from<i+.53)beam(p(d,max(i,from)),p(d,i+.53),.33,[24,18,35]);
  if(car)beam(p(d,from),p(d,min(7.54,from+.27)),.36,[139,247,217])
 }
 // End the supports at the checkerboard. Flat faces share the sign plane
 // at both seams, including oblique views of the gate.
 for(const d of [-1,1]){
  face(p(d*9,7.635),p(d*5,7.635),p(d*5,7.445),p(d*9,7.445),col)
 }
 map(p(-5,8.37),p(5,8.37),p(5,6.93),p(-5,6.93),banner)
}
// External shots and chase view both look through the game camera. The saddle
// remains the default view. Its ear, bridle and stride controls stay intact.
function movingCamera(s){
 if(typeof Vistas==='undefined'||photoMode&&!s.equine)return;
 const m=Vistas.camera(s,Vistas.rig(s,scene),w,h);if(!m)return;
 cam=m.eye;yaw=m.yaw;pitch=m.pitch;bank=m.bank;
 cs=cos(yaw);sn=sin(yaw);cp=cos(pitch);sp=sin(pitch);co=cos(bank);si=sin(bank);
 F=m.f;cx=m.cx;cy=m.cy
}
// Use one soft, projected silhouette, including the rider, as a transparent
// road decal. Adjacent triangles mustn't multiply the darkness at joints.
let groundCast;
function horseCast(polys,body,lift,light,model){
 const size=filmMode&&Night.budget>395000?224:128;
 if(!groundCast||groundCast.size!==size){
  const canvas=buf(size,size,()=>{});
  const spot=buf(64,64,c=>{
   const a=c.createRadialGradient(32,32,1,32,32,32);
   a.addColorStop(0,'#000');a.addColorStop(.47,'#0008');a.addColorStop(1,'#0000');
   c.fillStyle=a;c.fillRect(0,0,64,64)
  });
  groundCast={size,spot,c:canvas.getContext('2d',{willReadFrequently:true}),
   line:new Float32Array(size*size),pixels:new Uint32Array(size*size)}
 }
 const {c,line,pixels}=groundCast,dark=scene.night;
 const {dx:L,dz:D}=light;
 // Bounds contain the longest tail, either lead and the elevated rider.
 // Shift the projected silhouette on a jump but keep the contact at grade.
 const width=2.35+2.93*abs(L),length=5.02+2.93*abs(D);
 const x0=L*(lift+1.32)-width*.5,z0=D*(lift+1.32)-length*.5;
 const sx=size/width,sz=size/length;
 c.setTransform(sx,0,0,sz,-x0*sx,-z0*sz);
 c.clearRect(x0,z0,width,length);c.fillStyle='#000';
 // A consistent winding makes overlapping polygons a solid union.
 const X=p=>p[0]+L*(p[1]+lift),Z=p=>p[2]+D*(p[1]+lift);
 c.beginPath();
 for(const poly of polys){
  let a=poly.at(-1),area=0;
  for(const p of poly){area+=X(a)*Z(p)-X(p)*Z(a);a=p}
  if(abs(area)<.00001)continue;
  const p=poly[0];c.moveTo(X(p),Z(p));
  for(let i=1;i<poly.length;i++){
   const b=poly[area>0?i:poly.length-i];c.lineTo(X(b),Z(b))
  }
  c.closePath()
 }
 c.globalAlpha=(dark?.164:.384)/(1+.24*lift);c.fill();
 // A diffuse body shadow and four smaller patches under the actual shoes.
 // Pressure follows the lowest edge of the rotated sole, even at toe-off.
 function contact(x,z,w,h,alpha){
  c.globalAlpha=alpha;c.drawImage(groundCast.spot,x-w,z-h,2*w,2*h)
 }
 if(lift<1){
  contact(0,-.032,.79,1.49,.314*(1-lift)**2);
  for(const {foot,angle} of model.parts){
   const a=sin(angle),b=cos(angle);
   const gap=max(0,lift+foot[1]-.057*b+.009*a-.078*abs(a));
   if(gap>.49)continue;
   const r=.148+.242*gap;
   contact(foot[0],foot[2]+.009*b+.057*a,r,1.46*r,.83/(1+11*gap)**2)
  }
 }
 c.globalAlpha=1;
 const alpha=c.getImageData(0,0,size,size).data,density=1/16;
 for(let k=1;k<pixels.length-1;k++){
  const i=k*4;line[k]=(alpha[i-1]+2*alpha[i+3]+alpha[i+7])*density
 }
 for(let k=size;k<pixels.length-size;k++){
  const a=round(line[k-size]+line[k]*2+line[k+size]);
  pixels[k]=(a<<24)|0x2b1320
 }
 const ground=(u,v)=>body(x0+u*width,.036-lift,z0+v*length);
 map(ground(0,0),ground(1,0),ground(1,1),ground(0,1),
  [{w:size,h:size,data:pixels}],rgb(.78),true)
}
// Only the dry tracks throw powder. Reuse one small windblown texture
// and one alpha buffer. The software renderer consumes each quad at once.
let hoofCloud;
function horseDust(s,model,body,eye){
 Canter.hoofDust(s,model,(x,z,u,opacity)=>{
  if(!hoofCloud){
   const w=64,h=48,grain=new Uint8Array(w*h),data=new Uint32Array(w*h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=x/w*2-1,b=y/h*2-1;
    const dust=.75+.27*sin(11*a+cos(12*b))+.17*cos(13*b-4*a)+.24*rand(y*w+x);
    grain[y*w+x]=min(255,219*max(0,1-a*a-b*b)**2*dust)
   }
   hoofCloud={grain,atlas:[{w,h,data}]}
  }
  const {grain,atlas}=hoofCloud,data=atlas[0].data;
  const tint=scene.savanna?0x86b3de:0x95c7e5;
  for(let i=0;i<grain.length;i++)data[i]=tint|((grain[i]*opacity)<<24);
  const dx=eye[0]-x,dz=eye[2]-z;
  const scale=(.183+.485*u)/max(.15,hypot(dx,dz)),height=.137+.49*u;
  const p=(v,y)=>body(x+v*dz*scale,.021+.083*u+y*height,z-v*dx*scale);
  map(p(-1,1),p(1,1),p(1,0),p(-1,0),atlas,rgb(1),true)
 })
}
function runningHorse(s){
 const c=cos(s.yaw),b=sin(s.yaw),lift=s.air||0;
 const body=(x,y,z)=>P(s.x+x*c+z*b,lift+y,s.nz-x*b+z*c);
 const dx=cam[0]-s.x,dz=cam[2]-s.nz;
 const eye=[dx*c-dz*b,cam[1]-lift,dx*b+dz*c];
 Canter.draw(s,{P:body,mesh,vert,beam,eye,night:scene.night,sun:scene.sun,
  castX:scene.castX,castZ:scene.castZ,
  shadow:(polys,light,model)=>{
   horseCast(polys,body,lift,light,model);
   if(scene.arid)horseDust(s,model,body,eye)
  },
  detail:filmMode&&Night.budget>391000,time})
}
// Parking freezes only the projection of a few opaque materials and masks.
// Preserve the live depth test, shadow strength, weather, traffic and water.
// One exact camera per session, up to 14 bytes per pixel plus the parked
// car's 8. Only large spans earn storage. Overflow stays on the ordinary path.
let parkedSurface;
function parkSurface(s){
 if(!s.parked||!scene.L.harbour||w*h>921600||photoMode){
  parkedSurface=null;return
 }
 const view=[w,h,F,cx,cy,...cam,cs,sn,cp,sp,co,si,scene.van,scene.era,images.aggregate];
 const q=parkedSurface;
 if(!q||view.some((v,i)=>v!==q.view[i])){
  parkedSurface={view,stable:0};return
 }
 // Wait two frames to avoid allocating while the camera springs settle.
 if(++q.stable<2)return;
 if(!q.entries){
  const n=w*h;
  q.entries=[];q.road=new Uint32Array(n);q.relief=new Uint32Array(n);
  q.mask=new Uint16Array(n*3);q.paved=q.shaded=0
 }
 q.next=0;scene.parked=q
}
function parkEntry(q,a,b,c,tex,blend){
 // Only these three materials have the required invariants. Never keep
 // a moving person's shadow, a tree in wind, glass or a passer-by.
 const kind=tex.crown&&tex.ground?'shade':tex.contact&&blend?'contact':
  tex.roadRows&&tex.asphalt&&!blend&&!tex.filter?'road':null;
 if(!kind||(c[1]-a[1])*(max(a[0],b[0],c[0])-min(a[0],b[0],c[0]))<650)return;
 const id=q.next++;
 if(id>=256)return;
 const s=q.entries[id];
 if(!s){
  if(q.stable!==2)return;
  return q.entries[id]={q,kind,tex,a:a.slice(),b:b.slice(),c:c.slice(),runs:[],ready:false,disabled:false}
 }
 if(s.disabled||s.kind!==kind||s.tex!==tex)return;
 // Compare position, reciprocal depth and UV. Road colour is baked too.
 for(let i=0;i<8;i++){
  if(i>=3&&i<=5&&kind!=='road')continue;
  if(s.a[i]!==a[i]||s.b[i]!==b[i]||s.c[i]!==c[i])return
 }
 return s
}
function parkScan(s,level,start,end,z,z1,u,v,u1,v1){
 const q=s.q,road=s.kind==='road',offset=road?q.paved:q.shaded,n=end-start;
 const tw=level.w|0,th=level.h|0,td=level.data,normal=level.relief;
 if(s.disabled||offset+n>(road?q.road.length:q.mask.length)){
  s.disabled=true;return false
 }
 const z0=z,R=s.a[3],G=s.a[4],B=s.a[5];
 for(let i=offset,stop=offset+n;i<stop;i++,z+=z1,u+=u1,v+=v1){
  const k=min(th-1,max(0,v*th/z|0))*tw+min(tw-1,max(0,u*tw/z|0))|0;
  if(road){
   const px=td[k];
   if((px>>>24)<104){s.disabled=true;return false}
   // An opaque pixel has a spare byte for the original roughness.
   q.road[i]=(col((px&255)*R,(px>>8&255)*G,(px>>16&255)*B)&0xffffff)|(px<<24);
   if(normal)q.relief[i]=normal[k]
  }else q.mask[i]=s.kind==='shade'?td[k]>>>24:k
 }
 s.runs.push({start,end,z:z0,z1,offset,normal:!!normal});
 if(road)q.paved+=n;else q.shaded+=n;
 return true
}
function reapplyPark(s,R,G,B){
 const {road,relief,mask}=s.q,pixels=dst,zBuffer=depth;
 const shadow=R/255,gap=scene.receiverGap;
 s.ready=true;
 for(const run of s.runs){
  const {start,end,z1,normal}=run;
  let {offset,z}=run;
  if(s.kind==='shade'){
   for(let k=start;k<end;k++,offset++,z+=z1){
    const A=mask[offset];if(A<3)continue;
    const d=zBuffer[k];if(z<d||z-d>z*gap)continue;
    const shade=A*shadow,o=pixels[k];
    pixels[k]=0xff000000|((o&255)*(1-.94*shade))|(((o>>8&255)*(1-.77*shade))<<8)|(((o>>16&255)*(1-.46*shade))<<16)
   }
  }else if(s.kind==='contact'){
   // A 48-square motor mask has one RGB and a changing alpha field.
   const source=s.tex.data,colour=source[0],rr=(colour&255)*R,gg=(colour>>8&255)*G,bb=(colour>>16&255)*B;
   for(let k=start;k<end;k++,offset++,z+=z1){
    const A=source[mask[offset]]>>>24;
    if(A<3||z<zBuffer[k])continue;
    const f=A/255,o=pixels[k];
    pixels[k]=0xff000000|lerp(o&255,rr,f)|(lerp(o>>8&255,gg,f)<<8)|(lerp(o>>16&255,bb,f)<<16)
   }
  }else{
   for(let k=start;k<end;k++,offset++,z+=z1){
    if(z<zBuffer[k])continue;
    const px=road[offset];
    wetDepth[k]=z;rough[k]=px>>>24;if(normal)surfaceData[k]=relief[offset];
    pixels[k]=px|0xff000000;zBuffer[k]=z
   }
  }
 }
}
// Cache only the recorded roadster commands before the first glass sheet.
// Keep depth alongside colour. The driver, glass, foreground
// traffic, grading and active lamps still use the live frame. Reflections
// are part of the stationarity test that owns the command list.
function parkedPrefix(commands,R,replay){
 const parking=scene.parked;
 let body=parking.body;
 if(!body||body.commands!==commands){
  const split=commands.findIndex(c=>c.blend);
  if(split===0)return commands;
  const n=w*h,paint=new Uint32Array(n),z=new Float32Array(n),runs=[],lights=[];
  const pixels=dst,buffer=depth;
  try{
   dst=paint;depth=z;
   const raster={...R.raster,depth:z,parkedPrefix:null};
   replay(split<0?commands:commands.slice(0,split),{...R,raster,spark:(...args)=>lights.push(args)})
  }finally{dst=pixels;depth=buffer}
  for(let i=0;i<n;){
   while(i<n&&!z[i])i++;
   if(i===n)break;
   const first=i;
   while(i<n&&z[i])i++;
   runs.push(first,i)
  }
  body=parking.body={commands,paint,z,runs,lights,tail:split<0?[]:commands.slice(split)}
 }
 const {paint,z,runs,lights,tail}=body;
 const pixels=dst,buffer=depth;
 // The stored z is Float32, but the fragment comparison uses double
 // precision. Resolve an exact tie with the original triangle path.
 for(let i=0;i<runs.length;i+=2)
  for(let k=runs[i],stop=runs[i+1];k<stop;k++)if(z[k]===buffer[k])return commands;
 for(let i=0;i<runs.length;i+=2){
  for(let k=runs[i],stop=runs[i+1];k<stop;k++){
   if(z[k]>buffer[k]){pixels[k]=paint[k];buffer[k]=z[k]}
  }
 }
 for(const p of lights)R.spark(...p);
 return tail
}
function cityFrame(s,hidden){
 if(!images[backdrop(s.land,s.era)]||!images.grit||!images.slab||!images.palm)return false;
 size(W,H,photoMode);textures();time=s.time;at=s.nz;
 scene=districtScene(s);
 try{
  glints.length=0;Night.slip=s.yaw;Night.dive=s.braking?.086:-.04;Night.stopGlow=s.braking?.95:.19;
  hero=[s.x,s.air,s.nz,0];cityCamera(s);
  const exterior=s.era===3&&typeof Canter!=='undefined'&&
   typeof Canter.draw==='function'&&typeof Vistas!=='undefined'&&(s.equine||Night.shot);
  if(s.era===3&&!exterior)saddle(s);else movingCamera(s);
  bendCamera(s);citySky(s);parkSurface(s);
  cityGround(s);if(typeof gridCars!=='undefined')gridCars(s);
  const shutter=filmShutter();
  if(s.lastLight)LastLight.draw(s,P,beam,spark,face,shutter?'lanes':'all');
  air();
  if(shutter){
   motionShutter(s);
   if(s.lastLight)LastLight.draw(s,P,beam,spark,face,'gates')
  }else exposure(s);
  const hood=(Night.hood||s.vista==='passenger')&&!Night.shot&&!photoMode&&s.running;
  if(!hidden&&s.era===3){
   if(exterior)runningHorse(s);else horse(s)
  }
  let vehicle=s;
  if(!hidden&&!hood&&s.era!==3){
   const c=cos(s.yaw),b=sin(s.yaw);
   const q=(x,z)=>P(s.x+x*c+z*b,.037,s.nz-x*b+z*c);
   const crane=!photoMode&&!Night.shot&&typeof Vistas!=='undefined'&&Vistas.classicCrane(s);
   motorGround(s,q);
   if(s.era===1){
    const suspension=scene.grid&&gtSuspension(s,Night.dive);
    if(suspension){vehicle=suspension.body;hero[1]=vehicle.air}
    player(vehicle,suspension?.axle)
   }else classic(s,crane);
   smoothBody()
  }
  cityGrade(s);ctx.putImageData(frame,0,0);flares(vehicle,hidden);accents(s);cityFinish(s);
  if(!hidden&&s.era===3&&!exterior)mane(s);
  const cockpit=!hidden&&hood&&s.era===1&&abs(Night.orbit)<1.15&&typeof Cabin!=='undefined';
  if(!cockpit&&!hidden&&hood&&s.era!==3&&abs(Night.orbit)<1.15){
   const y=h*(.94+.004*sin(time*7));
   ctx.fillStyle=gradient(ctx,0,y-h*.04,0,h,'#ffe2cd','#7e493b','#1e1822');
   ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,y);ctx.quadraticCurveTo(cx,h*.841,w,y);ctx.lineTo(w,h);ctx.fill()
  }
  ctx.fillStyle=falloff;ctx.fillRect(0,0,w,h);g.drawImage(buf3,0,0,W,H);
  if(scene.L.harbour&&typeof Exposure!=='undefined'){
   const tyres=!hidden&&!hood&&s.era===1&&s.air<.11&&s.history?.weather.rain>0?[-.852,.852].map(x=>{
    const p=P(s.x+x*cos(s.yaw)-1.31*sin(s.yaw),.042,s.nz-x*sin(s.yaw)-1.31*cos(s.yaw));
    if(p[2]<.32)return null;
    const [u,v,k]=screen(p);return [u/w,v/h,k/h]
   }):null;
   Exposure.draw(s,g,W,H,{yaw,cy:cy/h,sunX:scene.lightX/w,depth,w,h,tyres,wetDepth,van:scene.van/h});
   if(scene.harbourLens)Riverfront.scatter(g,skyline,scene.lightAt,{...scene.harbourLens,sx:W/w,sy:H/h},tex.lightamber)
  }else if(['uk','jp','ca','no'].includes(scene.id)){
   g.save();g.globalAlpha=.64;particles(scene.id,time,s.speed);g.restore()
  }
  if(cockpit)Cabin.draw(g,W,H,s,scene.night,skyline,scene);
  return true
 }finally{scene=null}
}

// DISTRICT-END
// Quay figures use the street rasterizer with their own transparent
// colour and reciprocal-depth targets. Never retain the visitor's buffers.
function castLayer(width,height,pixels,distances,draw){
 const oldW=w,oldH=h,oldDst=dst,oldDepth=depth;
 try{
  w=width;h=height;dst=pixels;depth=distances;
  return draw(tri)
 }finally{
  w=oldW;h=oldH;dst=oldDst;depth=oldDepth
 }
}
return {castLayer,resetCamera(){for(const k of Object.keys(cineMount))delete cineMount[k];rig.at=null;Night.orbit=0},shot:null,shutterAngle:0,tracking:false,driverClose:false,roadster:false,cityFrame,coverAt,get detail(){return filmMode},set detail(v){filmMode=!!v},render,tourFrame,tourDrive,drive,cruise,rig,laneLimit,ramp,parcelEdge,flank,roadX,roadY,district,heading,bridge,span,launch:0,budget:758000,orbit:0,hood:false,slip:0,dive:0}
})();
