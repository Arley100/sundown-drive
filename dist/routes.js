'use strict';
// Scenic circuits drawn on 3-by-3 mosaics from EOX Sentinel-2 cloudless.
// Coordinates are in half-resolution pixels, north up. Each path is a
// fictional drive, including connections across viewpoints and shorelines.
const Tour=(()=>{
 const routes={
 us:[[[280,219],[244,206],[216,183],[200,168],[161,172],[153,154],[181,159],[228,156],[275,154],[307,148],[300,196],[304,222],[288,224]],1,'Skyline Drive','Island Crossing','Bayside'],
 jp:[[[151,233],[166,211],[186,191],[202,189],[219,197],[242,201],[255,184],[277,183],[310,198],[323,224],[308,249],[284,281],[263,277],[239,267],[207,274],[179,287],[162,280],[155,252]],1,'Lake Kawaguchi','Fuji overlook','South shore'],
 it:[[[95,180],[122,162],[150,151],[191,151],[213,168],[233,185],[261,193],[282,187],[307,200],[334,222],[347,206],[328,179],[297,161],[257,153],[227,123],[189,106],[139,128],[94,151]],1,'Positano','Cliff road','Hilltop pass'],
 eg:[[[164,289],[151,241],[141,217],[133,183],[87,159],[59,181],[28,207],[28,236],[66,268],[117,284],[144,312]],-1,'Giza Plateau','Pyramid Road','Western dunes'],
 br:[[[179,18],[163,49],[153,83],[160,116],[138,150],[104,159],[99,187],[130,202],[165,221],[188,249],[172,279],[103,306],[76,277],[58,230],[81,196],[72,147],[103,112],[134,91],[140,38]],-1,'Botafogo Bay','Sugarloaf view','Atlantic shore'],
 no:[[[186,349],[207,320],[212,264],[229,225],[244,199],[250,178],[287,153],[297,128],[327,117],[345,87],[329,69],[284,93],[246,124],[205,144],[187,172],[177,209],[171,264],[166,323]],1,'Reine','Island bridges','Fjord road'],
 in:[[[349,39],[317,73],[290,109],[253,134],[223,139],[187,132],[157,110],[137,81],[112,82],[114,129],[130,164],[164,178],[214,181],[271,172],[290,146],[338,96]],1,'Yamuna bend','Taj Mahal view','Garden road'],
 uk:[[[315,102],[269,106],[228,113],[199,126],[178,148],[168,185],[164,240],[154,277],[157,295],[175,302],[183,273],[198,222],[207,172],[237,144],[280,135],[322,132],[327,109]],-1,'Victoria Embankment','Westminster','South Bank'],
 au:[[[237,101],[223,130],[209,154],[202,186],[200,224],[219,244],[246,236],[260,212],[255,182],[236,171],[239,136],[263,103],[261,78]],-1,'Harbour Bridge','Circular Quay','Opera House view'],
 ke:[[[84,111],[99,132],[130,163],[148,193],[162,231],[156,273],[140,311],[175,331],[221,344],[265,331],[226,300],[211,245],[195,193],[172,132],[130,101],[99,91]],1,'Amboseli','Marsh lookout','Savanna trail'],
 fr:[[[68,326],[100,281],[132,245],[152,202],[183,166],[203,150],[232,137],[302,134],[344,142],[337,165],[289,154],[231,156],[203,173],[176,203],[150,254],[110,300],[80,344]],1,'Quai de Seine','Tour Eiffel','Left Bank'],
 ca:[[[209,34],[204,78],[190,107],[180,146],[163,187],[136,212],[129,239],[150,256],[165,241],[177,205],[194,177],[212,158],[224,121],[229,71],[226,38]],-1,'Valley of the Ten Peaks','Moraine Lake','Pine ridge'],
 cn:[[[198,344],[218,308],[220,275],[207,237],[182,206],[143,174],[124,145],[124,110],[154,84],[197,65],[239,56],[274,57],[273,99],[230,106],[176,119],[159,144],[194,187],[229,219],[251,261],[250,316],[233,347]],1,'The Bund','River bend','Pudong view']
 };
 const geo={"us": [2270, 3487, 13, 490, 365, 17.2069], "jp": [14505, 6459, 14, 473, 488, 7.777], "it": [8850, 6164, 14, 338, 266, 7.2513], "eg": [9608, 6759, 14, 288, 485, 8.2766], "br": [6226, 9264, 14, 364, 393, 8.7984], "no": [4392, 1963, 13, 490, 375, 7.1789], "in": [11742, 6905, 14, 455, 262, 8.4999], "uk": [8185, 5447, 14, 347, 363, 5.9475], "au": [15072, 9830, 14, 456, 310, 7.9345], "ke": [4942, 4155, 13, 450, 380, 19.0887], "fr": [8295, 5635, 14, 464, 339, 6.286], "ca": [2903, 5460, 14, 272, 398, 5.971], "cn": [13720, 6693, 14, 328, 269, 8.1692]};
 // Use arc length in metres. A periodic Gaussian filter rounds intersections
 // into comfortable turns and keeps the camera smooth across the lap seam.
 const cache={},wrap=(s,n)=>(s%n+n)%n;
 function make(L){
  const [knots,side,...names]=routes[L.id],metres=geo[L.id][5]*2;
  function sample(line,scale){
   const d=[0],n=line.length,out=[];
   for(let j=0;j<n;j++){
    const a=line[j],b=line[(j+1)%n];d.push(d[j]+Math.hypot(a[0]-b[0],a[1]-b[1])*metres)
   }
   const total=Math.round(d[n]/scale)*scale;
   for(let t=0,j=0;t<total;t+=2){
    const z=t*d[n]/total;while(d[j+1]<z)j++;
    const f=(z-d[j])/(d[j+1]-d[j]),a=line[j],b=line[(j+1)%n];
    out.push([lerp(a[0],b[0],f),lerp(a[1],b[1],f)])
   }
   return out
  }
  let line=sample(knots,2);
  for(let j=0;j<5;j++){
   const size=line.length,r=19;
   line=line.map((_,i)=>{
    let x=0,y=0;
    for(let k=i-r;k<=i+r;k++){const p=line[wrap(k,size)];x+=p[0];y+=p[1]}
    return [x/(2*r+1),y/(2*r+1)]
   })
  }
  line=sample(line,48);
  const span=line.length*2;
  function point(z){
   const f=wrap(z,span)*.5,i=floor(f),a=line[i],b=line[(i+1)%line.length];
   return [lerp(a[0],b[0],f-i),lerp(a[1],b[1],f-i)]
  }
  const vectors=new Float64Array((line.length+1)*4);
  for(let i=0;i<=line.length;i++){
   const a=point(2*i),p=point(2*i-4),q=point(2*i+4),x=q[0]-p[0],y=q[1]-p[1],r=Math.hypot(x,y)||1;
   vectors.set([a[0]*metres,a[1]*metres,x/r,y/r],i*4)
  }
  function frame(z){
   const f=wrap(z,span)*.5,i=floor(f),a=i*4,d=f-i,g=vectors;
   return {x:lerp(g[a],g[a+4],d),y:lerp(g[a+1],g[a+5],d),u:lerp(g[a+2],g[a+6],d),v:lerp(g[a+3],g[a+7],d)}
  }
  return {span,line,side,point,frame,names,metres,stops:[0,Math.round(.30*span),Math.round(.68*span)]}
 }
 const route=L=>cache[L.id]||(cache[L.id]=make(L));
 function draw(c,s,expanded){
  const R=route(s.land),z=s.z-(s.origin||0),im=images['map-'+s.land.id];
  if(!im)return;
  const [x,y]=R.point(z),p=R.frame(z),a=Math.atan2(p.v,p.u);
  c.save();c.clearRect(0,0,768,768);
  if(!expanded){
   c.translate(216,216);circle(c,0,0,211,'#0a1221');c.beginPath();c.arc(0,0,204,0,2*PI);c.clip();
   c.translate(0,36);c.rotate(-a-PI/2);c.scale(4,4);c.translate(-x,-y)
  }else c.scale(2,2);
  c.drawImage(im,0,0,384,384);c.fillStyle='#06143244';c.fillRect(-80,-80,544,544);
  const points=[];
  for(let i=0;i<R.line.length;i+=7)points.push(...R.line[i]);points.push(...R.line[0]);
  c.lineJoin=c.lineCap='round';stroke(c,points,'#081326',expanded?6:4);stroke(c,points,'#ffca80',expanded?3:2);
  if(expanded){
   c.font='bold 15px DM,Arial';c.textAlign='center';
   R.stops.forEach((v,i)=>{const [u,t]=R.point(v);circle(c,u,t,11,'#101429');circle(c,u,t,9.7,'#ffc97a');c.fillStyle='#151831';c.fillText(i+1,u,t+5)})
  }
  c.translate(x,y);c.rotate(a+PI/2);
  c.shadowColor='#061124';c.shadowBlur=9;
  poly(c,[0,-9,6,8,0,5,-6,8],expanded?'#3affdd':'white');c.restore();
  if(!expanded){
   c.save();c.beginPath();c.arc(216,216,205,0,2*PI);c.strokeStyle='#fff9e9';c.lineWidth=5;c.stroke();
   const u=216-174*cos(a),v=216+174*sin(a);circle(c,u,v,25,'#11132ae8');
   c.textAlign='center';c.fillStyle='white';c.font='bold 29px DM,Arial';c.fillText('N',u,v+10);c.restore()
  }
 }
 return {route,draw,geo,wrap}
})();
