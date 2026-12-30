'use strict';
const lands=[
 // image, city, nation, route, foliage, horizon, pavement glow, tint, sky focus
 ['us','Miami','USA','Biscayne Bay','palm',0.858,'#ffaf6e','#8e5875',0.335],
 ['jp','Mt. Fuji','Japan','Lake Kawaguchi','cherry',0.77,'#fba1b8','#9166a4',0.49],
 ['it','Positano','Italy','Amalfi Coast','cypress',0.81,'#ffe799','#8aa5b3',0.64],
 ['eg','Giza','Egypt','Pyramid Road','desert',0.806,'#ffc85d','#c78358',0.51],
 ['br','Rio','Brazil','Guanabara Bay','palm',0.79,'#ffd88e','#5b849a',0.4],
 ['no','Lofoten','Norway','Reine','fir',0.77,'#58fac8','#244675',0.55],
 ['in','Agra','India','Yamuna Road','cypress',0.756,'#ffd6a2','#b77191',0.5],
 ['uk','London','UK','Westminster','city',0.784,'#ffc271','#39579d',0.61],
 ['au','Sydney','Australia','Harbour Drive','palm',0.83,'#ffc287','#786991',0.69],
 ['ke','Amboseli','Kenya','Kilimanjaro Road','acacia',0.746,'#ffac65','#944954',0.52],
 ['fr','Paris','France','Quai de Seine','city',0.87,'#ffaf75','#825989',0.64],
 ['ca','Banff','Canada','Moraine Lake','autumn',0.795,'#ffe293','#6288a7',0.52],
 ['cn','Shanghai','China','The Bund','neon',0.865,'#fc76ec','#674ab6',0.51]
].map(([id,city,nation,road,kind,hor,glow,tint,focus],i)=>({id,city,nation,road,kind,hor,glow,tint,focus,i}));
const $=s=>document.getElementById(s),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),{sin,cos,sqrt,abs,PI,min,max,floor}=Math;
const fract=x=>x-Math.floor(x),rand=n=>fract(sin(n*523.81+41.7)*37412.638),lerp=(a,b,k)=>a+(b-a)*k;
const view=$('view'),images={},loads={},sprites={};
let g=view.getContext('2d',{alpha:false});
const rides=[
 {year:1986,name:'Coupé',asset:'coupe',cruise:86,max:172,acc:39,leg:1800},
 {year:2026,name:'V8 GT',asset:'ev',cruise:96,max:210,acc:51,leg:2000},
 {year:2149,name:'Hovercar',asset:'fly',cruise:126,max:245,acc:57,leg:2600},
 {year:1895,name:'Horse',asset:'horse',cruise:15,max:42,acc:8,leg:310},
 {year:1915,name:'Cyclecar',asset:'trike',cruise:36,max:65,acc:13,leg:750}
];
const chronology=[3,4,0,1,2], years=rides.map(r=>r.year);
const stepYear=(era,d)=>chronology[(chronology.indexOf(era)+d+5)%5];
function backdrop(L,era){
 if(L.harbour)return 'oldport';
 return ((era>=3&&['us','au','cn'].includes(L.id))||(era===0&&L.id==='cn'))?L.id+'old':L.id;
}
const foliage={cherry:'leaf-0',fir:'leaf-1',autumn:'leaf-1',cypress:'leaf-2',city:'leaf-3',neon:'leaf-3',desert:'palm',palm:'palm'};
const materials=['vessels','aggregate','fieldwork','collins','slab','grit','palm','towers','sand','turf','cobbles','dirt','stone','trail','mesa'];
function prepare(L,era){
 if(typeof Tour!=='undefined')load('map-'+L.id).catch(()=>{});
 prepareLife(era);
 return Promise.all([backdrop(L,era),rides[era].asset,foliage[L.kind]].filter(Boolean).map(load))
}
function load(id){
 if(!loads[id]){
 const img=new Image();
 loads[id]=new Promise((ok,no)=>{img.onload=()=>{images[id]=img;ok(img)};img.onerror=()=>{delete loads[id];no(Error(id))};img.src=id+(id==='watson'?'.jpg':'.webp')});
 }
 return loads[id];
}
// These short-lived surfaces supply pixels to the software renderer. Ask for
// a read-friendly backing store on the FIRST context request, before drawing
// any sprite or mip level. Leave the visible view and gauges independent.
function buf(w,h,fn){
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 const c=canvas.getContext('2d',{willReadFrequently:true});
 fn(c,w,h);
 return canvas
}
function mix(hex,hex2,t){return 'rgb('+[1,3,5].map(n=>Math.round(lerp(parseInt(hex.slice(n,n+2),16),parseInt(hex2.slice(n,n+2),16),t))).join(',')+')'}
function circle(c,x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()}
function stroke(c,pts,color,width){c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
function poly(c,pts,col){c.fillStyle=col;c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath();c.fill()}
function gradient(c,x,y,u,v,...cols){let a=c.createLinearGradient(x,y,u,v);cols.forEach((z,i)=>a.addColorStop(i/(cols.length-1),z));return a}
function glow(c,x,y,w,h,color,alpha=1){
 if(w<=0||h<=0)return;
 const im=sprites[color]||(sprites[color]=buf(144,144,(ctx)=>{let grad=ctx.createRadialGradient(72,72,0,72,72,72);for(let [p,op] of [[0,'ff'],[.1,'d0'],[.3,'68'],[.66,'1f'],[1,'00']])grad.addColorStop(p,color+op);ctx.fillStyle=grad;ctx.fillRect(0,0,144,144)}));
 const a=c.globalAlpha;c.globalAlpha*=alpha;c.drawImage(im,x-w,y-h,w*2,h*2);c.globalAlpha=a;
}
function tree(type,r){
 const key=type+r;
 return sprites[key]||(sprites[key]=buf(720,480,(c,w,h)=>{
  // Umbrella thorn. Successive forks carry separate, wind-sheared fans.
  // Bake this once. The crown, trunk and their cast shadows share the alpha.
  let seed=r*71+320;
  const k=()=>rand(seed++),sway=(r&1?1:-1),bend=345+sway*(16+29*k());
  const dark='#312022',grain='#543225',rim='#8b552d';
  const leaves=['#291f19','#38271b','#44351d','#594520','#695221','#866328','#b68737'];
  const limb=(x,y,u,v,a,b)=>{
   const d=Math.hypot(u-x,v-y)||1,ix=(v-y)/d,iy=(x-u)/d;
   poly(c,[x+ix*a,y+iy*a,u+ix*b,v+iy*b,u-ix*b,v-iy*b,x-ix*a,y-iy*a],dark);
   if(b<1.57)return;
   stroke(c,[x+ix*a*.53,y+iy*a*.53,u+ix*b*.53,v+iy*b*.53],grain,b*.81);
   if(a>3.3)stroke(c,[x+ix*a*.85,y+iy*a*.85,u+ix*b*.85,v+iy*b*.85],rim,.22*b)
  };
  // A collar and split lower branches keep the silhouette from becoming a fan
  // of straight spokes. Each segment overlaps the next at the knuckle.
  const heel=357-sway*13,neck=300+32*k();
  limb(360,488,heel,413,19,12);
  limb(heel,419,bend,neck,12.4,9.3);
  limb(317,484,359,450,2,6);limb(397,486,356,452,1.2,4.9);
  const fans=[],lean=10+11*k(),top=98+19*k();
  for(let b=0;b<5;b++){
   const spread=(b-2)/2,dir=b>2?1:-1,stride=Math.abs(spread);
   const y=top+stride*stride*(64+31*k())+sway*spread*lean;
   const x=360+spread*236+34*(k()-.5);
   const ht=b%2?1:.63+k()*.32,start=lerp(heel,bend,ht);
   const foot=lerp(419,neck,ht);
   const elbow=lerp(start,x,.28+.28*k())+dir*18*(k()-.5),lift=lerp(foot,y,.28+.23*k());
   const fork=lerp(elbow,x,.35+.34*k()),rise=lerp(lift,y,.36+.19*k());
   limb(start,foot+3,elbow,lift,7.1,4.9);limb(elbow,lift+2,fork,rise,5.1,3.14);
   for(let t=0;t<4;t++){
    const dx=(t-1.5)*39+(k()-.5)*26,dy=24*k()+dx*.26*spread;
    const ax=t===0?elbow:fork,ay=t===0?lift:rise;
    const px=x+dx,py=y+dy;
    const joint=lerp(ax,px,.59)+k()*26-13,bow=lerp(ay,py,k()*.4+.28);
    limb(ax,ay+1,joint,bow,3.18,2.15);limb(joint,bow+1,px,py,2.26,.91);
    for(let v=-1;v<=1;v++){
     const tx=clamp(px+v*(17+23*k())+k()*9-4,53,667),ty=py-9+k()*16;
     const mx=lerp(joint,tx,.63),my=lerp(bow,ty,.63)+4;
     stroke(c,[joint,bow,mx,my,tx,ty],dark,1.6);
     stroke(c,[mx,my,lerp(mx,tx,.32)+v*13,ty+k()*9],dark,1.18);
     fans.push([tx,ty,25+22*k(),8+k()*13])
    }
   }
  }
  fans.sort((a,b)=>b[1]-a[1]);
  for(const [x,y,w,h] of fans){
   // Close the central gaps, then break up just the edges with small paired
   // sprays. A few sunlit tips sit above the darker, mostly flat canopy.
   const edge=[];
   for(let j=0;j<15;j++){
    const a=j*2*PI/15,t=.49+.35*k();
    edge.push(x+w*t*cos(a),y+h*t*sin(a))
   }
   poly(c,edge,leaves[k()>.72?1:0]);
   for(let n=0;n<69;n++){
    const a=k()*PI*2,r=sqrt(k()),ix=cos(a)*r,iy=sin(a)*r;
    const ox=x+ix*w,oy=y+iy*h+ix*3*sway,span=3.4+7*k(),up=1.6+4*k();
    const tint=clamp(floor(2.87-iy*2.2+(k()-.54)*2.34),0,6);
    poly(c,[ox-span,oy,ox-span*.47,oy-up,ox+span*.26,oy-.49*up,ox+span,oy-.62*up,
     ox+span*.46,oy+up*.49,ox-.39*span,oy+.36*up],leaves[tint]);
    if((n&3)===0)stroke(c,[ox+span*.36,oy,ox+span*.88,oy-up*1.28],leaves[tint],1.34)
   }
  }
 }))
}
function lamp(style){
 let key='lamp'+style;
 return sprites[key]||(sprites[key]=buf(240,660,(c)=>{
 const neon=style===2,col=neon?'#4af3ff':style===1?'#c3e9ff':'#ffc273';
 let pole=gradient(c,172,0,185,0,'#ffcda0','#3e2954','#17132a','#8c6585');
 poly(c,[162,660,168,614,173,164,183,164,188,614,194,660],pole);
 if(neon){
 poly(c,[173,229,53,70,109,80,184,134,184,226],'#151438');
 stroke(c,[174,640,174,229,57,73],col,5);
 stroke(c,[183,164,105,87], '#ff73d8',5);
 }else{
 c.beginPath();c.moveTo(178,167);c.quadraticCurveTo(177,86,94,105);c.strokeStyle='#211934';c.lineWidth=9;c.stroke();
 poly(c,[41,116,58,102,113,101,123,112,110,123,53,123],'#251a39');
 }
 glow(c,83,123,82,71,col,.76);glow(c,83,123,68,32,col,.92);
 stroke(c,[54,121,111,121],'#fff8d0',7);
 c.fillStyle='#ed9c7e';c.fillRect(165,611,26,4);
 }));
}
function sign(text,era){
 const key='sign'+text+era;
 if(!sprites[key]){
  const old=Object.keys(sprites).filter(k=>k.startsWith('sign'));
  if(old.length>=8)delete sprites[old[0]]
 }
 return sprites[key]||(sprites[key]=buf(440,420,(c)=>{
 const neon=era===2;
 for(let x of [90,344]){c.fillStyle='#231936';c.fillRect(x,145,11,275);c.fillStyle='#d19a85';c.fillRect(x,145,2,275)}
 c.beginPath();c.roundRect(12,16,416,157,13);c.fillStyle=neon?'#121338':era===1?'#115077':'#115452';c.fill();c.strokeStyle=neon?'#61f4ff':'#fff6d9';c.lineWidth=5;c.stroke();
 c.fillStyle='#f5edd3';c.font='700 27px DM, sans-serif';c.textAlign='center';c.fillText('S U N D O W N    /    '+years[era],220,66,390);
 c.font='bold 55px DM, sans-serif';c.fillText(text,220,133,383);
 }));
}
function initTextures(){
 sprites.grit=buf(512,512,(c,w,h)=>{const im=c.createImageData(w,h);for(let i=0;i<im.data.length;i+=4){let k=rand(i);im.data[i]=im.data[i+1]=im.data[i+2]=k>.53?251:5;im.data[i+3]=44*abs(k-.54)}c.putImageData(im,0,0)});
 sprites.pat=g.createPattern(sprites.grit,'repeat');
 sprites.shade=buf(480,90,(c,w,h)=>{for(let i=0;i<14;i++){c.fillStyle='#08031936';c.beginPath();c.ellipse(w*.5,h*.5,237-i*4,44-i*2,0,0,PI*2);c.fill()}});
}
let W=1,H=1,dpi=1,pixels=2080000;
function resize(photo=false){
 let w=innerWidth,h=innerHeight;
 if(typeof Chronicle!=='undefined'&&Chronicle.printSize)[w,h]=Chronicle.printSize(w,h);
 dpi=photo?min(3,sqrt(2920000/(w*h))):min(window.devicePixelRatio||1,sqrt(pixels/(w*h)),2.5);
 W=view.width=Math.round(w*dpi);H=view.height=Math.round(h*dpi);
 g.imageSmoothingQuality=photo?'high':'low'
}
const X=(s,i)=>-14*cos(s/49+i*1.27)-24*cos(s/107+i*.51)+4*sin(s/28+i);
const Y=(s,i)=>.76*sin(s/54+i)+.65*cos(s/31+i*2);
const slope=(fn,z,i)=>.5*(fn(z+1,i)-fn(z-1,i));

// Both views use the same continuous centreline, camera and road coordinates.
let layer;
function ease(v){let x=clamp(v,0,1);return x*x*(3-2*x)}
function scenery(S,hideCar=false){
 if(S.free&&Night.cityFrame(S,hideCar))return;
 if(S.night&&Night.render(S,hideCar))return;
 const k=S.transition;
 if(!k){renderScene(S,hideCar,0);return}
 const change=k.era!==S.era;
 renderScene(S,hideCar,change?ease(k.t/.46):0);
 if(!layer)layer=document.createElement('canvas');
 if(layer.width!==W||layer.height!==H){layer.width=W;layer.height=H}
 const main=g;
 try{
  g=layer.getContext('2d',{alpha:false});
  renderScene({...S,land:lands[k.to],era:k.era,origin:k.origin},hideCar,change?ease((1-k.t)/.46):0);
 }finally{g=main}
 g.globalAlpha=ease(k.t);g.drawImage(layer,0,0);g.globalAlpha=1;
}
function renderScene(S,hideCar,drop){
 if(typeof Tour!=='undefined'&&typeof Night!=='undefined'&&Night.tourFrame(S,hideCar))return;
 const {land:L,era,z,time,tire,speed,steer,braking}=S;
 const plate=backdrop(L,era),historic=era>=3,future=era===2,modern=era===1,wet=L.id==='uk',dark=['no','cn','uk'].includes(plate);
 const desert=L.kind==='acacia'||L.kind==='desert', glowCol=future?'#65ebfd':L.glow;
 let aspect=W/H,narrow=aspect<.95,spin=clamp(speed/170,0,1);
 const idx=0,head=slope(X,z,idx),slopeY=slope(Y,z,idx),base=X(z,idx),alt=Y(z,idx);
 const w0=min(W*(narrow?.51:.263),H*(narrow?.322:.408)),carW=w0*(1-.115*spin);
 const bounce=sin(S.gait*2)*.004*min(1,speed/11);
 const k=S.transition,saddle=k?lerp(+(S.eraBefore===3),+(k.era===3),ease(k.t)):+(era===3);
 const baseY=H*(narrow?.696:.773),h=H*((narrow?.445:.477)+slopeY*.63+.009*spin+saddle*bounce);
 const fl=min(W*.83,H*.865)*(1-.11*spin),scale=carW/2.06,back=fl/scale;
 const height=(baseY-h)/scale, horizon=h;
 // A damped tracking head lags behind steering and anticipates bends.
 const follow=S.follow||0,drift=spin*.035*sin(z/60);
 const look=head+steer*.019+follow*.024+drift,shift=tire*(narrow?.78:.69)+follow*.234+spin*.108*sin(z/47);
 function project(at){
 let d=at-z,sz=fl/max(.5,d+back);
 return {x:W*.5+(X(at,idx)-base-d*look-shift)*sz,y:horizon+(height+alt+slopeY*d-Y(at,idx))*sz,s:sz,z:at};
 }
 let sky=images[plate];
 const hor=({usold:.81,auold:.76,cnold:.75})[plate]||L.hor;
 const focus=({usold:.715,auold:.62,cnold:.56})[plate]||L.focus;
 const skyH=max((max(H*.495,horizon)+.015*H)/hor,W*.345),skyW=max(W*1.09,skyH*(narrow?2.67:2.97)),skyY=horizon-skyH*hor;
 let aim=narrow?focus:.5+(focus-.5)*.16,skyX=clamp(W*.5-skyW*aim-look*min(W*.19,H*.25)-sin(z/133)*W*.026,W-skyW,0);
 g.fillStyle=mix(L.tint,'#090a21',.43);g.fillRect(0,0,W,H);
 if(sky)g.drawImage(sky,skyX,skyY,skyW,skyH+2);
 const floorColor=desert?'#9b6643':dark?'#181837':L.tint;
 g.fillStyle=gradient(g,0,min(h+.073*H,skyY+skyH-.048*H),0,skyY+skyH,floorColor+'00',floorColor,'#221b32');
 g.fillRect(0,min(h+.073*H,skyY+skyH-.048*H),W,H);
 if(historic){g.fillStyle='#dd882a12';g.fillRect(0,0,W,H)}
 if(future){
 g.fillStyle='#26227855';g.fillRect(0,0,W,H);
 for(let j=0;j<9;j++){
 let x=fract(rand(j*2)+time*(j%2?-.016:.023))*W,y=(.17+.24*rand(j*431))*H+sin(j+time)*H*.003,w=W*(.009+rand(j*312)*.018);
 stroke(g,[x,y,x+w,y],j%2?'#6cffff':'#ffacdd',max(1,w*.061));glow(g,x+(j%2?0:w),y,w*.6,w*.17,'#b0fdff',.9);
 }
 }else if(!dark){
 for(let j=0;j<6;j++){
 let x=fract(time*.008+rand(j+743)*.113+.566-look*.1)*W,y=H*(.272+rand(j+221)*.058)+sin(time*1.25+j)*H*.002,w=min(H,W)*(.003+.004*rand(j));
 let dy=w*(.45+.28*sin(time*4+j));stroke(g,[x-w,y-dy,x-w*.36,y-dy*.63,x,y,x+w*.36,y-dy*.63,x+w,y-dy],'#342041c9',max(1,w*.23));
 }
 }
 tide(g,sky,skyX,skyW,hor,h,skyY+skyH-h,time,L,skyX+skyW*focus);
 const start=floor((z-back+1)*.5)*2;
 let points=[];
 for(let a=start;a<=z+418;a+=a>z+180?8:a>z+72?4:2)points.push(project(a));
 const road=historic?gradient(g,0,h,0,H,mix(L.tint,'#cc9e61',.7),'#996e4b','#775038','#5f4231','#533829'):
 gradient(g,0,h,0,H,mix(L.tint,'#65535c',.38),mix('#3c3944',L.tint,.26),'#373644','#2b2835','#21202a');
 const verge=historic?gradient(g,0,h,0,H,desert?'#cca06a':'#958351','#5e492e','#362923'):gradient(g,0,h,0,H,mix(L.tint,'#dea18a',.3),'#664860','#34273d');
 function ribbon(a,b,col,level=0,stop=points.length-1){
 g.beginPath();
 for(let i=0;i<=stop;i++){let p=points[i];g.lineTo(p.x+a*p.s,p.y-level*p.s)}
 for(let i=stop;i>=0;i--){let p=points[i];g.lineTo(p.x+b*p.s,p.y-level*p.s)}
 g.closePath();g.fillStyle=col;g.fill()
 }
 function rail(sd,level,thickness,color){
 g.beginPath();
 for(let p of points)g.lineTo(p.x+sd*p.s*8.53,p.y-level*p.s);
 for(let i=points.length-1;i>=0;i--){let p=points[i];g.lineTo(p.x+sd*p.s*8.53,p.y-(level+thickness)*p.s)}
 g.fillStyle=color;g.fill()
 }
 function band(p,q,a,b,col,v=0,u=v){
 poly(g,[p.x+p.s*a,p.y-p.s*v,q.x+q.s*a,q.y-q.s*v,q.x+q.s*b,q.y-q.s*u,p.x+p.s*b,p.y-p.s*u],col)
 }
 ribbon(-8.67,8.67,verge);ribbon(-5.4,5.4,road);g.save();g.clip();
 // Long pools of coloured skylight on the asphalt.
 g.globalCompositeOperation='lighter';
 const refl=W*.5+clamp((L.id==='us'?skyX+focus*skyW-W*.5:head*W*.24),-.33*W,.33*W);
 glow(g,refl,h,H*.6,H*.68,glowCol,historic?.105:wet?.43:.22);
 glow(g,W*.52,h,H*.86,H*.22,L.glow,.22);
 if(!historic&&(future||wet||dark)){glow(g,W*.23,h+.22*H,H*.16,H*.52,'#328bd4',.36);glow(g,W*.73,h+.25*H,H*.12,H*.65,'#e02684',.29)}
 g.globalCompositeOperation='source-over';
 if(historic){
  for(let x of [-3.4,-1.97,-.71,.71,1.97,3.4]){
   ribbon(x-.24,x+.24,'#49301a42');ribbon(x-.14,x+.1,'#361c132c');ribbon(x+.17,x+.22,'#f6c68426')
  }
 }else for(let x of [-4.18,-2.62,-.8,.8,2.62,4.18])ribbon(x-.235,x+.235,'#130f2519');
 for(let j=0;j<(historic?435:190);j++){
 let n=j,x=rand(n+918)*10.5-5.25,y=fract(rand(j+91)-z/57),p=project(z+y*57-1.8);
 g.fillStyle=historic?(j%3?'#402c1e67':'#ebcf9170'):(j%3?'#17132525':'#ffe6d425');
 if(wet&&j%4===0)g.fillStyle='#d998ff40';
 const xx=p.x+p.s*x,size=(.025+rand(j+8)*.105)*p.s;
 if(historic&&size>2){
  g.beginPath();g.ellipse(xx,p.y,size*.5,size*.154,.18*(rand(j)-.5),0,PI*2);g.fill()
 }else g.fillRect(xx,p.y,size,p.s*.011+1);
 }
 g.translate(0,0);g.fillStyle=sprites.pat;g.fillRect(0,0,W,H);g.restore();
 for(let sd of [-1,1]){
 if(historic){
  ribbon(sd*4.9,sd*5.36,'#b8935340');ribbon(sd*5.73,sd*6.15,'#58452455');
  if(!desert){rail(sd,.31,.086,'#4d3027');rail(sd,.72,.096,'#543321');rail(sd,.816,.019,'#c99a68')}
  continue
 }
 ribbon(sd*4.91,sd*5.025,future?'#7fefff':'#ffe0b8');
 ribbon(sd*5.36,sd*5.63,'#261e35');ribbon(sd*5.45,sd*5.59,modern?'#c0d9e4':'#fba285',.104);
 ribbon(sd*5.59,sd*8.47,desert?'#dda161':'#807080',.13);
 ribbon(sd*5.6,sd*8.47,'#38203a44',.14);
 ribbon(sd*8.39,sd*8.65,'#1d1433',.18);
 if(!desert){rail(sd,.38,.038,'#2d233e');rail(sd,.69,.083,'#211938');rail(sd,.768,.021,future?'#73fcff':'#ffb78a')}
 if(future){ribbon(sd*4.63,sd*4.69,'#e575ff');ribbon(sd*4.38,sd*4.405,'#82bfee')}
 }
 const objects=[];
 for(let j=points.length-1;j>0;j--){
 let p=points[j],q=points[j-1],n=q.z;
 for(let sd of [-1,1]){
 if(historic){
  if(!desert&&n%4===0){
   let x=q.x+sd*8.53*q.s;
   g.fillStyle='#382118';g.fillRect(x-q.s*.079,q.y-.97*q.s,.158*q.s,.99*q.s);
   g.fillStyle='#c59766';g.fillRect(x-q.s*.074,q.y-.976*q.s,.148*q.s,.04*q.s)
  }
  continue
 }
 if(n%10===0)band(p,q,1.68*sd,1.813*sd,wet||dark?'#d5defe':'#ffefd9');
 if(n%4===0){
 band(p,q,5.47*sd,5.6*sd,'#fff5de',.104);
 if(!desert){
 let x=q.x+sd*8.53*q.s;
 g.fillStyle='#201933';g.fillRect(x-q.s*.061,q.y-.77*q.s,.122*q.s,.62*q.s);
 g.fillStyle=future?'#68feff':'#ffc48d';g.fillRect(x-q.s*.052,q.y-.708*q.s,.104*q.s,.079*q.s)
 }
 }
 if(n%8===0){
 const dx=q.x+sd*q.s*5.20,dy=q.y;
 g.fillStyle='#ff9256';g.fillRect(dx-.05*q.s,dy-.027*q.s,.10*q.s,.058*q.s);
 if(p.s>2)glow(g,dx,dy,.23*q.s,.13*q.s,glowCol,.76)
 }
 if(q.z-z<90&&n%4===0){stroke(g,[q.x+sd*q.s*5.65,q.y-q.s*.139,q.x+sd*q.s*8.46,q.y-q.s*.139],'#31243c8c',max(.6,q.s*.025))}
 }
 }
 
 function add(at,side,type,off,size,num=0){if(at>=z-back+1&&at<z+390)objects.push({at,side,type,off,size,num})}
 for(let j=floor((z-back-6)/12);j<=(z+390)/12;j++){
 for(let sd of [-1,1]){
 let a=j*12+(sd===1?3:1)-(j===1?5:0),u=rand(j*33+sd*2+L.i*32),v=rand(j*17+sd+L.i*16);
 const block=abs(floor(a/210))%5;
 if(!historic&&((!desert&&j%3===0&&a>12)||(desert&&modern&&j%7===0)))add(a+4.5,sd,'lamp',5.92,6.65+v*.45);
 let kind=L.kind;
 if(kind==='neon')kind='city';
 if(kind==='autumn')kind='fir';
 if(kind==='desert')kind='palm';
 if(kind==='city'&&j%2===0)continue;
 if((desert&&u<.61)||(block===2&&j%3!==1)||(block===4&&sd===-1&&u<.72))continue;
 if(!(j%3===0&&a>12&&!desert)){
 if(abs(a-34-(sd<0?39:0)-81*Math.round((a-34-(sd<0?39:0))/81))>2.5)add(a,sd,kind,6.83+u*.8,kind==='palm'?6.45+u*2.8:kind==='cherry'?4.5+u*1.4:4.8+u*2,+(v>.5))
 }
 if(modern&&j%10===0&&j>0&&!desert&&!['fr','uk','jp'].includes(L.id))add(a,sd,'turbine',23,18+u*5,0);
 if(future&&j%5===0)add(a,sd,'beacon',10.7,12+u*22,0);
 }
 }
 if(!historic)for(let j=floor((z-80)/190);j<(z+390)/190;j++)add(j*190+82,j%2?-1:1,'sign',7.77,3.2,j);
 if(future||L.id==='jp'||(!historic&&['us','br','au','fr','uk','cn'].includes(plate)))for(let j=floor((z-back)/480);j<(z+390)/480;j++){
 let a=j*480+(future?59:modern?150:235);
 for(let k=0;k<(future?7:3);k++)add(a+k*(future?17:32),1,'arch',0,0,k);
 }
 street(S,z,add);
 objects.sort((a,b)=>b.at-a.at);
 for(let item of objects){
 let {at,side:sd,type,off,size,num}=item,p=project(at),s=p.s,ax=p.x+sd*off*s,ay=p.y-s*.13,sh=size*s;
 if(off&&((ax+sh*1.3<0)||(ax-sh*1.3>W)))continue;
 g.globalAlpha=clamp(1-(at-z-76)/205,0,1);if(g.globalAlpha<=0)continue;
 if(streetItem(item,s,ax,ay,S))continue;
 if(type==='arch'){
 if(L.id==='jp'&&!future)torii(p);
 else drawArch(p,future,modern,num,glowCol);
 }else if(type==='turbine'){
 let m=ay-sh*.68,r=sh*.31;
 poly(g,[ax-sh*.018,ay,ax-sh*.005,m,ax+sh*.005,m,ax+sh*.018,ay],gradient(g,ax-sh*.015,ay,ax+sh*.014,ay,'#fff5ee','#8987ae'));
 g.save();g.translate(ax,m);g.rotate(time*1.15+ax*.0001);
 for(let k=0;k<3;k++){poly(g,[0,0,-r*.065,-r*.3,0,-r,r*.025,-r*.23],k===0?'#f9efeb':'#dcdcec');g.rotate(PI*2/3)}
 circle(g,0,0,r*.052,'#fff4da');g.restore()
 }else if(type==='beacon'){
 let a=sh*.062;
 g.fillStyle='#151837';g.fillRect(ax-a,ay-sh,a*2,sh);
 g.fillStyle='#74599f';g.fillRect(ax-a,ay-sh,a*.62,sh);
 g.fillStyle='#43e6fc';g.fillRect(ax-a,ay-sh,a*.13,sh);
 for(let k=1;k<14;k++)g.fillRect(ax+.16*a,ay-sh*k/14,a*.83,s*.14);
 glow(g,ax,ay-sh,a*2,a*1.8,'#ff337f',.85)
 }
 else if(type==='sign'){let st=num%3===0?L.road:num%3===1?L.city:L.nation;g.drawImage(sign(st,era),ax-sh*.525,ay-sh,sh*1.05,sh)}
 else if(type==='lamp'){
 let im=lamp(era);
 g.save();g.translate(ax,ay);g.scale(sd,1);g.drawImage(im,-sh*.27,-sh,sh*.364,sh);g.restore();
 glow(g,ax-sd*sh*.18,ay+s*.3,sh*.19,sh*.055,glowCol,wet?.37:.18)
 }else{
 const im=type==='acacia'?tree(type,num):images[foliage[type]];
 const width=sh*(type==='palm'?.75:type==='acacia'?1.66:1.49);
 if(!im)continue;
 if(s>8){
 g.save();g.globalAlpha*=.54;
 g.drawImage(sprites.shade,ax-s*.42,ay-.086*s,s*.84,s*.182);
 g.globalAlpha*=.68;
 let dx=ax-sd*1.16*s;
 poly(g,[ax-.11*s,ay,ax+.13*s,ay,dx+.13*s,ay+s*.39,dx-.12*s,ay+s*.43],'#1a102b');
 g.drawImage(sprites.shade,dx-s*.94,ay+s*.204,s*1.88,s*.42);
 g.restore()
 }
 if(type==='palm'){
 let pi=sd>0?1:0;
 let sw=im.width*.5,xx=ax-width*(pi?.596:.39);
 g.drawImage(im,pi*sw,1,sw,im.height-1,xx,ay-sh,width,sh+1)
 }else{g.save();g.translate(ax,ay);g.scale(num?1:-1,1);g.drawImage(im,-width*.5,-sh,width,sh+2);g.restore()}
 }
 }
 g.globalAlpha=1;
 if(wet||L.id==='jp'||L.id==='no'||L.id==='ca')particles(L.id,time,speed);
 const car=images[rides[era].asset];
 if(!car||hideCar||drop>=1)return;
 const P=project(z),cx=P.x+tire*scale;
 if(era===3){
  const step=min(speed/10,1),neck=min(W*.95,H*.44);
  g.save();
  g.translate(W*.5+neck*(.023*sin(S.gait)*step+steer*.038),H+neck*(.072+drop+.022*sin(2*S.gait+.42)*step+.006*sin(time*1.7)));
  g.rotate(.015*sin(S.gait)*step+steer*.057);
  g.drawImage(car,-neck/2,-neck,neck,neck);
  g.restore();return
 }
 const trike=era===4,cw=trike?carW*.78:carW,ch=cw*(trike?.858:future?.582:modern?.576:.526);
 const cy=baseY+drop*H*.54+H*.00145*spin*sin(z*.33)+sin(time*10)*min(1,speed*.03)*H*(trike?.0021:.0009);
 g.save();g.translate(cx,cy);
 if(trike){
  // The rear wheel is a full wheelbase closer to the lens than the front axle.
  g.save();g.globalAlpha=.54;
  g.drawImage(sprites.shade,-cw*.53,-ch*.39,cw*1.06,ch*.44);
  g.globalAlpha=.83;
  for(let side of [-1,1]){
   g.drawImage(sprites.shade,cw*(side*.401-.126),-ch*.287,cw*.252,ch*.105)
  }
  g.drawImage(sprites.shade,-cw*.152,-ch*.066,cw*.304,ch*.116);
  g.restore()
 }else g.drawImage(sprites.shade,-cw*.64,-ch*.14,cw*1.28,ch*.285);
 if(future){
  glow(g,0,0,cw*.76,ch*.25,'#00abff',.7);
  g.translate(0,-ch*(.14+.035*sin(time*2.6)))
 }
 if(!trike){
  g.globalCompositeOperation='lighter';
  for(let sd of [-1,1]){
   let col=future?'#0fe5ff':'#db0023';
   glow(g,cw*.335*sd,0,cw*.28,ch*.13,col,braking?.63:.32);
   glow(g,cw*.36*sd,ch*.245,cw*.18,ch*.6,col,braking?.45:wet?.38:.16)
  }
  g.globalCompositeOperation='source-over'
 }
 g.rotate(steer*(future?.047:trike?.018:.013));
 g.drawImage(car,-cw*.5,-ch,cw,ch);
 g.globalCompositeOperation='lighter';
 for(let sd of [-1,1]){
  if(future)glow(g,sd*cw*.349,-ch*.235,cw*.145,ch*.136,'#19caff',.74+.16*sin(time*4));
  const tx=sd*cw*(trike?.19:.307),ty=-ch*(trike?.46:modern?.495:future?.408:.324);
  glow(g,tx,ty,cw*(trike?.06:.16),ch*.103,trike?'#ffa533':'#ff1e0f',braking?.89:.37);
  if(braking&&!trike)glow(g,tx,ty,cw*.25,ch*.043,'#ff3424',.82)
 }
 g.restore()
}
function particles(id,t,speed){
 let rain=id==='uk';
 for(let j=0;j<(rain?160:40);j++){
 let y=fract(rand(4+j)+t*(rain?.81:.09)*(.6+rand(j*35))+speed*.00014)*H,
 x=fract(rand(j*218+3)-t*(rain?.15:.018)+.024*sin(t+j))*W;
 if(rain)stroke(g,[x,y,x-H*.006,y+H*.034],'#a0c4ee54',1.1);
 else{g.save();g.translate(x,y);g.rotate(j+t*1.4);g.fillStyle=(id==='no'||id==='ca')?'#e6ffff97':id==='jp'?'#ffabcdde':'#ffa32dc2';g.beginPath();g.ellipse(0,0,1.1+H*.0038*rand(j),1+H*.0017,0,0,PI*2);g.fill();g.restore()}
 }
}
function torii({x,y,s}){
 for(let d of [-1,1]){
 let foot=x+d*s*6.48,tip=x+d*s*6.05;
 stroke(g,[foot,y,tip,y-8.6*s],'#64162d',s*.58);
 stroke(g,[foot-s*.1,y,tip-s*.1,y-8.6*s],'#ff5d35',s*.31);
 stroke(g,[foot,y,foot-d*s*.069,y-1.1*s],'#24142d',s*.67);
 glow(g,tip,y-s*6.53,s*1.72,s*1.6,'#ff5834',.6)
 }
 stroke(g,[x-s*7.4,y-s*6.57,x+s*7.4,y-s*6.57],'#d33b2f',.48*s);
 stroke(g,[x-s*8,y-s*8.38,x-s*5,y-s*8,x+s*5,y-s*8,x+s*8,y-s*8.38],'#e74433',.7*s);
 stroke(g,[x-s*8.46,y-s*8.92,x-s*5,y-s*8.4,x+s*5,y-s*8.4,x+s*8.46,y-s*8.92],'#21142c',.48*s);
 g.fillStyle='#291731';g.fillRect(x-.6*s,y-8.06*s,1.2*s,1.56*s);
 circle(g,x,y-s*7.33,.32*s,'#ffba68')
}
function drawArch(p,future,modern,j,col){
 let {x,y,s}=p;
 if(future){
 const a=[x-6.33*s,y,x-6.33*s,y-4.7*s,x-4.73*s,y-6.4*s,x+4.73*s,y-6.4*s,x+6.33*s,y-4.7*s,x+6.33*s,y];
 stroke(g,a,'#171434',s*.56);stroke(g,a,j%2?'#ff66be':'#6defff',s*.155);
 for(let i of [-1,1])glow(g,x+6.33*s*i,y-s*.6,1.65*s,1.6*s,j%2?'#f473c6':'#64e7ff',.66)
 }else if(modern){
 for(let side of [-1,1]){
 const foot=x+side*7.6*s,peak=x+side*4.9*s;
 for(let n=0;n<9;n++){
 let h=10+n*.78;
 stroke(g,[peak+side*(16-h)*.15*s,y-s*h,foot+side*(n+1)*.67*s,y-s*.35],'#cdeaff',s*.049);
 }
 poly(g,[foot-s*.34,y,foot+s*.34,y,peak+.19*s,y-s*17,peak-.19*s,y-s*17],gradient(g,foot,y,peak,y-s*13,'#3f485d','#c6c6d7','#fff1ef'));
 stroke(g,[foot,y,peak,y-s*16.9],'#ffffff',s*.10);
 glow(g,peak,y-s*17,s*.58,s*.58,'#ff5e5e')
 }
 }else{
 for(let sd of [-1,1]){
 let a=x+sd*s*7.97;
 stroke(g,[a,y,a,y-s*12.2],modern?'#46496b':'#4b2c4b',s*.55);
 stroke(g,[a-sd*s*.23,y,a-sd*s*.23,y-s*12.2],col,s*.07);
 for(let k=0;k<7;k++)stroke(g,[a,y-s*(8.4+k*.46),a-sd*s*(1.2+k*.94),y-s*7.67],'#39223d',s*.045);
 glow(g,a,y-12.2*s,.37*s,.38*s,'#f7586f')
 }
 stroke(g,[x-s*8,y-7.64*s,x+s*8,y-7.64*s],'#301e38',s*.52);
 stroke(g,[x-s*8,y-7.53*s,x+s*8,y-7.53*s],col,s*.065)
 }
}
