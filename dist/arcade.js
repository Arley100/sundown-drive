'use strict';
// Distances in metres, clockwise heading from the northern waterfront.
// Simulation runs at fixed substeps of up to 25 ms, independently of draw rate.
const Arcade=(()=>{
 const {atan2,hypot,round,exp,sign}=Math;
 const grid=108,edge=324,half=8.75,wrap=a=>atan2(sin(a),cos(a));
 const coord=n=>clamp(round(n/grid),-3,3)*grid;
 // Streets live in a reference plane where one crossing is 108 metres.
 // Survey profiles transform this plane into each district's actual street mesh.
 // The projected minimap, distance integration and camera use the same warp.
 const profiles={
  // seafront, inland, old centre, gardens, station, water, trees, bend, relief, closed links, gallery, bearing
  us:['Ocean Drive','Bayside','Downtown','Palm Grove','South Pier',1,.12,0,0,0,-1,.232],
  jp:['Lake Kawaguchi','Cedar Hill','Fujikawaguchiko','Sakura Park','Lake Station',1,.42,15,4,17,0,.433],
  it:['Amalfi Coast','Upper Village','Piazza','Olive Grove','Marina',1,.29,24,12,21,0,.581],
  eg:['Pyramid Road','Desert Gate','Giza','Palm Court','Plateau',0,.47,10,6,15,0,.278],
  br:['Guanabara Bay','Hill Road','Rio Centro','Palm Gardens','Praia',1,.23,17,6,11,1,.359],
  no:['Reine Harbour','Fjord Road','Fishing Village','Pine Ridge','Ferry Pier',1,.58,22,8,23,2,.417],
  in:['Yamuna Road','Old Quarter','Agra','River Garden','South Gate',1,.32,11,2,13,0,.449],
  uk:['Embankment','Belgravia','Westminster','St James’s','Victoria',1,.18,7,2,11,1,.599],
  au:['Harbour Drive','Hillside','Sydney','Botanic Garden','The Rocks',1,.24,16,8,12,2,.301],
  ke:['Kilimanjaro Road','Acacia Ridge','Amboseli','Grasslands','Camp Road',0,.85,23,4,25,2,.502],
  fr:['Quai de Seine','Montmartre','Paris Centre','Jardin','Rive Gauche',1,.15,8,3,9,1,.552],
  ca:['Moraine Lake','Ridge Road','Banff','Pine Valley','The Lodge',1,.68,21,7,22,2,.449],
  cn:['The Bund','West Bank','Shanghai','Riverside Park','South Quay',1,.16,8,1,8,1,.412]
 };
 const flightPlans=[
 [2,1,0,-2,2,-2,0],[2,0,-1,-1,1,-2,1],[1,1,0,-1,2,-1,1],[3,1,-1,-2,1,-2,0],
 [1,0,-1,-2,2,-1,2],[2,2,0,-1,1,-2,0],[3,2,-1,-1,2,-2,2],[2,1,-1,-1,2,-2,1],
 [3,1,0,-2,1,-1,2],[1,2,-1,-2,2,-2,1],[2,0,0,-2,1,-1,1],[3,0,-1,-1,1,-1,0],[1,1,-1,-2,1,-2,2]
 ];
 const start=[324,-278],maps=new Map();
 let mode=1,net,ramps,trail;
 const slot=(x,z,rot)=>(rot?49:0)+(x+3)*7+z+3;
 function makeNet(L){
  const {id,i}=L,p=L.harbour?
   ['Quai de l’Horloge','Les Ateliers','Place des Arts','Le square','Bassin Est',1,.34,23,1.2,8,1,.435]:
   profiles[id],left=['jp','uk','au','ke','in'].includes(id);
  const [a,b,c,d,e,f,g]=flightPlans[i];
  const gates=[[3,-1],[3,0],[3,a],[b,a],[b,c],[d,c],[d,e],[-3,e],[-3,f],[g,f],[g,-3],[3,-3]].map(v=>v.map(x=>x*108)).concat([start]);
  const obstacles=[[327.5,-147,0],[158,3.5,-1],[-219.5,158,2],[-162,-219.5,1],[111.5,43,0],[-47,219.5,-1]].map(([x,z,t],j)=>{
   const a=t*PI/2,u=sin(a),v=cos(a);
   // Montréal keeps the launch ramp on the parallel street by the workshops.
   if(L.harbour&&j===0)x-=108;
   if(left){x-=7*v;z+=7*u}
   if(i&&j>0){const q=round(11*sin(j*31.7+i*5.85));x+=q*u;z+=q*v}
   return {x,z,a,u,v}
  });
  const missing=new Uint8Array(98),protectedLinks=new Set(),options=[],degree=new Uint8Array(49);
  const graph={id:L.harbour?'mtl':id,i,p,left,missing,obstacles,gates,skew:i*2.325,blocks:0};
  let prev=start;
  function reserve(x,z,rot){protectedLinks.add(slot(rot?floor(x/grid):round(x/grid),rot?round(z/grid):floor(z/grid),rot))}
  for(let [x,z] of gates){
   let [xx,zz]=prev,j=max(abs(xx-x),abs(zz-z));
   for(let k=0;k<j;k+=9)reserve(lerp(xx,x,k/j),lerp(zz,z,k/j),x!==xx);
   prev=[x,z]
  }
  // Both initial left turns stay open, including at riding speeds.
  reserve(288,-216,true);reserve(288,-108,true);
  for(let r of obstacles)reserve(r.x,r.z,abs(r.u)>.5);
  for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++){
   const index=slot(x,z,false);degree[index]=4-(abs(x)===3?1:0)-(abs(z)===3?1:0);
   for(let rot of [false,true]){
    if((rot?x:z)===3||abs(rot?z:x)===3)continue;
    const code=slot(x,z,rot);
    if(!protectedLinks.has(code))options.push([rand(123*i+code),code,index,index+(rot?7:1)])
   }
  }
  // Keep a connected network with no isolated blocks or dead ends.
  const adj=Array.from({length:49},()=>[]);
  for(let k=0;k<49;k++){
   if(k%7!==6){adj[k].push([k+1,k]);adj[k+1].push([k,k])}
   if(k<42){adj[k].push([k+7,49+k]);adj[k+7].push([k,49+k])}
  }
  function connected(){
   const queue=[0],seen=new Set(queue);
   for(let j=0;j<queue.length;j++)for(const [q,l] of adj[queue[j]])if(!missing[l]&&!seen.has(q)){queue.push(q);seen.add(q)}
   return queue.length===49
  }
  for(let [,k,l,r] of options.sort((a,b)=>a[0]-b[0])){
   if(graph.blocks>=p[9])break;
   if(degree[l]<=2||degree[r]<=2)continue;
   missing[k]=1;if(!connected()){missing[k]=0;continue}
   degree[l]--;degree[r]--;graph.blocks++
  }
  return graph
 }
 function configure(L,era){
  const key=L.harbour?'mtl':L.id;
  if(!maps.has(key))maps.set(key,makeNet(L));
  net=maps.get(key);mode=era;ramps=net.obstacles;trail=net.gates
 }
 function link(i,j,rot){return i>=-3&&i<=3&&j>=-3&&j<=3&&(rot?i:j)<3&&!net.missing[slot(i,j,rot)]}
 function park(i,j){
  // The bakery and its adjoining streets keep their lots across eras.
  if(net.id==='mtl'&&i===2)return j===-1||j===1;
  if(!net.i)return ['2,-1','-2,0','0,0','1,-3','-3,2'].includes(i+','+j);
  return rand(net.i*167+i*31+j*17)<net.p[6]
 }
 const bestKey=()=>net.i?'sd.heat.best.'+net.id:'sd.heat.best';
 configure(lands[0],1);
 // A pair of long, smooth bends plus shorter block-length changes. No seams
 // or independent transforms at links. Road, building and prop anchors coincide.
 function east(z){
  const broad=net.p[7]*(sin(z/139+net.skew)+.21*sin(z/62-net.skew));
  // Ease round the river wall. The bend is shared by steering, the road,
  // the curb, dock, pedestrians, car and camera via the same projection.
  if(net.id!=='mtl')return broad;
  return broad+9.4*sin((z+318)/47)+3.05*sin((z-118)/30)
 }
 function north(x){return net.p[7]*(.78*sin(x/126-net.skew)+.26*cos(x/59+net.skew))}
 function rise(x,z){return net.p[8]*(.0021*(324-x)+.47*cos(x/119-net.skew)+.46*sin(z/143+net.skew))}
 function heading(x,z,a){
  if(!net.i)return a;
  const u=sin(a),v=cos(a);
  return a+wrap(atan2(u+(east(z+v)-east(z-v))*.5,v+(north(x+u)-north(x-u))*.5)-a)
 }
 function scaleAt(x,z,a){
  const u=sin(a),v=cos(a);
  return hypot(u+(east(z+v)-east(z-v))*.5,v+(north(x+u)-north(x-u))*.5)
 }
 function project(x,z){return [x+east(z),z+north(x)]}
 function shore(x,z,rot,side){
  if(!net.p[5])return false;
  if(!net.i)return true;
  if(!rot&&x===3&&side===1)return true;
  return rot&&z===3&&side===1&&['no','au','br','jp','ca','it'].includes(net.id)
 }

 // Gate times on the 60 Hz recording clock. The film shows two ticks per frame.
 // These are display targets only. Do not feed them back into driving or scoring.
 const filmLap=Object.freeze([309,429,746,1175,1621,2336,2808,3113,3722,4223,4512,5052,5179]);
 const timeText=t=>floor(round(t*100)/6000)+':'+(round(t*100)%6000/100).toFixed(2).padStart(5,'0');
 const nearest=s=>hypot(s.x-s.gateX,s.nz-s.gateZ);
 function clear(s){
  s.paddle=0;
  Object.assign(s,{air:0,vy:0,airTime:0,hang:0,kick:0,turn:0,drift:0,boost:0,rpm:.09,gear:1,shift:0,shiftKick:0,burst:0,cool:0,boostCharge:1,sprint:0,stride:0,gaitMode:0,effort:0,strideRate:0,lead:1,leadAt:-1,opening:null,hop:0,trail:[],smoke:[],skid:0,
   thrust:0,reverse:false,drive:false,velocity:0,turnRate:0,trimAxis:null,jolt:0,front:0,launchHeight:0,airDist:0,onRamp:false,braking:false,aim:null,missedTurnUntil:0,pressed:null,autoTurn:undefined})
 }
 function reset(s,race=false,land=lands[0],era=1){
  if(race)era=1;
  configure(land,era);
  observer=land.harbour&&!race?s:null;
  if(observer)districtCars=circuits();
  if(typeof Vistas!=='undefined')Vistas.clear(s);
  clear(s);
  Object.assign(s,{free:true,night:false,audibleCar:null,land,era,x:net.left?320.5:327.5,nz:-278,yaw:0,course:0,camYaw:0,cruise:false,tire:0,speed:0,z:0,stream:0,drive:true,
   origin:0,primed:false,gait:0,sideSlip:0,turnRate:0,steer:0,follow:0,suspension:0,bank:0,camLift:0,tyreTravel:0,trial:race,turnRecovery:!!race,gate:0,timer:0,started:false,score:0,distance:0,recovery:0,
   wait:0,best:0,finish:null,finishPoints:null,splits:[],lastGate:null,trialReplay:false,launch:0,activity:'',activityT:0,turnTime:0,goal:0,progress:0,skid:0});
  try{s.best=Number(localStorage.getItem(bestKey()))||0}catch{}
  if(typeof Night!=='undefined'){Night.launch=0;Night.orbit=Night.slip=Night.dive=0;Night.rig.at=null}
  route(s)
 }
 function route(s){
  const p=trail[s.gate]||start;
  s.gateX=p[0];s.gateZ=p[1];
  const prev=trail[s.gate-1]||start;
  s.approach=atan2(p[0]-prev[0],p[1]-prev[1])
 }
 function message(s,t,sec=1.7){s.activity=t;s.activityT=sec}
 function recovery(s){
  const d=abs(s.x-coord(s.x)),e=abs(s.nz-coord(s.nz));
  if(s.trial){
   s.lastGate=null;
   const [x,z]=trail[s.gate-1]||start;
   s.x=x;s.nz=z;s.yaw=s.approach
  }else if(d<e){
   s.x=coord(s.x);s.yaw=cos(s.yaw)>0?0:PI;
   if(abs(s.nz)>300&&s.nz*cos(s.yaw)>0)s.yaw+=PI
  }else{
   s.nz=coord(s.nz);s.yaw=sin(s.yaw)>0?PI*.5:-PI*.5;
   if(abs(s.x)>300&&s.x*sin(s.yaw)>0)s.yaw+=PI
  }
  clear(s);s.camYaw=s.course=s.yaw;s.steer=s.follow=s.camLift=0;s.speed=s.velocity=0;s.drive=true;
  Night.orbit=0;message(s,'Back on the road')
 }
 function lift(s,lip=0){
  if(s.air>.03&&!lip||s.hop>0&&!lip)return;
  if(s.era===3){
   if(!s.free)return;
   if(s.reverse||s.speed<8){message(s,'Reach 8 km/h to jump');return}
   s.air=.025;s.vy=4.4+min(1.4,s.speed*.054);s.hop=.66;s.airTime=s.airDist=0;
   return
  }
  s.air=max(.025,lip);s.vy=(lip?8.1:6.3)+min(2.8,s.speed*.016);
  s.hop=.4;s.airTime=s.airDist=0;s.launchHeight=lip;s.onRamp=false;
  s.front=.15
 }
 function power(s){
  if(s.cool>0||s.era===4||s.reverse||s.braking||s.transition)return;
  if(s.era===3){
   if(s.air>0)return;
   s.sprint=4.4;s.cool=9.5;s.boostCharge=0;
   if(s.free){s.cruise=false;s.drive=true}
   return
  }
  s.burst=2.25;s.cool=4.6;s.boostCharge=0;
  if(s.free){s.cruise=false;s.drive=true}
 }
 // All four contacts, the camera rise and the motion of the bridle use
 // one stride clock. It freezes in suspension, then resumes at touchdown.
 function cadence(s,dt){
  if(s.era!==3){
   s.gait=(s.gait||0)+dt*2*PI*min(1,s.speed/5)*(.82+.041*min(s.speed,30));
   s.effort=s.strideRate=s.gaitMode=0;return
  }
  const v=min(57,s.speed),was=s.gaitMode||0;
  const mode=v<.6?0:v<9?1:v<17?2:v<32?3:4;
  s.effort=clamp(v/57,0,1);
  if(!mode){s.gaitMode=0;s.strideRate=0;return}
  const rate=mode===1?min(1.11,v*.16):mode===2?1.12+(v-9)*.052:
   mode===3?1.53+(v-17)*.023:1.875+(v-32)*.018;
  s.strideRate=lerp(s.strideRate||0,rate,1-exp(-dt*16));
  const phase=s.stride||0;
  if(!(s.air>.01))s.stride=phase+dt*s.strideRate;
  if(!was||floor(phase)!==floor(s.stride)){
   if(abs(s.steer)>.28){
   const desired=s.steer>0?1:-1;
   if(s.lead!==desired){s.leadAt=was?floor(s.stride):-1;s.lead=desired}
  }
  }
  s.gaitMode=mode;s.gait=2*PI*s.stride
 }
 function motor(s,dt){
  if(s.era===3){
   s.gear=1;s.rpm=.09;s.shiftKick=s.shift=s.thrust=0;
   return
  }
  const v=s.speed,ratios=s.free?[0,59,99,145,190,234,287]:[0,43,76,116,156,187,235];
  let gear=s.gear||1;
  if(gear<6&&v>ratios[gear]&&s.shift<.05){gear++;s.shift=1}
  if(gear>1&&v<ratios[gear-1]-10&&s.shift<.1){gear--;s.shift=.79}
  if(gear!==s.gear){
   // Keep only the direction for the cockpit. The gearbox owns the timing.
   s.paddle=s.era===1&&s.gear?sign(gear-s.gear):0;
   s.shiftKick=gear>s.gear?1:.72
  }
  else s.shiftKick=max(0,(s.shiftKick||0)-dt*6.5);
  s.gear=gear;s.shift=max(0,s.shift-dt*5);
  const drive=gear===1?.09+.89*v/ratios[1]:.49+.49*(v-ratios[gear-1])/(ratios[gear]-ratios[gear-1]);
  const throttle=(keys.up||s.burst>0)&&!s.braking;
  s.thrust=lerp(s.thrust,throttle?1:0,1-exp(-13*dt));
  s.rpm=lerp(s.rpm,clamp(drive+.12*s.thrust+(s.air>.35?.066:0)-s.shift*.076,.085,1),1-exp(-dt*14))
 }
 // The ledger can repave River Street without changing the vehicle year.
 // Before its opening there is only a beaten track. Other districts have
 // no ledger and keep their own road textures and handling.
 const avenue=s=>s.land?.harbour&&s.history?(s.history.objects?.avenue?.state||'earth'):null;
 function tyreGrip(s,paving){
  if(!paving||s.air>.01)return 1;
  const w=s.history.weather;
  const loss=.18*(w?.rain||0)+.27*(w?.snow||0);
  const surface=paving==='paved'?1:paving==='quiet stone'?.78:1.32;
  return 1-clamp(loss*surface,0,.39)
 }
 function airborne(s,dt,paving){
  s.kick=max(0,(s.kick||0)-dt*3.4);s.hop=max(0,(s.hop||0)-dt);
  s.jolt=max(0,(s.jolt||0)-dt*2.3);
  if(s.air>0&&!s.onRamp){
   s.airTime+=dt;s.airDist+=s.speed*dt/3.6;
   s.vy-=16.8*dt;s.air+=s.vy*dt;
   if(s.air<=0){
    s.air=s.vy=0;s.kick=1;s.hop=.23;
    if(s.free&&s.airDist>4){
     const metres=round(s.airDist);s.score+=metres*5;message(s,'Jump  ·  '+metres+' m',1.2)
    }
   }
  }
  let tilt=s.onRamp?.12:s.air>.01?clamp(s.vy*.023,-.173,.157):-.058*s.kick;
  // Work the springs over uneven joints without lifting the tyres. Signed
  // distance keeps the undulations in phase when the driver backs up.
  if(paving&&paving!=='paved'&&!s.air&&!s.onRamp&&s.speed>0&&
     !(typeof Vistas!=='undefined'&&Vistas.reduced?.())){
   const a=paving==='quiet stone'?.002:paving==='earth'?.016:.012;
   tilt+=a*ease(s.speed/21)*(.66*sin(.91*s.tyreTravel)+.34*sin(2.37*s.tyreTravel))
  }
  s.front=lerp(s.front||0,tilt,1-exp(-dt*10));
  s.camLift=lerp(s.camLift||0,s.air,1-exp(-dt*(s.air>0?6:12)))
 }
 function cooldown(s,dt){
  s.burst=max(0,(s.burst||0)-dt);s.cool=max(0,(s.cool||0)-dt);
  if(s.braking||s.era>=3)s.burst=0;
  s.sprint=s.era===3&&!s.braking&&!s.reverse?max(0,(s.sprint||0)-dt):0;
  s.boostCharge=clamp(1-s.cool/(s.era===3?9.5:4.6),0,1);
  s.boost=lerp(s.boost||0,s.burst>0?1:0,1-exp(-dt*6));
  s.activityT=max(0,(s.activityT||0)-dt)
 }
 function road(s,dt){
  if(s.air==null)clear(s);
  s.drive=!s.cruise||!!keys.up;s.turn=s.steer;
  cooldown(s,dt);airborne(s,dt);motor(s,dt)
 }
 function sprint(s,dt){
  // An interrupted replay may return control before the final gate.
  // Keep the lap unranked until the player starts a fresh trial.
  if(typeof DriveTake!=='undefined'&&DriveTake.watching)s.trialReplay=true;
  if(!s.started&&(keys.up||s.burst>0||s.speed>1))s.started=true;
  if(!s.started)return;
  s.timer+=dt;
  if(nearest(s)>14.9)return;
  s.splits.push(s.timer);
  s.lastGate={gate:s.gate,gateX:s.gateX,gateZ:s.gateZ,approach:s.approach,until:s.time+2.6};s.gate++;s.score+=100;
  if(s.gate===trail.length){
   s.finish=s.timer;s.finishPoints=s.score;s.trial=false;
   const record=!s.trialReplay&&(!s.best||s.timer<s.best);
   if(record){s.best=s.timer;try{localStorage.setItem(bestKey(),String(s.best))}catch{}}
   message(s,(record?'New best':'Finish')+'  ·  '+timeText(s.timer),6.7);
  }else{route(s);message(s,'Gate '+s.gate+'  /  '+trail.length,.82)}
 }
 // Only highlight an actual turn at the next gate. A bearing to a missed
 // gate can also read "Left" or "Right", even on a different street.
 function trialTurn(s,dist=nearest(s),reach=grid-5){
  const p=trail[s.gate],q=trail[s.gate+1];
  // Clear the preceding crossing by five metres. Match signal's heading limit.
  if(!s.trial||!q||s.reverse||dist>reach||abs(wrap(s.yaw-s.approach))>.365||
     abs(wrap(atan2(p[0]-s.x,p[1]-s.nz)-s.yaw))>=.8||
     abs((p[0]-s.x)*cos(s.approach)-(p[1]-s.nz)*sin(s.approach))>half+.001)return 0;
  const a=wrap(atan2(q[0]-p[0],q[1]-p[1])-s.approach);
  return abs(a)>.64?sign(a):0
 }
 function nav(s,live=false){
  // A turn stays active as the gate counter advances to the next leg.
  if(live&&s.aim){
   const t=s.aim,side=t.dir>0?'right':'left';
   if(t.corner)return 'Turning '+side;
   return 'Queued '+side+'  ·  '+max(0,round(t.straight-s.x*t.u-s.nz*t.v))+' m'
  }
  const dist=nearest(s),i=s.gate,p=trail[i],q=trail[i+1];
  const diff=wrap(atan2(p[0]-s.x,p[1]-s.nz)-s.yaw);
  let a=diff;
  const preview=live&&trialTurn(s,dist);
  if(live&&s.turnRecovery&&s.assist!==false&&!preview){
   if(s.missedTurnUntil>s.timer)return 'Missed turn  ·  Retry';
   // At 220 km/h, braking to corner speed takes most of a block.
   // Show the distance early. Only offer a turn past the preceding street.
   if(dist>grid-5&&s.speed>158&&trialTurn(s,dist,grid-5+s.speed*.33))
    return 'Ease off  ·  '+round(dist)+' m'
  }
  if(q&&(dist<71||preview)&&abs(diff)<.8)a=wrap(atan2(q[0]-p[0],q[1]-p[1])-s.approach);
  const instruction=!q&&abs(diff)<.9?'Finish':abs(a)>2.46?'Turn around':a<-.64?'Left':a>.64?'Right':'Straight';
  return instruction+'  ·  '+round(dist)+' m'
 }
 function offRoad(x,z){
  const dx=abs(x-coord(x)),dz=abs(z-coord(z)),edgeDist=max(abs(x),abs(z))-edge-half;
  if(!net.blocks||max(dx,dz)<=half)return max(edgeDist,min(dx,dz)-half);
  const v=link(round(x/grid),floor(z/grid),false),h=link(floor(x/grid),round(z/grid),true);
  return max(edgeDist,min(v?dx:54,h?dz:54)-half)
 }
 function collide(s,x,z){
  let dx=x-s.x,dz=z-s.nz;
  if(offRoad(x,z)>.001){
   const safeX=offRoad(x,s.nz)<=.001,safeZ=offRoad(s.x,z)<=.001;
   if(!safeX||safeZ&&abs(dz)>abs(dx))x=s.x;
   if(!safeZ||safeX&&abs(dz)<=abs(dx))z=s.nz;
   const side=abs(z-s.nz)>abs(x-s.x);
   const speed=abs(s.velocity),impact=abs(side?sin(s.course):cos(s.course));
   s.velocity*=max(.27,1-.64*impact);s.burst=s.sprint=0;
   if(speed>20&&s.jolt<.01)s.jolt=min(1,impact*1.4);
   const facing=side?(cos(s.yaw)>=0?0:PI):(sin(s.yaw)>=0?PI/2:-PI/2);
   s.yaw+=wrap(facing-s.yaw)*.34;s.course=s.yaw;
   if(impact>.89&&speed<9&&s.activityT<=0)message(s,'Turn or hold brake to reverse',1.2)
  }
  s.x=x;s.nz=z
 }
 // The three Montréal circuits follow unbroken avenues in the street graph.
 // Sample absolute distance so leaving the street or drawing a second camera
 // never advances a car. Each direction has its own offset and corner radius.
 let districtCars=null,observer=null;
 function circuits(){
  const routes=[];
  function lane(x0,z0,x1,z1,dir,keys){
   const speed=7.6+2.9*rand(keys[0]+20),offset=6.32*dir;
   x0-=offset;x1+=offset;z0-=offset;z1+=offset;
   const r=dir>0?17.82:5.18,slow=dir>0?.71:.41;
   // Each entry and exit is a smooth velocity transition. The distance
   // lost against straight-line pace is half the speed deficit × duration.
   const lead=18,paid=(1-slow)*lead*.5,arc=PI*r*.5/slow;
   // Keep physical arc length alongside the time-adjusted lane coordinate.
   // Wheel rotation must remain continuous through bends and lap boundaries.
   let length=0,metres=0;
   const edges=[];
   function line(x,z,u,v,span){
    const l=span-2*r;
    edges.push({x,z,u,v,l,start:length,end:length+l+2*paid,metres});
    metres+=l+PI*r*.5;
    length+=l+2*paid+arc
   }
   line(x1,z0+r,0,1,z1-z0);line(x1-r,z1,-1,0,x1-x0);
   line(x0,z1-r,0,-1,z1-z0);line(x0+r,z0,1,0,x1-x0);
   // Preserve both opening encounters in each direction on the quay.
   const start=x1>300?dir*(fract(rand(keys[0]+33))*657-328.5)-z0-r+paid:rand(keys[0]+33)*length;
   const cars=keys.map((key,j)=>{
    let phase=start+j*length/keys.length;
    if(x1>300&&j>0)phase=start+328.5+(j-1)*(length-328.5)/(keys.length-1);
    return {key,phase}
   });
   routes.push({cars,edges,dir,r,speed,slow,length,metres,paid,lead,left:x0+r,right:x1-r,bottom:z0+r,top:z1-r})
  }
  lane(-324,-324,324,324,1,[398,399,400,401,156,157,174,175]);
  lane(-324,-324,324,324,-1,[390,391,408,409,164,165,166,167]);
  lane(-216,-108,216,216,1,[322,323,195,196,281,291]);
  lane(-216,-108,216,216,-1,[330,331,203,283,284,274]);
  lane(-108,0,0,108,1,[312,313]);
  lane(-108,0,0,108,-1,[320,321]);
  return routes
 }
 function waterfront(t,list,advance){
  const s=observer,watch=s.speed<14&&s.air<.2?1-ease((s.speed-3)/11):0;
  for(const route of districtCars){
   const {cars,edges,dir,r,speed,slow,length,paid,lead}=route;
   // A common inner rectangle describes the straight segments and all
   // four turn centres. Pin the passing direction to the stationary vehicle
   // so an avoidance move stays continuous even on a curved approach.
   let rx=0,rz=0;
   if(watch){
    const dx=s.x-clamp(s.x,route.left,route.right),dz=s.nz-clamp(s.nz,route.bottom,route.top);
    const d=sqrt(dx*dx+dz*dz),side=(d-r)*dir;
    if(abs(side)<3.25){
     const bias=(side< -2.12?.88:clamp(side-3.53,-5.8,-2.45))*dir;
     const scale=watch*ease((3.25-abs(side))/.59)*bias/d;
     rx=dx*scale;rz=dz*scale
    }
   }
   // Only simulation ticks steer around the observer. Limit lateral demand
   // when a slow player crosses the lane choice or starts moving again.
   // Sampling a view (including the mirror) cannot integrate a second time.
   if(route.tick===t){rx=route.rx;rz=route.rz}
   else if(advance){
    const dt=t-route.tick;
    if(dt>0&&dt<.25){
     const ux=rx-route.rx,uz=rz-route.rz,limit=2.5*dt;
     if(ux*ux+uz*uz>limit*limit){
      const k=limit/sqrt(ux*ux+uz*uz);
      rx=route.rx+k*ux;rz=route.rz+k*uz
     }
    }
    route.rx=rx;route.rz=rz;route.tick=t
   }
   for(const car of cars){
    const lap=(car.phase+dir*t*speed)/length,d=fract(lap)*length;
    const edge=edges[d>=edges[2].start?(d>=edges[3].start?3:2):(d>=edges[1].start?1:0)];
    const {l,start,end}=edge;
    let {x,z,u,v}=edge,pace=speed;
    let travel=Math.floor(lap)*route.metres+edge.metres;
    if(d>=end){
     const theta=(d-end)*slow/r,c=cos(theta),b=sin(theta);
     travel+=l+r*theta;
     x+=u*(l+r*b)-v*r*(1-c);z+=v*(l+r*b)+u*r*(1-c);
     const a=u*c-v*b;v=v*c+u*b;u=a;pace*=slow
    }else{
     let along=d-start-paid;
     const distance=min(d-start,end-d);
     if(distance<lead){
      const k=distance/lead;
      // Integral of cubic smoothstep gives an exact position and tangent.
      const tail=distance*(slow+(1-slow)*k*k*(1-.5*k));
      pace*=slow+(1-slow)*k*k*(3-2*k);
      along=d-start<lead?tail:l-tail
     }
     travel+=along;
     x+=u*along;z+=v*along;
    }
    if((rx||rz)&&abs(s.x-x)<30&&abs(s.nz-z)<30){
     const dx=s.x-x,dz=s.nz-z,range=sqrt(dx*dx+dz*dz);
     const k=clamp((30-range)/24,0,1),weight=k*k*(3-2*k);
     const slope=6*k*(1-k)*(dx*u+dz*v)/(24*max(1,range));
     x+=rx*weight;z+=rz*weight;u+=rx*slope;v+=rz*slope;
     pace*=sqrt(u*u+v*v)
    }
    const horiz=abs(u)>abs(v);
    list.push({x,z,a:atan2(u*dir,v*dir),key:car.key,horiz,speed:pace,dir:sign((horiz?u:v)*dir),other:false,travel:dir*travel})
   }
  }
  return list
 }
 function listen(s){if(s===observer)nearTraffic(s,true)}
 // Traffic travels in both directions on avenues, with staggered cross streets.
 function traffic(t){return sampleTraffic(t,false)}
 function sampleTraffic(t,advance){
  const list=[];if(mode>=3)return list;
  if(observer)return waterfront(t,list,advance);
  for(let i=-3;i<=3;i++){
   for(const horiz of [true,false]){
    for(const dir of [-1,1]){
     if(net.i&&i!==3&&i!==-3&&rand(i*89+net.i*12+(horiz?1:0))<net.p[6]*.68)continue;
     let key=39*(i+7)+(horiz?10:0)+(dir+1)*4;
     const speed=7.6+2.9*rand(key+20),lane=(net.left?-1:1)*dir*(horiz?-6.32:6.32)+108*i;
     const crossing=i%2!==0||dir<0?2:1;
     for(let j=0;j<crossing;j++){
      let a=dir*(fract(rand(key+33)+t*speed/657+j*.5)*657-328.5);
      const x=horiz?a:lane,z=horiz?lane:a;
      if(offRoad(x,z)>.001||Math.abs(x)>330.8||Math.abs(z)>330.8)continue;
      if(typeof LastLight!=='undefined'&&LastLight.active&&x>305)continue;
      list.push({x,z,a:horiz?dir*PI/2:dir<0?PI:0,key:key+j,horiz,speed,dir,other:i===-1||i===1})
     }
    }
   }
  }
  return list
 }
 function nearTraffic(s,audioOnly=false){
  // Reference positions shared with the rendered traffic. Relative radial
  // velocity gives a continuous Doppler shift during a pass or overtake.
  s.audibleCar=null;
  let closest=64*64;
  for(const car of sampleTraffic(s.time,true)){
   if(s.trial&&!car.other)continue;
   const dx=s.x-car.x,dz=s.nz-car.z;
   const d2=dx*dx+dz*dz;
   if(d2<closest){
    closest=d2;const d=sqrt(d2+1);
    const vx=sin(s.course)*s.velocity/3.6-sin(car.a)*car.speed;
    const vz=cos(s.course)*s.velocity/3.6-cos(car.a)*car.speed;
    s.audibleCar={distance:d,closure:-(vx*dx+vz*dz)/d,side:(dz*sin(s.yaw)-dx*cos(s.yaw))/d}
   }
   if(audioOnly||s.air>1.38||abs(dx)>4.6||abs(dz)>4.6)continue;
   // On a rounded junction use the car's own lateral and longitudinal axes.
   const u=observer?sin(car.a):0,v=observer?cos(car.a):1;
   const side=observer?dx*v-dz*u:car.horiz?dz:dx,along=observer?dx*u+dz*v:car.horiz?dx:dz;
   const rel=abs(sin(s.yaw-car.a)),width=1.96+rel*.84;
   if(abs(side)>width||abs(along)>4.1-.93*rel)continue;
   const cross=side===0?(observer?-1:car.horiz?car.dir:-car.dir):sign(side);
   const push=cross*(width-abs(side)+.03);
   const nx=s.x+(observer?v:car.horiz?0:1)*push,nz=s.nz+(observer?-u:car.horiz?1:0)*push;
   if(offRoad(nx,nz)<=0){s.x=nx;s.nz=nz}
   else if(observer){
    const other=side+cross*(width+.05),x=s.x-v*other,z=s.nz+u*other;
    if(offRoad(x,z)<=0){s.x=x;s.nz=z}
   }else if(car.horiz){
    const z=car.z+car.dir*(width+.05);
    if(offRoad(s.x,z)<=0)s.nz=z
   }else{
    const x=car.x-car.dir*(width+.05);
    if(offRoad(x,s.nz)<=0)s.x=x
   }
   if(s.jolt<=0){
    s.velocity*=.72;s.jolt=.56;s.burst=0
   }
  }
 }
 // A tap requests one turn. A held key always steers the front wheels.
 function signal(s,dir,down){
  if(!s.free||s.assist===false)return;
  if(down){
   s.aim=null;
   s.pressed={dir,t:s.time,a:s.yaw};
   return
  }
  const p=s.pressed;
  if(!p||p.dir!==dir)return;
  s.pressed=null;
  if(s.time-p.t>.205||keys.hand||keys.down||s.reverse)return;
  const a=round(p.a/(PI/2))*PI/2;
  if(abs(wrap(p.a-a))>.365)return;
  const u=round(sin(a)),v=round(cos(a)),q=s.x*u+s.nz*v;
  const distance=Math.ceil((q-2.3)/grid)*grid;
  const cross=coord(s.x*v-s.nz*u);
  if(distance>edge||abs(cross+dir*grid)>edge){
   message(s,'Waterfront  ·  Turn the other way',1.4);return
  }
  let turn=distance;
  while(turn<=edge && offRoad(turn*u+(cross+dir*36)*v,turn*v-(cross+dir*36)*u)>0){
   if(offRoad((turn+37)*u+cross*v,(turn+37)*v-cross*u)>0){message(s,'Park ahead · Turn the other way');return}
   turn+=grid
  }
  if(turn>edge){message(s,'No turn ahead');return}
  s.missedTurnUntil=0;
  s.aim={dir,a,u,v,straight:turn,cross,corner:false,goal:a+PI*.5*dir};
 }
 function plan(s){
  let p=s.aim;if(!p)return;
  const dist=p.straight-s.x*p.u-s.nz*p.v;
  // Once clear of the far kerb, this intersection is no longer reachable
  // by turning. A stale command fought the wall all the way to the next
  // block. Hand control back without braking, moving the car or resetting.
  if(s.trial&&s.turnRecovery&&p.corner&&dist< -half-.001){
   s.aim=null;s.missedTurnUntil=s.timer+2.7;return
  }
  if(dist<14)p.corner=true;
  const across=p.cross-s.x*p.v+s.nz*p.u;
  const far=dist>37;
  const cap=p.corner?60:min(145,Math.sqrt(2350+max(0,dist-30)*511));
  if(s.burst>0&&dist<66)s.burst=0;
  const face=p.corner?p.goal:p.a+atan2(across,22);
  const error=wrap(face-s.yaw-.119*s.turnRate);
  const diff=abs(wrap(p.goal-s.yaw));
  if(p.corner&&diff<.185&&abs(s.turnRate)<.92){s.aim=null;return}
  return {input:clamp(error*3.72,-1,1),slow:s.speed>cap+3,go:s.speed<cap-1&&!far}
 }
 function motion(s,dt){
  let right=(keys.right?1:0)-(keys.left?1:0),brake=!!keys.down;
  // A second pair of steering keys tucks the car gently across a lane.
  // Follow the nearest straight in road coordinates (before the district
  // bends it). This trims wheel input, never position, velocity or yaw.
  const gentle=(keys.trimRight?1:0)-(keys.trimLeft?1:0);
  const possible=s.free&&!s.trial&&s.era===1&&!s.lastLight&&!right&&!keys.hand&&
   !s.reverse&&s.air<.01&&s.jolt<=0&&s.speed>1;
  if(!possible||s.aim||s.cruise&&!gentle)s.trimAxis=null;
  if(gentle&&possible){
   const axis=round(s.yaw/(PI*.5))*PI*.5;
   if(abs(wrap(axis-s.yaw))<.27){
    s.aim=null;s.pressed=null;s.cruise=false;s.trimAxis=axis
   }
  }
  if(brake||right||keys.hand||s.reverse)s.aim=null;
  const help=plan(s);
  if(help){right=help.input;brake=help.slow}
  const drifting=s.era!==3&&!!keys.hand&&s.speed>23&&s.air<.22;
  s.braking=brake&&s.velocity>1||drifting;
  if(brake||keys.up||right||keys.hand)s.cruise=false;
  cooldown(s,dt);
  const riding=s.era===3;
  const paving=riding||s.era===2||s.trial||s.trialReplay||s.finish!=null||s.lastLight?null:avenue(s);
  // Input takes always begin on dry September pavement and end before the
  // first shower. Keep assistance, cruise and engine-off stops independent.
  const grip=help||s.cruise||s.stopping?1:tyreGrip(s,paving);
  let gas=(keys.up||s.burst>0||s.sprint>0||s.cruise||help?.go&&s.speed>4)&&!brake;
  const v=s.velocity,fast=abs(v),vehicle=s.era===1?null:rides[s.era],limit=s.era===1?229:vehicle.max;
  if(s.stopping&&s.land?.harbour&&!s.trial){
   // The optional engine-off control brakes to a stop without selecting
   // reverse. Ease in, then reduce pressure over the last metre.
   const weather=s.history?.weather;
   const traction=1-.18*(weather?.rain||0)-.27*(weather?.snow||0);
   const request=(riding?6.4:12.68)*traction*(.41+.59*ease(fast/7.8));
   s.parkPressure=lerp(s.parkPressure||0,request,1-exp(-dt*6.1));
   s.velocity=sign(v)*max(0,fast-dt*s.parkPressure);
   s.braking=fast>0;s.drive=false;s.wait=0
  }else if(riding){
   // The rider can ask for a short sprint, but braking and backing up
   // remain measured. Ease back to a sustainable pace after a sprint.
   const top=s.sprint>0?57:limit;
   if(brake){
    if(v>0){s.velocity=max(0,v-dt*19);s.wait=.35}
    else if(s.wait>0)s.wait-=dt;
    else s.velocity=max(-5,v-dt*4)
   }else if(gas){
    const traction=s.air>.01?0:1;
    s.velocity=v>top?max(top,v-dt*6):min(top,v+dt*(s.sprint>0?15:vehicle.acc)*(1-.4*(fast/top)**2)*traction)
   }else if(!s.air)s.velocity=sign(v)*max(0,fast-dt*(2.85+.086*fast));
  }else if(gas&&(!s.cruise||v<64)){
   s.velocity+=dt*grip*(v<-2?86:(s.burst>0?86:s.era===1?49:vehicle.acc)*(1-.69*(fast/(limit*1.045))**1.8)*(s.air>.4?.34:1)*(s.era<2?1-.59*(s.shiftKick||0)**2:1));
  }else if(brake){
   if(v>0){s.velocity=max(0,v-93*dt*grip);s.wait=.24}
   else if(s.wait>0)s.wait-=dt;
   else s.velocity=max(-42,v-dt*27*grip)
  }else if(!s.cruise||v>66)s.velocity=sign(v)*max(0,abs(v)-dt*(5.6+.000245*v*v));
  if(!brake)s.wait=0;
  if(drifting)s.velocity=sign(v)*max(0,abs(s.velocity)-dt*25);
  if(!riding&&v>limit&&s.burst<=0)s.velocity=max(limit,s.velocity-dt*28);
  if(!riding)s.velocity=clamp(s.velocity,-min(42,limit*.4),s.burst>0?min(s.era===1?283:295,limit*1.24):max(limit,fast));
  s.speed=abs(s.velocity);s.reverse=s.velocity<0;
  const vel=s.velocity/3.6/(net.i?scaleAt(s.x,s.nz,s.course):1);
  const steerLimit=min(2.34,abs(vel)*.163)*(1-.51*ease((s.speed-85)/175));
  if(s.trimAxis!=null){
   const turn=wrap(s.trimAxis-s.yaw);
   if(abs(turn)>.32)s.trimAxis=null;
   else{
    // Limit sideways speed on the straight and wind off as we near the
    // kerb. Letting go points us parallel, without dragging us back into
    // the passing lane. The ordinary steering keys take over immediately.
    const cross=s.x*round(cos(s.trimAxis))-s.nz*round(sin(s.trimAxis));
    const room=8.69-gentle*(cross-coord(cross));
    const drift=gentle*min(.149,2.28/max(1,vel))*ease(room/2.22);
    const rate=(turn+drift)*3.9-s.turnRate*.42;
    const cap=min(.37,3.62/max(1,vel));
    right=clamp(clamp(rate,-cap,cap)/max(.14,steerLimit),-.4,.4)
   }
  }
  const opt=1-exp(-dt*(right?10.3:15));
  s.steer=lerp(s.steer,right,opt);s.turn=s.steer;s.follow=lerp(s.follow,s.turn,1-exp(-dt*5));
  s.turnTime=right?s.turnTime+dt:0;
  let input=s.steer;
  if(s.cruise){
   const edgeSpeed=clamp(s.velocity*.31,8,24);
   const nx=s.x+sin(s.yaw)*edgeSpeed,nz=s.nz+cos(s.yaw)*edgeSpeed;
   if(max(abs(nx),abs(nz))>edge-1&&s.autoTurn===undefined){
    const o=[1,-1].find(d=>max(abs(nx+d*cos(s.yaw)*34),abs(nz-d*sin(s.yaw)*34))<edge+10);
    s.autoTurn=round(s.yaw/(PI/2))*PI/2+(o||-1)*PI/2
   }
   if(s.autoTurn!==undefined){
    input=clamp(wrap(s.autoTurn-s.yaw)*2.5,-1,1);
    if(abs(input)<.14)s.autoTurn=undefined
   }
  }else s.autoTurn=undefined;
  // Keep low-speed manoeuvres precise. As speed rises, the tyres take a
  // little longer to change direction than the wheel in rain or snow.
  const bite=grip===1?1:1-(1-grip)*ease(s.speed/54);
  const rate=(s.reverse?-1:1)*input*steerLimit*(drifting?1.38:1)*(s.air>.33?.45:1)*(.5+.5*bite);
  s.turnRate=lerp(s.turnRate,rate,1-exp(-dt*14));
  s.yaw+=s.turnRate*dt;
  // Help the player settle into the street after letting go on a turn.
  if(s.trimAxis==null&&!right&&!drifting&&s.speed>2&&abs(s.turnRate)<.6){
   const cardinal=round(s.yaw/(PI*.5))*PI*.5,delta=wrap(cardinal-s.yaw);
   if(abs(delta)<.36){
    const line=abs(sin(cardinal))>.7?s.nz:s.x;
    const away=line-coord(line);
    // Keep straightening during a stop, without pulling back from the kerb.
    const aid=abs(away)>4&&!(s.stopping&&s.land?.harbour)?clamp((abs(away)-4)*.045,0,.23)*sign(away):0;
    s.yaw+=(delta-aid*(cos(cardinal)-sin(cardinal))*(s.reverse?-1:1))*(1-exp(-dt*7))
   }
  }
  s.course+=wrap(s.yaw-s.course)*(1-exp(-dt*(s.air>.2?5:drifting?3.35:12.8*bite)));
  s.drift=lerp(s.drift,drifting?1:min(1,abs(wrap(s.course-s.yaw))*.92),1-exp(-dt*6));
  const tx=s.x+sin(s.course)*vel*dt,tz=s.nz+cos(s.course)*vel*dt;
  collide(s,tx,tz);nearTraffic(s);s.z+=s.velocity*dt/3.6;s.distance+=s.speed*dt/3.6;s.tyreTravel+=s.velocity*dt/3.6;
  s.camYaw+=wrap(s.yaw-s.camYaw)*(1-exp(-dt*7.2));
  s.bank=lerp(s.bank,clamp(.028*s.turnRate,-.047,.047),1-exp(-dt*6));
  s.launch+=dt;s.recovery=max(0,s.recovery-dt);
  let rising=false;
  if(s.era!==3&&(!s.air||s.onRamp)){
   for(const r of ramps){
    const dx=s.x-r.x,dz=s.nz-r.z,along=dx*r.u+dz*r.v,cross=dx*r.v-dz*r.u;
    if(abs(cross)<2.18&&along>=-14.2&&along<=1.9&&cos(s.course-r.a)*vel>1.2){
     rising=true;s.onRamp=true;s.air=clamp((along+14.2)*.095,0,1.35);
     if(along>=0){if(s.speed>24)lift(s,1.35);else{s.onRamp=false;s.vy=.08}}
     break
    }
   }
  }
  if(s.onRamp&&!rising){s.onRamp=false;s.vy=.16}
  airborne(s,dt,paving);cadence(s,dt);motor(s,dt);
  if(!riding&&(drifting||brake&&fast>48)&&s.air<.12&&s.distance-s.skid>.98){
   s.skid=s.distance;s.trail.push([s.x,s.nz,s.yaw,s.time]);if(s.trail.length>85)s.trail.shift();
   if(drifting)s.score+=2
  }
  if(s.trial)sprint(s,dt)
 }
 function drawMap(c,s,wide=false){
  const pathLine=(pts,col,weight)=>{
   const line=[];
   for(let k=1;k<pts.length;k++){
    const [x,z]=pts[k-1],[u,v]=pts[k],n=max(1,round(hypot(u-x,v-z)/27));
    for(let i=k===1?0:1;i<=n;i++){const [a,b]=project(lerp(x,u,i/n),lerp(z,v,i/n));line.push(a,-b)}
   }
   stroke(c,line,col,weight)
  };
  c.save();c.clearRect(0,0,432,432);c.translate(216,216);
  c.beginPath();c.arc(0,0,210,0,PI*2);c.clip();c.fillStyle='#162940';c.fillRect(-220,-220,440,440);
  const scale=wide?.394:.811,[px,pz]=project(s.x,s.nz),az=heading(s.x,s.nz,s.yaw);
  if(!wide){c.translate(0,39);c.rotate(-az)}
  c.scale(scale,scale);if(!wide)c.translate(-px,pz);
  c.fillStyle=net.p[5]?'#17283f':'#403737';c.fillRect(-850,-850,1700,1700);
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const x=i*grid,z=j*grid;
   if(i<3&&j<3){
    const xy=[];
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
     const [a,b]=project(x+u*grid,z+v*grid);xy.push(a,-b)
    }
    poly(c,xy,park(i,j)?net.p[5]?'#365854':'#544942':'#302e40')
   }
  }
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const x=i*grid,z=j*grid;
   if(link(i,j,true))pathLine([[x-7,z],[x+115,z]],'#767889',16);
   if(link(i,j,false))pathLine([[x,z-7],[x,z+115]],'#767889',16)
  }
  if(s.trial){
   if(wide)pathLine([start,...trail],'#bd905c',6);
   pathLine([s.gate?trail[s.gate-1]:start,...trail.slice(s.gate)],'#ffc986',wide?8:5);
   const [gx,gz]=project(s.gateX,s.gateZ);
   circle(c,gx,-gz,14/scale,'#ff8350');circle(c,gx,-gz,7/scale,'#fff2d8')
  }
  if(s.era!==3)for(let r of ramps){
   const [rx,rz]=project(r.x,r.z);
   c.save();c.translate(rx,-rz);c.rotate(heading(r.x,r.z,r.a));c.scale(1/scale,1/scale);
   poly(c,[0,-10,8,6,0,2,-8,6],'#74ead5');c.restore()
  }
  c.translate(px,-pz);c.rotate(az);c.scale(1/scale,1/scale);
  poly(c,[0,-27,21,24,0,15,-21,24],'#080e22');poly(c,[0,-22,15,18,0,11,-15,18],'#fff2d8');c.restore();
  c.beginPath();c.arc(216,216,210,0,PI*2);c.strokeStyle='#f7d7a2ba';c.lineWidth=4;c.stroke()
 }
 function district(s){
  if(net.i)return net.p[s.x>280?0:s.x< -270?1:s.nz< -270?4:s.nz>130?3:2];
  if(s.x>300)return 'Ocean Drive';if(s.nz>300)return 'North Beach';if(s.x< -300)return 'Bayside';
  if(s.nz< -300)return 'South Pier';
  if(s.nz>120)return 'Palm Grove';if(s.x< -70)return 'Little Havana';
  return s.x>=164?'Art Deco':'Downtown'
 }
 return {traffic,listen,motion,signal,road,cadence,motor,reset,power,lift,recovery,clear,offRoad,drawMap,nav,trialTurn,timeText,filmLap,district,get ramps(){return ramps},get trail(){return trail},get region(){return net},park,wrap,link,shore,project,heading,east,north,rise,profiles,avenue}
})();

