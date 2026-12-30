'use strict';
const stations=[['Sunset FM','Afterglow','Synthwave'],['Palm Radio','Warm Current','Lo-fi keys'],['Luna Air','Northern Lights','Ambient'],['Radio off','Ride and scenery',''],['Time Radio','Follows the year','Automatic'],['Pursuit FM','Redline','Cinema chase']];
const soundtrack=['Afterglow','Warm Current','Glass Tides','The Lantern Waltz','On the Boardwalk'];
const eraTrack=['0','1','2149','1895','1915'];
// Footfall fractions within the same continuous stride as the riding camera.
// Positive sides lead on a right turn. Diagonal pairs land together at trot.
const footfalls=[
 [],
 [[0,-1,0],[.25,-1,1],[.5,1,0],[.75,1,1]],
 [[0,-1,0],[.018,1,1],[.5,1,0],[.518,-1,1]],
 [[0,-1,0],[.305,1,0],[.334,-1,1],[.641,1,1]],
 [[0,-1,0],[.166,1,0],[.431,-1,1],[.586,1,1]]
];
// Time of the strongest attack in each quarter of the bundled stereo takes.
// The soft track is not a pitch-shifted copy of the paved hoof recording.
const strikeTimes={
 strides:[.021,.016,.052,.031],
 turfstep:[.026,.026,.027,.026],
 breath:[.197,.237,.282,.202]
};
// Old Port sources share the saved district clock. Only the history
// fields consumed here are needed in a local effects recording.
const HarbourAudio=(()=>{
 const tau=2*PI,points=[[336,-256],[336.6,-153],[336,-50],[334,-262.7]];
 const limited=(x,fallback=0)=>Number.isFinite(x)?clamp(x,0,1):fallback;
 const value=(x,d=0)=>Number.isFinite(x)?x:d;
 // Keep the take self-contained. The offline graph never opens a save
 // file or constructs a character. The renderer records the same support
 // feet, stage clocks and local projection that the live graph samples.
 function listener(s,stop,rail){
  const focus=stop&&points[stop.kind];
  const look=typeof Night!=='undefined'?value(Night.orbit):0;
  const mic=!focus&&(s.mic||s.tripod&&typeof Tripod!=='undefined'&&Tripod.microphone(s.tripod));
  const x=focus?focus[0]-(stop.kind===3?0:2.26):value(mic?.x,value(s.x,327.5));
  const z=focus?focus[1]+(rail?.shift||0):value(mic?.z,value(s.nz,-278));
  const yaw=focus?PI*.5-Math.atan(rail?.bearing||0):value(mic?.yaw,value(s.yaw)+value(s.windowAngle,look));
  return {x,z,cs:cos(yaw),sn:sin(yaw),above:value(mic?.y,1.65)-1.65}
 }
 const grid=v=>Math.round(v*1000)/1000;
 const kin={noe:0,mina:1,lou:2,jules:3};
 function capture(s,stop,launch){
  const h=s.history;
  if(!h?.objects||!h.weather)return null;
  const {objects,elapsed:a}=h,kind=stop?.kind;
  const quay=kind===3&&typeof Marina!=='undefined'&&Marina.shoreView?Marina.shoreView(s,stop):null;
  const rail=quay?.rail,{x,z,cs,sn}=listener(s,stop,rail);
  const inside=!stop&&!s.tripod&&!s.mic&&s.era!==3&&typeof Night!=='undefined'&&(Night.hood||s.vista==='passenger');
  const cabin=inside?(s.era===4||Night.roadster?2:1):0;
  const house=!objects.cafe?0:objects.cafe.state==='reading room'?3:objects.cafe.state==='bakehouse'?1:2;
  const feet=[],birds=[];
  const ear={house,cabin,board:!!(objects.knight&&h.chess?.length),timber:objects.pier?.state==='timber',
   stones:objects.avenue?.state==='cobbles',feet,birds};
  if(rail)ear.rail={shift:grid(rail.shift),bearing:grid(rail.bearing)};
  if((!stop||kind===2)&&(h.chapter==='bench'||h.chapter==='flowers')){
   ear.bench=stop?.poseTime??(stop?.recall?stop.t:a);
   ear.flowers=h.chapter==='flowers'&&!!objects.flowers
  }
  if(typeof h.dayTime==='string'){
   const [hour,minute]=h.dayTime.split(':').map(Number),now=(hour+minute/60)%24;
   if(Number.isFinite(now))ear.day=grid(clamp((now-5)/3,0,1)*clamp((22-now)/4,0,1))
  }
  if(ear.board&&kind===1&&(stop.portrait||stop.recall)&&typeof Chess!=='undefined'){
   const pose=stop.poseTime??stop.t;
   ear.replay=[pose,Chess.state(pose).tapAt]
  }
  // In a held portrait there is no flap to cue. A player scatter has
  // its own sound, so only catch the birds coming back in that case.
  if((kind===0||kind===1)&&!stop.sketch&&!stop.portrait&&typeof PortFlock!=='undefined'){
   const scatter=h.flock?.[kind],gap=scatter?a-scatter.at/60:Infinity;
   for(const id of kind?[0,1,2,3,4]:[0,4]){
    const b=PortFlock.bird(id,a,gap,kind,scatter?.air||0);
    const flying=b.phase>0&&b.phase<1;
    const close=flying&&(gap>1.52&&b.since<.74||b.phase>.887);
    const down=close&&b.extend>.13&&b.wing<0;
    birds.push([id,grid(clamp(b.x*.93,-.91,.91)),down?2:flying||b.walk>.19?1:0])
   }
  }
  // A compact two-bit support mask preserves the last settling step.
  // Do not invent shoes for a child in arms, or beats while resting.
  const near=(u,v)=>(u-x)**2+(v-z)**2<13**2;
  function add(id,legs,u,v,height){
   const mask=+legs[0].planted+2*(+legs[1].planted);
   feet.push([id,mask,grid(u),grid(v),grid(height)])
  }
  if(quay&&typeof QuayWalk!=='undefined'&&QuayWalk.feet){
   const scene=QuayWalk.inspect(s,quay);
   for(const b of scene.actors){
    if(b.carried)continue;
    const lateral=b.z*(b.sx-W*.5)/(1.19*H);
    const u=x+sn*b.z+cs*lateral,v=z+cs*b.z-sn*lateral;
    if(near(u,v))add(100+8*b.group+(b.id?4+kin[b.id]:b.style),QuayWalk.feet(b,scene),u,v,b.stature)
   }
  }else if(!stop&&abs(x-336)<15&&typeof RiverLife!=='undefined'){
   const family=typeof QuayWalk!=='undefined'?QuayWalk.street(s):[];
   for(const b of family)if(near(b.x,b.z)&&!b.quay.carried)add(60+kin[b.id],b.pose.legs,b.x,b.z,b.height);
   for(let k=0;k<6;k++)if(abs(z-(-270+108*k))<54){
    for(const b of RiverLife.residents(s,k,family))if(near(b.x,b.z)){
     add(10*k+b.slot,RiverLife.stance(b,a,false).legs,b.x,b.z,b.height)
    }
   }
  }
  if((!stop||quay)&&typeof Marina!=='undefined'&&Marina.inspectBoat&&typeof StreetCast!=='undefined'){
   const o=launch||Marina.inspectBoat(s);
   if(o?.docked&&o.people?.length){
    if(o.parcel)ear.parcel=o.parcel.owner;
    for(const b of o.people){
     const u=334+b.off,v=points[3][1]-b.q;
     if(near(u,v)&&b.settle>.25)add(b.role==='pilot'?64:65,StreetCast.gait(b.metres,b.height,b.key).legs,u,v,b.height)
    }
   }
  }
  return ear
 }
 function frame(s,stop){
  const h=s.history||{},weather=h.weather||{};
  const elapsed=value(h.elapsed,value(s.time));
  const launch=h.launch??(typeof Marina!=='undefined'&&Marina.inspectBoat?Marina.inspectBoat(s):null);
  const ear=h.acoustics||capture(s,stop,launch);
  const tapAt=ear&&!ear.board?null:ear?.replay?ear.replay[1]:Object.hasOwn(h,'tapAt')?h.tapAt:
   typeof Chess!=='undefined'?Chess.state(elapsed).tapAt:null;
  const boardAt=ear?.replay?.[0]??elapsed;
  const enclosed=ear?.cabin===1,open=ear?.cabin===2;
  const glass=enclosed?.47:1;
  const rain=limited(weather.rain),snow=limited(weather.snow),wind=limited(weather.wind,.38);
  const fog=limited(weather.fog),quiet=!!stop||s.parked;
  const {x,z,sn,cs,above}=listener(s,stop,ear?.rail);
  const place=(u,v,range)=>{
   const dx=u-x,dz=v-z,d=Math.hypot(dx,dz,above);
   const front=(dx*sn+dz*cs)/max(1,d);
   const pan=clamp(.91*(dx*cs-dz*sn)/max(3,d),-.91,.91);
   // The last inland block ends at x=314. A ray through an open
   // intersection stays clear. Ease across the building's corner.
   let wall=0;
   if(ear&&x<314&&u>314){
    const gate=z+dz*(314-x)/dx;
    wall=clamp((314-x)/6,0,1)*clamp((abs(gate-108*Math.round(gate/108))-9)/6,0,1)
   }
   const level=(.91+.09*front)*glass*(1-.78*wall)/(1+(d/range)**2);
   return {pan,level,d}
  };
  const cafe=place(...points[0],15),chess=place(...points[1],9),park=place(...points[2],22);
  const bank=place(339,clamp(z,-312,304),41);
  const birds=chess.level>park.level?chess:park;
  const reach=quiet?1:1-.79*clamp((s.speed||0)/103,0,1);
  const shore=bank.level*reach;
  const prop=launch&&launch.present&&launch.speed>.05;
  const boat=prop?place(334+value(launch.off),value(launch.drift),26):{pan:0,level:0,d:1};
  const radial=prop?((x-334-launch.off)*value(launch.lateral)+(launch.drift-z)*value(launch.dq))/max(1,boat.d):0;
  const wake=prop?limited(launch.wake):0;
  const dense=snow*.66+fog*.23;
  const wave=.5+.29*sin(.986*elapsed+.2)+.21*sin(.533*elapsed-.78);
  const pier=place(337,-268,21);
  const daylight=ear?.day??1;
  const guests=!ear?1:[0,.6,1,.35][ear.house]*(.14+.86*daylight);
  const cafeLevel=guests*reach*cafe.level*(1-.54*rain-.42*snow)*(stop?.kind===3?.224:1);
  const canopy=reach*(.06*shore+.37*birds.level)*max(0,1-.72*rain-.74*snow)*(.21+.79*daylight);
  const motor=boat.level*reach*(.152+.62*wake)*(1-.22*fog);
  const rate=clamp((.76+.49*wake+.009*sin(elapsed*5.2))*343/(343-clamp(radial,-9,9)),.69,1.43);
  // A clocked action follows the pose that was actually seen, including
  // a chosen replay and portrait hold. Calendar state remains untouched.
  const posing=stop?.poseTime??(stop?.recall?stop.t:undefined);
  const promise=h.chapter==='promise'?(h.promiseTime??(stop?.kind===2?posing:undefined)??h.sceneTime?.proposal):null;
  const coffee=h.chapter==='encounter'&&(stop?.kind===0||!stop&&cafe.d<12)?
   (h.cafeTime??(stop?posing:undefined)??elapsed):null;
  return {elapsed,year:h.year,date:h.date,game:h.game,role:h.role,stop:stop?.kind,
   ear,boardAt,enclosed,open,glass,bench:ear?.bench,
   promise,coffee,sketch:!!stop?.sketch,
   tapAt,launch,place,rain,snow,wind,fog,shore,cafe,chess,park,bank,birds,boat,
   reach,canopy,cafeLevel,rate,motor,wake,wave,
   wash:shore*(.038+.18*pier.level+.053*wave+.052*wind)*(1-.58*dense)+.086*boat.level*wake}
 }
 // A small, deterministic effects palette. These are mono sources in
 // dual-channel buffers to match the stereo graph in the local renderer.
 function palette(bus){
  const ctx=bus.ctx,rate=24000;
  function build(id,duration,render){
   const n=Math.round(rate*duration),buffer=ctx.createBuffer(2,n,rate);
   const a=buffer.getChannelData(0),b=buffer.getChannelData(1);
   let seed=10103,low=0,body=0;
   for(let i=0;i<n;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/2147483648-1;
    low+=.15*(noise-low);body+=.047*(low-body);
    const x=render(i/rate,noise,low,body);
    a[i]=b[i]=x
   }
   if(bus.renderToPCM)buffer.id=id;
   bus.hits[id]=buffer;return buffer
  }
  const pulse=(t,start,attack,tau)=>t<start?0:min(1,(t-start)/attack)*Math.exp(-(t-start)/tau);
  build('wood',.18,(t,n,l)=>pulse(t,0,.0014,.019)*(.29*sin(2180*t)+.19*sin(3561*t)+.32*l+.14*n)+
    pulse(t,.012,.002,.028)*(.08*sin(1293*t)+.15*l));
  // Take weight off the repeated low note. A softer heel compresses
  // first, then a short, brighter rub releases on the same landing.
  build('shoe',.31,(t,n,l,b)=>pulse(t,0,.005,.033)*(.103*sin(679*t-805*t*t)+.79*b+.227*l)+
    pulse(t,.023,.009,.029)*(.063*(n-l)+.16*(l-b))+
    pulse(t,.062,.011,.036)*(.123*l+.034*n+.42*b));
  // Hollow timber under the sole. Damp the board modes so a line of
  // walkers leaves space for a mooring rope or parcel to sound through.
  build('plank',.36,(t,n,l,b)=>pulse(t,.002,.004,.026)*(.094*n+.185*l+.48*b)+
    pulse(t,.004,.005,.039)*(.093*sin(817*t)+.062*sin(1217*t)+.302*b)+
    pulse(t,.046,.009,.032)*(.061*sin(478*t)+.223*l));
  build('feather',.18,(t,n,l,b)=>{
   const beat=pulse(t,.001,.023,.023)+.34*pulse(t,.075,.014,.021);
   return beat*(1.28*(l-b)+.94*b+.066*n)*(.83+.14*sin(498*t+2.4*sin(143*t)))
  });
  build('coo',1.045,(t,n,l,b)=>{
   const phrase=pulse(t,.01,.072,.091)+.93*pulse(t,.187,.122,.184)+.68*pulse(t,.618,.061,.137);
   const throat=tau*(468*t-45*t*t)+.81*sin(53*t)-.53*sin(26*t)+.17*sin(38*t+.23)+.62*b;
   return phrase*(.134*sin(throat)+.023*sin(2*throat+.07*sin(26*t))+.078*l+.17*b)
    *(.84+.15*sin(129*t))*min(1,(1.045-t)*12)
  });
  build('bouquet',.72,(t,n,l,b)=>{
   const leaves=pulse(t,.001,.073,.079)+.57*pulse(t,.194,.044,.05)+.23*pulse(t,.382,.041,.078);
   const rustle=(.18*n+.54*(l-b)+.39*b)*(.52+.23*sin(526*t+.58*sin(247*t))+.22*sin(175*t));
   return leaves*rustle+pulse(t,.105,.003,.025)*(.15*l+.5*b+.117*sin(1236*t))
  });
  build('twine',.29,(t,n,l,b)=>{
   const pull=pulse(t,.003,.057,.038)+.54*pulse(t,.103,.012,.026);
   return pull*(.18*n+.72*l+1.04*b)+pulse(t,.067,.003,.021)*(.114*sin(1374*t)+.17*l)
  });
  build('cup',.38,(t,n,l)=>pulse(t,0,.001,.045)*(.13*n+.23*l+.2*sin(13955*t))+
    pulse(t,.024,.001,.041)*(.137*sin(18241*t)+.097*sin(9558*t)+.127*l));
  build('paper',.49,(t,n,l,b)=>{
   const edge=pulse(t,.006,.081,.071)+.51*pulse(t,.13,.04,.061)+.29*pulse(t,.265,.026,.032);
   return edge*(.09*n+.43*l+.31*b)*(.73+.26*sin(t*344+12*sin(15*t)))
  });
  build('clasp',.153,(t,n,l)=>pulse(t,.001,.0006,.014)*(.21*n+.29*sin(t*1862)+.12*sin(t*13367))+
    pulse(t,.03,.001,.009)*(.23*l+.16*sin(t*3414)));
  build('fabric',.45,(t,n,l,b)=>pulse(t,.006,.095,.092)*(.69*b+.34*l)+
    pulse(t,.132,.004,.032)*(.41*sin(t*469-.3*t)+.37*b+.1*n));
  build('gull',.69,(t,n,l)=>{
   const a=tau*(705*t+364*t*t-437*t**3)+.82*sin(24*t)+l*.21;
   const q=pulse(t,0,.062,.17)+.54*pulse(t,.269,.032,.057);
   return q*(.191*sin(a)+.113*sin(2.043*a)+.041*sin(3.013*a)+.054*l)
  });
  build('rope',.24,(t,n,l,b)=>pulse(t,0,.003,.043)*(.33*sin(889*t)+.54*l+.4*b)+pulse(t,.108,.005,.015)*.17*l);
  const motor=build('launch',2,(t,n,l,b)=>{
   const k=tau*47*t+.19*sin(3*tau*t)+.043*sin(tau*13*t);
   const chug=.67+.21*sin(k*.5)+.12*cos(k*2.5);
   const wash=sin(PI*t*.5)**2*(.12*l+.44*b);
   return chug*(.14*sin(k)+.125*sin(2*k)+.073*sin(3*k)+.048*cos(5*k)+wash)
  });
  const src=ctx.createBufferSource(),level=ctx.createGain();
  src.buffer=motor;src.loop=true;src.connect(level);level.gain.value=0;
  const pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
  if(pan)level.connect(pan);
  (pan||level).connect(bus.street);src.start();
  bus.banks.launch={src,level,pan}
 }
 // Locations in the two bundled stereo recordings, in seconds. A
 // distant crowd should not repeat a clear phrase every few seconds.
 // Exclude the glass rings, dock knocks and the laugh used in response.
 const roomTone=[[.06,.793],[1.671,2.159],[3.839,4.369],[5.51,6.03],[6.628,7.051],[7.27,7.687],[7.871,8.4],[9.155,10.96]];
 const riverTone=[[.46,1.136],[2.819,3.142],[4.77,5.315],[6.237,6.761],[7.981,8.354],[8.742,9.082],[9.731,10.421]];
 const laps=[[4.016,4.49],[6.782,7.18],[8.954,9.335],[3.399,3.874],[7.749,8.14],[9.337,9.67],[6.516,6.905],[4.45,4.956]];
 function portBed(ctx,origin,voice){
  const from=origin.sampleRate||origin.rate,zones=voice?roomTone:riverTone;
  if(!Number.isFinite(from)||from<8000||!Number.isFinite(origin.duration)||origin.duration<zones.at(-1)[1])return;
  // Blend overlapping grains in pairs. Keep both channels on the same
  // edits, right around the wrap. Quieter water lies between a handful
  // of distinct laps. First soften the syllables in the crowd.
  const hz=12000,hop=voice?2136:1836,count=voice?211:307,seed=voice?27:62;
  const rise=new Float32Array(hop),cuts=[];
  for(let i=0;i<hop;i++)rise[i]=sin(PI*.5*i/(hop-1));
  let prior=-1,before=-1,next=8,lap=0;
  for(let k=0;k<count;k++){
   let j=floor(rand(seed+k*27)*zones.length);
   while(j===prior||j===before)j=(j+1)%zones.length;
   let [a,b]=zones[j],gain=.81+.282*rand(seed+k*9);
   if(!voice&&k===next){
    [a,b]=laps[lap++%laps.length];
    next+=16+floor(29*rand(k*31));gain=.85
   }
   const start=Math.round(a*hz+rand(98+k*7)*((b-a)*hz-2*hop));
   cuts.push([start,gain]);before=prior;prior=j
  }
  const bed=ctx.createBuffer(2,count*hop,hz),step=from/hz;
  for(let k=0;k<2;k++){
   const raw=origin.getChannelData(k),dst=bed.getChannelData(k);
   // Low-pass before downsampling this distant layer. The original
   // decoded buffer remains available to other cities and close action.
   const dry=new Float32Array(Math.ceil(hz*zones.at(-1)[1])),alpha=voice?.179:.433;
   let low=0;
   for(let i=0;i<dry.length;i++){
    low+=alpha*(raw[floor(step*i)]-low);
    const even=low;
    low+=alpha*(raw[floor(step*(i+.5))]-low);
    const x=(even+low)*.5;
    dry[i]=voice?x:1.39*x/(1+3.4*abs(x))
   }
   let out=0,[tail,level]=cuts.at(-1);
   for(const [a,gain] of cuts){
    for(let i=0;i<hop;i++)dst[out++]=rise[i]*dry[a+i]*gain+rise[hop-i-1]*dry[tail+hop+i]*level;
    tail=a;level=gain
   }
  }
  return bed
 }
 function background(bus,id,rate,amount,pan,t,delay){
  const channel=id+'Port';
  const origin=bus.banks[id]?.src?.buffer;
  if(!bus.banks[channel]&&origin?.getChannelData){
   const ctx=bus.ctx,bed=portBed(ctx,origin,id==='bistro');
   if(!bed)return bus.stage(id,rate,amount,pan,t,delay);
   if(bus.renderToPCM)bed.id=channel;
   const src=ctx.createBufferSource(),level=ctx.createGain();
   src.buffer=bed;src.loop=true;src.connect(level);level.gain.value=0;
   const side=ctx.createStereoPanner?ctx.createStereoPanner():null;
   if(side)level.connect(side);
   (side||level).connect(bus.street);src.start();
   bus.banks[channel]={src,level,pan:side}
  }
  if(!bus.banks[channel])return bus.stage(id,rate,amount,pan,t,delay);
  bus.stage(id,rate,0,pan,t,.089);
  bus.stage(channel,rate,amount,pan,t,delay)
 }
 // This short wordless response comes from the bundled bistro effect.
 // Read the decoded rate, which varies with browser and playback device.
 // Absence of the optional clip leaves the rest of the graph untouched.
 function response(bus){
  if(bus.hits?.laugh)return true;
  const source=bus.banks.bistro?.src?.buffer;
  if(!source?.getChannelData||source.duration<3.7||!bus.hits)return false;
  const rate=source.sampleRate||source.rate,n=Math.round(rate*.925),first=Math.round(rate*2.667);
  const out=bus.ctx.createBuffer(2,n,rate);
  const left=source.getChannelData(0),right=source.getChannelData(1);
  const a=out.getChannelData(0),b=out.getChannelData(1);
  for(let i=0;i<n;i++){
   const t=i/rate,rise=sin(PI*.5*min(1,t/.065,(.925-t)/.204));
   a[i]=b[i]=rise*rise*.5*(left[first+i]+right[first+i])
  }
  if(bus.renderToPCM)out.id='laugh';
  bus.hits.laugh=out;
  return true
 }
 // Contacts reconstructed from the two visible support legs. A join,
 // seek or gap with no previous pose cannot produce a burst of steps.
 function crossings(previous,f,fire,dt){
  const {ear,elapsed:a,snow,reach,wind}=f;
  if(!previous||!ear)return;
  for(const [id,feet,u,v,height] of ear.feet){
   const old=previous.feet.find(row=>row[0]===id);
   if(!old)continue;
   const landed=feet&~old[1];
   if(!landed)continue;
   const p=f.place(u,v,5.6),crew=id===64||id===65;
   const board=crew||ear.timber;
   const mass=clamp(height/1.78,.47,1.05);
   const seed=id*19+floor(a*3),away=max(0,1-(p.d/13)**2);
   const pace=Math.hypot(u-old[2],v-old[3])/dt;
   const weight=.32+.68*sqrt(clamp(pace/1.18,0,1));
   const amount=(crew?.74:.51)*p.level*away*reach*mass*weight*(1-.66*snow)*(.8+.31*rand(seed));
   const rate=(board?.877:.95)+.12*rand(seed+9)+.33*(1-mass);
   fire(board?'plank':'shoe',a,amount,rate,clamp(p.pan+((landed&1)?-.022:.022),-.92,.92))
  }
  if(previous.parcel!=null&&ear.parcel!=null&&previous.parcel!==ear.parcel){
   const p=f.place(341.297,-267.47,12);
   fire('twine',a,.71*p.level*reach,1.07,p.pan)
  }
  for(const [id,pan,status] of ear.birds){
   const old=previous.birds.find(b=>b[0]===id);
   if(status===2&&old&&old[2]!==2)
    fire('feather',a,(.283+.16*rand(id+floor(a*23)))*(1+.28*wind),.89+.059*id+.11*rand(a),pan)
  }
  if(!ear.birds.length)return;
  const period=floor(a/15.73),at=period*15.73+4.037+3.71*rand(period+98);
  const perched=ear.birds.filter(b=>b[2]===0);
  if(perched.length){
   const [id,pan]=perched[floor(rand(period+102)*perched.length)];
   fire('coo',at,(f.stop===1?.34:.19)*(1-.63*f.rain-.38*snow),.86+.035*id+.073*rand(period),pan)
  }
 }
 function mix(bus,s,t,active,f){
  if(!bus.banks.launch)palette(bus);
  const {elapsed:a,cafe,bank,chess,boat,wind,rain,snow,reach}=f;
  const prior=bus.harbourClock;
  const close=prior&&prior.year===f.year&&prior.date===f.date&&prior.stop===f.stop&&a>=prior.elapsed&&a-prior.elapsed<.75;
  bus.harbourClock={elapsed:a,year:f.year,date:f.date,stop:f.stop,activity:f.launch?.activity,promise:f.promise,
   coffee:f.coffee,sketch:f.sketch,boardAt:f.boardAt,ear:f.ear,bench:f.bench};
  const nearCafe=(f.sketch?.158:f.coffee!=null?.31:.51)*f.cafeLevel;
  if(f.ear){
   // Small swells change with the district clock and the launch wake.
   // Avoid locking the room and the river into the same audible cycle.
   const swell=f.wave-.5,eddy=sin(.457*a+.43*sin(.81*a));
   const pace=.926+.111*wind+.092*swell+.028*eddy+.047*f.wake;
   background(bus,'bistro',.982+.016*sin(.271*a),nearCafe*(.862+.094*sin(.634*a)),cafe.pan*.8,t,.18);
   background(bus,'quay',pace,f.wash*(1.21+.321*swell+.153*eddy),bank.pan*.64,t,.22)
  }else{
   // On a join into an older take the original layers take over.
   if(prior?.ear)for(const id of ['bistroPort','quayPort'])bus.stage(id,1,0,0,t,.067);
   bus.stage('bistro',.986,nearCafe,cafe.pan*.8,t,.18);
   bus.stage('quay',.927+.112*wind,f.wash,bank.pan*.64,t,.22)
  }
  bus.stage('canopy',.932+.067*wind,(f.ear?.73:1)*f.canopy,f.birds.pan*.81,t,.22);
  // This recording includes sustained water and broad weather noise.
  // Bed level follows gusts, leaving headroom for the harbour beneath.
  const shower=f.ear?.325+.046*sin(.849*a+.56*sin(.711*a))+.053*(f.wave-.5):1;
  bus.stage('drizzle',.947+.11*wind,rain*(.408+.103*wind)*f.glass*shower,.069*bank.pan,t,.16);
  bus.stage('launch',f.rate,f.motor,boat.pan,t,.089);
  if(!active||!bus.cinema||!close||a===prior.elapsed)return;
  const fire=(name,at,amount,rate,side)=>{
   if(amount<.011||!(at>prior.elapsed&&at<=a))return;
   // Let a nearby saucer be distinct once. Background crockery
   // belongs behind the water, especially on a long waterfront lens.
   if(name==='cup'&&!Number.isFinite(f.coffee))amount*=.294+.25*rand(floor(a*3)+42);
   if(name==='plank')amount/=1+.71*amount;
   bus.hit(name,bus.street,t+.001,amount,rate,side)
  };
  // Place the rustle and click on their contact edges. Suppress cues
  // crossed by a seek or by a change of stage, year or replay clock.
  const crosses=(key,at)=>Number.isFinite(prior[key])&&Number.isFinite(f[key])&&
   prior[key]<at&&at<=f[key]&&f[key]-prior[key]<.75;
  if(f.sketch!==prior.sketch)fire('paper',a,f.sketch?.48:.31,f.sketch?1:1.146,-.19);
  if(Number.isFinite(f.promise)&&(f.stop===2||f.park.d<16||!f.ear)){
   const gain=f.park.level*reach,side=f.stop===2?-.074:f.park.pan;
   // The knee settles 132 ms into the fabric sound. The lid catches
   // at the end of the 1.729–2.244 s opening and again at 7.30 s.
   if(crosses('promise',1.341))fire('fabric',a,.65*gain,1,side-.051);
   if(crosses('promise',2.244))fire('clasp',a,.38*gain,1.04,side);
   if(crosses('promise',7.299))fire('clasp',a,.49*gain,.8,side-.02)
  }
  if(Number.isFinite(f.coffee)&&!f.sketch){
   const putDown=floor((f.coffee-6.66)/14)*14+6.66;
   if(crosses('coffee',putDown))fire('cup',a,.39*f.cafeLevel,.95,f.stop===0?-.234:cafe.pan);
   const meeting=floor(f.coffee/14);
   if(!bus.omitVoices&&crosses('coffee',meeting*14+1.029)&&
      (meeting===0||rand(meeting+51)<.46)&&response(bus))
    fire('laugh',a,.44*f.cafeLevel,.96+.068*rand(meeting+100),f.stop===0?.31:cafe.pan)
  }
  // The same voice, softer, as she answers the remembered gesture.
  // Much later, only the stems brush the empty side of the seat.
  if(Number.isFinite(f.bench)&&f.park.d<12){
   const side=f.stop===2?.247:f.park.pan;
   if(s.history.chapter==='bench'&&!bus.omitVoices&&crosses('bench',6.622)&&response(bus))
    fire('laugh',a,.228*f.park.level*reach,.883,side);
   if(f.ear.flowers&&crosses('bench',3.605))
    fire('bouquet',a,.54*f.park.level*reach,.997,f.stop===2?.073:side)
  }
  // The contact clock includes captured pieces as well as complete moves.
  if(Number.isFinite(f.tapAt)&&crosses('boardAt',f.tapAt))
   fire('wood',a,.59*chess.level*reach,.86+.21*rand(f.tapAt),chess.pan);
  if(prior.activity==='approach'&&f.launch?.activity==='unloading'||
    prior.activity==='boarding'&&f.launch?.activity==='departure'){
   const line=f.place(340,-268,22);
   fire('rope',a,.43*line.level*reach,.932,line.pan)
  }
  if(f.ear){
   if(a-prior.elapsed<.26)crossings(prior.ear,f,fire,a-prior.elapsed)
  }else if(bus.renderToPCM)for(let i=0;i<3;i++){
   // Backwards compatibility for archived takes without a pose track.
   const step=.497+i*.031,clock=a+2.139*i,beat=floor(clock/step);
   const span=step*76,u=(clock%span)/span;
   const foot=f.place(334.32+.52*i,points[i][1]+24*(2*u-1),8.7);
   const pass=sin(PI*u)**2;
   fire('shoe',beat*step-2.139*i,(.317+.142*rand(beat+i))*foot.level*pass*reach*(1-.59*snow),
    .86+.27*rand(beat+i*73),clamp(foot.pan+.05*(beat%2?1:-1),-.93,.93))
  }
  const tray=floor(a/6.87);
  if(!Number.isFinite(f.coffee))fire('cup',tray*6.87+1.284+2.71*rand(59+tray),.32*f.cafeLevel,.88+.27*rand(751+tray),cafe.pan);
  const call=floor(a/13.2),at=call*13.2+2.79+rand(47+call)*4.13;
  const bird=f.place(344.37,clamp(-271+44*sin(2.1*call),-310,256),52);
  const voice=(1-.61*rain-.73*snow)*reach*bird.level;
  fire('gull',at,.182*voice,.91+.17*rand(call+88),bird.pan);
  if(rand(37+call)>.44)fire('gull',at+.77,.127*voice,.92,clamp(bird.pan-.12,-.8,.84))
 }
 return {frame,mix,capture}
})();
const sound={
 index:4,volume:.65,fx:.84,muted:false,ready:false,active:false,version:0,
 init(){
 if(this.ctx){
 if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
 if(!this.active&&!this.waiting&&this.index!==3)this.tune(this.index);
 return;
 }
 try{
 let ctx=this.ctx=new (window.AudioContext||window.webkitAudioContext)();
 ctx.resume().catch(()=>{});
 this.master=ctx.createGain();this.master.gain.value=0;
 // Leave the motor, station and mute balances intact. The live monitor
 // needs headroom after its waveshaper for device resampling. The offline
 // renderer measures and trims inter-sample peaks after its own mix.
 const monitor=this.monitor=ctx.createGain();
 monitor.gain.value=this.renderToPCM?1:.375;
 monitor.connect(ctx.destination);
 if(ctx.createWaveShaper){
  const guard=ctx.createWaveShaper();
  guard.curve=Float32Array.from({length:4097},(_,i)=>{
   const x=i/2048-1,n=Math.abs(x);
   return n<.71?x:Math.sign(x)*(.71+.25*Math.tanh((n-.71)*4))
  });
  this.master.connect(guard);guard.connect(monitor)
 }else this.master.connect(monitor);
 this.music=ctx.createGain();this.music.gain.value=this.volume*.59;this.music.connect(this.master);
 this.stationBus=ctx.createGain();this.stationBus.connect(this.music);
 this.scoreBus=ctx.createGain();this.scoreBus.gain.value=0;this.scoreBus.connect(this.music);
 // Start at the user's stored effect level, including zero. Smoothing later
 // changes from the Web Audio default of 1 would leak a burst on first play.
 this.road=ctx.createGain();this.road.gain.value=this.fx;this.road.connect(this.master);
 this.motor=ctx.createGain();this.motor.connect(this.road);this.motor.gain.value=0;
 this.traction=ctx.createGain();
 if(ctx.createStereoPanner){
  this.wheelPan=ctx.createStereoPanner();this.traction.connect(this.wheelPan);this.wheelPan.connect(this.road)
 }else this.traction.connect(this.road);
 this.tail=ctx.createGain();this.tail.connect(this.road);
 this.parts=[];
 for(let [freq,amp] of [[1,.36],[1.013,.13],[2,.23],[3,.08],[4.01,.052],[5,.032],[6,.024]]){
 let o=ctx.createOscillator(),a=ctx.createGain();a.gain.value=amp;o.frequency.value=freq*38;o.connect(a);a.connect(this.motor);o.start();this.parts.push({o,freq})
 }
 let noise=ctx.createBuffer(2,ctx.sampleRate*3,ctx.sampleRate);
 for(let i=0;i<2;i++){let a=noise.getChannelData(i);for(let k=0;k<a.length;k++)a[k]=Math.random()*2-1}
 this.noise=noise;this.air=ctx.createBufferSource();this.air.buffer=noise;this.air.loop=true;
 this.filter=ctx.createBiquadFilter();this.filter.type='lowpass';this.filter.Q.value=.1;
 this.breeze=ctx.createGain();this.breeze.gain.value=0;
 this.air.connect(this.filter);this.filter.connect(this.breeze);this.breeze.connect(this.road);this.air.start();
 // A separate band of stereo noise follows the shore or rain at each stop.
 this.foam=ctx.createBiquadFilter();this.foam.type='bandpass';this.foam.Q.value=.64;
 this.water=ctx.createGain();this.water.gain.value=0;
 this.air.connect(this.foam);this.foam.connect(this.water);this.water.connect(this.road);
 this.passTone=ctx.createBiquadFilter();this.passTone.type='lowpass';this.passTone.Q.value=.65;
 this.pass=ctx.createGain();this.pass.gain.value=0;
 this.air.connect(this.passTone);this.passTone.connect(this.pass);
 if(ctx.createStereoPanner){this.passPan=ctx.createStereoPanner();this.pass.connect(this.passPan);this.passPan.connect(this.road)}
 else this.pass.connect(this.road);
 // A separate filtered induction note and stereo tyre wash leave the
 // vintage motors and the electric car's profile intact.
 this.underlay=ctx.createGain();this.underlay.gain.value=0;this.underlay.connect(this.road);
 this.throat=ctx.createBiquadFilter();this.throat.type='bandpass';this.throat.Q.value=1.32;
 this.air.connect(this.throat);this.throat.connect(this.underlay);
 this.tyres=ctx.createGain();this.tyres.gain.value=0;this.tyres.connect(this.road);
 this.tread=ctx.createBiquadFilter();this.tread.type='bandpass';this.tread.Q.value=.76;
 this.air.connect(this.tread);this.tread.connect(this.tyres);
 this.approach=ctx.createGain();this.approach.gain.value=0;
 this.hiss=ctx.createBiquadFilter();this.hiss.type='lowpass';this.air.connect(this.hiss);this.hiss.connect(this.approach);
 if(ctx.createStereoPanner){
  this.opposite=ctx.createStereoPanner();this.approach.connect(this.opposite);this.opposite.connect(this.road)
 }else this.approach.connect(this.road);
 // Short, asymmetric reflections inside the three mountain galleries.
 // Route only the vehicle and road through the stone return, leaving radio
 // and open-air ambience independent. No feedback into the input bus.
 if(ctx.createDelay){
  this.echo=ctx.createGain();this.echo.gain.value=0;
  for(const source of [this.motor,this.breeze,this.pass,this.tyres,this.tail,this.traction])source.connect(this.echo);
  const eq=ctx.createBiquadFilter();eq.type='lowpass';eq.frequency.value=3500;this.echo.connect(eq);
  for(const [lag,gain,side] of [[.027,.27,-.63],[.048,.23,.62],[.087,.17,-.22],[.139,.108,.38],[.219,.05,-.36]]){
   const d=ctx.createDelay(.25),send=ctx.createGain();d.delayTime.value=lag;send.gain.value=gain;
   eq.connect(d);d.connect(send);
   if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=side;send.connect(p);p.connect(this.road)}
   else send.connect(this.road)
  }
 }
 this.ready=true;this.tune(this.index);this.mix();this.cafe();
 this.banks={};this.street=ctx.createGain();this.street.gain.value=0;this.street.connect(this.road);
 this.hits={};
 for(const name of ['saddle','cockpit']){
  const bus=this[name]=ctx.createGain();bus.gain.value=0;bus.connect(this.street);
  if(this.echo)bus.connect(this.echo)
 }
 // Load each dry layer independently so controls and the remaining sounds
 // still work during a slow download. Harmonics start on the first gesture.
 this.pendingAudio=Promise.all([
  ...['rumble','exhaust','rubber','suspension','cyclecar','hoof'].map(id=>this.layer(id)),
  ...['intake','quay','bistro','canopy','drizzle','valve','maglev','distant',
      'redline','slide','clutch','boost','strides','snort','tack','breath','turfstep'].map(id=>this.addScene(id)),
  this.index===4&&this.cinema&&S.era<=2?this.loadScore():null
 ]);
 }catch(e){this.ready=false}
 },
 // The "Original" position leaves the five v11 effects, radio and controls intact.
 // Optional locations are short stereo edits. A missing recording should never
 // take the existing sound engine down with it.
 cinema:true,
 async addScene(id){
  try{
   const ctx=this.ctx,res=await fetch(id+'.wav');
   if(!res.ok)return;
   const buffer=await ctx.decodeAudioData(await res.arrayBuffer());
   if(!buffer.duration||ctx!==this.ctx)return;
   if(id==='valve'){this.release=buffer;return}
   if(['clutch','boost','strides','snort','tack','breath','turfstep'].includes(id)){this.hits[id]=buffer;return}
   const src=ctx.createBufferSource(),level=ctx.createGain();
   src.buffer=buffer;src.loop=true;level.gain.value=0;src.connect(level);
   const pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
   if(pan)level.connect(pan);
   const out=pan||level;
   out.connect(id==='redline'||id==='slide'?this.cockpit:this.street);
   if(this.echo&&id==='intake'){this.reflectedIntake=ctx.createGain();this.reflectedIntake.gain.value=0;out.connect(this.reflectedIntake);this.reflectedIntake.connect(this.echo)}
   src.start();this.banks[id]={src,level,pan};
   if(id==='intake'){
    // A dedicated sound source for the nearest other vehicle.
    const car=ctx.createBufferSource(),vol=ctx.createGain(),other=ctx.createStereoPanner?ctx.createStereoPanner():null;
    car.buffer=buffer;car.loop=true;vol.gain.value=0;car.connect(vol);
    if(other)vol.connect(other);
    (other||vol).connect(this.street);car.start(0,.56);
    this.banks.passing={src:car,level:vol,pan:other};
    if(ctx.createDelay&&ctx.createStereoPanner){
     // Short early reflections from the outside walls of the road.
     for(const [lag,side] of [[.022,-.79],[.035,.81]]){
      const d=ctx.createDelay(.1),p=ctx.createStereoPanner(),a=ctx.createGain();
      d.delayTime.value=lag;p.pan.value=side;a.gain.value=.21;
      level.connect(d);d.connect(a);a.connect(p);p.connect(this.street);
     }
    }
   }
  }catch{ /* fall through to the original sound for this layer */ }
 },
 stage(id,rate,amp,side,t,delay=.12){
  const layer=this.banks[id];if(!layer)return;
  if(layer.pan)layer.pan.pan.setTargetAtTime(clamp(side,-.92,.92),t,.083);
  this.setBand(id,rate,amp,t,id==='redline'?.027:id==='intake'?.047:.085,delay)
 },
 blowoff(t,gain,rate,length){
  if(!this.release||!this.cinema)return;
  const ctx=this.ctx,src=ctx.createBufferSource(),level=ctx.createGain();
  src.buffer=this.release;src.playbackRate.value=rate;
  level.gain.setValueAtTime(gain,t);level.gain.setTargetAtTime(0,t+length*.32,length*.125);
  src.connect(level);level.connect(this.street);src.start(t);src.stop(t+length)
 },
 space(s,t,e,active,rain,v,air,cover,harbour){
  const id=s.land.id,free=s.free&&Number.isFinite(s.x)&&Number.isFinite(s.nz);
  const quiet=!!stopView,park=stopView?.kind===1,quay=stopView?.kind===3,dining=stopView?.kind===0;
  const area=quiet?1:(1-.83*cover)*(1-.84*min(s.speed/121,1))*(1-.48*air);
  const distance=free?324-s.x:0;
  const north=free&&['no','au','br','jp','ca','it'].includes(id)?324-s.nz:999;
  const coast=north<distance?north:distance;
  const view=free?(s.yaw||0):0;
  const shoreSide=north<distance?-sin(view):cos(view);
  const waterfront=(quay?1:['eg','ke'].includes(id)?0:free?Math.exp(-max(0,coast)*.038):.68);
  const habitat=['jp','ke','ca','in'].includes(id)?1:['eg','cn','uk'].includes(id)?.06:.41;
  const belt=free?Math.cos((s.nz+272)*Math.PI/54)*.5+.5:.5;
  const foreground=e===3?.8-.38*clamp(s.effort||0,0,1):1;
  const birds=quiet?(park?.48:.11):habitat*(.141+.12*belt)*foreground;
  const cafes=['it','fr','br','us','au','uk','in','cn'].includes(id)?1:id==='ke'?.03:.34;
  // Window view brings the nearer sidewalk forward. Sound falls away at speed.
  const looking=s.windowAngle??(typeof Night!=='undefined'&&Night.hood?Night.orbit||0:0);
  const lateral=free?Math.abs(cos(view))>.69?cos(view):-sin(view):1;
  const a=free?(abs(cos(view))>.69?s.nz:s.x):s.z;
  const delta=(a+282)-108*Math.round((a+282)/108);
  const shop=1/(1+(delta/19)**2);
  const crowd=quiet?(dining?.54:quay?.042:.091):cafes*(.039+.55*shop)*(1+.88*max(0,-looking*lateral));
  if(this.reflectedIntake)this.reflectedIntake.gain.setTargetAtTime(this.cinema&&active?1:0,t,.045);
  this.street.gain.setTargetAtTime(this.cinema&&active?1:0,t,.045);
  if(harbour)HarbourAudio.mix(this,s,t,active,harbour);
  else{
   if(this.harbourClock){
    this.harbourClock=null;
    for(const id of ['launch','quayPort','bistroPort'])this.stage(id,1,0,0,t,.042)
   }
   this.stage('bistro',1,crowd*area,quiet?-.14:-lateral*.65-.36*looking,t,.125);
   this.stage('quay',.96,waterfront*area*(quiet?(quay?.55:.11):id==="it"?.235:id==="uk"?.055:e===2?.06:.16),quay?.02:shoreSide*.57,t,.17);
   this.stage('canopy',id==='jp'?1:id==='ca'?.91:1.07,birds*area,.18*sin(t*.62),t,.18);
   this.stage('drizzle',1,rain*(quiet?.24:.49+.12*v)*(1-.75*cover)*(1-.56*air),.05,t,.105)
  }
  const car=free?s.audibleCar:null;
  const side=car?.side??s.neighbour?.side??-1;
  let near=car?1/(1+(car.distance/9)**2):s.neighbour?1/(1+(s.neighbour.distance/11)**2):0;
  let velocity=car?.closure||0;
  if(s.night){
   const u=s.z+s.time*20,off=Math.round(u/67)*67-u;
   near=(1-.75*Night.ramp(s.z))/(1+(off/10)**2);
   velocity=(s.speed/3.6+20)*off/sqrt(off*off+12)
  }
  const doppler=clamp(343/(343-clamp(velocity,-100,100)),.76,1.36);
  const amount=quiet||e>=3?0:near;
  this.stage('passing',.57*doppler,e===2?0:amount*.38,side*.84,t,.056);
  this.stage('distant',doppler*(e===2?1.37:.96),amount*(e===2?.37:.18),side*.82,t,.076)
 },
 async layer(id){
  try{
   const ctx=this.ctx,res=await fetch(id+'.wav');
   if(!res.ok)throw Error(id);
   const data=await ctx.decodeAudioData(await res.arrayBuffer());
   if(this.ctx!==ctx||!data.duration)return;
   if(id==='suspension'){this.slam=data;return}
   if(id==='hoof'){this.shoes=data;return}
   const src=ctx.createBufferSource(),level=ctx.createGain();
   level.gain.value=0;src.buffer=data;src.loop=true;src.connect(level);
   level.connect(id==='rubber'?this.traction:this.tail);
   src.start();this.banks[id]={src,level}
  }catch(err){/* retain the procedural motor when offline */}
 },
 setBand(id,rate,amount,t,rateTime,levelTime){
  const stem=this.banks[id];
  if(!stem)return;
  stem.src.playbackRate.setTargetAtTime(rate,t,rateTime);
  stem.level.gain.setTargetAtTime(amount,t,levelTime)
 },
 impact(strength,t){
  if(!this.slam){this.bridgeJoint(strength);return}
  const src=this.ctx.createBufferSource(),level=this.ctx.createGain();
  src.buffer=this.slam;src.playbackRate.value=1.09-.17*strength;
  level.gain.value=.43+.66*strength;src.connect(level);level.connect(this.traction);
  src.start(t)
 },
 radioLevel(load=0,transient=0){
  const pursuit=this.cinema&&(this.pursuitOn||this.index===5);
  // Leave space for the clutch, takeoff and landing without restarting the chase.
  const duck=pursuit?1-.29*clamp(transient,0,1):1;
  const screening=typeof RiverFilm!=='undefined'&&RiverFilm.active;
  const target=screening?0:this.volume*(stopView?.57:pursuit?.83:S.night?.46:.59)*(1-load*(pursuit?.17:.38))*duck;
  if(this.lastMusic===undefined||Math.abs(target-this.lastMusic)>.001){
   const falling=target<this.lastMusic;
   this.music.gain.setTargetAtTime(target,this.ctx.currentTime,pursuit?(falling?.034:.24):(falling?.075:.39));
   this.lastMusic=target
  }
 },
 mix(){
 if(!this.ready)return;
 const t=this.ctx.currentTime;
 this.master.gain.setTargetAtTime(this.muted||document.hidden||this.preview?0:this.paused?.27:.88,t,.072);
 this.radioLevel();this.road.gain.setTargetAtTime(this.fx,t,.06)
 },
 // Both cues share one decoded buffer. Let the year station keep its place
 // underneath the chase, so driving around a bend never restarts a song.
 loadScore(){
  if(!this.scoreLoading){
   this.scoreLoading=(async()=>{
    try{
     const res=await fetch('pursuit.mp3');
     if(res.ok)this.scoreBuffer=await this.ctx.decodeAudioData(await res.arrayBuffer())
    }catch{ /* continue with the player's era station */ }
    return this.scoreBuffer
   })()
  }
  return this.scoreLoading
 },
 scoreSwitch(on,t,fade){
  if(!!this.pursuitOn===on)return;
  if(on&&!this.scoreSource){
   const src=this.ctx.createBufferSource();
   src.buffer=this.scoreBuffer;src.loop=true;
   src.connect(this.scoreBus);src.start(t);this.scoreSource=src
  }
  this.pursuitOn=on;
  this.scoreBus.gain.setTargetAtTime(on?1.16:0,t,fade);
  this.stationBus.gain.setTargetAtTime(on?0:1,t,fade)
 },
 chase(s,t,e,driving,boost,throttle){
  if(!this.cinema||this.index!==4||e>2||stopView||s.velocity<-.5||
     (s.transition&&s.transition.era>2)){
   this.holdUntil=0;this.scoreSwitch(false,t,.22);return
  }
  if(!driving)return;
  if(!this.scoreLoading&&s.speed>25)this.loadScore();
  const limit=e===0?108:e===1?128:157;
  // Enter on deliberate acceleration, then carry the music through short
  // braking zones. Ordinary scenic cruise remains on the period station.
  if((s.speed>=limit&&(throttle||!s.cruise))||(boost>.2&&s.speed>68))
   this.holdUntil=t+2.25;
  const on=!!this.scoreBuffer&&(s.speed>=limit*.84&&this.pursuitOn||t<this.holdUntil&&s.speed>39);
  this.scoreSwitch(!!on,t,on?.27:.56)
 },
 async tune(id,era=S.transition?.era??S.era,slow=false){
  this.index=id;
  if(!this.ready)return;
  const ctx=this.ctx,track=id===4?eraTrack[era]:id===5?'pursuit':String(id);
  if(id!==4||era>2){this.holdUntil=0;this.scoreSwitch(false,ctx.currentTime,.16)}
  let key=++this.version;this.waiting=false;
  if(this.active?.track===track)return;
  const fadeOut=()=>{
   if(!this.active)return;
   const old=this.active;
   old.fade.gain.setTargetAtTime(0,ctx.currentTime,slow?.77:.22);
   old.src.stop(ctx.currentTime+(slow?4.2:1.3));this.active=null
  };
  if(id===3){fadeOut();return}
  this.waiting=true;
  try{
   let data;
   if(id===5){
    data=await this.loadScore();
    if(!data){this.scoreLoading=null;throw Error('radio')}
   }else{
    const res=await fetch(track+'.mp3');
    if(!res.ok)throw Error('radio');
    data=await ctx.decodeAudioData(await res.arrayBuffer())
   }
   if(key!==this.version)return;
   const src=ctx.createBufferSource(),fade=ctx.createGain();src.buffer=data;src.loop=true;src.connect(fade);
   fade.connect(this.stationBus);fade.gain.value=0;
   fadeOut();fade.gain.setTargetAtTime(id===5?1.16:1,ctx.currentTime,slow?.74:.23);src.start(ctx.currentTime);
   this.active={src,fade,track}
  }catch(e){if(key===this.version)notify('Radio unavailable · Tap a station to retry')}
  finally{if(key===this.version)this.waiting=false}
 },
 async cafe(){
  if(!this.ready||this.crowd||this.cafeLoading)return;
  this.cafeLoading=true;
  try{
   const ctx=this.ctx,res=await fetch('terrace.mp3');
   if(!res.ok)throw Error('terrace');
   const src=ctx.createBufferSource();src.buffer=await ctx.decodeAudioData(await res.arrayBuffer());
   src.loop=true;const a=ctx.createGain();a.gain.value=0;src.connect(a);
   if(ctx.createStereoPanner){this.pan=ctx.createStereoPanner();a.connect(this.pan);this.pan.connect(this.road)}
   else a.connect(this.road);
   src.start();this.crowd=a
  }catch(e){}finally{this.cafeLoading=false}
 },
 chime(celebrate){
  if(!this.ready)return;
  const ctx=this.ctx;
  for(let [i,f] of (celebrate?[440,554,659,880,1109,1318,1760]:[880,1318]).entries()){
   const o=ctx.createOscillator(),a=ctx.createGain(),t=ctx.currentTime+i*.087;
   o.frequency.value=f;o.connect(a);a.connect(this.road);a.gain.value=0;
   a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(celebrate?.053:.026,t+.012);
   a.gain.exponentialRampToValueAtTime(.00001,t+(celebrate?1.53:.41));o.start(t);o.stop(t+1.61)
  }
 },
 wings(){
  if(!this.ready)return;
  const ctx=this.ctx;
  for(let i=0;i<11;i++){
   const t=ctx.currentTime+i*.096+rand(i)*.06;
   const src=ctx.createBufferSource(),a=ctx.createGain(),f=ctx.createBiquadFilter();
   src.buffer=this.noise;f.type='bandpass';f.frequency.value=650+rand(i*5)*1300;f.Q.value=.52;
   src.connect(f);f.connect(a);a.connect(this.road);a.gain.value=0;
   a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(.13*(1-i/14),t+.036);
   a.gain.exponentialRampToValueAtTime(.00015,t+.156);src.start(t,.3+rand(i)*2,.17)
  }
 },
 // The four sections of strides.wav each contain one isolated impact.
 // One-shots are routed through the same fader and tunnel send as the ride.
 hit(name,bus,t,amp,rate,side=0,part=-1){
  const buffer=this.hits[name];
  if(!buffer||!this.cinema||amp<=0)return;
  const ctx=this.ctx,src=ctx.createBufferSource(),g=ctx.createGain();
  src.buffer=buffer;src.playbackRate.value=rate;
  src.connect(g);g.gain.value=amp;
  if(ctx.createStereoPanner&&side){
   const p=ctx.createStereoPanner();p.pan.value=side;g.connect(p);p.connect(bus)
  }else g.connect(bus);
  if(part<0)src.start(t);
  else{
   // Keep the transients aligned even as the four takes rotate and pitch varies.
   const attack=strikeTimes[name][part]/rate;
   const start=max(ctx.currentTime+.001,t-attack);
   src.start(start,part*buffer.duration/4,buffer.duration/4);
   return start+attack
  }
 },
 // The weight under a forefoot is a short damped impact.
 // Trigger it on the measured sample attack, including pitch and pre-roll.
 hoofBody(at,amount,seed){
  if(at==null||amount<=0)return;
  const ctx=this.ctx,o=ctx.createOscillator(),a=ctx.createGain();
  o.frequency.setValueAtTime(102+16*rand(seed),at);
  o.frequency.exponentialRampToValueAtTime(49+9*rand(seed+4),at+.083);
  a.gain.setValueAtTime(0,at);
  a.gain.linearRampToValueAtTime(.163*amount,at+.004);
  a.gain.exponentialRampToValueAtTime(.0001,at+.128);
  o.connect(a);a.connect(this.saddle);o.start(at);o.stop(at+.131)
 },
 ride(s,t,weight,air,landing){
  const position=s.stride,mode=s.gaitMode,rows=footfalls[mode];
  const last=this.stride??(position<.06?-.001:position),change=position-last;
  this.stride=mode?position:undefined;
  // The country routes include firm cobbles and softer dirt tracks.
  const dirt=s.free?['ke','eg'].includes(s.land.id):!['fr','cn','uk','au','us'].includes(s.land.id);
  const ground=this.hits.turfstep&&dirt?'turfstep':'strides';
  if(landing){
   const contact=this.hit(ground,this.saddle,t+.026,.99,.87,-.33,2);
   this.hoofBody(contact,2.06,7);
   this.hit(ground,this.saddle,t+.086,.82,.91,.33,3);
   this.hit('tack',this.saddle,t+.041,.44,.96);
   // The stride clock unfreezes on touchdown. Its next crossing can fall
   // inside the paired impact and would otherwise trigger a third strike.
   this.pairUntil=t+.115;
   this.nextTack=t+.54;
   return
  }
  if(!rows||!mode||air>.02||t<(this.pairUntil??0)||!(change>0&&change<.65))return;
  // Rebuild sub-frame contact times instead of bunching together all the
  // hoofbeats detected in a slow frame. Never replay a missed jump or pause.
  const dt=clamp(t-(this.prevTime??t),0,.15),delay=min(.058,dt);
  const effort=clamp(s.effort??s.speed/rides[3].max,0,1);
  const loud=weight*(.52+.46*effort)*(mode===2?.78:1);
  for(let cycle=floor(last);cycle<=floor(position);cycle++){
   for(const [fraction,foot,front] of rows){
    const at=cycle+fraction;
    if(at<=last||at>position)continue;
    const side=foot*(s.lead||1);
    const time=t+.031+(at-last)/change*delay;
    const number=cycle*4+(side>0?1:0)+front*2;
    const sample=(number+floor(cycle/2))%4;
    const speed=.77+.135*rand(number)+.068*effort+(front?.042:0);
    const lead=mode>=3&&fraction>.5;
    const amp=loud*(lead?1.055:front?.89:.74)*(.91+.18*rand(number+86));
    const contact=this.hit(ground,this.saddle,time,amp,speed,side*(front?.34:.24),sample);
    if(front)this.hoofBody(contact,amp*(.42+.61*effort),number);
    if(!fraction){
     // Leather and bit move on the rebound, with occasional heavy exhales.
     if((mode<3||cycle%2===0)&&time>(this.nextTack??0)){
      this.hit('tack',this.saddle,time+.095,.35*loud,.84+.26*rand(cycle+6),-.22*side);
      this.nextTack=time+.63
     }
     // Short working breaths rise with the ribcage. Keep the full snort
     // occasional and leave a gap on either side of its inhale.
     const since=time-(this.lastBreath??-9),rest=8.4-2.2*effort+(this.breathRest||0);
     if(mode>=2&&time>(this.nextHuff??0)&&since>1.3&&since<rest-.6){
      const part=floor(4*rand(cycle+31));
      // The work breath crests on the rebound between contact groups.
      const rebound=clamp(.72/max(.5,s.strideRate||0),.24,.43);
      this.hit('breath',this.saddle,time+rebound,(.092+.255*effort)*weight,
       .93+.23*effort+.12*rand(cycle+2),-.13*side,part);
      this.nextHuff=time+(mode===2?1.6:mode===3?.86:.55)+rand(cycle+41)*.38
     }
     if(since>rest){
      this.hit('snort',this.saddle,time+.052,(.19+.261*effort)*weight,.89+.19*rand(cycle+12),side*.1);
      this.lastBreath=time;this.nextHuff=time+1.6;this.breathRest=rand(cycle+18)*3.1
     }
    }
   }
  }
 },
 // A paired wood knock and filtered gravel tap, timed to the stride.
 hoof(beat,force){
  const ctx=this.ctx,t=ctx.currentTime+.006;
  if(this.shoes){
   const src=ctx.createBufferSource(),g=ctx.createGain();
   src.buffer=this.shoes;src.playbackRate.value=.89+.16*rand(beat+71)+.11*force;
   g.gain.value=.84*force;src.connect(g);g.connect(this.traction);
   src.start(t,.25*(beat%4),.25);
   force*=.44
  }
  const tap=ctx.createBufferSource(),filt=ctx.createBiquadFilter(),env=ctx.createGain();
  tap.buffer=this.noise;filt.type='bandpass';filt.Q.value=.85;filt.frequency.value=870+310*rand(beat*2);
  tap.connect(filt);filt.connect(env);env.connect(this.road);
  env.gain.setValueAtTime(.4*force,t);env.gain.exponentialRampToValueAtTime(.0001,t+.09);
  tap.start(t,rand(beat)*2,.105);
  for(let i=0;i<2;i++){
   const o=ctx.createOscillator(),a=ctx.createGain(),at=t+.017*i;
   const pitch=(i?475:172)*(1+.072*rand(beat+2));
   o.frequency.setValueAtTime(pitch,at);
   o.frequency.exponentialRampToValueAtTime(pitch*.52,at+.063);
   o.connect(a);a.connect(this.road);a.gain.setValueAtTime(.0001,at);
   a.gain.linearRampToValueAtTime((i?.055:.24)*force,at+.004);
   a.gain.exponentialRampToValueAtTime(.0001,at+(i?.067:.14));o.start(at);o.stop(at+.15)
  }
 },
 bridgeJoint(force){
  const ctx=this.ctx;
  for(let i=0;i<2;i++){
   const t=ctx.currentTime+.014+i*(.139-.098*force);
   const src=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),env=ctx.createGain();
   src.buffer=this.noise;eq.type='bandpass';eq.frequency.value=106+94*force;eq.Q.value=.66;
   src.connect(eq);eq.connect(env);env.connect(this.road);
   env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(.23*force,t+.007);
   env.gain.exponentialRampToValueAtTime(.0001,t+.102);src.start(t,.3*i,.13)
  }
 },
 tick(s,gas){
  if(!this.ready)return;
  let t=this.ctx.currentTime,k=s.transition,u=k?ease(k.t):0;
  const e=k&&u>.5?k.era:s.era;
  const shift=k&&k.era!==s.era?Math.abs(u*2-1):1;
  const v=min(1,s.speed/rides[e].max);
  const harbour=s.land.harbour?HarbourAudio.frame(s,stopView):null;
  const rain=harbour?harbour.rain:lerp(+(s.land.id==='uk'),k?+(lands[k.to].id==='uk'):+(s.land.id==='uk'),u);
  const shore=id=>['us','jp','br','au','it','no','ca'].includes(id)?1:0;
  const coast=harbour?harbour.shore:lerp(shore(s.land.id),k?shore(lands[k.to].id):shore(s.land.id),u);
  const swell=(.61+.29*sin(t*1.03)+.10*sin(t*2.42))**2;
  const radioOpen=panel.open&&panel.className==='radio';
  const active=(s.running||!!stopView||radioOpen)&&!this.paused&&!document.hidden&&(!panel.open||radioOpen)&&!photoMode;
  if(s.neighbour){
   const {side,distance,speed}=s.neighbour,rel=clamp((s.speed-speed)/57,-1,1);
   const near=1/(1+(distance*.15)**2),pitch=rel*clamp(distance/5,-1,1);
   this.passTone.frequency.setTargetAtTime((e===2?1370:e===4?385:696)*(1+.36*pitch),t,.09);
   this.pass.gain.setTargetAtTime(active&&!stopView&&e!==3?near*shift*(.056+.089*abs(rel))*(s.night?1-.77*Night.ramp(s.z):1):0,t,.092);
   if(this.passPan)this.passPan.pan.setTargetAtTime(side*(.4+.48*near),t,.135)
  }else this.pass.gain.setTargetAtTime(0,t,.08);
  const r=(s.z-34)/243,distRight=(r-Math.round(r))*243,distLeft=((s.z-154)/243-Math.round((s.z-154)/243))*243;
  const side=Math.abs(distRight)<Math.abs(distLeft)?1:-1,dist=side===1?distRight:distLeft;
  if(this.crowd){
   const chatter=harbour?.51*harbour.cafeLevel:stopView? [ .49,.084,.048,.012 ][stopView.kind]:s.night?(Night.bridge(s.z)?0:.085):.33*Math.exp(-(dist*dist)/406);
   this.crowd.gain.setTargetAtTime(active&&!(this.cinema&&this.banks.bistro)?chatter:0,t,.22);
   if(this.pan)this.pan.pan.setTargetAtTime(harbour?harbour.cafe.pan:stopView?0:side*.51,t,.4)
  }
  const flock=Math.floor((s.z-19)/81);
  if(active&&!harbour&&!s.night&&!stopView&&s.speed>0&&flock!==this.flock&&this.flock!=null&&flock%3!==2)this.wings();
  this.flock=flock;
  if(!harbour&&stopView?.kind===1&&!stopView.portrait){
   const move=floor((stopView.t-3.17)/5.4);
   if(move>=0&&move!==this.move){
    this.move=move;
    let tick= this.ctx.createOscillator(),a=this.ctx.createGain();
    tick.frequency.value=427+rand(move)*122;tick.connect(a);a.connect(this.road);a.gain.value=.132;
    a.gain.exponentialRampToValueAtTime(.0001,t+.055);tick.start();tick.stop(t+.06)
   }
  }
  // At the quay the drizzle recording already carries a fine spray.
  // Keep the procedural wind and water from doubling that bright band.
  const portRain=!!(harbour?.ear&&this.cinema&&this.banks.drizzle);
  this.foam.frequency.setTargetAtTime(1170+260*swell+(portRain?1580:2750)*rain,t,.28);
  const cover=!s.free&&!s.night&&typeof Night!=='undefined'&&Night.coverAt?Night.coverAt(s.z-(s.origin||0),s.land,s.era):0;
  if(this.echo)this.echo.gain.setTargetAtTime(active&&!stopView?cover:0,t,.065);
  const quay=stopView?.kind===3;
  const water=harbour?harbour.shore*(.019+.029*harbour.wave+.022*harbour.wind)+.042*harbour.boat.level*harbour.wake+rain*(portRain?.017:.027):
    (this.cinema&&this.banks.quay?.23:1)*((quay?.046+.099*swell:(1-.8*cover)*coast*(.011+.038*swell)*(1-.59*v))+rain*.042);
  this.water.gain.setTargetAtTime(active?water:0,t,.18);
  const driving=active&&!stopView&&!s.parked,beat=floor(s.gait/PI);
  const throttle=gas||s.burst>0||s.velocity<-.5||this.cinema&&e===3&&s.sprint>0;
  const turn=clamp(s.turn||0,-1,1);
  // The ramp is still ground. In flight, estimate time to touchdown from
  // Arcade.airborne's 16.8 m/s² gravity. No trigger relies on a film timestamp.
  const height=this.cinema&&s.onRamp?0:max(0,s.air||0),vy=s.vy||0;
  const air=clamp(height*6,0,1),flying=this.cinema&&height>.01;
  const remaining=flying?(vy+sqrt(vy*vy+33.6*height))/16.8:Infinity;
  const hush=vy<0?clamp(1-remaining/.255,0,1):0;
  const float=flying?clamp((s.airTime??height)*5,0,1):0;
  const boost=clamp(s.boost||0,0,1),drift=clamp(abs(s.drift||0),0,1),kick=clamp(s.kick||0,0,1);
  const reverse=s.velocity<-.5;
  const racing=driving&&e!==3;
  const joint=floor(s.z/36),nearBridge=s.night&&Night.bridge(s.z);
  const ramp=s.night?Night.ramp(s.z):0;
  if(s.night){
   if(racing&&nearBridge&&joint!==this.joint&&this.joint!=null&&s.speed>23&&air<.02)this.bridgeJoint(sqrt(v));
   const stream=s.z+s.time*20,offset=Math.round(stream/67)*67-stream;
   const amount=1/(1+(offset/7.8)**2);
   this.hiss.frequency.setTargetAtTime(485+890*amount+185*clamp(offset/8,-1,1),t,.062);
   this.approach.gain.setTargetAtTime(racing?.195*amount*(1-.79*ramp):0,t,.064);
   if(this.opposite)this.opposite.pan.setTargetAtTime(-.34-.51*amount,t,.1)
  }else this.approach.gain.setTargetAtTime(0,t,.13);
  this.joint=joint;
  // Match the live gearbox. Older tour states use a hysteretic automatic.
  const ends=[44,77,111,149,187,235];
  let n=this.ratio||0;
  if(s.gear>0)n=clamp(Math.round(s.gear)-1,0,5);
  else{
   while(n<5&&s.speed>ends[n])n++;
   while(n>0&&s.speed<ends[n-1]-6)n--
  }
  if(this.ratio!=null&&this.ratio!==n)this.shifted=t;
  this.ratio=n;
  const pulse=max(clamp(s.shift||0,0,1),clamp(1-(t-(this.shifted??-5))*7.5,0,1),
    this.cinema&&e<2?clamp(s.shiftKick||0,0,1):0);
  const manual=throttle||s.drive&&!s.cruise,ratio=clamp(s.speed/ends[n],0,1);
  const cruising=!!s.cruise&&!throttle;
  const dt=clamp(t-(this.prevTime??t-.016),0,.15);
  // Light throttle engages the overdrive ratio progressively. A pedal
  // press drops back into the torque band without an abrupt pitch jump.
  this.overdrive=lerp(this.overdrive??+cruising,+cruising,1-Math.exp(-dt*(cruising?3.5:8)));
  const rp=Number.isFinite(s.rpm)?(s.rpm-.09)/.91:ratio*(throttle?.96:.55);
  const rpm=clamp(max(lerp(rp,.16*ratio+.28*v,this.overdrive),throttle?.105:0)+.068*air+.036*boost,0,1.03);
  const combustion=e===0||e===1;
  const thrust=clamp(s.thrust??1,0,1);
  const load=throttle?(this.cinema&&combustion?.81+.19*thrust:1):s.braking?.04:s.cruise?.21:manual?.075:.18;
  const play=racing?shift:0;
  const on=combustion?play:0;
  const same=this.lastZone===s.land.id&&this.lastEra===e;
  const during=driving&&!radioOpen;
  const sport=this.cinema&&combustion&&during&&!reverse;
  const pressed=sport&&throttle&&!s.braking;
  if(pressed&&(!this.pedal||!same))this.pedalAt=t;
  // A loaded throttle snapping shut is distinct from a gear or boost event.
  if(sport&&same&&this.pedal&&!pressed&&t-this.pedalAt>.22&&s.speed>48&&rpm>.44
    &&!cruising&&!flying&&!this.engaged&&n===this.prevGear&&t-(this.liftAt??-1)>.57){
   this.liftAt=t;this.blowoff(t,.19+.15*v,1.08+.21*rpm,.48)
  }
  this.pedal=pressed;
  if(!same||!sport||pressed)this.liftAt=undefined;
  const release=Math.exp(-max(0,t-(this.liftAt??-10))*4.3);
  const limiter=clamp((rpm-.978)*22,0,1)*max(0,sin(t*43.2))**3;
  // In gear the road still drives the crank. On lift, change the exhaust
  // pressure more than the pitch as the engine settles into overrun.
  const firing=(57+287*rpm)*(e===0?.87:1)*(1+.004*sin(t*6.7)+.0018*sin(t*24)-.038*limiter-.026*release);
  const engaging=e<3&&(s.burst>0||boost>.24&&s.burst==null);
  if(engaging&&!this.engaged)this.engagedAt=t;
  const jet=this.cinema&&engaging&&this.hits.boost?Math.exp(-max(0,t-(this.engagedAt??0))*4.2):0;
  const unload=(1-.53*float)*(1-.69*hush);
  const drive=(manual?1:.72)*(1-.56*pulse)*(1-.39*limiter)*(1-.54*jet)*unload;
  const low=drive*(.77-.38*rpm+.087*load+(.24+.075*sin(t*57))*release);
  const high=drive*(.081+.34*rpm+.50*load+.094*boost)*(1-.32*release);
  this.space(s,t,e,active,rain,v,air,cover,harbour);
  const rich=this.cinema&&!!this.banks.intake&&combustion;
  const electric=this.cinema&&!!this.banks.maglev&&e===2;
  const pull=clamp((rpm-.07)*1.85,0,1);
  const saddle=this.cinema&&e===3&&this.hits.strides&&Number.isFinite(s.stride)&&s.gaitMode!=null;
  this.cockpit.gain.setTargetAtTime(this.cinema&&e<3?play:0,t,jet>.55?.011:.033);
  this.saddle.gain.setTargetAtTime(saddle&&driving?shift:0,t,.036);
  this.chase(s,t,e,during,boost,throttle);
  if(during&&play&&e<3){
   if(engaging&&!this.engaged){
    this.hit('boost',this.cockpit,t+.002,e===2?.9:1.05,e===2?1.21:e===0?.91:1);
   }
   if(combustion&&same&&n!==this.prevGear&&s.speed>26&&!reverse&&t>(this.nextShift??0)){
    const up=n>this.prevGear;
    this.hit('clutch',this.cockpit,t+.002,(up?.78:.57)*(cruising?.66:1),.91+.035*n+(up?0:.18),-.17);
    this.nextShift=t+.19
   }
   if(this.engaged&&!engaging&&same){
    this.blowoff(t,.47,1.14,1.35)
   }else if(rich&&same&&n>this.prevGear&&s.speed>36&&!reverse){
    this.blowoff(t,.231,1.68,.25)
   }
  }
  this.engaged=engaging;this.lastZone=s.land.id;this.prevGear=n;this.lastEra=e;
  // The close recording peaks at 199 Hz. Cross into it progressively as
  // revs climb, keeping its firing pitch in step with the exhaust mic.
  const power=this.cinema&&combustion&&this.banks.redline?clamp((rpm-.29)*2.5,0,1):0;
  this.stage('redline',max(.5,firing/199),power*drive*(.19+.62*load+.09*boost)*(1-.52*pulse),-.12*turn,t,pulse>.1||jet>.55?.014:.042);
  this.stage('intake',max(.29,firing/292),on*drive*pull*(.18+.86*load+.24*boost)*(1-.54*power),.14*turn,t,pulse>.1||jet>.55?.021:.034);
  this.stage('maglev',.68+1.23*v+.18*boost+.12*load,e===2?play*(.67+.29*load+.27*v):0,.18*turn,t,.077);
  // Both stems are pitch-stabilized. The raised exhaust band strengthens
  // under load, independently from the crank-frequency sweep upon shifting.
  this.setBand('rumble',firing/108,on*low*(rich?1-.32*pull:1),t,pulse>.12?.037:.065,jet>.55?.018:.049);
  this.setBand('exhaust',firing/158,on*high*(rich?1-.58*pull:1),t,pulse>.12?.037:.065,jet>.55?.018:.033);
  this.setBand('cyclecar',.67+.72*v+.13*load,e===4?play*(.56+.16*v+.18*load):0,t,.081,.07);
  const grounded=flying?0:1-air;
  const roadGrip=e===3?0:grounded*play,skid=clamp(drift+(s.braking&&!reverse?.28*min(1,v*2.1):0),0,1);
  // The handbrake pushes the sound across to the sliding rear tires.
  // On a clean turn only the tread and the quiet edge of the tire remain.
  const slip=this.cinema&&combustion&&this.banks.slide&&!reverse?
   clamp((skid-.11)*1.19+max(0,abs(turn)-.55)*v*.48,0,1)*min(1,s.speed/49):0;
  this.stage('slide',.79+.32*v+.07*skid+.019*sin(18*t),slip*grounded*.64,-.46*turn,t,flying?.014:.042);
  this.setBand('rubber',.78+.26*v+.015*sin(t*13),roadGrip*skid*min(1,s.speed/28)*(.51-.24*slip),t,.053,flying?.014:.052);
  if(this.wheelPan)this.wheelPan.pan.setTargetAtTime(.26*turn,t,.091);
  const contact=saddle?kick:max(kick,clamp(s.jolt||0,0,1)*.86);
  const landing=driving&&contact>.08&&!(this.kick>.08)&&t-(this.landed??-1)>.16;
  if(landing){
   this.landed=t;if(!saddle)this.impact(contact,t)
  }
  if(saddle&&during)this.ride(s,t,shift,air,landing);
  else{this.stride=undefined;this.pairUntil=0}
  this.kick=contact;
  this.radioLevel(driving?clamp(.13+.76*load+.27*boost+.15*skid,0,1):0,
   driving?max(.65*pulse,.9*jet,.48*release,hush,kick):0);
  let f=firing*.5;
  // Preserve the body of the motor on small speakers and on the first
  // frame, before the close microphone layers arrive.
  let gain=(.16+.14*load+.072*rpm)*drive;
  if(!this.banks.exhaust||!this.banks.rumble)gain*=1.61;
  if(e===3){
   gain=0;f=34;
   if(!saddle&&driving&&s.speed>1&&this.lastHoof!==beat&&air<.02)this.hoof(beat,(beat%2?.82:1)*(.52+.62*v)*shift)
  }else if(e===4){
   this.exhaust=(this.exhaust||0)+min(.07,t-(this.prevTime||t))*(5+v*6)*PI*2;
   f=33+v*52+1.1*sin(this.exhaust)+.7*sin(t*7);
   gain=(.23+v*.13+.075*load)*(1+.53*sin(this.exhaust)+.13*sin(this.exhaust*.5))*(this.banks.cyclecar?.54:1)
  }else if(e===2){
   f=73+v*175+2*sin(t*1.5)+boost*33+air*18;
   gain=.139+.023*sin(t*2.3)+v*.11+.092*load
  }
  this.throat.frequency.setTargetAtTime(f*2.08+42+boost*338,t,.075);
  const cobbles=harbour?.ear?.stones&&this.cinema?1:0;
  this.tread.frequency.setTargetAtTime(810+v*970+207*ramp+rain*552-198*cobbles,t,.22);
  const wash=this.cinema&&e<3?.087*v*v+.066*kick*kick+(s.onRamp?.058:0):0;
  const seams=cobbles*(.054+.035*sin(17.23*s.z)+.021*sin(8.31*s.z+.7));
  this.tyres.gain.setTargetAtTime(roadGrip*(.046+(nearBridge?.041:0)+.01*sin(s.z*.69)+.038*rain+.103*skid+wash+seams)*sqrt(v),t,flying?.013:this.cinema&&kick>.7?.024:.079);
  this.underlay.gain.setTargetAtTime(play*unload*(.07+.065*v+.079*load+.104*boost+.093*pulse),t,.061);
  this.lastHoof=beat;this.prevTime=t;
  for(let {o,freq} of this.parts)o.frequency.setTargetAtTime(f*freq,t,pulse>.12?.035:.062);
  this.motor.gain.setTargetAtTime(play*gain*(electric?.4:rich?.65:1),t,e===4||jet>.55?.016:.043);
  const strideAir=saddle?.143*clamp(s.effort||0,0,1)*(1+.13*sin(s.stride*2*PI)):.115*min(s.speed/170,1);
  // Closed glass softens the exterior. In the roadster a little of
  // the gust over the top rail reaches the driver's ear at speed.
  const glass=harbour?.glass??1,gust=harbour?.open?.057*sqrt(v)*(.76+.24*sin(2.89*t)):0;
  const wind=(harbour?.026+.086*harbour.wind*(.85+.15*harbour.wave):.032)+
   (stopView||s.parked?0:strideAir+gust+.106*air+.0036*abs(vy)+.115*boost)+rain*(portRain?.048:.077);
  this.filter.frequency.setTargetAtTime((408+min(s.speed/170,1)*1100+rain*(portRain?1110:1760)+air*940+boost*1650+float*1190+gust*6310)*glass,t,flying?.068:.28);
  this.breeze.gain.setTargetAtTime(active?glass*wind*(1-.79*hush):0,t,flying?.036:.16)
 },
 jump(){
 if(!this.ready)return;
 const ctx=this.ctx;
 for(let [i,hz] of [164.81,246.94,329.63,493.88,659.25].entries()){
 let t=ctx.currentTime+i*.21,o=ctx.createOscillator(),a=ctx.createGain();
 o.frequency.value=hz;o.connect(a);a.connect(this.road);a.gain.value=0;a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(.026,t+.18);a.gain.exponentialRampToValueAtTime(.00001,t+1.5);o.start(t);o.stop(t+1.56)
 }
 }
};
