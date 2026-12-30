'use strict';
// The Clock Quay promenade. The camera looks across a horizontal ground
// plane, with +x along the river and +z away from the camera. Route lengths,
// stature, hand targets and cast shadows share the same metre scale.
const QuayWalk=(()=>{
 const tau=2*PI,sq=x=>x*x,unit=x=>clamp(x,0,1);
 const smooth=x=>{const u=unit(x);return u*u*(3-2*u)};
 const between=(t,a,b,r)=>smooth((t-a)/r)*smooth((b-t)/r);
 const adult=[1.82,1.683,1.778,1.655],people=[421,796,330,1052];
 const growth=[.603,.773,.882,.959,1.032,1.105,1.164,1.222,1.285,1.332,1.389,1.45,1.516,1.579,1.637,1.689,1.732];
 function height(age,style){
  const grown=adult[style];
  if(age>=17)return grown*(1-.036*unit((age-56)/33));
  return min(grown,growth[max(0,age)]||grown)
 }
 // A narrow portrait needs several steps of distance to frame four
 // walkers. Follow their shared stride, ease off at the end of the
 // crossing and preserve the photographer's independent pan.
 const quayEye=()=>2.365*max(1,H/W);
 function familyPan(s,m){
  const h=s.history;
  if(!h||h.chapter!=='family'||!h.pair?.includes('mina')||!h.pair.includes('noe'))return 0;
  const t=Math.max(0,m.t??h.elapsed??0);
  if(t>=19)return 0;
  // The family walks for a full ten seconds on film. Track the centre
  // between the two outside walkers in metres, including the child's
  // last step. Ease the pan to rest, let them leave, then return to the
  // harbour. A hand pan takes over from the current optical centre.
  const clock=progress(t,[10,19,1]);
  const lead=-1.67+progress(clock,[.913,4.87,1.01])*.856;
  const centre=lead+(h.pair.includes('jules')?.98:.75);
  const bias=.539*H*centre/(W*quayEye());
  return -bias*(1-smooth((t-11)/8))
 }
 function camera(m){
  const width=W,height=H,horizon=height*.358;
  const f=height*1.19,eye=quayEye();
  const pan=width*(m.offset??clamp(m.scroll||0,-.43,.43));
  // The nearer pedestrians need more translation and less rotation
  // than the boats to avoid stretching figures at the edge of a pan.
  const turn=m.rail? .24*m.rail.bearing*min(.903*height,.951*width):pan;
  const sweep=m.offset==null?1:f/Math.hypot(f,turn);
  const centre=.5*width+turn*sweep,fx=f*sweep;
  const depth=y=>eye*f/(height*y-horizon);
  const shift=(pan-turn)*depth(.865)/f;
  const point=(u,v,z)=>[centre+(u+shift)*fx/z,horizon+(eye-v)*f/z,1/z];
  return {width,height,horizon,f,fx,sweep,shift,eye,centre,depth,point,ground:.5*width+pan*sweep}
 }
 // Integrate a smooth brake and departure exactly. Pausing an outing
 // never advances the stride clock while an actor stands at the rail.
 function progress(t,halt){
  if(!halt)return t;
  const [start,stop,duration]=halt;
  const integral=u=>u<0?0:u>=duration?u-duration*.5:u*u*u*(1-.5*u/duration)/(duration*duration);
  return t-integral(t-start)+integral(t-stop)
 }
 const destinations=['square','bakery','landing','garden','ferry','terrace'];
 function inspect(s,m={},streetPass=false){
  const h=s.history||{},year=h.year??2026,t=m.t??h.elapsed??s.time??0;
  const cam=camera(m),actors=[],pair=h.pair||[],today=h.people||{};
  const family=h.chapter==='family'&&pair.includes('mina')&&pair.includes('noe');
  const meeting=h.chapter==='courtship'||h.chapter==='newlyweds'||h.chapter==='garden';
  const weather=h.weather||{},rain=weather.rain||0;
  const half=clamp(.5*W/H,.45,.82)*4.25;
  function traveller(o){
   const {style,dir,x,y,distance,key,id}=o,person=id&&today[id];
   if(id&&(!person||!person.active))return;
   const age=person?person.age:o.age??29;
   const stature=height(age,style),z=streetPass?2.365*1.19/(y-.358):cam.depth(y),pixels=cam.f*stature/z;
   const foot=cam.point(x,o.lift||0,z),sx=foot[0];
   const margin=pixels*.345;
   const visible=sx>=-margin&&sx<W+margin;
   const allowance=id?.826*pixels:6;
   if(!streetPass&&(sx<-margin-allowance||sx>W+2.3*pixels+allowance))return;
   actors.push({...o,id:id||null,age,stature,z,pixels,sx,foot:foot[1],distance,key,
    grey:person?.appearance?.grey||0,
    child:unit((16-age)/14),visible})
  }
  function outing(dir,at,near,count,seed,story=false){
   const elapsed=t-at;
   if(!streetPass&&abs(elapsed)>18)return;
   const first=at===0,group=story&&family,present=story&&(family||meeting);
   const v=group?.856:present&&year>=2054?.84:1.048+.182*rand(seed+6);
   const halt=group?[.913,4.87,1.01]:null,distance=progress(elapsed,halt)*v;
   const waiting=halt?between(elapsed,.913,5.88,1.01):0;
   const lead=present?-1.67:first?-half*(dir===1?.788:.624):0;
   const base=dir*(lead+distance),from=dir===1?'square':'ferry';
   const destination=dir===1?(first?'landing':destinations[1+(seed%5)]):first?'terrace':'bakery';
   const y0=near?.916:.835;
   for(let i=0;i<count;i++){
    const style=first?dir===1?i:i+2:(seed+i)%4;
    const id=present?(i?'mina':'noe'):null;
    const kid=group?(i?'jules':'lou'):null;
    const age=kid&&pair.includes(kid)&&today[kid]?.active?today[kid].age:-1;
    const carried=age>=0&&age<2,joining=age>=2;
    const gap=group?1.417:first?.732:.851;
    const x=base+dir*(first&&dir===-1?-1:1)*i*gap;
    const rank=near?1:-1;
    const y=y0-(i*.021)*rank;
    const key=first?people[style]:people[style]+seed*31;
    // A very small child walks in a little closer. Both shoulders have
    // to be within reach of the clasp even during opposing strides.
    const childGap=carried?.217:.494+.099*smooth((age-2)/2)+.092*unit((age-4)/10);
    const hold=age>=2&&age<=11;
    const parent={id,style,dir,x,y,distance,key,destination,from,waiting,
     story:present,family:group,carrying:carried,childId:hold||carried?kid:null,group:seed,variant:first?0:seed%5};
    traveller(parent);
    if(group&&(carried||joining)){
     const style=i||carried?0:1,key=i?817:935;
     const wave=age>=2&&age<=10&&i===0?between(elapsed,1.61,4.86,.51):0;
     traveller({id:kid,style,key,dir,x:x+childGap,y:y+(carried?.014:.017),
      lift:carried?1.384-.735*height(age,style)+.052*(1-i):0,distance,from,destination,waiting,carried,wave,
      family:true,parentId:hold||carried?id:null,group:seed,variant:i?3:2})
    }
   }
  }
  outing(1,0,true,2,0,true);
  if(streetPass)return {t,year,actors,weather,season:h.season||'summer',family};
  if(!family)outing(-1,0,false,2,1);
  // These are crossings between addresses, each with its own start, group,
  // clothing and pace. Secondary walkers approach the ferry from the far lane.
  const block=floor(t/12);
  for(let n=max(1,block-1);n<=block+2;n++){
   const seed=n*41+5;
   for(let j=0;j<2;j++){
    if(family&&n===1&&!j)continue;
    if((rain>.53||h.season==='winter')&&j&&rand(seed)<.58)continue;
    const at=12*n-5.44+4.5*j+rand(seed+j)*3.1;
    outing(j?-1:1,at,!j,rand(seed+j+19)<.49?1:2,seed+j)
   }
  }
  return {t,year,actors,weather,season:h.season||'summer',pier:h.objects?h.objects.pier?.state||'bank':'stone',family}
 }
 // Intersect camera rays with the coping, the vertical face, then the
 // pavement. Stone joints have constant widths in world space, including
 // during a pan. Only the colour layer is cached, never people or shadows.
 let pavement;
 const grain=k=>{
  k=Math.imul(k^(k>>>16),0x45d9f3b);
  return ((k^k>>>15)&65535)/65536
 };
 function quaySurface(cam,scene,panel=0){
  const {eye,f,horizon}=cam,{pier,season}=scene;
  const key=[W,H,pier,season].join('/');
  if(pavement?.key!==key)pavement={key,tiles:new Map()};
  if(pavement.tiles.has(panel))return pavement.tiles.get(panel);
  const width=Math.ceil(W*1.94)+4,top=floor(H*.635);
  const wall=H*.753,lift=.225,back=f*(eye-lift)/(wall-horizon),front=back-.227;
  const lip=horizon+(eye-lift)*f/front,toe=horizon+eye*f/front;
  const bare=pier==='bank',old=pier==='timber'||bare,future=pier==='raised walk',winter=season==='winter';
  const scale=min(1,1740/W),w=Math.ceil(width*scale),h=Math.ceil((H-top)*scale);
  // Follow can take the camera past either end of the original view.
  // Continue the same ground plane on demand. The overlap stays opaque
  // even when the panel is resampled at an oblique angle.
  const span=(w-4)/scale,left=width*.5-panel*span;
  const tile=buf(w,h,(c)=>{
   const data=c.createImageData(w,h),p=new Uint32Array(data.data.buffer);
   for(let j=max(0,floor((wall-top-1)*scale));j<h;j++){
    const y=j/scale+top,side=y>=lip&&y<toe,cap=y<lip;
    const z=side?front:f*(eye-(cap?lift:0))/(y-horizon);
    const step=z/f,stones=cap||side,dz=cap?.227:side?lift:old?.181:.352;
    const v=cap?back-z:side?(y-lip)*step:front-z;
    const u=fract(v/dz),row=stones?0:floor(v/dz);
    const across=stones?1.283:old?2.51:.64+.069*grain(row+211);
    const fade=side?1-.18*u:cap?1.12:1;
    const dappleEdge=sin(31*z)*.134+sin(50*z)*.069+sin(z*8.3)*.344;
    const line=(u<.5?u:1-u)*dz,sideShade=.882+.146*grain(row*391+832);
    for(let i=0,k=j*w;i<w;i++,k++){
     const x=(i/scale-left)*step,ax=x/across+row*.467+.217;
     const section=floor(ax),uv=ax-section;
     const col=i+panel*(w-4);
     const n=grain(k+panel*(w-4)),r=grain(section+row*73+143);
     const pitting=grain((col>>1)+1379*(j>>1));
     const a=abs(uv-.5),seam=min((.5-a)*across,line);
     const grout=seam+.0035*(pitting-.5);
     const ridge=bare?.941:grout<.0022?.55:grout<.0061?.739:
      grout<.0091?(u>.6||uv<.15?1.17:.936):1;
     const wear=stones?.6+.43*u:1;
     const sparkle=(n-.5)*(side?64:44)+(pitting-.5)*(side?51:22);
     const mineral=grain((col>>3)+(j>>2)*743)-.5;
     const edge=y>toe?1-.127*max(0,1-(y-toe)/(H*.016)):1;
     const chip=pitting>.944&&n>.46&&side?.81:1;
     const cover=clamp(-x*.41-.409+dappleEdge,0,.76);
     const shade=fade*edge*ridge*chip*(.917+.161*r)*sideShade*(1-cover*(.194+.261*mineral));
     const variation=sparkle*wear+mineral*(side?32:14);
     const timber=bare?33*mineral:old?14*sin(65*u+sin(8*x)+4*r):0;
     const r0=old?side?112:168:side?151:future?162:194;
     const g0=old?side?74:112:side?119:future?153:153;
     const b0=old?side?48:77:side?95:future?149:126;
     const frost=winter&&cap?.74:winter&&!side&&v<.16?.57*max(0,1-v/.16):0;
     const value=variation+timber;
     const red=lerp(r0*shade+value,231+n*15,frost);
     const green=lerp(g0*shade+value,237+n*15,frost);
     const blue=lerp(b0*shade+value,246+n*8,frost);
     p[k]=0xff000000|(clamp(red,0,255)|0)|(clamp(green,0,255)<<8)|(clamp(blue,0,255)<<16)
    }
   }
   c.putImageData(data,0,0);c.scale(scale,scale);c.translate(left,-top);
   const start=floor(-left*front/f/1.283)-1,end=Math.ceil((width-left)*front/f/1.283)+1;
   for(let i=start;i<=end;i++){
    const x=i*1.283-.274;
    const x0=x*f/front;
    // Salt deposits, chips and occasional plants in the expansion gaps.
    if(!old)for(let j=0;j<14;j++){
     const s=rand(i*31+j*1.1),x=x0+f/front*(s-.5)*.218;
     const y=toe+rand(i*61+j*7.3)*.023*f/front;
     if(s<.21){
      const height=(.022+rand(j+13)*.045)*f/front;
      stroke(c,[x,y,x-height*.29,y-height],s<.1?'#43501f':'#656229',max(.74,.0012*H));
      circle(c,x-height*.29,y-height,max(.73,.00153*H),'#d9ac3d')
     }else circle(c,x,y,.00152*H,'#6750338e')
    }
   }
   if(bare)return;
   const pitch=2.565,postZ=front+.111;
   for(let n=floor(-left*postZ/f/pitch)-1;n<=(width-left)*postZ/f/pitch+1;n++){
    const u=(n*pitch-.382)*f/postZ,y=horizon+(eye-lift)*f/postZ;
    bollard(c,u,y,f/postZ,old,winter)
   }
  });
  const entry={tile,width:w/scale,height:h/scale,left,top,span};
  pavement.tiles.set(panel,entry);
  return entry
 }
 function bollard(c,x,y,k,timber,winter){
  // Turned cast iron with an elliptical rim, four foot bolts and lit
  // bronze wear on the rounded lip. Light enters from the upper right.
  c.save();c.translate(x,y);c.scale(k,k);
  const ring=(y,rx,ry,col)=>{
   c.fillStyle=col;c.beginPath();c.ellipse(0,y,rx,ry,0,0,tau);c.fill()
  };
  poly(c,[-.137,.011,-.32,.026,-.183,-.013,.026,-.026,.118,.021],'#392b32aa');
  ring(.005,.156,.026,'#301f19a4');
  const metal=gradient(c,-.125,0,.133,0,'#392b25','#161827','#23212b','#55433a','#b88556','#48352c');
  const timberTone=gradient(c,-.112,0,.119,0,'#503125','#382823','#7e5236','#ba8850');
  const mat=timber?timberTone:metal;
  ring(-.008,.148,.033,mat);ring(-.019,.137,.026,'#554437');
  poly(c,[-.128,-.014,-.107,-.043,-.088,-.187,-.109,-.207,.109,-.207,.089,-.184,
    .105,-.052,.129,-.014,.06,.001,-.067,.001],mat);
  ring(-.199,.121,.025,'#241d21');
  c.fillStyle=mat;c.fillRect(-.122,-.224,.244,.029);
  ring(-.223,.122,.033,mat);
  ring(-.23,.116,.027,winter?'#e2eced':timber?'#ae8560':'#47413f');
  stroke(c,[.037,-.252,.085,-.247,.113,-.233],'#f7ce98',.007);
  stroke(c,[.095,-.179,.103,-.067,.113,-.029],'#dfa765',.0048);
  for(const i of [-1,1]){
   circle(c,i*.105,-.009,.012,'#231c1d');
   circle(c,i*.105,-.014,.008,'#927957')
  }
  if(timber)for(let i=0;i<3;i++)ring(-.071-.014*i,.103,.019,i%2?'#6c4d30':'#b89163');
  c.restore()
 }
 // A family holds a common pace. Each child has a shorter stride, a
 // different step frequency and a changing head-to-limb ratio. The youngest
 // travel in their parent's arms with knees bent and no floor contacts.
 const gain=(tone,a,b,c)=>[tone[0]*a,tone[1]*b,tone[2]*c];
 // During the halt, constrain the pelvis to the two planted ankles. One
 // knee softens as the other takes weight. Keep both leg lengths fixed.
 function shiftWeight(g,settle,t,key){
  const shift=(.009+.01*sin(1.79*t+.67*key))*settle;
  const drop=settle*(.0036+.0013*sin(2.12*t+key));
  g.hips-=drop;
  g.sway+=shift;g.chestX+=.84*shift;g.headX+=.61*shift;
  g.chestY-=drop*.84;g.headY-=drop*.78;
  for(const l of g.legs){
   l.hipX=g.sway+.054*l.sign;l.hipY=g.hips+l.sign*g.roll;
   const dx=l.x-l.hipX,dy=l.y-l.hipY,dz=l.z-l.hipF;
   const d2=dx*dx+dy*dy+dz*dz,along=(sq(.246)-sq(.241)+d2)/(2*d2);
   const guide=.17*l.toe+.032*l.sign,lat=sin(guide),front=cos(guide);
   const axis=dx*lat+dz*front;
   const bend=sqrt(max(0,(sq(.246)-along*along*d2)/(1-axis*axis/d2)));
   const u=along-bend*axis/d2;
   l.kneeX=l.hipX+dx*u+bend*lat;
   l.kneeY=l.hipY+dy*u;
   l.kneeF=l.hipF+dz*u+bend*front
  }
 }
 // The family notices the river, Lou greets it, then the children turn
 // back, at different times, to catch a parent's response. Keep the eyes
 // slightly ahead of the neck, and let the shoulders follow the look.
 function expression(a,t){
  const {key,id,child,waiting,carried}=a;
  const parent=!!a.childId,mina=id==='mina',lou=id==='lou';
  const glance=between(t,mina?1.08:1.46,mina?4.61:5.18,.64);
  const reply=between(t,lou?3.27:1.02,lou?5.71:3.95,1.076);
  const interest=between(t,lou?1.24:3.23,lou?4.32:5.06,.87);
  const look=waiting*(.77+.18*glance+.043*sin(t*2.14+key));
  const smile=parent?.12+.8*glance:child?.21+.68*interest+.35*reply:
   .13+.38*between(t,.25+rand(key),2.64+rand(key),.71);
  const nod=parent?((a.carrying?.373:.507)+.074*sin(t*3.61+key))*look:
   child?-(.159+.332*reply)*look:-.026;
  const pair=a.story&&!a.family;
  const yaw=parent?(.398+.125*glance)*look:child?
   (carried?.61+.42*reply:.12+2.018*reply+(lou?.84:-.28)*interest)*look:
   .088*sin(t*1.32+key)+(pair?mina?1.54:.22:.313*(a.style%2?1:-1))*between(t,mina?.28:.46,mina?2.66:2.84,.84);
  const focus=parent?glance:child?reply:0;
  return {smile:unit(smile),pitch:nod,yaw,look,
   gaze:child?between(t,lou?3.17:.95,lou?5.5:3.74,.746)-.44*interest:.53*focus,
   tilt:(parent?(mina?.089:-.066):child?-.111:.046)*focus}
 }
 // Free arms are pendulums with independently lagged wrists. A turning
 // chest moves the shoulder sockets, including the start of each reach.
 function carriage(g,a,t){
  const {key,child,waiting,carried}=a;
  const speed=(carried?0:a.childId?.564:a.family?.74:1)*(1-.94*waiting);
  const width=a.style%2?.1:.108;
  const swing=(.88+.218*rand(key+6))*speed;
  const c=cos(g.chestTurn),s=sin(g.chestTurn);
  for(const l of g.legs){
   const d=l.sign,phase=tau*l.p;
   l.armX=g.chestX+d*width*c;l.armZ=g.chestZ-d*width*s;
   l.armY=g.chestY-.89*d*g.roll;
   const trail=-cos(phase-.185),lead=-cos(phase-.47);
   const idle=.026*sin(2.36*t+key+d)*waiting;
   const arm=carried?.116+.163*sin(t*2.63+d):-.125+.306*swing*trail+idle;
   const bend=carried?1.013+.125*sin(3.41*t+key+d):
    .225+.056*rand(key+3*d)+.077*child+swing*(.083*lead+.035)+idle;
   const elbow=arm+bend;
   const off=d*(.025+.004*trail*speed),wrist=d*(.004-.016*lead*speed);
   const u=sqrt(sq(.177)-sq(off)),v=sqrt(sq(.153)-sq(wrist));
   const elbowF=u*sin(arm),wristF=v*sin(elbow);
   l.ex=l.armX+off*c+elbowF*s;l.ez=l.armZ+elbowF*c-off*s;
   l.ey=l.armY-u*cos(arm);
   l.wx=l.ex+wrist*c+wristF*s;l.wz=l.ez+wristF*c-wrist*s;
   l.wy=l.ey-v*cos(elbow);l.curl=.014+.027*sin(elbow)
  }
 }
 function prepare(a,state,cam){
  const {stature:h,key,style,child,waiting,dir}=a,t=state.t;
  const dated=state.year<1946,cold=state.season==='winter'||state.weather.rain>.54;
  const bank=dated?1:0;
  let outfit=StreetCast.waterfront(style);
  const coat=cold&&a.id;
  if(coat)outfit={id:8};
  else if((dated||cold)&&images[StreetCast.banks[bank]]){
   const id=dated?[13,12,13,12][style]:[8,9,10,11][style];
   outfit={id,im:images[StreetCast.banks[bank]],y:(id%12)*202}
  }
  const entry=(a.group<2&&!a.story?[.493,.526,.032,.329][style]:0);
  let distance=a.carried?.015:a.distance+style*.172+entry*.729*h,settle=0;
  if(a.family&&!a.carried){
   const stop=progress(3,[.913,4.87,1.01])*.856;
   const stance=StreetCast.gait(stop,h,key);
   const balance=.224+.027*rand(key+2);
   distance=a.distance+(balance-stance.phase)*h*stance.stride;
   settle=smooth(1-abs(a.distance-stop)/(.071*h))
  }
  const g=StreetCast.gait(distance,h,key);
  if(settle>0){
   // Finish the last swing under the hips. The support foot remains
   // planted as the other foot lands and takes weight during the pause.
   const other=StreetCast.gait(distance+(.562+.025*rand(key))*h*g.stride,h,key).legs[1],foot=g.legs[1];
   for(const k of ['x','y','z','toe','tilt','clearance','heelX','heelY','heelZ','toeX','toeY','toeZ','contactX','contactZ','rocker'])
    foot[k]=lerp(foot[k],other[k],settle);
   foot.flat=cos(foot.tilt);foot.rise=sin(foot.tilt);
   foot.planted=settle===1||foot.planted;
   shiftWeight(g,settle,t,key)
  }
  const mood=expression(a,t),{look,yaw}=mood,adult=a.childId!=null;
  const awake=.004*sin(t*2.87+key);
  const tone=[1.06,1.004,.952],variant=a.variant;
  const pose=g.quay={...mood,noBag:child>0||adult,child,settle,carried:a.carried,
   bareFace:a.family||a.story||cold,wind:state.weather.wind??.34};
  if(cold&&outfit.id<24)pose.outfit=outfit.id;
  if(a.id==='lou'||a.id==='jules'){
   const lou=a.id==='lou';
   pose.head=lou?4:2;
   pose.outing=lou?a.carried?'baby':'lou':'jules';
   g.headY=lerp(g.headY,g.chestY-.018,.86*child);
   g.headZ-=.009*child
  }else if(variant){
   const dyes=[[1,1,1],[.773,.849,.81],[1.02,1.12,.8],[.91,.731,.744],[.689,.77,.956]];
   pose.jacket=gain(tone,...dyes[variant]);
   pose.lower=gain(tone,...dyes[(variant+1)%5])
  }
  // A garment is seasonal. A head belongs to the same person for life.
  // Grey comes from the calendar, not a replacement visitor when they turn 53.
  if(a.story&&(a.id==='mina'||a.id==='noe')){
   pose.identity=a.id;pose.head=a.id==='mina'?25:24;pose.silver=a.grey;
   pose.maturity=smooth((a.age-36)/34);
   pose.pitch+=.081*pose.maturity;
   // Bring the skull onto the spine. The nod should follow the child,
   // without stretching the throat forward during the weight transfer.
   g.headZ-=.009;g.headY=lerp(g.headY,g.chestY-.005,.62)
  }else if(a.age>=53){
   pose.head=style===0?17:23;
   pose.pitch=.065+.002*(a.age-53)
  }
  if(coat){
   pose.coat=a.id
  }
  if(waiting){
   g.chestY+=awake*waiting;g.headY+=awake*waiting;
  }
  g.chestTurn+=yaw*(child?.293:.28);
  carriage(g,a,t);
  if(a.carried)for(const l of g.legs){
   const d=l.sign,kick=.089*sin(3.41*t+2*d+key)+.083*sin(5.08*t+d);
   l.kneeX=.068*d;l.x=.083*d;
   l.kneeF=.186+.013*d;l.kneeY=.38+.016*d;
   l.y=l.kneeY-.234*cos(kick-.19);l.z=l.kneeF+.234*sin(kick-.19);
   l.toe=.16*d;l.tilt=-.35+kick;l.rise=sin(l.tilt);l.flat=cos(l.tilt);
   l.planted=false
  }
  // Bend from the lower back, with a smaller nod on the neck joint.
  // Keep the wheel of the ankle and the heel/toe contacts in world metres.
  const bend=a.carried?-.135:a.carrying?-.051:adult?.116*look:child?-.051*look:0;
  const side=.133*child,young=child*child,round=.076*young+(a.carried?.181:0);
  const growth=.034*young+(a.carried?.032:0);
  const toWorld=(x,y,z)=>{
   const high=max(0,(y-.768)*4.31),upper=max(0,y-.492);
   const head=child*smooth((y-.764)/.13);
   const limb=smooth((y-.132)/.251);
   const reach=1+side*limb+head*(.235+round)+.034*smooth((y-.801)/.071);
   const level=y-.089*child*(y-high)-upper*bend*.19+
    growth*(smooth((y-.817)/.18)-smooth((y-.402)/.405));
   const vx=x*reach+upper*bend*.326;
   const vz=z*(1+.055*child*limb)+head*(.253+round)*(z-.038)+upper*bend+.048*smooth((y-.798)/.062)*(z-.038);
   return [a.x+dir*h*vz+(a.rockX||0),(a.lift||0)+h*level+(a.rockY||0),a.z-dir*h*vx+(a.rockZ||0)]
  };
  const project=(x,y,z)=>{
   const p=toWorld(x,y,z);return cam.point(p[0],p[1],p[2])
  };
  const u=dir>0?.34:-.34,v=dir>0?.925:-.925;
  return {a,g,outfit,toWorld,project,light:{u,v,tone},arms:[]}
 }
 const add=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const length=a=>Math.hypot(...a);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const norm=a=>{const k=1/max(1e-7,length(a));return [a[0]*k,a[1]*k,a[2]*k]};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const socket=(actor,side)=>{
  const l=actor.g.legs[side>0?1:0];
  return actor.toWorld(l.armX,l.armY,l.armZ)
 };
 function positionArm(actor,side,target,support=false){
  const {g,toWorld,a}=actor,leg=g.legs[side>0?1:0],h=a.stature;
  const shoulder=toWorld(leg.armX,leg.armY,leg.armZ);
  const delta=sub(target,shoulder),d=length(delta),axis=norm(delta);
  const upper=.176*h,lower=.207*h;
  const bias=support?[-.56,-1,-.61*side]:[-.67,-1,-.44*side];
  const guide=norm(add(bias,axis,-dot(axis,bias)));
  const axial=clamp((sq(d)+sq(upper)-sq(lower))/(2*max(.016,d)),.03,upper);
  const radius=sqrt(max(0,sq(upper)-sq(axial)));
  const elbow=add(add(shoulder,axis,axial),guide,radius);
  const wrist=add(target,norm(sub(elbow,target)),.048*h);
  actor.arms.push({shoulder,elbow,wrist,target,side,wave:false,support});
  leg.reach=true
 }
 // A common point inside both reach spheres. Project the preferred hand
 // position onto a disc perpendicular to the line between the shoulders.
 // Leave a little flex at each elbow on the longest opposing strides.
 function clasp(parent,child,t){
  const a=socket(parent,1),b=socket(child,-1),axis=norm(sub(b,a)),d=length(sub(b,a));
  const adult=.378*parent.a.stature,kid=.378*child.a.stature;
  const sway=sin(t*4.1+.31*child.a.key);
  const wish=[lerp(parent.a.x,child.a.x,.581)+.017*sway,
   clamp(.741*child.a.stature,.891,1.093)+.012*sin(t*3.72+child.a.key),
   lerp(a[2],b[2],.54)-.017];
  const offset=sub(wish,a),axial=dot(axis,offset);
  const u=clamp(axial,d-kid,adult);
  const radius=sqrt(max(0,min(sq(adult)-sq(u),sq(kid)-sq(d-u))));
  const side=add(offset,axis,-axial);
  return add(add(a,axis,u),side,min(1,radius/max(.00001,length(side))))
 }
 // Swing up on an arc from the existing arm pose. Interpolating the
 // target and elbow separately collapses the forearm midway up the arc.
 function waveAtRiver(child,t){
  const {a,g,toWorld}=child,h=a.stature,amp=a.wave,l=g.legs[1];
  const shoulder=socket(child,1),arm=toWorld(l.ex,l.ey,l.ez),w=toWorld(l.wx,l.wy,l.wz);
  const pulse=sin(7.61*t+.35*sin(2.89*t));
  function arc(from,to,angle,depth){
   const direction=norm(sub(to,from));
   const phi=lerp(Math.atan2(direction[0],-direction[1]),angle,amp);
   const d=lerp(direction[2],depth,amp),r=sqrt(1-d*d);
   return [r*sin(phi),-r*cos(phi),d]
  }
  const upper=arc(shoulder,arm,1.273+.069*sin(4.04*t),-.294);
  const lower=arc(arm,w,2.739+.415*pulse,-.094+.093*cos(t*4.87));
  const elbow=add(shoulder,upper,.176*h),wrist=add(elbow,lower,.159*h);
  const target=add(wrist,lower,.048*h);
  child.arms.push({shoulder,elbow,wrist,target,side:1,wave:true});
  l.reach=true
 }
 function pairUp(list,state){
  for(const child of list){
   const {a}=child;
   if(!a.parentId)continue;
   const parent=list.find(p=>p.a.id===a.parentId);
   if(!parent)continue;
   if(a.carried){
    // Follow the carrier's weight transfer. One forearm cradles both
    // thighs, the other wraps across the baby's waist.
    const torso=parent.toWorld(parent.g.chestX,.664+parent.g.lift,parent.g.chestZ);
    a.rockX=torso[0]-parent.a.x-.023;
    a.rockY=torso[1]-.664*parent.a.stature;
    a.rockZ=torso[2]-parent.a.z;
    positionArm(parent,-1,child.toWorld(.043,.405,.103),true);
    positionArm(parent,1,child.toWorld(.103,.591,.044),true)
   }else{
    const grip=clasp(parent,child,state.t);
    positionArm(parent,1,grip);positionArm(child,-1,grip);
    if(a.wave>.0001)waveAtRiver(child,state.t)
   }
  }
 }
 // Extend the standard skeleton with the two-bone reach to a single grip.
 // Rings are perpendicular to each bone, including when the hand is raised.
 // The crew's narrow handle is measured in millimetres. Its axis
 // follows the turning case. Lay four knuckles along it, wrap the pads
 // under the grip and close the thumb from the opposite side.
 function handlePose(target,side,bail){
  const {height,along:[u,,v],amount}=bail,mm=.001/height;
  const curl=smooth((amount-.69)/.3),open=1-curl;
  const at=(d,x,y)=>[target[0]+(d*u+x*v*side)*mm,target[1]+y*mm,
   target[2]+(d*v-x*u*side)*mm];
  const fingers=[];
  for(let j=0;j<4;j++){
   const d=(j-1.5)*18.4,k=[4,1,0,2][j];
   // The last joint stays just off the case even during release.
   fingers.push([at(d*.9,5,26-k),at(d,19+open*5,10),
    at(d,17+open*11,-6+k*.35),at(d,4+k+open*23,-16.8-open*9)])
  }
  return {blend:smooth((amount-.035)/.85),palm:at(-3,0,25),
   thumb:[at(-18,-9,20),at(2,-21,9),at(16,-15-open*11,-8)],fingers}
 }
 function reaching(actor,point,triangle){
  const {a,outfit}=actor,profile=StreetCast.profile(outfit.id,actor.g.quay),h=a.stature;
  function bone(p,q,r,b,base,sleeve=false,palm=false,cuff=false){
   const axis=norm(sub(q,p)),u=norm(cross(axis,abs(axis[2])<.91?[0,0,1]:[0,1,0]));
   const v=cross(axis,u);
   const ends=max(.0001,length(sub(q,p))),s=r*h/ends,e=b*h/ends;
   const texture=!palm&&!cuff&&r>.012?StreetCast.armFabric(sleeve,a.pixels>511):null;
   const count=r<.011?5:8;
   // Overlapping rounded caps keep the shoulder, wrist and palm continuous
   // through the full reach. The sleeve has a separate turned-back cuff.
   const rings=cuff?[[0,r,.694],[.18,b,1.083],[.832,b,1.174],[1,r,.786]]:
    r<.011?[[0,r,1],[1,b,.906]]:palm?
    [[-.18,r*.63,.792],[.052,r,.952],[.51,b*1.031,1.06],[.853,b,.995],[1,b*.787,.852],[1.09,.003,.819]]:
    sleeve?[[-.56*s,.11*r,.846],[-.33*s,.71*r,.974],[.058,r,1.08],
    [.58,(r+b)*.493,.987],[.81,b,.917],[.862,b*1.092,1.077],[.976,b*1.04,1.122],[1,b*.89,.744],[1+.22*e,b*.31,.72]]:
    [[-.77*s,.11*r,.85],[-.53*s,.76*r,.966],[0,r,1.024],
     [.475,(r+b)*.53,1.017],[1,b,.946],[1+.56*e,b*.73,.948],[1+.78*e,.09*b,.84]];
   let prev;
   for(const [along,radius,l] of rings){
    const centre=add(p,axis,along*ends),ring=[];
    for(let i=0;i<count;i++){
     const angle=i*tau/count,cosine=cos(angle);
     const n=add([u[0]*cosine,u[1]*cosine,u[2]*cosine],v,sin(angle)*(palm?.603:1));
     const xyz=add(centre,n,radius*h);
     const direct=n[0]*actor.light.v-n[2]*actor.light.u;
     const rim=max(0,direct)*(1-abs(n[2]));
     const proj=point(...xyz),k=l*(.847+.24*direct+.144*n[1]+.107*rim*rim);
     const m=texture?k/178:k;
     ring.push([proj[0],proj[1],proj[2],m*base[0]*1.052,m*base[1],m*base[2]*.976,
      texture?(1-abs(i/4-1))*proj[2]:0,texture?unit(along)*proj[2]:0])
    }
    if(prev)for(let i=0;i<count;i++){
     const k=(i+1)%count;
     const A=prev[i],B=prev[k],C=ring[i],D=ring[k];
     if((B[0]-A[0])*(C[1]-A[1])>(B[1]-A[1])*(C[0]-A[0]))triangle(A,B,C,texture);
     if((B[0]-C[0])*(D[1]-C[1])>(B[1]-C[1])*(D[0]-C[0]))triangle(C,B,D,texture)
    }
    prev=ring
   }
  }
  // On close hands use one continuous skin over the phalanges. Transport
  // the section from the previous joint so the crease and the nail stay
  // on the same side through a curl. Sizes are fractions of stature.
  function digit(points,widths,base,back){
   const count=6,last=points.length-1;
   let prev,u;
   for(let j=0;j<=last+1;j++){
    const k=min(j,last),p=points[k];
    const a=k?norm(sub(p,points[k-1])):null;
    const b=k<last?norm(sub(points[k+1],p)):null;
    const axis=a&&b?norm(add(a,b,1)):b||a;
    const cap=j>last,r=widths[k]*h,ring=[];
    const centre=cap?add(p,axis,.54*r):p;
    const normal=u||back;
    let tangent=cross(axis,normal);
    if(length(tangent)<.012)tangent=cross(axis,abs(axis[1])>.85?[1,0,0]:[0,1,0]);
    const v=norm(tangent);
    u=cross(v,axis);
    for(let i=0;i<count;i++){
     const angle=i*tau/count,cosine=cos(angle);
     const n=add([u[0]*cosine,u[1]*cosine,u[2]*cosine],v,sin(angle));
     const xyz=add(centre,n,cap?r*.092:r*(.922+.078*sq(cosine)));
     const L=(.898+.17*(n[0]*actor.light.v-n[2]*actor.light.u)+.135*n[1])*
      (cap?.878:j===0?.88:j===last-1?.926:1);
     const nail=j===last&&cosine>.47?.23:0;
     const q=point(...xyz);
     ring.push([q[0],q[1],q[2],L*(base[0]+(246-base[0])*nail),L*(base[1]+(198-base[1])*nail),
      L*(base[2]+(171-base[2])*nail),0,0])
    }
    if(prev)for(let i=0;i<count;i++){
     const n=(i+1)%count,A=prev[i],B=prev[n],C=ring[i],D=ring[n];
     if((B[0]-A[0])*(C[1]-A[1])>(B[1]-A[1])*(C[0]-A[0]))triangle(A,B,C);
     if((B[0]-C[0])*(D[1]-C[1])>(B[1]-C[1])*(D[0]-C[0]))triangle(C,B,D)
    }
    prev=ring
   }
  }
  const closeHands=actor.g.quay.sailor&&a.pixels>187;
  for(const {shoulder,elbow,wrist,target,wave,side,support,bail} of actor.arms){
   const skin=profile.skin;
   const sleeve=profile.bare?null:profile.coat.map((value,i)=>value*(actor.g.quay.jacket?.[i]||1));
   if(profile.bare)bone(shoulder,elbow,.028,.022,skin);
   else bone(shoulder,elbow,.041,.031,sleeve,true);
   if(sleeve&&!profile.sleeves)bone(elbow,wrist,.031,.019,sleeve,true);
   else bone(elbow,wrist,.023,.014,skin);
   const grip=bail&&handlePose(target,side,bail);
   const place=(orig,p)=>orig.map((v,i)=>v+(p[i]-v)*grip.blend);
   const pad=grip?place(target,grip.palm):target;
   bone(wrist,pad,.015,wave?.021:.019,skin,false,true);
   // The same wrist carries the same accessory, even when holding
   // a child's hand. Face it along the forearm, clear of the palm.
   const parent=actor.g.quay.identity;
   if(parent&&!actor.g.quay.coat&&a.pixels>174&&side===(parent==='mina'?1:-1)){
    const brass=parent==='mina',axis=norm(sub(elbow,wrist));
    bone(add(wrist,axis,.006*h),add(wrist,axis,h*(brass?.011:.019)),
     .0156,.0177,brass?[199,151,77]:[53,44,38],false,false,true)
   }
   // Four tapered fingers, opposed thumb and warm edges at the grip.
   const axis=norm(sub(target,wrist)),fan=norm(cross(axis,[0,0,1]));
   const curled=norm(cross(fan,axis));
   for(let j=0;j<4;j++){
    const w=(j-1.5)*(wave?.0096:.00866),taper=1-.087*sq(j-1);
    const d=(wave?.042:support?.032:.022)*taper;
    const base=add(add(target,fan,w*h),axis,-.005*h);
    const raised=add(add(base,axis,.64*d*h),fan,w*h*(wave?.479:.046));
    const joint=wave||support?raised:add(raised,curled,.004*side*h);
    const end=add(joint,axis,(wave||support?.411:-.117)*d*h);
    const tip=wave?add(end,fan,w*h*.469):add(end,curled,-.014*side*h);
    const r=.0052*(.821+.179*taper);
    if(grip&&grip.blend>0){
     const f=grip.fingers[j],C=place(base,f[0]),D=place(joint,f[1]);
     const E=place(add(joint,sub(tip,joint),.56),f[2]),F=place(tip,f[3]);
     const mid=add(wrist,sub(pad,wrist),.525);
     if(closeHands)digit([mid,C,D,E,F],[.0094,.00645,r*1.033,r*.962,.00406],skin,[0,1,0]);
     else{
      bone(mid,C,.0094,.0066,skin);
      bone(C,D,r*1.132,r,skin);
      bone(D,E,r*1.036,r*.93,skin);
      bone(E,F,r*.953,.00388,skin)
     }
    }else if(closeHands){
     digit([add(wrist,sub(pad,wrist),.67),base,joint,tip],[.0083,r*1.064,r,.00398],skin,[side,0,0])
    }else{
     bone(base,joint,r*1.082,r,skin);
     bone(joint,tip,r,.00341,skin)
    }
   }
   const thumb=add(add(wrist,axis,.017*h),fan,-.011*h);
   const thumbTip=wave?add(target,fan,-.038*h):add(add(target,fan,-.016*h),curled,.017*side*h);
   const knuckle=add(add(thumb,axis,.018*h),fan,(wave?-.011:-.008)*h);
   if(grip){
    const [p,q,r]=grip.thumb;
    const bend=place(knuckle,q);
    if(closeHands)digit([place(thumb,p),bend,place(thumbTip,r)],[.0093,.0074,.00538],skin,[0,1,0]);
    else{
     bone(place(thumb,p),bend,.0091,.0073,skin);
     bone(bend,place(thumbTip,r),.0073,.0051,skin)
    }
   }else{
    bone(thumb,knuckle,.0089,.0073,skin);
    bone(knuckle,thumbTip,.0073,.0049,skin)
   }
  }
 }
 let buffer;
 function layer(cam){
  // Keep supersampling for the silhouettes at small sizes. The shadow
  // target occupies the lower strip of the same transparent buffer.
  const detail=typeof Marina==='undefined'?1:Marina.quality??1;
  const scale=renderScale(W,H,Night.budget,detail);
  const w=Math.ceil(W*scale),top=H*.34,start=H*.781;
  const rows=Math.ceil((H-top)*scale),tail=Math.ceil((H-start)*scale*.63);
  const h=rows+tail;
  if(!buffer||buffer.w!==w||buffer.h!==h){
   const image=buf(w,h,()=>{}),context=image.getContext('2d'),data=context.createImageData(w,h);
   buffer={w,h,image,context,data,pixels:new Uint32Array(data.data.buffer),depth:new Float32Array(w*h)}
  }
  const local={...cam,point:(x,y,z)=>[(cam.centre+(x+cam.shift)*cam.fx/z)*scale,(cam.horizon-top+(cam.eye-y)*cam.f/z)*scale,1/z]};
  return {...buffer,rows,tail,top,start,scale,local}
 }
 // The director reserves extra pixels for full-size exports. Keep the
 // live allocation adaptive. At UHD the cast gets one sample per pixel
 // with its own depth target in the lower 66 percent of the picture.
 function renderScale(w,h,budget,detail){
  return budget>=2000000?min(1.17,sqrt(8294400/(w*h))):
   min(1.17,sqrt((510000+477000*detail)/(w*h)))
 }
 // Footfall sounds follow the same gait phase, stop and weight shift as
 // the visible mesh. These are local legs, before camera projection.
 function feet(actor,scene){
  return prepare(actor,scene,{point:()=>null}).g.legs
 }
 function rig(s,m={}){
  const scene=inspect(s,m),cam=camera(m);
  const list=scene.actors.map(a=>prepare(a,scene,cam));
  pairUp(list,scene);
  return list.map(({a,g,arms})=>({id:a.id,age:a.age,arms,pose:g.quay,visible:a.visible}))
 }
 function draw(s,m={}){
  const scene=inspect(s,m),cam=camera(m);
  const {left,span}=quaySurface(cam,scene);
  const first=floor((left-cam.ground/cam.sweep)/span);
  const last=floor((left+(W-cam.ground)/cam.sweep)/span);
  for(let panel=first;panel<=last;panel++){
   const bg=quaySurface(cam,scene,panel);
   g.drawImage(bg.tile,cam.ground-bg.left*cam.sweep,bg.top,bg.width*cam.sweep,bg.height)
  }
  if(!scene.actors.length)return true;
  const {w,h,image,context,data,pixels,depth,rows,tail,top,start,scale,local}=layer(cam);
  pixels.fill(0);depth.fill(0);
  const list=scene.actors.map(a=>prepare(a,scene,local));
  pairUp(list,scene);
  const F=cam.f*scale,cx=cam.centre*scale,hy=(cam.horizon-top)*scale;
  const shadowStart=rows+(cam.horizon-start)*scale*.63;
  Night.castLayer(w,h,pixels,depth,tri=>{
   // Reuse three points for shadow triangles. The street mesh keeps its
   // numeric vertex arrays unchanged and the shade union stays opaque.
   const A=[0,0,1,39,38,58,0,0],B=A.slice(),C=A.slice();
   const shadow=(p,out)=>{
    const distance=1/p[2],elevation=max(0,cam.eye-(p[1]-hy)*distance/F);
    const z=distance-.391*elevation;
    const x=cx+((p[0]-cx)*distance-2.25*elevation*F*cam.sweep)/z;
    out[0]=x;out[1]=shadowStart+cam.eye*F*.63/z;out[2]=1/z;
    return out
   };
   const triangle=(a,b,c,texture,blend)=>{
    if(a[0]<w||b[0]<w||c[0]<w)tri(a,b,c,texture,blend);
    if(a[0]>0||b[0]>0||c[0]>0)tri(shadow(a,A),shadow(b,B),shadow(c,C))
   };
   for(const actor of list){
    const {a,g:pose,light,outfit,project}=actor;
    StreetCast.figure(outfit,pose,a.pixels,scene.t,a.key,light,project,triangle);
    if(actor.arms.length)reaching(actor,local.point,triangle)
   }
  });
  context.putImageData(data,0,0);
  g.save();
  g.globalAlpha=.272+.39*(scene.weather.sun??.8);
  g.drawImage(image,0,rows,w,tail,0,start,w/scale,tail/(scale*.63));
  g.restore();
  // Contact darkening at the bearing end of each foot. The trailing
  // end rises clear of the paving during the heel-to-toe roll.
  g.save();g.fillStyle='#22171f78';g.beginPath();
  for(const {g:pose,a,toWorld} of list)if(!a.carried&&a.visible){
   for(const foot of pose.legs){
    if(!foot.planted)continue;
    const world=toWorld(foot.contactX,0,foot.contactZ),pt=cam.point(...world);
    const r=a.pixels*(.061-.037*foot.rocker);
    g.moveTo(pt[0]+r,pt[1]);
    g.ellipse(pt[0],pt[1],r,.008*a.pixels,-.021*a.dir,0,tau)
   }
  }
  g.fill();g.restore();
  g.drawImage(image,0,0,w,rows,0,top,w/scale,rows/scale);
  return true
 }
  // A fixed shore coordinate system for the road. Facing the water, +q
 // runs south towards the ferry. Projection, depth and contacts are all
 // supplied by the normal street walker. The optional adapter reuses the
 // child's proportions and the shared hand target before that projection.
 function street(s){
  const h=s.history;
  if(!h||!['family','courtship','newlyweds','garden'].includes(h.chapter))return [];
  const t=h.elapsed||0,garden=h.chapter==='garden';
  if(t>76)return [];
  const scene=inspect(s,{t},true);
  const list=scene.actors.map(a=>prepare(a,scene,{point:()=>null}));
  pairUp(list,scene);
  const result=[];
  for(const item of list){
   const {a,g:pose}=item;
   const x=336.16+(a.z-5.04),z=(garden?-50:-264)-a.x;
   if(z<(garden?-97.6:-314.86))continue;
   const height=a.stature;
   Object.defineProperty(pose,'adapter',{value:(project,triangle,pixels,light)=>{
    item.light=light;
    const point=(u,v,d)=>project((a.z-d)/height,v/height,(u-a.x)/height);
    if(pixels>=29&&item.arms.length)reaching(item,point,triangle);
    return (u,v,d)=>point(...item.toWorld(u,v,d))
   }});
   result.push({id:a.id,seed:a.key,waterfront:a.style,height,x,z,dx:0,dz:-1,
    metres:a.distance,quay:pose.quay,pose})
  }
  return result
 }
 return {draw,inspect,feet,rig,street,reaching,renderScale,familyPan,handlePose}
})();
