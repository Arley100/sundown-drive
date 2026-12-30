'use strict';
// One panoramic riverbank for the driving lens, the launch, the water
// sampler and the walking cameras. Heights are measured up from the quay.
// The changing outer lots and silhouettes are imagined, not a historical map.
const Riverfront=(()=>{
 const W=4704,H=628,base=477,F=1318;
 let last=null,plate=null,sector=null,material=null;
 const random=i=>{const t=Math.sin(747.237*i+151.621)*333.119;return t-Math.floor(t)};
 const era=y=>y<1912?0:y<1946?1:y<1967?2:y<2017?3:y<2064?4:y<2118?5:6;
 const key=h=>h?era(h.year)+'-'+h.season:'';
 function rules(h){
  const e=era(h?.year??2026);
  return {e,steam:e<2,glass:e>=3,wheel:e>=4,terraces:e>=5,tram:e>=6,
   ice:h?.season==='winter',honey:h?.season==='autumn',fresh:h?.season==='spring'}
 }
 function farSky(c,im,q){
  // A continuous run of atmospheric colour with broad cloud shelves.
  // Every seam between the directional cloud bands is mirrored.
  const noon=gradient(c,0,0,0,base,q.ice?'#5d819e':'#5584ac','#a2bbcf','#f7c999','#ffe6bc');
  c.fillStyle=noon;c.fillRect(0,0,W,base+1);
  for(let j=0;j<4;j++){
   c.save();c.translate((j+(j&1))*W*.25,0);c.scale(j%2?-1:1,1);
   c.globalAlpha=q.ice?.43:.75;
   c.drawImage(im,0,0,2880,274,0,-83,W*.25,461);
   c.restore()
  }
  c.fillStyle=gradient(c,0,225,0,375,'#f8ddbb00','#ffdeb73b','#ffddaeab','#ffdda9');
  c.fillRect(0,225,W,base-225);
  // A bright patch over the river is the source of sun on the façades.
  const glow=c.createRadialGradient(F*.79,332,0,F*.79,332,485);
  glow.addColorStop(0,'#fffeeece');glow.addColorStop(.17,'#fff2d994');glow.addColorStop(1,'#ffdda200');
  c.fillStyle=glow;c.fillRect(0,0,W,base);
  for(let n=0;n<4;n++){
   c.save();c.translate((n+(n&1))*W*.25,0);c.scale(n%2?-1:1,1);
   c.drawImage(im,0,731,2880,229,0,base,W*.25,H-base);c.restore()
  }
  for(let k=0;k<3;k++){
   const col=q.ice?['#b2b8c5','#909ba3','#7f878b']:['#caa5a1','#ad8e89','#897982'];
   c.beginPath();c.moveTo(0,base);
   for(let x=0;x<=W;x+=2){
    const u=x/W*2*Math.PI;
    const crest=.5+.5*Math.cos(2*u-2+k);
    const a=22*(3-k)+8+27*crest+18*Math.sin(11*u+4*k)+8*Math.sin(24*u+3*k)+3*Math.sin(53*u+k)+random((x%W)*53+k)*5;
    c.lineTo(x,base-a)
   }
   c.lineTo(W,base);c.closePath();c.fillStyle=col[k];c.fill()
  }
 }
 function farBlocks(c,q){
  // Distant warehouses, smokestacks and setback office buildings.
  for(let i=0;i<185;i++){
   const x=9+i*25.28,a=random(i*6+267),b=random(i*3+79);
   const cluster=Math.max(0,Math.sin((x+209)*.0094)*.57+.42*Math.cos(x*.031));
   const industrial=x>1110&&x<1742||x>3140&&x<3577;
   const n=8+19*b,y=base-33-(q.glass?48+cluster*129:22+cluster*(q.steam?33:55))*(.44+.66*a);
   if(q.steam&&industrial&&a>.7){
    c.fillStyle='#78534a';c.fillRect(x,y-61,5,110);c.fillRect(x-.5,y-62,6,3);
    c.fillStyle='#df916d';c.fillRect(x+3,y-60,2,83);
    for(let k=0;k<11;k++)circle(c,x-k*3,y-64-k*1.7,k*1.02+2,'#76627216')
   }
   if(!q.glass||b<.15){
    c.fillStyle='#93766a';c.fillRect(x,y,n,base-y);
    c.fillStyle='#dfad83';c.fillRect(x+n*.77,y,n*.23,base-y);
    for(let d=6;d<base-y-25;d+=7){
     c.fillStyle='#574e52';c.fillRect(x+3,y+d,n*.48,2.5)
    }
    continue
   }
   c.fillStyle=q.ice?'#7d8392':'#736774';c.fillRect(x,y,n,base-y);
   c.fillStyle='#b3a09d';c.fillRect(x+3,y-3,n*.58,3);
   c.fillStyle='#4b4857';c.fillRect(x+1,y+1,n*.55,base-y);
   c.fillStyle='#f3bd91';c.fillRect(x+n*.81,y+1,n*.19,base-y);
   for(let r=y+3;r<base-32;r+=4){
    c.fillStyle=random(r+i*29)>.85?'#dfaa8293':'#bec7d042';c.fillRect(x+1,r,n*.8,2)
   }
   for(let u=3;u<n*.81;u+=4){
    c.fillStyle='#969da796';c.fillRect(x+u,y,1,base-y)
   }
   if(q.terraces){
    c.fillStyle='#a3c2b2';c.fillRect(x+1,y-2,n-2,3);
    for(let u=1;u<n;u+=3)circle(c,x+u,y-2-random(i*56+u)*3,3,'#646c49')
   }
  }
  c.fillStyle=gradient(c,0,224,0,base,'#f5c39900','#f5c3994c','#f5c39965');c.fillRect(0,224,W,base-224)
 }
 function blocks(c,q){
  const sheet=images.regions1;
  for(let x=0,i=0;x<W;i++){
   const w=Math.min(W-x,25+Math.floor(random(7*i+62)*72)),n=random(i*41+3);
   const brick=n<.61,steps=q.e>1&&n>.25&&n<.76?1:0;
   const y=base-31-(21+31*random(i+170))-steps*20;
   const a=brick?'#78493e':'#bb9771';
   if(sheet){
    const u=brick?768:0,v=brick?0:512;
    c.drawImage(sheet,u,v,768,512,x,y+steps*20,w,base-y-steps*20-11);
    if(steps)c.drawImage(sheet,u,v+13,768,139,x,y,w,20)
   }else{c.fillStyle=a;c.fillRect(x,y,w,base-y)}
   c.fillStyle=n>.5?'#ffeda426':'#653d301e';c.fillRect(x,y,w,base-y);
   c.fillStyle='#221d2b59';c.fillRect(x,y,w*.124,base-y);c.fillRect(x,y,w,4);
   c.fillStyle=brick?'#a77865':'#daa77f';c.fillRect(x,y-2,w,2);
   c.fillStyle='#f8d5a7';c.fillRect(x+w-1,y-2,1,base-y);
   if(!brick){
    poly(c,[x,y-2,x+3,y-14,x+w-4,y-14,x+w,y-2],'#4a434a');
    c.fillStyle=q.ice?'#f9f3df':'#8a7571';c.fillRect(x+4,y-15,w-8,2);
    for(let u=6;u<w-10;u+=13){
     c.fillStyle='#ad9c8a';c.fillRect(x+u,y-10,5,7);
     c.fillStyle='#463840';c.fillRect(x+u+1,y-9,2.9,5)
    }
   }
   for(let k=0;k<2;k++){
    const u=x+w*(k?.81:.12),v=y-(brick?3:15)-3*random(i*17+k);
    c.fillStyle='#644644';c.fillRect(u,v-4,4,7);c.fillRect(u-1,v-4,6,1);
    c.fillStyle='#deb28c';c.fillRect(u+3,v-4,1,7)
   }
   x+=w
  }
  c.fillStyle=gradient(c,0,297,0,base,'#efbc9200','#efbc9247');c.fillRect(0,297,W,base-297)
 }
 function centre(c,q,im){
  // Hand-traced eaves retain the dome, cathedral and copper spire.
  // The skyline material is only this centre parcel. Newer towers
  // and the wheel cannot leak into a view from the steam period.
  c.save();c.translate(0,base);c.scale(F/1600,1.063);c.translate(0,-405);
  const cornice=[537,405,537,281,565,281,565,278,595,278,608,276,608,249,
   610,243,613,232,619,224,628,217,630,198,637,192,643,198,645,216,650,220,655,236,
   666,248,669,282,677,281,677,277,686,277,687,290,715,290,722,276,754,276,754,272,
   773,272,773,276,814,276,837,270,839,245,843,240,844,229,847,222,852,164,857,222,
   861,231,861,245,866,252,866,268,871,269,873,262,880,268,891,268,896,262,911,265,
   919,273,930,274,932,271,945,271,946,281,968,285,970,311,980,302,1003,293,1018,297,
   1040,299,1064,301,1065,222,1069,231,1081,233,1088,222,1088,273,1102,275,1105,257,
   1109,275,1117,270,1118,220,1124,234,1137,231,1140,221,1141,282,1163,287,1167,301,
   1184,301,1187,405];
  c.beginPath();
  for(let j=0;j<cornice.length;j+=2)c.lineTo(cornice[j],cornice[j+1]);
  c.closePath();
  if(q.glass){
   for(const [x,y,w] of [[539,222,10],[549,226,21],[570,234,19],[714,250,29],[742,236,34],
    [776,244,22],[798,257,32],[904,238,21],[925,229,38],[963,232,30],[993,242,11],[1018,279,46]]){
    // Add subpaths with matching winding.
    c.rect(x,y,w,317-y)
   }
  }
  c.clip();c.drawImage(im,0,0,1600,960/1.8);
  c.fillStyle=q.ice?'#a9b9dc42':q.honey?'#ffbd6a19':'#ffd59610';c.fillRect(530,110,680,296);
  c.restore();
  // Two sloping return walls at the ends of the old market avoid a
  // sheer edge where the newer cottages are set farther back.
  const sheet=images.regions1;
  for(const dir of [-1,1]){
   const x=dir===-1?445:973;
   const y=q.glass?339:370;
   c.save();c.translate(x,y);c.scale(dir,1);c.transform(1,.125,0,1,0,0);
   if(sheet)c.drawImage(sheet,768,0,768,512,0,0,42,base-y-12);
   c.fillStyle='#69444282';c.fillRect(0,0,42,base-y-12);
   c.fillStyle='#ffddb4';c.fillRect(0,0,42,1.3);
   c.fillStyle='#6e5144';c.fillRect(3,-4,9,4);c.fillRect(31,-6,3,6);
   c.restore()
  }
  if(q.wheel){
   // The skyline's wheel has its own rim, gondolas, pylons and silhouette.
   const x=1015,y=354,r=58;
   c.save();c.translate(x,0);c.scale(.632,1);c.translate(-x,0);
   for(const a of [-29,29])stroke(c,[x+a,base-23,x,y],'#fee6d6',3.2);
   c.strokeStyle='#69565a';c.lineWidth=3;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
   c.strokeStyle='#ffd6ae';c.lineWidth=1.9;c.stroke();
   for(let k=0;k<36;k++){
    const u=x+Math.sin(k*Math.PI/18)*r,v=y+Math.cos(k*Math.PI/18)*r;
    stroke(c,[x,y,u,v],'#f8ddc7b0',.9);
    c.fillStyle='#554554';c.fillRect(u-2,v-1,4,4.7);
    c.fillStyle='#ffdc9f';c.fillRect(u-2,v-.8,2.2,1.4)
   }
   circle(c,x,y,5,'#ecc294');c.restore()
  }
 }
 function edges(c,q){
  // Foreground plane of the distant quay. Piers, lights and trees
  // sit in front of the edge of each sampled building material.
  const leaf=images['leaf-3']||images['leaf-0'];
  const tree=leaf&&buf(124,98,p=>{
   p.drawImage(leaf,0,0,124,98);p.globalCompositeOperation='source-atop';
   p.fillStyle=q.ice?'#d8cfb7ba':q.honey?'#d4812570':q.fresh?'#b4cb6261':'#6a452642';
   p.fillRect(0,0,124,98)
  });
  c.fillStyle='#6d5851';c.fillRect(0,base-11,W,12);
  for(let x=0;x<W;x+=17){
   c.fillStyle=random(x*11)>.5?'#ab8971':'#89726a';c.fillRect(x,base-10,16,9);
   c.fillStyle='#eabc8c';c.fillRect(x,base-11,16,1.4)
  }
  for(let k=0;k<170;k++){
   const x=k*27.5+12+random(k+816)*4;
   // Keep the monuments visible through a window in the canopy.
   const shade=x>463&&x<956;
   const s=shade?15+random(84*k+2)*16:40+random(k*16+2)*45;
   if(!shade||q.ice||q.honey&&k%3===1){
    if(tree){
     const w=(.66+random(k*23)*.446)*s;
     c.save();c.translate(x,base-11);c.scale(k%2?1:-1,1);
     c.transform(1,0,.17*(random(k+321)-.42),1,0,0);
     c.drawImage(tree,-w*.56,-s,w,s);c.restore()
    }
    else circle(c,x,base-s*.76,s*.44,q.ice?'#c3b4ac':'#665d37')
   }
   if(k%2===1){
    c.fillStyle='#514548';c.fillRect(x+8,base-39,1.9,28);
    c.fillRect(x+7,base-42,4,5);c.fillStyle='#ffe0a1';c.fillRect(x+8,base-41,2,3);
    if(k%8===3){
     const gl=c.createRadialGradient(x+9,base-40,0,x+9,base-40,10);
     gl.addColorStop(0,'#ffc35393');gl.addColorStop(1,'#ff7b1600');
     c.fillStyle=gl;c.fillRect(x-1,base-50,20,20)
    }
   }
  }
  if(q.tram){
   for(let x=1430;x<2230;x+=45){
    stroke(c,[x,base-10,x,base-152],'#5e5556',6);
    stroke(c,[x-17,base-167,x,base-134,x+17,base-167],'#d2b9a1',3.5)
   }
   stroke(c,[1406,base-168,2221,base-168],'#544663',6);
   stroke(c,[1406,base-171,2221,base-171],'#e4c5ac',2)
  }
  // Aerial perspective. Fall-off changes with the season.
  c.fillStyle=gradient(c,0,38,0,base,'#f6ded700','#ffd8b502',q.ice?'#a7bcd496':'#feceac19',q.ice?'#e7e4ec9c':'#ffdfa733');
  c.fillRect(0,38,W,base-38);
  if(q.ice){
   c.fillStyle='#eee8e2';c.fillRect(0,base-12,W,3.5)
  }
 }
 // Lamplight is stored in the same cylindrical coordinates as the buildings.
 // Only texels touched by a light change at twilight. The originals come
 // from the day plate, never a previous frame or the previous visit.
 let lights=null;
 function sources(h){
  const q=rules(h),a=[],glass=q.glass;
  const add=(x,y,r,energy,zone,warm=1)=>a.push({x,y,r,energy,zone,warm});
  for(let k=1;k<170;k+=2){
   const x=k*27.5+21+random(k+816)*4;
   add(x,base-39.8,1.95,1,'lantern');
   add(x,base-39.8,9.6,.47,'aura',.83);
   if(q.e>0&&k%8===3)add(x,base-9,3.4,.51,'landing')
  }
  // The lighted dormers belong to the same renovation plan as blocks().
  for(let x=0,i=0;x<W;i++){
   const w=Math.min(W-x,25+Math.floor(random(7*i+62)*72)),n=random(i*41+3);
   const y=base-31-(21+31*random(i+170))-(q.e>1&&n>.25&&n<.76?20:0);
   if(n>=.61)for(let u=6;u<w-10;u+=13){
    const p=x+u+2.45;
    if((p<408||p>1031)&&random(i*19+u)>.4)add(p,y-6.5,2.04,.71,'dormer')
   }
   x+=w
  }
  // Warm pinpoints in the old central parcel. Keep the sky between the
  // spires clear. The wheel and back-row offices belong to later dates.
  const row=(x,y,count,gap,seed,r=1.91)=>{
   for(let j=0;j<count;j++){
    const n=random(318*seed+j);
    if(n<.42)continue;
    add((x+gap*j)*F/1600,base+(y-405)*1.063,r,.48+n*.44,'window',random(seed+j+303)>.86&&glass?.36:.93)
   }
  };
  row(614,257,6,8.2,98,2.25);
  for(const y of [301,315,330]){
   row(549,y,21,9.8,y);
   row(766,y,20,10.1,y+1)
  }
  for(const y of [282,299,326])for(const x of [1070,1122])row(x,y,3,6.7,y+x,2.14);
  for(const x of [850,857])row(x,249,1,0,x,2.36);
  if(glass){
   row(546,244,7,5.95,18,1.65);
   row(719,267,14,6.65,8,1.76);
   for(const y of [242,252,264])row(928,y,10,6.55,y,1.63)
  }
  if(q.wheel){
   for(let k=0;k<36;k++){
    const b=k*Math.PI/18,x=1015+.632*58*Math.sin(b),y=354+58*Math.cos(b);
    add(x,y,1.98,.92,'gondola',k%6?.88:.18);
    add(x,y,4.83,.35,'aura',k%6?.88:.33)
   }
   add(1015,354,4,.89,'hub');
   add(1015,354,14,.28,'aura')
  }
  return a
 }
 function twilight(h,q){
  if(!h)return 0;
  if(!q&&typeof Exposure!=='undefined')q=Exposure.street({land:{harbour:true},history:h});
  const dusk=q?.dusk??0,u=Math.max(0,Math.min(1,(dusk-.148)/.68));
  return Math.round(u*u*(3-2*u)*48)
 }
 function points(h){
  const id=key(h);
  if(lights?.id===id)return lights;
  const lamps=sources(h),cells=new Map(),bulbs=lamps.filter(p=>p.zone!=='aura');
  for(const {x,y,r,energy,warm,zone} of lamps){
   const start=zone==='window'||zone==='dormer'?.57*random(x*89+y*12):.02;
   const rgb=[169+86*warm,216+16*warm,253-138*warm];
   for(let j=Math.floor(y-r);j<=y+r;j++)for(let i=Math.floor(x-r);i<=x+r;i++){
    const d=((i+.5-x)**2+(j+.5-y)**2)/(r*r);
    if(d>=1)continue;
    const alpha=energy*(zone==='aura'?(1-d)**2/(1+5*d):Math.min(1,2.52*(1-d)));
    if(alpha<.008)continue;
    const at=j*W+i;
    if(!(cells.get(at)?.alpha>=alpha))cells.set(at,{alpha,rgb,start})
   }
  }
  const n=cells.size,index=new Uint32Array(n),ink=new Float32Array(n*5);
  let k=0;
  for(const [i,{rgb,alpha,start}] of cells){
   index[k]=i;
   ink.set([rgb[0],rgb[1],rgb[2],alpha,start],k*5);k++
  }
  return lights={id,index,ink,bulbs}
 }
 function power(f,ink,k){return ink[k+3]*Math.max(0,Math.min(1,(f/48-ink[k+4])*2.41))}
 function illuminate(sky,h,q){
  const step=twilight(h,q);
  if(sky.w!==W||sky.h!==H||!step&&!sky.lighting)return;
  const {data}=sky,grid=points(h),{index,ink}=grid;
  let rec=sky.lighting;
  if(rec?.grid!==grid){
   if(rec)rec.grid.index.forEach((p,i)=>data[p]=rec.clean[i]);
   rec=sky.lighting={grid,clean:index.map(i=>data[i]),step:-1}
  }
  if(step===rec.step)return;
  const clean=rec.clean;
  for(let i=0,k=0;i<index.length;i++,k+=5){
   const base=clean[i],a=power(step,ink,k);
   if(!a){data[index[i]]=base;continue}
   const r=base&255,g=base>>>8&255,b=base>>>16&255;
   data[index[i]]=0xff000000|(r+a*Math.max(0,ink[k]-r))|
    ((g+a*Math.max(0,ink[k+1]-g))<<8)|((b+a*Math.max(0,ink[k+2]-b))<<16)
  }
  rec.step=step
 }
 // A small emissive component survives the distance grade. Check depth
 // before the lens scatter so a tree, car or sail can shade a light.
 function scatter(c,sky,wx,view,kernel){
  const record=sky?.lighting;
  if(!record?.step||!kernel)return;
  const {w,h,cx,van,ky,roll,aim,F,depth,sx,sy,line}=view;
  const gain=(1-.66*wx.fog)*(1-.56*wx.rain)*(1-.47*wx.snow);
  const phase=Math.min(1,record.step/24),e=gain*phase;
  if(e<.012)return;
  c.save();c.globalCompositeOperation='lighter';
  for(const p of record.grid.bulbs){
   const a=p.x/W*2*Math.PI-aim;
   if(Math.cos(a)<.22)continue;
   const u=F*Math.tan(a),x=u+cx;
   if(x<0||x>=w)continue;
   const y=van+(p.y-line-u*roll)/ky;
   if(y<0||y>=h||depth[Math.floor(y)*w+Math.floor(x)]>.00001)continue;
   const broad=p.zone==='lantern',small=p.zone==='gondola'||p.zone==='hub';
   const radius=(broad?18:small?10:6)*(1+.5*wx.fog);
   const r=Math.max(2.6,Math.min(h*.036,radius/ky));
   const weight=small?.38:broad?.78:.41*Math.min(1,Math.max(0,(record.step/48-random(p.x*89+p.y*12)*.57)*2.41));
   if(!weight)continue;
   c.globalAlpha=weight*e*p.energy;
   c.drawImage(kernel,(x-r)*sx,(y-r)*sy,2*r*sx,2*r*sy)
  }
  c.restore()
 }
 let stopBand=-1;
 function lanterns(c,h,step){
  const {index,ink}=points(h);
  const top=269;
  const strip=buf(F,base-top,p=>{
   const img=p.createImageData(F,base-top);
   for(let i=0,k=0;i<index.length;i++,k+=5){
    const x=index[i]%W,y=Math.floor(index[i]/W)-top;
    if(x>=F||y<0||y>=base-top)continue;
    const j=4*(y*F+x),a=power(step,ink,k);
    img.data[j]=ink[k];img.data[j+1]=ink[k+1];img.data[j+2]=ink[k+2];img.data[j+3]=255*a
   }
   p.putImageData(img,0,0)
  });
  c.save();c.globalCompositeOperation='lighten';
  c.drawImage(strip,0,top*960/H,2880,(base-top)*960/H);c.restore()
 }
 function build(h,im){
  const stamp=key(h);
  if(stamp===last&&material===im)return;
  const q=rules(h);
  const roll=buf(W,H,c=>{
   farSky(c,im,q);farBlocks(c,q);blocks(c,q);centre(c,q,im);edges(c,q)
  });
  plate=roll;last=stamp;sector=null;material=im
 }
 function ring(h,im){build(h,im);return plate}
 function image(h,im){
  if(!h||!im)return im;
  build(h,im);
  const step=twilight(h);
  if(!sector||step!==stopBand){
   stopBand=step;
   sector=buf(2880,960,c=>{
    c.drawImage(plate,0,0,F,H,0,0,2880,960);
    if(step)lanterns(c,h,step)
   })
  }
  return sector
 }
 return {key,image,ring,rules,twilight,illuminate,sources,scatter}
})();
