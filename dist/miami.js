'use strict';
// North-up coordinates on the bundled 1536 x 768 Sentinel-2 composite,
// Web Mercator level 14, upper left tile 4541,6975. Game centreline
// traced by hand. Connections and ramps are rounded for the camera.
const Miami=(()=>{
 const knots=[
 [635,524],[589,503],[570,493],[556,478],[540,454],[525,429],[518,420],[510,417],[497,417],[429,422],
 [406,425],[397,422],[391,413],[391,399],[397,391],[409,388],[428,387],
 [493,383],[544,381],[601,378],[657,376],[692,374],[744,373],[791,370],[831,367],
 [839,366],[844,359],[850,355],[861,355],[873,358],[883,364],[902,363],
 [921,361],[931,365],[935,374],[934,417],[937,460],[945,519],[950,555],[953,574],
 [951,582],[944,587],[933,589],[869,615],[858,618],[845,618],[831,615],[813,608],[742,575],[684,547]
 ];
 const {hypot,cos,atan2,round,floor}=Math;
 const metres=40075016.686*cos(25.78*Math.PI/180)/4194304;
 const wrap=(s,n)=>((s%n)+n)%n;
 function resample(line,unit){
  const lengths=[0],N=line.length,at=i=>line[i%N];
  for(let i=0;i<N;i++)lengths.push(lengths[i]+metres*hypot(at(i+1)[0]-at(i)[0],at(i+1)[1]-at(i)[1]));
  const count=round(lengths[N]/unit)*unit,points=[];
  for(let i=0,j=0;i<count;i++){
   const d=i*lengths[N]/count;
   while(lengths[j+1]<d)j++;
   const f=(d-lengths[j])/(lengths[j+1]-lengths[j]);
   points.push([0,1].map(k=>at(j)[k]+(at(j+1)[k]-at(j)[k])*f))
  }
  return points
 }
 // Repeated box filters round each corner, then restore uniform arc length.
 let line=resample(knots,1);
 for(let j=0;j<4;j++){
  const size=line.length,r=26;
  line=line.map((_,i)=>{
   let x=0,y=0;
   for(let k=i-r;k<=i+r;k++){const a=line[wrap(k,size)];x+=a[0];y+=a[1]}
   return [x/(2*r+1),y/(2*r+1)]
  })
 }
 line=resample(line,48);
 const span=line.length,grid=new Float64Array(span*5+5);
 for(let i=0;i<=span;i++){
  const p=line[i%span],a=line[wrap(i-3,span)],b=line[(i+3)%span];
  const dx=b[0]-a[0],dy=b[1]-a[1],d=hypot(dx,dy);
  grid.set([p[0]*metres,p[1]*metres,dx/d,dy/d,atan2(dy,dx)],i*5)
 }
 function sample(s){
  const z=wrap(s,span),i=floor(z),k=i*5,f=z-i;
  const x=grid[k]+(grid[k+5]-grid[k])*f,y=grid[k+1]+(grid[k+6]-grid[k+1])*f;
  const u=grid[k+2]+(grid[k+7]-grid[k+2])*f,v=grid[k+3]+(grid[k+8]-grid[k+3])*f;
  return {x,y,u,v}
 }
 const yaw=s=>{const p=sample(s);return atan2(p.v,p.u)};
 const turn=(a,b)=>{const p=sample(a),q=sample(b);return atan2(p.u*q.v-p.v*q.u,p.u*q.u+p.v*q.v)};
 function nearest(x,y){
  let d=Infinity,n=0;
  for(let i=0;i<span;i+=24){let v=(line[i][0]-x)**2+(line[i][1]-y)**2;if(v<d){n=i;d=v}}
  return n
 }
 const [watson,cut,off,town,north,west,belle,shore,alton,fifth,marina,star,palm]=[1,8,9,10,15,16,25,31,34,40,43,46,49].map(i=>nearest(...knots[i]));
 const bridges=[[0,watson],[cut,off],[west,nearest(498,383)],[nearest(588,379),nearest(597,378)],[nearest(654,376),nearest(676,375)],[nearest(704,374),nearest(722,374)],[nearest(752,372),nearest(771,371)],[nearest(796,370),belle],[nearest(882,364),shore],[nearest(929,589),marina],[star,span]];
 const stops=[[0,'PortMiami'],[cut-96,'Watson Island'],[off-144,'Biscayne ramp'],[west,'Venetian Causeway'],[belle-240,'Belle Isle'],[alton+192,'South Beach'],[star-48,'Star Island']];
 return {span,metres,knots,grid,line,sample,turn,yaw,nearest,watson,cut,off,town,north,west,belle,shore,alton,fifth,marina,star,palm,stops,bridges}
})();
