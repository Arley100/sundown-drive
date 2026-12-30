'use strict';
// A small collection of world materials at observation-camera scale. Keep
// the stone stable under foot, the swaying tree above it and the cast on
// their own animation clocks. A new time changes the place, not its address.
const Garden=(()=>{
 const {sin,cos,abs,PI,floor,round,min,max,sqrt,hypot,exp}=Math;
 const clamp=x=>max(0,min(1,x));
 const ease=x=>{const n=clamp(x);return n*n*(3-2*n)};
 const hash=k=>{k=Math.imul(k^k>>>15,0x2c1b3c6d);k=Math.imul(k^k>>>12,0x297a2d39);return ((k^k>>>15)>>>0)/4294967296};
 const random=i=>hash(Math.imul(i,174037));
 const tau=2*PI,cache=new Map();
 function lookup(k,f){
  if(!cache.has(k)){
   if(cache.size>=15)cache.delete(cache.keys().next().value);
   cache.set(k,f())
  }
  return cache.get(k)
 }
 function oval(c,x,y,rx,ry,color,tilt=0){
  c.beginPath();c.ellipse(x,y,rx,ry,tilt,0,tau);c.fillStyle=color;c.fill()
 }
 function block(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function swallow(c,x,y,r,col){
  c.save();c.translate(x,y);c.scale(r,r);c.fillStyle=col;
  c.beginPath();c.moveTo(-1,-.37);c.bezierCurveTo(-.77,-.4,-.31,-.34,-.097,-.077);
  c.bezierCurveTo(.09,-.42,.25,-.62,.89,-.6);c.quadraticCurveTo(.39,-.44,.16,.028);
  c.lineTo(.285,.24);c.lineTo(.055,.15);c.lineTo(-.25,.397);c.lineTo(-.175,.088);
  c.quadraticCurveTo(-.5,-.244,-1,-.37);c.fill();c.restore()
 }
 // Enamel dates from the bakery. Its lettering and the swallow survive
 // each change in use. Paint wear restarts on the player's repair date.
 function sign(h){
  const item=h.objects.swallow,building=h.objects.cafe;
  if(!item||!building)return null;
  const service=item.restored?Number(item.restored.slice(0,4)):item.state==='heritage'?2140:item.state==='restored'?2041:item.state==='gilded'?1971:1895;
  const weathered=clamp((h.year-service)/65);
  const key='sign '+building.state+' '+Math.round(weathered*20);
  return lookup(key,()=>buf(458,224,(c,w,H)=>{
   const base=h.year<1928?'#533125':h.year>2086?'#302933':'#122b30';
   c.fillStyle=gradient(c,0,0,w,H,'#6f4928','#ffdf8a','#9d6732','#f3d785');c.fillRect(0,0,w,H);
   block(c,5,5,w-10,H-10,base);c.strokeStyle='#e1aa67';c.lineWidth=2.2;c.strokeRect(14,14,w-28,H-28);
   block(c,36,58,140,2,'#ab844f');block(c,282,58,140,2,'#ab844f');
   swallow(c,w*.5,53,42,'#ffcc80');
   c.fillStyle='#ffe0a2';c.textAlign='center';c.font='bold 52px Georgia,serif';
   c.fillText('L’Hirondelle',229,134,390);
   const label=({'bakehouse':'BOULANGERIE','striped awning':'PÂTISSERIE',terrace:'TERRASSE',coffeehouse:'CAFÉ','print studio':'ATELIER','reading room':'SALLE DE LECTURE','garden bakery':'BOULANGERIE'})[building.state];
   c.font='bold 23px DM, sans-serif';c.fillText(label+'   ·   1895',229,180,385);
   for(let i=1;i<3300;i++){
    const x=random(i)*w,y=random(i+705)*H;
    c.globalAlpha=weathered*(.14+.57*random(i+18));
    block(c,x,y,1+random(i+93)*3,.6+random(i+85)*1.7,i%3?'#2b1c19':'#a0916b')
   }
   c.globalAlpha=1;
   for(const x of [22,w-22])for(const y of [22,H-22])circle(c,x,y,4,'#d8aa6a')
  }))
 }
 function roll(h,t){
  const elapsed=t%762;
  return .218+.78*max(ease(elapsed/21)*(1-ease((elapsed-693)/69)),h.weather.rain)
 }
 function fascia(h,t,x,y,u){
  const image=sign(h);if(!image)return;
  const w=min(W*.207,u*.327),a=roll(h,t);
  const wind=h.weather.wind*sin(t*.889+.036);
  const px=clamp(.066)*W+.08*u*x;
  if(h.year>=1928){
   const width=W*.26+.26*u,rise=u*.034,drop=a*u*.067;
   g.save();g.translate(px-.32*width,y*.039);
   for(let j=0;j<19;j++){
    const t=width/19,left=j*t;
    const back=h.year>=2087?'#234641':h.year>=2041?'#284754':'#a83627';
    const tone=j%2?'#f1c78e':back;
    g.beginPath();g.moveTo(left+t*.68,-rise);
    g.lineTo(left+t*1.67,-rise);g.lineTo(left+t*1.02,drop);
    g.quadraticCurveTo(left+t*.54,drop+.619*t,left,drop);g.closePath();
    g.fillStyle=gradient(g,0,0,0,drop+.003,tone,j%2?'#f4dbaf':back,j%2?'#c69c74':'#62221f');g.fill()
   }
   g.restore()
  }
  const ax=max(w*.54,.029*W+w*.49),ay=.152*H+.019*u*wind;
  g.save();g.translate(ax,ay);g.rotate(wind*.032);
  stroke(g,[-w*.31,-ay,w*-.31,w*.122],'#37241a',max(1,w*.012));stroke(g,[w*.31,-ay,w*.31,w*.122],'#37241a',max(1,w*.012));
  g.fillStyle='#2c1511';g.fillRect(-w*.493,.012*w,w,.48*w);
  g.drawImage(image,-w*.5,0,w,.489*w);g.restore()
 }
 // Layered deciduous trees. Individual limbs move about a planted foot.
 // Winter uses a branching skeleton, not a blue copy of a leafy summer.
 function crown(season,seed){
  return lookup('crown '+season+' '+seed,()=>buf(598,536,c=>{
   const autumn=season==='autumn',winter=season==='winter';
   function limb(x,y,len,angle,r,i,k){
    const u=x+len*sin(angle),v=y-len*cos(angle),dx=cos(angle)*r,dy=sin(angle)*r;
    c.beginPath();c.moveTo(x-dx,y-dy);c.lineTo(x+dx,y+dy);
    c.quadraticCurveTo(x+dx*1.32,y-len*.36,u+dx*.7,v+dy*.7);c.lineTo(u-dx*.67,v-dy*.67);
    c.quadraticCurveTo(x-dx*.8,y-len*.38,x-dx,y-dy);c.closePath();
    c.fillStyle=gradient(c,x-dx,y-dy,x+dx,y+dy,'#30231d','#644630','#997451','#483128');c.fill();
    if(winter&&abs(angle)>.37)stroke(c,[x,y-r,u,v-.68*r],'#dce2df',min(3,r*.63));
    if(i>0){
     limb(u,v,len*(.64+.22*random(k)),angle*.81+.154+.64*random(k+85),r*.57,i-1,k*19+3);
     limb(u,v,len*(.67+.136*random(k+31)),angle*.82-.103-.71*random(k+133),r*.66,i-1,k*19+7)
    }else if(!winter&&images['leaf-3']){
     const s=36+random(k)*84;
     // Use a twig and leaf texture only; the trunk belongs to the skeleton.
     const im=images['leaf-3'];c.save();c.translate(u,v);c.rotate(.42*(random(k+93)-.5));
     c.beginPath();c.ellipse(0,0,s*.72,s*.51,0,0,tau);c.clip();
     c.drawImage(im,67+random(k+136)*296,32+random(k+61)*96,260,153,-s*.77,-s*.57,s*1.56,s*1.12);c.restore()
    }
   }
   const leaf=images['leaf-3'];
   if(winter||!leaf){
    c.save();c.translate(299,536);c.scale(.64,.84);c.translate(-299,-536);
    limb(298,536,152,(random(seed+57)-.5)*.28,13,7,seed);
    c.restore()
   }else{
    // An intact silhouette keeps the trunk rooted and preserves gaps
    // between the twigs. Additional leaders vary the tree's balance.
    c.save();
    c.translate(299,536);c.scale(seed%2?1:-1,1);
    const rise=392+random(seed+88)*122;
    const spread=437+random(seed+35)*158;
    c.transform(1,0,(random(seed+99)-.5)*.08,1,0,0);
    c.drawImage(leaf,-.5*spread,-rise,spread,rise);
    for(const sign of [-1,1]){
     const high=sign>0&&seed%3===2;
     const len=spread*(.36+.19*random(seed+499+sign)),crown=len*(high?.89:.62);
     const x=sign*min(283-.51*len,spread*.28),y=-rise*(.576+.128*random(seed+845+sign));
     c.save();c.translate(x,y);c.scale(-sign,1);
     c.drawImage(leaf,-.53*len,-.55*crown,len,crown);
     c.restore()
    }
    c.restore()
   }
   if(autumn||season==='spring'){
    c.globalCompositeOperation='source-atop';
    c.fillStyle=gradient(c,0,0,400,448,autumn?'#fdaa246a':'#f3de643d',autumn?'#ffac2737':'#b9ce5224','#5d352912');
    c.fillRect(0,0,598,536)
   }
  }))
 }
 // The planted tree is seen from the garden and the road. A stake,
 // ochre tie and high leader make the young linden legible at a distance.
 // Its canopy gradually fills the adult outline over nine growing seasons.
 function linden(season,age){
  if(age>=9)return crown(season,77);
  return lookup('linden '+season+' '+age,()=>buf(598,536,c=>{
   const reach=ease(age/9),top=.64+.36*reach,spread=.53+.47*reach;
   const stake=139+112*(1-reach),root=299;
   c.lineCap='round';
   stroke(c,[root,536,root-2,368,root,164],'#4e3422',10+8*reach);
   stroke(c,[root-3,536,root-4,369,root-2,167],'#bb8450',2.8);
   const w=598*spread,h=536*top;
   c.drawImage(crown(season,77),root-w*.5,0,w,h);
   if(age<5){
    const dx=52-12*age/5,y=536-stake;
    stroke(c,[root-dx,536,root-dx*.9,y],'#4a2d1e',15);
    stroke(c,[root-dx-2,533,root-dx*.9-2,y],'#b78b50',7);
    stroke(c,[root-dx*.9-4,y+27,root+4,y+36],'#62371e',19);
    stroke(c,[root-dx*.9-4,y+24,root+4,y+33],'#e2ad4c',10);
    stroke(c,[root+1,y+33,root+18,y+64],'#d48428',9)
   }
  }))
 }
 function grow(h,x,y,height,t,seed,age){
  const o=seed===77?linden(h.season,age):crown(h.season,seed),sway=h.weather.wind*(.011*sin(t*.96+seed)+.007*sin(t*.42));
  const w=height*(1.048+.397*random(seed+221));
  g.save();g.translate(x,y);g.transform(1,0,sway,1,0,0);
  g.drawImage(o,-w*.5,-height,w,height);
  if(age<9&&seed!==77){
   stroke(g,[-w*.097,.01,-w*.078,-height*.523],'#85603a',max(1.3,w*.015));
   stroke(g,[-w*.08,-height*.463,0,-height*.45],'#513923',max(1,w*.009))
  }
  g.restore()
 }
 function garden(h,k,t,u,pan,base,scale=1){
  const winter=h.season==='winter',x=W*.5+pan*u*.52,plant=h.objects.linden,maple=h.objects.maple;
  if(k!==0||winter||h.season==='autumn'){
   for(const sign of [-1,1]){
    const x=W*.5+sign*min(W*.45,u*.658)+pan*u*.45;
    grow(h,x,base+.016*u,u*(.795+sign*.095),t,sign>0?23:22,81)
   }
  }
  if(k===0)return;
  const side=min(.409*W,.576*u),low=base+.07*u;
  if(k===2){
   if(maple)grow(h,x+side*.81,low,u*(.16+.089*RiverLife.tree(maple.age)),t,49,maple.age);
   if(plant)grow(h,x-side*.75,low,u*(.13+.092*RiverLife.tree(plant.age)),t,77,plant.age);
   else if(h.year<2022)grow(h,x-side*.9,low,u*.47,t,32,16)
  }
  if(k===1){
   for(let j=-4;j<=4;j++)grow(h,.5*W+j*u*.234+pan*u*.55,base+.016*u,u*(.35+random(j+441)*.574),t,12+(j+4)%5,52)
  }
  // The reedy bank and edge of the grass are at a different distance
  // from the focus plane. Tiny flowers interrupt the silhouette.
  g.save();
  // In soft focus each stem is narrower than one sample. Batch the two
  // inks while keeping all 850 individual wind phases and flower tips.
  const soft=scale<1,passes=soft&&!winter?2:1,flowers=[];
  for(let pass=0;pass<passes;pass++){
   if(soft){
    g.strokeStyle=winter?'#eee6d6':pass?'#584b2c':'#888049';
    g.lineWidth=2.5*scale;g.beginPath()
   }
   for(let i=0;i<850;i++){
    if(passes===2&&(i%3===0)!==(pass===1))continue;
    const q=random(i),sx=q*W,sy=base-.004*u+.034*u*random(i+922);
    const r=.003+.025*random(i+1193);
    const dx=.0038*u*(.41+sin(i+t*2)*h.weather.wind);
    if(soft){g.moveTo(sx,sy);g.lineTo(sx+dx,sy-u*r)}
    else stroke(g,[sx,sy,sx+dx,sy-u*r],winter?'#eee6d6':i%3?'#888049':'#584b2c',2.5);
    if(i%23===0&&!winter){
     const ink=i%4?'#ffda86':'#e68127';
     if(soft)flowers.push([sx+dx,sy-u*r,ink]);
     else circle(g,sx+dx,sy-u*r,u*.0038,ink)
    }
   }
   if(soft)g.stroke()
  }
  for(const [x,y,ink] of flowers)circle(g,x,y,u*.0038,ink);
  g.restore()
 }
 // Perspective paving with worn edges, mineral flecks and sparse clumps
 // of moss. Calculate it once, before contact shadows and cast movement.
 function surface(h,k,aspect){
  const cold=h.season==='winter',autumn=h.season==='autumn';
  const key='walk '+k+' '+round(aspect*16)+' '+h.season+' '+(h.year<1945);
  return lookup(key,()=>{
   const H=340,W=min(2410,max(460,round(760*aspect))),pad=42;
   return buf(W,H,(c)=>{
    const img=c.createImageData(W,H),d=img.data,soft=k===2;
    const base=cold?[209,208,200]:soft?[128,123,71]:k===1?[153,127,99]:[169,116,78];
    for(let j=0,p=0;j<H;j++){
     const v=(j+21)/(H+21),z=.64+.58*v;
     const y=11/(v+.353),row=floor(y),dy=y-row;
     for(let i=0;i<W;i++,p+=4){
      const x=(i-W*.5)*.0047*y+row*.447,id=floor(x)+919*row;
      const grain=hash(p),chunk=hash(floor(i/3)+817*floor(j/3)),slab=random(id);
      let texture,shade;
      if(soft){
       const area=hash(floor(i/17)+704*floor(j/8));
       texture=(grain-.5)*41+(chunk-.5)*25+(area-.5)*9;
       shade=1+.045*sin(i*.035+j*.12)*cos(i*.071-j*.041)+.049*sin(i*.087-j*.212);
      }else{
       const dx=x-floor(x),joint=min(min(dx,1-dx)*.54,min(dy,1-dy));
       const edge=joint+.009*(chunk-.5)+.0045*sin(j*.098);
       const dark=ease(edge/.026);
       texture=(grain-.5)*58+(chunk-.5)*22+24*(slab-.5);
       shade=(.608+.392*dark)+.165*ease(1-abs(edge-.035)*79)*(dy<.5?1:-.3)
      }
      const patch=.32+.264*cos(12*v+i*.014+sin(i*.006+v*2))+.112*sin(32*v-i*.021)+.062*cos(51*v+i*.033);
      const light=.766+.422*ease(patch*1.524)+.146*sin(v*2+i*.01);
      for(let n=0;n<3;n++)d[p+n]=base[n]*shade*light+texture*z+(n===2?13:0);
      d[p+3]=255*ease(j/pad)
     }
    }
    c.putImageData(img,0,0);
    if(soft&&!cold){
     c.lineCap='round';
     for(let i=0;i<11980;i++){
      const x=W*random(i+81),y=H*random(i+1102),s=y/H;
      const len=(2+11*random(93+i))*s;
      const side=sin(i*2.173)*len;
      stroke(c,[x,y,x+side*.41,y-len],i%6===0?'#e2d66462':i%4===0?'#adbc4c72':'#362c1263',.55+1.63*s)
     }
    }
    if(!cold)for(let i=1;i<(autumn?143:31);i++){
     const x=random(i+761)*W,y=H*(.22+.78*random(i+1151)),a=random(1405+i)*tau;
     const r=.9+random(i+721)*5.61*y/H;
     oval(c,x-r*.74,y+r*.29,r*1.7,r*.54,'#1c140952',a*.174);
     oval(c,x,y,r*1.17,r*.57,i%4===0?'#eaca68':'#a6602b',a*.174);
     stroke(c,[x-r*1.78,y-r*.4,x+r,y],'#6138219c',.68)
    }
   })
  })
 }
 function leafPattern(){
  return lookup('dapple',()=>buf(860,241,c=>{
   for(let j=1;j<=620;j++){
    const x=random(j)*930-35,y=random(j+1659)*270-15;
    for(let n=0;n<15;n++){
     const angle=n*2.37,offset=random(420+j+n)*19,xx=x+cos(angle)*offset,yy=y+.49*sin(angle)*offset;
     const len=2+random(n+j)*15;
     oval(c,xx,yy,len,len*.29,j%5?'#14172229':'#59361c35',.13+.326*sin(21*j+7*n))
    }
   }
  }))
 }
 function ground(h,k,t,u,pan,base,focus,w,floorY){
  const weather=h.weather;
  const start=base-.029*u;
  g.save();
  g.globalAlpha=k===1?.96:.89;
  const slip=pan*u*.49;
  g.drawImage(surface(h,k,W/H),-.09*W+slip,start,W*1.18,max(.5,H-start));
  // Long angled shadows from trees along the high bank.
  for(let i=0;i<6;i++){
   const x=(.237*i+.081)*W+slip,y=base-.008*u;
   const fade=gradient(g,x-.107*u,y,x+.133*u,y+.212*u,'#251a2c00','#24182c41','#19102100');
   g.globalAlpha=.65*weather.sun;
   g.beginPath();g.moveTo(x-.018*u,y);g.lineTo(x+.026*u,y);
   g.lineTo(x-.52*u,H);g.lineTo(x-.738*u,H);g.closePath();g.fillStyle=fade;g.fill()
  }
  const shadow=leafPattern();
  g.globalAlpha=.76*weather.sun;
  g.drawImage(shadow,-.191*W+slip*1.3+.012*u*sin(t*.63),base-.018*u,W*1.4,H*.453);
  g.globalAlpha=1;
  if(weather.rain>.01){
   g.globalAlpha=.44*weather.rain;
   block(g,0,base,W,H,gradient(g,0,base,0,H,'#c9d6db','#484d5b','#152838'));
   g.globalAlpha=.3*weather.rain;
   for(let j=1;j<36;j++){
    const p=frac(t*.96+random(751+j));
    oval(g,W*random(595+j),base+(H-base)*random(857+j),u*(.002+p*.011),u*.001,'#edf0ef')
   }
  }
  if(h.objects.maple&&k===2){
   const x=.5*W+pan*u*.52+min(.409*W,.576*u)*.81;
   glow(g,x,base+.064*u,.11*u,.018*u,'#202317',.54)
  }
  g.restore()
 }
 function surroundings(h,k,t,base,u,pan,focus,floorY,w){
  const plant=h.objects.maple,sun=h.weather.sun;
  if(k===0&&h.objects.cafe){
   // Window-facing brass sign and bakery awning move as a unit.
   fascia(h,t,pan,base,u)
  }
  // A long shadow lands in front of the sitters, between the table and
  // the gravel. Keep it out of the bright rim light on faces.
  g.save();
  const dark=k===1?'.193':'.16';
  if(k===1||k===2&&h.objects.bench){
   for(const x of k===1?[-.397,-.35,0,.35,.397]:[-.427,.427]){
    const y=floorY-(k===1?.019:.004)*w,d=k===1&&x===0?.076:.017;
    const xx=focus+w*x;
    stroke(g,[xx,y,xx-w*.31,y+.105*w],'rgba(32,18,18,'+dark+')',w*d);
    glow(g,xx-.104*w,y+.034*w,.156*w,.018*w,'#130e0b',.27*sun)
   }
  }
  g.restore()
 }
 // The foliage nearest the lens crosses the bright sky in soft focus,
 // while the actors retain the full figure texture and lighting.
 function bough(h,k,t,u,pan){
  if(k===0||h.season==='winter')return;
  const leaf=images['leaf-3'];if(!leaf)return;
  const old=h.objects.maple?.age||0;
  const patch=lookup('fore '+h.season,()=>buf(511,225,(c,w,a)=>{
   c.save();c.translate(w,a);c.rotate(PI);c.drawImage(leaf,0,0,leaf.width,230,0,0,w,a);c.restore();
   c.globalCompositeOperation='source-atop';block(c,0,0,w,a,h.season==='autumn'?'#be6f253e':'#a2bd1e18')
  }));
  g.save();
  for(let i=0;i<2;i++){
   const sway=sin(t*.674+2.6*i)*h.weather.wind;
   const width=u*(k===1?1.4:i?.697+.679*ease(old/37):.95);
   g.save();
   g.translate((i?0:W)+pan*u*.86,(.009+.008*sway)*u);g.scale(i?1:-1,1);g.rotate(.027*sway);
   g.drawImage(patch,-.68*width,-.232*width,width,width*.439);g.restore()
  }
  g.restore()
 }
 function air(h,k,t,u){
  if(!h)return;
  const {sun,rain,snow,fog,wind}=h.weather;
  const dark=typeof Exposure!=='undefined'?Exposure.street({land:{harbour:true},history:h})?.dusk||0:0;
  g.save();
  if(h.season==='winter'){
   g.globalAlpha=.183;block(g,0,0,W,H,'#9ac0ed')
  }
  g.globalAlpha=min(.39,fog*.43);block(g,0,0,W,H,gradient(g,0,.1*H,0,H,'#d0d7dd','#efe3cf','#8f939c'));
  g.globalAlpha=rain*.228;block(g,0,0,W,H,'#1d3354');
  if(dark>.01){
   g.globalAlpha=.51*dark;block(g,0,0,W,H,gradient(g,0,0,0,H,'#101c47','#492340','#181326'));
  }
  g.globalAlpha=1;
  // Very few drifting leaves, with wind-dependent flutter.
  if(h.season==='autumn'&&k!==0){
   for(let i=0;i<9;i++){
    const scale=.003+random(47+i)*.006;
    const a=t*(.067+.06*random(13+i))+random(i+74),y=frac(a)*1.34-.16;
    const x=frac(random(i+397)+floor(a)*.39+.137*y+.028*sin(t+i));
    if(y>.97||y<0||abs(x-.5)<.258)continue;
    oval(g,W*x,H*y,u*scale,u*scale*(.14+.35*abs(cos(t*3+i))),i%3?'#c88c38e3':'#d5af50cf',t*1.88+i*1.54)
   }
  }
  if(snow>.02||rain>.02){
   const weight=rain+snow;
   g.globalAlpha=.345*weight;
   for(let i=0;i<252;i++){
    const v=frac(t*(rain?.768:.126)*(.58+random(3+i))+random(i+119));
    const x=frac(random(i+893)+v*.173*wind-.013*cos(1.3*t+i)),y=v*H;
    if(snow)circle(g,W*x,y,max(.6,u*(.00072+.00152*random(i))),'#f6f7ff');
    else stroke(g,[W*x,y,W*x+wind*u*.003,y+u*.021],'#eaf5ff',max(.65,u*.00094))
   }
  }
  g.restore()
 }
 return {sign,swallow,roll,garden,ground,surroundings,bough,air,crown,linden}
})();
