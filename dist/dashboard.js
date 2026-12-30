'use strict';
// A stationary interior in column coordinates. The crescent reflection and
// shifting sunlight use Cabin's view direction and tyre clock. The upholstery
// never follows steering. All fibre, knurling and fine machining bake once.
const Dashboard=(()=>{
 const {cos,sin,PI,abs,min,max,exp}=Math;
 function stops(g,colors){
  colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a));
  return g
 }
 const line=(c,x,y,u,v,...a)=>stops(c.createLinearGradient(x,y,u,v),a);
 const shade=(c,x,y,w,...a)=>stops(c.createRadialGradient(x,y,.2,x,y,w),a);
 function ribbon(c,a,ink,width=1){
  c.beginPath();c.moveTo(a[0],a[1]);
  for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
  c.lineWidth=width;c.strokeStyle=ink;c.stroke()
 }
 function oval(c,x,y,w,h,ink){
  c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);
  if(ink){c.fillStyle=ink;c.fill()}
 }
 function arc(c,x,y,r,from,to,ink,width){
  c.beginPath();c.arc(x,y,r,from,to);
  c.lineWidth=width;c.strokeStyle=ink;c.stroke()
 }
 function silver(c,x,y,r,night=false){
  return night?line(c,x-.61*r,y-.81*r,x+.35*r,y+r,'#4a5669','#b6bfcd','#485669','#171927','#171925','#847970','#3f4b5e','#e1965e','#151825'):
   line(c,x-.58*r,y-.88*r,x+.31*r,y+r,'#857162','#efd8b7','#a59f96','#353632','#252320','#423c37','#c8af94','#594938','#302925')
 }
 function vent(c,x,y,r,night){
  c.save();c.translate(x,y);c.scale(r/93,.901*r/93);
  oval(c,5,14,133,127,shade(c,5,14,130,'#040205ed','#030103b5','#07041000'));
  oval(c,0,0,97,97,'#0e0b0c');oval(c,0,0,94,94,silver(c,0,0,91,night));
  oval(c,0,0,91,91,'#151412');oval(c,0,0,89,89,silver(c,0,10,92,night));
  oval(c,0,0,82,82,line(c,-72,-44,65,55,'#11100f','#403c38','#211f1e','#3c3734','#131111'));
  oval(c,0,0,79,79,'#0a080a');oval(c,-3,1,75,75,silver(c,-11,12,84,night));
  oval(c,0,0,69,69,'#080707');
  arc(c,0,0,88,3.39,4.64,'#fff1d69c',1.5);
  arc(c,0,0,83,1.18,2.11,'#e8d8c08b',1.6);
  arc(c,0,0,73,.54,1.97,night?'#ee995b8c':'#f3c89284',1.3);
  for(let i=-3;i<=3;i++){
   const dy=i*17,r=Math.sqrt(69*69-dy*dy)-1;
   const a=night?'#606779':'#736962';
   ribbon(c,[-r,dy-3,-6,dy-4,r,dy-2],'#1e1c1c',8);
   ribbon(c,[-r,dy-6,-6,dy-7,r,dy-5],line(c,-r,0,r,0,'#252427',a,'#393733','#2a2724'),1.9)
  }
  oval(c,-1,-1,22,16,'#07070a95');
  c.fillStyle=line(c,0,-12,0,9,'#322d2a','#888076','#1f1f1e','#11100f','#46413c');
  c.fillRect(-18,-10,35,18);
  ribbon(c,[-17,-8,16,-8],'#ccc2ae',1.17);
  for(let i=-4;i<=4;i++)ribbon(c,[i*3.4,-5,i*3.4+1.4,5],'#080807',1.56);
  c.restore()
 }
 function control(c,x,y,r,night,selected){
  c.save();c.translate(x,y);c.scale(r/32,r/34);
  oval(c,8,12,56,56,shade(c,8,12,56,'#070508e5','#070308c9','#10080600'));
  oval(c,0,0,34,34,'#09070a');
  oval(c,0,0,31.5,31.5,silver(c,0,0,29,night));oval(c,0,0,29.1,29.1,'#12100f');
  oval(c,0,1,24,24,silver(c,-2,3,26,night));
  for(let j=0;j<65;j++){
   const a=j*2*PI/65;
   ribbon(c,[18*cos(a)-3,18*sin(a),23*cos(a),23*sin(a)+1],j%2?'#211b188b':'#150e0e88',1.18)
  }
  oval(c,-3,-1,20,20,silver(c,-8,-4,20,night));
  oval(c,-3,-1,17,17,line(c,-11,-19,11,13,'#29262a','#0b0a0b','#040406'));
  const theta=selected?-1.18:-1.91;
  ribbon(c,[-3+9*cos(theta),-1+9*sin(theta),-3+16*cos(theta),-1+16*sin(theta)],selected?'#ffb56c':'#dccebb',2.46);
  oval(c,-12,-18,4,.8,'#fff1cd9a');c.restore()
 }
 function trim(c,b,night){
  c.save();
  let seed=7931;
  const unit=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  // Long horizontal cut of smoked walnut. Dark pores follow the curvature
  // of the fascia. The changes in grain are stable across every redraw.
  c.beginPath();c.moveTo(-b,575);c.lineTo(-b,-158);
  c.bezierCurveTo(-.65*b,-183,-422,-191,-204,-204);
  c.bezierCurveTo(187,-195,.53*b,-179,b,-140);c.lineTo(b,575);c.closePath();c.clip();
  c.fillStyle=line(c,0,-229,0,243,...(night?['#10111d','#211a21','#19161c','#090b13','#070710','#06070b']:
   ['#2f1e15','#482b1e','#271811','#100d0d','#0c0a0a','#060608']));
  c.fillRect(-b,-240,b*2,828);
  // Lay the face veneer along the longest dimension, interrupted by vents.
  for(let j=0;j<1410;j++){
   const x=(unit()*2-1)*min(1630,b+187),y=-214+unit()*283,a=33+unit()*278;
   const deep=unit(),dye=unit();
   const v=8*sin(x*.003+y*.049)+12*sin(y*.027)+22*sin(x*.00124+y*.0053);
   const y0=y+v+x*x*.000014;
   c.beginPath();c.moveTo(x,y0);
   c.bezierCurveTo(x+a*.32,y0-6+deep*10,x+a*.65,y0-3+deep*8,x+a,y0+4*sin(y*.081+x*.0032));
   c.lineWidth=.54+unit()*1.75;
   c.strokeStyle=dye<.45?'#100b0d36':night?'#b67a5510':dye>.81?'#ffce8a14':'#c07b4916';c.stroke()
  }
  for(let j=0;j<330;j++){
   const x=(unit()*2-1)*min(b,1750),y=-190+unit()*270;
   ribbon(c,[x,y,x+unit()*9,y-.3],night?'#54322458':'#23170ed7',1.03)
  }
  // Curved return at the bottom of the veneer and reflected strip of sky.
  const sweep=(dy,col,w)=>{
   c.beginPath();c.moveTo(-b,dy+59);c.bezierCurveTo(-774,dy-14,198,dy-47,b,dy+43);
   c.strokeStyle=col;c.lineWidth=w;c.stroke()
  };
  sweep(27,'#080708',31);sweep(23,silver(c,-379,38,390,night),8.3);
  sweep(18,'#160f0e',1.3);sweep(35,night?'#ffaf6969':'#edb47541',1.95);
  c.fillStyle=line(c,0,-207,0,119,'#040306c0','#18131d29','#08070816','#060505cc');
  c.fillRect(-b,-211,2*b,916);
  // A recessed switch rail next to the passenger vents.
  c.save();c.translate(952,-43);c.rotate(.031);
  c.fillStyle=line(c,0,-56,0,57,'#090709','#181414','#191413','#0a0909','#443027');
  c.beginPath();c.moveTo(-124,-44);c.lineTo(116,-44);c.bezierCurveTo(151,-44,151,41,116,41);
  c.lineTo(-124,41);c.bezierCurveTo(-160,41,-160,-44,-124,-44);c.fill();
  ribbon(c,[-111,41,109,41],night?'#9a674d':'#958577',1.18);
  for(let i=-1;i<=1;i++){
   const x=i*86;
   for(let j=0;j<=6;j++){
    const a=3.36+j*.445;
    oval(c,x+32*cos(a),3+32*sin(a),1.44,1.53,j===3&&i===0?'#ffaf59':'#cbbaa583')
   }
   control(c,x,3,25,night,i===0)
  }
  c.restore();
  // A fine scatter of light, narrow at the panel edge, relaxes toward the
  // centre. Keep a broad shadow behind the steering column and knees.
  for(const d of [-1,1]){
   oval(c,d*517,271,349,247,shade(c,d*517,271,295,'#100d0bed','#060608b5','#07060b00'));
   c.save();c.translate(d*741,118);
   c.fillStyle=line(c,0,-29,0,94,'#0e0d0da1','#070708','#100f108f');
   c.fillRect(-270,0,570,335);c.restore()
  }
  vent(c,-592,-62,1.02*93,night);
  vent(c,525,-44,.89*93,night);vent(c,696,-36,.86*93,night);
  if(b>1178)vent(c,-1052,-38,83,night);
  c.restore();

  c.save();c.beginPath();c.moveTo(-b,-158);c.bezierCurveTo(-.65*b,-183,-422,-191,-204,-204);
  c.bezierCurveTo(187,-195,.53*b,-179,b,-140);
  c.strokeStyle='#040505ce';c.lineWidth=8;c.stroke();
  c.strokeStyle=line(c,-b,0,b,0,'#15161a','#90725e','#2e2a29','#a48974','#17161a');c.lineWidth=2;c.stroke();
  c.restore()
 }
 function light(c,b,night,sweep,lit){
  // Reflections belong to the windscreen, independently of wheel roll.
  c.save();c.globalAlpha*=min(.9,lit);
  const x=.88*sweep;
  const amber=night?'#f595585f':'#ffc78840',blue=night?'#a8c6ee3d':'#e7c8a839';
  c.fillStyle=shade(c,x-503,-126,285,amber,'#de9e6015','#d5906800');
  c.fillRect(x-789,-207,575,365);
  c.fillStyle=shade(c,634+.83*x,-101,362,blue,'#c0aed212','#d9946400');
  c.fillRect(268+.83*x,-151,732,302);
  for(const [a,y,r] of [[-592,-62,88],[525,-44,77],[696,-36,76],[-1052,-38,76]]){
   const angle=4.18+.74*sin(sweep*.002+a*.0011);
   c.save();c.translate(a,y);c.scale(1,.901);
   arc(c,0,0,r,angle-.164,angle+.164,night?'#ffdeaff0':'#ffe7c1e9',1.9);
   const u=r*cos(angle),v=r*sin(angle);
   oval(c,u,v,15,15,shade(c,u,v,15,night?'#ffbf78ae':'#ffedced1','#db96512e','#fbdea900'));
   c.restore()
  }
  c.restore()
 }
 return {trim,light}
})();
