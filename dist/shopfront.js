'use strict';
// Small businesses on the inland side of the river road. A lot has a
// permanent address. Tenancies, signs and material wear follow the book.
// Geometry is placed in the same local coordinates as the return walls.
const PortShops=(()=>{
 const {min,max,cos,sin,PI,floor}=Math;
 const canvas=[[127,41,36],[41,71,60],[51,70,94],[158,83,40],[94,60,58]];
 const trades=['RELIURE','VOILES','LIBRAIRIE','BOIS & CUIVRE','LES SAVONS','LUTHIER','LAINE','THÉ','CADEAUX','VÉLOS'];
 function lot(h,j,k){
  if(!h)return;
  const index=(j+3)*4+k,house=index===2&&h.objects.cafe;
  const cold=h.season==='winter',modern=h.year>=1967,revival=!!h.objects.swallow?.restored;
  const paint=house?house.state==='print studio'?2:house.state==='reading room'?1:h.year>=2140?3:0:(index*23+19)%5;
  const name=house?'L’HIRONDELLE':trades[(3*index+1)%trades.length];
  const retract=cold||h.weather.wind>.934;
  const extended=house?house.state!=='bakehouse':index%4!==0&&index%7!==1;
  const reach=extended?(retract?.62:2.06+.133*cos(index*2.3)):.298;
  return {index,house:!!house,cold,name,paint,reach,extended,modern,revival,
   striped:house?h.year<2041:index%3===1,flowers:!cold&&(!!house||index%3!==1),
   bike:h.year>=1911&&(!!house||index%5===1),theme:house?.state||'shop',
   panel:!house&&index%4===0&&h.year>=1986?'br':!house&&index%3===0?'uk':'fr'}
 }
 function valance(c,w,h,shop){
  const red=canvas[shop.paint];
  c.fillStyle='rgb('+red+')';c.fillRect(0,0,w,h);
  for(let i=0;i<30;i++){
   const x=w*i/30;
   if(shop.striped&&i%2===1){c.fillStyle='#ead2a2';c.fillRect(x,0,w/30+1,h)}
   c.fillStyle='#2a172149';c.fillRect(x,0,2,h);
   c.fillStyle='#ffffc424';c.fillRect(x+2,0,1,h)
  }
  c.fillStyle=gradient(c,0,0,w,h,'#110d1e44','#edbd7009','#fffbb724');c.fillRect(0,0,w,h);
  c.fillStyle=gradient(c,0,0,0,h,'#1e141646','#79493709','#ffffff24');c.fillRect(0,0,w,h)
 }
 function sign(c,w,h,shop){
  c.fillStyle='#352c2b';c.fillRect(0,0,w,h);
  c.fillStyle='rgb('+canvas[shop.paint]+')';c.fillRect(4,4,w-8,h-8);
  c.strokeStyle='#f3c088';c.lineWidth=2;c.strokeRect(9,10,w-18,h-20);
  c.font='bold 43px Georgia, serif';c.textAlign='center';c.fillStyle='#ffe2b5';
  c.fillText(shop.name,w/2,61,w-49)
 }
 function basket(c,w,h,seed){
  let state=seed+9065;
  const r=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
  const colours=seed%2?['#d83220','#e98644','#ffae57','#eee6cf']:['#ed2148','#b61934','#ed7370','#fff5d3'];
  for(let k=0;k<6;k++)for(let i=0;i<100;i++){
   const x=w*(k+.084+.834*r())/6,y=h*(.114+.541*r()+.23*sin(x*.114)),a=2.9*r();
   c.fillStyle=i<60?['#464520','#383e21','#7e842c','#476029','#a9a640'][floor(r()*5)]:colours[floor(r()*4)];
   c.beginPath();c.ellipse(x,y,3+5*r(),2.4+r()*2.3,a,0,2*PI);c.fill()
  }
 }
 function cycle(p,u,H,{face,beam}){
  // A leaning road bike in the 0.9 m shop recess, off the walking lane.
  const rubber=[37,31,35],rim=[165,148,136],enamel=[125,37,31];
  const q=(x,y,a=0)=>p(u+x,y+H,.85-.18*y+a);
  for(const x of [-.527,.527]){
   let b=q(x,.351+.339);
   for(let j=1;j<=18;j++){
    const a=2*PI*j/18,r=q(x+.339*sin(a),.351+.339*cos(a));
    beam(b,r,.044,rubber);
    if(j%2===0)beam(q(x,.351),r,.009,rim);
    b=r
   }
  }
  const A=q(-.527,.351),B=q(.527,.351),C=q(-.08,.306),D=q(-.213,.803),E=q(.297,.756);
  for(const [v,w] of [[A,C],[C,D],[A,D],[D,E],[C,E],[B,E],[E,q(.228,.991)]])beam(v,w,.041,enamel);
  beam(D,q(-.25,.92),.036,rim);beam(q(-.341,.91),q(-.128,.924),.085,rubber);
  beam(q(.22,.994,-.22),q(.237,.998,.22),.037,rubber);
  beam(C,q(.036,.211),.027,rim);beam(q(.036,.211),q(.032,.216,.13),.036,rubber)
 }
 function draw(h,a,p,r,ledge,d,H){
  if(!a||d>111)return;
  const {map,face,beam,cached,spark}=H,w=r-1.36;
  const y=min(4.3,ledge-.062),s=a.index,t=a.reach;
  const outer=y-(a.extended?.635:.225),shade=[53,38,39],iron=[49,46,50];
  const warm=[255,203,120],cloth=canvas[a.paint],shade2=cloth.map(x=>x*.71);
  const mat=cached('awning'+a.paint+a.striped,()=>buf(474,96,(q,W,B)=>valance(q,W,B,a)),4);
  // The cloth, two honest return faces and a narrow brass-edged hem
  // have separate depths, so the sun catches the leading edge only.
  map(p(-w,y,.046),p(w,y,.046),p(w,outer,t),p(-w,outer,t),mat,[1.22,1.15,1.11]);
  const letter=cached('marquee'+a.name+a.paint,()=>buf(512,96,(q,W,B)=>sign(q,W,B,a)),4);
  face(p(-w,outer,t),p(w,outer,t),p(w,outer-.383,t),p(-w,outer-.383,t),shade2);
  map(p(-1.84,outer-.007,t+.01),p(1.84,outer-.007,t+.01),p(1.84,outer-.372,t+.01),p(-1.84,outer-.372,t+.01),letter,[1.15,1.06,1.01]);
  beam(p(-w,outer-.384,t),p(w,outer-.384,t),.044,[217,170,105]);
  for(const u of [-w,w]){
   face(p(u,y,.05),p(u,outer,t),p(u,outer-.382,t),p(u,outer-.352,.05),cloth);
   beam(p(u,outer-.938,.021),p(u,outer,t),.069,shade)
  }
  if(a.house){
   const art=Garden.sign(h);
   if(art){
    const q=h.objects.swallow,stamp=q.state+(q.restored||'')+'-'+a.theme+'-'+floor(h.year/6);
    const name=cached('board-market-'+stamp,()=>art,4);
    const z=w*.683;
    beam(p(z,4.91,.22),p(z,4.91,3.3),.077,iron);
    beam(p(z,5.75,.22),p(z,4.91,1.67),.052,iron);
    for(const A of [1.38,2.87])beam(p(z,4.99,A),p(z,4.628,A),.034,shade);
    const y1=4.646,y0=3.674;
    map(p(z,y1,1.14),p(z,y1,3.17),p(z,y0,3.17),p(z,y0,1.14),name,[1.52,1.34,1.26])
   }
  }
  if(d>65)return;
  for(const dir of [-1,1]){
   const u=w*.917*dir;
   // Recessed cast-iron lamps and warm reflections under the canopy.
   beam(p(u,3.15,.121),p(u,3.15,.62),.07,iron);
   beam(p(u,3.16,.631),p(u,2.93,.631),.12,iron);
   beam(p(u,2.957,.631),p(u,2.624,.631),.201,[255,216,150]);
   beam(p(u,2.664,.631),p(u,2.584,.631),.268,iron);
   spark(p(u,2.78,.68),.645,'amber',.282+.43*(1-h.weather.sun));
   if(a.flowers){
    const v=u*.646,height=ledge+.696;
    const m=cached('port-flowers'+s%3,()=>buf(248,76,(q,W,B)=>basket(q,W,B,s%3)),4);
    face(p(v-1.659,height,.64),p(v+1.659,height,.64),p(v+1.52,height-.416,.64),p(v-1.52,height-.416,.64),iron);
    beam(p(v-1.677,height,.67),p(v+1.677,height,.67),.123,[131,77,49]);
    map(p(v-1.93,height+.693,.688),p(v+1.93,height+.693,.688),p(v+1.93,height-.42,.688),p(v-1.93,height-.42,.688),m,[1.042,.981,.904],true)
   }
   if(d<39&&a.extended){
    // Brackets, tied cords and canvas ribs.
    beam(p(u,outer-1.42,.1),p(u,outer-.126,t),.046,iron);
    beam(p(u,outer-.152,t),p(u+.681*dir,y,.124),.042,iron);
    beam(p(u,3.002,.1),p(u,1.076,.1),.027,warm)
   }
  }
  if(a.bike&&d<41)cycle(p,-w*.508,.165,H)
 }
 return {lot,draw}
})();
