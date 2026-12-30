'use strict';
// The question, the pause, the answer. Local coordinates are pixels of the
// original wardrobe atlas, positive Y down, positive Z toward the audience.
// Bind each costume once. Knee, shoulder, jaw, wrist, hand and hinge move
// on different clocks. No timeline state is advanced by drawing a frame.
const PromiseScene=(()=>{
 const {sin,cos,hypot,abs,sqrt,min,max,exp,floor,atan2}=Math;
 const sat=x=>max(0,min(1,x));
 const ramp=(x,a,b)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)};
 const pulse=(x,a,b,c,d)=>ramp(x,a,b)*(1-ramp(x,c,d));
 const bell=(t,c,w)=>exp(-((t-c)**2)/(w*w));
 const cache=new Map();
 // Scans of the four costumes are not the same size. The raised knee and
 // planted front foot are independent of the rear shin pivoting on the boot.
 const fits=[
  {mid:304,ground:613,toe:[58,594],knee:[208,558],front:[313,414],
   hip:[175,398],neck:[197,174],shoulder:[179,241],elbow:[237,315],wrist:[286,255],
   eye:[223,130],mouth:[243,151],hinge:[311,209],jewel:[324,204],
   waist:[422,239],nape:[397,88],arm:[440,137],bend:[411,194],cuff:[381,143],
   iris:[365,83],lips:[365,99],chin:[383,111],hand:[344,97],
   cut:[346,97,350,96,355,97,371,109,376,103,386,115,386,135,391,146,398,163,409,182,408,199,390,212,362,184,368,142,354,125,345,110],
   base:['#594333','#bc9779','#ede2cf'],skin:['#884f3f','#d29178','#eab194']},
  {mid:315,ground:601,toe:[32,580],knee:[196,560],front:[287,414],
   hip:[160,418],neck:[204,201],shoulder:[201,277],elbow:[255,338],wrist:[292,276],
   eye:[228,159],mouth:[249,177],hinge:[314,217],jewel:[329,212],
   waist:[451,236],nape:[438,105],arm:[472,129],bend:[442,204],cuff:[424,150],
   iris:[394,86],lips:[405,105],chin:[416,115],hand:[381,99],
   cut:[381,98,386,98,391,98,408,109,411,105,424,116,428,134,429,147,435,158,438,172,438,190,445,206,428,211,410,222,387,210,395,177,393,132,382,116,380,105],
   base:['#701926','#cc394a','#fa7782'],skin:['#5d281c','#a66144','#d28869']},
  {mid:294,ground:645,toe:[34,622],knee:[164,612],front:[269,427],
   hip:[131,437],neck:[148,197],shoulder:[141,277],elbow:[215,333],wrist:[260,264],
   eye:[178,146],mouth:[198,166],hinge:[282,217],jewel:[299,211],
   waist:[420,245],nape:[395,104],arm:[431,128],bend:[396,207],cuff:[376,151],
   iris:[348,87],lips:[361,104],chin:[375,115],hand:[337,98],
   cut:[337,98,341,98,344,98,361,110,369,105,375,106,386,117,386,144,388,161,389,185,393,200,389,218,364,221,345,193,355,170,351,129,342,120,337,106],
   base:['#704329','#c88929','#f2c762'],skin:['#743723','#bd7652','#e6a680']},
  {mid:314,ground:639,toe:[22,616],knee:[201,587],front:[309,429],
   hip:[175,429],neck:[199,196],shoulder:[190,270],elbow:[251,337],wrist:[296,252],
   eye:[226,153],mouth:[246,172],hinge:[310,215],jewel:[324,209],
   waist:[419,246],nape:[412,98],arm:[441,132],bend:[401,203],cuff:[393,140],
   iris:[375,83],lips:[385,102],chin:[399,113],hand:[365,94],
   cut:[365,94,371,94,377,96,389,106,392,103,401,111,403,127,400,149,398,165,399,184,397,203,390,215,366,213,372,181,378,135,367,111,364,99],
   base:['#493956','#a599ba','#ebe0f3'],skin:['#72392c','#c58068','#eda88e']}
 ];
 // In a side view the forearm can travel into depth considerably while the
 // wrist hardly moves in projection. Solve the missing component from the
 // calibrated length, never scale the radius of the forearm by that amount.
 function bone(A,B,a,root,span,depth,sign){
  const dx=B[0]-A[0],dy=B[1]-A[1],r=hypot(dx,dy),len=hypot(r,depth);
  const angle=atan2(dy,dx)+a,reach=min(r*span,len-.02);
  return [root[0]+reach*cos(angle),root[1]+reach*sin(angle),root[2]+sign*sqrt(len*len-reach*reach)]
 }
 function rotate(p,o,roll,yaw=0,at=o){
  const a=p[0]-o[0],b=p[1]-o[1],d=p[2]||0;
  const v=cos(roll)*a-sin(roll)*b;
  return [at[0]+v*cos(yaw)+sin(yaw)*d,at[1]+a*sin(roll)+b*cos(roll),(at[2]||0)+d*cos(yaw)-v*sin(yaw)]
 }
 function blink(t,a,b,c,d){
  const one=k=>pulse(t,k-.055,k+.008,k+.027,k+.134);
  // After the scripted beats, each partner has an independent phase
  // and an irregular interval. Scrubbing never consumes a random number.
  const first=a>1?12.72:13.604,span=a>1?4.59:5.136;
  const n=max(0,floor((t-first+1)/span));
  return max(one(a),one(b),one(c),one(d),one(first+n*span+.372*sin(n*(a+1.34))))
 }
 // UV islands for the tailored jackets, shoes and sleeves. Each outline
 // lies in the source wardrobe, before any movement of the wearer.
 const tailoring=[
  {ankle:[274,555],heel:[76,541],toe:[62,608],stand:[230,324],
   hem:[70,505,117,532,136,530,156,451,184,377,218,387,257,384,272,372],
   sole:[250,523,318,531,343,578,337,597,244,595,245,553],
   arm:[147,219,175,202,202,217,221,241,226,265,244,291,262,250,308,212,348,206,347,254,329,288,273,358,228,357,185,323,149,276],
   shirt:[161,298,56,50],patch:[170,462,46,59],dye:['#131216','#292427','#372f34','#1a151b']},
  {ankle:[266,555],heel:[56,532],toe:[42,598],stand:[219,321],
   hem:[81,461,126,475,178,490,193,487,200,460,217,452,224,444,224,411,235,358],
   sole:[254,499,302,499,283,529,338,575,346,599,220,600,227,546,247,533],
   arm:[155,252,178,227,211,235,226,252,223,273,246,307,275,272,307,219,348,211,364,260,276,376,244,366,190,323,161,306],
   shirt:[153,321,41,68],patch:[155,499,52,49],dye:['#74544b','#b99a8e','#e0cdc9','#997972']},
  {ankle:[231,595],heel:[50,554],toe:[37,636],stand:[196,346],
   hem:[51,483,72,499,88,482,114,451,117,438,125,442,144,427,160,409,169,401,184,396,199,393,204,372],
   sole:[212,577,245,577,246,589,319,615,322,648,185,646,188,613,197,602,201,598],
   arm:[104,257,117,246,137,239,152,241,170,249,183,266,210,309,232,285,262,246,291,212,326,210,321,269,251,365,214,367,165,342,116,304],
   shirt:[107,325,49,56],patch:[137,506,48,53],dye:['#11131b','#20202c','#34333e','#1a1923']},
  {ankle:[275,591],heel:[59,559],toe:[29,636],stand:[222,340],
   hem:[94,445,122,459,164,458,183,437,207,384,231,380,258,380],
   sole:[250,515,317,518,352,610,354,636,226,639,232,573],
   arm:[146,227,180,213,206,222,219,251,233,274,256,300,288,246,315,218,350,209,364,258,286,356,262,362,202,332,168,293],
   shirt:[169,322,36,49],patch:[154,482,59,55],dye:['#111114','#232429','#363538','#131319']}
 ];
 const mix=(x,y,k)=>x+(y-x)*k;
 // Two supports. The leading foot carries the body, then the other shoe
 // leaves the ground heel first. Its toe lands before the knee. The third
 // coordinate solves the unobserved depth at each link from its length.
 function hinge(a,b,u,v,x,y,side){
  const h=hypot(x-a[0],y-a[1]),j=hypot(x-b[0],y-b[1]);
  const l=min(1,(u-.001)/max(h,.01));
  let X=mix(a[0],x,l),Y=mix(a[1],y,l);
  if(j>v-.001){
   const ratio=min(1,(v-.001)/hypot(X-b[0],Y-b[1]));
   X=mix(b[0],X,ratio);Y=mix(b[1],Y,ratio)
  }
  const d=sqrt(max(0,u*u-(X-a[0])**2-(Y-a[1])**2));
  const e=sqrt(max(0,v*v-(X-b[0])**2-(Y-b[1])**2));
  return {knee:[X,Y,side*d],ankle:[b[0],b[1],side*(d-e)]}
 }
 function balance(s,f,a,root,clock){
  const step=ramp(clock,.34,1.175),fold=ramp(clock,.188,1.512);
  const plant=ramp(clock,.722,1.473),heel=ramp(clock,.22,1.141);
  const roll=-1.553*(1-heel);
  const toe=[mix(a.ankle[0]-48,a.toe[0],step),a.toe[1]+[24,33,18,29][s]*sin(roll)-22*bell(clock,.74,.189)*pulse(clock,.34,.52,.877,1.14),0];
  if(s===2){
   // The loaded loafer pivots on a rounded toe. Compensate for the
   // support point moving along the sole as the heel comes up.
   toe[0]=mix(192,37,step);toe[1]=641+5.4*heel-22*bell(clock,.74,.189)*pulse(clock,.34,.52,.877,1.14)
  }
  const rear=s===2?rotate(a.ankle,[315,640],1.196*heel,0,toe):rotate(a.heel,a.toe,roll,0,toe);
  // The linen trousers wrap the knee with 31 units of compressed cloth.
  // Keep the planted knee still while the pelvis responds to breathing.
  const free=s===2?1-plant:1;
  const near=hinge(root,rear,...[[168,138],[151,149],[185,146],[169,149]][s],
   mix((root[0]+rear[0])*.5+11,f.knee[0],s===2?max(fold,plant):fold)+43*bell(clock,.828,.356)*free,
   mix((root[1]+rear[1])*.5,f.knee[1],plant)-17*bell(clock,.782,.315)*free,1);
  const far=hinge(root,a.ankle,...[[152,159],[145,158],[155,180],[145,173]][s],
   mix(a.ankle[0]-1,f.front[0],ramp(clock,.17,1.075))+11*bell(clock,.752,.337),
   mix((root[1]+a.ankle[1])*.5,f.front[1],fold)-11*bell(clock,.88,.29),-1);
  return {toe,roll,near,far,plant,step}
 }
 // Analytic two-bone solve with a pole below the hand. Bone lengths
 // include the measured depth of the wardrobe, not just its projection.
 function reach(A,wrist,u,v,side,pole){
  let x=wrist[0]-A[0],y=wrist[1]-A[1],z=wrist[2]-A[2];
  const length=hypot(x,y,z),d=min(u+v-.1,max(abs(u-v)+.1,length));
  x=x/length;y=y/length;z=z/length;
  const w=[A[0]+x*d,A[1]+y*d,A[2]+z*d];
  // A slight backward bias avoids a singularity at a straight wrist.
  const [i,j,k]=pole||[-.24*side,.77,.55],proj=i*x+j*y+k*z;
  const X=i-proj*x,Y=j-proj*y,Z=k-proj*z;
  const q=(u*u+d*d-v*v)/(2*d),r=sqrt(max(0,u*u-q*q))/max(1e-7,hypot(X,Y,Z));
  return {joint:[A[0]+x*q+X*r,A[1]+y*q+Y*r,A[2]+z*q+Z*r],end:w}
 }
 function length(a,b,z){return hypot(a[0]-b[0],a[1]-b[1],z)}
 function exchange(P,s,f){
  const {clock:at,he,she}=P;
  const handover=ramp(at,6.37,7.795),boxAway=ramp(at,7.32,8.175);
  P.rise=ramp(at,8.39,10.18);P.exchange=handover;P.ringOut=boxAway;
  const before=1-ramp(at,-1.51,.212);
  const close=1-ramp(at,13.12,16.64);
  const hold=handover*close;
  const t=P.t;
  if(before>.00001){
   const shy=before*bell(t,-4.46,.934);
   he.blink=max(he.blink,bell(t,-5.713,.081),bell(t,-2.13,.073));
   she.blink=max(she.blink,bell(t,-6.52,.091),bell(t,-9.16,.07),bell(t,-2.744,.083));
   he.pitch+=shy*.294-.065*before*cos(t*2.1);
   he.turn+=.27*shy;
   he.jaw+=before*(.74+.68*cos(t*11.55))*(.8+.8*sin(t*2.3));
   she.tilt-=.081*shy+.049*before*sin(2.07*t);she.jaw+=before*bell(t,-7.997,.646)*1.57;
   const nervous=s===2?bell(t,-7.93,.665)+.72*bell(t,-4.47,.473):0;
   const b=he.shoulder,v=b[1]+155+4*cos(t*1.463)-12*nervous;
   const left=[b[0]+(s===2?32:21)+3*sin(t*1.63)+9*nervous,v-(s===2?9:0),8];
   const target=left.map((x,i)=>mix(he.wrist[i],x,before));
   const pos=reach(b,target,length(f.shoulder,f.elbow,27),length(f.elbow,f.wrist,54),1);
   he.elbow=pos.joint.map((x,i)=>mix(he.elbow[i],x,before));he.wrist=pos.end;
   he.level+=(.48-.135*nervous)*before;
   he.hinge=rotate(f.hinge,f.wrist,he.level,0,he.wrist);
   he.jewel=rotate(f.jewel,f.wrist,he.level,0,he.wrist);
   return
  }
  if(!handover)return;
  const up=P.rise;
  he.pitch+=.573*up-.072*hold;he.turn+=.03*hold;
  she.tilt+=.259*up-.07*hold;
  he.bow-=.062*up;
  const flow=sin(.933*t);
  const mid=he.shoulder[0]*.482+she.arm[0]*.518;
  const X=mid+1.64*sin(t*.92)+10.7*hold*(1-up);
  const Y=mix(.49*he.shoulder[1]+.51*she.arm[1]+16,211+3.11*flow,up);
  const target=[X,Y,-12];
  const relaxed=s===2?1-close:0;
  he.level=mix(he.level,.32+.13*up+.04*sin(1.47*t)+1.53*relaxed,handover);
  const hand=rotate(f.wrist,f.hinge,he.level,0,target);
  // At the end the box closes and he rests both hands lower. The
  // finger with the band remains with her when their hands part.
  const goal=hand.map((x,i)=>mix(he.wrist[i],mix([he.shoulder[0]+47-relaxed*24,he.shoulder[1]+142+4*flow+relaxed*33,0][i],x,close),handover));
  const arm=reach(he.shoulder,goal,length(f.shoulder,f.elbow,27),length(f.elbow,f.wrist,54),1);
  he.elbow=arm.joint.map((x,i)=>mix(he.elbow[i],x,handover));he.wrist=arm.end;
  he.hinge=rotate(f.hinge,f.wrist,he.level,0,he.wrist);he.jewel=rotate(f.jewel,f.wrist,he.level,0,he.wrist);
  const settle=[she.nape[0]-56+flow*4,she.nape[1]+80+3*sin(t*1.63),-8];
  const aim=he.hinge.map((x,i)=>mix(settle[i],x+[0,-5.4,7][i],close));
  const tilt=mix(-.16-.026*flow,-.793+.061*cos(1.75*t),close);
  she.handRoll=mix(she.handRoll,tilt,handover);
  const end=rotate(f.cuff,f.hand,tilt,0,aim);
  const want=end.map((x,i)=>mix(she.cuff[i],x,handover));
  const other=reach(she.arm,want,length(f.arm,f.bend,46),length(f.bend,f.cuff,45),-1);
  she.bend=other.joint.map((x,i)=>mix(she.bend[i],x,handover));she.cuff=other.end;
  she.palm=rotate(f.hand,f.cuff,she.handRoll,0,she.cuff);
  const inspect=up*(1-close)*(.5+.5*sin(.79*t))**2;
  she.tilt+=inspect*.274;she.look-=inspect;
  he.blink=max(he.blink,bell(at,8.47,.102),bell(at,10.522,.078));
  she.blink=max(she.blink,bell(at,7.845,.093),bell(at,11.122,.085));
  she.jaw+=up*(.55+.4*sin(t*1.73))*(.52+.55*cos(10.91*t));
  he.jaw+=up*(.59-.5*sin(t*1.73))*(.82+.92*cos(11.74*t))
 }
 // The hinge pivot is shared by the case and the presenting hand. As
 // the far hand lowers the empty case, the right fingertips take the band.
 // A single piece of geometry travels to Mina's left ring finger.
 function band(P,f){
  const {clock:t,he:m,she:w}=P,edge=m.hinge;
  const pinch=ramp(t,6.41,7.19),withdraw=ramp(t,6.88,8.47);
  const take=ramp(t,7.32,8.175),hold=pinch*(1-ramp(t,13.19,14.72));
  const pivot=[mix(edge[0]-18*pinch,m.root[0]+3,withdraw),mix(edge[1]+4+23*pinch,m.root[1]-51,withdraw),-57];
  const angle=m.level*(.9-.64*withdraw)-.43*(1-ramp(t,-1.4,.28))-.19*withdraw;
  const lid=P.reveal*(1-ramp(t,6.8,7.3));
  const seat=rotate([16,-3,0],[0,0],angle,0,pivot);
  const aim=[edge[0]+14.2,edge[1]-1.4,-9];
  // As their hands meet, the crown crosses the fingertip first. The band
  // then slides along the finger, rather than fading from one pose to another.
  const insert=ramp(t,7.63,8.175);
  const x=mix(f.hand[0]+2,f.cuff[0],.309*insert);
  const y=mix(f.hand[1]+5,f.cuff[1],.31*insert);
  const finger=rotate([x,y,3],f.cuff,w.handRoll,0,w.cuff);
  const point=seat.map((q,i)=>mix(mix(q,aim[i],pinch),finger[i],ramp(t,7.33,7.795)));
  // The left arm is behind the right sleeve. Carry the box physically back
  // behind his torso after the handoff, where the shirt occludes it.
  const shoulder=[m.shoulder[0]+18,m.shoulder[1]+2,-44];
  const wrist=rotate([-27,25,-2],[0,0],angle,0,pivot);
  const arm=reach(shoulder,wrist,111,108,1);
  return {pivot,angle,lid,point,take,insert,hold,withdraw,shoulder,wrist:arm.end,elbow:arm.joint}
 }
 function pose(s,clock){
  const at=clock;
  // A planted rear toe carries the push back up after the band is on.
  // The shoulders take a different path from the descent.
  if(clock>8.39)clock=max(0,1.622*(10.18-clock)/1.79);
  const f=fits[s],a=tailoring[s],t=at-.959,down=1-ramp(clock,.215,1.505);
  const waitForIt=1-ramp(at,.117,1.426),brace=bell(clock,.745,.33);
  const carry=1-ramp(at,.778,1.692);
  const offer=ramp(t,.29,1.51),reveal=ramp(t,.77,1.285);
  const held=pulse(t,1.305,1.927,4.09,5.43);
  const breath=sin(t*1.62+.7),laugh=bell(t,3.49,.14)+.64*bell(t,3.84,.105);
  const pause=pulse(t,1.14,1.69,2.26,2.93),yes=bell(t,2.955,.198)+.67*bell(t,3.436,.152);
  const inspect=pulse(t,4.38,5.94,6.76,7.91);
  const after=ramp(t,7,8),again=after*(.5+.5*sin(t*.95-1.36))**3;
  const glance=inspect+.77*again;
  const kneel=(f.hip[1]-a.stand[1])*down-2.8*bell(t,.58,.128);
  const wait=1-offer,release=ramp(t,3.19,4.1);
  const dip=bell(t,3.8,.242)+.36*bell(t,4.214,.16);
  const bow=-.099*waitForIt+.134*brace+.089*wait-.045*offer+.084*release+.041*glance+.019*dip+.007*sin(t*1.54);
  const settle=.87*sin(1.45*t)-1.35*bell(t,2.2,.68)+1.25*release;
  const root=[mix(f.hip[0],a.stand[0],1-ramp(clock,.21,1.182))-9*brace,f.hip[1]-kneel+settle,0];
  if(s===2){
   // Settle his weight onto the front loafer before stepping back. The
   // supporting heel and toe are constrained independently in balance().
   const standing=1-ramp(at,-.64,.27);
   root[0]+=standing*(2.8*sin(t*.91)+3.6*bell(at,-7.21,1.33)-3.2*bell(at,-4.43,.97))
    +6.3*bell(at,-.19,.354)
  }
  const legs=balance(s,f,a,root,clock);
  const shoulder=rotate(f.shoulder,f.hip,bow,0,root);
  const neck=rotate(f.neck,f.hip,bow,0,root);
  const pitch=.21*waitForIt+.091*brace+.432*(1-ramp(t,.55,1.43))+.163*dip+.27*pulse(t,4.75,5.54,6.28,7.07)+
   .13*again+.018*sin(t*2.42)-.031*pause;
  const turn=.118*wait-.058*offer+.074*glance+.023*sin(t*1.7);
  const elbow=bone(f.shoulder,f.elbow,.443*carry+.342*wait-.042*offer+.09*release-.139*glance+.012*sin(t*1.62),
   shoulder,1-.09*wait+.078*carry,27,1);
  const wrist=bone(f.elbow,f.wrist,1.027*carry+.575*wait-.077*offer+.089*release-.085*glance+.016*sin(t*2.52),
   elbow,1-.208*wait+.173*carry+.017*pause,54,-1);
  const level=.224*carry+.064*wait-.066*reveal+.066*glance+.022*breath-.014*release;
  const jewel=rotate(f.jewel,f.wrist,level,0,wrist),hinge=rotate(f.hinge,f.wrist,level,0,wrist);
  const lead=1-ramp(t,.53,.77);
  const he={root,bow,neck,shoulder,elbow,wrist,level,turn,pitch,hinge,jewel,kneel,legs,
   blink:blink(t,.58,2.705,4.196,7.382),look:lead*(1-waitForIt)+.86*glance,
   jaw:2.7*bell(t,1.352,.141)+1.6*bell(t,1.634,.062)+2.65*bell(t,1.89,.13)+1.93*bell(t,2.168,.081)+2.5*dip+.43*release};
  // Her eyes leave the box before she raises her head. The shoulders catch
  // the breath first, then the wrists come to her face. Two unequal nods,
  // a short laugh, and finally a shared look at the ring.
  const start=1-ramp(t,.45,1.27),gasp=bell(t,1.672,.311);
  const lean=.066*start-.058*(1-start)+.121*pause-.098*glance-.022*yes+.01*breath;
  const sway=4.3*start+6.5*pause-4.9*glance+2.5*after*sin(t*.765);
  const waist=[f.waist[0]+sway,f.waist[1]+.8*breath+.8*yes,0];
  const arm=rotate(f.arm,f.waist,lean,0,waist),nape=rotate(f.nape,f.waist,lean,0,waist);
  const inhale=1.42*breath+6.9*gasp+2.3*pause+2.76*laugh-1.6*glance;
  arm[1]-=inhale;nape[1]-=inhale*.562;
  const tilt=.279*waitForIt+.063*start-.087*bell(t,1.062,.284)+.064*gasp-.122*yes+.056*bell(t,3.202,.123)
   +.081*bell(t,4.06,.387)-.092*glance+.017*sin(t*2.021);
  const yaw=.063*start+.052*gasp-.085*glance+.036*sin(t*2.19);
  const smile=rotate(f.lips,f.nape,tilt+lean,yaw,nape);
  const free=1-held;
  const lower=1-ramp(at,1.225,2.779);
  const bend=bone(f.arm,f.bend,-.07*free-.073*lower+.037*gasp+.035*yes-.034*glance,arm,1-.039*held,46,1);
  // Hands first rest against the skirt, well below a box she hasn't noticed.
  const rest=s===2?1-ramp(at,.766,2.09):0;
  const answer=rest*(bell(at,-7.62,.623)+.65*bell(at,-3.6,.682));
  const handRoll=lean+tilt*held-(s===1?.394:.83)*lower-.089*free+.099*glance-.052*bell(t,1.67,.2)-.936*rest+.121*answer;
  const grasp=rotate(f.cuff,f.nape,lean+tilt*held,yaw,nape);
  // Keep the joined fingertips just off the cheek. During the release
  // they settle at the sternum. Depth takes up the foreshortening.
  const dx=grasp[0]-bend[0]-free*(4+7*glance)-(s===1?8:22)*lower+.9*held+37*rest;
  const dy=grasp[1]-bend[1]+free*(29+5*start+6*glance)+(s===1?36:58)*lower-3.33*held+29*rest-5*answer;
  const r=hypot(dx,dy),bound=hypot(f.cuff[0]-f.bend[0],f.cuff[1]-f.bend[1]);
  const cuff=bone(f.bend,f.cuff,atan2(dy,dx)-atan2(f.cuff[1]-f.bend[1],f.cuff[0]-f.bend[0]),
   bend,r/bound,45,-1);
  const palm=rotate(f.hand,f.cuff,handRoll,0,cuff);
  const she={waist,lean,arm,nape,inhale,bend,cuff,handRoll,palm,smile,tilt,yaw,sway,
   blink:blink(t,1.413,2.966,5.09,8.393),look:1-waitForIt-pulse(t,1.73,2.01,4.55,4.97)+after*(again-1),
   jaw:1.42*held+3.05*gasp+2.44*laugh+.84*glance,
   hair:sin(t*2.08)*2.77+5.43*bell(t,1.98,.27)-3.3*bell(t,2.34,.21)-2.91*bell(t,3.21,.216),
   skirt:sin(1.73*t)*3.45+1.84*sin(t*2.5-.43)+3.4*bell(t,2.37,.6)};
  const P={he,she,t,clock:at,offer,reveal,held,yes,inspect};
  exchange(P,s,f);
  if(s===2){
   P.band=band(P,f);
   // The right hand comes to rest below the collarbone as the left hand
   // reaches out. Keep the two bracelets with their own wrists.
   const freeHand=ramp(at,5.29,6.94);
   const shoulder=[she.arm[0]-18,she.arm[1]+13,-39];
   const anchor=[she.nape[0]-15+1.72*breath,she.nape[1]+78+.52*she.inhale+1.85*sin(t*1.3),-95];
   // Before the question she lays her left fingers over her other hand.
   // Release those fingers first, with the right wrist leading the gasp.
   const gather=1-ramp(at,.71,1.87),lift=bell(at,1.575,.33);
   const offset=[-7-gather*(27+1.7*breath),2-11*gather-8*lift-4*answer,-18-13*gather];
   const goal=she.cuff.map((q,i)=>mix(q+offset[i],anchor[i],freeHand));
   // Lead with the elbow when her arms are resting in front of
   // the dress. As the wrists rise the far shoulder stays in profile.
   const far=reach(shoulder,goal,93,74,1,[.11-.832*gather-.31*freeHand,.91,-.54]);
   const turnBack=-.685*gather-.17*answer+.114*lift;
   P.reply={shoulder,elbow:far.joint,wrist:far.end,angle:mix(she.handRoll+turnBack,.227+.032*breath,freeHand),freeHand};
   she.curl=rest*(.17+.026*breath+.119*answer)+.093*lift;
   he.curl=.286*ramp(at,14.72,16.48);
   // Small changes in the brow, cheek and corners of the mouth lead the
   // larger head motions. Keep these in wardrobe space for a moving face.
   he.brow=1.29*pulse(t,.85,1.24,2.17,2.81)+.72*bell(t,-4.08,.57)+.56*bell(at,8.15,.46);
   she.brow=1.91*gasp+.6*answer+.83*bell(at,7.21,.39);
   he.cheek=.83*dip+.52*bell(t,-7.7,.86)+.43*bell(at,10.99,.283);
   she.cheek=1.32*laugh+.83*yes+.7*answer+.67*bell(at,10.98,.419);
   const afterYes=ramp(at,3.96,4.75);
   he.aperture=sat(.09+.42*afterYes+.43*he.jaw+.62*he.cheek+.12*sin(2.7*t));
   she.aperture=sat(.23+.32*afterYes+.33*she.jaw+.59*she.cheek+.12*cos(t*2.31))
  }
  return P
 }

 // Each visible part has its own UV island. Continue the jaw, lining and
 // shorter far sleeve underneath the hands before moving them off the face.
 function polygon(c,coords,fill){
  c.fillStyle=fill;c.beginPath();c.moveTo(coords[0],coords[1]);
  for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fill()
 }
 function ellipse(c,x,y,u,v,fill,roll=0){
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,u,v,roll,0,2*Math.PI);c.fill()
 }
 function gradient(c,x,y,u,v,colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g
 }
 // The original fingers cover the underside of the nose, part of the
 // mouth and the jaw. Finish that profile on the face before binding it.
 // The arm can then move independently, even when the head turns.
 function profile(c){
  c.save();c.globalCompositeOperation='destination-over';
  c.fillStyle=gradient(c,333,95,341,101,['#392317','#674230','#332017']);
  c.beginPath();c.moveTo(331,94);c.lineTo(341,90);c.lineTo(342,97);
  c.quadraticCurveTo(338,98,335,105);c.closePath();c.fill();
  c.fillStyle=gradient(c,347,99,364,114,['#a0644f','#b66d50','#cb8463','#995d44']);
  c.beginPath();c.moveTo(342,91);c.lineTo(367,98);c.lineTo(384,105);
  c.quadraticCurveTo(376,111,368,117);
  c.bezierCurveTo(362,121,358,120,356.5,116);
  c.quadraticCurveTo(356,114,353.4,113);
  c.quadraticCurveTo(351.3,112.4,351.6,110.4);
  c.quadraticCurveTo(349.2,109,350.2,106.8);
  c.lineTo(346.4,103);c.lineTo(342,102);c.closePath();c.fill();
  c.globalCompositeOperation='source-over';
  c.fillStyle=gradient(c,344,94,347,104,['#bb725200','#b57b60','#c27f64','#ab684f','#8b5037']);
  c.beginPath();c.moveTo(341.4,93.6);
  c.bezierCurveTo(342.3,98,340.2,99.3,341.3,101.7);
  c.bezierCurveTo(343.5,104.7,348,101,350.2,102.2);
  c.lineTo(352,99);c.lineTo(349,93);c.closePath();c.fill();
  ellipse(c,343.4,100.4,2.3,1.35,'#ffbc993c',-.47);
  c.globalCompositeOperation='source-atop';
  c.fillStyle=gradient(c,347,101,353,106,['#753f30','#a4644c','#c2836b','#b96658']);
  c.beginPath();c.moveTo(346,103);c.lineTo(352,100);c.lineTo(355.5,104);
  c.quadraticCurveTo(350,109,348,109);c.closePath();c.fill();
  ellipse(c,350.4,101.1,2.81,1,'#6b3326b5',-.32);
  ellipse(c,351.6,100.75,1.44,.69,'#4e1c14d2',-.46);
  ellipse(c,350.4,99.35,1.8,.63,'#ffae8036',-.34);
  c.fillStyle=gradient(c,350,108,357,109,['#984939','#9b463d','#75302644']);
  c.beginPath();c.moveTo(348,109.7);c.quadraticCurveTo(351.2,106.2,358.4,103.8);
  c.lineTo(356,107);c.lineTo(354.2,108.5);c.lineTo(350,110.2);c.closePath();c.fill();
  ellipse(c,354.5,109.2,3.6,.65,'#6926239a',-.46);
  ellipse(c,354.8,110.8,3.4,1.08,'#cd746592',-.44);
  ellipse(c,354.2,110.5,1.84,.51,'#ffb2925c',-.44);
  c.restore()
 }
 // Work in atlas coordinates on small patches of the two hand layers.
 // The worker and direct draw path bake the same masks, once per rig.
 function patch(pixels,n,l,u,w,h,draw){
  const c=buf(w,h,()=>{}).getContext('2d'),part=c.createImageData(w,h);
  const area=new Uint32Array(part.data.buffer);
  for(let j=0;j<h;j++){
   const i=(j+u)*n+l;area.set(pixels.subarray(i,i+w),j*w)
  }
  c.putImageData(part,0,0);c.translate(-l,-u);draw(c);
  const result=new Uint32Array(c.getImageData(0,0,w,h).data.buffer);
  // A boundary crossing another moving layer writes a single depth value.
  // As with the shirt, prevent translucent samples opening a pinhole in it.
  for(let i=0;i<result.length;i++)result[i]=(result[i]>>>24)<138?0:result[i]|0xff000000;
  for(let j=0;j<h;j++)pixels.set(result.subarray(j*w,j*w+w),(j+u)*n+l)
 }
 // Remove the notches left by the velvet case in his finger pads.
 function pads(c){
  c.globalCompositeOperation='destination-over';
  c.fillStyle=gradient(c,282,218,287,225,['#dfab8b','#b7795a','#8c4c36']);
  c.beginPath();c.moveTo(278,229);
  c.bezierCurveTo(282,216,288.4,216.5,289.3,221);
  c.quadraticCurveTo(290.1,225,282,228);c.fill();
  c.fillStyle=gradient(c,308,219,310,226,['#da9f7e','#b77654','#92513a']);
  c.beginPath();c.moveTo(300,227);
  c.bezierCurveTo(304,222,308,218,312,218.7);
  c.quadraticCurveTo(316.2,220,311.4,226);c.fill();
  c.globalCompositeOperation='source-atop';
  ellipse(c,286.7,220.7,2.38,1.57,'#e5af8c86',-.49);
  ellipse(c,287,220.28,1.83,.69,'#ffdebc59',-.68);
  ellipse(c,310.9,221.6,2.6,1.51,'#d79c75a1',-.73);
  ellipse(c,310.54,221.2,1.75,.68,'#ffdeb881',-.61);
  ellipse(c,296.8,225.66,5.1,1.1,'#a9664ab4',-.073)
 }
 // Keep just the near thumb and four fingertip pads. Dark pixels from
 // the adjacent hair and nose otherwise turn with the hands.
 function fingertips(c){
  c.globalCompositeOperation='destination-over';
  c.fillStyle=gradient(c,337,102,346,110,['#b17455','#d49374','#bd8465','#925238']);
  c.beginPath();c.moveTo(339,105);c.bezierCurveTo(335.3,101.8,336.2,99.1,339,98.2);
  c.quadraticCurveTo(336.7,96.1,341,96.9);
  c.bezierCurveTo(344,97.3,351,103.6,355,107);
  c.lineTo(342,115);c.quadraticCurveTo(336,107,339,105);c.fill();
  // A soft web curves from the index knuckle towards the first thumb joint.
  c.fillStyle=gradient(c,370,115,376,121,['#9c5940','#ae6e51','#ba765a']);
  c.beginPath();c.moveTo(363,119);c.lineTo(361,110);
  c.bezierCurveTo(370,116,374.6,120,373.1,113);
  c.lineTo(378,116);c.lineTo(379,125);c.closePath();c.fill();
  c.globalCompositeOperation='source-atop';
  c.fillStyle=gradient(c,337,102,341,102,['#c68766','#b77659','#b06c4e00']);
  c.fillRect(336,100,6,5);
  for(const [x,y] of [[341,98.6],[339,101],[340.5,106.5],[343.4,114]]){
   ellipse(c,x,y,2.62,1.13,'#fbceb54b',.75);
   ellipse(c,x-.72,y-.8,1,.49,'#ffdfcc73',.72)
  }
  c.fillStyle=gradient(c,371,116,376,114,['#995636','#a86546','#b5725300']);
  c.fillRect(371,112,7,8);
  c.fillStyle=gradient(c,378,112,384,120,['#b7785800','#ae7457','#925637']);
  c.fillRect(378,110,7,14);
  ellipse(c,373.8,110.1,2.52,1.49,'#edbda688',.94);
  ellipse(c,373.6,109.4,1.4,.56,'#ffead963',.84);
  ellipse(c,376.3,114.6,2.4,.86,'#edb59755',1.07);
  ellipse(c,379.2,117.8,1.6,.45,'#6129146c',-.66);
  ellipse(c,377,123.2,3.6,.67,'#763a205c',.83);
 }
 function lining(c,s,f,im){
  const [x,y]=f.lips,[u,v]=f.bend;
  const coat=s===0||s===3,cloth=f.base,sleeve=coat?cloth:f.skin;
  c.save();c.globalCompositeOperation='destination-over';
  if(s===2){
   // Restore the floral lining under the raised arm. The upper arm is
   // skinned separately so the fabric doesn't stretch towards her wrist.
   c.save();c.beginPath();c.moveTo(413,140);
   c.bezierCurveTo(404,150,382,158,378,176);
   c.bezierCurveTo(374,190,387,206,386,220);
   c.lineTo(378,246);c.lineTo(434,247);c.lineTo(449,178);c.closePath();c.clip();
   c.fillStyle=gradient(c,369,156,419,156,['#42230a51','#b2771e19','#74491753','#4c241465']);
   c.fillRect(365,131,91,120);c.drawImage(im,396,911,73,118,365,130,91,122);
   c.restore();
   c.fillStyle=gradient(c,380,136,447,139,['#88513a','#b67453','#ac6c4f']);
   c.beginPath();c.moveTo(392,119);c.lineTo(404,104);c.lineTo(438,115);
   c.quadraticCurveTo(457,131,449,178);c.lineTo(386,155);c.closePath();c.fill()
  }
  // Continue the lifted cuff under the elbow. The portion behind the
  // forearm is always in shade, even when the hands are together.
  if(s!==2){
   ellipse(c,u+2,v-6,14.6,19.8,gradient(c,u-15,v,u+19,v,[sleeve[0],sleeve[1],sleeve[0]]),.304);
   ellipse(c,u+12,v-24,14.2,39,gradient(c,u-5,v-25,u+24,v-25,[sleeve[0],sleeve[1],sleeve[0]]),.494)
  }
  const a=f.waist[0],b=f.waist[1],line=coat?122:151;
  c.fillStyle=gradient(c,a-45,line,a+12,line,[cloth[1],cloth[0],cloth[1]]);
  const ux=[425,432,395,421][s]+s%2*592,uy=[280,298,291,277][s]+(s>1?618:0);
  c.beginPath();c.moveTo(a-11,line-1);
  c.bezierCurveTo(a-29,line+6,a-46,170,a-41,186);
  c.quadraticCurveTo(a-39,213,a-30,b-3);c.lineTo(a+11,b+4);c.lineTo(a+13,line);
  c.save();c.clip();
  c.fillStyle=gradient(c,a-38,line,a-7,line,['#31121d31','#290a1537','#2009184b','#381c2000']);
  c.fillRect(a-46,line-2,54,b-line+4);
  c.drawImage(im,ux,uy,48,83,a-46,line-3,60,b-line+8);
  c.restore();
  if(!coat){
   c.fillStyle=gradient(c,a-37,145,a+8,134,[sleeve[1],sleeve[0],sleeve[1]]);
   c.beginPath();c.moveTo(a-24,123);c.lineTo(a-35,166);c.lineTo(a+5,143);c.lineTo(a+8,118);c.fill()
  }
  // Fill the few pixels of cheek, lower lip and chin hidden by her hand.
  // The shadow falls toward the neck. The lip follows the original smile.
  const jaw=[
   ['#d59c83','#bc846f','#915a45','#693e2a'],
   ['#a75d41','#88432d','#7b392b','#552318'],
   ['#d19174','#be794f','#945233','#6e3727'],
   ['#d99378','#be7d6b','#9d5441','#764539']][s];
  if(s===2){
   c.fillStyle=gradient(c,363,110,383,108,['#ba7154','#a45e41','#7b4025']);
   c.beginPath();c.moveTo(363,109);c.lineTo(370,114);
   c.quadraticCurveTo(377,112,383,103);c.lineTo(381,99);c.closePath();c.fill()
  }
  c.translate(x,y);c.rotate(-.486);
  c.fillStyle=gradient(c,-8,10,19,10,jaw);
  c.beginPath();c.moveTo(-9,-15);c.lineTo(-10,-10);
  c.quadraticCurveTo(-12,-6,-8,-6);c.lineTo(-8,-3);
  c.bezierCurveTo(-10,-1,-9,1,-7,3);c.quadraticCurveTo(-8,5,-7,6);
  c.bezierCurveTo(-8,13,-4,15,3,14);c.lineTo(22,9);c.lineTo(27,-9);c.closePath();c.fill();
  c.globalCompositeOperation='source-over';
  c.fillStyle=gradient(c,-6,7,10,13,[jaw[1],jaw[0],jaw[1],jaw[2]]);
  c.beginPath();c.moveTo(-5,5);c.lineTo(8,4);c.lineTo(11,6);
  c.quadraticCurveTo(10,12,1,14);c.quadraticCurveTo(-7,16,-7,10);c.closePath();c.fill();
  c.fillStyle=gradient(c,-8,2,9,2,['#733427','#873530','#813125','#58231c']);
  c.beginPath();c.moveTo(-8,-1);c.lineTo(7,-2);c.quadraticCurveTo(1,8,-7,4);c.closePath();c.fill();
  ellipse(c,-.5,.77,6.84,1.86,'#441510de',-.134);
  ellipse(c,-2.9,.37,4.16,1.08,'#e3c1a9cc',-.071);
  ellipse(c,-1,3.54,3.6,.7,'#ffac9c69',-.15);
  ellipse(c,-3.3,6.32,3.4,.95,'#501d1c48');
  ellipse(c,-3.83,10.2,2.71,1.86,'#ffdeac18');
  c.restore()
  if(s===2)profile(c)
 }
 // Map a cropped sleeve or boot through the coordinate system of its
 // two joints. A shared collar and covered seams keep neighboring islands
 // connected throughout flexion. No global screen-space body rotation.
 function cutout(im,x,y,bounds){
  const xx=[],yy=[];
  for(let j=0;j<bounds.length;j+=2){xx.push(bounds[j]);yy.push(bounds[j+1])}
  const l=floor(min(...xx)),r=Math.ceil(max(...xx)),u=floor(min(...yy)),v=Math.ceil(max(...yy));
  const image=buf(r-l,v-u,c=>{
   c.translate(-l,-u);c.beginPath();
   for(let j=0;j<bounds.length;j+=2)c.lineTo(bounds[j],bounds[j+1]);
   c.closePath();c.clip();c.drawImage(im,-x,-y)
  });
  return {image,l,u}
 }
 const upperLine=[411,118,416,111,425,107,434,108,441,111,447,120,445,137,435,151,
  432,170,421,196,410,212,401,219,393,221,386,218,382,212,383,206,390,193,397,176,401,152,406,130];
 const wristLine=[337,98,342,98,358,108,375,120,371,112,371,108,374,107.5,380,113,384,120,385,132,385,143,388,160,389,185,387,198,
  387,209,382,213,373,208,367,189,364,163,363,147,357,135,344,121,338,112];
 function suit(im,s,f,a,atlasData,small){
  const x=s%2*592,y=s>1?618:0;
  const part=b=>cutout(im,x,y,b),[sx,sy]=a.sole;
  const high=[
   [124,372,256,388,291,372,364,368,362,417,326,434,265,438,227,466,159,450],
   [213,399,240,368,262,368,339,368,334,422,292,423,222,449],
   [90,488,121,448,158,430,177,404,310,375,335,394,318,441,275,457,185,494,123,510,98,503],
   [197,396,244,388,304,384,354,389,366,417,341,436,292,450,224,481,194,460]][s];
  const front=[
   [279,391,312,378,365,377,339,461,321,538,239,532,271,465,284,434],
   [285,389,305,372,342,377,331,440,319,508,246,513,253,445,283,417],
   [274,403,296,391,330,407,305,569,212,569,224,522,248,449],
   [297,403,332,393,371,408,329,507,305,532,239,552,263,504,284,449]][s];
  const thigh=[
   [149,401,204,387,234,393,231,469,249,549,250,604,187,600,167,550,138,460],
   [118,479,183,491,198,470,216,444,224,586,211,595,161,582,150,522],
   [92,502,144,500,199,476,203,583,183,622,138,625,116,539],
   [132,447,171,415,227,408,235,535,223,629,181,630,129,515]][s];
  const low=[
   [87,513,122,520,181,536,224,547,246,561,240,607,88,601],
   [86,511,170,525,213,566,213,604,79,583],
   [86,542,122,554,193,599,184,637,70,620],
   [95,539,191,557,220,599,218,633,87,625]][s];
  const boot=[
   [22,506,89,511,88,585,84,611,37,613],
   [1,487,96,503,82,556,50,608,5,604],
   [0,520,86,537,80,582,55,577,58,641,0,644],
   [0,510,100,539,90,599,45,648,0,641]][s];
  // The stock standing dress concealed both the back leg and its sandal.
  // Bind a second leg from the matching material in the shadow of the skirt.
  let sandal,farArm,palm,cuff,bicep;
  if(s===2){
   sandal=part([406,492,445,490,447,551,451,561,459,637,456,645,348,645,348,616,388,593,401,553]);
   const g=sandal.image.getContext('2d');
   g.globalCompositeOperation='source-atop';
   g.fillStyle=gradient(g,0,0,0,158,['#321322a8','#461c205a','#290f1557']);
   g.fillRect(0,0,sandal.image.width,sandal.image.height);
   farArm=part([105,254,121,236,142,235,160,240,170,256,195,297,210,307,223,300,236,318,232,351,
    224,362,204,363,155,333,121,307,103,279]);
   // Use the same material for both arms, but let the elbow and wrist
   // track their own bones. The far hand is behind the near shoulder.
   function island(arr,l,u,w,h){
    const image=buf(w,h,g=>{
     const pixels=g.createImageData(w,h),dest=new Uint32Array(pixels.data.buffer);
     for(let j=0;j<h;j++){
      const i=(j+u)*atlasData.n+l;
      dest.set(arr.subarray(i,i+w),w*j)
     }
     g.putImageData(pixels,0,0)
    });
    return {image,l,u}
   }
   // The opposite thumb is behind the palm. Reuse the artwork up
   // to the knuckle, leaving the thumb on the near hand alone.
   palm=island(atlasData.hands,336,96,50,60);
   const clip=palm.image.getContext('2d');
   clip.globalCompositeOperation='destination-out';
   clip.beginPath();clip.moveTo(33,10);clip.lineTo(50,10);clip.lineTo(50,40);
   clip.bezierCurveTo(47,31,42,25,33,20);clip.closePath();
   clip.fillStyle='#000';clip.fill()
   clip.globalCompositeOperation='destination-in';
   clip.fillStyle=gradient(clip,0,48,0,60,['#000','#000b','#0000']);clip.fillRect(0,0,50,60);
   cuff=island(atlasData.hands,359,148,36,69);
   bicep=island(atlasData.upper,381,106,70,116);
   // Keep the two bracelets and the grain in the shoulder. Fade the
   // painted bend out in bone space, where it meets the rounded joint.
   for(const part of [cuff,bicep]){
    const g=part.image.getContext('2d'),edge=part===cuff?11:50;
    g.globalCompositeOperation='destination-in';
    g.fillStyle=gradient(g,0,edge,0,edge+30,['#000','#000a','#0000']);
    g.fillRect(0,0,part.image.width,part.image.height)
   }
   for(const piece of [farArm,palm,cuff,bicep]){
    const c=piece.image.getContext('2d');c.globalCompositeOperation='source-atop';
    c.fillStyle=piece===farArm?'#3d1c155a':'#4b191021';
    c.fillRect(0,0,piece.image.width,piece.image.height)
   }
  }
  const fabric=s===2&&small?swatches(im):null;
  return {im,fabric,sandal,farArm,palm,cuff,bicep,sole:part(a.sole),boot:part(boot),front:part(front),low:part(low),thigh:part(thigh),high:part(high)}
 }
 function turn(c,piece,A,B,U,V){
  const a=B[0]-A[0],b=B[1]-A[1],u=V[0]-U[0],v=V[1]-U[1];
  c.save();c.translate(U[0],U[1]);c.rotate(atan2(v,u));
  c.scale(hypot(u,v)/hypot(a,b),1);c.rotate(-atan2(b,a));
  c.drawImage(piece.image,piece.l-A[0],piece.u-A[1]);c.restore()
 }
 function welt(c,A,B,col,r0,r1){
  const x=B[0]-A[0],y=B[1]-A[1],span=hypot(x,y);
  c.save();c.translate(...A.slice(0,2));c.rotate(atan2(y,x));
  c.fillStyle=gradient(c,0,-r0,0,r0,col);
  c.beginPath();c.moveTo(0,-r0);c.lineTo(span,-r1);c.arc(span,0,r1,-Math.PI/2,Math.PI/2);
  c.lineTo(0,r0);c.arc(0,0,r0,Math.PI/2,1.5*Math.PI);c.fill();
  c.restore()
 }
 // A trouser panel has one uninterrupted outline. Join the inside seam
 // at the intersection of the thigh and shin tangents. The outside seam
 // passes over a rounded kneecap, compressed against the ground on landing.
 function trouser(c,wear,seat,leg,leading,plant){
  const {knee,ankle}=leg;
  function boneFrame(a,b){
   const x=b[0]-a[0],y=b[1]-a[1],length=hypot(x,y),angle=atan2(-x,y);
   const point=(u,v)=>[a[0]+(u*y+v*x)/length,a[1]+(v*y-u*x)/length];
   return {point,length,angle}
  }
  const thigh=boneFrame(seat,knee),shin=boneFrame(knee,ankle);
  const T=thigh.point,S=shin.point,h=thigh.length;
  const bend=max(0,shin.angle-thigh.angle),fold=sat(bend/2.08);
  const r=32.6,seatWidth=leading?48:47,cuff=leading?28.7:27.6;
  const inset=min(.57*h,.58*shin.length,r*Math.tan(bend*.5));
  const l=shin.length+11-plant*(leading?8:13);
  const a=T(-r,h-inset),b=S(-r,inset);
  const join=[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
  c.save();
  c.beginPath();c.moveTo(...T(-seatWidth,1));
  c.bezierCurveTo(...T(-seatWidth,-58),...T(seatWidth,-58),...T(seatWidth,1));
  c.bezierCurveTo(...T(seatWidth,.39*h),...T(r+1,.73*h),...T(r,h));
  c.arc(knee[0],knee[1],r,thigh.angle,shin.angle);
  c.bezierCurveTo(...S(r+2,.26*l),...S(cuff-3,.7*l),...S(cuff-1,l-24));
  c.bezierCurveTo(...S(cuff+1,l-15),...S(cuff-4,l-18),...S(cuff+.5,l-10));
  c.lineTo(...S(cuff+1,l-4));
  c.bezierCurveTo(...S(12,l+1),...S(-9,l+2),...S(-cuff,l));
  c.lineTo(...S(-cuff+1,l-11));c.lineTo(...S(-cuff-1,l-15));
  c.bezierCurveTo(...S(-cuff+6,l-37),...S(-r-9,inset+.135*l),...join);
  c.bezierCurveTo(...T(-r-4,h-inset-13),...T(-seatWidth-3,.33*(h-inset)),...T(-seatWidth,1));
  c.closePath();c.fillStyle='#262632';c.fill();c.clip();
  function wrap(A,angle){
   c.save();c.translate(A[0],A[1]);c.rotate(angle)
  }
  const {im,fabric}=wear;
  wrap(seat,thigh.angle);
  if(fabric)c.drawImage(fabric.thigh,-56,-55,112,h+91);
  else upperCloth(c,im,h,seatWidth,fold,inset);
  c.restore();
  wrap(knee,shin.angle);
  if(fabric)c.drawImage(fabric.shin,-44,0,88,l+4);
  else lowerCloth(c,im,l,cuff,inset);
  c.restore();
  wrap(knee,(thigh.angle+shin.angle)*.5);
  if(fabric)c.drawImage(fabric.knee,-86,-54);
  else kneeCloth(c,r,fold,inset);
  c.restore();c.restore()
 }
 // A street view is too small to show changes in individual threads.
 // Bake three material samples once. The contact points, silhouette and
 // bones are still calculated on each tick at every viewing distance.
 function swatches(im){
  return {
   thigh:buf(112,241,c=>{c.translate(56,55);upperCloth(c,im,150,47.5,.52,24)}),
   shin:buf(88,154,c=>lowerCloth(c,im,150,28.2,24)),
   knee:buf(141,112,c=>{c.translate(86,54);kneeCloth(c,32.6,.52,24)})
  }
 }
  const shade=['#101117','#1c1c25','#302f39','#2c2c38','#181823'];
  // A fold narrows to a point on the unstressed side. Its reflected
  // edge receives the sun above the darker trough, even at the cuff.
  function tuck(c,x,y,end,dy,w,k){
   c.save();c.globalAlpha=.44*k;c.translate(x,y);c.rotate(atan2(dy,end-x));
   const d=hypot(end-x,dy);
   c.beginPath();c.moveTo(0,-w);
   c.bezierCurveTo(.39*d,-w,.66*d,.08*w,d,-.4*w);
   c.bezierCurveTo(.64*d,.59*w,.46*d,.53*w,0,1.17*w);c.closePath();
   c.fillStyle=gradient(c,0,-w,0,w,['#5f536000','#baa29949','#0b0b1ad1','#16122233','#0d0c1600']);
   c.fill();c.restore()
  }
 function upperCloth(c,im,h,seatWidth,fold,inset){
  c.fillStyle=gradient(c,-seatWidth,0,seatWidth,0,shade);
  c.fillRect(-56,-55,112,h+58);
  c.save();c.globalAlpha=.47;
  c.rotate(Math.PI/2);c.drawImage(im,157,1035,70,44,-46,-56,h+82,112);c.restore();
  c.fillStyle=gradient(c,0,-19,0,h,['#12101795','#18151c1b','#47354012','#211d2d00']);
  c.fillRect(-56,-53,112,h+54);
  tuck(c,-42,.268*h,27,-.241*h,5.7,.24+.47*fold);
  tuck(c,-43,.34*h,5,-.127*h,7.6,.23+.31*fold);
  c.beginPath();c.moveTo(-18,-5);c.bezierCurveTo(-14,.36*h,-20,.75*(h-inset),-17,h-inset);
  c.strokeStyle=gradient(c,0,0,0,h-inset,['#0706151f','#0403128f','#0a081500']);c.lineWidth=1.3;c.stroke();
 }
 function lowerCloth(c,im,l,cuff,inset){
  c.fillStyle=gradient(c,-38,0,36,0,shade);
  c.fillRect(-44,0,88,l+2);
  c.globalAlpha=.59;
  c.drawImage(im,257,1088,44,82,-44,0,88,l+4);
  c.globalAlpha=1;
  c.fillStyle=gradient(c,0,0,0,l,['#11111d8e','#392c3514','#a3837b0a','#1a152111']);
  c.fillRect(-44,0,88,l+2);
  c.beginPath();c.moveTo(-16,inset);
  c.bezierCurveTo(-22,.31*l+inset*.76,-15,.7*l,-20,l);
  c.strokeStyle=gradient(c,0,inset,0,l,['#14111a00','#0f0f1982','#21192373']);
  c.lineWidth=1.1;c.stroke();
  tuck(c,-30,l-21,18,11,4.8,.53);
  tuck(c,32,l-14,-9,-10,5,.7);tuck(c,29,l-9,-20,5,4,.61);
  c.beginPath();c.moveTo(-cuff,l-3.1);c.bezierCurveTo(-9,l-1.3,12,l-2.7,cuff,l-7.2);
  c.strokeStyle='#aea0a030';c.lineWidth=.94;c.stroke();
  c.translate(0,1.5);c.strokeStyle='#0c0b148e';c.lineWidth=1.37;c.stroke()
 }
 function kneeCloth(c,r,fold,inset){
  const glow=c.createRadialGradient(1,0,1,1,0,51);
  glow.addColorStop(0,'#2a2a36');glow.addColorStop(.67,'#2a2934');glow.addColorStop(1,'#2c2a3700');
  c.fillStyle=glow;c.fillRect(-52,-52,105,105);
  const shadow=c.createRadialGradient(-r*.85,1,5,-r*.85,1,54);
  shadow.addColorStop(0,'#10101b8e');shadow.addColorStop(1,'#10101b00');
  c.fillStyle=shadow;c.fillRect(-86,-54,115,112);
  const rear=-r-inset*.66;
  tuck(c,rear,-19,-4,13,5,.45+.34*fold);
  tuck(c,rear,18,12,-25,6.6,.31+.42*fold);
  tuck(c,rear,29,-1,-20,4,.24+.33*fold);
 }
 function slacks(c,wear,f,P,hip,near,far,toe){
  const a=tailoring[2],age=P.he.legs.plant,foot=wear.sole;
  const sock=['#75402d','#a3674c','#b77c5d','#84462f'];
  function ankle(leg){
   const end=leg.ankle.map((v,i)=>mix(v,leg.knee[i],.26));
   welt(c,leg.ankle,end,sock,17.8,19.2)
  }
  // Feet remain on the same two stones as she leans forward to accept.
  const {sandal}=wear;
  c.save();c.translate(501,641);c.scale(.957,.986);c.transform(1,0,.227,1,0,0);
  c.drawImage(sandal.image,sandal.l-457,sandal.u-645);c.restore();
  ankle(far);c.drawImage(foot.image,foot.l,foot.u);
  welt(c,[hip[0]+3,hip[1]-45],[hip[0]-5,hip[1]+23],a.dye,49,57);
  trouser(c,wear,[hip[0]+4,hip[1]+6],far,true,age);
  ankle(near);turn(c,foot,[315,640],a.ankle,toe,near.ankle);
  trouser(c,wear,[hip[0]-6,hip[1]+8],near,false,age)
 }
 function legs(c,wear,f,P,s){
  const a=tailoring[s],{near,far,toe}=P.he.legs,A=P.he.root;
  const hip=[A[0]+6,A[1]+7,A[2]],front=f.front,knee=f.knee;
  if(s===2)return slacks(c,wear,f,P,hip,near,far,toe);
  const right=far.knee,left=near.knee,B=far.ankle,C=near.ankle;
  const at=(a,b,k)=>[mix(a[0],b[0],k),mix(a[1],b[1],k)];
  // Far loafer, trouser legs and pelvis are occluded by the stepping leg.
  c.drawImage(wear.sole.image,wear.sole.l,wear.sole.u);
  welt(c,right,at(right,B,s===2?.636:s===1?.46:.57),a.dye,32,22);
  turn(c,wear.front,front,a.ankle,right,B);
  welt(c,hip,right,a.dye,s===1?36:43,s===1?21:29);
  turn(c,wear.high,f.hip,front,A,right);
  const sock=s===2?['#8d5139','#c98b67','#ad6d4e','#6f3a28']:s===1?['#7b7888','#c9c3d4','#eee0e8','#83778a']:a.dye;
  welt(c,C,at(C,left,.46),sock,s===2?17:19,s===2?20:24);
  turn(c,wear.boot,a.toe,a.heel,toe,C);
  welt(c,at(left,C,s===2?.58:.62),left,a.dye,18,32);
  turn(c,wear.low,knee,a.heel,left,C);
  welt(c,hip,left,a.dye,39,28);
  turn(c,wear.thigh,f.hip,knee,A,left);

 }
 function inside(x,y,points){
  let inShape=false;
  for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
   const a=points[i],b=points[i+1],u=points[j],v=points[j+1];
   if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inShape=!inShape
  }
  return inShape
 }
 // Three different seams keep the box, faces and front shoes intact.
 function partner(s,x,y){
  if(y<178)return x>277;
  if(y<320)return x>[342,365,329,354][s];
  if(y<500)return x>[364,s===1&&y>405?334:340,337,366][s];
  return x>[344,366,335,360][s]
 }
 function shirtHem(data,n){
  // The lowered arm uncovers a notch where the original thigh met the
  // hem. Follow the warp of the uncut linen up each column of the atlas.
  // Do this once, in garment space, so the stitches turn with his torso.
  for(let x=62;x<=197;x++){
   let last=502;
   while(last>356){
    const v=data[last*n+x];
    if((v>>>24)>170&&(v&255)>102)break;
    last--
   }
   if(last<=356)continue;
   const edge=478-68*ramp(x,65,173)-8*ramp(x,181,197)-6*(1-ramp(x,61,70));
   const start=floor(min(edge-39,last-42)),limit=last-7;
   for(let y=502;y>start;y--){
    const gap=edge-y,i=y*n+x;
    if(gap<0){data[i]=0;continue}
    const from=start+(y-start)*(min(limit,edge)-start)/(edge-start);
    const src=data[floor(from)*n+x];
    if(!src)continue;
    const light=-18*bell(gap,.6,.83)+12*bell(gap,1.8,.62)-9*bell(gap,3,.65)-7*ramp(gap,16,0);
    const channel=k=>max(0,min(255,(src>>k&255)+light))|0;
    data[i]=(src&0xff000000)|channel(0)|channel(8)<<8|channel(16)<<16
   }
  }
 }
 function atlas(im,s,f){
  const n=664;
  const sheet=buf(n,n,c=>c.drawImage(im,-(s%2)*592,s>1?-618:0));
  const c=sheet.getContext('2d'),bits=c.getImageData(0,0,n,n);
  if(!bits?.data||typeof c.createImageData!=='function')return;
  const body=new Uint32Array(bits.data.buffer),hands=new Uint32Array(n*n),sleeve=new Uint32Array(n*n),upper=s===2?new Uint32Array(n*n):null;
  const seam=tailoring[s],trousers=[...seam.hem,seam.hem.at(-2),363,383,361,383,667,0,667,0,467];
  const [hx,hy]=f.hinge,[tx,ty]=f.hand;
  const ledge=[388,415,379,387][s],low=[218,230,226,219][s];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=y*n+x;
   if((body[i]>>>24)<19||x>=(s%2?638:592)||y>=(s>1?660:618)){body[i]=0;continue}
   if(upper&&y>106&&y<229&&x>376&&x<452&&inside(x+.5,y+.5,upperLine)){
    upper[i]=body[i];
    if(y>145&&x>=393)body[i]=0
   }
   if(y>86&&y<238&&x>314&&x<460&&(inside(x+.5,y+.5,f.cut)||
      x>=tx-1&&x<ledge&&y>(s===0?127:168)&&y<low)){
    if(s===2){
     if(inside(x+.5,y+.5,wristLine))hands[i]=body[i]
    }else if(!(s===0&&x>378&&y<127&&x>y*.55+314)&&!(s===1&&x>421&&x<432&&y>209))hands[i]=body[i];
    // End the cut just short of the elbow to retain a round overlap.
    if(y<f.bend[1]-5||x<max(ledge,f.bend[0]-16))body[i]=0
   }
   // No tufts of hair or old fingertips may travel with the other joint.
   const tip=tx,top=ty;
   if(s===2&&y>151&&y<229&&x>340&&x<398)body[i]=0;
   if(s===0&&y>104&&y<138&&x>349&&x<381)body[i]=0;
   if(s===0&&y>193&&y<215&&x<390&&x>372&&x>y*.3+315)hands[i]=0;
   if(s===3&&y>115&&y<156&&x>366&&x<406)body[i]=0;
   if(y>top+5&&y<top+59&&x>tip-4&&x<tip+16&&x<tip+(y-top)*.405+1)body[i]=0;
   if(y>top+13&&y<top+31&&x>=tip-6&&x<=tip+2)body[i]=0;
   // Remove only the velvet lid and diamond. The thumb curling in front
   // of the case stays on his hand. A rigid hinged case replaces the lid.
   if(x>=hx-12&&x<=hx+37&&y>hy-31&&y<hy+1)body[i]=0;
   if(s===2&&x>=hx-8&&x<hx+37&&y>=hy+1&&y<hy+15){
    const px=body[i],R=px&255,G=px>>8&255,B=px>>16&255;
    if(R>G*1.71&&B>G*1.26||G<49&&R<120){
     // Once he has offered it, his fingers close beneath the case.
     body[i]=y<hy+8?0:body[i+n*8-3]
    }
   }
   if(partner(s,x,y)||!body[i])continue;
   if(y>355&&inside(x,y,trousers)){body[i]=0;continue}
   if(y>190&&y<380&&inside(x,y,seam.arm)){
    sleeve[i]=body[i];
    // The depth pass writes a single surface per sample. A translucent
    // silhouette would punch a row of holes through the shirt underneath.
    if(s===2)sleeve[i]=(body[i]>>>24)<138?0:body[i]|0xff000000;
    if(y>f.shoulder[1]-4||x>f.shoulder[0]+33)body[i]=0
   }
   if(y>[190,206,208,202][s]&&y<379&&x>[247,229,196,241][s])body[i]=0
  }
  if(s===2){
   patch(hands,n,334,95,54,39,fingertips);
   patch(sleeve,n,274,215,44,19,pads);
   // The original pose has two arms touching. Clear the second
   // bracelet along the inner edge, then continue the forearm over
   // the olecranon. No copy of the bent elbow stays on the bodice.
   for(let y=151;y<=228;y++){
    const mid=376+.108*(y-151),r=10.8+1.5*bell(y,188,14);
    for(let x=380;x<437;x++){
     const i=y*n+x,src=upper[i];
     if(!src)continue;
     const fade=ramp(y,174,199);
     const cross=(x-407+(y-184)*.44)/16;
     const roll=5-11*min(1,cross*cross)-4*cross-.66*max(y-203,0);
     const tint=(k,v)=>mix(src>>k&255,v+roll,fade*.84)|0;
     upper[i]=(src&0xff000000)|tint(0,166)|tint(8,105)<<8|tint(16,72)<<16
    }
    for(let x=360;x<=398;x++){
     const i=y*n+x;
     if((y>=202&&((x-mid)**2/132+(y-202)**2/121>1))||abs(x-mid)>r){
      hands[i]=0;continue
     }
     const src=hands[y*n+max(372,min(385,x))];
     const fade=ramp(y,187,206),edge=(x-mid)/r;
     const light=6-9*edge*edge-4*edge-.38*max(y-201,0);
     const tint=(k,v)=>mix(src>>k&255,v+light,fade)|0;
     if(y>171)hands[i]=0xff000000|tint(0,167)|tint(8,106)<<8|tint(16,73)<<16
    }
   }
  }
  c.putImageData(bits,0,0);lining(c,s,f,im);
  if(s===2){
   c.save();c.globalCompositeOperation='destination-over';
   c.beginPath();c.moveTo(127,231);c.lineTo(185,263);c.quadraticCurveTo(202,305,195,366);
   c.lineTo(185,391);c.lineTo(123,416);c.closePath();c.clip();
   c.drawImage(im,86,918,62,81,114,218,94,238);
   c.fillStyle=gradient(c,113,322,201,322,['#32213111','#fcf3e518','#68432956']);c.fillRect(110,218,97,238);c.restore()
  }
  c.save();c.globalCompositeOperation='destination-over';
  const [u,v,w,h]=seam.shirt,ax=[242,231,198,244][s],ay=f.shoulder[1];
  c.beginPath();c.moveTo(f.shoulder[0]-[35,53,46,40][s],ay-8);
  c.quadraticCurveTo(ax-29,ay-58,ax-19,ay-41);
  c.quadraticCurveTo(ax+8,ay+1,ax-1,394);
  c.lineTo(f.shoulder[0]-42,393);c.closePath();c.clip();
  c.fillStyle=['#221e20','#8caaab','#d5bfa4','#222429'][s];
  c.drawImage(im,s%2*592+u,(s>1?618:0)+v,w,h,f.shoulder[0]-51,ay-59,139,458-ay);
  c.fillRect(ax-113,ay-49,124,448-ay);
  c.restore();
  if(s===2){
   // Reconstruct his placket behind the raised arm. Feather into the
   // collar and hem so lowering the sleeve doesn't uncover its old seam.
   const insert=buf(102,149,g=>{
    g.drawImage(im,95,965,87,40,0,0,102,149);
    g.fillStyle=gradient(g,0,0,102,0,['#6d411a23','#ffefd81c','#69381931']);
    g.fillRect(0,0,102,149);
    g.beginPath();g.moveTo(70,8);g.bezierCurveTo(88,35,86,85,84,147);
    g.strokeStyle='#5b392d6a';g.lineWidth=1.8;g.stroke();
    for(const [x,y] of [[82,45],[87,85],[87,123]]){
     ellipse(g,x,y,2.2,3.1,'#725b4f8a');ellipse(g,x+.47,y-.7,1.8,2.52,'#f3e1cbdf')
    }
    g.globalCompositeOperation='destination-in';
    g.fillStyle=gradient(g,0,0,0,149,['#fff0','#fff','#fff','#fff','#fff','#fff','#fff','#fff0']);g.fillRect(0,0,102,149);
    g.fillStyle=gradient(g,0,0,102,0,['#fff0','#fff','#fff','#fff']);g.fillRect(0,0,102,149)
   });
   c.save();c.globalCompositeOperation='source-atop';c.drawImage(insert,103,227);c.restore()
  }
  const data=new Uint32Array(c.getImageData(0,0,n,n).data.buffer),dress=new Uint32Array(n*n);
  if(s===2)shirtHem(data,n);
  for(let y=0;y<n;y++)for(let x=270;x<n;x++){
   const i=y*n+x;
   if(data[i]&&partner(s,x,y)){dress[i]=data[i];data[i]=0}
  }
  return {data,dress,hands,sleeve,upper,n}
 }
 const dome=(x,y,A,u,v)=>sqrt(max(0,1-((x-A[0])/u)**2-((y-A[1])/v)**2));
 // A bone coordinate contains axial position and a perpendicular offset.
 // The perpendicular axis and the surface radius survive elbow flexion.
 function along(A,B,x,y){
  const u=B[0]-A[0],v=B[1]-A[1],r=hypot(u,v);
  return [((x-A[0])*u+(y-A[1])*v)/(r*r),((y-A[1])*u-(x-A[0])*v)/r]
 }
 function bind(f,s,x,y,hand){
  const she=hand===true||hand===3||hand===4;
  const v={x,y,she};
  if(hand===4)return {x,y,a:along(f.arm,f.bend,x,y),z:24*dome(x,y,f.arm,28,52)};
  if(!she){
   const a=along(f.shoulder,f.elbow,x,y),b=along(f.elbow,f.wrist,x,y);
   const eye=dome(x,y,f.eye,57,52),head=ramp(y,f.neck[1]+19,f.neck[1]-9+.25*min(63,x-f.neck[0]));
   const fore=ramp(x,f.elbow[0]-12,f.elbow[0]+22)*ramp(y,f.wrist[1]-82,f.wrist[1]-29)
     *ramp(y,f.elbow[1]+51,f.elbow[1]+8);
   const sleeve=ramp(a[0],-.27,.43)*ramp(abs(a[1]),63,21)*ramp(y,f.shoulder[1]-47,f.shoulder[1]-3)
     *ramp(y,f.elbow[1]+62,f.elbow[1]+24);
   const arm=max(fore,sleeve),wrist=fore*ramp(b[0],.77,1.033);
   const upper=arm*(1-fore)*ramp(a[0],-.2,.28);
   const front=ramp(x,f.hip[0]+3,f.front[0]+15)*ramp(y,f.front[1]-69,f.front[1]-13);
   const shin=ramp(y,f.knee[1]-105,f.knee[1]-20)*ramp(x,f.knee[0]+53,f.knee[0]+16);
   const coat=ramp(y,f.hip[1]+74,f.hip[1]-9)*ramp(x,f.front[0]+21,f.hip[0]);
   Object.assign(v,{a,b,head,fore,wrist,upper,coat,shin,front,
    jaw:dome(x,y-7,f.mouth,27,21)**2,eye:dome(x,y,f.eye,10,7)**2,
    z:eye*38+28*dome(x,y,f.shoulder,89,155)+43*arm})
  }else if(hand===3){
   const head=ramp(y,f.nape[1]+51,f.nape[1]-7+.47*min(70,max(0,f.nape[0]-x)))*ramp(x,f.nape[0]+76,f.nape[0]+17)*
     (s===2?1-ramp(x,397,412)*ramp(y,86,107):1);
   const hair=ramp(x,f.nape[0]+18,f.nape[0]+69)*ramp(y,61,181)*ramp(y,310,181);
   const shirt=ramp(y,f.waist[1]+44,f.waist[1]-24);
   const hem=ramp(y,248,435)*ramp(y,f.ground-3,s===1?420:487)*
    max(ramp(abs(x-f.waist[0]),25,89),.3);
   const a=along(f.arm,f.bend,x,y);
   const upper=s===2?0:ramp(abs(a[1]),34,13)*ramp(a[0],-.19,.43)*ramp(a[0],1.52,1.06);
   Object.assign(v,{head,hair,shirt,hem,upper,a,
    jaw:dome(x,y-6,f.lips,21,19)**2,eye:dome(x,y,f.iris,12,7)**2,
    z:37*dome(x,y,f.nape,77,75)+33*dome(x,y,f.arm,67,112)+18*upper})
  }else{
   // Bind the centre of the isolated forearm to the elbow. Its former
   // outline touched the inner elbow well before the actual wrist axis.
   const b=along(s===2?[381,202]:f.bend,f.cuff,x,y);
   Object.assign(v,{b,wrist:ramp(b[0],.73,1.04),z:13*dome(x,y,f.cuff,29,71)})
  }
  if(s===2&&(hand===true||hand===2)){
   // Distance in the finger plane beyond the knuckles. The middle
   // and distal joints turn in sequence, with the thumb held clear.
   const axis=hand===true?along(f.cuff,f.hand,x,y):along(f.wrist,[312,225],x,y);
   const reach=axis[0]*65;
   v.prox=max(0,min(reach-32,15));v.dist=max(0,reach-47);
   v.flex=ramp(axis[1],-15,-3)*(.75+.25*ramp(axis[1],-7,10))
  }
  if(s===2&&(hand===3||hand===false)&&v.head){
   const [a,b]=she?f.iris:f.eye;
   v.brow=dome(x,y,[a-1,b-8],15,7)**2;
   v.cheek=dome(x,y,[a+(she?11:-9),b+11],16,14)**2
  }
  return v
 }
 function mesh(t,s,f,hand,step){
  const {n}=t,data=hand===2?t.sleeve:hand===3?t.dress:hand===4?t.upper:hand?t.hands:t.data,indices=[],lut=new Map(),vertices=[];
  function point(x,y){
   const p=y*n+x;
   if(!lut.has(p)){
    lut.set(p,vertices.length);vertices.push(bind(f,s,x,y,hand))
   }
   return lut.get(p)
  }
  for(let y=0;y<n-step-1;y+=step)for(let x=0;x<n-step-1;x+=step){
   let solid=false;
   for(let j=y;j<y+step&&!solid;j++)for(let i=x;i<x+step;i++)if(data[j*n+i]>>>24){solid=true;break}
   if(!solid)continue;
   const a=point(x,y),b=point(x+step,y),c=point(x,y+step),d=point(x+step,y+step);
   indices.push(a,b,c,d,c,b)
  }
  const pts=new Float32Array(vertices.length*5);
  for(let k=0;k<vertices.length;k++){pts[k*5+3]=vertices[k].x;pts[k*5+4]=vertices[k].y}
  return {pts,vertices,data,n,faces:new Uint32Array(indices)}
 }

 // Convert the joint pair to a local skinning frame. Each sleeve has
 // axial travel in Z, while the palm and the ring case remain rigid.
 function segment(a,b){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],k=1/hypot(x,y);
  return {a,x,y,z,i:-y*k,j:x*k}
 }
 function orient(A,B,q,yaw=0){
  return {A,B,u:cos(q),v:sin(q),p:cos(yaw),r:sin(yaw)}
 }
 function project(layer,s,P,hand){
  const f=fits[s],m=P.he,w=P.she;
  const chest=orient(f.hip,m.root,m.bow);
  const head=orient(f.neck,m.neck,m.pitch+m.bow,m.turn);
  const gift=orient(f.wrist,m.wrist,m.level);
  const upper=segment(m.shoulder,m.elbow),lower=segment(m.elbow,m.wrist);
  const body=orient(f.waist,w.waist,w.lean),face=orient(f.nape,w.nape,w.tilt+w.lean,w.yaw);
  const near=segment(w.arm,w.bend),below=segment(w.bend,w.cuff);
  const palm=orient(f.cuff,w.cuff,w.handRoll);
  // As the case drops, his thumb closes over the lower edge of the ring.
  // Spread the pads again as her finger takes its weight.
  const pinch=hand===2&&P.band?pulse(P.clock,6.47,7.075,7.33,7.77):0;
  const {vertices:vs,pts,dim}=layer,scale=dim/670,base=dim*.968;
  let X,Y,Z,tx,ty;
  function shade(a,u){
   if(u<.00001)return;
   const x=tx-a.A[0],y=ty-a.A[1],h=x*a.u-y*a.v;
   X+=u*(a.B[0]+a.p*h+a.r*Z-X);Y+=u*(a.B[1]+x*a.v+y*a.u-Y);
   Z+=u*(a.B[2]+Z*(a.p-1)-a.r*h)
  }
  function limb(a,b,u){
   if(u<.00001)return;
   X+=u*(a.a[0]+b[0]*a.x+a.i*b[1]-X);
   Y+=u*(a.a[1]+b[0]*a.y+a.j*b[1]-Y);
   Z+=u*(a.a[2]+a.z*b[0])
  }
  for(let i=0;i<vs.length;i++){
   const v=vs[i];tx=X=v.x;ty=Y=v.y;Z=v.z;
   if(v.prox&&v.flex){
    const her=hand===true,a=(her?w.curl:m.curl)*v.flex;
    if(a){
     const u=her?-.594:.8,j=her?-.805:-.6;
     const dx=v.prox*(cos(a)-1)+v.dist*(cos(1.74*a)-1);
     const dy=v.prox*sin(a)+v.dist*sin(1.74*a);
     tx+=u*dx-j*dy*.58;ty+=j*dx+u*dy*.58;Z+=dy*.815
    }
   }
   if(hand===2){
    const elbow=ramp(tx,f.elbow[0]-18,f.elbow[0]+19)*
     ramp(ty,f.elbow[1]+45,f.elbow[1]+2);
    const inHand=elbow*ramp(v.b[0],.75,.983);
    limb(upper,v.a,1);limb(lower,v.b,elbow);shade(gift,inHand);
    // Bring the pads over the underside of the receiving fingers. The
    // knuckles stay nearly still while the last two phalanges curl up.
    if(P.band&&inHand&&P.band.hold){
     const k=inHand*ramp(tx,264,305)*P.band.hold;
     X-=k*2.15;Y-=k*(9.1+3.1*P.rise);Z+=k*5.7
     if(pinch&&ty<240){
      const pad=ramp(ty,240,220)*pinch;
      const thumb=ramp(tx,270,285)*ramp(tx,301,286);
      const finger=ramp(tx,298,312);
      X+=pad*(thumb*6.8-finger*3.2);
      Y-=pad*(thumb*3.2+ramp(tx,284,298)*ramp(tx,314,298)*3.3+finger*.4);
      Z+=pad*(3*thumb+finger)
     }
    }
    Z+=106
   }else if(hand===4){
    shade(body,1);Y-=w.inhale*.97;limb(near,v.a,ramp(v.a[0],-.045,.65));Z+=76
   }else if(hand===true){
    limb(below,v.b,1);shade(palm,v.wrist);
    Z+=146
   }else if(v.she){
    X+=v.hem*(w.skirt+sin(v.y*.03+P.t*2.4));
    if(s===2&&v.hem){
     const wave=v.hem*ramp(v.x,395,546);
     X+=wave*4.2*sin(P.t*2.11-v.y*.052);
     Y+=wave*(1.62*sin(P.t*2.58-v.x*.069)+2.6*sin(P.t*1.368))
    }
    shade(body,v.shirt);
    Y-=v.shirt*w.inhale*.97;
    X+=v.hair*(w.hair+4*w.yaw);
    if(s===2&&v.head){ty-=v.brow*w.brow+v.cheek*w.cheek;tx+=v.cheek*w.cheek*.42}
    ty+=v.jaw*w.jaw+v.eye*w.blink*1.57;
    shade(face,v.head);
    limb(near,v.a,v.upper)
   }else{
    shade(chest,1);
    if(s===2&&v.head){ty-=v.brow*m.brow+v.cheek*m.cheek;tx-=v.cheek*m.cheek*.42}
    ty+=v.jaw*m.jaw+v.eye*m.blink*1.69;
    shade(head,v.head);
   }
   // Very long lens. Keep the planted feet and silhouettes fixed through
   // the weight transfer, but do not flatten the projecting wrists.
   const d=scale*8600/(8600-(hand===true||hand===2?Z-127:hand===4?Z-76:Z));
   const idx=i*5;
   pts[idx]=dim*.5+(X-f.mid)*d;
   pts[idx+1]=base+(Y-f.ground)*d;pts[idx+2]=Z
  }
 }
 // The elbow keeps its radius even when the forearm points out of
 // the picture plane. Let the tapered shafts meet on the same sphere.
 function farBend(c,joint,end,fore){
  const x=end[0]-joint[0],y=end[1]-joint[1],l=hypot(x,y);
  const r=11.8,w=fore?9.7:16.7;
  c.save();c.translate(joint[0],joint[1]);c.rotate(atan2(y,x));
  c.beginPath();c.moveTo(0,-r);
  c.bezierCurveTo(l*.24,fore?-14.7:-12.3,l*.65,fore?-10:-18.3,l,-w);
  c.arc(l,0,w,-Math.PI/2,Math.PI/2);
  c.bezierCurveTo(l*.53,fore?9.5:16.9,l*.39,fore?14.1:13.5,0,r);
  c.arc(0,0,r,Math.PI/2,1.5*Math.PI);
  c.clip();
  const light=fore?['#8f5036','#ad6d50','#bd8062','#ac6951','#7c442f']:
    ['#764434','#97553d','#ae694a','#945337','#703e30'];
  c.fillStyle=gradient(c,0,-14,0,14,light);
  c.fillRect(-r-1,-20,l+w+r+2,40);
  c.fillStyle=gradient(c,-r,0,l,0,['#3e170f5e','#3e170f10','#481f1000','#300e112b']);
  c.fillRect(-r-1,-20,l+w+r+2,40);
  c.restore()
 }
 function answer(c,wear,P){
  const {wrist,elbow,shoulder,angle}=P.reply;
  farBend(c,elbow,shoulder,false);
  turn(c,wear.bicep,fits[2].arm,fits[2].bend,shoulder,elbow);
  farBend(c,elbow,wrist,true);
  turn(c,wear.cuff,[381,202],fits[2].cuff,elbow,wrist);
  c.save();c.translate(wrist[0],wrist[1]);c.rotate(angle);
  ellipse(c,-4,-7,10,14,'#af704d',-.24);
  ellipse(c,0,0,10.6,10.7,gradient(c,-10,-1,10,0,['#8d5740','#a36a51','#9d603f']));
  c.drawImage(wear.palm.image,wear.palm.l-376,wear.palm.u-151);c.restore()
 }
 function support(c,wear,P){
  // The second sleeve, thumb and case are behind the presenting hand. In
  // profile their silhouettes separate briefly as he folds the lid shut.
  const {pivot,angle,shoulder,elbow,wrist,lid,withdraw}=P.band;
  if(withdraw>=1)return;
  const skin=['#623124','#874b36','#ac674d','#975039','#6d382a'];
  const linen=['#675444','#9a8271','#bca58d','#a38a77','#5d493c'];
  const joint=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k));
  const edge=joint(elbow,wrist,.231);
  welt(c,elbow,wrist,skin,16,10);
  welt(c,shoulder,elbow,linen,24,19);
  turn(c,wear.farArm,fits[2].shoulder,fits[2].elbow,shoulder,elbow);
  welt(c,elbow,edge,linen,22,18);
  c.save();c.translate(...edge.slice(0,2));c.rotate(atan2(wrist[1]-elbow[1],wrist[0]-elbow[0]));
  c.beginPath();c.moveTo(-13,-18);c.quadraticCurveTo(-4,-21,2,-18);
  c.quadraticCurveTo(7,-3,2,18);c.quadraticCurveTo(-6,20,-13,17);
  c.closePath();c.clip();
  c.fillStyle=gradient(c,0,-20,0,20,linen);c.fillRect(-14,-21,22,42);
  c.globalAlpha=.58;c.drawImage(wear.im,206,927,18,41,-14,-22,21,45);
  c.globalAlpha=1;c.beginPath();c.moveTo(-6,-20);c.quadraticCurveTo(-1,-2,-5,20);
  c.strokeStyle='#5c3f2c65';c.lineWidth=1.4;c.stroke();c.restore();
  // Longitudinal arch of the palm follows the bearing of the box.
  c.save();c.translate(pivot[0],pivot[1]);c.rotate(angle);
  welt(c,[-27,25],[1,15],skin,10,12);
  for(let i=0;i<4;i++){
   const a=i*3.2;
   welt(c,[-4,8+a],[21-i,8+a*.54],skin,3.8,3.5);
   ellipse(c,19-i,7+a*.54,3.2,1.64,'#d0896691',-.361)
  }
  welt(c,[-14,14],[-3,-1],skin,6.5,4.6);
  c.lineJoin='round';c.lineCap='round';
  // A curved lip tapers into the thumb. Two seams and the velvet rim
  // remain opaque as the lid turns about its back edge.
  c.beginPath();c.moveTo(-5,-1);c.lineTo(27,-.4);c.lineTo(25,9);
  c.quadraticCurveTo(20,12,1,10);c.lineTo(-4,8);c.closePath();
  c.fillStyle=gradient(c,-5,0,26,0,['#47081b','#932032','#751127','#520c1b']);c.fill();
  ellipse(c,11,-.12,16.2,2,'#421016');
  c.lineWidth=.96;c.strokeStyle='#c99750';
  c.beginPath();c.moveTo(-4,2);c.quadraticCurveTo(12,4,26,1);c.stroke();
  c.rotate(1.568-lid*1.816);
  c.beginPath();c.moveTo(-9,1);c.lineTo(-9,-20);c.quadraticCurveTo(-9,-26,-4,-26);c.lineTo(2,-26);
  c.quadraticCurveTo(6,-26,6,-20);c.lineTo(6,-1);c.lineTo(2,1);c.closePath();
  c.fillStyle=gradient(c,-9,-1,6,-1,['#510815','#a2202f','#74051b','#460615','#97253a']);c.fill();
  c.strokeStyle='#420e1bc4';c.lineWidth=.76;c.stroke();
  c.beginPath();c.moveTo(-7,-15);c.quadraticCurveTo(-7,-23,-4,-23);c.lineTo(3,-23);
  c.strokeStyle='#ff99a195';c.lineWidth=.86;c.stroke();c.restore()
 }
 function jewel(c,P,dim){
  const {point:[x,y],take,insert}=P.band;
  if(P.reveal<.27)return;
  c.save();c.translate(x,y);
  c.rotate(mix(-.237,P.she.handRoll+.75,take));
  // Bottom of the band falls behind the finger as it seats.
  const metal=gradient(c,-4.5,0,4.5,0,['#85431c','#e9b356','#ffea99','#fffee2','#9b5420']);
  // The road previews need about a pixel of metal. A thinner rim can
  // vanish entirely between two samples as the hand turns.
  c.strokeStyle=metal;c.lineWidth=max(1.7+insert*.6,750/dim);
  const bottom=2.06*pulse(P.clock,6.71,7.07,7.32,7.52);
  c.beginPath();c.ellipse(0,0,3.16-1.42*insert,4.2+.38*insert,0,2.51-3.96*insert-bottom,6.72-5.44*insert);c.stroke();
  c.translate(1.31*insert,-4.28);
  polygon(c,[-3.04,.05,-1.44,-1.94,1.6,-2.14,3.09,-.1,.14,2.09],
   gradient(c,-3,-2,2,3,['#d79867','#f8eddf','#fffee4','#c4ebf8','#aa773a']));
  ellipse(c,-.6,-.73,1.01,.79,'#fffff2');
  const glow=bell(P.t,1.47,.102)+.72*bell(P.t,5.86,.183)+.35*bell(P.t,8.03,.106)+.46*bell(P.clock,15.82,.198);
  if(glow>.005){
   c.rotate(P.t*.21);
   const ray=c.createRadialGradient(0,0,0,0,0,19);
   ray.addColorStop(0,'#fffffaff');ray.addColorStop(.26,'#ffdf8b86');ray.addColorStop(1,'#ffe4b000');
   c.globalAlpha*=min(1,glow);ellipse(c,0,0,19,19,ray);
   polygon(c,[-10,0,-1.15,-1,0,-14,.91,-.9,10,0,.91,.91,0,14,-1,1],'#fffaef')
  }
  c.restore()
 }
 function ring(c,f,P,dim){
  if(P.band)return jewel(c,P,dim);
  const {he:m,t}=P;
  const reveal=P.reveal*(1-P.ringOut);
  if(P.ringOut>.001){
   const she=P.she,[x,y]=she.cuff;
   c.save();c.globalAlpha=P.ringOut;c.translate(x,y);c.rotate(she.handRoll);
   // The band is an independent object drawn on her ring finger.
   const X=(f.hand[0]-f.cuff[0])*.657-1,Y=(f.hand[1]-f.cuff[1])*.66+1;
   c.beginPath();c.ellipse(X,Y,5.2,2.31,-.65,-.34,3.26);
   c.strokeStyle=gradient(c,X-4,Y,X+4,Y,['#946027','#fff0a0','#fffce2','#ba631d']);c.lineWidth=2.21;c.stroke();
   ellipse(c,X-1.31,Y+1.813,1.85,1.72,'#fff9df');
   c.restore()
  }
  const shown=ramp(P.clock,-.714,.373)*(1-P.ringOut);
  if(shown<=.002)return;
  c.save();c.globalAlpha=shown;c.translate(m.hinge[0],m.hinge[1]+1.45);c.rotate(m.level);
  const j=f.jewel[0]-f.hinge[0],dy=f.jewel[1]-f.hinge[1];
  // Case bottom, satin lining, band, stone, and the revolving velvet cap.
  c.lineJoin='round';c.lineCap='round';
  polygon(c,[-5,-1,22,-2,26,1,22,3,4,3],gradient(c,0,-2,0,3,['#fe8875','#9b1831','#51071d']));
  ellipse(c,12,-.39,11.65,1.44,'#440f19');
  if(reveal>.1){
   c.save();c.globalAlpha=ramp(reveal,.1,.5);
   const metal=gradient(c,j-4,0,j+4,0,['#814620','#ffe39b','#fffce8','#b47e35']);
   c.strokeStyle=metal;c.lineWidth=1.55;
   c.beginPath();c.ellipse(j,-1.6,2.8,4.15,-.25,2.7,6.58);c.stroke();
   polygon(c,[j-3.35,dy-.45,j-1.61,dy-2.41,j+1.5,dy-2.62,j+3.04,dy-.59,j+.07,dy+1.68],
    gradient(c,j-3,dy-3,j+2,dy+2,['#d79867','#fff5da','#fff','#c7e4f1','#a0966a']));
   const sun=bell(t,1.47,.102)+.72*bell(t,5.86,.183)+.33*bell(t,8.03,.106);
   if(sun>.005){
    c.translate(j,dy-1);c.rotate(.21*t);
    const ray=c.createRadialGradient(0,0,0,0,0,19);
    ray.addColorStop(0,'#fffffaff');ray.addColorStop(.26,'#ffdf8b86');ray.addColorStop(1,'#ffe4b000');
    c.globalAlpha*=min(1,sun);ellipse(c,0,0,19,19,ray);
    polygon(c,[-10,0,-1.15,-1,0,-14,.91,-.9,10,0,.91,.91,0,14,-1,1],'#fffaef')
   }
   c.restore()
  }
  c.rotate(1.566-reveal*1.725);
  c.beginPath();c.moveTo(-9,1);c.lineTo(-9,-19);
  c.quadraticCurveTo(-9,-25,-4,-25);c.lineTo(2,-25);c.quadraticCurveTo(6,-25,6,-20);
  c.lineTo(6,-1);c.lineTo(2,1);c.closePath();
  c.fillStyle=gradient(c,-9,-1,6,-1,['#67061b','#a61a2e','#6e0016','#4b0412','#9e2940']);c.fill();
  c.strokeStyle='#420e1bc4';c.lineWidth=.76;c.stroke();
  c.beginPath();c.moveTo(-7,-15);c.quadraticCurveTo(-7,-23,-4,-23);c.lineTo(3,-23);
  c.strokeStyle='#ff99a195';c.lineWidth=.86;c.stroke();
  c.restore()
 }
 // The mouth lives on the head mesh. Bind only the small area of exposed
 // teeth and inner lip to a relaxed lip colour, in source UV coordinates.
 // A pause closes the aperture without painting a new face over the skin.
 function mouth(data,n,center,woman){
  const [x,y]=center,mark=[],angle=woman?-.472:-.303,u=cos(angle),v=sin(angle);
  for(let j=y-10;j<=y+10;j++)for(let i=x-12;i<=x+12;i++){
   const a=(i-x)*u+(j-y)*v,b=(j-y)*u-(i-x)*v;
   const near=ramp(abs(a+(woman?1.74:1.26)),8.95,5.4);
   const d=b-(woman?.4:.37)+a*a*.019;
   const weight=near*ramp(abs(d),woman?4.72:4.22,1.7);
   if(!weight)continue;
   const k=n*j+i,col=data[k];if((col>>>24)<224)continue;
   const seam=bell(d,.04,.89),lip=bell(d,1.75,1.7);
   const tone=woman?[151+29*lip-66*seam,68+22*lip-42*seam,51+31*lip-24*seam]:
    [141+31*lip-63*seam,79+18*lip-39*seam,67+18*lip-35*seam];
   const R=col&255,G=col>>8&255,B=col>>16&255;
   mark.push({k,col,R,G,B,r:(tone[0]-R)*weight,g:(tone[1]-G)*weight,b:(tone[2]-B)*weight})
  }
  return open=>{
   const a=1-open;
   for(const {k,col,R,G,B,r,g,b} of mark){
    data[k]=(col&0xff000000)|(R+r*a|0)|((G+g*a|0)<<8)|((B+b*a|0)<<16)
   }
  }
 }
 function eyes(c,f,P,s){
  for(const woman of [0,1]){
   const m=woman?P.she:P.he;
   const xy=woman?f.iris:f.eye;
   const q=woman?m.lean+m.tilt:m.bow+m.pitch;
   const pt=rotate([xy[0],xy[1],woman?27:35],woman?f.nape:f.neck,q,
    woman?m.yaw:m.turn,woman?m.nape:m.neck);
   if(s===2){
    // Use the same long-lens projection as the face vertices. The narrow
    // lid would otherwise cross the cheek when the head tipped forward.
    const d=8600/(8600-pt[2]);
    pt[0]=f.mid+(pt[0]-f.mid)*d;pt[1]=f.ground+(pt[1]-f.ground)*d+m.blink*.94
   }
   const w=woman?5.92:4.32;
   c.save();c.translate(pt[0],pt[1]);c.rotate(q+(woman?-.54:-.39));c.lineCap='round';
   const blink=m.blink;
   const tone=woman?f.skin:s===1?['#50291b','#874c34','#ba7152']:['#754133','#ac6646','#e29272'];
   if(blink>.01){
    c.save();c.globalAlpha=blink;
    const skin=s===2?(woman?['#754631','#b67656','#b37757']:['#62372e','#a76854','#b5745a']):[tone[1],tone[2],tone[1]];
    ellipse(c,0,-.13,w+1.25,3.54,gradient(c,0,-3,0,3,skin));
    c.beginPath();c.moveTo(-w,.2);c.quadraticCurveTo(.23,s===2?2.11:3.14,w,.5);
    c.lineWidth=s===2?.96:1.21;c.strokeStyle=s===2?'#512b2399':'#3c231e';c.stroke();c.restore()
   }
   const open=1-blink;
   c.globalAlpha*=.84*open;
   const pupil=woman?-1.15-.38*m.look:1.34-.68*m.look;
   ellipse(c,pupil,.89*m.look,1.47,1.63*open+.02,'#271813da');
   ellipse(c,pupil+.48,-.59+.64*m.look,.524,.511,'#ffedcba4');
   c.restore()
  }
 }
 // The distant and near previews use the same deformation grid. Each rig
 // still owns its mouth pixels, projected points and depth surface.
 function shapes(t,s,small){
  const f=fits[s];
  return {dress:mesh(t,s,f,3,small?10:6),sleeve:mesh(t,s,f,2,small?7:4),
   body:mesh(t,s,f,false,small?10:6),upper:t.upper?mesh(t,s,f,4,small?8:4):null,
   arms:mesh(t,s,f,true,small?6:3)}
 }
 function make(im,s,small,layers=null){
  const f=fits[s],atlasData=layers?{n:664,data:layers.body.data,dress:layers.dress.data,
   hands:layers.arms.data,sleeve:layers.sleeve.data,upper:layers.upper.data}:atlas(im,s,f);
  if(!atlasData)return;
  const dim=small==='near'?264:small?156:670;
  const canvas=buf(dim,dim,()=>{}),c=canvas.getContext('2d');
  const out=c.createImageData(dim,dim),px=new Uint32Array(out.data.buffer),zbuf=new Float32Array(dim*dim);
  const shared={dim,px,zbuf};
  const layer=buf(dim,dim,()=>{}),pass=layer.getContext('2d');
  const lips=s===2?[mouth(atlasData.data,atlasData.n,f.mouth,false),mouth(atlasData.dress,atlasData.n,f.lips,true)]:null;
  const wear=suit(im,s,f,tailoring[s],atlasData,small);
  const bound=layers||shapes(atlasData,s,small);
  for(const part of Object.values(bound))if(part)Object.assign(part,shared);
  return {canvas,c,out,px,dim,zbuf,im,layer,pass,lips,wear,...bound}
 }
 function remember(key,rig){
  if(cache.size>=3)cache.delete(cache.keys().next().value);
  cache.set(key,rig)
 }
 function paint(c,im,s,t,x,y,width,still=false,small=false){
  if(!fits[s]||im.width!==1230||im.height!==1278||typeof Performers==='undefined'||!Performers.raster)return false;
  const key=s+(small==='near'?8:small?4:0);
  let rig=cache.get(key);
  if(!rig||rig.im!==im){
   rig=make(im,s,small);
   if(!rig)return false;
   remember(key,rig)
  }
  const tick=floor(t*30+.000001);
  if(rig.tick!==tick){
   const f=fits[s],P=pose(s,tick/30);
   const {dim,body,arms,sleeve,c:g}=rig;
   rig.px.fill(0);rig.zbuf.fill(-999);
   if(rig.lips){rig.lips[0](P.he.aperture);rig.lips[1](P.she.aperture)}
   project(body,s,P,false);Performers.raster(body,false);
   project(rig.dress,s,P,3);Performers.raster(rig.dress,false);
   if(rig.upper){project(rig.upper,s,P,4);Performers.raster(rig.upper,false)}
   project(arms,s,P,true);Performers.raster(arms,false);
   project(sleeve,s,P,2);Performers.raster(sleeve,false);
   rig.pass.putImageData(rig.out,0,0);
   g.clearRect(0,0,dim,dim);
   g.save();g.translate(dim*.5,dim*.968);g.scale(dim/670,dim/670);g.translate(-f.mid,-f.ground);
   if(P.band){support(g,rig.wear,P);answer(g,rig.wear,P)}
   legs(g,rig.wear,f,P,s);
   g.restore();
   g.drawImage(rig.layer,0,0);
   g.save();g.translate(dim*.5,dim*.968);g.scale(dim/670,dim/670);g.translate(-f.mid,-f.ground);
   ring(g,f,P,dim);
   if(!small)eyes(g,f,P,s);
   g.restore();rig.tick=tick
  }
  c.drawImage(rig.canvas,x-width*.5,y-width*.968,width,width);
  return true
 }
 // The worker produces just the five static grids for wardrobe 2 at 156 px.
 // A full or 264 px shot must never adopt its mutable drawing state.
 const gridNames=['body','dress','sleeve','upper','arms'];
 function validGrid(m,name){
  if(m?.n!==664||!(m.data instanceof Uint32Array)||m.data.length!==664*664||
    !Array.isArray(m.vertices)||!m.vertices.length||m.vertices.length>16000||
    !(m.pts instanceof Float32Array)||m.pts.length!==5*m.vertices.length||
    !(m.faces instanceof Uint32Array)||!m.faces.length||m.faces.length%6||
    m.faces.length>m.vertices.length*6)return false;
  for(let i=0;i<m.faces.length;i++)if(m.faces[i]>=m.vertices.length)return false;
  for(let i=0;i<m.vertices.length;i++){
   const p=m.vertices[i];
   if(!p||!Number.isFinite(p.x+p.y+p.z)||p.x!==m.pts[i*5+3]||p.y!==m.pts[i*5+4]||
     p.x<0||p.y<0||p.x>=664||p.y>=664)return false;
   if(name!=='arms'&&!Number.isFinite(p.a?.[0]+p.a?.[1]))return false;
   if(name==='body'||name==='dress'){
    if(p.she!==(name==='dress')||!Number.isFinite(p.eye+p.jaw+p.head)||
      p.head&&!Number.isFinite(p.brow+p.cheek))return false;
    if(p.she&&!Number.isFinite(p.shirt+p.hair+p.hem+p.upper))return false
   }else if(name!=='upper'&&!Number.isFinite(p.b?.[0]+p.b?.[1]+p.wrist+p.dist+p.prox+p.flex))return false
  }
  return true
 }
 paint.preview={
  ready:im=>!!im&&cache.get(6)?.im===im,
  prepare(im){
   const t=atlas(im,2,fits[2]);
   if(!t)throw Error('No proposal pixels');
   // Release the backing ImageData before transferring the pixel store.
   t.data=t.data.slice();
   return {kind:'promise',layers:shapes(t,2,true)}
  },
  accept(im,data){
   if(im?.width!==1230||im.height!==1278||data?.kind!=='promise'||paint.preview.ready(im))return false;
   const layers=data.layers;
   if(!layers||Object.keys(layers).length!==gridNames.length||!gridNames.every(k=>validGrid(layers[k],k)))return false;
   const rig=make(im,2,true,layers);
   if(!rig)return false;
   remember(6,rig);
   return true
  }
 };
 function contacts(s,clock){
  const f=fits[s],a=tailoring[s],{near,toe,plant,step}=pose(s,clock).he.legs;
  const d=x=>(x-f.mid)/670;
  return [[d(a.ankle[0]+17),s===0?-.026:-.006,.106,1],
   [d(mix(a.ankle[0]-98,toe[0],step)),-.012,.096,1-.82*sin(Math.PI*step)],
   [d(near.knee[0]-11),s===2?-.004:-.013,.114,plant],
   [d(f.waist[0]-15),-.005,s%3===0?.163:.092,1],
   ...(s===2?[[d(460),-.011,.079,.86]]:[])]
 }
 return {paint,pose,contacts}
})();
