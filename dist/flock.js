'use strict';
// The square is measured in heights of the camera's focus plane. Negative
// y is up. Feet are evaluated at touchdown and held in world coordinates
// until toe-off. The history clock, not a render counter, owns every bird.
const PortFlock=(()=>{
 const {min,max,sin,cos,PI,abs,floor,pow}=Math,tau=2*PI;
 const sat=x=>max(0,min(1,x)),S=x=>{x=sat(x);return x*x*(3-2*x)};
 const blend=(a,b,w)=>a+(b-a)*w,wrap=x=>x-floor(x);
 const drawOrder=[0,2,4,1,3];
 // Individual territories around crumbs. Each excursion has a walk,
 // a rest, a turn on the spot and a return along the other side.
 const territory=[[-.618,.016,.893,1],[-.317,.096,1.077,1],[-.024,.034,.917,-1],[.253,.113,1.026,1],[.598,.036,.987,-1]];
 function route(i,t){
  const time=t+i*3.471,half=4.73+.31*i;
  const q=time/half,parity=floor(q)%2===0?1:-1,z=(q-floor(q))*half;
  const distance=.094+.015*cos(i*2.5),dur=1.436+.14*sin(i);
  const flow=S(z/dur);
  const turn=S((z-half+.64)/.64);
  const side=territory[i][3]*parity;
  return {x:side*distance*(flow-.5),facing:cos(PI*turn)*side,turn:sin(PI*turn),
   p:flow,walk:S(z/.195)*S((dur-z)/.216),time:z,dur,seed:i,side}
 }
 const lateral=(i,t)=>.013*sin(.587*t+2*i);
 function ground(i,t){
  const a=route(i,t),interval=.558+.048*cos(i*2);
  const feet=[0,1].map(f=>{
   const q=(t+i*19.22)/interval+f*.5,last=(t-wrap(q)*interval);
   const u=wrap(q),lift=S((u-.586)/.414),back=route(i,last+.263*interval),next=route(i,last+1.263*interval);
   // There is a separate fixed projection for each splayed foot.
   const rate=1000/territory[i][2];
   const stride=(blend(back.x,next.x,lift)-a.x)*rate;
   const depth=(blend(lateral(i,last+.263*interval),lateral(i,last+1.263*interval),lift)-lateral(i,t))*rate;
   const active=max(a.walk,abs(next.x-back.x)*18,a.turn*.62);
   return {x:stride+(f?1:-1)*7,depth,lift:min(1,active)*sin(lift*PI)*12,stance:u<=.586}
  });
  const stop=S((a.time-a.dur+.12)/.5)*(1-a.turn)*S((4.73+.31*i-a.time-.29)/.72);
  const step=(t+i*19.22)/interval;
  const peck=pow(max(0,sin((t+i*2.87)*(5.3+i*.48))),2.12)*stop;
  const perch=sin((step+.13)*tau*2);
  return {...a,feet,peck,flex:a.walk*(1-cos((step+.18)*tau*2)),head:a.walk*perch,
   scan:sin(i+1.74*t)*sin(3.5*t)*stop,blink:wrap(.313*t+i*.186)>.974}
 }
 // A visitor can startle birds on the ground. An airborne bird finishes
 // its existing turn and landing. Cancel autonomous departures that would
 // have started during that same pass, including after a reload.
 function active(i,t,since=Infinity,aloft=0){
  const span=47.511+4*i,stamp=t+i*3.81;
  const natural=stamp-floor(stamp/span)*span-24.3-i*1.893;
  const flight=5.87+i*.233,delay=.091*(i%2?4-i:i);
  if(since>=0&&since<16&&!(aloft&(1<<i))){
   if(since<=delay+flight)return {start:since-delay,flight};
   if(natural>=0&&natural<flight&&since-natural<delay+flight)return {start:-1,flight}
  }
  return {start:natural,flight}
 }
 function takeOff(t,previous,site=1){
  const since=previous?t-previous.at/60:Infinity;
  if(since<7.33)return null;
  let mask=0;
  for(const i of site===1?drawOrder:[0,4]){
   const {start,flight}=active(i,t,since,previous?.air||0);
   if(start>=0&&start<flight)mask|=1<<i
  }
  return mask===(site===1?31:17)?null:mask
 }
 function bird(i,t,since=Infinity,site=1,aloft=0){
  const [x0,y0,size]=territory[i];
  const a=ground(i,t),s=site===1?1:.644;
  // An occasional arrival near the table or a visitor scattering the
  // group. The outer birds sense movement first. Most pecks are undisturbed.
  const {start,flight}=active(i,t,since,aloft);
  const q=sat(start/flight);
  const air=sin(PI*q),extend=S(min(start,flight-start)/.38);
  const bank=(x0<0?-1:1)*(1.68+.124*i);
  const lift=air*(.865+.127*sin(.71*i))+extend*.016;
  const x=x0+s*a.x+air*(bank*.73+sin(q*tau)*.154);
  const look=Math.sign(bank)*cos(PI*S((q-.341)/.318));
  return {...a,slot:i,x,y:y0+s*lateral(i,t),h:lift,extend,wing:sin(t*(28.37+i*.76)+i),
   zoom:size*s*(1-air*.607),look:blend(a.facing,look,extend),phase:q,since:start}
 }
 function oval(c,x,y,u,v,color,a=0){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,u,v,a,0,tau);c.fill()
 }
 function line(c,coords,width,color){
  c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(coords[0],coords[1]);
  for(let n=2;n<coords.length;n+=2)c.lineTo(coords[n],coords[n+1]);
  c.stroke()
 }
 function ramp(c,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
  return g
 }
 // Draw the grain once, in bone coordinates. The same feathers turn
 // with the shoulder, tail and throat through every time jump. Use a
 // local integer stream so drawing a different order won't alter a bird.
 function random(i){
  let n=113321+i*7649;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
 }
 function plumage(w,h,x,y,paint){
  const draw=c=>{
   c.scale(2,2);c.translate(x,y);c.lineCap='round';c.lineJoin='round';paint(c)
  };
  if(!offscreen)return buf(w*2,h*2,draw);
  const canvas=new OffscreenCanvas(w*2,h*2);
  draw(canvas.getContext('2d',{willReadFrequently:true}));
  return canvas
 }
 function grain(c,rnd,x,y,w,h,n,angle){
  for(let k=0;k<n;k++){
   const u=x+w*rnd(),v=y+h*rnd(),a=angle+.47*(rnd()-.5),l=1+2.8*rnd();
   line(c,[u,v,u+l*cos(a),v+l*sin(a)],.51+rnd()*.42,k%3?'#201a291b':'#fff8e629')
  }
 }
 const cache=[];
 function coat(i){
  if(cache[i])return cache[i];
  const white=i===2,dark=i===1||i===4,rnd=random(i);
  // Primaries taper along the tail. Two dark bars break into chequers
  // on the lead bird. Leave a pale edge on each overlapping covert.
  const folded=plumage(144,76,102,38,c=>{
   for(let k=0;k<9;k++){
    const x=-97+k*5.1,y=-13+k*3.1;
    c.beginPath();c.moveTo(-14,7+k);
    c.quadraticCurveTo(x+8,y+8,x,y);
    c.quadraticCurveTo(x+6,y-6,-8,-6+k);c.closePath();
    c.fillStyle=white?(k%2?'#b2a8a1':'#d7ccc4'):(k%2?'#3b353b':'#27242c');c.fill();
    line(c,[x+6,y,-27,4+k],.81,white?'#ffeede54':'#a2a6ba51')
   }
   c.beginPath();c.moveTo(-78,-10);c.bezierCurveTo(-38,-20,-14,-43,17,-23);
   c.bezierCurveTo(39,-8,25,16,-4,17);c.quadraticCurveTo(-33,19,-78,-10);
   c.fillStyle=ramp(c,-4,-30,-16,16,white?'#fff7e6':dark?'#9d9391':'#e6dbd4',white?'#e4dcd2':dark?'#5d5860':'#9a989d',white?'#b2a596':'#373440');c.fill();
   c.save();c.clip();
   for(let row=0;row<9;row++)for(let k=0;k<15;k++){
    const x=-79+7.9*k+2*rnd(),y=-29+row*5.4+rnd()*2+3*sin(.74*row+.025*x);
    const bar=abs(x+36+y*.46)<4.3||abs(x+53+y*.58)<3.72;
    const mark=!white&&(bar||(dark&&rnd()<(i===1?.56:.36)));
    const a=.07-.48*row/9+.2*(rnd()-.5);
    oval(c,x,y,10,3.9,mark?'#1313208a':white?'#84665936':'#2f2b4341',a);
    oval(c,x+1.2,y-.56,9.8,3.26,mark?'#22213180':white?'#fff8e7ad':'#cac5c555',a);
    line(c,[x-7,y-7*a,x+5,y+5*a],.45,mark?'#b7ac9c31':'#f6efe95f')
   }
   grain(c,rnd,-78,-32,110,53,480,-.15);
   c.fillStyle=ramp(c,0,-28,0,18,'#ffe5af70','#fff8e500','#3725332a','#1b1521a0');c.fillRect(-87,-33,121,56);
   c.restore()
  });
  const body=plumage(136,88,70,44,c=>{
   c.beginPath();c.moveTo(-56,-7);c.bezierCurveTo(-55,-23,-8,-36,29,-31);
   c.bezierCurveTo(64,-26,68,10,41,26);
   c.bezierCurveTo(1,54,-56,25,-56,-7);c.closePath();
   c.fillStyle=ramp(c,2,-37,-3,39,white?'#fff7e8':'#b4a598',white?'#e6dacf':'#655f67',white?'#bcae9f':'#4d4753',white?'#857b76':'#221e2a');c.fill();
   c.clip();grain(c,rnd,-53,-32,120,72,870,.43);
   // Plum to blue-grey iridescence at the fringe of the breast.
   if(!white){
    const g=c.createRadialGradient(35,-12,3,35,-12,46);
    g.addColorStop(0,'#38554b');g.addColorStop(.55,'#6d415dbe');g.addColorStop(1,'#522d5800');
    c.fillStyle=g;c.fillRect(-22,-55,90,104)
   }
   const cover=c.createRadialGradient(-24,1,8,-22,3,54);
   cover.addColorStop(0,'#17142387');cover.addColorStop(1,'#15091600');
   c.fillStyle=cover;c.fillRect(-69,-44,136,88)
  });
  // The neck is a truncated cone under the head. Its scallops are
  // small enough to read as a sheen at normal camera distances.
  const throat=plumage(64,84,32,16,c=>{
   c.beginPath();c.moveTo(-15,-3);
   c.bezierCurveTo(-16,12,-28,21,-29,40);
   c.bezierCurveTo(-30,70,30,70,29,40);
   c.bezierCurveTo(29,25,17,11,15,-3);c.closePath();
   c.fillStyle=ramp(c,0,0,0,59,white?'#ddd0c0':'#373745',white?'#e9ddd3':'#30534f',white?'#e6d8ca':'#46544d',white?'#d4c8c0':'#573950',white?'#b2a8a0':'#4d4753');c.fill();
   c.clip();
   for(let k=0;k<220;k++){
    const x=rnd()*56-28,y=rnd()*52+2,a=-.028*x;
    oval(c,x,y,2.71,2.02,white?'#69564620':'#19182760',a);
    oval(c,x,y-.76,2.68,2.25,white?'#ffffef81':k%4===0?'#afb9b247':y<33?'#3d958451':'#9d69855e',a)
   }
   grain(c,rnd,-27,1,54,48,370,1.37);
   c.fillStyle=ramp(c,-26,0,28,0,'#1713238a','#26233515','#fdebb924','#fff9ed4f','#160f1965');
   c.fillRect(-32,-9,64,75);
   c.globalCompositeOperation='destination-in';
   c.fillStyle=ramp(c,0,34,0,59,'#000','#000e','#0006','#0000');c.fillRect(-32,-12,64,80);
   c.fillStyle=ramp(c,-32,0,32,0,'#0004','#000f','#000','#000','#000f','#0004');
   c.fillRect(-32,-12,64,80)
  });
  const head=plumage(46,44,23,22,c=>{
   c.beginPath();c.moveTo(-18,-5);
   c.bezierCurveTo(-15,-19,9,-23,17,-8);c.bezierCurveTo(22,4,13,15,3,17);
   c.bezierCurveTo(-13,20,-22,11,-18,-5);
   c.fillStyle=ramp(c,4,-18,-7,18,white?'#fff7df':'#afa49e',white?'#eee3d3':'#5e5d66',white?'#d5c6b8':'#363646',white?'#b4a8a0':'#2d3038');c.fill();
   c.clip();grain(c,rnd,-20,-19,40,36,330,-.52);
   c.globalCompositeOperation='destination-in';c.fillStyle=ramp(c,0,2,0,18,'#000','#000f','#0005','#0000');
   c.fillRect(-21,-20,43,40)
  });
  const front=plumage(86,82,43,41,c=>{
   oval(c,0,0,36,37,ramp(c,0,-35,-3,36,white?'#fff7e9':'#776e74',white?'#dfd2c3':'#635165',white?'#958b80':'#2e2533'));
   c.clip();grain(c,rnd,-36,-32,72,72,390,1.2)
  });
  const flight=plumage(154,122,109,116,c=>{
   // A longer interrupted primary fan at the tip and a continuous
   // inner web at the wrist. The vanes lie over the leading shafts.
   for(let k=0;k<15;k++){
    const p=k/14,x=-103+134*p,y=-71-36*sin(PI*p*.92)+32*p*p;
    c.save();c.rotate(Math.atan2(y,x));const d=Math.hypot(x,y);
    c.beginPath();c.moveTo(-4,-10);c.bezierCurveTo(26,-16,d-24,-9,d,-2);
    c.quadraticCurveTo(d+4,0,d-1,2);c.bezierCurveTo(d-23,8,24,16,-6,10);c.closePath();
    c.fillStyle=ramp(c,0,-9,0,10,white?'#ffefdf':'#646373',white?'#d4c5b6':'#44404c',white?'#918787':'#282836');c.fill();
    line(c,[4,0,d*.72,-.45,d-5,-1],.84,white?'#fff7da90':'#a3a0a34c');
    c.restore()
   }
   c.beginPath();c.moveTo(-11,0);c.lineTo(-72,-63);c.quadraticCurveTo(-35,-86,21,-63);
   c.bezierCurveTo(36,-41,34,-21,13,-1);c.closePath();
   c.fillStyle=ramp(c,-33,-74,16,-7,white?'#b4a89e':'#2a2933',white?'#e6ded7':'#64646e',white?'#eee4d5':'#86848b',white?'#af9f8d':'#625c69');c.fill();
   c.clip();grain(c,rnd,-70,-80,110,74,500,1.17);
   for(let k=0;k<11;k++)oval(c,-60+7.55*k,-53-6*sin(k*.29),4.4,17,'#27202d35',-.81+.085*k)
  });
  return cache[i]={body,folded,throat,head,flight,front}
 }
 function flightWing(c,feather,a,high,near){
  const beat=a.wing,d=a.extend;
  if(d<.005)return;
  c.save();
  c.translate(-4*a.look+(near?1:-1)*6,high-14);
  c.rotate(a.look*(near?-.08:.19)+(near?-1:1)*.39*(1-abs(a.look)));
  // Fold back into the slipstream on the upstroke. Keep the sign
  // of the flap, so the wing passes through its edge-on view.
  const bank=1-abs(a.look);
  c.transform(d*.83*a.look,d*.43*bank,d*bank*(near?1:-1)*.76,d*(.91*beat+(near?.17:.36)),0,0);
  c.globalAlpha*=near?1:.91;
  c.drawImage(feather,-109,-116,154,122);
  c.restore()
 }
 function face(c,a,b,hx,hy,tilt){
  const dir=a.look,p=abs(dir),light=a.slot===2;
  c.save();c.translate(hx,hy);c.rotate(tilt);
  c.drawImage(b.head,-23,-22,46,44);
  // Both eyes are visible during a turn. The far eye rounds the
  // edge of the skull, while the near one stays behind the cere.
  for(const side of [-1,1]){
   const v=dir*side,facing=1-S((-v-.06)/.3);
   if(!facing)continue;
   const ex=side*(13.2-7.8*v),ey=-2.1;
   c.save();c.translate(ex,ey);c.scale(.7+.3*v,1);c.globalAlpha*=facing;
   oval(c,-.64,-.38,5.1,4.33,'#1d152042');
   if(a.blink)line(c,[-3,0,0,.51,3,.17],1.19,'#2c1e1a');
   else{
    oval(c,0,0,3.22,3.39,light?'#8d6456':'#ac8872');
    oval(c,0,0,2.76,2.84,'#301f1c');
    oval(c,0,0,2.29,2.4,light?'#765037':'#c58645');
    oval(c,dir*.34,0,1.55,1.67,'#14121b');
    oval(c,-.4,-.73,.67,.67,'#ffffdd')
   }
   c.restore()
  }
  const x=dir*13.3,y=2.1-.77*p;
  c.translate(x,y);
  const reach=dir*18.2,breadth=4.2*(1-p);
  c.beginPath();c.moveTo(-breadth,1);
  c.bezierCurveTo(reach*.18-breadth,1,reach*1.08-breadth*.34,4,reach,10);
  c.quadraticCurveTo(reach*.93+breadth,8,breadth,7);c.closePath();
  c.fillStyle=ramp(c,0,.5,0,10,light?'#bc8a70':'#7c6565','#443439','#131117');c.fill();
  line(c,[breadth*.32,5,reach*.51,6,reach,9.6],.88,'#19151d');
  oval(c,dir*2.42,1.3,4.55,2.16,'#b6a69a',dir*.27);
  oval(c,dir*2.11,.07,3.84,1.57,'#e3dcd1',dir*.23);
  oval(c,dir*4.59,1.68,1.09,.56,'#4e3c39',dir*.4);
  c.restore()
 }
 function paint(c,a,t,x,y,u,sun){
  const i=a.slot,scale=a.zoom*u*.001,air=a.extend,dir=a.look,profile=abs(dir),b=coat(i);
  const peck=a.peck*(1-air),nod=a.head*4.86;
  const lift=a.h*u,high=-54+a.flex*2.6+sin(4.21*t+i)*1.07+peck*9;
  const tilt=dir*(peck*.84-air*.113+.137*a.scan);
  const hx=dir*(42+nod+peck*27+air*28+a.scan*6);
  // Bring the tip to the crumb and hold it above the paving, even in
  // the last few degrees of the nod. The supporting feet never shift.
  const groundY=-1.1-31.5*dir*sin(tilt)-(12.1-.77*profile)*cos(tilt);
  const hy=blend(high-45+air*(15+23*profile)+a.scan*4,groundY,peck);
  c.save();c.translate(x,y);c.scale(scale,scale);c.lineCap='round';c.lineJoin='round';
  c.save();c.globalAlpha*=1-air*.926;
  c.save();c.rotate(-.095);c.scale(1,.146);
  const shade=c.createRadialGradient(-14,0,12,-35,0,108);
  shade.addColorStop(0,'#24171cb0');
  shade.addColorStop(.53,'rgba(32,20,28,'+(.19+.21*sun)+')');
  shade.addColorStop(1,'#24131b00');
  c.fillStyle=shade;c.fillRect(-148,-110,221,220);c.restore();
  for(const f of a.feet){
   if(f.lift<6)oval(c,f.x+dir*3,f.depth,13,2.65,'rgba(32,20,23,'+(.43-.066*f.lift)+')')
  }
  c.restore();
  c.translate(0,-lift/scale);
  for(let j=0;j<2;j++){
   const f=a.feet[j],x=blend(f.x,-dir*(46+j*4),air),y=(f.depth-f.lift)*(1-air)-1.6-29*air;
   const kx=blend(x,-dir*14,.71),ky=blend(y,high,.388);
   line(c,[dir*4,high,kx,ky,x,y],4.1,j?'#6a393c':'#4b282a');
   line(c,[kx,ky,x+1,y],2.85,j?'#cd6861':'#a2544e');
   for(let toe=-1;toe<=1;toe++){
    const dx=dir*(toe===-1?-6:11)+2*toe;
    line(c,[x,y,x+dx*.66,y-.83,x+dx,y+1.28+toe],2.08,'#b45d52')
   }
  }
  flightWing(c,b.flight,a,high,false);
  // Projecting the tail and wing with the signed facing keeps them
  // pointing away from the beak even across the front-on turn.
  c.save();c.translate(0,high);c.rotate(dir*(peck*.35-air*.085));
  c.scale(dir,1);
  if(profile>.04)for(let j=0;j<5;j++){
   oval(c,-67,-10+j*1.49,46-j*.88,4.47,i===2?(j%2?'#afa7a0':'#cbc1b8'):(j%2?'#373540':'#282632'),.17+j*.018)
  }
  c.restore();
  const side=S(profile/.53);
  if(side<1){
   c.save();c.translate(0,high+1);
   c.scale(1-.21*side*side,1-.17*side*side);
   c.drawImage(b.front,-43,-41,86,82);c.restore()
  }
  c.save();c.translate(-3*dir,high+1);c.globalAlpha*=S(profile/.24);
  c.rotate(dir*(-.081+peck*.285));c.scale((.43+.57*profile)*(dir<0?-1:1),.68+.32*side);
  c.drawImage(b.body,-70,-44,136,88);c.restore();
  const joint=dir*25,lean=Math.atan2(hx-joint,high-hy);
  const length=Math.hypot(hx-joint,hy-high);
  c.save();c.translate(hx,hy);c.rotate(lean);
  c.scale(.9+.055*profile,length/42);
  c.drawImage(b.throat,-32,-16,64,84);
  c.restore();
  c.save();c.translate(-10*dir,high-3);c.globalAlpha*=side*(1-air*.91);c.rotate(dir*(peck*.33-air*.15+.081));
  c.scale(dir,1);
  if(profile>.03)c.drawImage(b.folded,-102,-38,144,76);
  c.restore();
  flightWing(c,b.flight,a,high,true);
  face(c,a,b,hx,hy,tilt);
  c.restore()
 }
 function draw(c,h,m,t,focus,line,w,pan,W,H,u){
  const k=m.kind;
  if(k===2)return;
  const clock=m.portrait?(m.heldFlock??t):h.elapsed;
  const event=h.flock?.[k];
  const since=event?clock-event.at/60:Infinity;
  const rows=k===1?drawOrder:[0,4];
  const zoom=min(1.04,max(.53,w/u*1.094));
  const y0=k===1?min(H-u*.165,line+.024*u):min(H-u*.112,line+.02*u);
  const origin=W*.5+pan*u*.724;
  for(const i of rows){
   const a=bird(i,clock,since,k,event?.air||0);
   const off=k===1?a.x*zoom:territory[i][0]*1.182+(a.x-territory[i][0])*zoom;
   const x=origin+u*off,y=y0+a.y*u*zoom;
   if(x<-.26*u||x>W+.26*u)continue;
   paint(c,a,clock,x,y,u*zoom,h.weather.sun)
  }
 }
 // The material worker receives a slot number only. Both the direct
 // renderer and the worker execute coat() with read-friendly surfaces.
 const offscreen=typeof DedicatedWorkerGlobalScope!=='undefined'&&self instanceof DedicatedWorkerGlobalScope;
 const surfaces={body:[272,176],folded:[288,152],throat:[128,168],head:[92,88],flight:[308,244],front:[172,164]};
 const parts=Object.keys(surfaces);
 if(offscreen)self.onmessage=({data:i})=>{
  if(!Number.isInteger(i)||i<0||i>=territory.length)return;
  const bird=coat(i),tiles=parts.map(k=>bird[k].transferToImageBitmap());
  cache[i]=null;
  self.postMessage({i,tiles},tiles)
 };
 // Prioritise the two birds that also visit the café. A direct draw
 // wins a race with the worker and retains its own surfaces.
 draw.coats={
  next:()=>[0,4,2,1,3].find(i=>!cache[i]),
  accept(i,tiles){
   if(cache[i])return false;
   if(!Array.isArray(tiles)||tiles.length!==parts.length)return false;
   const ready={};
   for(let n=0;n<parts.length;n++){
    const k=parts[n],tile=tiles[n],[w,h]=surfaces[k];
    if(!(tile instanceof ImageBitmap)||tile.width!==w||tile.height!==h)return false;
    ready[k]=tile
   }
   cache[i]=ready;return true
  }
 };
 return {ground,bird,route,draw,takeOff}
})();
if(typeof module==='object'&&module.exports)module.exports=PortFlock;
