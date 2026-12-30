'use strict';
// From a pencil on a napkin to the mark on a fourth-generation menu.
// The same paths are used at all four dates, at a constant optical centre.
const Keepsake=(()=>{
 const available=(h,k)=>k===0&&!!h?.objects.sketch&&!!h.objects.cafe;
 function edition(h){
  const s=h?.objects.sketch;
  if(!available(h,0))return null;
  return s.state==='menu'?'menu':s.state==='framed'?'glass':h.objects.cafe.state==='print studio'?'proof':'pencil'
 }
 const labels={pencil:'Two coffees',proof:'The first print',glass:'Under glass',menu:'A table for two'};
 function random(n=4134){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
 function rect(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function wash(c,x,y,X,Y,...col){
  const g=c.createLinearGradient(x,y,X,Y);col.forEach((s,i)=>g.addColorStop(i/(col.length-1),s));return g
 }
 function oval(c,x,y,w,h,col,stroke,lw=1,a=0){
  c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);
  if(col){c.fillStyle=col;c.fill()}
  if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}
 }
 function line(c,col,n,...points){
  c.strokeStyle=col;c.lineWidth=n;c.beginPath();c.moveTo(points[0],points[1]);
  for(let k=2;k<points.length;k+=2)c.lineTo(points[k],points[k+1]);c.stroke()
 }
 function text(c,s,x,y,font,col,align='center'){
  c.fillStyle=col;c.font=font;c.textAlign=align;c.fillText(s,x,y)
 }
 function swallow(c,x,y,w,ink,rust){
  c.save();c.translate(x,y);c.scale(w,w);c.rotate(-.188);
  c.fillStyle=ink;c.beginPath();c.moveTo(-24,-5);
  c.bezierCurveTo(-33,-19,-32,-42,-84,-64);
  c.bezierCurveTo(-32,-60,0,-41,10,-11);
  c.bezierCurveTo(28,-12,33,-27,48,-16);
  c.lineTo(63,-15);c.lineTo(49,-10);
  c.bezierCurveTo(43,1,28,9,5,10);
  c.bezierCurveTo(-23,55,-54,54,-84,60);
  c.bezierCurveTo(-48,41,-34,30,-24,11);
  c.bezierCurveTo(-50,11,-73,35,-120,36);
  c.quadraticCurveTo(-62,19,-54,3);
  c.quadraticCurveTo(-87,-13,-115,-38);
  c.bezierCurveTo(-80,-21,-58,-7,-24,-5);
  c.fill();
  c.beginPath();c.moveTo(-15,2);c.quadraticCurveTo(3,13,34,-1);c.quadraticCurveTo(26,-14,-15,2);
  c.fillStyle='#fff1cc';c.fill();
  oval(c,32,-7,8.6,4.8,rust);oval(c,42,-14,1.9,1.45,'#fdf5db');
  for(let i=0;i<6;i++){
   const t=i*3.1;
   line(c,'#fbeabc79',.87,-63+t,-55+t*.23,-39+t,-39,-31+t,-19);
   line(c,'#fdffdc6b',.83,-66+t,53-t*.27,-34+t,32,-23+t,19)
  }
  c.restore()
 }
 function cup(c,x,y,flip,ink,rust,paper){
  c.save();c.translate(x,y);c.scale(flip,1);
  oval(c,0,8,46,9,paper,ink,1.6);oval(c,-2,7,33,5,null,rust,1);
  oval(c,31,-14,9,8,null,ink,3.1,-.61);oval(c,31,-14,8,6.4,null,paper,1.2,-.61);
  c.beginPath();c.moveTo(-29,-26);c.bezierCurveTo(-28,18,26,21,29,-26);
  c.fillStyle=paper;c.fill();c.strokeStyle=ink;c.lineWidth=2;c.stroke();
  oval(c,0,-26,29,7,paper,ink,1.7);oval(c,0,-24,25,4,rust,ink,.8);
  oval(c,3,-24,16,2.9,ink);line(c,rust,1.6,-28,-18,0,-13,28,-18);
  for(let j=0;j<11;j++)line(c,ink,.88,14-j*1.6,2+j*.29,26-j*1.22,-16+j*1.2);
  for(let j=0;j<2;j++){
   c.beginPath();c.moveTo(-2-j*9,-37);
   c.bezierCurveTo(22,-54,-17,-56*j*.22-54,5-j*12,-76-j*10);
   c.lineWidth=j?1:1.72;c.strokeStyle=ink;c.stroke()
  }
  c.restore()
 }
 // The view from the table, drawn from memory. Keep registration of the
 // bell towers, sun, flight and cups even when the type and inks change.
 function etch(c,mode){
  const pencil=mode==='pencil'||mode==='glass',menu=mode==='menu';
  const ink=pencil?'#4a4136':menu?'#1d4942':'#19354b',rust=pencil?'#9b603c':menu?'#9c4827':'#b24325';
  const paper=pencil?'#f6e7c9':'#fff3d3',r=random(211);
  c.save();c.lineJoin='round';c.lineCap='round';
  oval(c,321,157,72,72,pencil?'#db985f42':menu?'#e2aa61ad':'#e1723e');
  for(let i=0;i<32;i++){
   const dx=72*Math.sin(Math.acos((i-16)/16));
   line(c,pencil?'#95644147':'#fff6dea1',.65,324-dx,85+4.5*i,319+dx,85+4.5*i)
  }
  c.save();c.translate(123,181);
  for(let j=0;j<20;j++){
   const x=17*j,y=8-r()*15,h=12+26*r();
   if(j===3||j===5||j===11||j===13){
    const ht=h+12+r()*14;
    line(c,ink,2,x-1,32,x,-ht,x+11,-ht,x+13,32);
    line(c,rust,2,x,-ht-1,x+5,-ht-23,x+12,-ht-1);
    line(c,ink,1,x+5,-ht-35,x+5,-ht-5);
    for(let k=0;k<6;k++)line(c,ink,1,x+8+k*.24,-ht+9*k,x+10,-ht+9*k+5)
   }else{
    rect(c,x,-h+y,15,32+h-y,paper);
    line(c,ink,1.45,x,29,x,-h+y,x+16,-h+y,x+16,31);
    for(let k=0;k<4;k++)for(let l=0;l<3;l++)
     if(y-h+k*11+8<30&&r()>.16)rect(c,x+2+l*4,-h+y+k*11+4,1.8,3+r()*3,ink)
   }
  }
  line(c,ink,2.5,-15,32,361,32);
  for(let i=0;i<95;i++){
   const x=345*r(),y=35+65*r();line(c,r()>.31?ink:rust,.41+r(),x,y,x+3+r()*22,y-r())
  }
  line(c,ink,1.8,160,53,190,52,177,58,165,57,160,53,174,24,174,52,189,51,178,32);
  c.restore();
  c.save();c.translate(0,menu?-4:0);
  line(c,ink,1.8,70,304,533,302);line(c,ink,.7,108,308,506,306);
  cup(c,263,290,-1,ink,rust,paper);cup(c,360,286,1,ink,rust,paper);
  c.restore();swallow(c,444,95,.94,ink,rust);
  if(menu){
   text(c,'L’Hirondelle',200,80,'italic bold 39px Georgia,serif',ink);
   text(c,'DEUX CAFÉS    /    UN PAIN AU MIEL',300,340,'bold 15px DM,sans-serif',rust);
   text(c,'VIEUX-PORT     •     MONTRÉAL',300,366,'11px Mono,monospace',ink)
  }else{
   c.save();c.translate(64,93);c.rotate(-.09);
   text(c,pencil?'Pour Noé':'Les deux cafés',0,0,'bold 39px Hand,cursive',ink,'left');
   c.restore();
   text(c,mode==='proof'?'4   /   25':'17. IX. 21',92,350,'bold 26px Hand,cursive',ink,'left');
   text(c,'Mina',497,349,'bold 35px Hand,cursive',ink,'right');
   line(c,rust,1.3,442,356,519,342);
   if(!pencil)text(c,'ATELIER   •   MONTRÉAL',300,351,'12px Mono,monospace',ink)
  }
  c.restore()
 }
 function surface(w,h,k,draw){
  const image=document.createElement('canvas');image.width=Math.ceil(k*w);image.height=Math.ceil(k*h);
  const c=image.getContext('2d');c.scale(k,k);draw(c);return image
 }
 function sheet(c,mode){
  const r=random(26);
  rect(c,0,0,600,390,wash(c,0,20,570,353,...(mode==='glass'?['#d2b283','#fae9bd','#e1bc83']:
   mode==='menu'?['#fff4dc','#f3e0b7','#e4c78e']:['#ffeccf','#fff6da','#e4c69b'])));
  if(mode==='menu'||mode==='proof'){
   const ink=mode==='menu'?'#395b4d':'#ad482e';
   for(const [d,opacity] of [[16,1],[21,.55]]){
    c.globalAlpha=opacity;c.strokeStyle=ink;c.lineWidth=d===16?1.3:.78;
    c.strokeRect(d,d,600-2*d,390-2*d);
    for(let j=0;j<4;j++)oval(c,j%2?600-d:d,j<2?d:390-d,3.6,3.6,ink)
   }
   c.globalAlpha=1
  }else{
   for(let i=0;i<800;i++){
    const a=r()*6.28,R=57+2*r();
    line(c,'#9b591a15',.7+r()*2,61+R*Math.cos(a),264+R*Math.sin(a),61+R*Math.cos(a+.04),264+R*Math.sin(a+.04))
   }
   oval(c,104,323,4.3,3.2,'#853f1442');oval(c,117,328,2,1.6,'#853f1448')
  }
  etch(c,mode);
  if(mode!=='proof'){
   const n=mode==='menu'?1:2;
   for(let i=0;i<n;i++){
    const x=i?201:mode==='menu'?300:401;
    rect(c,x-13,0,27,390,wash(c,x-13,0,x+14,0,'#b2744100','#a2602b19','#7040172b','#ffffff58','#ae794300'))
   }
  }
  for(let i=0;i<7600;i++){
   const x=600*r(),y=390*r(),l=r();
   line(c,r()<.5?'#6a3b1615':'#fffef733',.24+r()*.65,x,y,x+3*l,y+r()-.47)
  }
 }
 function pencil(c,x,y,a){
  c.save();c.translate(x,y);c.rotate(a);
  line(c,'#1f0e0948',18,8,7,293,8);
  line(c,'#1f0e094a',15,3,4,294,4);
  rect(c,26,-7,257,14,wash(c,0,-7,0,7,'#a04718','#eb9a36','#ffb749','#a8501e','#773415'));
  line(c,'#ffdf8d',.93,28,-4,276,-4);
  rect(c,277,-7,16,14,wash(c,0,-7,0,7,'#3d2822','#ffdfa8','#755840','#4a2922'));
  rect(c,293,-6.5,10,13,'#903429');
  c.beginPath();c.moveTo(0,0);c.lineTo(27,-7);c.lineTo(27,7);c.closePath();
  c.fillStyle=wash(c,0,-7,0,7,'#b27847','#f7ce8c','#855337');c.fill();line(c,'#36231e',2,0,0,7,0);
  text(c,'2B    •    MONTRÉAL',225,2.5,'6px Mono,monospace','#54220e');c.restore()
 }
 function ceramic(c,x,y,scale){
  c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(.72);
  const w=wash(c,-84,0,84,36,'#c5b9ac','#fff3d3','#fff9e7','#ddb795','#986a4a');
  for(let i=5;i>=0;i--)oval(c,18-2*i,12-i,100+i*1.44,100+i*1.84,'#22160e17');
  oval(c,0,0,99,99,w,'#d9bc9d',2);oval(c,0,0,92,92,null,'#955934',1.4);oval(c,0,0,89,89,null,'#a3764a',.64);
  oval(c,6,2,76,76,wash(c,-53,-50,46,70,'#996746','#937051','#f9dfc1'));
  oval(c,66,0,23,11,null,'#694531',10);oval(c,67,-3,23,11,null,w,10);
  oval(c,0,0,59,59,w,'#f7ead9',1.4);oval(c,-2,-3,54,54,wash(c,-40,-42,32,37,'#452519','#8a4020','#ca8b4c','#c5803f'));
  oval(c,-1,-2,48,48,wash(c,-44,-18,30,52,'#200f0b','#39170c','#682b13'));
  const r=random(15);for(let j=0;j<234;j++){
   const t=r()*6.283,R=43+9*r();oval(c,-1+R*Math.cos(t),-2+R*Math.sin(t),.5+r()*1.4,.75+r()*.82,'#ecb77170')
  }
  c.save();c.rotate(-.36);
  for(let j=0;j<3;j++)rect(c,-31+j*12,-30,9.5,18,'#fbe5c82b');c.restore();
  c.restore()
 }
 function planks(c){
  const r=random(44);
  for(let i=0;i<8;i++){
   const Y=i*132;
   rect(c,0,Y,1520,132,wash(c,0,Y,0,Y+132,'#5d3522','#74432b','#935636','#6c3e2a','#82482c'));
   for(let j=0;j<410;j++){
    const y=Y+130*r(),x=r()*1580-210;
    line(c,r()<.44?'#edaf7940':'#33130745',.4+1.12*r(),x,y,x+140*r(),y+1.5*r(),x+200+330*r(),y+2*r())
   }
   line(c,'#170b07',3,0,Y+1,1520,Y+1);line(c,'#ccb185',.6,0,Y+4,1520,Y+4)
  }
 }
 function flower(c,x,y,w,a){
  c.save();c.translate(x,y);c.rotate(a);c.scale(w,w);
  line(c,'#3c462b',3,0,117,6,64,0,0);
  for(let i=0;i<6;i++)oval(c,i%2?-10:15,35+i*12,17,6,i%2?'#526039':'#75703a',null,0,i%2?.77:-.57);
  for(let j=0;j<18;j++){
   c.rotate(2.4);oval(c,-14+j*.22,0,13-j*.25,5,['#c7651a','#feb437','#e78d29','#ffe099'][j%4],'#b74513',.5)
  }
  oval(c,0,0,9,9,'#93401d','#ffb72c',2);c.restore()
 }
 // Only the current material set is retained. The visible curve of the
 // page is animated independently from the table, pencil and porcelain.
 let cache=null;
 function materials(mode,k){
  if(cache?.mode===mode&&cache.k===k)return cache;
  const page=surface(600,390,k,c=>sheet(c,mode));
  const desk=surface(1520,1040,Math.min(k,1.5),c=>{
   planks(c);c.translate(760,520);
   if(mode==='glass'){
    for(const [w,h,colour] of [[355,251,'#241208'],[349,245,'#b27d47'],[344,240,'#4a2415'],[337,233,'#b48755'],[332,228,'#422313'],[329,225,'#f6e3bc']]){
     rect(c,-w,-h,w*2,h*2,colour)
    }
    for(const i of [-1,1])for(const j of [-1,1]){
     oval(c,343*i,239*j,5,5,'#ba8140','#3c1f14',1.5);
     line(c,'#4c3424',1.2,343*i-2,239*j-2,343*i+2,239*j+2)
    }
    flower(c,-316,119,.68,.7);return
   }
   ceramic(c,-402,-127,.94);
   if(mode==='pencil'||mode==='menu')ceramic(c,422,168,1.14);
   if(mode!=='menu')pencil(c,246,-229,3.031);
   if(mode==='proof'){
    oval(c,425,-121,97,97,'#2f251ec7','#d49a63',5);oval(c,417,-130,81,81,'#102c44','#7d603f',3);
    pencil(c,319,143,-.93)
   }else if(mode==='menu'){
    flower(c,341,-151,1.28,-.45);flower(c,405,-188,1.03,.29)
   }
   if(mode==='pencil')for(let i=0;i<3;i++)oval(c,-309-24*i,89+13*i,10,6,'#4e2010','#9c5e35',1.5,-1+i*2)
  });
  return cache={page,desk,mode,k}
 }
 function light(c,t,h,glass){
  const r=random(378);
  const a=.19*Math.sin(t*.59),cool=h.weather?.snow||h.weather?.rain;
  if(glass){
   c.save();c.beginPath();c.rect(-329,-225,658,450);c.clip();
   c.transform(1,.12,-.47,1,31*a,-15);
   for(let i=0;i<4;i++)for(let j=0;j<2;j++)
    rect(c,-449+i*157,-284+249*j,147,233,'#ebece826');
   c.restore()
  }
  rect(c,-950,-1800,1900,3600,wash(c,-439,-306,435,263,cool?'#405c695e':'#ffcf793b','#fbaf5d05','#2c172563'));
  for(let i=0;i<45;i++){
   const side=i%2?1:-1,x=side*(288+181*r()+16*a)+17*Math.sin(t*.78+i),
    y=-203+200*r()+Math.cos(t*.8+i)*14,sz=27+r()*44;
   c.save();c.translate(x,y);c.rotate(.8+a+side*(i%6)*.483);c.scale(1,.52);
   const gradient=c.createRadialGradient(0,0,0,0,0,sz);
   gradient.addColorStop(0,'#15142242');gradient.addColorStop(.55,'#25192331');gradient.addColorStop(1,'#17152400');
   oval(c,0,0,sz,sz,gradient);c.restore()
  }
 }
 function paint(c,h,t,W,H){
  const mode=edition(h),glass=mode==='glass';
  const scale=Math.min(W/771,H/602);
  const {desk,page,k}=materials(mode,Math.min(4,Math.max(1,Math.ceil(scale))));
  c.save();
  c.fillStyle='#42251b';c.fillRect(0,0,W,H);c.translate(.5*W,.462*H);
  c.scale(scale,scale*.961);c.rotate(glass?-.017:-.086);c.transform(1,0,.041,1,0,0);
  // Board repeats beyond the two reference edges only on wide or upright screens.
  const dx=Math.ceil((W/scale-1470)/2900),dy=Math.ceil((H/scale-850)/1780);
  c.drawImage(desk,-760,-520,1520,1040);
  for(let i=-dx;i<=dx;i++)for(let j=-dy;j<=dy;j++)if(i||j){
   const sw=i?220:1520,sh=j?174:1040;
   c.drawImage(desk,0,0,desk.width*sw/1520,desk.height*sh/1040,1520*i-760,1040*j-520,1520,1040)
  }
  const breeze=glass?0:.63+.23*Math.cos(t*2.12)+.14*Math.sin(t*4.7);
  if(!glass){
   for(let i=0;i<7;i++)rect(c,-297+i,-191+i,600+2*breeze,391+2*breeze,'#31120420')
  }
  if(glass)c.drawImage(page,-300,-195,600,390);
  else{
   const stripe=10;
   // A rolled paper edge rises as it catches the breeze. Only the outer
   // margin bends. Both the cups and the swallow keep their registration.
   c.drawImage(page,0,0,k*490,k*390,-300,-195,490.35,390);
   const lift=x=>Math.pow((x-490)/110,2)*(5+10*breeze);
   for(let x=490;x<600;x+=stripe){
    const a=lift(x),b=lift(x+stripe);
    c.save();c.transform(1,(a-b)/stripe,0,1,x-300,-195-a);
    c.drawImage(page,x*k,0,stripe*k,390*k,0,0,stripe+.29,390);
    rect(c,0,0,stripe+.25,390,'rgba(255,248,211,'+(a/81)+')');c.restore()
   }
  }
  light(c,t,h,glass);c.restore()
 }
 return {edition,available,paint,label:h=>labels[edition(h)]}
})();
if(typeof module==='object'&&module.exports&&typeof document==='undefined')module.exports=Keepsake;
