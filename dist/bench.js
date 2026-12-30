'use strict';
// The window bench. The sitters use the eye and jaw calibration of
// the first coffee. The local frame is 800 units wide. The seat is at 389, ground at 617.
const Bench=(()=>{
 const {cos,sin,sqrt,min,max,hypot,abs,ceil,floor,PI}=Math;
 const width=800,ground=617,base=627,headroom=26,waist=332;
 const offset=[105,11],memo=new Map();
 const clamp=x=>max(0,min(1,x)),mix=(a,b,t)=>a+t*(b-a);
 const ease=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
 const hold=(t,a,b,c,d)=>ease(t,a,b)*ease(t,d,c),pulse=(t,a,b,c)=>hold(t,a,b,b,c);
 const cycle=(t,d)=>(t%d+d)%d;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const shift=(a,v,t)=>[a[0]+v[0]*t,a[1]+v[1]*t,a[2]+v[2]*t];
 const unit=v=>v.map(x=>x/max(.0001,hypot(...v)));
 const lerp=(a,b,t)=>shift(a,sub(b,a),t);
 const circle=(x,y,c,d,w,h)=>sqrt(max(0,1-((x-c)/w)**2-((y-d)/h)**2));
 const noise=i=>{const n=sin(i*61.033+348.79)*38471.4;return n-floor(n)};
 const byte=x=>min(255,max(0,x|0));
 const rgb=(r,g,b,a=255)=>(byte(a)<<24)|(byte(b)<<16)|(byte(g)<<8)|byte(r);
 function blend(p,q,t){
  return rgb(mix(p&255,q&255,t),mix(p>>>8&255,q>>>8&255,t),mix(p>>>16&255,q>>>16&255,t),mix(p>>>24,q>>>24,t))
 }
 const tint=(p,k)=>rgb((p&255)+k,(p>>>8&255)+k,(p>>>16&255)+k,p>>>24);
 function edge(row,y){
  for(let i=2;i<row.length;i+=2)if(y<=row[i])return mix(row[i-1],row[i+1],clamp((y-row[i-2])/(row[i]-row[i-2])));
  return row.at(-1)
 }
 function polygon(c,p){
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath()
 }
 function pen(c,color,size,x,y,a,b,u,v){
  c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(a,b,u,v);c.lineWidth=size;c.stroke()
 }
 function oval(c,x,y,a,b,color,r=0){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,r,0,2*PI);c.fill()
 }
 function grad(c,x,y,u,v,stops){
  const g=c.createLinearGradient(x,y,u,v);
  for(let i=0;i<stops.length;i++)g.addColorStop(i/(stops.length-1),stops[i]);
  return g
 }
 function bitmap(pixels,w,h){
  return buf(w,h,c=>{
   const p=c.createImageData(w,h);new Uint32Array(p.data.buffer).set(pixels);c.putImageData(p,0,0)
  })
 }
 function read(can){return new Uint32Array(can.getContext('2d').getImageData(0,0,can.width,can.height).data.buffer)}
 // Preserve the direction of the original locks. Silver accumulates
 // first at the temples, followed by the beard and the top of the bun.
 const curls=[
  [139,34,173,2,244,1,267,21,258,49,243,45,227,40,222,50,217,53,212,68,206,68,201,57,188,56,182,61,185,77,178,84,171,93,145,97,134,67],
  [417,72,422,44,464,24,507,19,539,30,549,95,526,128,507,139,494,120,490,98,497,90,495,78,485,72,479,73,472,80,464,71,455,63,444,51,435,55,426,69,422,89]
 ];
 // Distinctive clothes keep their original colours in the open neck and
 // skirt. The later visits add knitted outer layers that follow the same
 // shoulder and elbow sockets as the underlying costume.
 const fibres=new Map();
 function weave(j,solo){
  const id=j+(solo?2:0);
  if(fibres.has(id))return fibres.get(id);
  const map=new Uint32Array(256*256),tone=j?(solo?[59,79,82]:[124,60,46]):[76,83,73];
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const i=(y<<8)|x;
   const stitch=sin(1.59534*x+.56*sin(y*1.37))*5.2+2.6*sin(y*1.767);
   const lint=(noise(i+234)-.5)*19.8+(noise(i+193)>.966?14.5:0);
   const u=2.1*sin(.42*x-.084*y)+2.8*cos(.392*y)+3.7*sin(x*.11-.074*y);
   const k=stitch+lint+u;
   map[i]=rgb(tone[0]+k*1.08,tone[1]+k,tone[2]+k*.89)
  }
  fibres.set(id,map);return map
 }
 // Bind-space detail is stable through blinks, small changes of expression
 // and head turns. Preserve the catchlights. Soften the jaw, deepen the
 // undersides of the eyes and allow the neck skin to fold.
 function portrait(c,j,f){
  c.save();
  c.globalAlpha=.281+.31*f;
  const hollows=j?[[441,81,11,4,-.29],[453,104,6,13,-.62],[463,116,11,5,-.43],[472,138,14,5,.42]]:
   [[238,70,9,3,.22],[221,87,8,13,.52],[227,103,11,5,.32],[203,123,12,5,-.27]];
  for(const [x,y,w,h,a] of hollows){
   c.save();c.translate(x,y);c.rotate(a);c.scale(w,h);
   const shade=c.createRadialGradient(0,0,0,0,0,1.6);
   shade.addColorStop(0,'#5d2a228e');shade.addColorStop(1,'#69271800');
   oval(c,0,0,1.62,1.62,shade);c.restore()
  }
  const lines=j?[[440,74,434,75,425,79],[450,76,461,74,468,70],[447,79,456,83,464,81],
   [433,84,443,88,452,79],[438,88,445,87,452,82],[440,90,449,94,454,102],[445,95,455,103,456,112],
   [449,105,451,115,456,118],[447,111,443,116,441,118],[459,92,463,98,466,108],
   [429,62,434,57,441,56],[426,67,434,60,442,60],[457,115,468,118,475,114],
   [463,119,480,125,482,132],[456,126,469,134,484,135],[461,131,470,139,487,141],[467,144,487,153,496,151]]:
   [[242,72,236,73,230,70],[242,76,235,76,229,73],[233,67,227,65,219,62],[232,68,227,68,218,67],
   [232,71,225,75,216,77],[241,85,232,85,227,96],[237,83,230,84,223,97],[229,92,227,100,224,105],
   [242,98,234,99,234,109],[233,55,240,53,248,59],[230,48,237,45,251,52],
   [204,95,207,107,210,109],[192,102,204,115,220,114],[185,111,199,122,215,120],
   [166,126,179,130,193,128],[158,132,168,136,189,135]];
  for(let i=0;i<lines.length;i++){
   const [x,y,a,b,u,v]=lines[i];
   pen(c,'#eec19778',.93,x,y+.88,a,b+1.3,u,v+1);
   pen(c,'#50241e85',.67+.29*noise(i*11),x,y,a,b,u,v)
  }
  for(let k=0;k<91;k++){
   const a=noise(k*7+14)*6.283,w=noise(k+65);
   const x=(j?460:218)+w*14*cos(a),y=(j?88:80)+w*16*sin(a);
   oval(c,x,y,.34+noise(k+5)*.67,.27+noise(k+26)*.43,k%5?'#85503668':'#ecc59964')
  }
  c.restore()
 }
 // Coordinates are on the two body meshes. Neck, collar and folded rib
 // travel through the same shoulder and chin weights as the sitter.
 function collar(c,j,solo){
  c.save();c.lineJoin='round';c.lineCap='round';
  const seam=(color,w,x,y,a,b,u,v)=>pen(c,color,w,x,y,a,b,u,v);
  if(j){
   // Piping down the inside of the two knitted facings. Keep the
   // original chain visible in the open neck.
   const pale=solo?'#b6c0b3':'#f4b389';
   for(const d of [0,1]){
    const edge=d?[503,132,496,171,512,244]:[451,139,461,170,456,235];
    const [x,y,a,b,u,v]=edge,off=d?1:-1;
    seam('#411a1661',4.9,x-off,y+3,a-off,b,u-off,v);
    seam(pale+'48',1.6,x,y,a,b,u,v);
    seam('#2912154f',1.2,x+off*4,y,a+off*4,b,u+off*4,v);
    seam(pale+'32',1.04,x+off*5,y,a+off*5,b,u+off*5,v)
   }
   // Narrow gathered yoke, sewn into the marigold print.
   seam('#50241c72',2.8,460,196,479,217,506,201);
   seam('#e4a338',2.3,460,197,480,218,506,202);
   seam('#ffe69a9d',.86,461,197,480,216.8,505,202);
   seam('#6d321951',1.24,484,209,487,225,481,248);
   seam('#fdd99c63',.86,486,210,490,225,484,248)
  }else{
   // The shirt folds back at the collar stand. A few millimetres of
   // cast shadow separate each crease from the linen underneath.
   c.fillStyle=grad(c,158,178,191,179,['#ae9282','#f5e6d8','#d3bbaf','#b89889']);
   c.beginPath();c.moveTo(151,148);c.quadraticCurveTo(163,147,178,169);
   c.quadraticCurveTo(188,151,199,140);c.lineTo(207,137);
   c.quadraticCurveTo(182,184,168,212);c.lineTo(159,200);c.closePath();c.fill();
   seam('#71534398',1.74,179,166,174,181,169,206);
   seam('#fff8e1c4',1,180,167,176,181,171,205);
   for(let k=0;k<2;k++){
    const x=178-k*5.4,y=175+k*20;
    oval(c,x+.52,y+1.31,2.4,2.8,'#5f3f3096',.08);
    oval(c,x,y,2.03,2.27,'#ebdec4',.08);
    oval(c,x+.04,y+.29,.69,.63,'#b99c88')
   }
   c.fillStyle=grad(c,206,120,206,161,['#dac6b9','#fff0de','#b59a8c']);
   c.beginPath();c.moveTo(213,122);c.quadraticCurveTo(212,133,204,151);
   c.quadraticCurveTo(199,143,194,141);c.quadraticCurveTo(201,122,213,122);c.fill();
   seam('#8b625973',1.3,195,141,200,144,204,151);
   seam('#fff8ea8a',1.1,213,123,205,125,195,140);
   c.fillStyle=grad(c,139,133,178,126,['#beab9c','#f4eadf','#e9dacf','#cdb1a2','#e9d6be']);
   c.beginPath();c.moveTo(138,104);c.quadraticCurveTo(143,98,150,94);
   c.quadraticCurveTo(157,110,174,138);c.quadraticCurveTo(163,137,153,157);
   c.quadraticCurveTo(143,137,138,104);c.fill();
   seam('#714a3987',2.25,153,157,162,136,174,138);
   seam('#fff6e6bf',1.39,154,153,161,136,172,136);
   seam('#fff3dba4',1,144,118,146,135,153,153);
   seam('#88665670',1.1,152,103,165,131,178,151);
   // Rolled knit on either side of the linen. Close the placket
   // continuously where the two sides meet above the top button.
   for(let d=0;d<2;d++){
    const [x,y,a,b,u,v]=d?[218,120,201,167,165,215]:[134,101,143,156,165,215],side=d?1:-1;
    seam('#3019155c',2.9,x-side,y+1,a-side,b,u-side,v);
    seam('#cbbba66b',2,x,y,a,b,u,v);
    seam('#1c181b77',1.25,x+side*6.3,y,a+side*6.3,b,u+side*6.3,v);
    seam('#ebe0c234',.94,x+side*7.53,y,a+side*7.53,b,u+side*7.53,v)
   }
   seam('#241e1972',1.31,165,214,154,252,147,292);
   seam('#bcae8e8d',1.23,166,216,155,253,148,291)
  }
  c.restore()
 }
 function wool(layer,j,solo,raw){
  const map=weave(j,solo);
  for(let y=99;y<327;y++)for(let x=j?425:19;x<(j?605:232);x++){
   const i=x+y*base,a=layer[i]>>>24;if(!a)continue;
   let p=layer[i];
   const h=y-(j?125:93),u=x-(j?495:154);
   // The two folded lapels leave a window onto the neckline.
   let seam,amount;
   if(j){
    const inner=502+.0021*(y-167)**2+1.26*sin(y*.058);
    const outer=457-.00141*(y-199)**2+1.5*sin(y*.066);
    seam=max(x-inner,outer-x);
    amount=ease(h,1,10)*ease(seam,-1.8,1.9)*ease(y,317,302);
    if(y>192&&x>442&&x<540){
     const line=208.4-.015*(x-485)**2+.108*(x-497);
     const fold=4*sin(y*.068)+1.8*sin(x*.071);
     // Stay on the floral cloth as it turns underneath her far arm.
     const tex=raw[(530+floor(.38*abs(x-458)+fold*.62)) + base*(324+floor(.83*(y-190)+fold))];
     const light=7*cos((x-.122*y)*.22)-27-34*ease(y,216,273)+26*ease(y,269,303);
     p=blend(p,tint(tex,light),ease(y,line-1.4,line+1.4)*ease(y,308,281));
     layer[i]=(p&0xffffff)|(a<<24)
    }
   }else{
    const outer=134+.153*(y-100)+.00104*(y-100)**2;
    const inner=218-.383*(y-120)-.00187*(y-120)**2;
    seam=max(x-inner,outer-x);
    amount=ease(h,2,8)*ease(seam,-1.4,1.6)*ease(y,309,300);
    if(y<126&&x>178)amount*=ease(y,115,122)
   }
   if(!amount)continue;
   const fall=.096*u+sin(h*.044);
   const roll=8*cos(fall)+13*sin(.044*h+.039*u)+6*cos(.17*h-.029*u)+3.6*sin(.27*h-.043*u);
   const selvage=j?seam:y<=214?seam:abs(x-165+.218*(y-214));
   const binding=1-ease(selvage,6,10);
   const shade=roll+binding*(12+5*sin(selvage*2.2))+10*ease(h,48,4)-16*ease(h,89,154)
    +12*sin(u*.06+h*.019)+8*ease(u,-28,52)-9*ease(h,186,205)
    -15*ease(h,12,0)-10*ease(y,251,297);
   const tex=map[((y&255)<<8)|(floor(x+3*sin(.04*h))&255)];
   const coat=tint(tex,shade);
   const aa=clamp(amount),p0=blend(p,coat,aa);
   layer[i]=(p0&0xffffff)|(a<<24)
  }
  const a=bitmap(layer,base,waist),c=a.getContext('2d');
  c.globalCompositeOperation='source-atop';
  collar(c,j,solo);
  if(!j){
   for(let i=0;i<4;i++){
    const x=166-5.06*i,y=221+22.9*i;
    oval(c,x-4,y+1,3.1,3.86,'#201e20ad',.11);
    oval(c,x-4,y,2.7,3.1,'#805137',.11);
    oval(c,x-4.26,y-.84,1.23,.73,'#ffe8c6b5')
   }
  }
  layer.set(read(a))
 }
 function clasp(c,arm){
   // An enamel swallow travels on her near shoulder. The clasp
   // rests on a different layer of wool as her elbow rolls.
   const p=lerp(arm.S,arm.E,.232);
   c.save();c.translate(p[0]-9,p[1]);c.rotate(-.31+.13*Math.atan2(arm.E[0]-arm.S[0],arm.E[1]-arm.S[1]));
   for(const [tone,dy] of [['#411e19',1.3],['#d4a355',0],['#ffe599',-.52]]){
    c.beginPath();c.moveTo(-8,-3+dy);c.quadraticCurveTo(-3,-3+dy,0,dy);
    c.quadraticCurveTo(5,-5+dy,9,-4+dy);c.lineTo(4,-1+dy);c.lineTo(.6,3+dy);
    c.lineTo(-2,5+dy);c.lineTo(-1,2+dy);c.closePath();c.fillStyle=tone;c.fill()
   }
   c.restore()
 }
 function mature(layer,j,age){
  const c=buf(base,waist,q=>{q.fillStyle='#fff';polygon(q,curls[j]);q.fill()});
  const mask=read(c),factor=clamp((age-49)/34);
  const x0=j?411:128,x1=j?553:271;
  for(let y=1;y<154;y++)for(let x=x0;x<x1;x++){
   const i=x+base*y,p=layer[i],alpha=p>>>24;if(!alpha)continue;
   const r=p&255,g=p>>>8&255,b=p>>>16&255,l=.32*r+.55*g+.13*b;
   let hair=(mask[i]>>>24)*4;
   for(const d of [-3,-1,1,3])hair+=(mask[i+d]>>>24)+(mask[i+d*base]>>>24);
   hair/=255*12;
   if(j)hair*=1-ease(y,93,132)*ease(x,533,497)*ease(r-g,28,57);
   const beard=j?0:max(circle(x,y,214,94,18,14),circle(x,y,229,108,16,7),circle(x,y,208,77,9,21));
   const temple=j?circle(x,y,463,64,19,32):circle(x,y,205,57,21,21);
   const seed=noise(i+79*j);
   if(hair||beard){
    const scatter=(seed-.5)*11;
    const thread=j?sin(y*1.68-.65*x+sin(.075*x)*6.4):sin(y*1.87+.72*x+sin(.089*x)*4.37);
    const warm=46+.78*l+53*factor+scatter+6*thread+11*temple;
    const edge=j?ease(x,455,503):ease(x,221,161);
    const amount=clamp((.31+.47*factor+.22*temple+.21*edge)*hair+.48*beard*ease(l,173,105));
    const silver=rgb(warm+9,warm+4,warm-4,alpha);
    layer[i]=blend(p,silver,amount)
   }else if(y>46&&y<129){
    const cheek=j?circle(x,y,452,94,26,22):circle(x,y,222,81,25,19);
    let k=factor*cheek*((seed-.63)*15-7.2);
    if(seed>.97)k-=20*factor*cheek;
    layer[i]=tint(p,k)
   }
  }
  const art=bitmap(layer,base,waist),q=art.getContext('2d');
  q.lineCap='round';q.globalCompositeOperation='source-atop';
  q.save();polygon(q,curls[j]);q.clip();
  const tufts=j?[
    [442,49,463,73,486,73],[449,50,492,52,503,28],[479,34,519,32,522,56],
    [491,67,524,68,529,85],[499,91,505,107,530,89],[495,111,526,114,515,86]
   ]:[[146,65,124,38,196,8],[162,30,202,5,223,36],[214,39,237,9,256,37],
      [157,46,191,29,210,31],[141,59,155,71,175,47],[147,83,167,91,177,64],[182,49,199,36,210,64]];
  for(const [n,[x,y,a,b,u,v]] of tufts.entries())for(let i=0;i<27;i++){
   const d=(noise(i*19+n)-.5)*22,p=noise(i*31+8*n);
   q.globalAlpha=(.11+.33*p)*(.55+.45*factor);
   pen(q,p>.26?'#fffbe9':'#3c302a',.21+.48*p,x+d*.94,y+d,a+sin(i)*3,b+d,u+3*cos(i)+d*.37,v+d*.67)
  }
  q.restore();
  q.globalAlpha=.56+.38*factor;
  const marks=j?[[449,74,456,70,459,68],[449,76,455,75,461,73],[448,79,455,79,459,78],
    [438,82,445,84,449,80],[445,101,449,101,453,110],[429,64,434,58,439,58],[432,66,436,61,440,60],[464,107,470,114,475,115]]:
   [[235,67,229,65,223,65],[233,69,226,70,221,69],[234,70,228,72,224,73],
    [241,72,238,74,232,73],[239,84,233,85,230,95],[247,55,242,51,233,50],[246,51,242,48,235,47],[191,86,191,96,201,106]];
  for(const [x,y,a,b,u,v] of marks){
   pen(q,'#793a2b79',.74,x,y,a,b,u,v);pen(q,'#f4cc9a6c',.61,x,y+.78,a,b+.68,u,v+.84)
  }
  portrait(q,j,factor);
  q.globalCompositeOperation='source-over';layer.set(read(art))
 }
 // A soft resting expression for the solitary visit. Retone the lip
 // surface in bind space so the jaw can move under it while she looks down.
 function quiet(layer){
  const src=layer.slice();
  const pick=(x,y)=>src[Math.round(x)+base*Math.round(y)];
  const c=cos(-.45),s=sin(-.45);
  for(let y=88;y<124;y++)for(let x=420;x<=461;x++){
   const i=base*y+x,p=src[i];if(!p)continue;
   const u=(x-439)*c+(y-105)*s,d=(y-105)*c-(x-439)*s;
   if(u<-11||u>17||abs(d)>12)continue;
   const above=pick(439+c*u+s*10,105+s*u-c*10),below=pick(439+c*u-s*11,105+s*u+c*11);
   const tissue=blend(above,below,ease(d,-14,13));
   const shade=3.4*(noise(i)-.5)-4.3*circle(u,d,9,0,14,7);
   const w=ease(u,-11,-8)*ease(u,16,11)*ease(abs(d),12,6);
   layer[i]=blend(p,tint(tissue,shade),w)
  }
  const temp=bitmap(layer,base,waist),q=temp.getContext('2d');
  q.save();q.translate(438,106);q.rotate(-.19);q.lineCap='round';
  q.globalCompositeOperation='source-atop';
  pen(q,'#993f327d',4.89,-7,-.71,-4,-3.2,9,.19);
  pen(q,'#d5786099',3.41,-7,1.82,-4,3.63,7,.91);
  pen(q,'#6f2f24',1.28,-7,0,-2,1,9,-.36);
  pen(q,'#efab919d',.77,-6,1.82,-4,2.68,.9,2.16);
  pen(q,'#7d3e2e7e',.94,9,-.51,11,.54,11.5,3.2);
  q.restore();layer.set(read(temp))
 }
 // The table and chairs do not travel with them. Extend the linen,
 // marigold print and trouser folds through their former occlusion.
 const profiles=[
  [111,235,117,224,125,222,138,225,160,228,178,226,197,222,223,212,249,195,275,180,303,175,330,170],
  [126,461,136,459,142,444,151,438,173,439,191,447,214,452,240,456,276,449,305,437,330,425],
  [138,543,148,549,162,551,182,554,204,552,225,557,251,562,274,575,297,594,315,599,329,601]
 ];
 function tailor(S,j){
  const layer=S.matte.slice(),source=S.raw;
  const pick=(x,y)=>source[floor(x)+base*floor(y)];
  for(let y=0;y<waist;y++)for(let x=0;x<base;x++){
   const i=x+y*base;
   if(j?x<313:x>=313){layer[i]=0;continue}
   if(j){
    if(y<126||x<518&&y<140)continue;
    const lo=edge(profiles[1],y),hi=edge(profiles[2],y);
    if(x<lo-.5||x>hi+.5){layer[i]=0;continue}
    if(y>=145&&y<227&&x>=533){
     const inner=529+.28*(y-160),d=x-inner;
     const cloth=pick(522+floor((x-530)*.81),333+floor((y-154)*.59));
     const r=160+.49*(x-535)-.097*(y-172)**2+7*sin(x*.72);
     const skin=rgb(max(114,r),max(57,r-73),max(25,r-116));
     const sample=blend(skin,tint(cloth,-22),ease(y,166,211));
     layer[i]=blend(layer[i],sample,ease(x,534,546)*ease(y,145,172))
    }
    if(y>=211){
     const src=pick(521+.48*(x-451),336+.52*(y-211)+6*sin(x*.13));
     const shade=11*cos((x-y*.22)*.112)-28-31*ease(y,221,264)*ease(y,310,284)+13*ease(x,526,585);
     const fabric=tint(src,shade);
     const w=max(ease(y,217,251),ease(y,213,234)*ease(x,496,469));
     layer[i]=blend(layer[i],fabric,layer[i]?w:1)
    }
    if(y>=140&&y<207&&x<458){
     const v=pick(511+floor((x-438)*.54),167+.22*(y-155));
     layer[i]=blend(layer[i],tint(v,-12),ease(x,458,448)*ease(y,141,159))
    }
    if(layer[i])layer[i]=(floor((layer[i]>>>24)*clamp(min(x-lo,hi-x)+.5))<<24)|(layer[i]&0xffffff)
   }else{
    if(y<111)continue;
    const hi=edge(profiles[0],y);
    if(x>hi+.5){layer[i]=0;continue}
    if(y>=138&&x>149){
     const neck=205-.55*(y-139),collar=pick(229+.31*(x-181),179+.53*(y-139));
     const linen=pick(70+.72*(x-150),244+.28*(y-150));
     let coat=tint(blend(collar,linen,ease(y,161,190)),8*cos(.2*x+.1*y)-8);
     if(y<184){
      const color=tint(pick(181+.3*(x-174),129+.47*(y-136)),-9);
      coat=blend(coat,color,ease(x,151+.66*(y-137),155+.66*(y-137))*ease(x,neck+3,neck-1))
     }
     const strength=ease(x,149,157)*ease(y,133,149);
     layer[i]=blend(layer[i],coat,layer[i]?strength:1)
    }
    if(y>238&&y<301&&x>105&&x<=hi){
     const fold=tint(pick(96+(x-111)*.66,247+floor((y-245)*.65)),.20*(135-x));
     layer[i]=blend(layer[i],fold,ease(y,236,261)*ease(x,119,151))
    }
    if(y>299&&x>145)layer[i]=0;
    if(layer[i])layer[i]=(floor((layer[i]>>>24)*clamp(hi-x+.5))<<24)|(layer[i]&0xffffff)
   }
   if(y>291){
    const f=clamp((314-y)/22);
    layer[i]=((f*(layer[i]>>>24))<<24)|(layer[i]&0xffffff)
   }
  }
  return layer
 }
 const legs=[
  [42,312,62,294,98,290,139,294,178,302,199,316,229,324,266,334,281,347,288,363,284,386,274,407,250,451,261,496,246,499,253,518,268,543,280,556,321,591,323,616,227,618,218,607,222,581,227,563,223,544,213,524,200,492,181,524,167,519,164,538,203,569,203,584,181,594,93,569,98,538,122,519,136,490,165,449,184,417,157,384,61,388,54,362],
  [390,383,412,344,431,314,449,300,471,295,522,291,568,282,591,288,604,319,604,375,590,392,557,398,565,445,577,511,586,582,505,580,500,615,454,619,455,583,449,547,428,558,410,538,401,565,367,581,316,583,326,558,345,537,379,483,382,444,391,414]
 ];
 // Clip the ankles where the wicker rails used to cross them. Every
 // point is in the same texture space as the seated legs.
 const rearAnkle=[490,134,499,128,504,127,514,123,528,116,531,107,541,98,547,95,557,95,568,107,577,133,587,163];
 const nextAnkle=[491,262,500,257,505,248,513,247,521,250,528,254,542,261,552,266,559,269,564,274,567,280,576,290,584,298];
 const instep=[535,220,544,223,557,227,563,228,568,228,579,225,589,222];
 const ankle=[490,372,500,369,506,366,518,359,527,354,536,350,549,339];
 const hem=[489,565,498,567,505,569,521,572,541,574];
 function anatomy(j,x,y){
  if(y<490)return 1;
  const side=(array,d)=>clamp(.5+d*(x-edge(array,y)));
  if(j){
   if(x>560&&y<=541)return side(hem,-1);
   if(x<380&&y<549)return side(ankle,1);
   if(x>=404&&x<445&&y>535){
    const low=max(536,552-.05*(x-439)**2);
    return clamp(low+.5-y)
   }
  }else{
   if(x<=165&&y<587)return side(rearAnkle,1);
   if(x>=213){
    if(y>535&&y<589&&x<244)return side(instep,1);
    if(y<584&&x>=242)return side(nextAnkle,-1)
   }
  }
  return 1
 }
 // A thin change in colour across the calves is sampled once per visit.
 // Pores and veins stay anchored to the back of the knee on a new date.
 function skinwear(c,j,age){
  const f=ease(age,56,91);
  c.save();c.globalCompositeOperation='source-atop';
  const calves=j?[
   [427,321,448,309,484,299,505,321,508,356,493,387,483,418,482,468,482,506,453,505,443,473,428,441,405,490,373,486,390,440,406,384,413,346],
   [370,485,400,490,407,509,386,538,374,552,341,537],
   [456,532,483,525,499,586,454,596]
  ]:[[125,503,154,513,151,531,158,540,143,550,111,536],[217,522,238,501,252,517,273,563,253,576,225,552]];
  for(const [side,p] of calves.entries()){
   c.save();polygon(c,p);c.clip();
   const X=p.filter((_,i)=>!(i&1)),Y=p.filter((_,i)=>i&1);
   const x=min(...X),y=min(...Y),w=max(...X)-x,h=max(...Y)-y;
   c.fillStyle=j?'#73535a':'#633b32';c.globalAlpha=.13+.16*f;c.fillRect(x,y,w,h);
   c.globalAlpha=.19+.49*f;
   for(let i=0;i<w*h*.015;i++){
    const seed=side*73+i*19+j;
    oval(c,x+w*noise(seed),y+h*noise(seed+60),.43+.77*noise(seed+9),.54+noise(seed+62),i%6===4?'#ffe1ae4a':'#63341f35',i)
   }
   c.restore()
  }
  if(j){
   c.globalAlpha=.06+.13*f;
   // Compression at the knee and the shadows where the calf turns
   // away. Keep the edges soft even on the fullest camera crop.
   for(const [x,y,a,b,u,v] of [[432,329,443,322,452,329],[426,335,440,328,453,332],
     [464,360,476,350,493,361],[462,356,475,346,489,354],[398,430,414,421,417,398],
     [418,395,420,389,426,387],[457,403,463,408,458,433],[456,431,459,452,453,471],
     [441,379,444,373,451,367],[386,498,381,509,367,530],[472,539,471,559,479,578]]){
    pen(c,'#571c28af',1.84,x,y,a,b,u,v);
    pen(c,'#edb17e5f',.92,x,y+1.2,a,b+1.1,u,v+1)
   }
  }
  c.restore()
 }
 function seatedLegs(S,j){
  const shape=buf(base,base,c=>{polygon(c,legs[j]);c.fill()});
  const mask=read(shape),src=S.raw;
  const sample=(x,y)=>src[base*floor(y)+floor(x)];
  for(let y=280;y<=619;y++)for(let x=0;x<base;x++){
   const k=x+y*base,a=(mask[k]>>>24)*anatomy(j,x,y);
   if(!a){mask[k]=0;continue}
   let p=src[k];
   if(!j){
    if(x>149&&y<366){
     const angle=.16*(x-157),edge=329+angle;
     const fabric=sample(125+.37*(x-149),337+.61*(y-302));
     const shade=9-15*ease(x,195,245)-47*ease(downhill(y,x),.81,1.16)*ease(x,198,238)+3*sin(x*.13-.07*y);
     const weight=1-ease(y,edge,edge+16);
     p=blend(p,tint(fabric,shade),weight*ease(x,149,168)*ease(x,275,242))
    }
    if(y>=502&&y<=586&&x>=97&&x<=134){
     const heel=538+(x-123)*.62,shoe=y-heel;
     const fabric=sample(139+floor((x-125)*.67),552+max(0,shoe)*.66);
     const skin=sample(135+floor((x-123)*.19),512+(y-515)*.53);
     const lane=blend(tint(skin,-21+5*sin(y*.61+x*.11)),tint(fabric,-18),ease(shoe,-.94,1));
     p=blend(p,lane,ease(x,100,111)*ease(x,134,122))
    }
   }else{
    if(y>=286&&y<=328&&x<489){
     const skin=sample(457+.27*(x-435),318+.68*(y-300));
     p=blend(p,skin,(1-ease(y,317,327))*ease(x,470,447))
    }
   }
   mask[k]=(p&0xffffff)|(floor(a*(p>>>24)/255)<<24)
  }
  // A little more space between crossed ankles on a shared seat.
  // Rotate both calves from their knees so the heel can plant behind
  // the other shoe without either figure sliding on the bench.
  return bitmap(mask,base,base)
 }
 function fitLegs(src,j,age){
  const garment=buf(base,base,c=>{c.drawImage(src,0,0);skinwear(c,j,age)});
  return buf(base,base,c=>{
   c.drawImage(garment,0,0,base,411,0,0,base,411);
   for(let y=410;y<base;y++){
    const a=ease(y,410,556);
    if(j){
     c.drawImage(garment,0,y,437,1,29*a,y,437,1);
     c.drawImage(garment,437,y,base-437,1,437+29*a,y,base-437-29*a,1)
    }else{
     const easeIn=ease(y,524,560);
     const shift=-34*a;
     c.drawImage(garment,0,y,209,1,shift+10*easeIn,y,209-11*easeIn,1);
     c.drawImage(garment,209,y,base-209,1,shift+209+2*easeIn,y,base-209-18*easeIn,1)
    }
   }
  })
 }
 function downhill(y,x){return (y-291-.19*(x-190))/42}
 // Cedar planks darken under the arm rests. The small brass swallow
 // plaque records a gift in the visitor's own branch of the history.
 function cedar(c,x,y,w,h,seed){
  const tint=seed*3.4;
  c.save();c.beginPath();c.roundRect(x,y,w,h,5);c.clip();
  c.fillStyle=grad(c,x,y,x,y+h,['#f3b16c','#b06a3b','#7e442a','#934f30','#532f25']);c.fill();
  for(let i=0;i<95;i++){
   const u=x+w*(noise(i+seed)-.15),v=y+h*noise(i+102.17+seed),r=noise(i*1.19+seed);
   pen(c,r>.48?'#f2ce9954':'#2a130c50',.23+r*.69,u,v,u+95,v+5*sin(i+tint),u+43+264*r,v+.72*cos(i))
  }
  for(let i=0;i<3;i++){
   const u=x+w*(.13+.32*i)+35*noise(tint+i),v=y+11+18*noise(i*seed);
   for(let j=0;j<6;j++){c.strokeStyle='#30190d48';c.lineWidth=.44;c.beginPath();c.ellipse(u,v,2+j*2.13,.6+j*.68,.07,0,2*PI);c.stroke()}
  }
  c.restore();
  for(const u of [x+23,x+w-23]){
   oval(c,u,y+h*.49,3.7,3.7,'#45291c');oval(c,u-.7,y+h*.48,2.7,2.9,'#6c6450');oval(c,u-1.5,y+h*.42,.94,.91,'#ece1b2')
  }
 }
 function wood(c,plaque){
  c.save();c.lineCap='round';
  for(const j of [0,1]){
   c.save();c.translate(j?width:0,0);if(j)c.scale(-1,1);
   const metals=['#131919','#494334','#242620','#0d1516','#444232'];
   c.fillStyle=grad(c,52,0,105,0,metals);
   c.beginPath();c.moveTo(47,213);c.quadraticCurveTo(86,328,77,422);
   c.quadraticCurveTo(80,489,50,599);c.lineTo(79,599);
   c.quadraticCurveTo(103,486,93,376);c.lineTo(73,211);c.fill();
   pen(c,'#897454',2.04,53,213,80,323,77,395);
   pen(c,'#252823',19.1,100,411,115,467,155,566);
   pen(c,'#94734b',1.61,108,413,123,466,161,568);
   oval(c,152,565,18,4,'#151613');
   oval(c,64,602,22,6,'#181a17');oval(c,64,599,18,4,'#484233');
   c.restore()
  }
  for(let j=0;j<4;j++)cedar(c,28+j*1.2,198+j*43,744-j*2.4,38,7+j);
  c.fillStyle=grad(c,0,351,0,406,['#6a3926','#bc7941','#855338']);c.beginPath();c.moveTo(50,363);c.lineTo(750,363);c.lineTo(780,400);c.lineTo(20,400);c.fill();
  for(let n=0;n<3;n++)pen(c,'#3d2017',2,38-n*9,373+n*11,342,374+n*11,762+9*n,373+n*11);
  cedar(c,19,395,762,26,13);
  pen(c,'#251f17',6,32,423,419,426,765,423);
  if(plaque){
   c.fillStyle=grad(c,77,210,77,229,['#eed5a0','#ad7533','#74451b']);
   c.beginPath();c.roundRect(63,206,81,22,4);c.fill();
   c.strokeStyle='#60391f';c.lineWidth=.74;c.strokeRect(66,209,75,16);
   c.fillStyle='#352114';c.font='bold 10px Georgia';c.textAlign='center';c.fillText(String(plaque).slice(0,4),119,220.7);
   pen(c,'#522d18',1.91,72,215,84,213,85,221);pen(c,'#522d18',1.91,85,221,90,212,99,214)
  }
  c.restore()
 }
 // Their spines articulate from fixed seats. Each gaze leads the reach
 // and briefly leaves the hands before the corresponding chin lifts.
 // The first reunion has one sound cue. The rest of a long visit has
 // quieter exchanges. Evaluate the current turn directly from the visit
 // clock. Looking away and returning produces the same elbows and gaze.
 function afternoon(t,h,solo){
  const unit=30,age=t-23.7,n=floor(age/unit),seed=n*29+(h.year||2071)*101;
  const u=age-unit*n-1-4.4*noise(seed+1);
  const talk=!solo&&noise(seed+2)>.24,first=noise(seed+4)<.54?0:1;
  const duration=2.61+3.3*noise(seed+5);
  const answer=duration+.62+.92*noise(seed+8);
  const reply=answer+1.9+3.1*noise(seed+3);
  const share=!solo&&n%4===2;
  const end=share?10.7+4.7*noise(seed+15):0;
  const holdHand=share?hold(u,3.76,4.38,end,end+.88):0;
  const subjects=['arrival','wind','clearing','homecoming','night-lights'];
  // A road preview can quantise its clock. A portrait may be held
  // through the next district event. Sample both at the acting time.
  const actions=h.elapsed===t?h.action:
   h.action&&typeof Almanac!=='undefined'?Almanac.living(h,t).action:null;
  const action=actions?.find(event=>subjects.includes(event.key));
  const turns=[0,1].map(j=>{
   const leader=first===j;
   const say=talk?(leader?hold(u,0,.43,duration-.51,duration):hold(u,answer,answer+.45,reply-.51,reply)):0;
   const listenAt=leader?reply:duration;
   const nod=talk?pulse(u,listenAt-.67,listenAt,listenAt+.71):0;
   const emphasis=leader?1.42:answer+.77;
   let gaze=solo?0:share?hold(u,j?.9:.1,j?2.32:1.29,j?4.36:3,j?5.22:4.15):
    .49*hold(u,14+j,15.33+j,16+2*j,17.84+2*j);
   let towards=0;
   if(action){
    // A short shared glance at the passing boat or the falling leaves.
    // Seed who notices first, then let the partner follow a beat later.
    // An event can cross a turn boundary on a later district cycle.
    const observer=noise(Math.round(t-action.elapsed)+(h.year||2071)*101+16)<.5?0:1;
    const at=action.elapsed-(j===observer?.62:1.36);
    const turn=hold(at,0,.69,2.7,3.5);
    towards=(action.key==='wind'?.41:-.51)*turn;
    gaze=max(gaze,.24*turn)
   }
   const offer=share||!talk?0:hold(u,emphasis-.89,emphasis,emphasis+.86,emphasis+2.29);
   return {say,nod,gaze,towards,offer}
  });
  return {turns,offer:share?hold(u,.16,2.54,end+1.8,end+4.2):0,
   meet:share?hold(u,1.93,4.04,end+.33,end+2.39):0,hands:holdHand,
   squeeze:holdHand*pulse(u,5.3,6.17,8.4),bow:share?.55*pulse(u,6.63,8.33,10.61):0}
 }
 function visit(t,h={}){
  const solo=h.chapter==='flowers',p=min(t,23.7),later=t>23.7?afternoon(t,h,solo):null;
  const offer=later?.offer??hold(p,.38,2.37,18.07,20.55),meet=later?.meet??hold(p,1.81,3.66,16.38,18.26);
  const hands=later?.hands??hold(p,3.31,3.89,16.27,16.88);
  const squeeze=later?.squeeze??(pulse(p,3.46,4.31,5.57)+.68*pulse(p,11.1,11.82,12.77))*hands;
  const laugh=hold(p,5.78,6.54,7.12,8.78),answer=hold(p,6.26,7.02,7.63,9.84);
  const bow=later?.bow??hold(p,10.22,11.56,13.82,15.47);
  const place=ease(t,.86,3.71),release=ease(t,4.18,4.91),returning=ease(t,5.1,7.44);
  const lingers=hold(t,.55,3.45,5.11,7.84);
  const memory=hold(t,7.84,9.8,11.34,14.11);
  return {p,solo,t,later,age:[h.people?.noe?.age||73,h.people?.mina?.age||71],offer,meet,hands,squeeze,laugh,answer,bow,place,release,returning,lingers,memory,
    ring:h.objects?.ring?.owner==='mina',flowers:solo&&!!h.objects?.flowers}
 }
 function reach(S,W,pole,L,R){
  const v=sub(W,S),n=hypot(...v),d=unit(v),h=(n*n+L*L-R*R)/(2*n);
  const P=sub(pole,S),normal=unit(shift(P,d,-dot(P,d)));
  const E=shift(shift(S,d,h),normal,sqrt(max(0,L*L-h*h)));
  return {S,E,W}
 }
 function torso(j,v){
  const {p,t,solo,offer,meet,hands,squeeze,laugh,answer,bow,lingers,memory}=v;
  const {face,socket,xyz}=Terrace.studio,b=face(j),dir=j?-1:1;
  const breath=sin(t*(j?1.27:1.53)+j*2.73)+.18*sin(t*.48+j);
  const blink=cycle(t+(j?1.9:3.4),j?5.343:4.21);
  const blink2=cycle(t+j*9.46,15.13);
  const turnNow=v.later?.turns[j];
  const watch=solo?min(1,.36+.64*lingers+.29*memory+.34*pulse(cycle(t,14),10,11,13)):turnNow?turnNow.gaze:
   j?hold(p,1.19,2.09,3.67,4.96)+.64*hold(p,10.5,11.79,12.68,13.86)+.76*hold(p,15.4,16.84,17.41,18.51):
     hold(p,.13,.91,1.59,2.98)+.51*hold(p,3.44,3.84,4.25,4.93)+.84*hold(p,9.8,10.61,12.47,13.79)+.57*hold(p,17.2,18.28,18.97,20.49);
  const glance=solo?watch:(watch+.18*pulse(cycle(t+1.12*j,4.91),.76,.89,1.29));
  const ho=solo?0:j?answer:laugh;
  const grin=solo?.11+.13*memory:min(1,.25+.26*hands+.18*squeeze+.56*ho+.07*breath);
  const eye=(1-max(pulse(blink,.11,.19,.32),pulse(blink2,2.21,2.28,2.4)))*(.97-.18*glance-.32*ho)*(1-(solo?.86*hold(t,4.12,4.6,5.2,5.82)+.95*pulse(t,11,11.47,12.13):0));
  const speech=solo?0:turnNow?turnNow.say*.78:j?hold(p,4.14,4.49,5.31,5.68)+.78*hold(p,13.27,13.66,14.48,14.96):
    .64*hold(p,.28,.51,1.29,1.54)+hold(p,8.22,8.69,9.67,9.93);
  const syllable=.43+.31*sin(t*17.42+1.23*j)+.24*cos(t*10.44);
  const close=solo?.17:clamp(.96-.1*grin-.81*ho-.65*speech*syllable);
  const nod=solo?0:turnNow?turnNow.nod*.82:pulse(p,5.14+j*.71,5.72+j*.71,6.08+j*.71)+.79*pulse(p,13.8+j,14.28+j,14.83+j);
  const years=ease(v.age[j],61,95);
  const tilt=solo?.021+.14*lingers-.047*memory+.016*sin(t*.63):
    -.014+.035*(j?meet:offer)+.033*hands+.044*bow-.048*ho+.011*sin(t*.91+j);
  const hip=[...b.hip,0],neck=[...b.neck,0];
  const turn=(j?1:-1)*(.028+.026*glance+.019*breath);
  // Round the upper spine progressively without moving the seat. A
  // slower shift of weight precedes each reach, separate from breathing.
  const load=years*(.038+.017*(solo?lingers:j?meet:offer)+.012*sin(t*.337+.48*j));
  const body=socket(hip,[hip[0],hip[1]+1.1*breath,0],dir*(tilt+load),turn*.57,-.024*watch);
  body[7]+=.051*years*hip[1]*body[5];body[5]*=1-.051*years;
  const rest=xyz(body,...neck);
  const shake=ho*sin(10.89*t+3.27*j);
  rest[1]+=(solo?5:2)+2*watch-1.75*shake+years*3.34;
  const pitch=dir*(-.071+tilt*.42+(solo?.592:.425)*watch+.096*nod-.13*ho+.028*shake+.024*breath+.044*bow+.18*(turnNow?.towards||0));
  const head=socket(neck,rest,pitch,turn+.06*dir*nod,-.04*grin-.023*breath);
  const a={b,dir,t,quiet:solo,body,head,upper:body,fore:body,hand:body,close,eye,speech,syllable,shake,ha:ho,grin,glance,down:watch,ask:speech*.71,
   yes:nod,shrug:0,lift:0,date:true};
  const pos=(x,y,z)=>{const r=xyz(body,x,y,z);r[0]+=offset[j];return r};
  const A=j?pos(546,158,51):pos(106,150,41);
  const rear=j?pos(454,166,-39):pos(192,151,-33);
  return {a,A,rear}
 }
 // Shared contact frame. Once the fingers meet, their wrist targets have
 // the same velocity, even while the hands turn and the elbows separate.
 function pendant(o){
  const at=Terrace.studio.xyz(o.a.body,489,188,27);
  at[0]+=offset[1];return at
 }
 function pose(t,h={}){
  if(h.chapter==='beyond')return {t,empty:true,actors:[null,null],flowers:false,ring:false};
  const v=visit(t,h),{solo,offer,meet,squeeze,hands,p,place,release,returning,lingers,memory}=v;
  const mixXY=hands*(2.31*sin(t*1.63)-2.12*squeeze);
  const rx=400+hands*(2.4*cos(t*.83)-2.8*squeeze),ry=296+mixXY-5*squeeze;
  const B=torso(1,v),A=solo?null:torso(0,v);
  if(A){
   const W=lerp([293,297,213],[rx-42,ry+10,151],offer);
   W[1]-=24*sin(offer*PI);
   if(v.later){
    const f=v.later.turns[0].offer;
    W[0]+=27*f;W[1]-=34*f;W[2]-=13*f
   }
   A.arm=reach(A.A,W,[251,299,140],129,126);
   A.open=offer-hands*.38;A.curl=.5*(1-offer)+.6*hands+.3*squeeze;
   A.angle=mix(.29,-.071,offer)+.067*hands-.041*squeeze;
   A.rest=reach(A.rear,[319,307,44],[349,255,-48],108,105)
  }
  const wrist=lerp([524,287,196],[rx+38,ry-3,161],meet);
  wrist[1]-=33*sin(PI*meet);
  if(v.later){
   const f=v.later.turns[1].offer;
   wrist[0]-=31*f;wrist[1]-=21*f;wrist[2]-=10*f
  }
  B.curl=solo?.22+(v.flowers?.68:0)*(1-release)+.31*memory:.29+.17*meet+.37*squeeze;
  B.angle=solo?.18+.13*place-.22*returning-.57*memory:mix(.16,.19,meet)-.11*hands-.078*squeeze;
  if(solo){
   const start=v.flowers?[456,283,132]:[524,288,196];
   const fall=lerp(start,[387,356,94],place);
   fall[1]-=18*sin(PI*place);
   const rise=lerp(fall,[515,290,192],returning);
   rise[1]-=29*sin(PI*returning);
   if(memory>0){
    // She returns to the chain she wore over marigold at the café.
    // Solve the wrist from the rolling fingertip, then the elbow from
    // the wrist. The clasp moves with her breath, even in a held shot.
    v.pendant=pendant(B);
    const tip=handAt(1,{arm:{W:[0,0,0]},angle:B.angle,curl:B.curl},v,false).fingers[0][3];
    const target=sub(v.pendant,tip);
    // The relief meshes use different depth origins. Preserve the
    // arm's optical depth while the finger approaches the bodice.
    target[2]=164;
    wrist.splice(0,3,...lerp(rise,target,memory))
   }else wrist.splice(0,3,...rise)
  }
  B.arm=reach(B.A,wrist,[583-50*(solo?lingers:meet),301,117],129,128);
  B.rest=reach(B.rear,[468,299,52],[433,277,-25],108,100);
  v.actors=[A,B];v.contact=[rx,ry,158];
  if(v.flowers){
   const target=place===1?[359,364,91]:[wrist[0]-28,wrist[1]+8,wrist[2]-3];
   v.bouquet={root:target,angle:mix(.93,.054,place)}
  }
  return v
 }
 // Keep one set of undyed wardrobe pieces per source sheet. The visitors'
 // ages and expressions are applied to private copies on each new date.
 let fabric;
 function build(im,h,n,small){
  const {material,mesh,face}=Terrace.studio,scale=n/base;
  if(!fabric||fabric.im!==im){
   const matte=material(im);if(!matte)return;
   const raw=read(buf(base,base,c=>c.drawImage(im,0,im.height*.5,im.width*.5,im.height*.5,0,0,base,base)));
   fabric={im,matte,raw,shirts:[],legs:[]}
  }
  const S={im,n,scale,raw:fabric.raw};
  const lock=new Uint8Array(base*waist).fill(63);
  const who=h.chapter==='flowers'?[1]:[0,1];
  S.actors=[];
  for(const j of who){
   const age=j?h.people?.mina?.age||71:h.people?.noe?.age||73;
   const skin=(fabric.shirts[j]??=tailor(fabric,j)).slice();
   mature(skin,j,age);
   if(h.chapter==='flowers')quiet(skin);
   wool(skin,j,h.chapter==='flowers',fabric.raw);
   const part=mesh(face(j),false,skin,small,lock);
   // He bows his head independently of the knitted shoulder.
   if(!j)for(const v of part.vs)v.head*=1-ease(v.y,89,109)*ease(v.x,151,122);
   if(n!==base)part.texture=read(buf(n,ceil(scale*waist)+1,c=>c.drawImage(bitmap(skin,base,waist),0,0,n,scale*waist)));
   const height=ceil(scale*(waist+headroom)),frame=buf(n,height,()=>{}),c=frame.getContext('2d'),out=c.createImageData(n,height);
   S.actors.push({j,n,scale,height,frame,c,out,part,px:new Uint32Array(out.data.buffer),depth:new Float32Array(n*height)})
  }
  S.scene=buf(width,ground+headroom+9,c=>{
   c.translate(0,headroom);
   wood(c,h.objects?.bench?.plaque);
   // Let the bodies shade the cedar but leave daylight between slats.
   for(const j of who){
    c.save();c.globalCompositeOperation='source-atop';
    c.translate(j?544:226,297);c.scale(147,154);
    const shade=c.createRadialGradient(0,0,.18,0,0,1);
    shade.addColorStop(0,'#260f0d9a');shade.addColorStop(.71,'#2f120f67');shade.addColorStop(1,'#30130f00');
    oval(c,0,0,1,1,shade);c.restore()
   }
   for(const j of who){
    const age=j?h.people?.mina?.age||71:h.people?.noe?.age||73;
    const spots=j?[[531,388,99,13,.41,0],[514,614,25,5,.71,.02],[397,579,44,6,.79,-.03]]:
     [[234,386,92,14,.46,0],[340,614,42,6,.75,.02],[226,587,41,5,.82,.07]];
    for(const [x,y,rx,ry,power,turn] of spots){
     c.save();c.translate(x,y);c.rotate(turn);c.scale(rx,ry);
     const shade=c.createRadialGradient(0,0,.08,0,0,1.56);
     shade.addColorStop(0,'#1a0f0b');shade.addColorStop(.62,'#1f121092');shade.addColorStop(1,'#230f0800');
     c.globalAlpha=power;oval(c,0,0,1.56,1.56,shade);c.restore()
    }
    const seated=fabric.legs[j]??=seatedLegs(S,j);
    c.drawImage(fitLegs(seated,j,age),offset[j],0)
   }
  });
  const size=Math.ceil(scale*width),h1=Math.ceil(448*scale);
  const frame=buf(size,h1,()=>{}),ctx=frame.getContext('2d'),out=ctx.createImageData(size,h1);
  S.limbs={n:size,height:h1,scale,frame,ctx,out,depth:new Float32Array(size*h1),px:new Uint32Array(out.data.buffer),sleeve:[weave(0,false),weave(1,h.chapter==='flowers')]};
  return S
 }
 function paintFace(c,r,a){
  if(r.sample!==a.t){
   const {draw,project,expression,lipSeal}=Terrace.studio;
   r.px.fill(0);r.depth.fill(-500);project(r.part,a,r.scale);draw(r,r.part);
   r.c.putImageData(r.out,0,0);
   r.c.save();r.c.scale(r.scale,r.scale);r.c.translate(0,headroom);r.c.lineCap='round';
   expression(r.c,a);lipSeal(r.c,a);r.c.restore();
   r.sample=a.t
  }
  c.drawImage(r.frame,offset[r.j],-headroom,base,r.height/r.scale)
 }
 function handAt(j,o,v,back){
  const W=(back?o.rest:o.arm).W,dir=(j?-1:1)*(back?-1:1);
  const angle=back?(j?.148:.282):o.angle,close=back?(j?.38:.23):o.curl,hold=j||back?0:v.hands;
  const c=cos(angle),s=sin(angle),roll=back?.48:j?.34+.24*v.hands:.91-.58*o.open;
  const at=(x,y,z)=>{
   const a=y*cos(roll)-z*sin(roll),b=y*sin(roll)+z*cos(roll);
   return [W[0]+dir*(x*c-s*a),W[1]+x*s+c*a,W[2]+b]
  };
  const fingers=[];
  for(let i=0;i<4;i++){
   const spread=i-1.5,size=[.94,1,.92,.78][i]*(back?.81:1)*(j?.95:1);
   let x=31.1+(1-abs(spread))*3.4,y=spread*7.75,z=2.1-.67*abs(spread);
   const nodes=[at(x,y,z)];
   for(let k=0;k<3;k++){
    const hinge=close*(.27+.71*k+.087*i)*(1-.39*(!back&&!v.solo?v.hands:0));
    const theta=(j||back?1:-1)*hinge-(!j&&!back?.05:0)+spread*(.12-.065*close);
    const f=[16.9,11.6,8.43][k]*size;
    x+=f*cos(theta);
    y+=f*sin(theta)*(j?.66:.48);
    z+=f*sin(theta)*(j?-.745:-.86);
    nodes.push(at(x,y,z))
   }
   fingers.push(nodes)
  }
  const thumb=j?[at(5,-3,4),at(16,-8,5),at(22,-15,-3),at(35,-20+11*close,-6)]:
   back?[at(6,-2,4),at(16,-4,7),at(23,-12,7),at(33,-11,3)]:
   [at(5,-4,6),at(14,-10,9),at(28,-23+5*hold,9+5*hold),at(43-3*hold,-24-4*o.open+4*hold+3*v.squeeze,5+14*hold)];
  return {W,fingers,thumb,palm:[at(-3,0,0),at(13,0,0),at(28,0,0)],heel:at(14,5,1.7),pad:at(14,-4,4)}
 }
 function fingersAndPalm(r,j,h,bias,back){
  const {segment}=Terrace.studio,{W,palm,heel,pad,thumb,fingers}=h;
  const base=(j?169:154)-(back?22:0);
  const draw=(A,B,a,b,k)=>segment(r,A,B,a,b,base+k,bias);
  draw(palm[1],palm[2],11.69,13.1,1);
  draw(heel,fingers[3][0],8.46,5.2,-1);
  draw(thumb[0],pad,7.5,8.23,2);
  draw(pad,fingers[0][0],8.23,5.73,4);
  const radius=[5.08,4.38,3.59,2.96];
  for(let i=0;i<4;i++){
   const p=fingers[i];
   for(let k=0;k<3;k++){
    draw(p[k],p[k+1],radius[k]-.17*i,radius[k+1]-.16*i,6+1.47*k-i)
   }
  }
  const over=(!j&&!back)?bias+27:bias;
  segment(r,thumb[0],thumb[1],7.2,6.1,base+3,bias);
  segment(r,thumb[1],thumb[2],6.1,4.98,base+7,over);
  segment(r,thumb[2],thumb[3],4.97,3.86,base+9,over)
 }
 function detail(c,j,h,v,back){
  const {W,fingers:f,thumb}=h;
  const nail=(A,B,w)=>{
   const [x,y]=lerp(A,B,.72);
   oval(c,x-.35,y-.62,w*1.36,w*.93,j?'#f5ba9a7a':'#e6a28681',Math.atan2(B[1]-A[1],B[0]-A[0]))
  };
  if(j){
   for(let i=0;i<4;i++){
    const a=f[i][0],b=f[i][1];
    const [x,y]=lerp(W,a,.45);
    pen(c,'#672b1d41',.62,x+1.87*i,y,(a[0]+x)/2,a[1]+.78,a[0],a[1]-.74);
    pen(c,'#ffcca733',.77,x+1.87*i,y+.88,(a[0]+x)/2,a[1]+1.48,a[0],a[1]+.2);
    const [u,d]=lerp(a,b,.93);
    pen(c,'#71281046',.69,u-1,d-2,u+.76,d-.7,u,d+1.43);
    nail(f[i][2],f[i][3],1.63)
   }
   if(!back&&v.ring){
    const [a,b]=f[2],[x,y]=lerp(a,b,.4),theta=Math.atan2(b[1]-a[1],b[0]-a[0]);
    c.save();c.translate(x,y);c.rotate(theta);
    pen(c,'#643014',5.22,1,-4.29,-1.34,-.9,1.2,4.02);
    pen(c,grad(c,0,-4.2,0,4.4,['#7c4a13','#efaa2c','#fff4b6','#e7a424','#fff09b']),3.89,.5,-4.1,-1.7,-.76,.86,3.86);
    const peak=.42+.58*pulse(cycle(v.t,5.81),3.44,3.84,4.28);
    oval(c,-.1,.63,1.72*peak,.86*peak,'#fffae3');c.restore()
   }
  }else{
   nail(thumb[2],thumb[3],2.34);
   const [x,y]=W;
   c.save();c.globalAlpha=1-.73*v.hands;
   pen(c,'#6f2b1d61',.79,x+6,y-6,x+11,y+2,x+24,y+5);
   pen(c,'#89412b8b',.8,x+18,y-7,x+26,y-5,x+26,y+3);
   c.restore()
  }
 }
 function limb(r,raw,A,B,r0,r1,j,back,upper,bias){
  const {n,height,scale,depth,px,sleeve:knit}=r;
  const [x,y,z]=A,[dx,dy,dz]=sub(B,A),length=max(.01,hypot(dx,dy)),d2=length*length;
  const x0=max(0,floor(scale*min(x-r0-7,B[0]-r1-7))),x1=min(n-1,ceil(scale*max(x+r0+7,B[0]+r1+7)));
  const y0=max(0,floor(scale*(headroom+min(y-r0-7,B[1]-r1-7)))),y1=min(height-1,ceil(scale*(headroom+max(y+r0+7,B[1]+r1+7))));
  // Bound the changing radius, including its antialiased edge, before
  // evaluating muscle relief in the corners of the enclosing rectangle.
  const radius=max(r0,r1)+6.8,reach=radius*(radius+1/scale);
  // The rib ends at the wrist. Sample bare skin only in the transition
  // and beyond it, since opaque knit would replace the skin entirely.
  const clothMap=knit[j],shade0=back?39:11,shade1=upper?8:4,fade=upper?1:.42;
  for(let yq=y0;yq<=y1;yq++){
   const ry=(yq+.5)/scale-y-headroom,row=yq*n;
   for(let xq=x0;xq<=x1;xq++){
    const rx=(xq+.5)/scale-x,t=clamp((rx*dx+ry*dy)/d2);
    const vx=rx-dx*t,vy=ry-dy*t;
    if(vx*vx+vy*vy>=reach)continue;
    const muscle=upper?1.6*sin(7*t):1.69*sin(t*PI*1.41);
    const cuff=upper?1:j?ease(t,.866,.822):ease(t,.69,.647);
    const gather=cuff*(.8*sin(17*t)+.93*sin(48*t)*ease(upper?t:1-t,.43,.85));
    const r=mix(r0,r1,t)+muscle+4.1*cuff+gather;
    const nx=vx/r,ny=vy/r,d=1-nx*nx-ny*ny;
    let f=clamp(.5+d*r*scale*.52);if(!f)continue;
    const nz=sqrt(max(0,d)),near=z+t*dz+r*nz+bias,k=row+xq;
    if(depth[k]>near)continue;
    if(upper&&!back&&nx<-.33&&t<.31)f*=.79+.21*ease(t,0,.31);
    const side=(ny*dx-nx*dy)/length,top=clamp((.42*nx-.68*ny+.35*nz));
    const relief=17*top+14*top**4+12*nz-19*(1-nz)-20*max(0,ny)+9*nx;
    const shade=relief-shade0-shade1-11*ease(t,.77,1)*fade+3*sin(t*12+2.4*side);
    let tone;
    if(cuff!==1){
     const u=j?574+side*6:171+18*t+side*6;
     const v=j?(upper?161:188)+(upper?68:45)*t:217-t*43+4*side;
     const p=raw[floor(v)*base+floor(u)];
     const edge=j&&!upper?ease(t,.53,1):0;
     tone=rgb((p&255)+shade-4*edge,(p>>>8&255)+shade*.93+4+4*edge,(p>>>16&255)+shade*.87+7+15*edge);
    }
    if(cuff){
     // Roll the knit around the actual arm. The inside of the elbow
     // gathers across the bend, the outside is held in tension.
     const end=(dx*vx+dy*vy)/length;
     const roll=side*13,across=roll+1.3*sin(13*t)+end*.14,len=t*131+end;
     const crease=.25+.75*ease(upper?t:1-t,.37,.94);
     const fold=crease*(6*cos(49*t+side*4)+7*sin(31*t-side*2.4)+4*sin(73*t+side*8));
     const cut=t+(j?0:.177);
     const rib=upper||cut<=.68?0:ease(cut,.71,.741)*(7*sin(roll*2)+8-21*ease(cut,.821,.845))-14*ease(cut,.68,.714)*ease(cut,.73,.71);
     const tex=clothMap[(((floor(len+2*sin(side*1.76)))&255)<<8)|(floor(across*1.74+131)&255)];
     const cloth=tint(tex,shade*.85+fold+rib+6);
     tone=cuff===1?cloth:blend(tone,cloth,cuff)
    }else if(!upper){
     const i=((t*118|0)+163*floor(18*side))&65535;
     const spot=noise(79+i);
     tone=tint(tone,spot<.05?-13:5*(spot-.55)+2.8*sin(17*side+5*t))
    }
    if((px[k]>>>24)>0)px[k]=blend(px[k],tone,f*mix(.48,1,ease(near-depth[k],2,16)));
    else px[k]=(tone&0xffffff)|(floor(f*255)<<24);
    depth[k]=near
   }
  }
 }
 function bracelet(c,E,W){
  const [x,y]=lerp(E,W,.79),angle=Math.atan2(W[1]-E[1],W[0]-E[0]);
  c.save();c.translate(x,y);c.rotate(angle);
  for(let i=0;i<2;i++){
   const u=4.9*i;
   pen(c,i?'#d5bc8e':'#402f25',i?1.78:4.73,u,-13.9,u-4,-2,u+1,14.9);
   pen(c,i?'#fff8d3':'#b59673',.88,u-.8,-13.4,u-5.1,-5,u-1.2,6.3)
  }
  c.restore()
 }
 // The elbow turns out from behind the flank and the palm rests on
 // the knee, in front of the cardigan. The wrist casts a short soft
 // shadow that disappears as the near hand rises to meet its partner.
 function contacts(c,v){
  c.save();
  for(const [j,a] of v.actors.entries()){
   if(!a)continue;
   const rest=handAt(j,a,v,true),reach=handAt(j,a,v,false);
   for(const [hand,f] of [[rest,1],[reach,v.solo?
     (v.flowers?0:1-v.place)+v.returning*(1-v.memory):1-(j?v.meet:v.offer)]]){
    if(f<=0)continue;
    const p=hand.palm[2];
    const x=p[0]+(j?1:-1)*6,y=p[1]+14;
    c.save();c.translate(x,y);c.scale(42,10);c.globalAlpha=f;
    const shade=c.createRadialGradient(0,0,.02,0,0,1.3);
    shade.addColorStop(0,'#3c1909aa');shade.addColorStop(.51,'#400f074c');shade.addColorStop(1,'#3b120600');
    oval(c,0,0,1.32,1.32,shade);c.restore()
   }
  }
  c.restore()
 }
 function arms(c,S,v,behind){
  const q=S.limbs,{segment}=Terrace.studio,draw=[];
  q.px.fill(0);q.depth.fill(-500);
  for(const {j} of S.actors){
   const a=v.actors[j],root=a.rest.S,E=a.rest.E;
   if(behind)limb(q,S.raw,root,E,j?18.8:22.5,j?16.2:21.2,j,true,true,143)
  }
  if(!behind){
   contacts(c,v);
   for(const back of [true,false])for(const {j} of S.actors){
    const a=v.actors[j],{S:root,E,W}=back?a.rest:a.arm,bias=back?143:j?169:159;
    const h=handAt(j,a,v,back);
    if(!back){
     draw.push({j,h,E,W});
     limb(q,S.raw,root,E,j?21.8:29.4,j?16.8:23.5,j,false,true,bias)
    }
    const elbow=j?E:lerp(root,E,.95),sw=back?16.8:j?17.94:19.84;
    const joint=lerp(W,h.palm[1],.29);
    limb(q,S.raw,elbow,joint,sw,j?12.22:13.62,j,back,false,bias);
    segment(q,W,h.palm[2],10.26,11.64,(j?169:153)-(back?17:0),bias-6.6);
    // Roll the bridge at the carpus toward the metacarpals when the
    // forearm comes out of the viewing plane.
    segment(q,h.palm[0],h.palm[1],10.1,11.52,(j?171:155)-(back?17:0),bias-2.1);
    if(!back&&j&&v.flowers)flowers(c,v);
    fingersAndPalm(q,j,h,bias,back)
   }
  }
  q.ctx.putImageData(q.out,0,0);
  c.drawImage(q.frame,0,-headroom,q.n/q.scale,q.height/q.scale);
  for(const {j,h,E,W} of draw){
   if(!j)bracelet(c,E,W);
   if(j)clasp(c,v.actors[j].arm);
   detail(c,j,h,v,false)
  }
 }
 // The stems slide from her palm as her fingers open. The last knot
 // and one bent sprig stay exactly where she left them on the cedar.
 function blooms(){
  return buf(464,284,c=>{
   c.scale(2,2);c.translate(163,70);c.lineCap='round';
   const buds=[[-125,-7,17],[-96,-22,18],[-116,12,15],[-82,15,14],[-67,-9,16],[-99,-2,22]];
   const leaves=(x,y,t,w)=>{c.save();c.translate(x,y);c.rotate(t);
    c.fillStyle=grad(c,0,-5,0,6,['#cfcb53','#757933','#213926']);
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-w*.44,-11,-w,.5);
    c.quadraticCurveTo(-w*.54,9,0,0);c.fill();
    pen(c,'#f5e97781',.83,-.23*w,-.05,-w*.53,-.42,-w*.91,.2);c.restore()
   };
   for(const [i,[x,y,r]] of buds.entries()){
    const u=38+16*noise(i),d=-7+i*3.24;
    pen(c,'#20331f',3.41,u,d,-4,-d*.77,x,y);
    pen(c,i%2?'#a5a250':'#789842',1.56,u,d-.7,-4,-d*.77-1,x,y-.6);
    for(let k=0;k<4;k++){
     const h=(k+2)*.143;
     leaves(x*h,y*h*h+1.7,(i%2?1:-1)*(.31+.67*noise(i*9+k)),18+21*noise(i*6+k))
    }
    leaves(x+.67*r,y,(i%2?1:-1)*(.3+noise(i)*.76),44);
    leaves(x,y,(i%2?-1:1)*(.3+noise(i+2)*.79),31)
   }
   // Short, crinkled rays on a domed head. Outer rays pick up the
   // late light. Inner petals fold towards the centre. Each blossom
   // has its own colour, angle and degree of opening.
   for(const [i,[x,y,r]] of buds.entries()){
    const tilt=sin(i*2.67),size=r/18,lean=.58+.4*noise(i+49);
    const bright=i===2||i===4,apricot=i===5;
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(size,size*lean);
    const shade=c.createRadialGradient(2,5,7,2,5,27);
    shade.addColorStop(0,'#431102d0');shade.addColorStop(.6,'#64330688');shade.addColorStop(1,'#48140300');
    oval(c,2,5,27,27,shade);
    oval(c,0,0,16.4,16.2,'#883408');
    for(let k=0;k<5;k++){
     const n=18-2*k+(i%3),radius=18.46-3.26*k;
     for(let t=0;t<n;t++){
      const seed=371*i+19*k+t,theta=2*PI*(t+.2*noise(seed+.8))/n+.53*k+tilt;
      const crest=clamp(.53-.47*sin(theta+tilt)),a=noise(seed),b=noise(seed+16.2);
      const length=radius*(.86+.26*b),trumpet=2.6+.9*a-.23*k;
      const tip=length+1.8*noise(seed+16)-.82;
      c.save();c.rotate(theta);c.translate(k*.13,0);
      const wave=trumpet*(a-.52)*2;
      const gold=crest+.45*a-.14*k;
      const rim=gold>.88?(bright?'#fff4b8':'#ffda77'):gold>.47?(bright?'#ffd34a':apricot?'#ffae38':'#ff9b20'):bright?'#dfa11a':apricot?'#e97811':'#c95307';
      const mid=bright?'#ee9b12':apricot?'#f9700e':'#d5560a';
      const pigment=grad(c,tip-7.2,0,tip,0,['#6c2407','#b24508',mid,rim]);
      // Three uneven lobes on each ray, with a short darker flute.
      c.beginPath();c.moveTo(max(0,tip-10),0);
      c.quadraticCurveTo(tip-4.3,-trumpet*.78,tip-.44,-trumpet);
      c.quadraticCurveTo(tip+1.4,-trumpet*.62,tip+.43,-trumpet*.47);
      c.quadraticCurveTo(tip+3.4,wave*.23,tip+.94,trumpet*.51);
      c.quadraticCurveTo(tip+2.46,trumpet+.3,tip-.92,trumpet+wave*.12);
      c.quadraticCurveTo(tip-5,trumpet*.81,max(0,tip-10),0);
      c.fillStyle=pigment;c.fill();
      pen(c,'#93300c79',.54,tip-4,0,tip-2,wave*.37,tip+.11,wave*.44);
      if(b>.34)pen(c,'#ffe9a080',.45,tip+.81,-.64*trumpet,tip+2.72,0,tip+1,.42*trumpet);
      c.restore()
     }
    }
    for(let k=0;k<13;k++){
     const phi=2.39*k,R=3.1*sqrt(k/13);
     oval(c,R*sin(phi),R*cos(phi),.64,1.11,k%2?'#ffbf35':'#b9540c',phi)
    }
    c.restore()
   }
   // A late bud, still closed, and a bent sepal.
   pen(c,'#456129',1.63,-38,0,-57,-28,-82,-43);
   oval(c,-82,-42,5.7,3.8,'#495720',.61);
   for(let j=0;j<4;j++)oval(c,-85+j,-44-j*.41,3.51,1.64,['#b04b07','#e4850e','#fdad19','#ffda6a'][j],.54+j*.21);
   pen(c,'#6e2519',5,-13,0,-21,16,-42,17);
   pen(c,'#ce5840',2,-14,0,-24,14,-41,16);
   pen(c,'#832e1c',4,-13,-2,-22,-18,-34,-18);
   pen(c,'#fa8061',1.5,-13,-2,-21,-18,-32,-18);
   for(let i=0;i<2;i++){
    c.lineWidth=4;c.strokeStyle=i?'#8c231d':'#c44626';
    c.beginPath();c.ellipse(-15,i?6:-6,5.82,9.6,i?-.75:.66,0,PI*2);c.stroke()
   }
   c.fillStyle=grad(c,0,-4,0,4,['#7d2c1c','#fc8856','#8e2d20']);c.fillRect(-18,-5,9,11)
  })
 }
 function flowers(c,v){
  if(!v.bouquet)return;
  const {root:[x,y],angle}=v.bouquet;
  c.save();c.translate(x,y);c.rotate(angle);
  c.save();c.globalAlpha=ease(v.place,.67,.98);
  for(let i=0;i<6;i++){
   oval(c,-94,19,38+i*4,11+i*1.7,'#1f17082c');oval(c,-28,5,81+i,4+i*.68,'#1f170821')
  }
  c.restore();c.drawImage(spray||(spray=blooms()),-163,-70,232,142);c.restore()
 }
 let spray;
 // Cedar stays after the last visit. Build the wood alone so neither a
 // seated shadow nor a body can return, even on an old portrait replay.
 function weathered(c,item,season){
  wood(c,item.plaque);
  c.save();c.globalCompositeOperation='source-atop';
  const wear=ease(item.age,26,89);
  c.globalAlpha=.13+.43*wear;
  c.fillStyle=grad(c,0,195,40,416,['#ceba98','#796150','#524839','#af9778','#846958']);
  c.fillRect(0,196,width,225);c.globalAlpha=1;
  // Long uneven silver seams at the grain. Keep the brass readable and
  // preserve the holes between the slats in both the shadow and image.
  for(let j=0;j<5;j++)for(let i=0;i<19;i++){
   const k=j*101+i,x=42+noise(k+96.24)*665,y=201+43*j+noise(k+17.66)*14+(j===4?23:0);
   if(!j&&x<151)continue;
   const l=11+noise(k+21.91)*112;
   pen(c,i%3?'#fff6d940':'#1b120f5c',.4+noise(k+18.64)*1.12,x,y,x+l*.46,y-1,x+l,y+.7)
  }
  for(let i=0;i<54;i++){
   const x=noise(i+83.58)*930-49,y=217+noise(i+92.31)*204;
   oval(c,x,y,10+noise(i+124.5)*73,2+noise(i+366.5)*13,'#24262c18',-.29)
  }
  if(season==='winter'){
   for(const y of [199,242,285,328,365,382,396]){
    for(let i=0;i<76;i++){
     const x=34+noise(i*y+.36)*722;
     oval(c,x,y+noise(i+89.72)*2,5+noise(i+112.6)*24,1+noise(i+199.21)*3.5,'#eff4fcb9')
    }
   }
  }
  c.restore();
  if(season==='autumn'){
   // A single windfall from the maple rests where she placed the stems.
   c.save();c.translate(347,378);c.rotate(-.22);c.scale(.87,.63);
   oval(c,-4,6,32,13,'#1e150e63');
   polygon(c,[-6,7,-23,8,-21,2,-34,-6,-19,-6,-22,-17,-8,-10,-8,-25,1,-19,9,-40,14,-17,23,-23,17,-4,26,-8,23,1,32,4,7,10]);
   c.fillStyle=grad(c,-17,-19,18,7,['#f7c556','#d99123','#8d3914']);c.fill();
   pen(c,'#fbcc71',1.73,-14,24,-2,7,9,-37);
   pen(c,'#a26224',1,-22,-11,-3,5,21,0);
   c.restore()
  }
 }
 let vacant;
 function seat(c,x,y,w,h){
  const item=h.objects?.bench;
  if(!item||!(w>0))return false;
  const key=[item.age,item.plaque,h.season].join('/');
  if(!vacant||vacant.key!==key){
   const scene=buf(width,ground+9,ctx=>weathered(ctx,item,h.season));
   vacant={scene,key}
  }
  c.save();c.translate(x-w*.5,y-w*ground/width);c.scale(w/width,w/width);
  c.drawImage(vacant.scene,0,0);
  c.restore();
  return true
 }
 function paint(c,im,t,x,y,w,still,small,h={}){
  if(h.chapter==='beyond')return seat(c,x,y,w,h);
  if(typeof Terrace==='undefined'||!Terrace.studio||!im?.width||!(w>0))return false;
  const n=small==='near'?286:small?168:w<520?420:base;
  const key=[n,h.chapter,h.people?.mina?.age,h.people?.noe?.age,h.objects?.bench?.plaque].join('/');
  let S=memo.get(key);
  if(!S||S.im!==im){
   S=build(im,h,n,small);if(!S)return false;
   if(memo.size>=3&&!memo.has(key))memo.delete(memo.keys().next().value);
   memo.set(key,S)
  }
  const v=pose(t,h);
  c.save();c.translate(x-w*.5,y-w*ground/width);c.scale(w/width,w/width);
  c.lineCap='round';c.lineJoin='round';
  c.drawImage(S.scene,0,-headroom);
  arms(c,S,v,true);
  for(const r of S.actors)paintFace(c,r,v.actors[r.j].a);
  arms(c,S,v,false);
  c.restore();
  return true
 }
 return {paint,pose}
})();

