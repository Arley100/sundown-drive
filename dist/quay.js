'use strict';
// A new free-drive setting on the same left-bending block plan as the Seine.
// It has its own addresses, approach, river profile, recording ID and lap times.
// The 13 original routes and their year progression remain in the same order.
const OldPort=(()=>{
 const land=Object.freeze({...lands[10],harbour:true,city:'Montréal',nation:'Canada',road:'Quai de l’Horloge',
  hor:.759,focus:.576,glow:'#ffbd77',tint:'#a1adbc'});
 const sceneNames=['Terrasse du Quai','Le square','Sous les érables','Vieux-Port'];
 const city=code=>code==='mtl'||code==='montreal'?land:lands.find(l=>l.id===code);
 const code=L=>L.harbour?'mtl':L.id;
 function terraceStyle(h){
  // The yellow dress belongs to one couple at one table.
  if(h.chapter==='encounter')return 2;
  if(h.year<1960)return 0;
  return h.year>=2087?3:1
 }
 function stage(h,k){
  return !h?'legacy':k===0?(h.objects.cafe?'terrace':'shore'):k===1?(h.objects.knight?'chess':'shore'):
   k===2?(h.chapter==='promise'?'promise':h.objects.bench?'bench':'garden'):'quay'
 }
 function perform(c,h,k,style,t,x,y,w,small=false){
  const type=stage(h,k);
  if(type==='garden'||type==='shore')return true;
  if(type==='bench')return Bench.paint(c,images.dinners,t,x,y,w,false,small,h);
  const opts=h?{chapter:h.game,year:h.year,mentor:images.proposal,chess:h.chess}:undefined;
  return Performers.paint(c,k,style,t,x,y,w,false,small,opts)
 }
 function view(s,m){
  if(!Marina.port||!images.oldport||!images.oldportcraft)return false;
  Marina.port(s,m);
  if(typeof QuayWalk!=='undefined'&&s.history)QuayWalk.draw(s,Marina.shoreView?Marina.shoreView(s,m):m);
  else {g.fillStyle=gradient(g,0,H*.753,0,H,'#ceb696','#896a5e');g.fillRect(0,H*.753,W,H*.248)}
  if(s.history&&typeof Garden!=='undefined')Garden.air(s.history,3,s.history.elapsed,min(H,W*1.45));
  return true
 }
 return {land,sceneNames,city,code,view,terraceStyle,stage,perform}
})();
