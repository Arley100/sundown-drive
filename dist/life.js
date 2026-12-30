'use strict';
// Each performance occupies three rows of a motion atlas. 1895 and 1915 share a wardrobe.
const styleOf=e=>[1,2,3,0,0][e], castOf=e=>[[0,1],[2,3,5],[4,5,3],[6,7]][styleOf(e)];
const places=['Café','Chess in the park','The proposal'],stories=['dinners','gamers','proposal'];
const names=[
 ['Bayview Café','Bayfront Park','Biscayne Bay'],
 ['Lakeside Tea House','Sakura Garden','Lake Kawaguchi'],
 ['Caffè del Porto','Giardino dei Limoni','Terrazza sul Mare'],
 ['Café Lotus','The Palm Garden','Giza Plateau'],
 ['Café da Praia','Jardim do Mar','Guanabara Bay'],
 ['Fjord Café','Harbour Garden','Under the aurora'],
 ['Jasmine Court','Riverside Garden','Yamuna at dawn'],
 ['Westminster Tea Room','The Green','South Bank'],
 ['Harbour Café','Waterside Gardens','Sydney Harbour'],
 ['Acacia Lodge','Shaded Grove','At the foot of Kilimanjaro'],
 ['Café du Soir','Jardin des Roses','Quai de Seine'],
 ['Lakeside Lodge','Pine Grove','Moraine Lake'],
 ['Moonlight House','Riverside Park','The Bund']
];
const dry=id=>id==='ke'||id==='eg';
function lifeAssets(era){
 return ['vessels',...stories,'traffic','act-'+styleOf(era),'bistros','bird0','bird1','promenade','passers',...(era===1&&typeof Cabin!=='undefined'?['driverhide']:[])]
}
function prepareLife(era){
 return Promise.allSettled(lifeAssets(era).map(load));
}
const frac=n=>n-Math.floor(n);
const altStyle=(e,j)=>castOf(e)[floor(rand(j+42)*castOf(e).length)];
// Waves travel across the reflected sky. Short wind ripples ride on longer swells.
function tide(c,sky,skyX,skyW,hor,h,extent,t,L,lightX,detail=false){
 if(!sky||dry(L.id)||extent<=0)return;
 if(typeof Marina!=='undefined'&&images.vessels&&Marina.sea(c,sky,skyX,skyW,hor,h,min(H-h,extent),t,L))return;
 const r=sky.height*(1-hor),warm=L.glow,depth=Math.min(extent,H*.24);
 const n=detail?51:31;
 c.save();c.beginPath();c.rect(0,h,W,depth);c.clip();
 c.fillStyle=L.tint;c.fillRect(0,h,W,depth);
 for(let i=0;i<n;i++){
  const q=i/n,v=q*q*.76+q*.24,v2=((i+1)/n)**2*.76+(i+1)/n*.24;
  const d=1/(.27+v),a=d*7.71+t*1.27,b=d*19.2-t*2.3,f=sin(a)+.6*sin(b)+.32*sin(b*2.2+t);
  const src=clamp(v*.87+.026+(.013+.034*q)*f,.008,.973);
  const dx=(sin(a*.79+t)*3.9+sin(b*1.5)*2.6)*(1+q)*H/810;
  const sy=sky.height-r+src*r;
  c.drawImage(sky,0,sy,sky.width,min(sky.height-sy,max(1,(v2-v)*r)),skyX+dx,h+v*depth,skyW,1.2+depth*(v2-v));
 }
 c.fillStyle=gradient(c,0,h,0,h+depth,'#101a2b00','#12253424','#13273b77');
 c.fillRect(0,h,W,depth);
 for(let j=0;j<(detail?290:120);j++){
  const depth0=frac(rand(j+27)+t*(.031+.016*rand(j+77)));
  const zy=.04+depth0**1.68*.93,y=h+depth*zy;
  const x=frac(rand(j*11+122)+t*.006+sin(j+t*.87)*.004)*W;
  const u=sin(t*(1.38+rand(j)*2)+j*25+sin(t*.3+j));
  const spec=Math.exp(-(((x-lightX)/(W*(.053+.09*zy)))**2));
  c.globalAlpha=(.065+.28*spec+.13*abs(u))*sin(depth0*PI);
  c.fillStyle=u<-.34?'#162636':spec>.24?'#fffce9':warm;
  c.fillRect(x,y,H*(.006+zy*.045)*(.4+.6*rand(j+36)),max(.76,H*(.0005+.0016*zy)))
 }
 c.globalAlpha=1;
 if(['us','it','fr','au','br','jp','in','cn','no'].includes(L.id)){
  const m=detail?4:3;
  for(let j=0;j<m;j++){
   const scale=(.012+.01*rand(177+j))*(detail?1.9:1)*H,dir=j%2?-1:1;
   let v=(.1+.124*j),x=(frac(.115+j*.363+dir*t*(.005+j*.001)+.12*skyX/skyW)*1.19-.09)*W;
   let y=h+v*depth+sin(t*1.75+j)*scale*.034;
   c.save();c.translate(x,y);c.scale(scale*dir,scale);c.rotate(.043*sin(t*1.82+j));
   for(let k=0;k<5;k++){
    let d=frac(t*.36+k*.2);
    c.globalAlpha=(1-d)*.47;c.fillStyle='#ffefd4';c.fillRect(-1.88*d-.28,.13+.12*d,.25+d*.4,.048)
   }
   c.globalAlpha=.94;poly(c,[-.8,0,.9,0,.55,.23,-.63,.23],'#2d1c28');
   poly(c,[0,-1.69,-.05,-.06,-.74,-.06],'#fff3d4');poly(c,[.07,-1.31,.084,-.08,.61,-.08],'#fad9af');
   c.restore()
  }
 }
 c.restore()
}
function drawPed(c,id,viewId,step,x,y,h,mirror=false){
 const im=images['walk-'+id];if(!im||h<1.2)return;
 const cell=im.width/6,frame=floor(frac(step)*12),w=h*1.074;
 c.save();c.translate(x,y);if(mirror)c.scale(-1,1);
 c.save();c.globalAlpha*=.6;c.drawImage(sprites.shade,-w*.235,-w*.042,w*.47,w*.084);c.restore();
 c.drawImage(im,(frame%6)*cell,cell*(viewId*2+floor(frame/6)),cell,cell,-w*.5,-w*.966,w,w);
 c.restore()
}
function drawPlay(c,e,kind,phase,x,y,w){
 const hd=w>160&&images['stage-'+styleOf(e)+'-'+kind];
 const im=hd||images['act-'+styleOf(e)];if(!im||w<2)return;
 const cols=hd?6:8,cell=im.width/cols,f=floor(frac(phase)*24);
 c.save();c.globalAlpha*=.58;c.drawImage(sprites.shade,x-w*.5,y-w*.055,w,w*.096);c.restore();
 c.drawImage(im,cell*(f%cols),cell*((hd?0:kind*3)+floor(f/cols)),cell,cell,x-w*.5,y-w*.914,w,w)
}
function atlas(c,id,style,x,y,width,height){
 const im=images[id];if(!im)return;
 const sw=im.width*.5,sh=im.height*.5;
 let a=style%2*sw,b=floor(style/2)*sh,w=sw,h=sh;
 if(id==='bistros'){b+=style===0?96:style===1?63:82;h=style===0?484:style===1?504:456}
 if(id==='gamers'){b+=style<2?69:42;h=522}
 if(id==='proposal'){a=style%2?590:0;w=style%2?638:591;b=style>1?617:0;h=style>1?656:610}
 c.drawImage(im,a+2,b+1,w-4,h-2,x-width*.5,y-height,width,height)
}
function bird(c,x,y,w,dir,t,air,variant=0){
 const im=images['bird'+(variant%4===0?1:0)];
 if(w<.86||!im)return;
 const cell=im.width/6,f=floor(frac(t*(air?3.66:.61)+variant*.23)*12)+(air?12:0);
 c.save();c.translate(x,y);c.scale(dir,1);
 if(!air){c.save();c.globalAlpha*=.51;c.drawImage(sprites.shade,-w*.39,w*.154,w*.767,w*.165);c.restore()}
 c.drawImage(im,f%6*cell,floor(f/6)*cell,cell,cell,-w*.91,-w*.91,w*1.82,w*1.82);
 c.restore()
}
// A gentle procession in the two outer lanes. Keep one long, continuous distance
// clock through a change of year, even as engine speeds and the car bodies change.
const trafficFrames=[
 [237,23,344,228,1.85,.406],[962,2,342,249,1.93,.377],
 [248,261,326,259,1.9,.605],[953,276,358,241,1.89,.58],
 [136,548,543,170,2.23,.205],[901,522,476,196,2.04,.16],
 [270,738,287,279,1.56,.344],[984,739,302,281,1.63,.326]
];
const carSpacing=121,carAt=(s,j)=>s.stream+37+j*carSpacing;
function flow(s,dt,cruising){
 const j=Math.round((s.z-s.stream-37)/carSpacing),side=j%2?-1:1;
 const distance=carAt(s,j)-s.z;
 const horse=s.era===3||s.transition?.era===3;
 s.blocked=0;
 let speed=cruising*(.756+.029*sin(s.stream/110));
 if(!horse){
  // Let the car ahead open a gap when the player moves in behind it.
  const inLane=ease((s.tire*side-.68)/.78),close=(1-ease((abs(distance)-9)/16))*ease((abs(distance)-5.5)/2.4);
  if(distance>0)speed=lerp(speed,max(speed,s.speed+5),inLane*close);
  else speed=lerp(speed,min(speed,max(0,s.speed-3)),inLane*close);
  // Keep a car alongside from being clipped during a late lane change.
  if(abs(distance)<5.5&&s.tire*side>=1.22){
   s.blocked=side;s.tire=side*1.22
  }
 }
 s.stream+=speed*dt/3.6;s.neighbour={side,distance,speed}
}
function addTraffic(s,z,add){
 if(s.era===3||!images.traffic)return;
 const j0=floor((z-s.stream-37)/carSpacing);
 for(let j=j0;j<=j0+3;j++){
  const a=carAt(s,j),sd=j%2?-1:1;
  const id=(s.era===4?6:s.era*2)+(Math.abs(floor(j/2)+j)%2);
  add(a,sd,'traffic',3.38+.055*sin(a/38),trafficFrames[id][4],id)
 }
}
function motorcar(c,s,n,x,y,sd,S){
 const [a,b,iw,ih,w,tail]=trafficFrames[n],width=w*s,h=width*ih/iw;
 const hover=S.era===2,t=S.time,light=hover?(n===4?'#ffab37':'#18eaff'):'#ff3223';
 c.save();c.translate(x,y+.13*s);c.drawImage(sprites.shade,-width*.66,-h*.19,width*1.32,h*.33);
 if(hover){
  glow(c,0,0,width*.88,width*.146,light,.53);
  c.translate(0,-s*(.56+.097*sin(2.73*t+sd)));
 }else c.translate(0,s*(S.era===4?.014:.004)*sin(t*17));
 c.drawImage(images.traffic,a,b,iw,ih,-width*.5,-h,width,h);
 c.globalCompositeOperation='lighter';
 for(let d of [-1,1]){
  const tx=d*width*[.316,.416,.298,.32,.31,.384,.244,.27][n];
  glow(c,tx,-h*tail,width*(hover?.167:.127),width*.091,light,hover?.81:.48);
  if(S.era!==4)glow(c,tx,h*.127,width*.142,width*.212,light,S.land.id==='uk'?.53:.184)
 }
 c.restore()
}
function street(S,z,add){
 addTraffic(S,z,add);
 const L=S.land,e=S.era,t=S.time,step=dry(L.id)?49:L.id==='ca'||L.id==='no'?35:18;
 for(let sd of [-1,1])for(let lane=0;lane<2;lane++){
  const dir=lane===0?-1:1,rate=1.08+.22*rand(sd*35+lane),d=step*(1.34+.24*lane);
  const shift=t*rate*dir+sd*7+lane*16;
  const begin=floor((z-shift-6)/d);
  for(let j=begin;j<begin+1+184/d;j++){
   const seed=j+sd*26+lane*97,a=j*d+shift+rand(seed)*d*.65;
   if(a<z-5||a>z+162)continue;
   // Clear the pockets around café tables.
   const spot=34+((sd>0?0:39)+81*Math.round((a-34-(sd>0?0:39))/81));
   const inside=1-ease((abs(a-spot)-1.7)/3.4);
   // Walk in two counter-flow lanes. Pairs tuck into single file at tables.
   const off=(lane===0?6.38:7.76)-inside*(lane===0?.16:1.08);
   const actor=(partner,x,depth)=>add(depth,sd,'ped',x,1.60+.26*rand(seed+4+partner*19),
    {id:altStyle(e,seed),seed,partner,dir,step:t*rate/(partner?1.236:1.257)+rand(seed+22+17*partner),flip:sd<0});
   actor(0,off,a);
   if(lane===0&&rand(seed+84)>(step>30?.85:.57))
    actor(1,off+.706*(1-inside),a+.264+1.208*inside);
  }
 }
 for(let j=floor((z-48)/81);j<=(z+239)/81;j++){
  for(let sd of [-1,1]){
   const at=34+j*81+(sd<0?39:0),k=((j*2+(sd<0?1:0))%3+3)%3;
   if(dry(L.id)&&sd<0&&j%2===0)continue;
   if(k===0)add(at+4,sd,'cafe',10.6,5.43,k);
   add(at,sd,'play',7.52,2.42,k);
   if(k!==2)for(let i=0;i<4;i++){
    const a=at-(i*.417+3.12)+.083*sin(t*2+i);
    const dist=a-z,launch=ease((16-dist-i*.6)/14),turn=launch*launch;
    add(a+turn*2,sd,'pigeon',6.23+.4*rand(i+j)-turn*(6.1+i*2.1),.44,{i,launch,y:launch*(1.2+.67*i)+2.6*turn})
   }
  }
 }
}
function streetItem(item,s,x,y,S){
 const {type,num:n,side:sd,size,at}=item,t=S.time;
 if(type==='traffic')motorcar(g,s,n,x,y,sd,S);
 else if(type==='ped'){
  if(typeof StreetCast==='undefined'||!StreetCast.draw(g,n,x,y,s*size,S.era,S.land.id))
   drawPed(g,n.id,n.dir<0?0:1,n.step,x,y,s*size,n.flip)
 }
 else if(type==='pigeon')bird(g,x,y-(n.y+.108)*s,size*s,-sd,t,n.launch>.015,n.i);
 else if(type==='play'){
  const frame=n===2?clamp((60-(at-S.z))/55,.01,.714):t/(n?4.3:3.5)+at*.061;
  if(typeof Performers==='undefined'||!Performers.paint(g,n,styleOf(S.era),t,x,y,size*s*.796,false,true))
   drawPlay(g,S.era,n,frame,x,y,size*s)
 }else if(type==='cafe'){
  const w=size*s*1.33;
  poly(g,[x-w*.53,y-s*.052,x+w*.53,y-s*.052,x+w*.46,y+s*.39,x-w*.46,y+s*.39],'#43323b');
  stroke(g,[x-w*.52,y,x+w*.52,y],'#db9667',s*.057);
  atlas(g,'bistros',styleOf(S.era),x,y,w,size*s);
  glow(g,x,y-size*s*.37,size*s*.89,s*size*.55,'#ff9652',.16);
 }else return false;
 return true
}
// Short stops along the road share its location, light, clock and wardrobe.
let stopView=null,still=null,fadeTime=0,fadeLength=.63;
function cut(sec=.63){
 if(W<2||H<2)return;
 if(!still)still=document.createElement('canvas');
 if(still.width!==W||still.height!==H){still.width=W;still.height=H}
 still.getContext('2d').drawImage(view,0,0);fadeTime=fadeLength=sec;
}
function dissolve(dt){
 if(!still||fadeTime<=0)return;
 fadeTime-=dt;
 if(fadeTime>0){
  g.globalAlpha=ease(fadeTime/fadeLength);
  g.drawImage(still,0,0,W,H);g.globalAlpha=1
 }else {still.width=1;still.height=1;still=null}
}
function primeStage(e,n){
 const key='stage-'+styleOf(e)+'-'+n;
 load(key).then(()=>{
  // Bound texture memory while the tour circles the globe.
  for(const old of Object.keys(images)){
   if(old.startsWith('stage-')&&old!==key&&old!=='stage-'+styleOf(S.era)+'-'+stopView?.kind){
    delete images[old];delete loads[old]
   }
  }
 }).catch(()=>{});
 load(stories[n]).catch(()=>{})
}
function filmRide(){
 if(S.free&&!pending&&!stopView&&!S.transition){cut(.85);exitGrid();visit();updateHud()}
 if(panel.open)closeMenu();
 if(stopView||pending||S.transition)return;
 if(!S.running)start();
 if(typeof Night!=='undefined'&&Night.hood)switchLens();
 S.cruise=true;S.film=true;S.primed=false;S.untilStop=11;S.filmIndex=0;
 if(!S.night&&(!scenic||S.stops))primeStage(S.era,0);updateHud();cinema(true);notify('Film ride · Tap anywhere to take over',3500)
}
function endFilm(){
 if(!S.film)return;
 S.film=false;cinema(false);
 if(stopView)leaveScene();
 notify('Back at the wheel · Cruise on',1900)
}
function advanceFilm(dt){
 if(!S.film||S.night||(scenic&&!S.stops))return;
 if(stopView){
  const m=stopView;
  if(!m.didAction&&m.t>(m.kind===2?4.563:m.kind===1?2.964:1.79)){m.didAction=true;if(m.kind===3)m.follow=true;else sceneAction()}
  if(!m.didPhoto&&m.t>4.52&&images[stories[m.kind]]){
   m.didPhoto=true;cut(.83);m.portrait=true;tagScene()
  }
  if(m.t>=8.76){leaveScene();S.untilStop=26;S.filmIndex=(S.filmIndex+1)%4}
 }else if(!S.transition&&!pending){
  S.untilStop-=dt;
  const clear=!S.tour||S.length-S.z>rides[S.era].leg*.18;
  if(S.untilStop<5&&clear&&!S.primed&&S.filmIndex<3){primeStage(S.era,S.filmIndex);S.primed=true}
  if(S.untilStop<=0&&clear){S.primed=false;showScene(S.filmIndex)}
 }
}

function tagScene(){
 const m=stopView,L=S.land,date=S.history?.year??years[S.era];
 const label=S.history&&m.kind===2&&S.history.chapter!=='promise'?
  (S.history.objects.bench?'A seat by the river':'The garden'):places[m.kind];
 if(typeof Lookout!=='undefined')Lookout.update(m);
 const print=!!m.sketch;
 $('sketch').hidden=!Keepsake.available(S.history,m.kind);
 $('sketch').textContent=print?'Café':'Sketch';
 $('sketch').setAttribute('aria-pressed',print);
 const quietGarden=S.history&&m.kind===2&&S.history.chapter!=='promise';
 $('sceneReplay').hidden=print||m.kind===3||S.history&&(['garden','shore'].includes(OldPort.stage(S.history,m.kind))||
  m.kind===2&&S.history.chapter==='beyond');
 $('flock').hidden=print||!!quietGarden;
 $('sceneLens').hidden=print||m.kind===3;
 $('sceneLens').innerHTML=icon('camera')+(m.closeUp?'Wide view':'Close-up');
 $('sceneLens').setAttribute('aria-pressed',!!m.closeUp);
 if(m.kind===3){
  $('scenePlace').textContent=L.harbour?OldPort.sceneNames[3]:Marina.names[L.i];
  $('sceneKind').textContent=m.look?'Drag to look around':(m.recall?'Memory · ':'')+'Waterfront   ·   4 / 4';
  $('sceneInfo').textContent=L.city+' · '+date;
  $('portrait').innerHTML=icon(m.follow?'eye':'camera')+(m.follow?'Free view':'Follow boat');
  $('portrait').setAttribute('aria-pressed',!!m.follow);
  $('flock').innerHTML=icon('sea')+(S.era>=3?'Other boat':'Next boat');
  $('listen').innerHTML=icon(m.quiet||sound.muted?'muted':'sound');
  $('listen').setAttribute('aria-label',m.quiet||sound.muted?'Unmute audio':'Mute audio');
  view.setAttribute('aria-label',$('scenePlace').textContent+(m.look?', lookout. Drag to look around.':', waterfront. Drag horizontally to pan.'));
  return
 }
 $('scenePlace').textContent=print?Keepsake.label(S.history):L.harbour?OldPort.sceneNames[m.kind]:names[L.i][m.kind];
 const cue=m.preview?'Preview · ':m.recall?'Memory · ':'';
 $('sceneKind').textContent=print?'Mina’s sketch   ·   '+date:cue+label+'   ·   '+(m.kind+1)+' / 4';
 $('sceneInfo').textContent=L.city+' · '+date;
 $('portrait').innerHTML=icon(m.portrait?'play':'camera')+(m.portrait?'Resume':'Portrait');
 $('portrait').setAttribute('aria-pressed',m.portrait);
 $('flock').innerHTML=icon(m.kind===2?'sunBurst':'eye')+(m.kind===2?'Celebrate':'Scatter pigeons');
 $('listen').innerHTML=icon(m.quiet||sound.muted?'muted':'sound');
 $('listen').setAttribute('aria-label',m.quiet||sound.muted?'Unmute audio':'Mute audio');
 view.setAttribute('aria-label',cue+$('scenePlace').textContent+', '+label+', '+L.city+' '+date+(m.portrait?', portrait':m.recall?', replay':', live view'))
}
function showScene(kind=0,direct=false){
 if(S.transition||pending){notify('Look around on arrival');return}
 if(photoMode||panel.open)return;
 if(stopView?.look)Lookout.end();
 if(!direct)cut(.78);const old=stopView;
 if(!old){
  clearInput();if(!S.film)cinema(false);if(!direct)sound.init();
  seen.add(S.land.harbour?'ca':S.land.id);save();
  app.classList.add('onFoot');$('scenes').hidden=!!S.film
 }
 const n=(kind+4)%4;
 stopView={kind:n,quiet:direct,portrait:false,t:0,flight:-12,boom:-8};
 if(S.land.harbour)Chronicle.scene(S,stopView);
 sound.move=-1;tagScene();sound.mix();
 if(n===3){
  load('vessels').catch(()=>{});
  if(!images[backdrop(S.land,S.era)])prepare(S.land,S.era).catch(()=>{});
  if(!S.film)notify('Drag sideways to look along the shore',2300);
  return
 }
 primeStage(S.era,n);
 const entering=stopView;
 prepareLife(S.era);load(stories[n]).catch(()=>{if(stopView===entering){setPortrait(entering,false);tagScene()}});
 load('leaf-3').catch(()=>{});
 if(!images[backdrop(S.land,S.era)])prepare(S.land,S.era).catch(()=>{});
 if(n===0)sound.cafe();
 if($('scenes').animate)$('scenes').animate([{opacity:.2},{opacity:1}],{duration:370})
}
function leaveScene(){
 if(!stopView)return;
 if(stopView.look)Lookout.end();
 if(S.history)Chronicle.hideComparison();
 cut(.71);stopView=null;if(S.history)Chronicle.mark(null);app.classList.remove('onFoot');$('scenes').hidden=true;clearInput();
 if(!S.running)start();else{sound.init();updateHud()}
 sound.mix();scenery(S)
}
function showSketch(){
 const m=stopView;
 if(!m||S.film||!Keepsake.available(S.history,m.kind))return false;
 cut(.27);Chronicle.hideComparison();m.match=m.lens=null;
 m.sketch=!m.sketch;Chronicle.mark(m);tagScene();return true
}
function sceneLens(){
 const m=stopView;
 if(!m||m.kind===3||S.film)return;
 if(m.sketch){showSketch();return}
 if(S.history){Chronicle.hideComparison();m.match=null}
 cut(.31);m.closeUp=!m.closeUp;if(S.history)Chronicle.mark(m);tagScene()
}
function replayScene(){
 const m=stopView;
 if(!m||m.kind===3||m.sketch||S.film||m.kind===2&&S.history?.chapter==='beyond')return;
 cut(.28);
 setPortrait(m,false);
 m.t=0;m.flight=-12;m.boom=-8;m.recall=!!S.history;
 m.preview=m.kind===2&&S.history?.chapter==='promise'&&S.history.sceneTime.proposal<0;
 tagScene()
}
function sceneAction(){
 if(!stopView||stopView.sketch)return;
 let m=stopView;
 if(m.kind===3){cut(.52);m.craft=((m.craft||0)+1)%(S.era>=2?2:3);m.changed=m.epoch=m.t;m.pitch=-.073;m.yaw=0;m.track=0;m.scroll=0;m.fixedPan=false;tagScene();return}
 if(m.portrait&&!S.film){setPortrait(m,false);tagScene()}
 if(m.kind===2){
  if(S.history&&S.history.chapter!=='promise')return;
  if((S.history?Chronicle.actorClock(S.history,2,m.t,m.recall):m.t)-m.boom<.78)return;
  m.boom=S.history?Chronicle.actorClock(S.history,2,m.t,m.recall):m.t;sound.chime(true);
 }else{
  if(S.history){
   const h=S.history,mask=PortFlock.takeOff(h.elapsed,h.flock?.[m.kind],m.kind);
   if(mask==null||!Chronicle.current.scatter(m.kind,mask))return;
   S.history=Chronicle.current.read();Chronicle.mark(m)
  }else if(m.t-m.flight<4.9)return;
  m.flight=m.t;sound.wings()
 }
}
function setPortrait(m,on){
 m.portrait=on;
 m.poseTime=on&&S.history?Chronicle.actorClock(S.history,m.kind,m.t,m.recall):undefined;
 m.heldFlock=on?S.history?.elapsed:undefined
}
function flipPortrait(){
 if(!stopView)return;
 const m=stopView;
 if(m.kind===3){
  if(m.look){Lookout.end();tagScene();return}
  if(m.follow) {
   m.changed=m.t-2.8;m.track=0;m.scroll=0
  }else if(m.t-(m.changed||0)>9||m.scroll){m.changed=m.t-2.8;m.scroll=0}
  m.fixedPan=false;
  cut(.36);m.follow=!m.follow;tagScene();return
 }
 if(!m.portrait&&!images[stories[m.kind]]){
  load(stories[m.kind]).then(()=>{if(stopView===m){setPortrait(m,true);tagScene()}}).catch(()=>{$('portrait').textContent='Retry portrait'});return
 }
 cut(.42);setPortrait(m,!m.portrait);tagScene();sound.chime(false);
}
function celebration(t,w,h,tech){
 if(t<0||t>6)return;
 g.save();g.globalCompositeOperation='lighter';
 for(let b=0;b<5;b++){
  let k=(t-b*.44)/2.63;if(k<0||k>1)continue;
  const x=w*[.27,.73,.48,.18,.84][b],y=h*[.32,.22,.19,.29,.34][b],size=min(w*.194,h*.24)*(1-(1-k)**3);
  const col=tech?['#48e6ff','#ff7dcc','#8dc2ff'][b%3]:['#ffb460','#ff557e','#ffe7c6'][b%3];
  g.globalAlpha=clamp(1.2-k*1.31,0,1);
  glow(g,x,y,h*.19,h*.19,col,(1-k)**4);
  for(let j=0;j<92;j++){
   const a=PI*2*j/92,d=.48+.52*rand(j*91+b),dx=b===2?sin(a)**3:cos(a)*d;
   const dy=b===2?(-13*cos(a)+5*cos(2*a)+2*cos(3*a)+cos(4*a))*.062:sin(a)*d;
   const xx=x+dx*size,yy=y+dy*size+k*k*h*.089;
   stroke(g,[xx,yy,xx-dx*h*.011*(1-k),yy-dy*h*.011*(1-k)-h*k*.008],col,max(.7,h*.0021*(1-k)));
   if(j%3===0)glow(g,xx,yy,h*.009,h*.009,col,.78)
  }
 }
 g.restore()
}
// Keep the soft focus pass on a draw-only canvas. The visible target never
// needs to round-trip through a willReadFrequently (CPU) scratch surface.
let stopLens,stopBackdrop;
function lensSurface(canvas,w,h){
 if(!canvas||canvas.width!==w||canvas.height!==h){
  canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  canvas.getContext('2d',{alpha:false})
 }
 return canvas
}
function focusStop(strength,source=view){
 const a=Math.max(48,Math.round(W*126/H)),b=126;
 stopLens=lensSurface(stopLens,a,b);
 const c=stopLens.getContext('2d');
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality=source===view?'medium':'low';
 c.drawImage(source,0,0,a,b);
 g.save();g.globalAlpha=strength*.955;g.imageSmoothingEnabled=true;
 const pad=W*.012*strength;
 g.drawImage(stopLens,-pad,-pad*H/W,W+2*pad,H+2*pad*H/W);
 g.fillStyle='#270c201c';g.fillRect(0,0,W,H);
 g.restore()
}
// Auto renders the distant, defocused layer at twice the 126-line lens
// sampling rate. Fast uses one sample. The water and plants share the
// temporary viewport. Always restore it before positioning the actors.
function stopDistance(lines,paint,base,rise,u){
 const target=g,width=W,height=H,scale=lines/H;
 stopBackdrop=lensSurface(stopBackdrop,Math.max(1,Math.round(W*scale)),lines);
 try{
  g=stopBackdrop.getContext('2d');W=stopBackdrop.width;H=lines;
  paint(base*scale,rise*scale,u*scale,scale);
  focusStop(.82,stopBackdrop)
 }finally{g=target;W=width;H=height}
 g.drawImage(stopBackdrop,0,0,W,H)
}
function stopStrips(c,mat,x,y,off,height){
 const strips=54;
 for(let i=0;i<strips;i++){
  const a=i/strips,b=(i+1)/strips,width=W*(1.16+1.46*a);
  const z=2.1*a/(1+1.1*a),zz=2.1*b/(1+1.1*b);
  c.drawImage(mat,0,mat.height*z,mat.width,mat.height*(zz-z),
   x+.5*(W-width)+off*(1+2*a),y+a*height,width,height/strips+.75)
 }
}
// The camera translates the near edge by three times the far edge.
// A shear of the projected paving follows that same pan and allows a
// single soft-light composite per live frame. The dolly sets its height.
let stopPaving,stopBlades;
function softPaving(mat,base,off){
 if(!stopPaving||stopPaving.mat!==mat||stopPaving.w!==W||stopPaving.h!==H){
  const pad=Math.ceil(.1*min(H,W*1.45))+2,height=Math.ceil(.355*H);
  const tile=lensSurface(null,W+2*pad,height);
  stopStrips(tile.getContext('2d'),mat,pad,0,0,height);
  stopPaving={mat,w:W,h:H,pad,tile}
 }
 const {pad,tile}=stopPaving;
 g.transform(1,0,2*off/tile.height,(H-base)/tile.height,off-pad,base);
 g.drawImage(tile,0,0)
}
function softGrass(t,u,pan,base,scale){
 if(!stopBlades){
  stopBlades=Array.from({length:16},()=>[]);
  for(let j=0;j<655;j++){
   const q=rand(j+42);
   stopBlades[(floor(q*8)*2)+(j%3?1:0)].push({x:rand(j),q,j})
  }
 }
 // Batch subpixel strokes by ink and distance. Wind and parallax still
 // move each blade individually, including those crossing a screen edge.
 for(let i=0;i<stopBlades.length;i++){
  g.beginPath();g.strokeStyle=i%2?'#d4c66050':'#28262366';
  g.lineWidth=(1+(floor(i/2)+.5)*1.4/8)*scale;
  for(const {x,q,j} of stopBlades[i]){
   const sx=frac(x-pan*q*.13)*W,sy=base+(H-base)*q;
   g.moveTo(sx,sy);g.lineTo(sx+u*.004*sin(2*t+j),sy-u*(.002+.018*q)*q)
  }
  g.stroke()
 }
}
function shoot(S,m,liveMode=1){
 if(m.kind===3){if(m.look&&Lookout.paint(m))return;if(S.land.harbour&&OldPort.view(S,m))return;Marina.view(S,m);return}
 const e=S.era,L=S.land,k=m.kind,history=S.history;
 const t=history&&!m.portrait?Chronicle.actorClock(history,k,m.t,m.recall):m.poseTime??m.t;
 if(m.sketch&&Keepsake.available(history,k)){m.lens=null;Keepsake.paint(g,history,t,W,H);return}
 const style=history&&k===0?OldPort.terraceStyle(history):history&&k===2&&history.chapter==='promise'?2:styleOf(e),tech=e===2;
 const sceneId=S.night?'skyline':backdrop(L,e),sky=history&&typeof Riverfront!=='undefined'?Riverfront.image(history,images[sceneId]):images[sceneId],isNight=S.night||['cn','uk','no'].includes(sceneId);
 const intimate=!!(m.closeUp||S.film&&m.portrait);
 const match=m.match,act=history?OldPort.stage(history,k):null;
 const u=min(H,W*1.45),pan=match?match.pan:sin(t*.143)*.049-(intimate?.038:.089)*(1-ease(t/3.3));
 const dolly=match?match.dolly:intimate&&k===2&&(!history||act==='promise')?ease((t-1.421)/2.36)*(1-ease((t-7.49)/2.38)):0;
 const base=H*(.645+.067*dolly),extra=ease(t/4.3),rise=match?H*match.rise:H*(.022*(1-extra)-.027*dolly);
 function paintDistance(base,rise,u,scale){
  const horizon=.485*H+rise;
  const hor=({skyline:.754,usold:.81,auold:.76,cnold:.75})[sceneId]||L.hor;
  const aim=({skyline:.446,usold:.6,auold:.61,cnold:.55})[sceneId]||L.focus;
  const skyH=max(H*.56/hor,W*.366)*(1+.12*dolly),skyW=skyH*3;
  // Keep both edges outside the frame, including the sideways swell in
  // tide(). Use the same fraction of the panorama in previews and exports.
  const margin=skyW*.012;
  const skyX=clamp(W*.5-aim*skyW+pan*.29*u,W-skyW+margin,-margin);
  g.fillStyle=L.tint;g.fillRect(0,0,W,H);
  if(sky)g.drawImage(sky,skyX,horizon-hor*skyH,skyW,skyH);
  tide(g,sky,skyX,skyW,hor,horizon,base-horizon+2*scale,S.time,L,skyX+skyW*aim,true);
  if(tech){g.fillStyle='#2c237a39';g.fillRect(0,0,W,H)}
  if(k===2&&(!history||history.chapter==='promise')&&m.boom!==-8)celebration(t-m.boom,W,H,tech);
  const y=base-H*.033;
  // Carved balustrade, far promenade, flagstone plaza and ground contact shadows.
  const col=tech?'#161634':S.night?(k===1?'#132929':'#25263e'):k===1?'#394327':isNight?'#292438':'#87614e';
  g.fillStyle=gradient(g,0,base,0,H,mix(col,L.glow,.49),col,mix(col,'#151328',.77));
  g.fillRect(0,base,W,H-base);
  const off=pan*u*.37;
  const groundMat=images[k===1?'turf':'cobbles'];
  if(groundMat){
   g.save();g.globalCompositeOperation='soft-light';g.globalAlpha=k===1?.85:.64;
   if(scale<1)softPaving(groundMat,base,off);
   else stopStrips(g,groundMat,0,base,off,H-base);
   g.restore()
  }
  if(k!==1&&!groundMat){
   for(let i=-11;i<12;i++)stroke(g,[W*.5+i*u*.094+off,base,W*.5+i*u*.445+off*4,H],'#28172d47',1.5);
   for(let j=1;j<10;j++){let y=base+(H-base)*(j/10)**2;stroke(g,[0,y,W,y],'#21102557',1.35)}
  }else if(k===1&&scale<1)softGrass(t,u,pan,base,scale);
  else if(k===1){
   for(let j=0;j<655;j++){
    const q=rand(j+42),y=base+(H-base)*q,x=frac(rand(j)-pan*q*.13)*W;
    stroke(g,[x,y,x+u*.004*sin(2*t+j),y-u*(.002+.018*q)*q],j%3?'#d4c66050':'#28262366',1+q*1.4)
   }
  }
  g.save();g.globalAlpha=.28;g.fillStyle=sprites.pat;g.fillRect(0,base,W,H-base);g.restore();
  if(!dry(L.id)&&(!history||history.year>=1928)){
   for(let j=0;j<2;j++){const yy=y-j*.043*u;stroke(g,[0,yy,W,yy],tech?'#70dbe8':'#433038',u*.008);stroke(g,[0,yy-u*.003,W,yy-u*.003],tech?'#77eeff':'#edb980',u*.0017)}
   for(let i=-1;i<W/(u*.125)+2;i++){
    let x=i*u*.125+off;
    stroke(g,[x,base,x,y-.044*u],'#2f222c',.008*u);
    circle(g,x,y-.046*u,.006*u,'#cc8c52')
   }
  }
  // Layered foliage, swaying light strings, hanging fixtures.
  if(!history||k===0&&history.season!=='winter'&&history.season!=='autumn')for(let sd of [-1,1]){
   const fp=images[foliage[L.kind]]||images['leaf-3'],x=W*.5+sd*min(W*.45,u*.63)+off*1.22;
   if(fp){
    let h=u*(.73+sd*.052);
    if(L.kind==='palm'||L.kind==='desert'){
     let sw=fp.width/2;g.drawImage(fp,sd>0?sw:0,0,sw,fp.height,x-h*(sd>0?.41:.31),base-h,h*.76,h)
    }else g.drawImage(fp,x-.69*h,base-h,h*1.38,h)
   }
   if(k===1&&!images.gamers&&images['leaf-3']){
    const h=u*(.61+sd*.076);g.drawImage(images['leaf-3'],x-sd*u*.182-h*.74,base-h,h*1.48,h)
   }
  }
  // Leave the line of sight to the water clear. Cast the same people
  // on the terrace and in close-up, without repeating the couple behind itself.
  if(k===0&&(!history||history.objects.cafe)){
   const w=u*(1.09+.045*extra),x=W*.5+pan*u*.48-u*.536;
   atlas(g,'bistros',history?(history.year<1971?0:history.year<2140?2:3):style,x,base+.072*u,w,w*.748);
   glow(g,x,base-.254*u,.56*u,.39*u,'#ffbb65',.168)
  }
  const wireY=x=>H*.006+u*(.019+.061*(1-(x/W*2-1)**2))+.008*u*sin(x/u*4.2+t*.48);
  if(k!==1&&(!history||history.objects.lanterns&&k===0||history.objects.maple&&k===2&&history.season!=='winter')){
   const lighting=history&&typeof QuayLights!=='undefined'&&typeof Exposure!=='undefined'?
    QuayLights.light(history,Exposure.street(S)):null;
   const power=lighting?.phase(k===0?1:2)??1;
   g.beginPath();
   for(let x=-4;x<W+6;x+=4)g.lineTo(x,wireY(x));
   g.strokeStyle='#261827';g.lineWidth=max(1.6*scale,u*.004);g.stroke();
   const gap=u*.098;
   for(let j=-1;j<W/gap+1;j++){
    const x=j*gap+off,sy=wireY(x),dy=sy+u*(.018+rand(j)*.024);
    stroke(g,[x,sy,x,dy],'#251e29',u*.003);
    let color=tech?(j%2?'#78faff':'#e089ff'):'#ffb250';
    glow(g,x,dy,u*.067,u*.067,color,power*(.67+.09*sin(t*2+j))+.055*(1-power));circle(g,x,dy,.0083*u,tech?'#f4fbff':mix('#e2c28f','#fff1b5',power))
   }
  }
  if(history)Garden.garden(history,k,history.elapsed,u,pan,base,scale);
 }
 // Direct calls (director and saved views), Detail, portrait and matched
 // comparisons keep the original full-resolution focus pass.
 const lines=liveMode===2?126:252;
 if(history&&intimate&&liveMode!==1&&!m.portrait&&!match&&H>lines){
  stopDistance(lines,paintDistance,base,rise,u)
 }else{
  paintDistance(base,rise,u,1);
  if(intimate)focusStop(history?.82:1)
 }
 const narrow=W/H<.85;
 const focus=match?W*match.x:W*.5+pan*min(W*.245,u*.671);
 const close=m.portrait?(S.film?ease((t-4.52)/2.4):1):0;
 const zoom=(1-.049*(1-extra)+.005*sin(t*.52))*(1+(intimate?.031:.054)*close);
 // Leave the shoes in frame until he takes the knee. Push in only as the ring opens.
 const lensWidth=act==='bench'?min(W*.993,H*1.077):k===2?min(W*(1.044+.127*dolly),H*(.85+.448*dolly)):
  k===1?min(W*.975,H*(history?.924:.986)):min(W*(narrow?1.173:1.26),H*1.405);
 const w=match?match.width*u:(intimate?lensWidth:min(W*.913,u*(k===2?.674:k===0?.674:.792)))*zoom;
 const ground=match?H*match.y:intimate?max(H*.701,H*(k===1?(history?.068:.079):.112)+w*(act==='bench'?.772:k===2?.932:k===1?.821:.951)):H*(narrow?.715:.797);
 m.lens={x:focus/W,y:ground/H,width:w/u,dolly,pan,rise:rise/H};
 if(history){
  Garden.ground(history,k,history.elapsed,u,pan,base,focus,w,ground);
  Garden.surroundings(history,k,history.elapsed,base,u,pan,focus,ground,w);
  Garden.bough(history,k,history.elapsed,u,pan)
 }
 if(ground-w*.125<H&&act!=='garden'&&act!=='shore'){
  glow(g,focus,ground-.029*w,.683*w,.104*w,'#1a0a24',.62);
  const contacts=act==='bench'?[[-.427,-.002,.05],[-.319,-.049,.036],[.319,-.049,.036],[.427,-.002,.049]]:k===2&&typeof PromiseScene!=='undefined'&&PromiseScene.contacts?
    PromiseScene.contacts(style,t):k===2?[[-.347,-.011,.074],[-.182,-.012,.109],[-.048,-.006,.094],[.158,-.006,.083],[.216,-.006,.042]]:
    [[-.459,-.083,.065],[-.403,-.063,.066],[-.186,-.048,.12],[-.074,-.012,.093],[.066,-.068,.081],[.208,-.014,.068],[.438,-.06,.081]];
  for(const [x,y,r,weight=1] of contacts){
   if(weight<=0)continue;
   glow(g,focus+x*w,ground+y*w,r*w,.0122*w,'#140b13',.85*weight);
   glow(g,focus+(x+.024)*w,ground+(y+.003)*w,r*1.58*w,.029*w,'#1e1021',.48*weight)
  }
 }
 if(typeof Performers==='undefined'||!(history?OldPort.perform(g,history,k,style,t,focus,ground,w):Performers.paint(g,k,style,t,focus,ground,w))){
  if(history)return;
  if(images[stories[k]])atlas(g,stories[k],style,focus,ground,w,w*(k===0?.94:k===1?.82:1.04));
  else drawPlay(g,e,k,t/4.5,focus,ground,w)
 }
 if(k===2&&typeof PromiseScene==='undefined'&&t>1.66)glow(g,focus-w*.029,ground-.654*w,.044*w,.06*w,'#ffcf6a',.39+.26*sin(t*3.2));
 if(k===1&&tech)glow(g,focus,ground-w*.46,w*.24,w*.08,'#38fafd',.61+.16*sin(t*2));
 if(k===0&&act!=='shore'){
  const hot=typeof Terrace!=='undefined'&&Terrace.steam?Terrace.steam(style,t):[{x:266,y:297}];
  for(const cup of hot)for(let i=0;i<8;i++){
   const r=frac(i*.381+t*.51+cup.x*.002);
   const x=focus+w*((cup.x-225)/450+sin(r*6+t+i*.17)*(.004+r*.015));
   const y=ground+w*((cup.y-450)/450-r*.122);
   g.save();g.globalAlpha=.135*sin(r*PI);glow(g,x,y,(.012+.014*r)*w,.028*w,'#fff8eb');g.restore()
  }
 }
 // A flock takes off in sequence, banks, then circles back to the ground.
 const since=t-m.flight;
 if(history)PortFlock.draw(g,history,m,t,focus,ground,w,pan,W,H,u);
 else for(let i=0;i<5;i++){
  const delay=i*.073,age=since-delay,start=rand(813+i),dir=i%2?1:-1;
  const autoT=frac(t/14+i*.002)*14-8.37;
  const a=(since<7&&since>=0)?age:autoT;
  const v=ease(a/1.37)*(1-ease((a-3)/1.41)),flight=a>0&&a<4.4;
  const xy=(dir*.5+.49)+(start-.5)*.44;
  const xx=W*.5+dir*(min(.4*W,w*.45)+min(.26*W,u*.33)*(start-.41))+u*.022*sin(t*1.1+i*31.6)+pan*u*1.29;
  const x=flight?lerp(xx,W*(1-xy)+W*dir*.16,sin(a/4.4*PI)):xx;
  const y=ground+u*(.067*rand(i+3)-.022)-v*(H*(.47+.41*rand(i*2+9)));
  if(intimate&&(y>H+u*.09||abs(x-focus)<w*.475||x<.07*W||x>.93*W))continue;
  const birdW=u*(.051+.026*start)*(1-v*.33);
  
  bird(g,x,y,birdW,(flight&&a<2.2)?-dir:dir,t,v>.018,i)
 }
 if(isNight){
  g.fillStyle=gradient(g,0,0,0,H,'#090e2f3a','#060e2710','#12133750');g.fillRect(0,0,W,H)
 }
 if(L.id==='jp'||L.id==='no'||L.id==='uk'||L.id==='ca')particles(L.id,S.time,0);
 if(!history&&(k===1||k===2)){
  for(let j=0;j<43;j++){
   const x=frac(rand(j+241)+.013*t)*W,yy=frac(rand(j+64)-.019*t)*H;
   if(intimate&&abs(x-focus)<.343*w)continue;
   glow(g,x,yy,u*.011,u*.011,tech?'#91ffff':'#ffde8b',.46*(1+sin(2*t+j)))
  }
 }
 g.save();g.globalCompositeOperation='lighter';
 glow(g,.18*W,.46*H,.55*u,.55*u,tech?'#8768ff':'#ffa355',.17+.02*sin(t));
 if(!history)for(let j=0;j<14;j++){
  let x=W*rand(j+3)+pan*.83*u,y=H-u*rand(j+90)*.16;
  glow(g,x,y,u*.086,u*.086,tech?'#f581ff':'#ff9752',.26)
 }
 g.restore();
 if(history)Garden.air(history,k,history.elapsed,u)
}
