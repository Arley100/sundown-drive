'use strict';
// In 1971 a sign painter and a ferry engineer strung three groups of
// painted lights from the landing to their old chess table. The cable
// hangs from permanent rail posts, outside the moving pedestrian lanes.
const QuayLights=(()=>{
 const {min,max,sin,cos,abs,floor}=Math;
 const smooth=v=>{v=min(1,max(0,v));return v*v*(3-2*v)};
 const iron=[48,46,49],copper=[128,83,54],rim=[194,139,75];
 function light(h,weather,t=h.elapsed){
  if(!h.objects?.lanterns)return null;
  const dark=weather?.dusk??0;
  const fog=smooth((h.weather.fog-.14)/.33);
  // A light at the landing is answered in sequence at the café, then
  // the table. A second evening is evaluated from its actual sky.
  const dusk=max(dark,fog*.46);
  const phase=(index=0)=>smooth((dusk-.171-index*.078)/.125);
  const wind=h.weather.wind||0;
  return {t,phase,dusk,wind,repair:!!h.objects.swallow?.restored,age:h.objects.lanterns.age}
 }
 function strand(q,index,v){
  const base=[3.87+.26*v,4.13,3.94][index];
  const from=[-270,-258,-163][index],span=[12,16,20][index];
  const envelope=4*v*(1-v),t=q.t,phase=q.phase(index);
  const pulse=.5*sin(1.77*t+v*5.7)+.24*cos(1.1*t-v*4.3)+.16*cos(3.15*t+v*2.12);
  const x=338.84+q.wind*envelope*(.22+.082*pulse);
  const y=base-envelope*span*.053+q.wind*envelope*.027*pulse;
  const z=from+span*v;
  const swing=q.wind*(.49+.32*sin(t*2.2+z*.6)+.14*cos(t*1.41+z*.48));
  const tail=.196+.036*cos(z*8.6);
  return {x,y,z,u:x+tail*sin(swing),bottom:y-tail*cos(swing),intensity:phase}
 }
 function draw(h,block,P,beam,face,spark,inView,weather){
  if(block>1||block<0||!h.objects.lanterns)return;
  const q=light(h,weather),metal=q.repair?rim:q.age>48?[72,103,89]:copper;
  for(const j of block===0?[0,1]:[2]){
   const mid=strand(q,j,.5);
   if(!inView(338.84,mid.z,11,93))continue;
   const count=12+4*j,from=strand(q,j,0),to=strand(q,j,1);
   for(const a of j===1?[to]:[from,to]){
    const p=(y,dx=0)=>P(a.x+dx,y,a.z);
    beam(p(1.1),p(a.y+.19),.074,iron);
    beam(p(a.y-.148),p(a.y+.02),.112,metal);
    beam(p(a.y+.13),p(a.y+.201),.137,rim);
    beam(p(1.21),p(1.35),.119,metal)
   }
   let prev=P(from.x,from.y,from.z);
   for(let i=1;i<=count;i++){
    const a=strand(q,j,i/count),p=P(a.x,a.y,a.z);
    beam(prev,p,.019,iron);prev=p;
    if(i%2===0||p[2]<.41||p[2]>78)continue;
    const power=a.intensity,near=p[2]<32;
    const amber=near?min(1,.13+power*.87):power;
    const shade=[181+74*amber,144+87*amber,98+53*amber];
    const top=a.bottom+.072,g=P(a.u,a.bottom,a.z);
    if(near){
     beam(p,P(a.u,top,a.z),.016,iron);
     beam(P(a.u,top+.034,a.z),P(a.u,top-.018,a.z),.125,metal);
     beam(P(a.u,top-.012,a.z),P(a.u,a.bottom-.046,a.z),.136,shade);
     beam(P(a.u,a.bottom-.045,a.z),P(a.u,a.bottom-.085,a.z),.091,shade);
     beam(P(a.u,a.bottom-.08,a.z),P(a.u,a.bottom-.096,a.z),.063,metal);
     if(p[2]<15){
      const side=(y,z)=>P(a.u-.071,y+a.bottom,z+a.z);
      face(side(.021,-.05),side(-.018,0),side(.039,.049),side(.009,0),iron);
      beam(side(.037,-.033),side(.004,-.047),.016,[254,243,218])
     }
    }else beam(P(a.u,top,a.z),P(a.u,a.bottom-.079,a.z),.146,shade);
    if(power>.003)spark(g,1.37,'amber',.77*power)
   }
  }
 }
 return {light,strand,draw}
})();
if(typeof module==='object'&&module.exports&&typeof document==='undefined')module.exports=QuayLights;
