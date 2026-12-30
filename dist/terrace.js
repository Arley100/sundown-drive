'use strict';
// Waterfront diners. The joints live in camera space, in units of the
// original 627 px cells. Positive z is towards the lens. A neutral pose
// projects back onto the wardrobe exactly, including the seat contacts.
const Terrace=(()=>{
 const {min,max,sin,cos,hypot,sqrt,abs,floor,ceil}=Math;
 const N=627,top=26,bottom=332,cache=new Map();
 let wardrobe=null;
 const clip=x=>min(1,max(0,x)),mix=(a,b,f)=>a+(b-a)*f;
 const smooth=(x,a,b)=>{let f=clip((x-a)/(b-a));return f*f*(3-2*f)};
 const hold=(t,a,b,c,d)=>smooth(t,a,b)*smooth(t,d,c);
 const beat=(t,a,b,c)=>hold(t,a,b,b,c);
 // Relief landmarks, then skeletal joints, then the contact on the held
 // object and the contour separating the near arm from the clothing.
 // A tea rim, the crook of a thumb, or a fingertip all have different
 // lever arms. Don't derive them from the bounding box of the sprite.
 const cast=[
  [
   {kind:'tea',skull:[161,86,58,63],ear:[170,110],neck:[179,135],hip:[135,308],
    eye:[198,89,12,-.12],lip:[214,110,18,7,-.20],chin:[217,129],brow:[197,81],
    shoulder:[116,179,35],elbow:[153,266,70],wrist:[207,183,25],
    grip:[229,147,18],heat:[245,146],
    edge:[138,271,146,248,164,225,186,205,193,192,199,179,204,166,210,151,224,143,266,142,265,174,241,174,235,172,228,181,216,190,211,201,205,215,193,242,167,267,157,278]},
   {kind:'tea',skull:[476,88,53,51],ear:[486,84],neck:[479,127],hip:[532,298],
    eye:[444,79,10,-.17],lip:[437,105,16,6,-.38],chin:[443,126],brow:[443,73],
    shoulder:[442,160,-45],elbow:[389,237,-20],wrist:[392,185,65],
    grip:[444,146,58],heat:[427,145],
    edge:[372,224,371,201,372,182,375,149,388,138,418,138,448,144,443,156,437,168,418,167,416,161,410,164,406,170,404,181,406,188,409,205,411,220,405,238,389,241]}
  ],[
   {kind:'chin',skull:[150,81,67,64],ear:[142,104],neck:[153,128],hip:[99,307],
    eye:[182,81.5,11,.18],lip:[188,109,19,8,.20],chin:[193,134],brow:[181,74],
    shoulder:[181,169,-42],elbow:[215,253,-45],wrist:[211,158,4],
    grip:[193,134,16],edge:[168,161,172,149,180,141,197,132,215,139,224,151,231,183,231,212,226,246,202,244,199,214,201,187,204,159,195,157,190,153,180,162]},
   {kind:'straw',skull:[475,92,64,63],ear:[475,112],neck:[459,138],hip:[533,313],
    eye:[434,91,11,-.19],lip:[425,117,20,8,-.07],chin:[420,139],brow:[436,84],
    shoulder:[433,187,-37],elbow:[379,255,-26],wrist:[384,162,4],
    grip:[390,148,8],edge:[354,228,358,192,372,148,375,135,409,125,419,144,416,155,417,163,403,157,394,169,391,185,388,218]}
  ],[
   {kind:'tea',skull:[196,56,58,54],ear:[193,65],neck:[180,111],hip:[118,321],
    eye:[239,66,9,.25],lip:[236.7,95,13,5,.41],chin:[224,114],brow:[239,60],
    shoulder:[105,148,42],elbow:[144,236,120],wrist:[208,151,48],
    grip:[253,114,34],heat:[263,112],
    edge:[157,219,157,204,169,193,184,173,188,159,198,148,209,133,220,123,229,117,235,114,242,111,251,107,282,107,281,142,252,141,250,147,243,153,233,158,224,160,217,166,213,176,198,204,175,225]},
   {kind:'fork',skull:[472,86,61,56],ear:[483,87],neck:[474,130],hip:[526,316],
    eye:[440,76,11,-.45],lip:[439,105,18,7,-.45],chin:[442,124],brow:[438,69],
    shoulder:[438,169,-46],elbow:[395,231,-28],wrist:[395,169,22],
    grip:[398,135,22],edge:[379,229,377,207,381,188,384,173,376,163,367,155,371,130,384,120,399,123,406,135,409,147,406,159,409,199,406,227]}
  ],[
   {kind:'noodles',skull:[184,61,57,53],ear:[181,61],neck:[167,104],hip:[106,332],
    eye:[225,62,10,.45],lip:[224,91,14,6,.55],chin:[212,113],brow:[227,55],
    shoulder:[85,148,47],elbow:[84,239,97],wrist:[196,174,76],
    grip:[238,142,75],edge:[92,233,137,202,173,179,185,164,198,146,211,139,205,127,227,125,244,129,247,139,246,147,238,161,231,174,220,181,202,188,190,198,139,232,108,249]},
   {kind:'cheek',skull:[481,85,63,58],ear:[493,80],neck:[479,133],hip:[539,334],
    eye:[448,63,12,-.37],lip:[441.5,92,20,8,-.34],chin:[435,111],brow:[447,56],
    shoulder:[444,166,-33],elbow:[379,211,-42],wrist:[409,141,14],
    grip:[429,110,21],edge:[373,191,389,144,411,110,425,96,429,100,432,111,439,119,449,122,450,138,442,138,433,132,420,137,411,158,407,190]}
  ]
 ];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const axpy=(a,b,t)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const unit=a=>{const n=1/max(.00001,hypot(...a));return [a[0]*n,a[1]*n,a[2]*n]};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 // Rotation around a socket in bind space, followed by translation to
 // its new position on the parent. Matrices are row-major, 3 by 4.
 function attach(m,a,b){
  for(let i=0;i<3;i++)m[4*i+3]=b[i]-m[4*i]*a[0]-m[4*i+1]*a[1]-m[4*i+2]*a[2];
  return m
 }
 function socket(a,b,pitch,yaw=0,twist=0){
  const c=cos(pitch),s=sin(pitch),v=cos(yaw),u=sin(yaw),k=cos(twist),l=sin(twist);
  return attach([c*v,c*u*l-s*k,c*u*k+s*l,0,s*v,s*u*l+c*k,s*u*k-c*l,0,-u,v*l,v*k,0],a,b)
 }
 function xyz(m,x,y,z){return [m[0]*x+m[1]*y+m[2]*z+m[3],m[4]*x+m[5]*y+m[6]*z+m[7],m[8]*x+m[9]*y+m[10]*z+m[11]]}
 // Shortest 3D rotation from a bone in the wardrobe pose to its solved
 // direction. This carries the sleeve thickness around a moving elbow.
 function bone(a,b,c,d){
  const e=unit(sub(b,a)),f=unit(sub(d,c)),[x,y,z]=cross(e,f),q=1/(1+dot(e,f));
  return attach([1-q*(y*y+z*z),q*x*y-z,q*x*z+y,0,q*x*y+z,1-q*(x*x+z*z),q*y*z-x,0,q*x*z-y,q*y*z+x,1-q*(x*x+y*y),0],a,c)
 }
 // Intersection of spheres at the shoulder and wrist. The elbow pole
 // is deliberately off the screen plane. A lift shortens the projected
 // forearm without stretching either of the actual bones.
 function elbowAt(b,S,W){
  const a=sub(b.elbow,b.shoulder),v=sub(b.wrist,b.elbow),w=sub(W,S);
  const l=hypot(...w),axis=unit(w),proj=(l*l+dot(a,a)-dot(v,v))/(2*l);
  const radius=sqrt(max(0,dot(a,a)-proj*proj));
  return axpy(axpy(S,axis,proj),unit(axpy(a,axis,-dot(a,axis))),radius)
 }

 // The listener is about to drink as the story begins. On the first
 // laugh one head goes back just as the other ducks. They exchange roles
 // halfway through. Separate clocks for breathing, blinks and eye darts
 // keep a long visit from resetting the whole performance at once.
 // A story with an open palm, a delayed laugh, then the brief break
 // in eye contact before the two look up again. The hands stay together
 // through the first smile. The meal follows on the same clock.
 function dateAt(t){
  let p=(t%14+14)%14;if(p>12)p-=14;
  const cue=hold(p,-1.11,-.21,3.73,4.31),offer=hold(p,-.52,.43,.82,1.64);
  const turn=hold(p,-.23,.46,.88,1.46);
  return {p,cue,offer,turn,emphasis:beat(p,.02,.48,.98),rest:hold(p,1.11,1.71,3.83,4.68),
   together:hold(p,-.97,-.32,3.37,4.11),plate:hold(p,-1.62,-1,4.14,4.91),
   herShoulder:hold(p,.52,1.43,1.86,2.91)+.22*beat(p,2.92,3.47,4.37),
   smile:hold(p,.57,1.17,1.86,3.22),bow:hold(p,1.93,2.32,2.44,2.96),
   nod:beat(p,2.01,2.52,3.31),returning:hold(p,2.52,3.06,3.61,4.48)}
 }
 function acting(s,j,t){
  const date=s===2?dateAt(t):null;
  const u=((t-(date?4.21:0))%14+14)%14,dir=j?-1:1;
  const listener=(s===1?j:1-j),r=listener?1:0;
  const b=cast[s][j],braced=b.kind==='chin'||b.kind==='cheek';
  const drink=b.kind==='tea'||b.kind==='straw',v=listener?u:u-4.72;
  const lift=drink?hold(v,.23,1.01,1.69,2.45):0;
  const tip=drink?hold(v,.97,1.39,1.48,1.79):0;
  const down=drink?hold(v,.04,.74,1.38,2.03):0;
  const tease=hold(u,.11,.79,1.56,2.13),intro=hold(u,4.1,4.92,5.56,6.2);
  const after=hold(u,8.12,9.06,9.89,10.94);
  const later=hold(u,11,11.68,12.69,13.87);
  const l=u-(listener?2.14:2.56)-(s*.053);
  let ha=hold(l,0,.29,.83,1.71),echo=beat(l,.9,1.17,1.76);
  const tiny=hold(u+(listener?0:.25),6.68,7.13,7.39,8.27);
  let grin=ha*(listener?1:.82)+.34*echo+.64*tiny;
  let shake=beat(l,.15,.34,.54)+.77*beat(l,.46,.63,.83)+.46*beat(l,.79,.95,1.2)+.32*echo;
  const dip=beat(l,.45,.81,1.58);
  const yes=listener?beat(u,3.91,4.13,4.49)+.76*beat(u,9.04,9.33,9.8)+beat(u,10.48,10.81,11.22)
        :beat(u,4.38,4.65,5.14)+beat(u,7.65,7.91,8.38)+.6*beat(u,11.14,11.41,11.79)+beat(u,12.1,12.41,12.99);
  let ask=listener?intro+.6*later:tease+.82*after;
  let speech=listener?hold(u,4.12,4.42,6.25,6.69)+hold(u,10.55,11.1,12.47,13.31)
      :hold(u,.01,.22,1.58,2.2)+hold(u,8.29,8.68,10.12,10.65);
  const phase=t*(j?1.52:1.76)+j*3.54+s*.64,breath=sin(phase)+.25*sin(phase*1.57);
  let glance=listener?hold(u,7.73,8.02,8.45,9.18):hold(u,3.43,3.89,4.2,4.73)+hold(u,10.31,10.78,11.57,12.22);
  const syllable=.42+.25*sin(t*21+1.1)+.21*sin(t*13.3)+.12*cos(t*31.7);
  let close=clip(.76-.68*grin-.14*shake-speech*syllable*.56-.19*ask+.34*lift+.15*glance);
  const blink=beat(l,-.067,.011,.153)+beat(l,1.651,1.71,1.88)+beat(u,5+r*.71,5.08+r*.71,5.231+r*.71)
     +beat(u,8.19+r*.517,8.26+r*.517,8.387+r*.517)+beat(u,10.31+r*.89,10.391+r*.89,10.53+r*.89)
     +beat(u,12.08+r*.92,12.15+r*.92,12.269+r*.92);
  let eye=clip(1-blink-.91*grin-.49*tip-.36*glance-.24*down-.19*yes);
  const nod=.109*yes+.096*glance+.032*speech*sin(u*7.5+.3)+.024*breath;
  let lean=.063*ask+.024*yes+.033*glance-.056*ha+.053*dip-.033*tiny
      +(b.kind==='straw'?.079:.029)*down+.014*breath;
  let pitch=nod+.08*ask-(listener?.192:.089)*ha+.039*shake+(listener?.113:.16)*dip-.083*tiny
       +(b.kind==='tea'&&s===0?.194:.078)*down-.096*tip;
  let yaw=.094*ask+.089*grin-.16*glance-.077*down+.043*sin(phase*.87);
  let shrug=0,bow=0;
  if(date&&date.cue){
   const {p,cue,offer,turn,emphasis,herShoulder,smile,nod,returning}=date;
   const laughs=j?smile:hold(p,.41,.98,1.86,2.89);
   const joy=j?hold(p,.75,1.51,1.91,2.95):hold(p,1.13,1.71,1.97,2.58);
   const bounce=j?.91*beat(p,1.03,1.23,1.46)+.67*beat(p,1.4,1.61,1.84)+.4*beat(p,1.78,1.96,2.17)
    :beat(p,1.18,1.38,1.64)+.54*beat(p,1.63,1.91,2.08);
   bow=j?nod:date.bow;
   shrug=j?herShoulder:.27*smile;
   ha=mix(ha,joy,cue);grin=mix(grin,laughs,cue);shake=mix(shake,bounce,cue);
   ask=mix(ask,j?.12*returning:turn,cue);glance=mix(glance,bow,cue);
   speech=mix(speech,j?0:hold(p,-.59,-.16,.59,1.03),cue);
   const partial=j?.959-.84*laughs+.17*nod:.79-.48*speech*syllable-.61*laughs+.15*returning;
   close=mix(close,clip(partial-.14*bounce),cue);
   const shut=j?beat(p,.41,.54,.76)+.9*bow:beat(p,.77,.86,1.01)+.92*bow;
   eye=mix(eye,clip(1-.94*joy-shut-.32*laughs),cue);
   lean=mix(lean,j?.103-.105*joy+.024*nod+.018*returning:.081+.032*emphasis-.045*joy+.071*bow+.015*returning,cue);
   pitch=mix(pitch,j?.137-.29*joy+.192*nod+.025*returning+.028*bounce:.048-.072*turn-.081*joy+.346*bow+.045*bounce,cue);
   yaw=mix(yaw,j?-.061+.17*joy-.11*nod-.026*returning:.041+.06*turn-.213*bow-.048*joy,cue)
  }
  const body=socket([...b.hip,0],[...b.hip,2.7*sin(phase)],dir*lean*(braced?.56:1),
      dir*(.067*ask-.067*glance+.037*cos(phase)),.031*ha-.023*ask);
  body[7]+=-2.3*breath-3.9*ha+5.31*shake+1.6*dip-1.3*ask;
  if(date)body[7]+=-5.84*shrug+4.17*bow;
  const neck=xyz(body,...b.neck,0);
  neck[0]+=dir*(1.67*ask+2.66*down-3.83*ha+.8*yes);
  neck[1]+=1.09*yes+2.03*glance+(s===0?3.1:.96)*down-.85*tip;
  if(date)neck[1]+=2.17*date.cue+4.26*bow+3.1*shrug;
  const head=socket([...b.neck,0],neck,dir*(pitch+lean)*(braced?.75:1),dir*yaw,glance*.064+sin(phase)*.035);
  const act={b,dir,body,head,close,eye,ask,glance,down,grin,shake,ha,breath,speech,syllable,yes,tip,lift,u,t,date,shrug,bow};
  const lip=mouthAt(act);let S=xyz(body,...b.shoulder);
  if(date)S[1]-=13.5*shrug;
  const [x,y,z]=b.grip;
  let target=[x+dir*(1.8*breath+5.7*ask-4.7*ha),y+.97*breath-3.78*ask+4*ha+1.72*shake,z+5*ask];
  let angle=.035*dir*sin(phase+.7),turn=.052*dir*ask;
  if(b.kind==='tea'){
   // Transport, then tip *around* the lip contact. The thumb, handle
   // and porcelain share one transform throughout the sip.
   target[0]=mix(target[0]+dir*5.3*sin(lift*Math.PI),lip[0]-(s===2?2.92:1.46)*dir,lift);
   target[1]=mix(target[1]+(s===2?11:4)-6*yes,lip[1]-(s===2?1.2:.53),lift);
   target[2]=mix(target[2],lip[2]+3,lift);
   angle-=dir*(.057*lift+.24*tip);
   turn*=1-lift;
   if(date){
    // Leave space between the two hands during the story.
    target[0]=mix(target[0],228+4*breath+5*bow,date.cue);
    target[1]=mix(target[1],181+3.52*breath+5*bow-2.4*shake,date.cue)
   }
  }else if(b.kind==='straw'){
   const root=[386,190,8],a=mix(.1+.049*ask,Math.atan2(lip[0]-386,190-lip[1]),lift);
   const len=mix(68,hypot(lip[0]-386,190-lip[1]),lift);
   act.straw={root,a,len};
   target=[386+sin(a)*42,190-cos(a)*42,z];
   angle=(a-.1)*.62
  }else if(braced){
   const p=xyz(head,x,y,z);
   target=[p[0],p[1]-(b.kind==='chin'?3.7:2.6)*close,p[2]];
   angle=dir*pitch*.49+dir*lean*.52
  }else if(b.kind==='fork'){
   const offer=hold(u,3.7,4.56,5.29,6.06)+.69*hold(u,8.73,9.74,10.17,11.39);
   target[0]+=-4*offer-4.3*ask+1.8*sin(t*2.7);
   target[1]+=8.2*ha-8*offer+1.65*sin(t*2.16);
   angle+=-.18*offer+.11*ha-.083*ask;
   turn=-.12*offer+.17*ha;
   const rest=max(date.plate,hold(u,5.35,6.46,7.67,8.83));
   // The fork returns to the front edge of the cake. Wrist extension
   // and elbow flexion turn the shaft down as the hand lowers.
   act.rest=rest;
   target[0]=mix(target[0],402,rest);
   target[1]=mix(target[1],196.7,rest);
   angle=mix(angle,.22,rest);turn*=1-rest;
   if(date.together){
    // The spoon remains on the plate as her knuckles turn towards him.
    act.cutlery=socket(b.grip,target,angle,turn);
    target[0]=mix(target[0],357+.48*breath,date.together);
    target[1]=mix(target[1],201.5+.47*breath,date.together);
    angle=mix(angle,-1.27+.047*breath,date.together)
   }
  }else{
   const pick=hold(u,.22,1.19,1.71,2.61)+.74*hold(u,6.32,7.28,7.84,8.71)+.43*hold(u,11.36,12.09,12.43,13.6);
   target[0]-=4.5*pick+1.8*yes+2.1*sin(t*2.55);
   target[1]+=10-24*pick-4*ask+2.3*yes;
   angle+=.132*ha-.123*pick-.11*ask;
   turn=-.118*pick
  }
  const hand=socket(b.grip,target,angle,turn,.045*ask);
  const W=xyz(hand,...b.wrist);
  let E=elbowAt(b,S,W);
  if(braced||b.kind==='fork'||b.kind==='straw'||s===2&&!j){
   // A forearm propped on the table pivots about the point of the elbow.
   // Fore/aft wrist travel absorbs the change in projected reach.
   E=act.rest?axpy(b.elbow,[15,-.2,-8],act.rest):b.elbow;
   S=axpy(E,unit(sub(S,E)),hypot(...sub(b.shoulder,b.elbow)));
   const v0=sub(b.wrist,b.elbow),dx=W[0]-E[0],dy=W[1]-E[1];
   const dz=E[2]+Math.sign(v0[2])*sqrt(max(0,dot(v0,v0)-dx*dx-dy*dy))-W[2];
   W[2]+=dz;hand[11]+=dz
  }
  act.lip=lip;act.S=S;act.E=E;act.W=W;
  act.upper=bone(b.shoulder,b.elbow,S,E);
  act.fore=bone(b.elbow,b.wrist,E,W);
  act.hand=hand;
  if(b.heat)act.heat=xyz(hand,...b.heat,z);
  return act
 }
 function mouthAt({b,dir,close,head}){
  const [x,y,w,h,a]=b.lip;
  return xyz(head,x+dir*w*.445+sin(a)*h*.34*close,y+sin(a)*w*.445*dir-h*.29*close,20)
 }
 function steam(s,t){
  let points=[];
  if(s===3)points=[[244,194],[399,196]];
  if(s===0||s===2){
   points.push(acting(s,0,t).heat);
   if(s===0)points.push(acting(s,1,t).heat)
  }
  return points.map(([x,y])=>({x:x*450/N,y:y*450/N+6.3}))
 }

 // Holdouts in wardrobe space. A cover in front stays in front of a
 // moving sleeve. The backs of the chairs never inherit shoulder motion.
 const covers=[
  [[0,192,71,192,78,205,92,219,98,229,100,258,104,278,110,309,0,309],[608,203,627,202,627,313,596,304,603,279,607,244],
   [167,330,185,279,222,262,231,250,258,246,268,264,270,175,365,172,374,246,425,245,466,262,477,277,481,330]],
  [[0,209,32,202,45,268,32,317,0,330],[571,210,627,213,627,327,598,328,585,291],
   [148,329,148,283,182,274,183,253,222,243,229,251,227,179,241,175,248,147,355,147,365,192,379,185,409,183,407,253,411,259,426,254,459,262,488,275,488,330]],
  [[0,192,49,194,42,267,31,313,0,322],[588,195,627,204,627,322,594,322],
   [148,330,154,267,171,242,185,240,219,228,272,226,269,155,291,136,345,129,371,159,378,209,378,243,393,243,398,240,398,236,405,233,410,233,412,230,418,228,426,229,431,234,446,238,451,242,488,255,492,321]],
  [[0,207,23,207,44,330,0,330],[598,206,627,205,627,330,597,318],
   [145,330,144,251,165,243,206,232,204,188,267,186,277,91,351,89,379,142,376,187,448,188,438,229,489,247,503,330]]
 ];
 // Approximate silhouettes *behind* the loose arm at successive heights.
 // Newly visible lining is drawn from adjoining cloth, never from a
 // translated copy of a hand or a cup.
 const borders=[
  [141,205,155,202,160,204,169,229,180,243,188,252,211,254,227,245,276,169],
  [136,465,148,444,163,421,181,410,192,409,199,409,214,406,223,385],
  [133,192,158,202,186,204,241,200],
  [130,438,146,435,160,428,180,406,201,395,232,380],
  [105,233,116,231,123,232,135,241,144,250,173,268,219,281],
  [127,451,140,440,146,425,157,420,183,411,205,402,236,389],
  [129,196,144,210,172,208,184,204,230,196],
  [93,435,119,445,132,463,151,442,184,413]
 ];
 function boundary(v,y){
  for(let i=2;i<v.length;i+=2)if(y<v[i])return mix(v[i-1],v[i+1],clip((y-v[i-2])/(v[i]-v[i-2])));
  return v[v.length-1]
 }
 function mark(mask,p,v){
  const hits=[];
  for(let y=0;y<bottom;y++){
   hits.length=0;
   for(let i=0,k=p.length-2;i<p.length;k=i,i+=2){
    const a=p[i+1],b=p[k+1];
    if((a>y+.5)!==(b>y+.5))hits.push(ceil(mix(p[i],p[k],(y+.5-a)/(b-a))-.5))
   }
   hits.sort((a,b)=>a-b);
   for(let i=0;i<hits.length;i+=2)mask.fill(v,y*N+hits[i],y*N+hits[i+1])
  }
 }
 function blendRGB(a,b,w){
  return 0xff000000|(mix(a&255,b&255,w)|0)|(mix(a>>8&255,b>>8&255,w)<<8)|(mix(a>>16&255,b>>16&255,w)<<16)
 }
 function matte(tex,s){
  const n=N*bottom,mask=new Uint8Array(n),arm=new Uint32Array(n),fixed=new Uint32Array(n);
  for(const b of cast[s])mark(mask,b.edge,1);
  for(const shape of covers[s])mark(mask,shape,2);
  // Make room for the moving utensil and the hanging strands.
  if(s===2)mark(mask,[397,132,407,133,425,145,436,144,443,149,442,171,448,218,442,218,436,176,424,191,420,157,408,146,397,138],3);
  if(s===3)mark(mask,[243,136,271,134,270,193,253,195,251,147,243,147],3);
  const leftEnds=s===0?228:s===1?219:s===2?195:216,rightEnds=s===0?223:s===1?184:s===2?205:178;
  const queue=new Uint32Array(n),anchor=new Uint8Array(n);anchor.fill(63);
  let start=0,end=0;
  for(let y=0;y<bottom;y++)for(let x=0;x<N;x++){
   const i=y*N+x,p=tex[i],v=mask[i];
   if((p>>>24)<9)tex[i]=0;
   if(v===2||y>=318){
    fixed[i]=tex[i];if((tex[i]>>>24)>110)anchor[i]=0;tex[i]=0;
   }else if(v===1||v===3){
    const j=+(x>=313),below=j?rightEnds:leftEnds;
    if(v===1)arm[i]=tex[i];
    if(s===1&&x>=385&&x<395&&y>=149&&y<182&&v===1){
     const mid=390-(y-149)*.114;
     if(abs(x-mid)<2.62)arm[i]=tex[i+5]||arm[i-5]
    }
    if(y>=below&&v===1)continue;
    tex[i]=0;
    const edge=boundary(borders[2*s+j],y);
    if(j?x>edge:x<edge)mask[i]=4
   }
  }
  // A narrow ring of valid texels provides cloth and skin for the backs
  // of the sleeves. Diffuse inward only through the occluded region.
  for(let i=N;i<n-N;i++)if(mask[i]===4){
   if(tex[i-1]||tex[i+1]||tex[i-N]||tex[i+N]){queue[end++]=i;mask[i]=5}
  }
  while(start<end){
   const i=queue[start++];
   let red=0,green=0,blue=0,n=0;
   for(let k=0;k<4;k++){
    const q=i+(k===0?-1:k===1?1:k===2?-N:N),p=tex[q];
    if(mask[q]===4){queue[end++]=q;mask[q]=5}
    if(p>>>24>107){red+=p&255;green+=p>>8&255;blue+=p>>16&255;n++}
   }
   if(n)tex[i]=0xff000000|(red/n+.5)|((green/n+.5)<<8)|((blue/n+.5)<<16)
  }
  // Restore patterned fabric from the same garment where the wrist
  // used to cover it. The contours exclude the underlying tableware.
  for(let i=0;i<end;i++){
   const k=queue[i],y=floor(k/N),x=k%N;
   let sample=0;
   if(s===0&&x<300){
    if(y>164&&x>206)sample=tex[(220+floor((x-205)*.59))+N*floor(191+(y-164)*.53)];
    else if(y>160)sample=tex[floor(159+(x-179)*.55)+N*floor(163+(y-160)*.73)]
   }else if(s===2&&x<300){
    if(y>117&&x>201)sample=tex[floor(222+(x-202)*.47)+N*floor(164+(y-117)*.57)];
    if(y>169&&x<201)sample=tex[floor(166+(x-169)*.53)+N*floor(193+(y-169)*.71)]
   }else if(s===2&&x>418&&y>149&&y<190){
    sample=tex[416+N*floor(172+(y-149)*.51)]
   }else if(s===3&&x<300){
    sample=tex[floor(153+(x-184)*.37)+N*floor(132+(y-136)*.51)]
   }
   if(sample>>>24>192)tex[k]=sample
  }
  // Keep contact shadows within the clothing, removing only the
  // exposed sliver left behind by the original rim or bracelet.
  const bareLeft=[139,451,141,438,143,432,146,427,154,422,161,419,175,414,189,410,201,400,219,386,235,379,244,389];
  const wristEdge=[162,206,172,201,184,195,204,188];
  const farSleeve=[126,194,134,201,145,207,162,208,183,204,195,198];
  for(let y=100;y<=244;y++)for(let x=160;x<=456;x++){
   const k=y*N+x;
   if(s===0){
    if(x>=396&&x<418&&y>=159&&y<178&&x<boundary(borders[1],y))tex[k]=0;
    if(x>=414&&x<=448&&y>=143&&y<175&&tex[k]){
     const f=smooth(y,175,167)*smooth(x,447,439);
     tex[k]=blendRGB(tex[k],tex[(434+floor((x-410)*.67))+N*floor(170+(y-147)*.7)],f)
    }
    if(x>=367&&x<=393&&y>192&&y<219&&x<375+.04*(y-192)&&arm[k]){
     arm[k]=arm[k+10]||tex[k+10]
    }
    if(y>=162&&y<204&&x>182&&x<207&&x<boundary(wristEdge,y))arm[k]=0;
   }else if(s===1){
    if(x>=370&&x<407&&y>=155&&y<184)tex[k]=0;
    if(x>=410&&x<422&&y>139&&y<160)tex[k]=0;
    if(x>=379&&x<=391&&y>=156&&y<184&&x<393-.31*(y-159)){
     if((arm[k]>>>24)<130||x>384&&y>162)arm[k]=arm[k-6]||arm[k-4]
    }
    if(y>153&&y<184&&x>=390&&x<399&&x>397-.42*(y-157))arm[k]=0;
    if(y>=174&&y<188&&x>=365&&x<373&&x<369-.25*(y-174)){
      fixed[k]=tex[k]=arm[k]=0
    }
   }else if(s===2&&x<=256){
    if(y>=146&&y<209&&x>198&&x<=217&&x<214-.46*(y-170)&&x<207-.5*(y-193)&&x>193-.41*(y-183))tex[k]=tex[220+N*y]||tex[k];
    if(y>=120&&y<184&&x>178&&x<253&&tex[k]){
     // Continue the open collar over the former outline of the wrist.
     const edge=214-.55*(y-120),w=smooth(y,120,141)*smooth(y,184,166)*smooth(x,181,192);
     const coat=tex[floor(220+(x-188)*.47)+N*floor(169+(y-120)*.62)];
     const chest=tex[floor(182+(x-189)*.2)+N*floor(131+(y-134)*.21)];
     if(coat&&chest)tex[k]=blendRGB(tex[k],blendRGB(chest,coat,smooth(x,edge-2,edge+1)),w)
    }
   }else if(s===2&&x>=375){
    const left=boundary(bareLeft,y);
    if(y>=140&&y<243&&x>=377&&x<=443&&x<left-.5)tex[k]=0;
    if(y>=163&&x<413){
     const coverage=smooth(y,176,166)*smooth(hypot(x-395,y-165),15,11);
     arm[k]=coverage?((arm[k]>>>24)*coverage<<24)|(arm[k]&0xffffff):0
    }
    if(y>=182&&y<243&&x>=max(left-.5,378)&&x<=428&&mask[k]!==2){
     // Sunlit outer edge of the upper arm behind the near wrist.
     const d=x-left,light=22*max(0,1-d/5)**2+6*sin(.08*y)+sin(x*16.32+y*10.91)*1.82;
     const red=185+light-10*clip((y-188)/42),tone=0xff000000|(red|0)|((red-73)<<8)|((red-108)<<16);
     const alpha=floor(255*clip(d+.5));
     const f=max(smooth(y,191,215),smooth(d,17,3))*smooth(x,428,409);
     tex[k]=(alpha<<24)|(blendRGB(tex[k],tone,tex[k]?f:1)&0xffffff)
    }
    if(y>=141&&y<=193&&x>=max(417,left-.5)&&x<=443){
     // A partially covered texel can have a negative edge distance.
     // Limit the rim so its red channel cannot spill into green.
     const h=clip((y-145)/18),d=x-left,sun=clip(1-d/3)**2;
     const blend=smooth(y,193,170)*smooth(x,444,434)*smooth(x,416,422);
     const red=187-8*(1-h)-.54*(x-423)+54*sun;
     const shade=sin(x*134+y*37)*2.03+red-max(0,x-432)*max(0,y-178)*.16;
     const tone=0xff000000|(shade|0)|((shade-72+9*sun)<<8)|(max(0,shade-114+11*sun-6*clip((x-419)/20))<<16);
     tex[k]=blendRGB(tex[k],tone,(tex[k]>>>24)>130?blend:1)
    }
    if(y>=174&&y<218&&x>=429&&x<=451){
     const edge=443.5-.55*(y-185),side=443+.3*(y-185);
     const gap=abs(x-(edge+side)*.5)-(side-edge)*.5;
     if(gap<-.5){tex[k]=0;continue}
     const t=smooth(x,438,447);
     const shade=169-27*t-17*smooth(y,175,185)*smooth(y,209,185)+min(0,gap-6)*3+t*15+1.4*sin(x*89-y*123);
     const tone=0xff000000|(shade|0)|((shade-70)<<8)|(max(0,shade-107)<<16);
     const f=smooth(x,429,439)*smooth(x,452,446)*smooth(y,174,181)*smooth(y,218,212);
     const alpha=floor(255*clip(gap+.5));
     tex[k]=(blendRGB(tex[k],tone,(tex[k]>>>24)>128?f:1)&0xffffff)|(alpha<<24)
    }
    if(y>=205&&y<=243&&x>=409&&x<443&&mask[k]!==2){
     const edge=431-(y-205)*.66;
     if(x>edge+.5)tex[k]=0;
     else if(edge-x<3)tex[k]=(floor(255*clip(edge-x+.5))<<24)|(tex[k-4]&0xffffff)
    }
    if(y>=204&&x>=376&&x<=401&&x<left-.5&&mask[k]!==2)tex[k]=0;
   }else if(s===3){
    if(y>=125&&y<188&&x>187&&x<253&&x>boundary(farSleeve,y))tex[k]=0;
    if(y>=135&&y<187&&x>171&&x<=206&&tex[k])tex[k]=blendRGB(tex[k],tex[155+N*(139+floor(.22*(y-142)))],smooth(x,168,183));
    if(x>=375&&x<415&&y>131&&y<168)tex[k]=0;
    if(x>=375&&x<415&&y>=168&&y<188){
     if(x>385-.42*(y-168)&&x<410-.12*(y-168)){
      if(y>181&&(!arm[k]||arm[k]>>>24<160))arm[k]=arm[k-5]||tex[k];
      tex[k]=0
     }else if(y<182)tex[k]=0
    }
    if(x>=413&&x<=418&&y>=139&&y<171)tex[k]=0;
    if(y>=179&&y<205&&x>381-.37*(y-183)&&x<407-.41*(y-183)){
     const k0=176*N+min(406,max(386,x+floor(.39*(y-176))));
     arm[k]=arm[k]||arm[k0]
    }
    if(x>=440&&x<455&&y>190&&y<205&&x<445-.48*(y-190))tex[k]=0;
    if(x>202&&x<218&&y>128&&y<135)arm[k]=0
   }
  }
  if(s===2){
   // Clear the sightline across the middle of the table. Keep the sleeve
   // and both water glasses in place. A low posy sits behind the bread.
   const shoulderEdge=[116,232,130,240,150,254,175,271,190,279,203,289,216,297,226,304];
   for(let y=125;y<249;y++)for(let x=260;x<378;x++){
    const k=y*N+x,edge=boundary(shoulderEdge,y);
    if(y<212){
     if(x<edge&&x>259){
      if(!tex[k]||x>=268)tex[k]=tex[250+floor((x-270)*.4)+y*N]||tex[k]
     }else if(x<370)tex[k]=0;
     fixed[k]=0;anchor[k]=63;
    }else if(x>308&&x<348&&y<245){fixed[k]=0;anchor[k]=63}
    if(x>302&&x<349&&y<244)tex[k]=0;
    if(x>=300&&x<351&&y>=244)fixed[k]=fixed[306+N*y]||fixed[k]
   }
   for(let y=116;y<243;y++)for(let x=224;x<=282;x++){
    const edge=boundary(shoulderEdge,y),k=y*N+x;
    if(y<212&&x>=233&&x>edge+.5)tex[k]=0;
    if(x>edge-18&&x<=edge+.5&&y<=211){
     const cloth=tex[min(x-2,floor(edge-17))+N*max(122,y+4)]||tex[223+N*max(168,y)]||0xffe1d8dc;
     const f=tex[k]?smooth(x,edge-18,edge-7):1;
     tex[k]=(blendRGB(tex[k],cloth,f)&0xffffff)|(floor(255*clip(edge+.5-x))<<24)
    }
    if(y>=212&&x>=245&&x<276&&y<=230+.39*(x-245)){
     if(fixed[k]&&!tex[k])tex[k]=fixed[k];
     fixed[k]=0;anchor[k]=63
    }
    if(y>129&&y<166&&abs(x-edge)<8){
     const cover=clip(edge+.5-x);
     const coat=tex[222+N*(164+floor(.31*(y-140)))];
     if(coat)tex[k]=(floor(cover*255)<<24)|(blendRGB(tex[k],coat,smooth(x,edge-7,edge-2))&0xffffff)
    }
   }
  }
  if(s===2){
   // The far shoulder, once occluded by the lifted fork, runs into the
   // neck in half-shadow. Its edge stays on the clavicle when she nods.
   for(let y=138;y<=174;y++)for(let x=419;x<=462;x++){
    const k=N*y+x,edge=boundary(bareLeft,y),d=x-edge;
    if(d<-.5||!tex[k])continue;
    const shadow=smooth(x,431,455)*smooth(y,173,143);
    const rim=max(0,1-d*.17)**2,light=183-58*shadow+17*rim+.32*(y-145)+1.6*sin(x*53.4+y*13.2);
    const p=0xff000000|(light|0)|((light-72+8*rim|0)<<8)|((max(7,light-112+15*rim)|0)<<16);
    const f=smooth(x,419,427)*smooth(x,462,457)*smooth(y,174,149)*smooth(y,138,140);
    tex[k]=(tex[k]&0xff000000)|(blendRGB(tex[k],p,f)&0xffffff)
   }
   // The far upper arm rolls behind the wrist and can emerge several
   // pixels to either side of the old outline when the shoulder lifts.
   for(let y=153;y<244;y++)for(let x=376;x<=447;x++){
    const k=y*N+x,edge=438+.29*(y-175);
    if(x>edge)continue;
    const w=smooth(y,192,158);
    tex[k]=w?((w*(tex[k]>>>24))<<24)|(tex[k]&0xffffff):0
   }
  }
  // Feather to zero movement *on* each contact, not across the whole
  // actor. A hard matte alone would open sky-coloured seams on a lean.
  for(let k=N;k<n;k++)anchor[k]=min(anchor[k],1+min(anchor[k-1],anchor[k-N]));
  for(let k=n-N-1;k>=0;k--)anchor[k]=min(anchor[k],1+min(anchor[k+1],anchor[k+N]));
  return {fixed,arm,anchor}
 }
 function nearJoint(x,y,a,b){
  const u=b[0]-a[0],v=b[1]-a[1];
  return clip(((x-a[0])*u+(y-a[1])*v)/(u*u+v*v))
 }
 function orb(x,y,a,b,w,h){
  const d=1-((x-a)/w)**2-((y-b)/h)**2;
  return d>0?d*d*(3-2*d):0
 }
 // Bind each vertex to the correct relief surface. The face uses a jaw
 // hinge, cheek, lid and brow weights at a much finer pitch than the coat.
 function bind(b,arm,x,y){
  const [hx,hy,w,h]=b.skull,[nx,ny]=b.neck,[mx,my,mw,mh,a]=b.lip;
  const [ex,ey]=b.eye,[bx,by]=b.brow,[cx,cy]=b.chin;
  const [sx,sy,sz]=b.shoulder,[lx,ly,lz]=b.elbow,[wx,wy,wz]=b.wrist;
  const handed=nx<313?1:-1;
  const lower=nearJoint(x,y,b.elbow,b.wrist),upper=nearJoint(x,y,b.shoulder,b.elbow);
  const q=x-mix(sx,lx,upper),r=y-mix(sy,ly,upper),o=x-mix(lx,wx,lower),p=y-mix(ly,wy,lower);
  const ud=sqrt(q*q+r*r),fd=sqrt(o*o+p*p);
  const depthArm=mix(lz,wz,lower)+9*orb(x,y,mix(lx,wx,lower),mix(ly,wy,lower),24,24);
  if(arm){
   const grip=b.kind==='fork'?1:smooth(y,wy+17,wy-12);
   return {x,y,z:mix(depthArm,b.grip[2]+9*orb(x,y,wx,wy-19,21,29),grip),grip}
  }
  const base=orb(x,y,hx,hy,w*1.29,h*1.22);
  const face=orb(x,y,ex,ey+4,w*.69,h*.82);
  const nose=orb(x,y,mx+handed*6,(my+ey)*.5,12,13);
  const neck=smooth(y,ny+26,ny-18);
  const chin=orb(x,y,cx,cy-2,37,27);
  const shoulder=b.kind==='fork'?smooth(y,131,145)*smooth(x,463,448):0;
  const head=max(neck,chin,.7*base)*(1-shoulder);
  const upperW=smooth(ud,58,18)*smooth(y,sy-16,sy+57)*(1-head);
  const foreW=smooth(fd,42,11)*smooth(y,wy-9,wy+32)*(1-head)
   *(b.kind==='tea'?smooth(y,wy+3,wy+54):1);
  const spineZ=34*orb(x,y,(nx+b.hip[0])*.5,sy+33,140,158);
  const armZ=mix(mix(spineZ,mix(sz,lz,upper),upperW),depthArm,foreW);
  const z=mix(armZ,44*base+17*face-9*nose+8*chin,head);
  // Opening a smile moves the jaw below the teeth. The cheek rises and
  // the skin just beneath the nose stays almost still.
  const u=(x-mx)*cos(a)+(y-my)*sin(a),d=(y-my)*cos(a)-(x-mx)*sin(a);
  const smile=orb(u,d,0,0,mw*1.22,23);
  const jaw=clip((d+mh*.58)/(1.09*mh))-.26,seal=orb(u,d,0,0,mw*.75,mh*1.42);
  const close=(jaw*mh*1.06*smile+3.72*chin*(1-smile))*head;
  const brow=orb(x,y,bx,by,17,9);
  const lid=orb(x,y,ex,ey,10,6);
  const cheek=orb(x,y,ex-4*handed,ey+10,20,14);
  const hair=orb(x,y,hx-37*handed,hy+41,w*.95,h*1.33)*(1-smooth(y,ny+25,ny+61));
  const shrug=b.kind==='fork'?max(orb(x,y,439,156,62,77),orb(x,y,551,152,72,88)):0;
  return {x,y,z,weight:smooth(y,307,212),upperW,foreW,head,close,smile,seal,brow,lid,cheek,hair,shrug}
 }
 function axis(a,z,step,focus,lo,hi){
  const out=[];
  for(let x=a;x<z;) {
   out.push(x);
   x+=x>=lo&&x<=hi?focus:step
  }
  out.push(z);return out
 }
 function mesh(b,isArm,texture,small,anchor){
  const step=small===true?15:small?11:8,fine=small===true?6:small?5:2;
  const X=axis(b.hip[0]<313?0:312,b.hip[0]<313?312:N,step,fine,b.lip[0]-32,b.lip[0]+28);
  const Y=axis(0,bottom,step,fine,b.eye[1]-16,b.lip[1]+20);
  const cells=[],vs=[],row=X.length;
  const ids=new Int32Array(row*Y.length).fill(-1);
  function index(i,j){
   const n=i+row*j;
   if(ids[n]!==-1)return ids[n];
   const v=bind(b,isArm,X[i],Y[j]);
   if(!isArm)v.weight*=smooth(anchor[min(bottom-1,Y[j])*N+min(N-1,X[i])],5,37);
   vs.push(v);
   return ids[n]=vs.length-1
  }
  for(let j=1;j<Y.length;j++)for(let i=1;i<row;i++){
   let visible=false;
   for(let y=max(0,Y[j-1]-1);y<=Y[j]&&!visible;y++)for(let x=max(0,X[i-1]-1);x<=X[i];x++)
    if(texture[y*N+x]){visible=true;break}
   if(!visible)continue;
   const a=index(i-1,j-1),b0=index(i,j-1),c=index(i,j),d=index(i-1,j);
   cells.push(a,b0,c,a,c,d)
  }
  return {isArm,texture,cells:Uint16Array.from(cells),vs,p:new Float32Array(vs.length*6)}
 }

 // Project the rig with a long lens. Use the change from the bind depth
 // so that neutral hands, shoulders and seat contacts line up exactly.
 function project({p,vs,isArm},a,scale){
  const {body:m,upper:u,fore:f,hand:g,head:h,dir,b}=a;
  const C=cos(b.lip[4]),L=sin(b.lip[4]),talk=a.speech*(.5-a.syllable);
  const sealed=smooth(a.close,.62,.95);
  const sn=sin(a.t*4.6)*.84+1.21*a.shake-(b.kind==='chin'||b.kind==='straw'?5.5:1.7)*dir*a.ha;
  for(let i=0;i<vs.length;i++){
   const v=vs[i],{x,y,z}=v;
   let X,Y,Z,light;
   if(isArm){
    const q=v.grip,v0=1-q;
    X=(f[0]*x+f[1]*y+f[2]*z+f[3])*v0+(g[0]*x+g[1]*y+g[2]*z+g[3])*q;
    Y=(f[4]*x+f[5]*y+f[6]*z+f[7])*v0+(g[4]*x+g[5]*y+g[6]*z+g[7])*q;
    Z=(f[8]*x+f[9]*y+f[10]*z+f[11])*v0+(g[8]*x+g[9]*y+g[10]*z+g[11])*q;
    light=1+.035*a.lift+.031*g[1]+.023*f[1]
   }else{
    const w=v.weight,B=w*(1-v.head),M=B*(1-v.foreW)*(1-v.upperW);
    const U=B*(1-v.foreW)*v.upperW,F=B*v.foreW,H=w*v.head,I=1-w;
    X=I*x+M*(m[0]*x+m[1]*y+m[2]*z+m[3])+U*(u[0]*x+u[1]*y+u[2]*z+u[3])+F*(f[0]*x+f[1]*y+f[2]*z+f[3]);
    Y=I*y+M*(m[4]*x+m[5]*y+m[6]*z+m[7])+U*(u[4]*x+u[5]*y+u[6]*z+u[7])+F*(f[4]*x+f[5]*y+f[6]*z+f[7]);
    Z=I*z+M*(m[8]*x+m[9]*y+m[10]*z+m[11])+U*(u[8]*x+u[9]*y+u[10]*z+u[11])+F*(f[8]*x+f[9]*y+f[10]*z+f[11]);
    if(H>0){
     const shut=v.close*a.close,raise=a.ask*2.1+.9*a.eye+a.yes*.6;
     const x1=x+L*shut+dir*(v.smile*(1.16*a.lift+1.39*talk)-v.cheek*.95*a.grin)+sn*v.hair;
     const y1=y-C*shut-raise*v.brow-v.lid*.58*a.eye-1.17*a.grin*v.cheek-.62*a.ha*v.hair;
     X+=H*(h[0]*x1+h[1]*y1+h[2]*z+h[3]);
     Y+=H*(h[4]*x1+h[5]*y1+h[6]*z+h[7]);
     Z+=H*(h[8]*x1+h[9]*y1+h[10]*z+h[11])
    }
    if(v.shrug){
     Y-=12.75*a.shrug*v.shrug;X+=v.shrug*a.shrug*(x>493?-5.8:3.1)
    }
    light=1+M*.093*m[2]+H*(.136*h[2]+.023*a.ha-.035*a.glance-.12*a.lift*v.smile-.26*sealed*v.seal)+.024*U*u[1]
   }
   const d=scale*(Z-z)/(2580-Z),k=i*6;
   p[k]=X*scale+(X-b.neck[0])*d;p[k+1]=(Y+top)*scale+(Y-b.neck[1])*d;
   p[k+2]=Z+(isArm?220:0);p[k+3]=x*scale-.5;p[k+4]=y*scale-.5;p[k+5]=light
  }
 }
 // Bilinear sampling in premultiplied alpha. A lace sleeve must keep
 // its coverage when it passes in front of a differently coloured dress.
 function draw({px,depth,n,height},{p,cells,texture:tex}){
  for(let i=0;i<cells.length;i+=3){
   const a=cells[i]*6,b=cells[i+1]*6,c=cells[i+2]*6;
   const x=p[a],y=p[a+1],u=p[b]-x,v=p[b+1]-y,r=p[c]-x,s=p[c+1]-y,det=u*s-v*r;
   if(det<.00001)continue;
   const x0=max(0,ceil(min(x,p[b],p[c])-.5)),x1=min(n-1,floor(max(x,p[b],p[c])-.5));
   const y0=max(0,ceil(min(y,p[b+1],p[c+1])-.5)),y1=min(height-1,floor(max(y,p[b+1],p[c+1])-.5));
   const dx=s/det,dy=-v/det;
   for(let row=y0;row<=y1;row++){
    let f=((x0+.5-x)*s-(row+.5-y)*r)/det,g=(u*(row+.5-y)-(x0+.5-x)*v)/det;
    for(let col=x0,k=row*n+col;col<=x1;col++,k++,f+=dx,g+=dy){
     if(f<-.000001||g<-.000001||f+g>1.000001)continue;
     const e=1-f-g,z=e*p[a+2]+f*p[b+2]+g*p[c+2];
     if(depth[k]>=z)continue;
     const tx=e*p[a+3]+f*p[b+3]+g*p[c+3],ty=e*p[a+4]+f*p[b+4]+g*p[c+4];
     const l=max(0,tx|0),h=max(0,ty|0),m=l+h*n;
     const A=tex[m],B=tex[m+1],C=tex[m+n],D=tex[m+n+1];
     if(!(A|B|C|D))continue;
     const fx=max(0,tx-l),fy=max(0,ty-h);
     let wa=(1-fx)*(1-fy),wb=fx*(1-fy),wc=(1-fx)*fy,wd=fx*fy;
     let alpha=255,back=0;
     const prev=px[k];
     if((A&B&C&D)>>>24!==255){
      wa*=A>>>24;wb*=B>>>24;wc*=C>>>24;wd*=D>>>24;
      alpha=wa+wb+wc+wd;
      if(alpha<1)continue;
      back=(prev>>>24)*(1-alpha/255);alpha+=back;
      wa/=alpha;wb/=alpha;wc/=alpha;wd/=alpha;back/=alpha
     }
     const light=e*p[a+5]+f*p[b+5]+g*p[c+5];
     const red=((A&255)*wa+(B&255)*wb+(C&255)*wc+(D&255)*wd)*light+(prev&255)*back;
     const green=((A>>8&255)*wa+(B>>8&255)*wb+(C>>8&255)*wc+(D>>8&255)*wd)*light+(prev>>8&255)*back;
     const blue=((A>>16&255)*wa+(B>>16&255)*wb+(C>>16&255)*wc+(D>>16&255)*wd)*light+(prev>>16&255)*back;
     px[k]=((alpha+.5)<<24)|(min(255,red+.5)|0)|(min(255,green+.5)<<8)|(min(255,blue+.5)<<16);
     depth[k]=z
    }
   }
  }
 }
 function path(q,color,w,x,y,a,b,c,d){
  q.beginPath();q.moveTo(x,y);q.quadraticCurveTo(a,b,c,d);q.strokeStyle=color;q.lineWidth=w;q.stroke()
 }
 function bead(q,x,y,rx,ry,c){
  q.fillStyle=c;q.beginPath();q.ellipse(x,y,rx,ry,0,0,Math.PI*2);q.fill()
 }
 function lipSeal(q,a,narrowSmile=false){
  // In his narrow café smile the visible strip of teeth closes sooner.
  const {b,head,close}=a,level=narrowSmile?smooth(close,.44,.87):smooth(close,.68,.94);
  if(!level||!a.date)return;
  const [x,y,w,h,angle]=b.lip,v=bind(b,false,x,y);
  const shut=v.close*close,talk=a.speech*(.5-a.syllable);
  const x1=x+sin(angle)*shut+a.dir*(v.smile*(1.16*a.lift+1.39*talk)-v.cheek*.95*a.grin);
  const y1=y-cos(angle)*shut-1.17*a.grin*v.cheek;
  const [X,Y]=xyz(head,x1,y1,v.z);
  q.save();q.translate(X,Y);q.rotate(angle+Math.atan2(head[4],head[0]));
  const r=w*.45,her=b.kind==='fork';
  q.globalAlpha=level*.94;
  q.beginPath();q.moveTo(-r,-.62);q.quadraticCurveTo(-.2*r,-2.76,r,-.42);
  q.quadraticCurveTo(.44*r,2.73,-r,1.21);q.closePath();
  q.fillStyle=her?'#b65b47':'#7e3e2c';q.fill();
  path(q,her?'#68251d':'#422018',1.12,-r,.01,0,1.16,r,-1.24);
  path(q,her?'#e98a72':'#c37d60',.68,-.68*r,1.06,-.16*r,1.62,.4*r,.6);
  q.restore()
 }
 function expression(q,a){
  // The wardrobe was painted at the peak of a laugh, with eyes already
  // narrowed. Open the lids into the listening pose and follow the cup.
  const [x,y,w,theta]=a.b.eye,[hx,hy,rx,ry]=a.b.skull;
  const z=44*orb(x,y,hx,hy,rx*1.29,ry*1.22)+17;
  const [X,Y]=xyz(a.head,x,y,z),r=w*.47,v=a.eye*3;
  const angle=theta+Math.atan2(a.head[4],a.head[0]);
  q.save();q.translate(X,Y);q.rotate(angle);q.globalAlpha=.84;
  q.beginPath();q.moveTo(-r,.62);q.quadraticCurveTo(0,-1.5-v*.89,r,.08);
  q.quadraticCurveTo(0,-1.22+v*1.29,-r,.62);q.closePath();
  q.save();q.clip();
  q.fillStyle='#ecd1b5';q.fillRect(-r,-5,r*2,10);
  const iris=a.dir*(1.48-.75*a.glance-.56*a.ask),dy=-.18+.92*a.down+.68*a.glance;
  bead(q,iris,dy,2.83,3.31,'#572915');bead(q,iris,dy,1.92,2.82,'#240f10');
  bead(q,iris-.74,dy-.68,.62,.6,'#ffe9cc');q.restore();
  path(q,'#321211',1.22,-r,.62,0,-1.5-v*.89,r,.08);
  path(q,'#75331877',.61,-r,.92,0,-1.09+v*1.23,r,.27);
  q.restore()
 }
 function utensils(q,a,im){
  const {b,t}=a,g=a.cutlery||a.hand;
  if(a.straw){
   const {root,len,a:tilt}=a.straw;
   q.save();q.translate(root[0],root[1]);q.rotate(tilt);
   q.fillStyle='#e3cdc0';q.fillRect(-1.51,-len,3.02,len);
   for(let k=0;k<len-2;k+=7.3){
    q.beginPath();q.moveTo(-1.51,-k);q.lineTo(1.51,-k-1.5);q.lineTo(1.51,-k-4.6);q.lineTo(-1.51,-k-3.1);
    q.fillStyle='#b33736';q.fill()
   }
   q.fillStyle='#fff5db65';q.fillRect(.27,-len,.72,len);q.restore();
   return
  }
  const chop=b.kind==='noodles';
  if(!chop&&b.kind!=='fork')return;
  const at=(x,y)=>xyz(g,x,y,b.grip[2]);
  const [x,y]=chop?at(239,142):at(395,134);
  const [X,Y]=chop?at(259,142):at(429,153);
  if(chop){
   path(q,'#291618',3.1,x,y-2,(x+X)/2,y-1,X+6,Y-2);
   path(q,'#624331',1.1,x,y-3,(x+X)/2,y-2,X+6,Y-3);
   path(q,'#291618',3,x+1,y+1,(x+X)/2,y+2,X+6,Y+2)
  }else{
   const r=a.rest||0,set=a.date.together,len=hypot(X-x,Y-y);
   const theta0=Math.atan2(Y-y,X-x)+r*.35,theta=mix(theta0,-.29,set);
   const startX=x+len*(cos(theta0)-cos(theta)),startY=y+len*(sin(theta0)-sin(theta));
   // The warm metal picks up the colour of the cloth. One small piece
   // of alternating cream and sponge comes from the dessert on the table.
   q.save();q.translate(startX,startY);q.rotate(theta);
   path(q,'#623622',2.85,0,.2,len*.52,-1.81,len,.7);
   path(q,'#d5c3ad',1.76,0,-.49,len*.55,-2.37,len,.1);
   path(q,'#fff2cf',.68,2,-1,len*.56,-2.31,len*.8,-.39);
   path(q,'#795343',2.6,len-3,0,len+2,1,len+9,-5);
   path(q,'#e3c3a5',1.06,len-4,-.88,len+2,.14,len+9,-6);
   q.translate(len+3,-3.1);q.rotate(-theta*.74);
   q.beginPath();q.moveTo(-5.9,-2);q.lineTo(-3.3,-5.79);q.lineTo(1.9,-5.96);q.lineTo(5.41,-3.92);
   q.lineTo(5.83,-1.72);q.lineTo(4.87,1.43);q.lineTo(-.82,1.41);q.lineTo(-5.91,.47);q.closePath();q.clip();
   q.drawImage(im,408,627+235,34,23,-6,-6.29,12,8.2);
   path(q,'#49210bba',1.93,-7,-4.5,0,-5.48,6,-4.05);
   path(q,'#fff2d7bd',.85,-4,-2.8,-1,-2.47,3,-2.21);
   q.restore();
   return
  }
  // Different strand lengths and delays keep the cooked noodles from
  // moving as a bundle of straight lines. Their tails stay in the soup.
  const palette=['#a56725','#d4973d','#ac692d','#efba63','#b37a2f','#d69842','#bf772d','#e7ae51','#dba048'];
  for(let i=0;i<9;i++){
   const dx=(i*5%9)*1.5-6,A=X+dx,B=Y-3.8+1.85*sin(i*3.7);
   const endX=261+.77*dx+1.8*sin(t*3-i),D=198+1.5*sin(i);
   const sway=3.17*sin(t*3.1+i*1.28),lag=1.93*sin(t*4.53-i*.42);
   q.beginPath();q.moveTo(A-1.41,B+3);
   q.bezierCurveTo(A-1.5,B-1.6,A+2,B-.62,A+1,B+3.05);
   for(let j=1;j<=11;j++){
    const a=j/11,u=a*.93+.07;
    const wind=sin(Math.PI*a)*(sway+1.59*sin(u*9+i+lag)+lag*sin(2.9*u));
    q.lineTo(mix(A+1,endX,a)+wind,mix(B,D,u))
   }
   q.strokeStyle='#61330bb3';q.lineWidth=2.77;q.stroke();
   q.strokeStyle=palette[i];q.lineWidth=2.16;q.stroke();
   q.strokeStyle=i%3?'#ffde915e':'#fde3a742';q.lineWidth=.87;q.stroke();
   bead(q,A+.6,B+1,.94,.62,'#fff0c180')
  }
 }
 function imageOf(pixels,h){
  return buf(N,h,c=>{
   const data=c.createImageData(N,h);new Uint32Array(data.data.buffer).set(pixels);c.putImageData(data,0,0)
  })
 }
 function prepare(im,s){
  const data=buf(N,N,c=>c.drawImage(im,s%2*im.width*.5,(s>>1)*im.height*.5,im.width*.5,im.height*.5,0,0,N,N));
  const bits=data.getContext('2d').getImageData(0,0,N,N);
  if(!bits?.data)return;
  const all=new Uint32Array(bits.data.buffer),layer=all.subarray(0,N*bottom);
  // Albedo for the round side of the forearm, sampled from the same
  // actor before separating the wrist from the hidden upper arm.
  const skin=s===2?new Uint32Array(64*20):null;
  if(skin)for(let j=0;j<64;j++)for(let i=0;i<20;i++){
   skin[j*20+i]=all[N*(168+j)+386+i]
  }
  const {fixed,arm,anchor}=matte(layer,s);
  const props=new Uint32Array(N*N);props.set(fixed);props.set(all.subarray(N*bottom),N*bottom);
  const front=imageOf(props,N);
  if(s===2){
   const q=front.getContext('2d');q.drawImage(im,263,627+135,111,110,309,219,38,38)
  }
  return {im,s,layer,arm,anchor,skin,front}
 }
 function fitting(im,s){
  if(!wardrobe||wardrobe.im!==im||wardrobe.s!==s)wardrobe=prepare(im,s);
  return wardrobe
 }
 // The lift exposes the underside of the jaw beside the hanging curl.
 // Round the turn from neck to shoulder on the café material, leaving
 // the curl and the gap above the shoulder open to the background.
 function neckline(layer){
  const edge=[129,439,131,443,133,446,135,447.4,137,447.7,139,445,141,438];
  for(let y=130;y<146;y++)for(let x=438;x<461;x++){
   const k=y*N+x,p=layer[k],d=x-boundary(edge,y);
   if(d<-.5)continue;
   const w=smooth(x,461,453)*smooth(y,129,132)*smooth(y,146,141)*smooth(x,438,446);
   const light=169-38*smooth(y,130,141)+1.2*sin(x*53.4+y*13.2);
   const tone=0xff000000|(light|0)|((light-69)<<8)|((light-106)<<16);
   const a=max(p>>>24,floor(255*clip(d+.5)));
   layer[k]=(a<<24)|(blendRGB(p,tone,(p>>>24)>170?w:1)&0xffffff)
  }
  return layer
 }
 function build(im,s,small,n){
  const scale=n/N,cloth=fitting(im,s);
  if(!cloth)return;
  const {layer,arm,anchor,skin,front}=cloth;
  function level(pix){
   if(n===N)return pix;
   const src=imageOf(pix,bottom),h=ceil(scale*bottom)+1;
   const m=buf(n,h,c=>c.drawImage(src,0,0,n,scale*bottom));
   return new Uint32Array(m.getContext('2d').getImageData(0,0,n,h).data.buffer)
  }
  // The bench reuses the unaltered neck under a different collar.
  const lower=level(s===2?(cloth.cafe??=neckline(layer.slice())):layer),upper=level(arm);
  const parts=cast[s].map(b=>{
   const body=mesh(b,false,layer,small,anchor),hand=mesh(b,true,arm,small,anchor);
   body.texture=lower;hand.texture=upper;
   return [body,hand]
  });
  const frame=buf(n,ceil(scale*(N+top)),()=>{}),c=frame.getContext('2d');
  const height=ceil((top+bottom)*scale),out=c.createImageData(n,height);
  // Plant the bottom once. Only the upper holdouts need redrawing.
  c.drawImage(front,0,scale*top,n,n);
  const cover=buf(n,height,q=>q.drawImage(frame,0,0));
  return {im,s,n,height,scale,frame,c,out,cover,parts,skin,px:new Uint32Array(out.data.buffer),depth:new Float32Array(n*height)}
 }
 function skinLight(p,h){
  const r=max(0,min(255,(p&255)+h)),g=max(0,min(255,(p>>8&255)+h)),b=max(0,min(255,(p>>16&255)+h));
  return 0xff000000|(r|0)|(g<<8)|(b<<16)
 }
 // This wrist turns nearly end-on as the fork returns to the dessert.
 // Paint the tapered forearm between the actual solved joints. The axial
 // normal supplies the highlight on the rounded side facing the sun.
 function dessertArm({px,n,scale,height,skin,depth},a){
  const [x,y]=a.E,[wx,wy]=a.W,dx=wx-x,dy=wy-y,d2=dx*dx+dy*dy,len=sqrt(d2);
  const x0=max(0,floor((min(x,wx)-20)*scale)),x1=min(n-1,ceil((max(x,wx)+20)*scale));
  const y0=max(0,floor((min(y,wy)+top-19)*scale)),y1=min(height-1,ceil((max(y,wy)+top+19)*scale));
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
   const rx=(i+.5)/scale-x,ry=(j+.5)/scale-y-top;
   const u=clip((rx*dx+ry*dy)/max(1,d2)),radius=16.4-5.9*u+2.02*sin(u*Math.PI);
   const nx=(rx-u*dx)/radius,ny=(ry-u*dy)/radius,d=nx*nx+ny*ny;
   const alpha=clip(.5+(1-d)*.5*radius*scale),k=i+j*n;
   // Only the far upper arm has this depth. Its soft occlusion follows
   // the wrist around the bend, falling away towards the elbow.
   const behind=depth[k]<-100&&px[k]>>>24===255;
   if(behind&&d>.55&&d<1.47){
    const shade=(.06+.14*smooth(u,.1,.57))*smooth(d,.55,1.04)*smooth(d,1.47,1.04);
    px[k]=blendRGB(px[k],0xff0b183a,shade)
   }
   if(!alpha)continue;
   const warm=15.23*sqrt(max(0,1-d))-9.1*nx-7.26*ny+max(0,-nx-.55)*26;
   const side=clip(.5+.5*(ny*dx-nx*dy)/max(1,len));
   const sample=skin[floor(60.9*(1-u))*20+floor(side*18+1)];
   const light=warm-10-12*(1-u)*(1-u)-4*smooth(u,.78,1);
   const tone=skinLight(sample,light);
   // Roll the light around the elbow where both limbs overlap. Keep
   // the silhouette and the advancing wrist sharp against the table.
   if(behind)px[k]=blendRGB(px[k],tone,alpha*mix(smooth(d,1,.4),1,smooth(u,.2,.7)));
   else if(alpha===1)px[k]=tone;
   else if(px[k]>>>24)px[k]=blendRGB(px[k],tone,alpha);
   else px[k]=(tone&0xffffff)|((alpha*255)<<24)
  }
 }
 // A rounded segment between two camera-space joints. Intersect a ray
 // with the exposed side of the tapered limb. The palm and each phalanx
 // use their own depth, so the thumb can cross the curled index finger.
 function segment(rig,A,B,r0,r1,base,depthBias,skin,underpaint=false){
  const {n,height,scale,depth,px}=rig;
  const x=A[0],y=A[1],dx=B[0]-x,dy=B[1]-y,dz=B[2]-A[2],l2=max(.01,dx*dx+dy*dy);
  const left=max(0,floor(scale*min(x-r0,x+dx-r1)-1)),right=min(n-1,ceil(scale*max(x+r0,x+dx+r1)+1));
  const row0=max(0,floor(scale*(top+min(y-r0,y+dy-r1))-1)),row1=min(height-1,ceil(scale*(top+max(y+r0,y+dy+r1))+1));
  for(let row=row0;row<=row1;row++)for(let col=left;col<=right;col++){
   const rx=(col+.5)/scale-x,ry=(row+.5)/scale-y-top,t=clip((rx*dx+ry*dy)/l2);
   const r=mix(r0,r1,t),nx=(rx-t*dx)/r,ny=(ry-t*dy)/r,d=1-nx*nx-ny*ny;
   const f=clip(.5+d*r*scale*.5);if(!f)continue;
   const nz=sqrt(max(0,d)),z=depthBias+A[2]+dz*t+r*nz,k=row*n+col;
   const behind=depth[k]>z;
   if(behind&&(!underpaint||(px[k]>>>24)===255))continue;
   const grain=3.12*sin(rx*13.17+ry*41.73+sin(rx*2.2-ry*1.38)*4.3);
   let tone;
   if(skin){
    // Continue her own forearm albedo over the exposed upper arm.
    const p=skin[floor(29+31*t)*20+floor(9.5-5*nx)];
    const h=10*nz-14+26*max(0,-nx-.55)-13*max(0,ny)-7*t*t+.42*grain;
    tone=skinLight(p,h)
   }else{
    const edge=1-nz,sun=max(0,-.83*ny+.31*nx+.21*nz);
    const v=base+26*sun+14*nz-27*max(0,ny)+61*sun*sun*edge-19*edge+grain;
    const R=min(255,v+6*sun),G=min(255,v-68+4*sun),B=min(255,v-99+9*sun);
    tone=0xff000000|(R|0)|(max(0,G)<<8)|(max(0,B)<<16)
   }
   // A finger behind the palm is still visible through a partly covered
   // edge pixel. Composite beneath it without displacing the near depth.
   if(behind){
    const front=px[k]>>>24,back=(255-front)*f,alpha=front+back;
    px[k]=(Math.round(alpha)<<24)|(blendRGB(px[k],tone,back/alpha)&0xffffff);
    continue
   }
   const blend=depth[k]>50?f*mix(.28,1,smooth(z-depth[k],0,12)):f;
   px[k]=blend===1?tone:(px[k]>>>24?blendRGB(px[k],tone,blend):(tone&0xffffff)|((blend*255)<<24));
   depth[k]=z
  }
 }
 function storyPose(a){
  const {offer:h,together:m,turn,emphasis}=a.date;
  const E=[260+1.3*a.breath,229-1.2*h,-58];
  const W=[286+14.1*m-3.4*h+.64*a.breath,224-14.9*m-46*h-4.1*emphasis+.65*a.breath,0];
  W[2]=E[2]+sqrt(max(0,96*96-(W[0]-E[0])**2-(W[1]-E[1])**2));
  const pitch=.061-.118*m-.179*h+.023*sin(a.t*3.8),roll=.37+.56*turn;
  const c=cos(pitch),s=sin(pitch),v=cos(roll),u=sin(roll);
  const at=(x,y,z)=>[W[0]+x*c-s*(y*v-z*u),W[1]+x*s+c*(y*v-z*u),W[2]+y*u+z*v];
  const palm=[at(-3,0,0),at(13,.3,0),at(28,.4,-.5)],fingers=[];
  for(let i=0;i<4;i++){
   const spread=[-1.44,-.51,.47,1.37][i],size=[.96,1,.914,.75][i];
   const root=[27+(.9-abs(spread))*2.46,spread*6.15,1.13+1.12*i];
   const p=[at(...root)],open=clip((h-.04*i)*1.18);
   let [x,y,z]=root;
   for(let k=0;k<3;k++){
    const a0=spread*(.037+.067*open)-.019+(.187-.197*k)*open+.086*i*(1-open);
    const curl=(1-open)*(.08+.54*k+.074*i+.23*(1-m))+open*(.058+.06*i+.115*k+.063*i*k);
    const len=[15.62,10.68,7.65][k]*size;
    x+=len*cos(curl)*cos(a0);y+=len*sin(a0)+len*sin(curl)*.51;z+=len*sin(curl)*.72;
    p.push(at(x,y,z))
   }
   fingers.push(p)
  }
  const thumb=[at(7,-2,5),at(15,-8,8),at(25,-11-6*h,8.5),at(36-4*h,-9-17*h,6)];
  return {E,W,palm,fingers,thumb,heel:at(11,6,.9),pad:at(15,-4,6)}
 }
 // Carry one skin surface round Noé's wrist. The old overlapping
 // capsules each had a lit end, most visible when his hand came forward.
 // Join the two projected axes with a tangent arc and shade its section
 // once. Leave the actual elbow, wrist and fingertip targets in space.
 function storyWrist({px,depth,n,height,scale},{E,W,palm,pad,heel}){
  const P=palm[2],fx=W[0]-E[0],fy=W[1]-E[1],hx=P[0]-W[0],hy=P[1]-W[1];
  const fore=hypot(fx,fy),hand=hypot(hx,hy);
  const u=fx/fore,v=fy/fore,a=hx/hand,b=hy/hand;
  const bend=u*b-v*a,run=14.6,r=run*(1+u*a+v*b)/(bend||1e-6);
  const cx=-run*u-r*v,cy=-run*v+r*u;
  const side=point=>a*(point[1]-W[1])-b*(point[0]-W[0]);
  const upper=7.31-side(pad),lower=9.6+.87*side(heel);
  const joint=10.68+smooth(fore,64,25);
  const x0=max(0,floor((E[0]-20)*scale)),x1=min(n-1,ceil((P[0]+16)*scale));
  const y0=max(0,floor((min(W[1],P[1])+top-18)*scale)),y1=min(height-1,ceil((E[1]+top+20)*scale));
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
   const x=(i+.5)/scale-W[0],y=(j+.5)/scale-top-W[1];
   const l=x*u+y*v,h=x*a+y*b;
   let s,dx,dy;
   if(l<=-run){
    s=max(-fore,l);dx=x-u*s;dy=y-v*s
   }else if(h>=run){
    s=min(hand,h);dx=x-a*s;dy=y-b*s
   }else{
    const t=(l+run)/(2*run+l-h);
    s=run*(2*t-1);
    const f=1-abs(r)/max(.001,sqrt((x-cx)**2+(y-cy)**2));
    dx=(x-cx)*f;dy=(y-cy)*f
   }
   // The heel of the thumb swells away from the carpal bones. Narrow
   // towards the knuckles so the phalanges can pass in front of the pad.
   const palmWidth=mix(dy<0?upper:lower,11.51,smooth(s,15,hand));
   const taper=clip(-s/fore),belly=mix(taper,smooth(taper,0,1),.57);
   const radius=mix(joint,18.42,belly)+(palmWidth-joint)*smooth(s,-2,15);
   const nx=dx/radius,ny=dy/radius,d=1-nx*nx-ny*ny;
   const alpha=clip(.5+d*radius*scale*.5);if(!alpha)continue;
   const nz=sqrt(max(0,d)),z=142+W[2]+(s<0?(W[2]-E[2])*s/fore:(P[2]-W[2])*s/hand)+radius*nz;
   const k=j*n+i;if(depth[k]>z)continue;
   const sun=max(0,-.83*ny+.31*nx+.21*nz),edge=1-nz;
   const along=s<0?s*96/fore:s,across=dx*v-dy*u;
   const grain=2.7*sin(along*13.17+across*41.73+sin(along*2.2-across*1.38)*4.3);
   const ridge=smooth(s,-33,-8)*smooth(s,24,7);
   const light=156+5*smooth(s,-9,18)+26*sun+14*nz-27*max(0,ny)+61*sun*sun*edge-19*edge+
    ridge*(5.7*max(0,1-6.5*(ny+.36)**2)-3.44*max(0,1-4*ny*ny))+grain;
   const rgb=0xff000000|min(255,light+6*sun)|(min(255,light-68+4*sun)<<8)|(min(255,light-99+9*sun)<<16);
   px[k]=alpha===1?rgb:px[k]>>>24?blendRGB(px[k],rgb,alpha):(rgb&0xffffff)|((alpha*255)<<24);
   depth[k]=z
  }
 }
 function storyHand(rig,a){
  const pose=storyPose(a),{fingers,thumb}=pose;
  const skin=(A,B,x,y,h)=>segment(rig,A,B,x,y,h,142,null,true);
  storyWrist(rig,pose);
  const radius=[5.13,4.02,3.48,2.81];
  for(let i=0;i<4;i++){
   const p=fingers[i];
   for(let j=0;j<3;j++)skin(p[j],p[j+1],radius[j]-.21*i,radius[j+1]-.18*i,168+2*j-i)
  }
  skin(thumb[0],thumb[1],7.4,6.2,163);
  skin(thumb[1],thumb[2],6.2,4.33,166);
  skin(thumb[2],thumb[3],4.3,3.65,170)
 }
 function palmDetail(q,a){
  const {offer:o,together}=a.date,{W,palm,fingers,thumb}=storyPose(a);
  const [x,y]=W,[px,py]=palm[2];
  q.save();
  q.globalAlpha=.64;
  path(q,'#672e1d65',.68,x+1,y-4.2,x+1.9,y-1,x+4.5,y+2.2);
  path(q,'#8545289d',.78,x+11,y+4,x+20,py+1,x+20,py-6);
  path(q,'#ffd4a76e',.81,x+14,y+2.4,x+21,py+.7,x+21,py-6);
  path(q,'#78361e70',.83,px-1,py+5,px-3,py-1,px+.3,py-6);
  for(const p of [...fingers,thumb]){
   const [u,v]=p[1],[f,g]=p[2],[k,l]=p[3],big=p===thumb;
   const w=big?1.26:.72;
   path(q,'#72381f8c',w,u-1,v-1.72,u,v,u+.1,v+1.39);
   path(q,'#8b523972',w*.8,f-.71,g-1.5,f+.21,g,f,g+1.02);
   path(q,'#ffd7b190',w,u+1,v-2.44,(f+u)/2,g-2.29,f-1,g-1.61);
   q.save();q.translate(k,l);q.rotate(Math.atan2(l-g,k-f));
   q.globalAlpha=big?.72:.36+.1*together+.11*o;
   bead(q,-.63,-1.28,big?2.92:1.91,big?1.72:1.26,'#e1a688');
   path(q,'#ffd9c3bd',.72,-1.71,-1.96,0,-2.63,1,-1.73);
   q.restore()
  }
  q.restore()
 }
 function render(rig,t){
  const {c,n,scale,parts,cover,s}=rig;
  rig.px.fill(0);rig.depth.fill(-500);
  const actions=[acting(s,0,t),acting(s,1,t)];
  for(let j=0;j<2;j++)for(const m of parts[j]){
   if(s===2){
    const a=actions[j];
    if(!j&&m.isArm)storyHand(rig,a);
    if(j&&!m.isArm){
     // The cap of the far arm sits beneath the clavicle. Her elbow
     // remains propped even as she dips her chin to meet his hand.
     const shoulder=xyz(a.body,436,143,-34);
     const start=max(.057,clip((shoulder[1]-12.75*a.shrug+23-a.S[1])/(a.E[1]-a.S[1])));
     segment(rig,axpy(a.S,sub(a.E,a.S),start),a.E,19.31,16.47,165,-150,rig.skin)
    }
    if(j&&m.isArm)dessertArm(rig,a)
   }
   project(m,actions[j],scale);draw(rig,m)
  }
  c.putImageData(rig.out,0,0);
  c.save();c.scale(scale,scale);c.translate(0,top);c.lineCap='round';
  if(s===2&&n!==156)palmDetail(c,actions[0]);
  for(const a of actions){
   if(n!==156){expression(c,a);lipSeal(c,a,s===2&&a.b.kind==='tea')}
   utensils(c,a,rig.im)
  }
  c.restore();
  c.drawImage(cover,0,0);rig.sample=t
 }
 function paint(c,im,s,t,x,y,width,still,small){
  if(!im?.width||!cast[s]||!(width>0))return false;
  const key=s+(small==='near'?4:small?8:width<441?12:0);
  let rig=cache.get(key);
  if(!rig||rig.im!==im){
   const n=small==='near'?264:small?156:width<441?448:N;
   rig=build(im,s,small,n);if(!rig)return false;
   if(cache.size>=3&&!cache.has(key))cache.delete(cache.keys().next().value);
   cache.set(key,rig)
  }
  // Portrait holds its own simulation time. The live and frozen camera
  // must therefore evaluate exactly the same sample.
  if(rig.sample!==t)render(rig,t);
  c.drawImage(rig.frame,x-width*.5,y-width*(.986+top/N),width,width*rig.frame.height/rig.n);
  return true
 }
 // The later visit uses their same eye, jaw and wardrobe calibration.
 // A private copy of the upper material keeps its silver and linen
 // shading independent of any live café frame in the cache.
 const studio=Object.freeze({
  material:im=>fitting(im,2)?.layer.slice(),face:j=>cast[2][j],
  mesh,project,draw,socket,xyz,expression,lipSeal,segment
 });
 return {paint,steam,studio}
})();
