'use strict';

// Optional GT exterior. All points are in the car's local metre frame.
// Night supplies the ordinary suspension, camera and depth-tested renderer.
const Roadster=(()=>{
 const {sin,cos,atan2,abs,min,max,PI,hypot,sqrt}=Math,tau=2*PI;
 const mix=(a,b,t)=>a+(b-a)*t;
 const clamp=(x,a=0,b=1)=>min(b,max(a,x));
 const fract=x=>x-Math.floor(x);
 const scale=(c,g)=>[c[0]*g,c[1]*g,c[2]*g];
 const unit=p=>scale(p,1/(hypot(...p)||1));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const normalise=(q,p)=>unit([q[0]-p[0],q[1]-p[1],q[2]-p[2]]);
 function sample(a,f){
  const p=clamp(f)*(a.length-1),i=min(a.length-2,p|0);
  return a[i].map((x,k)=>mix(x,a[i+1][k],p-i))
 }

 // Curved cross sections run from the rear cabin lip over the boot to
 // the valance. Each row includes material coordinates for both wings,
 // the two seams and the centre on the supplied 1254 x 1254 artwork.
 const deck=[
  [-.68,.998,.974,.019,.015, 247,699,274,697,305,703,468,688,634,693,649,693,662,697],
  [-.84,.992,1.0,.026,.024, 252,704,279,701,309,708,476,695,644,697,662,698,677,702],
  [-1.11,.976,1.024,.028,.021, 262,714,289,708,315,718,494,705,663,704,683,709,698,714],
  [-1.39,.958,1.035,.039,.023, 276,730,301,721,328,738,506,723,678,718,702,722,717,733],
  [-1.64,.918,1.032,.051,.028, 289,754,310,743,345,766,519,748,688,741,713,746,735,754],
  [-1.835,.866,1.021,.062,.032, 301,781,323,769,359,800,528,778,694,773,721,771,743,784],
  [-1.973,.79,1.012,.074,.044, 309,810,330,805,368,828,531,808,698,801,726,801,747,809],
  [-2.042,.713,1.003,.084,.066, 315,828,333,827,372,849,532,830,698,822,727,816,748,823],
  [-2.078,.595,.982,.082,.072, 319,861,335,858,375,868,535,853,697,843,729,843,746,845],
  [-2.083,.502,.956,.065,.070, 325,885,339,882,379,880,535,872,694,864,728,865,742,869],
  [-2.066,.414,.937,.054,.054, 325,898,348,891,382,889,530,883,690,879,726,878,739,879],
  [-1.984,.288,.90,.13,.016, 321,934,355,942,388,938,542,928,671,921,701,918,732,914],
  [-1.868,.224,.79,.12,.011, 337,945,368,947,410,951,535,953,647,945,696,936,715,930]
 ];
 function boot(u,v){
  const [z,y,r,d,arc,...uv]=sample(deck,v);
  const x=2*u-1,k=abs(x),f=max(0,(k-.65)/.35);
  const j=k<.65?k/.65:k<.82?1+(k-.65)/.17:2+(k-.82)/.18;
  const h=3+(x<0?-j:j),i=min(5,h|0)*2,t=h-i/2;
  const lift=.12*clamp((v-.31)/.58);
  return [x*r,y+lift-.039*x*x+.027*sin(PI*f)-arc*f**3,z+d*x*x,
   mix(uv[i],uv[i+2],t),mix(uv[i+1],uv[i+3],t)]
 }

 // The photograph supplies individual materials. Keep the two lamp
 // assemblies and bumper irons off the underlying enamel, otherwise a
 // second copy of each fitting shows around its silhouette during yaw.
 const materials=new WeakMap();
 function enamel(source){
  if(materials.has(source))return materials.get(source);
  const ox=232,oy=680,w=530,h=280,data=new Uint32Array(w*h),k=source.w/1254;
  const point=(x,y)=>source.data[(x*k|0)+source.w*(y*k|0)];
  const blend=(a,b,t)=>0xff000000|(mix(a&255,b&255,t)|0)|
   (mix(a>>8&255,b>>8&255,t)<<8)|(mix(a>>16&255,b>>16&255,t)<<16);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=i+ox,y=j+oy;
   const edge=min(x-300,751-x),q=clamp((y-785)/100);
   const lamp=min(hypot((x-334)/27,(y-852)/37),hypot((x-728)/26,(y-838)/38));
   const iron=min(abs(x-390),abs(x-681));
   let f=clamp(5.6-4.8*lamp);
   if(y>851)f=max(f,clamp((20-iron)*.16)*clamp((y-851)*.072));
   const paint=blend(point(429+.18*x,769+sin(x*.1)*3+q*17),0xff061209,.34+.58*q);
   let c=blend(point(x,y),paint,f);
   const apron=blend(0xff102315,0xff050a08,clamp((y-875)/45));
   c=blend(c,apron,clamp((y-875+max(0,30-edge)*.54)*.077));
   data[i+w*j]=c
  }
  // Advect a second reflected canopy from the cockpit towards the badge.
  // Two tapered lobes wrap continuously along the car. Do this in paint
  // space so the reflection cannot bleed across the seams or the emblem.
  const cw=350,ch=96,n=cw*ch,leaves=new Uint32Array(n*2),weight=new Float32Array(n);
  const original=data.slice(),offset=(694-oy)*w+337-ox;
  for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){
   const a=i/(cw-1),b=j/ch,m=j*cw+i,x=2*a-1;
   const row=.5-.5*cos(tau*(b+.12*x*x+.05*x));
   const c=point(361+299*a+7*sin(b*tau),704+row*72);
   leaves[m]=leaves[n+m]=c;
   weight[m]=.76*sin(PI*b)*clamp(min(a,1-a)*8)*clamp((a-.068*b)*11)
  }
  let priorRow=-1;
  const scroll=(travel,view)=>{
   const row=fract(-travel*.053+view*.061)*ch,low=row|0,t=row-low;
   if(row===priorRow)return;
   priorRow=row;
   for(let j=0;j<ch;j++){
    const ra=offset+j*w,rb=(j+low)*cw;
    for(let i=0;i<cw;i++){
     const c=blend(leaves[rb+i],leaves[rb+cw+i],t);
     data[ra+i]=blend(original[ra+i],c,weight[j*cw+i])
    }
   }
  };
  const result={body:[{w,h,data,filter:true}],scroll,ox,oy,w,h};
  materials.set(source,result);
  return result
 }

 function shadePoint(vertex,point,shade){
  if(vertex[3]>=0)return;
  const tint=shade(point);
  vertex[3]=tint[0];vertex[4]=tint[1];vertex[5]=tint[2]
 }
 // A conservative test against the current frame's reciprocal depth.
 // Expand the sample bounds and bias towards drawing at ties so a sliver
 // along a wheel arch or a seam can never disappear behind the paint.
 function occluded(depth,w,h,l,r,top,bottom,front){
  const x=max(0,Math.ceil(l-.500001)),end=min(w,Math.ceil(r-.499999));
  if(x>=end)return true;
  const start=max(0,Math.ceil(top-.5)),stop=min(h,Math.ceil(bottom-.5));
  const limit=front+.00001;
  for(let y=start;y<stop;y++)for(let k=y*w+x,last=y*w+end;k<last;k++){
   if(depth[k]<=limit)return false
  }
  return true
 }
 // Roadster materials have one mip level. Adjacent cells share their
 // projected coordinates, reciprocal depth, UV and colour. A sheet that
 // meets the near plane still goes through Night's polygon clipper.
 function project(grid,n,m,texture,blend,raster,record,points,shade){
  const {cx,cy,F,w,h,tri}=raster,stride=n+1;
  for(let k=0;k<grid.length;k++){
   const p=grid[k],f=1/p[2];
   p[0]=cx+p[0]*f*F;p[1]=cy-p[1]*f*F;p[2]=f;
   p[6]*=f;p[7]*=f
  }
  const cells=record?[]:null;
  for(let j=0;j<m;j++)for(let k=j*stride,end=k+n;k<end;k++){
   const a=grid[k],b=grid[k+1],c=grid[k+stride+1],d=grid[k+stride];
   const top=min(a[1],b[1],c[1],d[1]),bottom=max(a[1],b[1],c[1],d[1]);
   if(bottom<=0||top>=h||bottom-top<.22||Math.ceil(top-.5)>=Math.ceil(bottom-.5))continue;
   const l=min(a[0],b[0],c[0],d[0]),r=max(a[0],b[0],c[0],d[0]);
   if(r<=0||l>=w||r-l<.22)continue;
   if(cells)cells.push(a,b,c,d);
   else if(raster.depth&&occluded(raster.depth,w,h,l,r,top,bottom,max(a[2],b[2],c[2],d[2])))continue;
   if(points){
    shadePoint(a,points[k],shade);shadePoint(b,points[k+1],shade);
    shadePoint(c,points[k+stride+1],shade);shadePoint(d,points[k+stride],shade)
   }
   tri(a,b,c,texture,blend);tri(a,c,d,texture,blend)
  }
  if(cells?.length)record.push({cells,texture,blend})
 }
 // This holds only the geometry ahead of the driver's animation pass.
 // Draw it into the live depth buffer every time, including the glass,
 // the trim and the lamps in their original submission order.
 let stationary=null,priorPose=null;
 const panels=Object.create(null);
 function replay(commands,R){
  if(R.raster.parkedPrefix)commands=R.raster.parkedPrefix(commands,R,replay);
  const {tri}=R.raster;
  for(const command of commands){
   if(command.beam){R.beam(...command.beam);continue}
   if(command.spark){R.spark(...command.spark);continue}
   const {cells,texture,blend}=command;
   for(let i=0;i<cells.length;i+=4){
    const a=cells[i],b=cells[i+1],c=cells[i+2],d=cells[i+3];
    tri(a,b,c,texture,blend);tri(a,c,d,texture,blend)
   }
  }
 }

 function draw(s,R){
  const image=typeof images!=='undefined'&&images.emerald;
  if(!image||image.width!==1254||image.height!==1254||s.era!==1||!s.free||s.lastLight)return false;
  const {car,tyre,eye,mesh,vert,cached,buf,scene,skyline,F,raster}=R;
  const raw=cached('emerald-uv',()=>buf(1254,1254,c=>c.drawImage(image,0,0)),1);
  const source=raw[F<499?1:0],atlas=[{...source,filter:true}],coat=enamel(source);
  const night=!!scene.night,turn=clamp(s.turn??s.steer??0,-1,1),metres=s.tyreTravel||0;
  const brake=s.braking?1:0,velocity=clamp((s.speed||0)/165);
  const lightState=scene.lightAt??(s.land?.harbour&&typeof Exposure!=='undefined'?Exposure.street(s):null);
  const dusk=lightState?.dusk||0,lamps=night?1:clamp(dusk*1.23+.39*(lightState?.rain||0));
  const light=night?[.58,.68,.86]:[1.04-.21*dusk,1.01-.145*dusk,.99-.063*dusk];
  const yaw=s.yaw||0,sky=scene.vehicleSky,phase=.073*metres;
  coat.scroll(metres,atan2(eye[0],-eye[2]));
  const key=sky?sky.sunDir-yaw:(scene.light||.5)-.5;
  const metal=night?[145,169,197]:[238,218,191];
  const pose=s.parked&&raster?.pose?[...raster.pose,raster.w,raster.h,raster.cx,raster.cy,F,raster.near,
   ...eye,image,source,skyline,sky?.bearing,sky?.extent,sky?.ring,key,yaw,night,dusk,lamps,
   metres,brake,s.boost,s.speed,R.steer]:null;
  // During a pan, sunset or change of weather, use the moving path until
  // the transforms and light settle. No command list churn on every tick.
  const settled=pose&&(!priorPose||pose.length===priorPose.length&&pose.every((v,i)=>v===priorPose[i]));
  priorPose=pose;
  if(!settled)stationary=null;
  let record=settled&&!stationary?[]:null;
  const beam=(a,b,d,c)=>{
   if(record)record.push({beam:[a,b,d,c]});
   R.beam(a,b,d,c)
  };
  const spark=(...args)=>{
   if(record)record.push({spark:args});
   R.spark(...args)
  };
  const v=(p,col,tx=0,ty=0,frame=car)=>vert(frame(p[0],p[1],p[2]),col,tx/1254,ty/1254);
  const bar=(a,b,d,c,frame=car)=>beam(frame(...a),frame(...b),d,c);
  const ribbon=(pts,d,c)=>{for(let i=1;i<pts.length;i++)bar(pts[i-1],pts[i],d,c)};
  // mesh() projects synchronously in place. Refill four scratch vertices
  // instead of allocating four slices for every projected cell.
  const quad=Array.from({length:4},()=>[0,0,0,0,0,0,0,0]);
  function copy(d,p){
   d[0]=p[0];d[1]=p[1];d[2]=p[2];d[3]=p[3];
   d[4]=p[4];d[5]=p[5];d[6]=p[6];d[7]=p[7]
  }
  function sheet(n,m,point,tex,blend=false){
   if(raster&&(!tex||tex.length===1)){
    const grid=[];
    let clip=false;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     const p=point(i/n,j/m,i,j);
     grid.push(p);
     if(!p||p[2]<raster.near)clip=true
    }
    if(!clip)return project(grid,n,m,tex?.[0]||null,blend,raster,record);
    point=(_i,_j,i,j)=>grid[j*(n+1)+i]
   }
   record=null;
   let prev;
   for(let j=0;j<=m;j++){
    const row=[];
    for(let i=0;i<=n;i++){
     const p=point(i/n,j/m,i,j);
     row.push(p);
     if(i&&prev&&p&&row[i-1]&&prev[i]&&prev[i-1]){
      copy(quad[0],prev[i-1]);copy(quad[1],prev[i]);copy(quad[2],p);copy(quad[3],row[i-1]);
      mesh(quad,tex,blend)
     }
    }
    prev=row
   }
  }
  // Build the curved sheet metal in metres once. Only its local position,
  // normal and UV coordinates are fixed. The view, sky and reflected
  // canopy all change as the car moves, even on a straight road.
  function panel(name,n,m,shape,shade,texture){
   let points=panels[name];
   if(!points){
    points=[];
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)points.push(shape(i/n,j/m,i,j));
    panels[name]=points
   }
   // Camera-space vertices are scratch storage only for the moving path.
   // Defer sky and clear-coat lighting until a cell can contribute a pixel.
   // A parked recording must retain the complete surface, even where
   // another vehicle happens to obscure it in this particular frame.
   if(raster&&!record){
    const grid=points.grid??=points.map(()=>[0,0,0,0,0,0,0,0]);
    let clip=false;
    for(let k=0;k<points.length;k++){
     const {p,u,v}=points[k],q=car(p[0],p[1],p[2]),vtx=grid[k];
     if(q[2]<raster.near){clip=true;break}
     vtx[0]=q[0];vtx[1]=q[1];vtx[2]=q[2];vtx[3]=-1;vtx[6]=u;vtx[7]=v
    }
    if(!clip)return project(grid,n,m,texture[0],false,raster,null,points,shade)
   }
   sheet(n,m,(x,t,i,j)=>{
    const point=points[j*(n+1)+i],{p,u,v}=point;
    return vert(car(p[0],p[1],p[2]),shade(point),u,v)
   },texture)
  }
  function ball(p,rx,ry,rz,color,n=10){
   const view=atan2(eye[0]-p[0],p[2]-eye[2]);
   sheet(n,6,(i,j)=>{
    const a=tau*i,b=PI*(j-.5),q=cos(b);
    const gain=.61+.3*q*cos(a-view)+.43*sin(b)+.13*q*cos(a-key);
    return v([p[0]+rx*q*sin(a),p[1]+ry*sin(b),p[2]-rz*q*cos(a)],scale(color,gain))
   })
  }
  function tube(a,b,r0,r1,color,n=9){
   const t=normalise(b,a),l=unit(cross(t,abs(t[1])<.9?[0,1,0]:[1,0,0])),u=cross(t,l);
   sheet(n,1,(f,g)=>{
    const co=cos(tau*f),si=sin(tau*f),r=mix(r0,r1,g);
    const p=a.map((x,i)=>mix(x,b[i],g)+r*(l[i]*co+u[i]*si));
    return v(p,scale(color,.75+.31*(l[1]*co+u[1]*si)-.11*si))
   })
  }

  // Sample the game's live sky in the clear-coat reflection direction.
  // Bands of shadow move from the windscreen towards the rear bumper as
  // the car passes under trees. The deck metal and badge stay put.
  const reflection=[0,0,0];
  function reflected(p,n){
   const dx=eye[0]-p[0],dy=eye[1]-p[1],dz=eye[2]-p[2],length=1/(hypot(dx,dy,dz)||1);
   const ax=dx*length,ay=dy*length,az=dz*length,k=2*(n[0]*ax+n[1]*ay+n[2]*az);
   const x=k*n[0]-ax,y=k*n[1]-ay,z=k*n[2]-az;
   const angle=atan2(x,z),bearing=angle+yaw+(sky?sky.bearing*sky.extent:0);
   const u=sky&&!sky.ring?1-abs(fract(bearing/sky.extent*.5)*2-1):fract(bearing/tau);
   const j=clamp(.52-.7*y,0,.95);
   const tex=skyline?.data[(j*skyline.h|0)*skyline.w+(u*skyline.w|0)]||0;
   const sparkle=.47*clamp(cos(angle-key)*sqrt(max(0,1-y*y))*.951+.308*y)**36;
   reflection[0]=(tex&255)*.0035+sparkle;
   reflection[1]=((tex>>8)&255)*.0035+sparkle*.71;
   reflection[2]=((tex>>16)&255)*.0035+sparkle*.37;
   return reflection
  }
  function passage(x,z){
   const p=phase+.47*z+.14*x+.08*sin(7*x+.9*z);
   const shade=.76+.13*cos(tau*p)+.11*cos(2*tau*p-.64*x);
   return shade+.19*max(0,cos(4*PI*p+2*x))**8
  }
  function body(){
   panel('deck',30,30,(u,t)=>{
    const p=boot(u,t),x=p[0],r=abs(2*u-1);
    const n=unit([x*(.14+3*r**7),1-.66*t,-.045-2.21*t**3]);
    const shape=.81+.13*(1-r*r)+.13*max(0,1-abs(r-.81)*10);
    return {p,n,shape,u:(p[3]-coat.ox)/coat.w,v:(p[4]-coat.oy)/coat.h}
   },({p,n,shape})=>{
    const e=reflected(p,n),gleam=passage(p[0],p[2]),base=shape*(.52+.48*gleam),glow=.25+.13*gleam;
    return [light[0]*.86*(base+e[0]*glow),light[1]*1.06*(base+e[1]*glow),light[2]*.95*(base+e[2]*glow)]
   },coat.body);
   for(const sd of [-1,1]){
    const seam=[];
    for(let j=0;j<=25;j++){
     const p=boot(.5+sd*.325,.059+.643*j/25);
     seam.push([p[0],p[1]+.002,p[2]-.002])
    }
    ribbon(seam,.006,[9,18,18])
   }

   // Two arch cutouts per side leave the sprung shell free to move over
   // the GT axles. The central sill remains continuous across the door.
   const sideShape=[
    [-1.985,.901,.592],[-1.938,.966,.721],[-1.855,1.001,.825],
    [-1.742,1.012,.855],[-1.31,1.025,.93],[-.93,1.008,.943],
    [-.68,.978,.945],[-.26,.94,.902],[.33,.923,.898],
    [.74,.944,.938],[1.32,.978,.91],[1.7,.949,.831],
    [1.97,.867,.729],[2.09,.725,.592]
   ];
   function outline(z){
    let i=1;
    while(i<sideShape.length-1&&sideShape[i][0]<z)i++;
    const a=sideShape[i-1],b=sideShape[i],t=clamp((z-a[0])/(b[0]-a[0]));
    return [mix(a[1],b[1],t),mix(a[2],b[2],t)]
   }
   const positions=sideShape.map(p=>p[0]);
   for(const z of [-1.31,1.29]){
    positions.push(z-.422,z+.422);
    for(let i=0;i<=16;i++)positions.push(z+.411*cos(i*PI/16))
   }
   positions.sort((a,b)=>a-b);
   const flank=(z,t,sd)=>{
    const [width,top]=outline(z);
    const curve=min(abs(z+1.31),abs(z-1.29));
    const low=curve<.412?.351+sqrt(max(0,.412**2-curve**2)):.211+.13*clamp((-z-1.63)/.09);
    const x=width+.028*sin(t*PI)-(.047+.058*clamp((-z-1.72)/.17))*t**4;
    return [sd*x,mix(top,low,t),z]
   };
   const line=[];
   for(const sd of [-1,1]){
    panel('flank'+sd,positions.length-1,10,(i,t,k)=>{
     const p=flank(positions[k],t,sd),z=p[2];
     const n=unit([sd,.76-1.46*t,.2*z]),rim=max(0,1-abs(t-.18)*4);
     const tx=368+71*(z+2),ty=706+clamp((.955-p[1])*1.35)*82;
     return {p,n,base:.81+.25*rim-.53*t,edge:.05+.62*rim,u:(tx-coat.ox)/coat.w,v:(ty-coat.oy)/coat.h}
    },({p,n,base,edge})=>{
     const e=reflected(p,n),sun=passage(p[0],p[2]),b=(.61+.51*sun)*base,glow=edge*sun;
     return [light[0]*.51*(b+e[0]*glow*.55),light[1]*.9*(b+e[1]*glow*.55),light[2]*.74*(b+e[2]*glow*.55)]
    },coat.body);
    for(const z of [-1.31,1.29]){
     const arc=[];
     for(let i=0;i<=16;i++){
      const p=flank(z+.411*cos(i*PI/16),1,sd);arc.push(p)
     }
     sheet(16,1,(i,t,k)=>{
      const p=arc[k];
      return v([p[0]-sd*t*.285,p[1]-.029*t,p[2]],[17,17,18])
     });
     ribbon(arc,.012,[11,17,16])
    }
    // Rounded upper fender returns and the dark recess around the seats.
    const crown=[-.68,-.26,.33,.47];
    sheet(crown.length-1,6,(i,t,k)=>{
     const z=crown[k],[r,top]=outline(z),a=.697;
     const p=[sd*mix(r,a,t),top+.047*sin(t*PI)+.012*t,z];
     const env=reflected(p,unit([sd*.67*(1-t),.45+t,.1*z]));
     const l=(.63+.41*passage(p[0],z));
     return v(p,env.map((f,m)=>light[m]*([8,49,40][m]+f*70)*l))
    });
    sheet(crown.length-1,1,(i,t,k)=>{
     const z=crown[k];
     return v([sd*.698,t?.32:outline(z)[1]+.016,z],t?[20,13,10]:[104,57,30])
    });
    line.length=0;
    for(const z of [-.65,-.34,-.08,.18,.42,.65]){
     const [r,top]=outline(z);line.push([sd*(r+.012),top-.042,z])
    }
    ribbon(line,.009,scale(metal,.65));
    bar([sd*.979,.808,-.38],[sd*.974,.824,-.21],.021,scale(metal,.82));
    for(const z of [-.57,.56]){
     const gap=[];
     for(let i=0;i<11;i++){
      const p=flank(z+.053*(i/10)**4,i/10,sd);
      gap.push([p[0]+sd*.005,p[1],p[2]])
     }
     ribbon(gap,.009,[4,12,12])
    }
    bar([sd*.931,.247,-.74],[sd*.931,.247,.71],.016,scale(metal,.57))
   }
   // A broad raised bonnet, with two curved wings returning into the
   // quarter panels. The full profile is visible during the G orbit.
   const bonnet=(i,t)=>{
    const x=i*2-1,z=.46+1.63*t,[r,top]=outline(z);
    const h=top+.063*(1-x*x)+.061*sin(PI*t)*max(0,1-abs(abs(x)-.78)*5);
    return [r*x,h,z]
   };
   panel('bonnet',24,14,(i,t)=>{
    const p=bonnet(i,t),x=i*2-1;
    const n=unit([.33*x+.54*x**9,1,.12+.74*t**3]);
    return {p,n,x,u:(512+148*x-coat.ox)/coat.w,v:(704+83*t-4*x*x-coat.oy)/coat.h}
   },({p,n,x})=>{
    const e=reflected(p,n),gain=.77+.26*passage(x,p[2]);
    return [light[0]*.58*(gain+.19*e[0]),light[1]*.89*(gain+.19*e[1]),light[2]*.79*(gain+.19*e[2])]
   },coat.body);
   for(const sd of [-1,1]){
    const lip=[];
    for(let j=0;j<=14;j++){
     const p=bonnet(.5+.3333*sd,j/14);p[1]+=.005;lip.push(p)
    }
    ribbon(lip,.007,[9,17,16])
   }
   sheet(20,6,(i,t)=>{
    const x=2*i-1,a=t*PI;
    return v([x*(.725+.052*sin(a)-.057*t**3),.618-.421*t+.038*(1-x*x)-.015*x*x,
     2.094+.036*sin(a)-.089*x*x*t-.098*t**3],
     scale(light,.95-.57*t),452+62*x,786+50*t)
   },atlas);
   if(eye[2]>-.1||abs(eye[0])>3.3){
    const frame=(i,t)=>{
     const a=i*tau,x=t*cos(a),y=t*sin(a);
     return [x*.512*(1-.055*y),.506+y*.164,2.167-.047*x*x-.021*y*y]
    };
    // Recessed opening, machined slats, polished bezel.
    sheet(28,1,(i,t)=>v(frame(i,t),[12,18,18]));
    for(let j=-13;j<=13;j++){
     const x=j/13.95,y=.952*sqrt(max(0,1-x*x));
     const dir=(side)=>[x*.512*(1-.055*y*side),.506+.164*y*side,2.179-.042*x*x];
     bar(dir(-1),dir(1),.012,scale(metal,.56+.19*cos(j*.612)))
    }
    sheet(32,3,(i,t,k,j)=>{
     const p=frame(i,.945+.138*t);p[2]+=.025*sin(PI*t);
     return v(p,scale(metal,[.54,.92,.71,.36][j]+.18*sin(tau*i+.23)))
    });
    for(const sd of [-1,1]){
     // Reflector cup, domed fluted lamp and metal trim.
     const lamp=(r,a,d=0)=>[sd*.687+.144*r*cos(a),.617+.147*r*sin(a),
      2.117-.061*r*sd*cos(a)-.023*r*sin(a)-.026*r*r+d];
     sheet(28,8,(i,t,k,j)=>{
      const a=i*tau,p=lamp(t,a,j===7?.013:.004);
      const glint=.22*sin(a-.13)+.067*cos(a*9);
      const cut=.15*sin(23*t*cos(a))+.19*cos(12*t*sin(a));
      return v(p,j>=7?scale(metal,(j===7?.94:.49)+glint):
       scale([194+61*lamps,194+21*lamps,182-23*lamps],max(.2,.64+.41*lamps+cut+.23*cos(9*t)+glint)))
     });
     ball([sd*.688,.614,2.133],.022,.021,.008,[156+99*lamps,150+78*lamps,139+51*lamps],6);
     if(eye[2]>1.4)spark(car(sd*.688,.617,2.146),.19+.48*lamps,'white',.24+.68*lamps);
     bar([sd*.377,.321,2.198],[sd*.376,.445,2.188],.035,metal)
    }
    sheet(28,7,(i,t)=>{
     const a=t*PI,x=2*i-1;
     return v([x*.913,.329+.046*cos(a),2.169-.21*x**6+.027*sin(a)],
      scale(light,.85+.18*cos(3*x+key)),451+168*i,895+26*t)
    },atlas)
   }
   sheet(4,4,(i,t)=>{
    const x=i*2-1;
    return v([x*.784,.27+.068*x*x,-1.61+3.46*t],[13,14,13])
   });
   sheet(20,3,(i,t)=>{
    const p=boot(i,1),q=.5-i;
    return v([p[0]*(1-.14*t),p[1]-.041*t+.084*q*q*t,p[2]+.31*t],scale([17,24,19],1-.57*t))
   });
   sheet(1,1,(i,t)=>v([(i-.5)*1.48,.215+.386*t,2.034],[12,30,25]));

   // Ribbed sidewalls, chrome lips, wire spokes and front-wheel steering.
   for(const sd of [-1,1])for(const front of [false,true]){
    const x=sd*(front?.815:.852),z=front?1.29:-1.31;
    const a=front?R.steer||0:0,co=cos(a),si=sin(a),spin=metres/.355;
    const wheel=(offset,r,b)=>[x+sd*offset*co+r*sin(b)*si,.355+r*cos(b),z+r*sin(b)*co-sd*offset*si];
    const path=[[-.119,.247],[-.119,.331],[-.083,.355],[.083,.355],[.115,.33],[.12,.25],[.125,.218]];
    sheet(24,6,(f,g,i,j)=>{
     const b=f*tau,[l,r]=path[j],q=.39+.48*(.5+.5*cos(b-.51))+.04*cos(11*(b-spin));
     return v(wheel(l,r,b),scale([19,19,21],q*(j===3?.77:1)),0,0,tyre)
    });
    if(sd*eye[0]<.59)continue;
    sheet(24,3,(f,t,i,j)=>{
     const b=f*tau,q=max(.12,.49+.31*cos(b-1.1)+.25*sin(4*b)+.14*cos(3*b-spin));
     return v(wheel([.113,.128,.136,.14][j],[.224,.222,.205,.18][j],b),scale(metal,q),0,0,tyre)
    });
    const blur=clamp(velocity*1.9);
    sheet(20,3,(f,t)=>{
     const glow=blur*(.54+.41*cos(tau*f-.42))*(1-.41*t);
     return v(wheel(.102,.205*t,tau*f),[16+58*glow,18+53*glow,18+49*glow],0,0,tyre)
    });
    for(let i=0;i<14;i++){
     const b=i*tau/14-spin;
     const l=.46+.28*cos(b);
     bar(wheel(.139,.039,b),wheel(.135,.195,b+.21),.011,scale(metal,l*(1-.59*blur)),tyre);
     bar(wheel(.139,.047,b),wheel(.135,.195,b-.21),.006,scale(metal,l*(.72-.41*blur)),tyre)
    }
    sheet(14,2,(f,t)=>v(wheel(.161-.022*t,.071*t,tau*f),scale(metal,max(.09,.43+.38*cos(f*tau)+.31*sin(f*tau*3))),0,0,tyre))
   }

   // Short, curved chrome bumper with two independent guard irons.
   sheet(32,5,(i,t)=>{
    const x=2*i-1,r=abs(x);
    const p=[x*(.974-.061*t*t),.453-.148*t+.032*r**4,
     -2.103+.13*t**3+.128*r**6];
    const g=(1-.41*t)*(.62+.27*sin(t*PI)+.13*cos(2*x+key));
    return v(p,light.map((f,m)=>f*[16,28,21][m]*g))
   });
   panel('chrome',36,8,(i,t)=>{
    const x=i*2-1,a=t*PI,r=abs(x),p=[x*.991,.472+.058*cos(a),-2.137+.151*r**6-.04*sin(a)];
    const n=unit([x*.91*r**5,.52*cos(a),-.83]);
    return {p,n,x,edge:.15*cos(PI*x),u:mix(431,642,i)/1254,v:(mix(899,893,i)+26*t)/1254}
   },({p,n,x,edge})=>{
    const e=reflected(p,n),glow=.77+.17*passage(x,-2.1)+edge;
    return [light[0]*(glow+.12*e[0]),light[1]*(glow+.12*e[1]),light[2]*(glow+.12*e[2])]
   },atlas);
   for(const sd of [-1,1]){
    sheet(6,8,(i,t)=>{
     const a=t*PI,u=i*PI/2,r=.058*(1-.63*i**3);
     const p=[sd*(.991+.047*sin(u)+.009*i*sin(a)),.472+r*cos(a),
      -1.986+.15*i-.04*sin(a)*cos(u)];
     return v(p,scale(light,.74+.28*sin(u*2)),sd<0?297-30*i:724+25*i,(sd<0?896:886)+23*t-14*i)
    },atlas);
    const x=.595*sd;
    sheet(8,8,(i,t)=>{
     const j=2*i-1,a=(t-.5)*PI,y=sin(a);
     const p=[x+.055*j*(1-.51*y**6),.477+.144*y,-2.185+.021*j*j-.022*cos(a)];
     return v(p,scale(light,.86+.25*y),(sd<0?390:681)+11*j*(1-.39*y**6),(sd<0?909:901)-39*y)
    },atlas);
    // Lens position and shape use the rear quarters, independent of the
    // cubemap and of the rotating wheel. Braking lights the inner glass.
    const u=sd<0?334:729,y=sd<0?852:838;
    const xx=sd*.797;
    const tail=(r,a)=>[xx+.092*r*sin(a),.683+.136*r*cos(a),-2.083+.024*sd*r*sin(a)+.037*r*r];
    sheet(22,5,(i,t)=>v(tail(t,i*tau),[1+.66*brake+.48*lamps,1+.47*brake+.15*lamps,1+.22*brake],
     u+(sd<0?22:20)*t*sin(tau*i),y-31*t*cos(tau*i)),atlas);
    let first=tail(1,0);
    for(let i=1;i<=26;i++){
     const a=i*tau/26,next=tail(1,a);
     bar(first,next,.012,scale(metal,.68+.31*cos(a)));first=next
    }
    spark(car(xx,.683,-2.115),.19+.095*brake+.042*lamps,'red',.10+.81*brake+.33*lamps*(1-brake),1.05);
    if(sd<0&&s.boost>0)spark(car(-.49,.263,-2.18),.15,'amber',.56*s.boost)
   }
   tube([-.584,.263,-1.64],[-.49,.263,-2.12],.042,.044,[43,33,27]);
   tube([-.513,.263,-1.992],[-.49,.263,-2.121],.044,.042,scale(metal,.49));
   sheet(16,2,(i,t,j,k)=>v([-.49+[.044,.037,0][k]*cos(tau*i),.263+[.044,.037,0][k]*sin(tau*i),-2.123],
    k===0?metal:k===1?[19,17,16]:[4,4,5]));

   // The scuttle and the seating recess leave the road visible through
   // the glass. Each seat has a genuine rounded back and folded piping.
   const chair=(sd,i,t)=>{
    const x=2*i-1;
    return [sd*.426+.312*x*(1-.085*t),.54+.577*t-(.017*x*x+.074*x**6)*t**5,-.46-.087*t+.062*x*x]
   };
   for(const sd of [-1,1]){
    sheet(12,5,(i,t)=>{
     const p=chair(sd,i,t);
     return v(p,scale(light,.54+.45*t),mix(494,607,i),679-22*t+4*(i*2-1)**2)
    },atlas);
    const stitch=[];
    for(let i=0;i<=18;i++)stitch.push(chair(sd,i/18,1));
    ribbon(stitch,.012,[88,40,21]);
    ribbon(stitch.map(p=>[p[0],p[1]-.031,p[2]-.012]),.007,[104,51,29]);
    ribbon(stitch.map(p=>[p[0],p[1]-.036,p[2]-.013]),.004,[235,172,112]);
    sheet(10,1,(i,t)=>{
     const p=chair(sd,i,1);
     return v([p[0],p[1]-.027*t,p[2]+.11*t],scale([186,98,51],1-.22*t))
    })
   }
   sheet(20,4,(i,t)=>v([(i*2-1)*.758,.71+.313*t,.433+.04*t],
    scale([50,31,22],.55+.3*t)),null);
   sheet(20,5,(i,t)=>{
    const a=t*PI,x=i*2-1;
    return v([x*.76,1.013+.039*sin(a)-.027*x*x,.506+.071*cos(a)],
     scale([59,42,32],.58+.34*sin(a)+.35*cos(a)))
   });
   for(const [x,r] of [[-.57,.072],[-.383,.094],[-.182,.084],[.003,.073],[.153,.052]]){
    sheet(18,3,(i,t,j,k)=>{
     const a=tau*i,d=r*[0,.83,.91,1][k];
     return v([x+d*sin(a),.918+d*cos(a),.428-.017*t],k<2?[17,16,15]:scale(metal,.72+.25*cos(a)))
    });
    const c=[x,.918,.409],needle=(a,f)=>[x+r*f*sin(a),.918+r*f*cos(a),.409];
    for(let j=0;j<9;j++)bar(needle(-2.4+j*.6,.52),needle(-2.4+j*.6,.75),.006,metal);
    bar(c,needle((s.speed||0)*.016-2.31+x,.68),.006,[226,146,91])
   }
   const lip=[];
   for(let i=0;i<=24;i++){
    const p=boot(i/24,0);lip.push([p[0],p[1]+.012,p[2]])
   }
   ribbon(lip,.025,scale(metal,.72));
   ribbon(lip.map(p=>[p[0],p[1]+.011,p[2]]),.008,metal);
   const glass=(i,t)=>[(i*2-1)*(.833-.087*t),.955+.436*t+.04*(1-(2*i-1)**2),.602-.198*t+.019*cos(PI*(i-.5))];
   const pane=[{w:1,h:1,data:[0x274c3824]}];
   sheet(12,2,(i,t)=>v(glass(i,t),[1.21,1.64,1.16]),pane,true);
   for(const t of [0,1]){
    const path=[];
    for(let i=0;i<=20;i++)path.push(glass(i/20,t));
    ribbon(path,.028,[22,20,20]);
    ribbon(path.map(p=>[p[0],p[1]+.011,p[2]-.008]),.012,scale(metal,.93));
    bar(glass(t,0),glass(t,1),.034,[22,21,20]);
    bar(glass(t,0).map((x,i)=>i===0?x+(t-.5)*.032:x),
     glass(t,1).map((x,i)=>i===0?x+(t-.5)*.032:x),.012,metal)
   }
   bar(glass(.5,1),[0,1.286,.385],.012,metal);
   sheet(10,4,(i,t)=>{
    const x=i*2-1,y=t*2-1;
    return v([x*.136*(1-.09*y*y),1.285+y*.046*(1-.14*x**6),.376-.007*y],
     light,430+23*x,586-8*y)
   },atlas);
   for(const sd of [-1,1]){
    bar([sd*.847,.914,.435],[sd*1.001,1.05,.438],.021,metal);
    ball([sd*1.005,1.058,.45],.086,.075,.034,scale(metal,.67));
    sheet(16,3,(i,t)=>{
     const x=sin(i*tau)*t,y=cos(i*tau)*t;
     return v([sd*1.002+.075*x,1.058+.065*y,.417+.014*t*t],scale(light,.85+.12*y),224+x*15,638-y*13)
    },atlas);
    bar([sd*.50,.991,.563],[sd*.03,.988,.591],.009,[21,22,23])
   }

  }
  if(stationary)replay(stationary,R);
  else{
   body();
   if(record){stationary=record;record=null}
  }

  // Driver in the left seat. The shoulder girdle and head lag the car
  // independently of the wooden steering wheel and of the sprung body.
  const lean=clamp((s.follow||0)*.58+turn*.42,-1,1);
  const bounce=.006*velocity*sin(metres*1.7)-.024*(s.kick||0);
  const hx=-.426+.054*lean,hy=1.344+bounce,hz=-.114+.037*brake;
  const glance=.42*turn+.09*clamp(s.turnRate||0,-1,1)+.042*sin((s.time||0)*1.9);
  const face=(x,y,z)=>[hx+x*cos(glance)+z*sin(glance),hy+y,hz+z*cos(glance)-x*sin(glance)];
  const shirt=[[.8,.279,.15],[.988,.345,.158],[1.065,.361,.155],[1.111,.341,.14],
   [1.145,.314,.122],[1.17,.252,.111],[1.185,.154,.099],[1.194,.097,.083]];
  sheet(22,7,(i,t,k,j)=>{
   const a=tau*(i-.5),q=cos(a),u=sin(a),[y,rx,rz]=shirt[j],f=rx*u/.361;
   const p=[mix(-.426,hx,min(t*2,1))+rx*u,y+bounce*t,
    -.135-rz*q-.037*(1-t)+.035*brake*t];
   return v(p,scale(light,.62+.19*q+.14*sin(a+.43)*q+.16*t),
    331+74*f,656-18*t+13*f*f+3*sin(a*7+t*3))
  },atlas);
  tube([hx,1.1+bounce,hz],[hx,1.26+bounce,hz],.096,.071,[170,102,62]);
  sheet(14,2,(i,t)=>{
   const a=PI*(i-.5);
   return v([hx+(.146-.027*t)*sin(a),1.164+bounce+.052*t-.006*cos(a),hz-(.15-.01*t)*cos(a)-.024],
    scale(light,.91+.16*t),304+i*54,639-t*11)
  },atlas);
  // Cross sections map the nape, curls, crown and temples to a closed
  // volume. The driver turns into the bend before the body leans.
  const hair=[
   [-.098,.053,.057,329,621,18],[-.070,.091,.096,330,612,23],[-.023,.113,.121,332,594,30],
   [.033,.134,.139,331,577,31],[.092,.128,.137,334,558,27],[.132,.104,.103,335,549,17],
   [.153,.049,.069,335,545,7],[.157,0,0,335,543,0]
  ];
  sheet(18,7,(i,t,k,j)=>{
   const a=tau*(i-.5),[y,x,z,u,b,r]=hair[j];
   const curl=.0058*sin(a*9+j*2.31);
   const edge=max(0,-cos(a)),fringe=clamp((.087-y)*20);
   const p=face(1.12*(x+curl)*sin(a)*(1-.25*edge*fringe),1.08*y+curl*.8,
    -1.09*z*cos(a)*(1-.87*fringe*edge));
   return v(p,scale(light,.81+.28*cos(a-.49)+.08*j/7),u+r*sin(a),b+curl*205)
  },atlas);
  // Below the fringe, the same neck transform carries the jaw,
  // cheek planes, temples, nose and sunglass frame through the turn.
  const skin=night?[120,88,73]:[191,129,89];
  if(eye[2]>-2.6||abs(eye[0])>2.75){
   const jaw=[[-.116,.036,.054,.044],[-.10,.073,.065,.049],[-.069,.106,.083,.039],
    [-.035,.12,.101,.028],[0,.125,.108,.021],[.033,.123,.108,.018],
    [.061,.112,.102,.014],[.086,.096,.087,.012],[.108,.061,.064,0]];
   sheet(22,8,(i,t,k,j)=>{
    const a=tau*i,q=cos(a),[y,x,r,z]=jaw[j];
    const shadow=[.43,.59,.61,.88,.94,1.05,.99,.83,.67][j];
    const lit=shadow*(.72+.21*q+.13*sin(a+.33))+.059*sin(3*a);
    return v(face(x*sin(a),y,z+r*q),scale(skin,lit))
   });
   sheet(8,3,(i,t,k,j)=>{
    const a=tau*i,d=[.015,.022,.014,.009][j];
    return v(face(d*sin(a),-.046+.022*j,.12+.029*sin(PI*t)+d*.55*cos(a)),scale(skin,.8+.25*cos(a)))
   });
   const lips=[];
   for(let i=0;i<7;i++){
    const x=(i-3)*.011;
    lips.push(face(x,-.065+3.4*x*x,.125-4.3*x*x))
   }
   ribbon(lips,.005,[69,39,32]);
   bar(face(-.025,.011,.136),face(.025,.011,.136),.009,[35,23,19])
  }
  for(const sd of [-1,1]){
   ball(face(sd*.12,-.023,.008),.018,.031,.024,skin,7);
   bar(face(sd*.124,-.003,-.018),face(sd*.108,.013,.106),.008,[24,18,15]);
   if(eye[2]>-2.6||abs(eye[0])>2.75){
    sheet(14,3,(i,t)=>{
     const x=cos(tau*i)*t,y=sin(tau*i)*t;
     const p=face(sd*(.059+.052*x),.003+.032*y,.127-.018*x-.007*t*t);
     return v(p,t>.87?[39,26,19]:scale([50,45,40],.67+.39*y+.23*sin(5*y)))
    })
   }
  }

  // Match the cockpit's steering and separate grip positions. The
  // exterior uses positive Y up, so the clockwise angle is subtracted.
  const grips=typeof Cabin!=='undefined'&&Cabin.steering?.(s);
  const steer=grips?-grips.angle:-turn*(.43+.125*turn*turn);
  const wood=a=>[-.401+.218*cos(a),1.075+.177*sin(a),.256+.066*sin(a)];
  for(let i=0;i<30;i++){
   const a=tau*i/30;
   bar(wood(a),wood(a+tau/30),.025,scale([144,68,32],1.03+.21*cos(a+steer)))
  }
  for(let i=0;i<3;i++)bar(wood(i*tau/3+steer),[-.401,1.075,.256],.024,scale(metal,.67));
  ball([-.401,1.075,.254],.048,.048,.016,[37,29,22]);
  for(const sd of [-1,1]){
   const shoulderPoint=[hx+sd*.237,1.088+bounce,-.102+.04*brake];
   const lift=grips?(sd<0?grips.leftOpen:grips.rightOpen):0;
   const a=(sd<0?PI-.22:.22)+(grips?-(sd<0?grips.left:grips.right):steer),hand=wood(a);
   hand[2]-=.012*lift;
   const elbow=[hx+sd*(.351-.025*turn*sd),.955+.09*sin(a)+bounce,.06+.025*brake];
   const end=shoulderPoint.map((x,i)=>mix(x,elbow[i],.79));
   const cloth=scale([218,197,189],night?.62:1);
   tube(shoulderPoint,end,.087,.070,cloth);
   tube(end,elbow,.074,.067,scale(cloth,.92));
   ball(elbow,.061,.052,.057,[163,102,65],8);
   const glove=scale([57,40,30],night?.64:1);
   const wrist=elbow.map((x,j)=>mix(x,hand[j],.72));
   tube(elbow,wrist,.057,.043,skin);
   tube(wrist,hand,.047,.044,glove);
   ball(hand,.046,.052,.043,glove,8);
   for(let i=-1;i<=1;i++){
    const p=wood(a+i*.081);
    bar([p[0],p[1]+.034,p[2]],[p[0],p[1]+.016+.014*lift,p[2]-.033-.008*lift],.014,[83,60,46])
   }
  }
  return true
 }
 return {draw}
})();
