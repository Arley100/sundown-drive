'use strict';
// Near-field cast. Each performer has a skinned relief mesh, calibrated
// against the original wardrobe sheet. Coordinates in the rig refer to
// the 900 px proof sheet. Keep the furniture and feet fixed in world space.
const Performers=(()=>{
 const cache=new Map();
 const step=5,cell=450,cols=cell/step+1;
 const ramp=(x,a,b)=>ease((x-a)/(b-a));
 const beat=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));
 // head centre, swivel at neck, shoulder, hip, approximate face radius
 const bodies=[
 [
 [[118,61,116,104,86,126,98,231,48],[341,58,346,95,389,122,381,225,44]],
 [[102,60,103,104,67,126,85,213,55],[340,65,349,105,379,133,373,214,57]],
 [[142,45,132,75,85,102,87,211,43],[339,65,350,98,387,122,385,222,43]],
 [[142,49,122,86,74,116,74,223,42],[343,52,358,94,381,118,386,223,49]]
 ],[
 [[139,103,127,135,84,153,86,245,43],[317,99,337,132,377,142,367,239,39]],
 [[131,90,126,133,76,142,94,248,46],[320,91,342,122,381,148,363,230,45]],
 [[137,93,123,126,95,148,91,241,44],[309,91,339,119,378,137,363,238,43]],
 [[142,90,120,119,84,135,85,235,41],[321,81,340,111,380,133,365,236,44]]
 ],[
 [[136,104,137,137,121,172,108,292,43],[264,42,275,76,295,93,302,184,44]],
 [[124,117,120,152,105,186,94,304,45],[280,50,291,85,310,98,310,182,49]],
 [[103,102,95,139,79,179,76,291,46],[259,41,276,82,297,101,292,182,49]],
 [[127,106,126,139,107,175,99,297,45],[272,48,284,84,299,98,299,186,45]]
 ]];
 const reachShape=[[197,170],[206,175],[214,176],[226,172],[239,172],[240,241],[233,268],[215,264],[205,256],[185,257],[183,249],[202,235],[209,222],[213,214],[214,202],[202,192],[197,181]];
 function inside(x,y,poly){
  let hit=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [a,b]=poly[i],[u,v]=poly[j];
   if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)hit=!hit
  }
  return hit
 }
 const orb=(x,y,cx,cy,w,h)=>Math.sqrt(max(0,1-((x-cx)/w)**2-((y-cy)/h)**2));
 function skin(k,s,x,y){
  const who=+(x>(k===2?(y<108?200:(s===0?259:s===1?245:s===2?246:243)):225)),dir=who?-1:1;
  const [hx,hy,nx,ny,sx,sy,px,py,r]=bodies[k][s][who];
  const face=orb(x,y,hx,hy,r*1.14,r*1.17);
  const back=orb(x,y,sx+(px-sx)*.48,(sy+py)*.5,85,117);
  const closet=orb(x,y,px,py+16,100,75);
  const a=max(0,dir*(x-hx));
  let torso=ramp(y,py+29,py-53),head=ramp(y,ny+13,ny-20);
  let hand=0,accent=0;
  // Hands, cups and utensils share wrist bones. The board, dishes and chair backs
  // remain planted independently of the nearby skin.
  if(k===0){
   const edge=who?319:153;
   const table=ramp(y,135,182)*ramp(x,who?edge+41:edge-29,edge)+
      ramp(y,188,220)*ramp(x,who?410:50,who?350:113);
   const flowers=ramp(y,108,135)*(1-ramp(abs(x-225),26,48));
   const lock=1-max(clamp(table,0,1),flowers,ramp(y,py-56,py)*ramp(abs(x-225),173,202));
   torso*=lock;head*=1-ramp(a,15,49)*ramp(y,hy+3,hy+36);
   hand=torso*ramp(a,-9,24)*ramp(y,ny-21,ny+5)*ramp(y,181,130)
  }else if(k===1){
   const board=ramp(y,163,186)*ramp(75-abs(x-225),-4,18);
   const seat=ramp(y,161,187)*ramp(abs(x-225),156,205);
   torso*=1-max(board,seat,ramp(y,183,213)*ramp(99-abs(x-225),0,20));
   const chin=ramp(y,ny-8,ny+14)*ramp(a,-11,17);
   head*=1-chin;
   hand=chin*torso*ramp(y,202,152);
   if(s===1&&!who)accent=ramp(x,87,173)*ramp(y,124,155)*ramp(y,199,181);
  }else{
   hand=who?ramp(y,144,84)*ramp(y,ny-33,ny-2)*ramp(a,-8,17):ramp(y,ny-12,ny+14)*ramp(x,sx+11,sx+88)*ramp(y,242,193);
   if(!who){head*=1-ramp(x,hx+19,hx+59);hand=max(hand,ramp(x,sx+36,sx+84)*ramp(y,90,120)*ramp(y,235,179))}
   if(who)head=max(head,hand*.86);
   if(!who&&x>px+47&&y>240)torso*=ramp(y,282,237)
  }
  return {x,y,z:face*34+back*24+closet*16+hand*15,who,torso,head,hand,accent}
 }
 // Build the shared bind pose once. RGB and coverage are sampled independently
 // so the matte stays clean over a bright sunset as well as a night sky.
 function build(k,s,im,small){
  const orig=im.width*.5,oh=im.height*.5,wide=k===2?433:450;
  const OX=k===2?(s%2?419:0):0,OY=k===2?(s>1?437:0):0;
  const ww=k===2?(s%2?447:418):450,hh=k===2?(s>1?463:437):450;
  const X=k===2?OX*im.width/866:s%2*orig,Y=k===2?OY*im.height/900:Math.floor(s*.5)*oh;
  const tw=k===2?ww*im.width/866:orig,th=k===2?hh*im.height/900:oh;
  const n=628;
  const src=buf(n,n,c=>c.drawImage(im,X,Y,tw,th,0,0,n,n));
  const bits=src.getContext('2d').getImageData(0,0,n,n);
  if(!bits?.data)return;
  const data=new Uint32Array(bits.data.buffer),arm=new Uint32Array(k===1&&s===2?n*n:0);
  if(arm.length){
   for(let y=159;y<293;y++)for(let x=185;x<325;x++){
    const p=x+n*y;
    if(x<242){
      if(inside(x,y,reachShape)){
       if((x>=206||y>187)&&(y<249||x>185+(y-249)*.9)){
        // The knuckles are directly under the chin in the resting pose.
        // Keep the dark lip and chin on the face when the wrist rotates.
        const top=175+.026*(x-224)**2;
        if(y>=top||x<213&&y>180)arm[p]=data[p]
       }
       data[p]=y>239&&x<204+(y-239)*.58?data[n*y+182+Math.floor((x-185)*.18)]:0
      }
      if(y>=229&&y<273&&x>187&&x<224+2*sin(y*.052)&&y>226+(x-200)*.43){
        const source=data[n*(y+Math.floor(1.6*sin(x*.27)))+182-Math.floor((x-185)*.52)];
        if((data[p]>>>24)<160)data[p]=source
      }
      if(x>=226&&x<241&&y>210&&y<262)data[p]=0;
      if(x>=220&&x<226&&y>210&&y<236)data[p]=0;
      if(y>=170&&y<213&&x>=231&&x<240)data[p]=0;
     }
    // Two empty squares for the light pawn and its return.
    if(x>=285&&x<302&&y>253&&y<286)data[p]=y>281?data[n*y+301]:0
   }
  }
  const vs=[],faces=[],joints=[];
  for(let j=0;j<cols;j++)for(let i=0;i<cols;i++){
   let x=i*step,y=j*step;
   const v=skin(k,s,x,y);v.u=x*(n-1)/450;v.v=y*(n-1)/450;
   vs.push(v);
   if(i&&j){
    const id=j*cols+i,tl=id-cols-1;
    let active=false;
    for(let dy=0;dy<=7&&!active;dy+=2)for(let dx=0;dx<=7;dx+=2){
     let u=clamp(Math.floor(v.u)-7+dx,0,n-1),vv=clamp(Math.floor(v.v)-7+dy,0,n-1);
     if((data[u+vv*n]>>>24)>8){active=true;break}
    }
    if(active)faces.push(tl,tl+1,id,tl,id,id-1);
    if(arm.length&&x>=128&&x<=180&&y>110&&y<=207)joints.push(tl,tl+1,id,tl,id,id-1)
   }
  }
  const dim=small==='near'?264:small?156:n;
  const canvas=buf(dim,dim,()=>{}),c=canvas.getContext('2d'),out=c.createImageData(dim,dim);
  if(small){
   faces.length=0;
   const pitch=small==='near'?2:3;
   for(let j=0;j<cols-1;j+=pitch)for(let i=0;i<cols-1;i+=pitch){
    const a=j*cols+i,d=a+cols*pitch;
    faces.push(a,a+pitch,d+pitch,a,d+pitch,d)
   }
  }
  return {canvas,c,out,dim,px:new Uint32Array(out.data.buffer),zbuf:new Float32Array(n*n),vs,faces,joints,arm,n,data,
   pts:new Float32Array(vs.length*5),o:0}
 }
 function action(t){
  const a=(t%10.8+10.8)%10.8,b=a%5.4,rev=a>=5.4;
  const reach=beat(b,1.02,2.20,3.39,4.61),lift=beat(b,2.23,2.49,2.92,3.17);
  const s=ramp(b,2.46,2.97),move=rev?1-s:s;
  return {reach,lift,x:293+move*9,advance:move,
   wrist:beat(b,1.02,1.75,3.65,4.61)-reach*.53,
   rest:beat(b,0,.6,.9,1.8)+beat(b,3.3,4.8,5.1,5.4)}
 }
 function pose(t,k,s,j,A){
  const [hx,hy,nx,ny,sx,sy,px,py]=bodies[k][s][j],dir=j?-1:1;
  const p=t*(j?1.62:1.41)+j*1.4,breath=sin(p)+.3*sin(p*1.71);
  const laugh=beat((t+(j?.22:0))%6,1.35,1.89,3.45,4.66);
  const reply=beat((t+(j?2.4:0))%7.4,.76,1.58,3.06,4.84);
  const grin=laugh*(.85+.15*sin(14*t+2*j)),propose=beat(t%13,.34,2.59,10.46,12.85);
  const think=k===1&&!j&&s===2?A.reach:0;
  const nod=k===1?-.095*reply+.07*sin(p*.66)+.073*think:k===0?-.218*grin+.044*sin(p)+reply*.103:(j?.156:-.124)*propose+.035*breath;
  const lean=k===0?-.067*grin+.074*reply:k===1?.062*reply+.098*think:k===2?(j?.108:.067)*propose:0;
  const roll=(lean+.013*breath)*dir;
  const yaw=.119*sin(t*.86+j)+reply*.139*dir;
  const elbow=k===0?grin*(-4+1.62*sin(14*t))-(s===2&&!j?reply*6.6:0):k===1?reply*-2.8:!j?21*(1-propose)-7:0;
  return {hx,hy,nx,ny,px,py,sx,sy,c:cos(roll),s:sin(roll),cy:cos(yaw),syaw:sin(yaw),cn:cos(nod),sn:sin(nod)*dir,
   y:-breath*1.68+(k===0?grin*sin(t*14)*1.86:0),elbow,handX:k===2&&!j?propose*11-7:k===0?reply*dir*4:0,accent:reply,dir}
 }
 function project(rig,k,s,t,a,arm=false){
  const {vs,pts,dim:n}=rig;
  const pair=[pose(t,k,s,0,a),pose(t,k,s,1,a)],cam=.047*sin(t*.51),ca=cos(cam),sa=sin(cam);
  // Local rotations about the neck, spine, and elbow, followed by a
  // perspective camera. The forearm has a separate surface and depth test.
  const theta=a.reach*1.456+a.wrist*.137-a.lift*.108;
  const ce=cos(theta),se=sin(theta),start=arm?cols*20:0,end=arm?cols*43:vs.length;
  for(let i=start;i<end;i++){
   const v=vs[i],b=pair[v.who];let {x,y,z,torso:f,hand:q,head:h}=v;
   if(arm){
    const u=x-144,d=y-175,l=orb(x,y,156,146,14,48);
    const advance=a.reach*(21+a.advance*6.1)*ramp(y,196,149);
    x=144+u*ce-d*se+advance+4.2*a.wrist;
    y=175+u*se+d*ce-2.3*a.reach-3.4*a.lift-7.9*a.wrist;
    z=51+14*l+6*se;
   }else{
    if(h>.0001){
     const u=x-b.nx,d=y-b.ny;
     const spin=(u*b.cn-d*b.sn);
     x+=h*(spin*b.cy+b.syaw*(z-14)-u);
     y+=h*(u*b.sn+d*(b.cn-1));
     z+=h*((z-14)*(b.cy-1)-spin*b.syaw)
    }
    if(f>.0001){
     const u=x-b.px,d=y-b.py;
     x+=f*(u*(b.c-1)-d*b.s);y+=f*(u*b.s+d*(b.c-1)+b.y);
     z+=f*4*b.syaw
    }
    if(q>0){y+=q*b.elbow;x+=q*b.handX}
    if(v.accent>0){x+=b.accent*v.accent*12;y-=v.accent*8*sin(b.accent*PI)}
   }
   const u=x-225,zz=ca*z-sa*u,scale=(n/450)*1850/(1850-zz);
   const j=i*5;
   pts[j]=n*.5+(ca*u+sa*z)*scale;pts[j+1]=n*.5+(y-225)*scale;
   pts[j+2]=zz;pts[j+3]=v.u;pts[j+4]=v.v
  }
 }
 function draw(rig,arm){
  const {dim:n,pts:p,zbuf,px}=rig,texture=arm?rig.arm:rig.data,idx=arm?rig.joints:rig.faces;
  for(let j=0;j<idx.length;j+=3){
   const a=idx[j]*5,b=idx[j+1]*5,c=idx[j+2]*5;
   const x=p[a],y=p[a+1],bx=p[b]-x,by=p[b+1]-y,cx=p[c]-x,cy=p[c+1]-y;
   const det=bx*cy-cx*by;if(Math.abs(det)<.01)continue;
   const i0=max(0,Math.ceil(min(x,p[b],p[c])-.5)),i1=min(n-1,floor(max(x,p[b],p[c])-.5));
   const j0=max(0,Math.ceil(min(y,p[b+1],p[c+1])-.5)),j1=min(n-1,floor(max(y,p[b+1],p[c+1])-.5));
   const m=cy/det,h=-by/det;
   for(let yy=j0;yy<=j1;yy++){
    const r=yy+.5-y;
    let u=((i0+.5-x)*cy-r*cx)/det,v=(bx*r-(i0+.5-x)*by)/det,k=yy*n+i0;
    for(let i=i0;i<=i1;i++,u+=m,v+=h,k++){
     if(u<-.0001||v<-.0001||u+v>1.0001)continue;
     const w=1-u-v,z=p[a+2]*w+p[b+2]*u+p[c+2]*v;
     if(zbuf[k]>z)continue;
     const tx=p[a+3]*w+p[b+3]*u+p[c+3]*v,ty=p[a+4]*w+p[b+4]*u+p[c+4]*v;
     const l=tx|0,d=ty|0,at=d*rig.n+l,src=texture[at];
     if(src>>>24<30)continue;
     const right=texture[at+1],down=texture[at+rig.n],diag=texture[at+rig.n+1];
     if((right>>>24)<210||(down>>>24)<210||(diag>>>24)<210){zbuf[k]=z;px[k]=src;continue}
     const f=tx-l,g=ty-d,A=(1-f)*(1-g),B=f*(1-g),C=(1-f)*g,D=f*g;
     const R=(src&255)*A+(right&255)*B+(down&255)*C+(diag&255)*D;
     const G=(src>>8&255)*A+(right>>8&255)*B+(down>>8&255)*C+(diag>>8&255)*D;
     const E=(src>>16&255)*A+(right>>16&255)*B+(down>>16&255)*C+(diag>>16&255)*D;
     zbuf[k]=z;px[k]=(src&0xff000000)|(R|0)|((G|0)<<8)|((E|0)<<16)
    }
   }
  }
 }
 function joinCuff({px,dim:n}){
  // Shade the soft contact seam where the two sleeves overlap.
  if(n!==628)return;
  for(let x=168;x<227;x++){
   for(let y=247;y<280;y++){
    let i=y*n+x;
    if((px[i]>>>24)>=204||(px[i-n]>>>24)<213)continue;
    let d=1;
    while(d<9&&(px[i+d*n]>>>24)<213)d++;
    if(d===9)continue;
    const shade=px[i+d*n]&0xfcfcfc;
    for(let a=0;a<d;a++)px[i+a*n]=(shade-(shade>>2))|0xff000000;
   }
  }
  for(let y=197;y<242;y++)for(let x=203;x<241;x++){
   let i=y*n+x;
   if(px[i]&&(px[i-n*2]>>>24)<35&&(px[i+n*2]>>>24)<35&&(px[i-2]>>>24)<35&&(px[i+2]>>>24)<35)px[i]=0
  }
 }
 function paint(c,k,s,t,x,y,width,still=false,small=false,opts){
  const im=images[stories[k]];
  if(!im)return false;
  if(k===0&&typeof Terrace!=='undefined'&&Terrace.paint(c,im,s,t,x,y,width,still,small))return true;
  if(k===1&&typeof Chess!=='undefined'&&Chess.paint(c,im,s,t,x,y,width,still,small,opts))return true;
  if(k===2&&typeof PromiseScene!=='undefined'&&PromiseScene.paint(c,im,s,t,x,y,width,still,small))return true;
  const key=k*4+s+(small==='near'?24:small?12:0);
  let rig=cache.get(key);
  if(!rig){
   rig=build(k,s,im,small);if(!rig)return false;
   if(cache.size>=3)cache.delete(cache.keys().next().value);
   cache.set(key,rig)
  }
  const sample=still?0:floor(t*30+1e-6)/30;
  if(rig.sample!==sample){
   const a=action(sample);
   rig.px.fill(0);rig.zbuf.fill(-500);
   project(rig,k,s,sample,a);draw(rig,false);
   if(rig.arm.length){
    project(rig,k,s,sample,a,true);draw(rig,true);
    joinCuff(rig)
   }
   rig.c.putImageData(rig.out,0,0);
   if(rig.arm.length){
    const q=rig.c;
    q.save();
    if(small)q.scale(rig.dim/rig.n,rig.dim/rig.n);q.shadowBlur=2;q.shadowColor='#58310e9c';q.shadowOffsetY=1.6;
    q.drawImage(im,286,627+254,15,30,a.x-7.5,253-14*a.lift+3*a.advance,15,30);
    q.restore()
   }
   rig.sample=sample
  }
  const off=k===0?.986:k===2?.977:s===2?.888:.918;
  c.drawImage(rig.canvas,x-width*.5,y-width*off,width,width);
  return true
 }
 // A scene on a wardrobe sheet includes transparent margins and seated
 // feet closer to the viewer than the back legs of the chairs. Use the
 // visible support points, not the bottom of the square, to locate both.
 const seating=new WeakMap();
 function seats(texture){
  const sheet=texture[0];
  let anchor=seating.get(sheet);
  if(anchor)return anchor;
  const {w,h,data}=sheet,heel=new Uint16Array(w);
  let last=0;
  for(let x=0;x<w;x++){
   for(let y=h-1;y>=h*.84;y--)if((data[y*w+x]>>>24)>=135){
    heel[x]=y+1;last=max(last,y+1);break
   }
  }
  // 'baseline' marks the edge of the sole in texture space.
  const baseline=last?(last-.08)/h:.98;
  const W=72,H=36,pad=new Uint32Array(W*H);
  // U spans [-.60, .60], V spans [-.16, .44], in widths of the
  // whole setting. Shade the furniture softly, then seat each support.
  function contact(u,v,a,b,level){
   const X=(.6+u)*60,Y=(.16+v)*60,A=a*60,B=b*60;
   for(let row=max(0,floor(Y-B));row<=min(H-1,Y+B);row++){
    const dv=((row+.5-Y)/B)**2;
    for(let i=max(0,floor(X-A));i<=min(W-1,X+A);i++){
     const f=1-dv-((i+.5-X)/A)**2;
     if(f<=0)continue;
     const j=i+(H-1-row)*W;
     const alpha=level*f*f;
     if((pad[j]>>>24)<alpha)pad[j]=alpha<<24
    }
   }
  }
  contact(0,.132,.56,.292,119);
  contact(-.313,.132,.251,.268,166);contact(.313,.132,.251,.268,166);
  for(let x=0;x<w;x++)if(heel[x]){
   // The original perspective has a shallow rise across the seated part.
   // Ignore the backs of raised heels and the lower rim of the tabletop.
   const gap=(last-heel[x])/h;
   if(gap>.083)continue;
   const u=(x+.5)/w-.5,v=min(.312,gap*6.2);
   contact(u,v,.039,.077,244)
  }
  // A softer, dedicated alpha mask prevents holes between the chair
  // legs from flickering as an oblique shadow moves across the kerb.
  const mask=texture[min(1,texture.length-1)],m=mask.w,n=mask.h;
  const soft=new Uint32Array(m*n);
  for(let y=1;y<n-1;y++)for(let x=1;x<m-1;x++){
   const i=y*m+x,s=mask.data;
   const k=(s[i]>>>24)*4+2*((s[i-1]>>>24)+(s[i+1]>>>24)+(s[i+m]>>>24)+(s[i-m]>>>24))+
    (s[i-m-1]>>>24)+(s[i-m+1]>>>24)+(s[i+m-1]>>>24)+(s[i+m+1]>>>24);
   soft[i]=(k>>4)<<24
  }
  anchor={baseline,pad:[{w:W,h:H,data:pad}],shade:[{w:m,h:n,data:soft}]};
  seating.set(sheet,anchor);return anchor
 }
 // Both near-field wardrobe rigs use the same depth and matte sampler.
 return {paint,action,seats,raster:draw}
})();
