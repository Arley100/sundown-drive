'use strict';
// Park game. One board projection, shared by the standing pieces, the
// moving knight, the fingertip targets and their contact shadows.
// All geometry uses the 627px wardrobe cell, positive z towards camera.
const Chess=(()=>{
 const {min,max,abs,sin,cos,hypot,sqrt,floor,ceil,PI}=Math;
 const N=627,H=342,cache=new Map();
 const clamp=x=>max(0,min(1,x)),mix=(x,y,t)=>x+(y-x)*t;
 const ramp=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
 const span=(x,a,b,c,d)=>ramp(x,a,b)*ramp(x,d,c),pulse=(x,a,b,c)=>span(x,a,b,b,c);
 const cycle=(t,L)=>(t%L+L)%L;
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const plus=(a,b,k)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
 const distance=(a,b)=>hypot(...sub(a,b));
 const fixedLength=(p,q,l)=>plus(p,sub(q,p),l/max(.001,distance(p,q)));
 const norm=(x,y,c,d,r,v)=>sqrt(max(0,1-((x-c)/r)**2-((y-d)/v)**2));
 const at=(m,x,y,z=0)=>[m[0]*x+m[1]*y+m[2]*z+m[3],m[4]*x+m[5]*y+m[6]*z+m[7],m[8]*x+m[9]*y+m[10]*z+m[11]];
 function pivot(A,B,pitch,yaw,roll=0){
  const a=cos(pitch),b=sin(pitch),c=cos(yaw),d=sin(yaw),e=cos(roll),f=sin(roll);
  const m=[a*c,a*d*f-b*e,a*d*e+b*f,0,b*c,b*d*f+a*e,b*d*e-a*f,0,-d,c*f,c*e,0];
  const v=at(m,...A);
  for(let j=0;j<3;j++)m[4*j+3]=B[j]-v[j];
  return m
 }
 // Head, neck, hip, eye, mouth, shoulder, elbow, wrist and hand.
 // The wrist point includes the depth of the forearm as it comes forward.
 // The contour follows the chin and the outside of the braced arm.
 const wardrobe=[
 [
  {head:[198,143,54,70],neck:[171,194],hip:[106,325],eye:[216,160,9,.26],lip:[222,183,13,.15],
   S:[183,203,-48],E:[230,277,-56],W:[238,227,26],angle:-2.01,skin:[187,113,79],cloth:[72,45,29],style:'tweed',
   edge:[211,194,221,190,234,190,244,202,247,222,255,234,263,257,249,292,221,299,215,279,217,250,223,237,222,225,211,220,205,211,207,201]},
  {head:[436,139,55,62],neck:[462,182],hip:[493,325],eye:[426,155,9,-.22],lip:[418,182,14,-.14],
   S:[443,193,-53],E:[394,275,-51],W:[402,221,34],angle:-2.02,skin:[197,126,89],cloth:[70,48,32],style:'tweed',
   edge:[399,184,414,183,432,188,440,202,436,212,422,217,415,228,420,257,419,277,407,297,391,296,367,266,370,239,386,215,391,200]}
 ],[
  {head:[187,139,54,60],neck:[171,183],hip:[108,322],eye:[203,152,11,.32],lip:[203,177,15,.27],
   S:[121,191,47],E:[135,236,120],W:[225,234,22],angle:.17,skin:[123,68,42],cloth:[112,59,35],style:'watch',
   edge:[107,235,115,222,127,217,149,215,177,217,206,221,217,220,255,219,269,220,289,236,289,268,266,270,256,261,233,248,223,250,217,249,196,253,163,261,132,261,113,250]},
  {head:[447,134,57,61],neck:[469,184],hip:[505,320],eye:[431,143,12,-.24],lip:[431,170,16,-.12],
   S:[451,201,-58],E:[395,278,-53],W:[403,212,27],angle:-2.15,skin:[194,121,72],cloth:[138,80,42],style:'ring',
   edge:[398,190,416,176,434,175,449,187,450,199,442,204,424,215,415,228,413,250,423,275,417,292,408,300,381,300,373,273,375,242,387,210]}
 ],[
  {head:[189,120,66,69],neck:[180,173],hip:[109,300],eye:[224,142,10,.34],lip:[223,165,15,-.02],
   S:[180,196,-55],E:[211,259,-55],W:[222,206,31],angle:-1.84,skin:[176,95,47],cloth:[188,105,5],style:'knit',
   edge:[199,176,212,178,219,173,231,171,239,182,238,209,233,217,235,253,229,269,207,260,194,255,197,234,204,214,214,206,214,202,202,193]},
  {head:[428,124,62,57],neck:[452,166],hip:[527,301],eye:[408,134,10,-.32],lip:[411,160,14,-.18],
   S:[441,215,-53],E:[410,272,-68],W:[407,194,11],angle:-2.04,skin:[188,113,77],cloth:[172,103,68],style:'bare',
   edge:[389,255,392,218,396,186,399,164,413,164,428,170,438,183,433,194,422,195,414,207,417,232,426,257,425,277,419,289,394,289]}
 ],[
  {head:[199,114,49,53],neck:[164,136],hip:[102,312],eye:[221,142,7,.3],lip:[210,150,9,.2],
   S:[165,194,-42],E:[198,259,-68],W:[226,201,27],angle:-1.99,skin:[69,59,67],cloth:[70,78,96],style:'mech',
   edge:[200,157,221,151,241,164,245,182,240,213,224,255,209,275,182,269,189,248,203,226,220,207,218,195,204,182]},
  {head:[451,115,64,60],neck:[476,155],hip:[532,305],eye:[433,135,10,-.32],lip:[441,158,16,-.24],
   S:[457,199,-42],E:[424,270,-64],W:[427,191,19],angle:-2.16,skin:[171,102,69],cloth:[148,92,62],style:'band',
   edge:[411,268,411,223,409,201,419,185,426,163,432,158,448,159,466,171,465,186,448,186,440,202,442,216,439,229,441,258,433,283,412,286]}
 ]];
 const boards=[[319,298,153],[307,302,161],[311,289,148],[321,285,147]];
 // The same pair returns to this table throughout their lives. A cast
 // member selects a wardrobe, which side of the atlas it came from,
 // a life stage and scale. The woman later changes seats with her teacher.
 const chapters={
  students:[[1,0,'young',.813],[2,1,'young',.797]],
  adults:[[1,0,'prime',.993],[2,1,'prime',.99]],
  friends:[[1,0,'elder',.96],[2,1,'elder',.964]],
  solo:[[1,0,'elder',.951],[2,1,'empty',1]],
  apprentice:[[1,0,'elder',.951],[2,0,'student',.94]],
  heir:[[2,0,'teacher',.969],[2,1,'novice',.789]],
  adultStudent:[[2,0,'teacher',.969],[2,1,'adultStudent',1]],
  senior:[[2,0,'senior',.96],[2,1,'lateStudent',.954]],
  solitary:[[2,0,'linen',.951],[2,1,'empty',1]],
  successors:[[2,0,'linen',.951],[2,1,'young',.85,'dock']],
  // A different profile for each handoff. Empty seats are explicit so a
  // missing partner never contributes a mesh or a move.
  bakery:[[0,0,'shipwright',.966],[2,0,'baker',.922]],
  harbour:[[0,0,'builder',.944],[2,0,'bakerLate',.906]],
  morning:[[2,0,'apron',.945],[2,1,'empty',1]],
  ferry:[[2,0,'apron',.945],[0,1,'luthier',.958]],
  regulars:[[2,0,'patisserie',.939],[0,1,'instrument',.953]],
  practice:[[2,0,'teacher',.959],[2,1,'empty',1]],
  apprenticeYear:[[2,0,'youngLinen',.828],[2,1,'empty',1]],
  archive:[[2,0,'adultLinen',.973],[2,1,'empty',1]],
  studentsOnly:[[1,0,'young',.813],[2,1,'young',.797]],
  classmates:[[1,0,'prime',.964],[2,1,'prime',.953]]
 };
 const chapterIndex=Object.create(null),chapterNames=[];
 const lesson=s=>chapterNames[s]==='students'||chapterNames[s]==='classmates';
 const school=s=>s===chapterIndex.students||s===chapterIndex.studentsOnly;
 function mount([material,side,age,k,kit],j){
  const src=wardrobe[material][side],flip=j===side?1:-1;
  const x0=boards[material][0]+(side?99:-99),y0=boards[material][1];
  const x1=boards[2][0]+(j?99:-99),y1=boards[2][1];
  const X=x=>x1+(x-x0)*k*flip,Y=y=>y1+(y-y0)*k;
  const position=([x,y,z])=>[X(x),Y(y),z*k];
  const face=([x,y,v,a])=>[X(x),Y(y),v*k,a*flip];
  const [x,y,w,h]=src.head;
  const kid=age==='young'||age==='novice'||age==='youngLinen',none=age==='empty';
  const handScale=k*(kid?.96:1),skin=src.skin.slice();
  const b={...src,material,side,k,age,kit,flip,kid,none,X,Y,handScale,skin,
   head:[X(x),Y(y),w*k,h*k],eye:face(src.eye),lip:face(src.lip),
   neck:position(src.neck).slice(0,2),hip:position(src.hip).slice(0,2),
   S:position(src.S),W:position(src.W),E:position(src.E),rest:position([199,276,0])};
  return b
 }
 for(const [name,players] of Object.entries(chapters)){
  const id=wardrobe.length;
  chapterIndex[name]=id;chapterNames[id]=name;boards.push(boards[2]);
  wardrobe.push(players.map(mount))
 }
 const repr=(r,g,b,a=255)=>(a<<24)|(min(255,max(0,b))<<16)|(min(255,max(0,g))<<8)|min(255,max(0,r));
 // Material changes stay in wardrobe coordinates as the head and body
 // rotate. Preserve the original facial landmarks and distinctive hats.
 // Ceremonial shoes, rubber soles and stone shadows are painted only once,
 // when the wardrobe is fitted. Keep the texture laced into the original
 // source coordinates through every camera scale.
 function gabardine(p,alpha,x,y,r,g,v,l){
  // Blue twill is replaced by the older engineer's warm travelling suit.
  // The diagonal beltline is shared on both sides of the seat seam.
  const edge=283+.00156*(x-503)**2;
  const fabric=ramp(y,edge-2,edge+3)*ramp(v-r,-8,8)*ramp(y,487,463)*ramp(x,357,379)*ramp(l,134,98);
  if(!fabric)return p;
  return repr(mix(r,l*1.13+22,fabric),mix(g,l*1.03+13,fabric),mix(v,l*.94+5,fabric),alpha)
 }
 function finishDress(seat,b){
  const {material:m,side,age}=b;
  const c=seat.getContext('2d'),left=!side,offset=left?0:326;
  if(!m){
   // Remove the two crossed legs of the portable table in the old print.
   // A shallow overlap keeps the seam behind the lower edge of the coat.
   if(side)c.clearRect(335,291,75,45);
   else {c.clearRect(210,288,63,42);c.clearRect(251,325,33,24)}
  }
  const old=age==='elder',senior=age==='lateStudent'||age==='senior'||age==='linen';
  const period=['baker','bakerLate','apron','patisserie'].includes(age);
  const shoes=b.kit!=='dock'&&(old||period||senior||age==='young'||age==='prime');
  const patch=c.getImageData(offset,240,283,345),data=new Uint32Array(patch.data.buffer);
  for(let k=0;k<data.length;k++){
   const p=data[k],alpha=p>>>24;
   if(!alpha)continue;
   const x=offset+k%283,y=floor(k/283)+240;
   let r=p&255,g=p>>8&255,v=p>>16&255;
   const l=.285*r+.59*g+.125*v;
   if(m===1&&x<224&&y<377){
    const hem=315+.0044*max(0,141-x)**2+.81*max(0,76-x)+1.4*sin(x*.121);
    const fabric=ramp(y,hem+4,hem-3)*ramp(x,38+.078*(y-320),45+.086*(y-320));
    const f=old?.96:age==='prime'?.76:.91;
    const q=(old?68+.13*(l-123):l*.48)+3.1*sin(.82*x-.41*y);
    r=mix(r,q-19,fabric*f);g=mix(g,q,fabric*f);v=mix(v,q-19,fabric*f)
   }
   if(m===2&&side&&x>450&&y<355){
    const q=ramp(l,103,154)*ramp(r-v,85,47);
    if(old||age==='young'||age==='novice'||age==='adultStudent'||age==='lateStudent'){
     const temp=b.kit==='dock'?[.206,.526,.79]:age==='young'?[.56,.76,.93]:old?[.28,.41,.54]:[.39,.60,.50];
     r=mix(r,temp[0]*l,q);g=mix(g,temp[1]*l,q);v=mix(v,temp[2]*l,q)
    }
   }
   if(m===2&&side&&y>=283&&y<486&&old){
    data[k]=gabardine(repr(r,g,v,alpha),alpha,x,y,r,g,v,l);continue
   }
   if(b.kit==='dock'&&y>442){
    const shade=.82+.18*ramp(l,154,63);
    r*=shade;g*=shade;v*=shade
   }
   if(shoes&&y>422){
    const u=m===1?481+.87*max(0,min(47,x-108)):left?449+.17*max(0,x-133):491-.43*max(0,445-x);
    const shoe=ramp(y,u-2,u+1)*ramp(l,m===1?138:left?85:33,m===1?193:left?174:77)*(left?ramp(x,91,112):1);
    const q=(m===1?.82*l-107:left?.77*l-108:.34*l+13)+1.8*sin(x*16+y*31);
    r=mix(r,q+21,shoe);g=mix(g,q+2,shoe);v=mix(v,q-8,shoe)
   }
   data[k]=repr(r,g,v,alpha)
  }
  c.putImageData(patch,offset,240);
  // Work in local atlas space before scaling. Cover half-sampled boundary
  // pixels where the articulated upper body overlaps its fixed seat.
  c.drawImage(seat,offset,326,283,1,offset,324,283,3)
 }
 const knit={
  baker:[1.08,.75,.31],bakerLate:[.87,.57,.32],
  apron:[1.40,1.35,1.14],patisserie:[.96,1,.83],
  teacher:[.94,.48,.193],senior:[.81,.45,.26],
  youngLinen:[1.53,1.44,1.19],adultLinen:[1.39,1.31,1.17],linen:[1.34,1.24,1.11]
 };
 function agePixels(data,b,arm=false){
  const {age,side,material,kid}=b,old=age==='elder',novice=age==='novice'||age==='adultStudent';
  const [ex,ey]=wardrobe[material][side].eye;
  for(let y=46;y<H;y++)for(let x=side?329:10;x<(side?620:291);x++){
   const i=x+N*y,p=data[i],alpha=p>>>24;
   if(!alpha)continue;
   let r=p&255,g=p>>8&255,v=p>>16&255;
   const l=.28*r+.56*g+.16*v;
   if(material===0){
    const early=age==='shipwright'||age==='luthier';
    const crown=side?129-.36*(x-440):136+.255*(x-180);
    if(y>crown-1&&y<221&&x>132&&x<493){
     const salt=ramp(r-v,63,13)*ramp(l,62,117)*ramp(y,crown-1,crown+5);
     const beard=side?max(norm(x,y,423,179,19,7),norm(x,y,450,150,33,21)):
      max(norm(x,y,193,194,34,21),norm(x,y,161,149,17,21));
     const tint=(early?.98:.51)*max(salt,beard*.94)*ramp(y,221,207);
     const t=.36*l+4*sin(x*48+y*8);
     r=mix(r,t+11,tint);g=mix(g,t-2,tint);v=mix(v,t-7,tint)
    }
    if(y>157){
     const lapel=side?ramp(x,470,500):ramp(x,168,143);
     const cloth=max(ramp(y,158,194)*lapel,ramp(y,200,225))*ramp(l,161,112)*ramp(r-v,99,64);
     r=mix(r,l*(side?1.19:.80),.79*cloth);
     g=mix(g,l*(side?.92:1.02),.78*cloth);
     v=mix(v,l*(side?1.22:1.32),.82*cloth)
    }
   }else if(material===1){
    const brim=127+.34*(x-178),hat=y<brim&&y<148;
    const faceX=143+(y-164)*.32;
    const chin=194-.019*(x-197)**2;
    const face=x>faceX&&y<chin+2;
    if(face&&!hat){
     if(!old){
      // Full cheeks and a clean-shaven upper lip at the first lesson.
      const underNose=169+.28*(x-202);
      const upperLip=ramp(y,underNose-2,underNose+3)*ramp(y,underNose+11,underNose+7);
      const lower=norm(x,y,197,181,21,18);
      const cheek=norm(x,y,187,160,28,28);
      const mask=max(upperLip*ramp(x,175,190),lower,cheek*.91)*ramp(x,167,181)*ramp(y,chin+2,chin-2);
      const ridge=norm(x,y,206,163,11,7),high=norm(x,y,190,164,16,17);
      const lip=y-177.3-.21*(x-200);
      const lips=norm(x,lip,200,.06,11,2.73);
      const line=norm(x,lip,200,0,10.11,.86);
      const shading=13*high+18*ridge-12*max(0,y-177)/12-23*lips-18*line+.21*(l-77);
      const color=129+.55*(x-196)+shading+2.1*sin(x*23.12+y*17.51);
      const f=mask*(kid?1:.82)*(1-.88*norm(x,y,ex,ey,8.5,5.26))*(1-.7*ridge);
      r=mix(r,color,f);g=mix(g,color-53-6*lips,f);v=mix(v,color-79+3*lips,f);
      const hair=ramp(x,179,161)*ramp(y,166,142);
      r-=hair*31;g-=hair*34;v-=hair*23;
      if(kid&&y<170&&x>173){
       const q=norm(x,y,202,149,21,8);
       r+=q*7;g+=q*5;v+=q*3
      }
     }else{
      const beard=max(norm(x,y,197,184,17,11),norm(x,y,202,174,12,3));
      const hair=max(ramp(x,170,163)*ramp(y,160,142),beard);
      const light=61+.82*l+8*sin(x*16.23+y*33.4);
      r=mix(r,light+4,hair*.73);g=mix(g,light-2,hair*.76);v=mix(v,light-7,hair*.8)
     }
    }else if(!hat){
     const collar=ramp(x,faceX+2,faceX-1);
     const cloth=ramp(y,149,164)*max(collar,ramp(y,chin+1,chin+6));
     const seam=315+.0044*max(0,141-x)**2+.81*max(0,76-x)+1.4*sin(x*.121);
     const f=cloth*ramp(y,seam+4,seam-3)*(old?.97:kid?.94:.76)*ramp(x,38+.078*(y-320),45+.086*(y-320));
     const weave=3.9*sin(.32*y-.63*x)+1.8*sin(2.6*x-1.42*y);
     const fold=13*norm(x,y,110,191,37,51)+7*norm(x,y,127,271,54,28)-14*norm(x,y,147,220,51,33);
     const q=(old?67+.15*(l-124):l*.48)+fold+weave;
     r=mix(r,q-19,f);g=mix(g,q,f);v=mix(v,q-19,f)
    }
    if(hat&&old){
     const q=.55*l+5.6*sin(.18*y-1.38*x)+2.9*sin(x*.82+y*1.33);
     r=q+25;g=q+3;v=q-11
    }else if(hat&&y>83&&y<133&&l<84){r*=.56;g*=.98;v+=18}
   }else if(side){
    const capLine=107-.337*(x-431);
    const hat=y<capLine+2&&x<474;
    const hair=x>=420&&y<125+.54*(x-438)&&x<484;
    if(hat){
     if(novice){r=78+.51*l;g=29+.35*l;v=12+.31*l}
    }else if((old||age==='lateStudent')&&hair&&r<142){
     const q=.82*ramp(y,143,123)*ramp(x,420,439)*ramp(x,483,473);
     const silver=73+1.06*l+13*sin(x*48.3+y*6.3);
     r=mix(r,silver,q);g=mix(g,silver-2,q);v=mix(v,silver-6,q)
    }else if(y>123&&y<180&&x<466){
     // Protect only the oblique mouth, never an entire scanline. Both
     // lips and the crease by the nostril stay in the moving face mesh.
     const gap=y-160.76+.342*(x-414);
     const lips=span(x,404,409,418,422)*span(gap,-3.12,-.77,.83,3.65);
     const nostril=norm(x,y,404,153,7.4,5.4);
     const beard=norm(x,y,429,158,30,22)*ramp(y,138,152);
     if(old||age==='lateStudent'){
      // Keep the cheeks warmer than the chin. Short, oblique strands
      // avoid horizontal stripes when the sitter leans into the light.
      const chin=ramp(y,154-.37*(x-423),163-.37*(x-423));
      const lip=span(x,402,406,419,426)*span(gap,-7,-4,-2,0);
      const lower=ramp(y,176-.44*max(0,x-429),169-.44*max(0,x-429));
      const grey=lower*beard*max(chin,lip)*(1-.64*lips)*(1-.87*nostril);
      const hair=6.27*sin(1.94*x-.59*y)+3.68*cos(1.11*x+.68*y);
      const silver=64+.658*l+hair;
      r=mix(r,silver+6,.64*grey);g=mix(g,silver-.5,.64*grey);v=mix(v,silver-6,.66*grey)
     }else if(kid){
      const jaw=ramp(x,429,445)*ramp(y,151,163);
      const f=beard*.99*(1-.596*lips)*(1-.74*nostril)*(1-.33*jaw);
      r=mix(r,134+.49*l,f);g=mix(g,68+.48*l,f);v=mix(v,39+.49*l,f)
     }
    }
    if(y>119&&x>409&&(y<297||x>482)){
     const cloth=ramp(y,182-.59*(x-453),193-.51*(x-453))*ramp(x,404,429);
     const fabric=max(ramp(r-v,85,47)*ramp(l,103,154)*ramp(y,119,133),cloth*ramp(y,249,235)*ramp(x,485,462));
     let color=[r,g,v];
     if(old)color=[l*.28,l*.41,l*.54];
     else if(novice||age==='lateStudent')color=[l*.39,l*.60,l*.50];
     else if(b.kit==='dock')color=[l*.206,l*.526,l*.79];
     else if(kid)color=[l*.56,l*.76,l*.93];
     // A light beard must not pick up the blue or green shirt dye.
     const jaw=ramp(x,470,448)*ramp(y,183-.37*(x-430),171-.37*(x-430));
     const f=hat?0:fabric*(1-jaw);
     r=mix(r,color[0],f);g=mix(g,color[1],f);v=mix(v,color[2],f)
    }
    if(old&&y>=283&&y<342&&x>357){
     data[i]=gabardine(repr(r,g,v,alpha),alpha,x,y,r,g,v,l);
     continue
    }
   }else if(knit[age]){
    const c=knit[age];
    const f=arm?ramp(y,207,222):ramp(y,142,159)*max(ramp(x,197,171),ramp(y,166,185));
    const dress=f*ramp(r-v,64,104)*ramp(g-v,22,43);
    const thread=1.6*sin(x*12.32+y*18.6);
    r=mix(r,c[0]*l+thread,dress);g=mix(g,c[1]*l+thread,dress);v=mix(v,c[2]*l+thread,dress);
    const silver=age==='bakerLate'?.61:age==='patisserie'?.8:age==='senior'?.83:age==='linen'?.41:0;
    if(silver&&y<145){
     const edge=133-.16*(x-147);
     const f=ramp(y,edge+14,edge-2)*ramp(x,220,192)*silver;
     const t=49+l*.83+4*sin(x*127.35+y*28.28);
     r=mix(r,t+5,f);g=mix(g,t,f);v=mix(v,t-3,f)
     // Older Paz wears the linen roll-neck before Tom joins her.
     // Silver follows the existing curl highlights on both visits.
     if(age==='linen'){
      const bun=norm(x,y,163,96,59,54);
      const temple=norm(x,y,185,119,29,24);
      const halo=norm(x,y,220,106,22,19);
      const ear=norm(x,y,184,138,10,15);
      const amount=max(.57*bun,.79*temple,.52*halo)*ramp(y,136,119)*(1-ear);
      const lock=sin(.37*x+.72*y+2.4*sin(x*.3-.22*y));
      const q=64+1.03*l+16*lock+8.5*sin(2.37*x-1.39*y);
      r=mix(r,q+6,amount);g=mix(g,q+3,amount);v=mix(v,q+1,amount)
     }
    }
   }
   data[i]=repr(r,g,v,alpha)
  }
 }
 // In September 1959 the boys are ten and eleven. Refit only their
 // portraits before skinning. Keep the straw, cap and glasses identifiable
 // and let the same face follow the head through every nod and turn.
 function schoolPortrait(data,b){
  const right=b.side;
  for(let y=113;y<198;y++)for(let x=right?395:141;x<(right?464:224);x++){
   const i=x+y*N,p=data[i],alpha=p>>>24;
   if(!alpha)continue;
   let r=p&255,g=p>>8&255,v=p>>16&255;
   const l=.28*r+.56*g+.16*v;
   const grain=1.6*sin(2.3*x+.57*y)+1.8*cos(.62*x-2.57*y);
   if(!right){
    // Curls under the brim are dark at this age, even at the temple.
    const brim=120+.081*(x-156)+.0038*(x-156)**2;
    const curl=grain*.46;
    const hair=ramp(y,brim-1,brim+2)*max(
     ramp(y,141+curl,131+curl)*ramp(x,199,182),
     norm(x,y,172,135,7,11),norm(x,y,151,138,9,18));
    const chestnut=11+.25*l+grain*1.7;
    r=mix(r,chestnut+8,hair);g=mix(g,chestnut-4,hair);v=mix(v,chestnut-6,hair);
    const cheek=norm(x,y,188,160,20,20);
    const jaw=norm(x,y,191,178,19,15);
    const crease=norm(x,y,200,170,10,9);
    const detail=max(norm(x,y,203,152,10,6),norm(x,y,210,165,7,6),
     norm(x,y,201,177+.21*(x-200),12,3));
    const f=max(.77*cheek,.82*crease,.58*jaw)*(1-detail);
    const q=122+.36*(x-191)+18*cheek-11*jaw+.12*(l-70)+grain;
    r=mix(r,q+8,f);g=mix(g,q-47,f);v=mix(v,q-70,f)
   }else{
    // Catch light across a round cheek, leaving the bridge, lip contour,
    // edge of the ear and the soft shadow under the jaw intact.
    const cheek=norm(x,y,425,145,20,17);
    const chin=norm(x,y,426,160,17,12);
    const jaw=norm(x,y,439,146,15,20);
    const edge=155-.93*(x-445);
    const f=max(.7*cheek,.72*chin,jaw)*ramp(y,edge+6,edge-1)*ramp(y,122,133)*
     (1-max(norm(x,y,409,134,9,7),norm(x,y,414,161-.34*(x-414),12,4)));
    const q=184+19*cheek-6*chin-.75*(x-427)+.15*(l-137)+grain;
    r=mix(r,q+9,f);g=mix(g,q-60,f);v=mix(v,q-87,f)
   }
   data[i]=repr(r,g,v,alpha)
  }
 }
 // Weave the check and the jersey trim in local cloth coordinates.
 // Carry the colour of each boy's shirt through to the adult wardrobe.
 function schoolCloth(data,b){
  const right=b.side;
  const check=t=>span(cycle(t,20),1,2,5,6)*15-span(cycle(t,20),9,10,17,18)*11;
  for(let y=132;y<(right?240:323);y++)for(let x=right?440:36;x<(right?565:205);x++){
   const i=x+y*N,p=data[i],alpha=p>>>24;
   if(!alpha)continue;
   let r=p&255,g=p>>8&255,v=p>>16&255;
   const l=.28*r+.56*g+.16*v;
   if(right){
    const hem=217+.0084*(x-531)**2-y;
    const cloth=ramp(v-r,8,39)*span(x,486,497,554,561);
    const jersey=span(hem,1,2.4,14,15.4)*cloth;
    const stripe=max(span(hem,3,4,7,8),span(hem,9,10,11.5,12.5));
    const cream=.87*l+71;
    const trim=47+.28*l;
    const chain=max(norm(x,y,470,205,19,26),norm(x,y,484,162,9,37));
    const neck=clamp(.96*chain*ramp(y,180-.9*(x-470),186-.9*(x-470)));
    r=mix(mix(r,.63*l,neck),mix(trim-43,cream+8,stripe),jersey);
    g=mix(mix(g,.83*l,neck),mix(trim-23,cream,stripe),jersey);
    v=mix(mix(v,l,neck),mix(trim+8,cream-23,stripe),jersey)
   }else{
    const cloth=span(y,148,168,301,322)*ramp(g-r,4,16)*ramp(g-v,5,14);
    if(!cloth)continue;
    const u=x-.136*y+3*sin(.073*y+.019*x),w=y+.15*x+3*cos(.087*x);
    const q=.46*l+45+check(u)+check(w)+2.1*sin(x-.42*y);
    r=mix(r,q-24,cloth);g=mix(g,q+4,cloth);v=mix(v,q-12,cloth)
   }
   data[i]=repr(r,g,v,alpha)
  }
 }
 // Tom wears the wharf crew's sand cap with a swallow over the bill.
 // Paint once in the source UVs. The badge, curls and regatta bands
 // travel with his fitted head and sleeve at all four drawing sizes.
 function harbourKit(data){
  for(let y=63;y<231;y++)for(let x=355;x<570;x++){
   const i=x+y*N,p=data[i],alpha=p>>>24;
   if(!alpha)continue;
   let r=p&255,g=p>>8&255,v=p>>16&255;
   const l=.28*r+.56*g+.16*v;
   if(y<143&&x<486){
    const seam=y+.304*(x-417)-109;
    const crown=ramp(seam,3,-1)*ramp(x,471,463);
    const bill=ramp(v-r,3,19)*ramp(x,412,399);
    if(crown||bill){
     const weave=1.8*sin(.98*x-2.9*y)+1.2*cos(1.93*x+y);
     const shade=118+.92*l+weave+19*ramp(y,110,69)-13*span(seam,-6,-5,-4,-3);
     const u=x-401-.22*(y-98),w=y-98+.31*(x-401);
     const patch=ramp(hypot(u*1.21,w),9.1,7.9);
     const mark=clamp(norm(u,w+.54*abs(u)-1.4,0,0,6.3,1.8)*3);
     const q=mix(shade,24+.33*l,patch*(1-mark));
     r=mix(r,mix(.44*l,q+19-32*patch*(1-mark),crown),max(crown,bill));
     g=mix(g,mix(.84*l,q+4+18*patch*(1-mark),crown),max(crown,bill));
     v=mix(v,mix(l+18,q-25+65*patch*(1-mark),crown),max(crown,bill))
    }
    const curls=(1-crown)*ramp(x,410,424)*ramp(l,96,59)*
     max(ramp(y,137,119)*ramp(x,446,431),ramp(x,448,455)*ramp(y,140,124));
    if(curls){
     const light=42+l*1.24+6*sin(x*2.15+.71*y+sin(.39*y));
     r=mix(r,light+33,curls);g=mix(g,light-9,curls);v=mix(v,light-34,curls)
    }
   }
   if(x>=408&&x<451&&y>126&&y<167){
    const cheek=norm(x,y,427,145,18,14);
    const chin=norm(x,y,432,155,14,11);
    const jaw=norm(x,y,442,150,10,19);
    const edge=max(cheek,chin,jaw)*ramp(y,175-.63*(x-425),158-.63*(x-425));
    const grain=1.8*sin(1.9*x+.71*y)+2.1*cos(.71*x-2.4*y);
    const freckles=max(0,sin(x*.81+sin(1.4*y))+cos(y*.98+sin(1.37*x))-1.54);
    const tone=141+.29*l+16*cheek-8*chin+grain-41*freckles*cheek;
    r=mix(r,tone+7,.73*edge);g=mix(g,tone-59,.73*edge);v=mix(v,tone-88,.73*edge)
   }
   if(y>148&&x>424){
    // The far shoulder sits under the jaw. Replace the narrow ochre
    // sliver in the shared print with the shaded inside of the collar.
    const collar=y-165.5-.637*(x-445);
    const fold=ramp(collar,-.55,1.26)*span(x,436,442,460,467)*ramp(y,199,185);
    const shade=65+.16*l+11*norm(x,y,447,184,7,12)-22*span(collar,0,1,3,4);
    r=mix(r,.24*shade,fold);g=mix(g,.64*shade,fold);v=mix(v,.87*shade,fold);
    const cloth=ramp(v-r,19,48);
    const seam=x-494+.20*(y-198)-.001*(y-198)**2;
    const cuff=span(seam,0,6,59,66);
    const hem=216+.0084*(x-531)**2-y;
    const stripe=max(span(hem,4,5,10,11),span(hem,14,15,17,18)*.74);
    const bands=y+.24*(x-464)+1.3*sin(.09*x+.054*y)-202;
    const light=clamp(cloth*(stripe*cuff+span(bands,-10,-9,0,1)*(1-cuff)*ramp(x,535,508)));
    const stitch=75+1.12*l+2.1*sin(x*8.7+y*.85);
    r=mix(r,stitch+15,light);g=mix(g,stitch+7,light);v=mix(v,stitch-11,light)
   }
   data[i]=repr(r,g,v,alpha)
  }
 }
 function imaged(data){
  return buf(N,H,c=>{
   const p=c.createImageData(N,H);new Uint32Array(p.data.buffer).set(data);c.putImageData(p,0,0)
  })
 }
 function composite(im,s){
  const body=buf(N,H,()=>{}),sleeves=buf(N,H,()=>{}),source=buf(N,N,()=>{});
  const layers=new Map();
  for(const b of wardrobe[s]){
   if(b.none)continue;
   if(!layers.has(b.material))layers.set(b.material,atlas(im,b.material));
   const layer=layers.get(b.material),upper=layer.body.slice();
   agePixels(upper,b);
   if(school(s)){schoolPortrait(upper,b);schoolCloth(upper,b)}
   if(b.kit==='dock')harbourKit(upper);
   const side=b.side;
   const arm=layer.sleeves.slice();
  if(b.style==='knit')agePixels(arm,b,true);
   const seated=buf(N,N,c=>c.drawImage(layer.source,0,0));
   finishDress(seated,b);
   const start=side?313:0,end=side?N:313;
   function layerAt(to,from,lower){
    const c=to.getContext('2d');
    c.save();c.translate(b.X(0),b.Y(0));c.scale(b.k*b.flip,b.k);
    c.beginPath();
    if(lower){
     const line=b.material===0?(side?
      [0,341,284,392,300,415,325,416,345,403,395,389,484,382,499,397,516,387,548,362,570,349,627,349]:
      [0,272,291,222,313,206,330,206,331,264,403,264,465,240,482,203,515,226,522,251,541,241,627,241]):
      side?[0,341,270,372,294,401,325,369,402,363,460,371,482,373,490,368,498,356,507,337,544,320,627,320]:
      b.material===1?[0,270,263,245,291,209,315,209,345,242,388,260,481,224,527,220,543,220,552,234,567,240,627,239]:
      [0,263,263,249,291,230,331,248,385,256,431,263,454,242,480,229,505,225,525,230,539,235,627,243];
     c.moveTo(side?N:0,0);
     for(let i=0;i<line.length;i+=2)c.lineTo(line[i+1],line[i]);
     c.lineTo(side?N:0,N);c.closePath()
    }else c.rect(start,0,end-start,H);
    c.clip();c.drawImage(from,0,0);c.restore()
   }
   layerAt(body,imaged(upper),false);
   layerAt(sleeves,imaged(arm),false);
   layerAt(source,seated,true)
  }
  const read=c=>new Uint32Array(c.getContext('2d').getImageData(0,0,N,H).data.buffer);
  return {im,s,body:read(body),sleeves:read(sleeves),source,grip:graspTexture(im,s)}
 }
 function square(s,file,rank){
  const [cx,y,w]=boards[s],r=rank/8,scale=.876+.124*r;
  return [cx+(file/8-.5)*w*scale+(.5-r)*8,y-16+16*r,(-.5+r)*94]
 }
 // A composed endgame, from White's twenty-ninth move to mate with
 // the inlaid knight. Files run away from the far side of the table.
 // Disciplined snapshots make a late visit and a continuous visit agree.
 const score=(
  'g3f5 e6d4 d2f4 g8h8 g4g5 c8d7 f4e5 d4b3 c1c2 h8d8 '+
  'c2c3 b3a5 e5h2 a5b7 c3b2 b7c5 f5h4 c5d3 b2c3 f7h5 '+
  'c3d3 d8h8 d3d2 h8f8 h1e1 f8d8 e1e5 h5f7 h4g2 d8a8 '+
  'd2e3 d7c7 h2g1 a8e8 g2f4 c7b6 e3d3 b6a6 e5e4 f7c4 '+
  'd3e3 e8b8 f4g2 c4f7 e3f4 b5b4 g2e3 a6a5 f4g4 h6h5 '+
  'g4f3 b8b7 e4e5 a5a4 f3f2 b7d7 e5e4 d7d2 f2e1 a4b5 '+
  'e4e5 b5a6 e1d2 f7g6 e3g2 g6h7 e5e6 a6b7 e6b6 b7a8 '+
  'd2e1 h7c2 g2e3 c2d3 b6b4 d3a6 b4b2 a6c8 e3d5 c8d7 '+
  'd5c7 '
 ).trim().split(' ');
 const files='abcdefgh';
 const initial={c1:'wK',d2:'wB',h1:'wR',g3:'wN',g4:'wP',c8:'bK',f7:'bB',g8:'bR',e6:'bN',b5:'bP',h6:'bP'};
 const role={N:'knight',B:'bishop',P:'pawn',R:'rook',K:'king',Q:'queen'};
 const crown={N:26.3,B:26.2,P:18.1,R:20.3,K:34.1,Q:31.4};
 function fen(board,i,quiet){
  const rows=[];
  for(let rank=8;rank>=1;rank--){
   let row='',empty=0;
   for(const f of files){
    const p=board[f+rank];
    if(!p){empty++;continue}
    if(empty){row+=empty;empty=0}
    row+=p[0]==='w'?p[1]:p[1].toLowerCase()
   }
   rows.push(row+(empty||''))
  }
  return rows.join('/')+(i%2?' b':' w')+' - - '+quiet+' '+(29+floor(i/2))
 }
 function exhibition(){
  const beats=[],frames=[],events=[];
  const delays=[5.8,7.36,8.21,10.8,5.21,6.46,12.3,13.9,7.8,6.04,5.4,11.8,7.31];
  let board={...initial},time=0,quiet=0,taken=[];
  const hold=(ply,at)=>frames.push({ply,at,board,taken,fen:fen(board,ply,quiet)});
  hold(0,0);
  for(let i=0;i<score.length;i++){
   const move=score[i],from=move.slice(0,2),to=move.slice(2),side=i%2;
   const code=board[from],victim=board[to],rate=i<2?1:.936+.119*(.5+.5*sin(i*7.61));
   const beat=(source,target,piece,remove,speed)=>{
    const event={i,side,move,source,target,piece,remove,start:time,rate:speed,land:time+2.23*speed};
    events.push(event);return event
   };
   if(victim){
    beat(to,'@'+taken.length,victim,true,.83);
    time+=3.11;
    taken=taken.concat(victim)
   }
   const main=beat(from,to,code,false,rate);
   beats.push(main);quiet=code[1]==='P'||victim?0:quiet+1;
   board={...board,[to]:code};delete board[from];
   hold(i+1,main.land);
   time+=i===0?4.45:i===1?4.87:delays[(i*7+floor(i/5))%delays.length]+.64*(1+sin(i*41.72));
   time=Math.round(time*100)/100
  }
  return {beats,events,frames,duration:frames.at(-1).at}
 }
 const log=exhibition();
 function preceding(list,t,field){
  let a=-1,b=list.length;
  while(b-a>1){
   const i=(a+b)>>1;if(list[i][field]<=t)a=i;else b=i
  }
  return a
 }
 function moment(t){
  const i=preceding(log.frames,t,'at'),snapshot=log.frames[max(0,i)];
  const index=preceding(log.events,t,'start'),event=log.events[max(0,index)];
  const elapsed=(t-event.start)/event.rate,final=i===score.length;
  const moving=elapsed>=0&&elapsed<3.55;
  const phase=moving?(elapsed<.1?'think':elapsed<.9?'reach':elapsed<1.14?'grip':
   elapsed<1.51?'lift':elapsed<1.81?'carry':t<event.land?'place':elapsed<2.53?'release':'withdraw'):
   final?'mate':'think';
  return {snapshot,event,index,elapsed,moving,phase,final,t}
 }
 function state(t){
  const time=Number.isFinite(t)?max(0,t):0;
  const {snapshot:v,event,phase,moving,final,index}=moment(time);
  const next=log.beats[v.ply];
  return {ply:v.ply,side:v.ply%2?'b':'w',board:{...v.board},fen:v.fen,
   move:next?.move||null,lastMove:score[v.ply-1]||null,phase,
   hand:moving?(event.side?'b':'w'):null,holding:moving&&event.start+1.1*event.rate<=time&&time<event.land?event.piece:null,
   clearing:moving&&event.remove,captured:v.taken.slice(),nextAt:next?.land??null,
   tapAt:event.land<=time?event.land:(log.events[index-1]?.land??null),
   end:final,duration:log.duration,result:final?'1-0':'*'}
 }
 function target(s,sq){
  if(sq[0]!=='@')return square(s,+sq[1]-.5,files.indexOf(sq[0])+.5);
  const [x,y,w]=boards[s],i=+sq[1];
  return [x-w*.5-9-i*6,y+2.5+i*1.57,58+i*8]
 }
 function turn(s,j,t,g=moment(t),solo=false){
  let id=g.index;
  while(id>=0&&(solo?j!==0:log.events[id].side!==j))id--;
  const a=log.events[max(0,id)],p=id<0?20+t:(t-a.start)/a.rate;
  const reach=span(p,.10,1.04,2.34,3.52),carry=ramp(p,1.39,2.02);
  const lift=span(p,1.14,1.51,1.81,2.23),grip=span(p,.89,1.10,2.26,2.56);
  const open=span(p,.18,.63,.96,1.14)+span(p,2.22,2.52,2.81,3.31);
  const float=pulse(p,.12,.66,1.04)+1.16*pulse(p,2.34,2.76,3.51);
  const from=target(s,a.source),to=target(s,a.target),back=to[0]<from[0];
  const pos=plus(from,sub(to,from),carry);
  pos[1]-=lift*(s===3?29:34)+5.7*sin(carry*PI);
  const tilt=(back?-1:1)*lift*.073*sin(carry*PI*2+.3);
  const crest=crown[a.piece[1]],contact=[pos[0]+crest*sin(tilt),pos[1]-crest*cos(tilt),pos[2]];
  let future=g.index+1;
  while(future<log.events.length&&(solo?j!==0:log.events[future].side!==j))future++;
  const tail=future>=log.events.length?1:ramp(log.events[future].start-t,0,.58);
  return {p,reach,carry,grip,open,float,lift,back,pos,tilt,contact,code:a.piece,active:id===g.index&&g.moving,tail,remove:a.remove}
 }
 function actor(s,j,t,g=moment(t),solo=false){
  const dir=j?-1:1,b=wardrobe[s][j],play=turn(s,j,t,g,solo),other=turn(s,1-j,t,g,solo);
  const {reach,carry,lift,p,back,pos}=play,answer=other.p;
  const think=play.tail*span(p,7.31,8.29,8.78,9.25)+span(p,0,.42,.63,1.09);
  const concede=other.tail*span(answer,2.06,2.84,3.44,4.30);
  const watch=span(answer,.31,1.46,2.38,3.05);
  const pleased=play.tail*span(p,2.15,2.89,3.76,4.72);
  const glance=(play.tail*span(p,2.53,3.24,3.81,4.44)+other.tail*span(answer,2.45,2.83,3.47,4.25))*(solo?.41:1);
  const shift=play.tail*span(p,4.21,5.13,5.69,6.44);
  const scan=span(answer,.44,.93,1.52,2.0)+.57*span(cycle(t+1.8*j,12.8+.16*s),6.1,6.72,7.91,8.65);
  const nod=pulse(answer,2.07,2.52,3.26)+.43*other.tail*pulse(answer,3.35,3.57,4.09)+.52*pulse(p,1.93,2.32,2.77);
  const grin=min(1,.36*watch+.76*concede+pleased*(back?.62:.94));
  const r=t*(j?1.33:1.52)+s*.89+j*1.23,breath=sin(r)+.27*sin(r*1.58);
  const extra=clamp((dir*(play.contact[0]-b.W[0])-111)/61);
  const lean=.017*breath+(.084+.112*extra)*reach+.032*watch-.076*pleased-.035*concede+.048*think-.035*shift;
  const yaw=.046*sin(r*.74)+.094*reach-.129*glance+.028*scan;
  const pitch=.021*breath+.092*think+.098*nod+.043*scan-.227*glance-.065*lift-.073*reach;
  const y=-1.64*breath-.76*lift-3.38*pleased+1.38*watch+1.41*nod;
  const torso=pivot([...b.hip,0],[b.hip[0],b.hip[1]+y,3*sin(r)],dir*lean,dir*yaw*.51,-.023*lean);
  const neck=at(torso,...b.neck);
  neck[0]+=dir*(1.3*think+2.34*watch-2*glance);
  neck[1]+=-1.47*reach-2.14*glance+1.03*nod;
  const head=pivot([...b.neck,0],neck,dir*(pitch+lean*.73),dir*yaw,.052*scan-.051*glance);
  const pause=cycle(t+j*3.64+s*.71,j?10.29:11.14);
  const blink=pulse(p,.03,.118,.27)+pulse(p,2.51,2.59,2.70)+pulse(pause,1.06,1.14,1.29)+pulse(pause,5.13,5.2,5.37)+pulse(pause,8.62,8.71,8.82);
  const eye=clamp(1-.72*think-.41*grin-blink);
  // Resting fingers follow the jaw. Let go first, roll the wrist while
  // the elbow rises, close around the crest, then set down and release.
  const cuff=b.style==='watch',slide=concede*(cuff?0:1);
  const [rx,ry]=b.rest||[199,276];
  const rest=cuff?[rx+1.6*breath,ry+.98*breath]:at(head,...b.W);
  if(!cuff){
   rest[0]+=dir*(.58*watch+.33*breath+.56*grin-4.46*slide);
   rest[1]+=10.82*slide-1.23*grin+.48*sin(r*1.3)
  }
  const elevation=play.float*(cuff?24:26);
  const twist=span(p,.18,.83,2.55,3.39);
  const angle=mix(cuff?.42:b.angle+.044*breath+.266*slide,.009,twist)+play.tilt;
  const reachX=play.contact[0]-dir*45.6*(b.handScale||1),reachY=play.contact[1]-25.8*(b.handScale||1);
  const W=[mix(rest[0],reachX,reach)+dir*(cuff?3:19.3)*play.float,mix(rest[1],reachY,reach)-elevation,0];
  const extend=dir*(W[0]-b.W[0]);
  const E=[b.E[0]+dir*(.238*extend+1.5*breath),b.E[1]-10.32*reach-6.4*lift-5.91*play.float+.44*breath,b.E[2]];
  if(cuff){E[0]+=12*reach;E[1]+=21*(1-reach)-7*reach}
  const D=distance(b.E,b.W);
  const reachLength=hypot(W[0]-E[0],W[1]-E[1]);
  if(reachLength>D*.85){
   const k=1-D*.85/reachLength;
   E[0]+=k*(W[0]-E[0]);E[1]+=k*(W[1]-E[1])
  }
  const S=fixedLength(E,at(torso,...b.S),distance(b.S,b.E));
  const dx=W[0]-E[0],dy=W[1]-E[1];
  W[2]=E[2]+(cuff?-1:1)*sqrt(max(0,D*D-dx*dx-dy*dy));
  return {s,j,b,t,dir,play,other,torso,neck,head,eye,grin,nod,think,watch,scan,glance,lean,breath,S,E,W,angle,twist}
 }
 // Native cloth, chin and limb occlusion mattes.
 function fillMask(mask,p,tag){
  const hit=[];
  for(let y=0;y<H;y++){
   hit.length=0;
   for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const a=p[i+1],b=p[j+1];
    if((a>y)!==(b>y))hit.push(p[i]+(p[j]-p[i])*(y-a)/(b-a))
   }
   hit.sort((a,b)=>a-b);
   for(let i=1;i<hit.length;i+=2)mask.fill(tag,N*y+Math.ceil(hit[i-1]),N*y+Math.ceil(hit[i]))
  }
 }
 const table=[
  [0,245,48,243,39,320,0,333],
  [0,244,34,239,34,314,0,327],
  [0,244,62,248,57,318,0,333],
  [0,245,47,246,41,324,0,333]
 ];
 const right=[
  [592,264,627,225,627,342,566,342],
  [602,292,627,273,627,342,583,342],
  [592,251,627,241,627,342,604,342],
  [597,248,627,243,627,342,605,342]
 ];
 const scenery=[
  [210,343,210,300,247,293,393,293,417,300,416,343],
  [183,343,202,308,210,302,231,293,381,294,411,302,410,343],
  [218,342,218,293,239,284,377,282,394,291,406,293,403,342],
  [219,342,219,290,247,279,395,278,420,289,419,342]
 ];
 const boardCut=[[248,382,255],[232,385,259],[249,376,242],[253,391,234]];
 function atlas(im,s){
  const source=buf(N,N,c=>c.drawImage(im,s%2*im.width/2,(s>>1)*im.height/2,im.width/2,im.height/2,0,0,N,N));
  const view=source.getContext('2d'),pixels=view.getImageData(0,0,N,H),original=new Uint32Array(pixels.data.buffer);
  const body=original.slice(),fixed=new Uint32Array(N*H),mask=new Uint8Array(N*H),sleeves=new Uint32Array(N*H);
  for(const b of wardrobe[s])fillMask(mask,b.edge,1);
  for(const poly of [scenery[s],table[s],right[s]])fillMask(mask,poly,2);
  const [x0,x1,y0]=boardCut[s],top=boards[s][1];
  function cloth(x,y){return original[floor(x)+floor(y)*N]||0}
  for(let y=0;y<H;y++)for(let x=0;x<N;x++){
   const i=y*N+x;
   if(y>=y0&&y<top&&x>=x0&&x<=x1){body[i]=0;continue}
   if(mask[i]===2||y>=326){fixed[i]=body[i];body[i]=0;continue}
   if(mask[i]===1){
    sleeves[i]=body[i];body[i]=0;
    if(s===0){
     if(x<215&&y>208)body[i]=cloth(199+(x-204)*.51,y);
     if(x>413&&y>207)body[i]=cloth(429+(x-419)*.4,y)
    }else if(s===1){
     if(x<208&&y>=215&&x>100){
      if(x<202+(y-217)*.08)body[i]=cloth(115+.80*(x-110),266+(y-217)*.76)
     }
     if(x>=415&&y>194)body[i]=cloth(442+.58*(x-418),y+9)
    }else if(s===2){
     if(x<203&&y>202)body[i]=cloth(192-(x-194)*.38,y);
     if(y>252&&(x<201+(y-251)*1.75)&&x<233)body[i]=cloth(178+(x-187)*.36,y);
     if(x>=417&&y>186)body[i]=cloth(437+(x-418)*.42,y)
    }else if(s===3){
     if(x>437&&y>196)body[i]=cloth(458+(x-436)*.30,y);
     if(x<201&&y>235)body[i]=cloth(170+(x-186)*.38,y)
    }
   }
  }
  clean(s,body,sleeves,cloth);
  finishEdges(s,body,sleeves,cloth);
  pixels.data.fill(0);new Uint32Array(pixels.data.buffer).set(fixed);view.putImageData(pixels,0,0);
  const grip=graspTexture(im,s);
  return {im,s,source,body,sleeves,grip}
 }
 // A row describes the newly visible silhouette and the first clean
 // garment texel behind the arm. Knitwear and jacket lapels can then
 // wrap along the shoulder as the elbow clears the body.
 const silhouette=[
  [185,228,228,190,226,222,196,223,208,203,221,205,210,216,203,215,211,202,221,207,205,239,212,210,268,213,209,297,212,209],
  [177,410,410,185,411,416,191,413,429,198,420,435,205,432,442,211,434,441,221,428,433,251,425,429,276,423,426,296,421,423],
  [210,205,205,216,207,207,249,207,207,267,208,208,280,211,211,294,213,213],
  [172,422,422,177,423,429,183,431,440,188,438,447,195,441,450,202,436,446,221,424,429,240,416,427,267,420,431,283,428,432,299,431,435],
  [169,230,230,174,228,219,179,220,201,181,212,202,182,200,199,185,196,196,210,202,202,233,201,201,247,207,204,256,220,215],
  [163,409,409,166,412,418,170,418,431,173,426,436,179,438,442,185,440,444,196,434,440,220,421,433,230,419,434,239,428,437,251,433,438,263,435,436,272,431,431,280,425,425],
  [151,219,219,158,218,202,162,209,194,166,199,190,167,171,171,190,178,178,221,186,186,249,196,192,260,202,196],
  [154,437,437,159,440,448,164,448,456,171,457,464,178,464,468,184,464,468,202,452,460,225,441,449,254,438,448,273,435,442,283,425,434]
 ];
 function profile(row,y){
  for(let k=3;k<row.length;k+=3)if(y<=row[k]){
   const f=clamp((y-row[k-3])/(row[k]-row[k-3]));
   return [mix(row[k-2],row[k+1],f),mix(row[k-1],row[k+2],f)]
  }
  return row.slice(-2)
 }
 function blend(a,b,f){
  let result=0;
  for(let i=0;i<32;i+=8)result|=(mix(a>>>i&255,b>>>i&255,f)+.5)<<i;
  return result
 }
 function clean(s,body,sleeves,cloth){
  for(let j=0;j<2;j++){
   const row=silhouette[s*2+j],dir=j?-1:1;
   for(let y=row[0];y<=row.at(-3);y++){
    const [edge,source]=profile(row,y),r=abs(source-edge),width=max(13,22+r);
    const end=j?365:259;
    for(let x=floor(edge-dir*width);(x-end)*dir<=0;x+=dir){
     const k=x+y*N,d=(edge-x)*dir;
     if(s===1&&!j){
      if(y>=213&&y<=263&&x<=211)continue;
      if(y>249&&x>212)body[k]=0;
      continue
     }
     if(d<-.52){body[k]=0;continue}
     const u=mix(source,edge-width*dir,clamp(d/width));
     const p=cloth(u,y),p1=cloth(u+1,y);
     let sample=blend(p,p1,u-floor(u));
     if((sample>>>24)<64&&d>1.3)sample=cloth(u-dir*2,y);
     const alpha=(sample>>>24)*clamp(d+.51);
     body[k]=(sample&0xffffff)|(alpha<<24)
    }
   }
  }
  if(s===1){
   // The raised nearer arm had hidden a band of the flowered shirt.
   // Continue its motif from below the elbow, keeping the rolled sleeve.
   for(let y=207;y<=300;y++)for(let x=104;x<221;x++){
    const k=y*N+x;
    const start=218+max(0,132-x)*.81;
    const edge=207-.06*(y-240)+.16*max(0,y-259);
    if(x>edge+.46){body[k]=0;continue}
    if(y>264){body[k]=cloth(min(x,211),y);continue}
    const lower=260-.08*max(0,x-182);
    const f=ramp(y,start-5,start+1.8)*ramp(y,lower+4,lower-1.4)*ramp(x,106,119);
    if(!f){body[k]=cloth(x,y);continue}
    const u=186-.83*(x-144),v=260+max(0,lower-y)*.72;
    const tile=cloth(min(198,u),v);
    const a=blend(cloth(x,y),tile,f);
    body[k]=(a&0xffffff)|(floor(clamp(edge+.5-x)*(a>>>24))<<24)
   }
  }
  // Trim table-coloured, shirt-coloured and beard-coloured pixels from
  // the limb material. Pad behind each elbow with its own inward sample.
  for(let y=153;y<=301;y++)for(let x=100;x<=467;x++){
   const k=x+N*y,j=+(x>310);
   if(s===0&&!j){
    if(y>219&&y<296&&x>=221&&x<249&&x>=229-.17*(y-218))sleeves[k]=cloth(x,y);
    if(y>212&&x<211||y>218&&x<221||y>=297||y>=245&&x>=249)sleeves[k]=0
   }else if(s===0){
    if(y>201&&x>=369&&x<=414&&y<290)sleeves[k]=cloth(x,y);
    if(x>=416&&y>218||y>=230&&x>409||y>239&&x<384||y>280)sleeves[k]=0
   }else if(s===1&&!j){
    if(x>229||y>min(257.21,258-.229*(x-166))&&x<215||x<122-.32*(y-218)||y<218+.035*(x-155))sleeves[k]=0
   }else if(s===1){
    if(y>212&&x>374&&x<411&&y<293)sleeves[k]=cloth(x,y);
    if(y>205&&x>409-.07*(y-208)||y>287||y>262&&x<381||y<206&&x>442)sleeves[k]=0;
    if(x>413&&y<213&&sleeves[k]&&(sleeves[k]&255)<97)sleeves[k]=0
   }else if(s===2&&!j){
    if(y>188&&x>=204&&x<233&&y<255)sleeves[k]=cloth(x,y);
    if(y>243+.42*(x-195)&&y>240||y>199&&x<209-.14*(y-205)||y<193&&x<205)sleeves[k]=0;
    if(x>=218&&x<236&&y>249&&y<275)body[k]=cloth(x,y)
   }else if(s===2){
    if(y>=184&&x>=386&&x<=417&&y<281)sleeves[k]=cloth(x,y);
    if(y>=190&&x>416-.056*(y-191)&&y<230||x>=419&&y>=223||y>273+(410-x)*.22)sleeves[k]=0;
    if(y<192&&x>432-.28*(y-175)&&x>421)sleeves[k]=0
   }else if(s===3&&!j){
    if(y>185&&x>188&&x<239&&x>219-.51*(y-202)&&y<258+.25*(x-180))sleeves[k]=cloth(x,y);
    if(y>=258+.25*(x-181))sleeves[k]=0;
    if(y>=260+.22*(x-178)&&x>=187&&x<226&&y<284)body[k]=cloth(x,y)
   }else{
    if(y>=187&&x>=405&&x<439&&y<279)sleeves[k]=cloth(x,y);
    if(x>438&&y>192||x>457&&y>166||y>212&&x>437+.047*(y-214))sleeves[k]=0
   }
  }
 }
 function finishEdges(s,body,sleeves,cloth){
  if(s===2){
   // Reconstruct the shadow under both chins when fingers let go.
   for(let y=161;y<=198;y++){
    for(let x=194;x<232;x++){
     if(y<171||y>=187)continue;
     if(y>175&&x>=198&&x<=215&&y>178.2-.22*(213-x)){body[x+y*N]=0;continue}
     const edge=178.76-.017*(x-214)**2,limit=x<214?169+.13*(x-193):170;
     const i=x+y*N;
     if(y>=edge+.5&&x>=198){body[i]=0;continue}
     if(y<limit||x<199)continue;
     const p=cloth(min(220,206+.52*(x-201)),169+floor((y-169)*.36));
     const level=ramp(y,171,177),shade=16+level*22;
     const red=max(0,(p&255)-shade),green=max(0,(p>>>8&255)-shade),blue=max(0,(p>>>16&255)-shade);
     const tone=0xff000000|(red|0)|(green<<8)|(blue<<16);
     const prev=body[i],f=level*ramp(x,199,206)*ramp(x,227,218);
     const alpha=floor(clamp(edge+.45-y)*max(prev>>>24,255*f));
     body[i]=(alpha<<24)|(blend(prev,tone,f)&0xffffff)
    }
    for(let x=417;x<449;x++){
     const k=x+y*N,edge=171.4-.028*(x-430)**2;
     if(x<445&&y>=edge+.5&&y<186){
      const side=445-.47*(y-174);
      if(x<side-.5)body[k]=0;
      else if(y>=178&&x<446)body[k]=cloth(447+(x-side)*.76,y)
     }
     if(y<=edge+.5&&y>=163&&x>=418&&x<442){
      const p=cloth(419+floor(.65*(x-417)),163);
      const alpha=floor(255*clamp(edge+.5-y));
      const f=ramp(y,164,170)*ramp(x,418,425)*ramp(x,443,436);
      body[k]=(alpha<<24)|(blend(body[k],p,f)&0xffffff)
     }
    }
   }
   for(let y=241;y<287;y++)for(let x=196;x<235;x++){
    const k=y*N+x,t=248+.42*(x-193);
    if(y<t&&x>201){body[k]=0;continue}
    if(y>=t-.55&&y<=t+6&&x>199){
     const p=cloth(x,y+3);
     body[k]=(p&0xffffff)|(floor(clamp(y-t+.5)*(p>>>24))<<24)
    }
   }
   for(let y=185;y<=221;y++)for(let x=410;x<447;x++){
    const k=x+y*N,edge=442-.51*(y-185);
    if(x<edge)body[k]=0
   }
   for(let y=233;y<289;y++)for(let x=416;x<463;x++){
    const k=x+y*N;
    const edge=y<254?426+.93*(y-233):445+.27*(y-254);
    const shirt=441+.6*(y-240);
    const watch=296-.55*(x-412);
    if(y<watch&&x<max(edge,shirt)-.5&&y>236)body[k]=0;
    if(y<watch&&x<shirt+1&&y>=246)body[k]=0
   }
   for(let y=267;y<287;y++)for(let x=417;x<442;x++){
    if(y<284-.46*(x-417))body[x+y*N]=0
   }
  }else if(s===1){
   for(let y=210;y<=284;y++)for(let x=104;x<=202;x++){
    const k=x+y*N;
    if(x<124&&y<239)body[k]=cloth(x,y);
    if(x<132&&y>=232&&y<270){
     const sample=cloth(124+(x-107)*.48,272+(y-244)*.36);
     body[k]=blend(body[k],sample,ramp(y,232,239)*ramp(y,270,258)*ramp(x,107,119))
    }
   }
  }
  if(s===3){
   for(let y=236;y<=269;y++)for(let x=182;x<225;x++){
    if(y<261+.16*(x-181)&&x>185+.29*(y-236))body[x+y*N]=0
   }
  }
  // Build the missing end of each sleeve in the same polar coordinates
  // as its skin. At the elbow it rounds over the tip of the ulna.
  for(let j=0;j<2;j++){
   const {E:[x,y],W:[u,v]}=wardrobe[s][j];
   const len=hypot(u-x,v-y),dx=(u-x)/len,dy=(v-y)/len;
   const radius=[[16.2,15.7],[18.1,15.9],[14.9,16.7],[13.7,14.7]][s][j];
   const sample=[[16,19],[25,25],[23,21],[19,22]][s][j];
   for(let yy=y-34;yy<=y+30;yy++)for(let xx=x-36;xx<=x+36;xx++){
    const k=xx+yy*N,p=sleeves[k],d=(xx-x)*dx+(yy-y)*dy,q=(yy-y)*dx-(xx-x)*dy;
    const cap=hypot(q,min(0,d));
    if(d>sample+6)continue;
    const aa=clamp(radius+.5-cap);
    const f=ramp(d,sample+5,1);
    let fwd=sample+.13*d+1.12*sin(q*.41);
    const lateral=q*.77;
    const color=cloth(x+dx*fwd-dy*lateral,y+dy*fwd+dx*lateral);
    const candidate=blend(p,color,p?f:1);
    const feather=ramp(d,sample-5,sample+6);
    const a=floor(mix(aa*(candidate>>>24),p>>>24,feather));
    let rgb=candidate&0xffffff;
    if(s===2&&j){
     const light=(ramp(d,sample+7,1)*(-18+15*sqrt(max(0,1-(cap/radius)**2))-11*q/radius))+2.1*sin(xx*16.12+yy*12.19);
     const base=rgb;
     rgb=0;
     for(let k=0;k<24;k+=8)rgb|=min(255,max(0,(base>>>k&255)+light))<<k
    }
    sleeves[k]=rgb|(a<<24)
   }
  }
 }
 // Sample the one grasping hand on the wardrobe sheet. The wrist, each
 // knuckle and the curved fingertip pads get separate weights. Transfer
 // the warm side-light and skin detail to the other players' palettes.
 function graspTexture(im,s){
  const source=buf(64,56,c=>c.drawImage(im,N+220,215,64,56,0,0,64,56));
  const pixels=source.getContext('2d').getImageData(0,0,64,56).data;
  const dst=new Uint32Array(N*H);
  for(let j=0;j<2;j++){
   const b=wardrobe[s][j],rgb=b.skin;
   for(let y=0;y<56;y++)for(let x=7;x<64;x++){
    const sampleX=max(13,x);
    const i=4*(sampleX+y*64),r=pixels[i],g=pixels[i+1],blue=pixels[i+2],alpha=pixels[i+3];
    if(y>31+.41*(x-10)||x>54&&y<14+.91*(x-54))continue;
    if(alpha<60||y>=51||y>40&&g>104||x<=12&&y>8&&y<31&&r>184||y<8)continue;
    const luminance=.64*(r-119)+.36*(g-65);
    const hue=(r-g-54)*.3;
    const red=min(255,max(0,rgb[0]+1.07*luminance+hue));
    const green=min(255,max(0,rgb[1]+luminance-hue));
    const azure=min(255,max(0,rgb[2]+.76*luminance+.17*(blue-41)));
    const a=alpha*ramp(x,7,15);
    dst[(j?400:100)+x+N*(200+y)]=(a<<24)|(azure<<16)|(green<<8)|red
   }
  }
  return dst
 }
 function layerMesh(s,data,grasp,small){
  const {vs,faces,pts}=mesh(s,data,small);
  for(const v of vs){
   const b=wardrobe[s][v.j];
   if(grasp){
    v.rx=v.x-(v.j?400:100)-11;
    v.ry=v.y-219;
    v.tip=ramp(v.ry,2,30)*ramp(v.rx,20,41);
    v.joint=ramp(v.rx,17,35);v.curl=ramp(v.rx,31,52)
   }else{
    const [x,y]=b.E,[u,w]=b.W,d=max(.1,hypot(u-x,w-y));
    v.along=((v.x-x)*(u-x)+(v.y-y)*(w-y))/d**2;
    v.across=((v.x-x)*(y-w)+(v.y-y)*(u-x))/d;
    v.hand=ramp(v.along,1-9/d,1+1/d);
    v.hide=ramp(v.along,1-1/d,1+8/d)
   }
  }
  return {vs,faces,pts}
 }
 function layerRig(s,n,data,grasp,small,prepared){
  const {vs,faces,pts}=prepared||layerMesh(s,data,grasp,small);
  const scale=n/N,h=ceil(H*scale),skin=buf(n,h,()=>{}),c=skin.getContext('2d'),out=c.createImageData(n,h);
  return {vs,faces,pts,data,skin,c,out,dim:n,n:N,scale,px:new Uint32Array(out.data.buffer),zbuf:new Float32Array(n*h)}
 }
 // The nearer sleeve shortens in projection as the elbow comes forward.
 // Use the same moving rim for the shirt, skin and elbow overlap.
 function watchCuff({b,S,E,torso}){
  // The first lesson uses a smaller body. Scale the projected elbow
  // and the cloth turn together while retaining the adult cuff length.
  const k=b.k,fit=b.kid?k:1,mound=at(torso,...b.S);
  const lift=ramp((E[1]-S[1])/fit,46,20),advance=(E[0]-S[0])*lift;
  const cap=[mound[0]-6*k,mound[1]+5*k],hem=[S[0]+3+.16*advance,S[1]+26*k-5*fit*lift];
  const arm=[S[0]+1+.12*advance,S[1]+fit*(29-8*lift)];
  // Across the board the sleeve turns to follow the straightening arm.
  const reach=b.kid?ramp((E[0]-S[0])/fit,14,35):ramp(E[0]-S[0],19,44);
  if(reach){
   const d=hypot(hem[0]-cap[0],hem[1]-cap[1])/max(1,hypot(E[0]-cap[0],E[1]-cap[1]));
   const amount=b.kid?min(.86,d):d;
   for(let i=0;i<2;i++){
    hem[i]=mix(hem[i],mix(cap[i],E[i],amount),reach);
    arm[i]=mix(arm[i],hem[i],reach)
   }
  }
  return {mound,cap,hem,arm,fit}
 }
 // Léon's watch rolls with the projected forearm. Blend the cap into
 // the upper arm where the two overlap below the moving green cuff.
 function elbowFold(r,a){
  const {px,dim,scale}=r,{E,W,b}=a;
  const len=max(1,hypot(W[0]-E[0],W[1]-E[1])),dx=(W[0]-E[0])/len,dy=(W[1]-E[1])/len;
  const {arm,cap,hem:[hx,hy]}=a.cuff;
  const ux=arm[0]-E[0],uy=arm[1]-E[1],l2=max(1,ux*ux+uy*uy);
  const cx=hx-cap[0],cy=hy-cap[1],cl=max(1,hypot(cx,cy));
  const x0=max(0,floor((E[0]-24)*scale)),x1=min(dim,ceil((W[0]+18)*scale));
  const y0=max(0,floor((min(E[1],W[1])-26)*scale)),y1=min(ceil(H*scale),ceil((max(E[1],W[1])+26)*scale));
  for(let row=y0;row<y1;row++)for(let col=x0;col<x1;col++){
   const k=col+row*dim,p=px[k];
   if(!p)continue;
   const x=(col+.5)/scale,y=(row+.5)/scale,u=x-E[0],v=y-E[1];
   const d=u*dx+v*dy,q=v*dx-u*dy,t=d/len;
   if(t>.93)continue;
   // The old table edge cut a step in the painted underside. Carry a
   // single tapered outline up to the watch, even when foreshortened.
   const radius=b.k*(17.2+1.1*ramp(t,.05,.28)-7.7*ramp(t,.24,.94));
   const edge=radius-hypot(min(0,d),q);
   let cover=mix(clamp(.5+edge*scale),1,ramp(t,.82,.93));
   if(d<13&&cover){
     const s=clamp((u*ux+v*uy)/l2),margin=16.6*a.cuff.fit-hypot(u-s*ux,v-s*uy);
    const hem=((x-hx)*cx+(y-hy)*cy)/cl;
    const overlap=ramp(margin,0,6)*ramp(hem,5,11);
    cover*=1-overlap*ramp(d,13,-12)
   }
   if(cover<1)px[k]=((cover*(p>>>24))<<24)|(p&0xffffff)
  }
 }
 function forearm(r,actors,grasp){
  const {pts,px,zbuf,scale}=r;
  px.fill(0);zbuf.fill(-500);
  const state=actors.map(({b,W,E,dir,angle,twist,play,head})=>{
   const d=hypot(W[0]-E[0],W[1]-E[1]),dx=(W[0]-E[0])/d,dy=(W[1]-E[1])/d;
   const rotation=grasp?angle:dir*(angle-b.angle)+Math.atan2(head[4],head[0])*(1-twist);
   return {b,W,E,dir,dx,dy,c:cos(rotation),s:sin(rotation),open:play.open,hold:play.grip,
    switchHand:b.style==='watch'?1:ramp(twist,.19,.33),fold:1-twist}
  });
  for(let i=0;i<r.vs.length;i++){
   const v=r.vs[i],{b,E,W,dir,dx,dy,c,s,open,hold,switchHand,fold}=state[v.j],k=i*5;
   let X,Y,Z;
   if(grasp){
    if(!switchHand||b.style==='mech'||b.none){pts[k]=pts[k+1]=0;continue}
    const u=v.rx*(1-.15*fold)-3.1*fold*v.joint+v.tip*(6*open-2*hold)*(.53+v.curl);
    const d=v.ry*(1-.13*fold)-v.tip*open*(5.2+4*v.curl)+3.6*fold*v.curl;
    X=W[0]+dir*(u*c-d*s)*(b.handScale||1);Y=W[1]+(u*s+d*c)*(b.handScale||1);Z=W[2]+v.curl*4+v.tip*3
   }else{
    const u=v.x-b.W[0],d=v.y-b.W[1],f=v.hand*(1-switchHand);
    X=mix(mix(E[0],W[0],v.along)-dy*v.across,W[0]+u*c-d*s,f);
    Y=mix(mix(E[1],W[1],v.along)+dx*v.across,W[1]+d*c+u*s,f);
    Z=mix(E[2],W[2],clamp(v.along))+v.hand*5
   }
   pts[k]=X*scale;pts[k+1]=Y*scale;pts[k+2]=Z;
   pts[k+3]=v.x;pts[k+4]=v.y
  }
  Performers.raster(r,false);
  if(!grasp){
   if(actors[0].cuff)elbowFold(r,actors[0]);
   for(const a of state){
    const {W,E,dx,dy,switchHand:f}=a;
    if(!f)continue;
    const x0=max(0,floor((W[0]-63)*scale)),x1=min(r.dim,ceil((W[0]+63)*scale));
    const y0=max(0,floor((W[1]-63)*scale)),y1=min(ceil(H*scale),ceil((W[1]+63)*scale));
    for(let row=y0;row<y1;row++)for(let col=x0;col<x1;col++){
     const k=row*r.dim+col,v=px[k];
     if(!v)continue;
     const d=dx*(col/scale-W[0])+dy*(row/scale-W[1]);
     const q=-dy*(col/scale-W[0])+dx*(row/scale-W[1]);
     const cap=clamp(10.8-hypot(max(0,d+1.2),q));
     const alpha=(v>>>24)*(1-f*ramp(d,-10,-1)*(1-cap));
     px[k]=alpha?((alpha<<24)|(v&0xffffff)):0
    }
   }
  }
  r.c.putImageData(r.out,0,0)
 }
 // The hats and hair have depth. Swivelling a head changes the angle of
 // the brim and the position of the eye relative to the bridge of the nose.
 function vertex(x,y,s,j){
  const b=wardrobe[s][j],[hx,hy,w,h]=b.head,[ex,ey]=b.eye,[lx,ly]=b.lip;
  const skull=norm(x,y,hx,hy,w*1.28,h*1.12),cheek=norm(x,y,ex,ey+8,27,28);
  const head=max(ramp(y,b.neck[1]+20,b.neck[1]-19),norm(x,y,lx,ly+5,29,23));
  const z=(41*skull+18*cheek-12*norm(x,y,lx,ly-6,11,13))*head+33*(1-head)*norm(x,y,b.hip[0],220,117,109);
  const lock=max(ramp(y,222,321),ramp(y,203,250)*ramp(abs(x-313),229,269),
    ramp(y,213,289)*ramp(abs(x-313),172,67));
  const mobile=1-lock;
  const lip=norm(x,y,lx,ly,20,13),lid=norm(x,y,ex,ey,10,6);
  const brow=norm(x,y,ex,ey-8,19,7);
  return {x,y,z,j,h:mobile*head,m:mobile*(1-head),lip,lid,brow,cheek,smile:(x-lx)*(j?1:-1)*.21*lip}
 }
 function mesh(s,data,small){
  const vs=[],ids=new Map(),faces=[];
  const step=small===true?14:small?10:7;
  const index=(x,y)=>{
   const i=x+N*y;
   if(!ids.has(i)){ids.set(i,vs.length);vs.push(vertex(x,y,s,+(x>=313)))}
   return ids.get(i)
  };
  for(let y=20;y<H-1;y+=step)for(let x=0;x<N-1;x+=step){
   const x2=min(x+step,N-1),y2=min(y+step,H-1);
   let active=false;
   for(let v=y;v<=y2&&!active;v++)for(let u=x;u<=x2;u++)if(data[v*N+u]){active=true;break}
   if(!active)continue;
   const a=index(x,y),b=index(x2,y),c=index(x2,y2),d=index(x,y2);
   faces.push(a,b,c,a,c,d)
  }
  return {vs,pts:new Float32Array(vs.length*5),faces:Uint16Array.from(faces)}
 }
 // Fit the moving surface once per rig. Its original UVs still address
 // the same atlas and its arm, chair and grip layers are independent.
 function schoolFit(s,v){
  const {x,y,j}=v,b=wardrobe[s][j],dir=j?-1:1;
  if(y>=282)return v;
  const [ex,ey]=b.eye,[lx,ly]=b.lip;
  const outer=j?ramp(x,443,512):ramp(x,182,124);
  const sleeve=outer*span(y,140,175,206,281);
  const crown=ramp(y,ey+17,ey-15)*(1-sleeve);
  const nose=norm(x,y,ex+dir*8,ey+11,11,10)**2;
  const chin=j?0:norm(x,y,lx,ly+12,22,17)**2;
  // Shorten the midface, round the cranium and draw the shoulders in.
  // Keep Rémi's chin at the height of his braced fist.
  const arm=j?.22*(x-492)*norm(x,y,492,248,35,34)**2:0;
  const u=x+.044*crown*(x-b.head[0])+dir*(sleeve*(j?9:6)-1.3*nose+1.4*chin)-arm;
  const d=y+3.9*norm(x,y,ex,ey,32,22)**2+3.8*sleeve-2.1*chin-1.7*crown;
  return {...v,x:u,y:d,h:v.h*(1-sleeve),m:v.m+v.h*sleeve}
 }
 function eyePoint(b,s,j){
  const v=vertex(b.eye[0],b.eye[1],s,j);
  return school(s)?schoolFit(s,v):v
 }
 function project(rig,actors){
  const {pts,vs,scale,fit=vs}=rig;
  for(let i=0;i<vs.length;i++){
   const v=fit[i],a=actors[v.j],{x,y,z,h,m}=v,body=a.torso,head=a.head;
   const frozen=1-m-h,offset=i*5;
   const grin=a.b.style==='mech'?0:a.grin;
   const growth=a.b.kid?ramp(y,a.b.neck[1]+12,a.b.neck[1]-13):0;
   const u=x-a.dir*v.lip*grin*2.25+growth*(x-a.b.head[0])*.14;
   const d=y-(v.smile+v.cheek*1.07)*grin-v.lid*.86*a.eye-v.brow*(1.85*a.glance-1.24*a.think)+growth*(y-a.b.neck[1])*.097;
   const X=frozen*x+m*(body[0]*x+body[1]*y+body[2]*z+body[3])+h*(head[0]*u+head[1]*d+head[2]*z+head[3]);
   const Y=frozen*y+m*(body[4]*x+body[5]*y+body[6]*z+body[7])+h*(head[4]*u+head[5]*d+head[6]*z+head[7]);
   const Z=frozen*z+m*(body[8]*x+body[9]*y+body[10]*z+body[11])+h*(head[8]*u+head[9]*d+head[10]*z+head[11]);
   const camera=scale*(Z-z)/(2590-Z);
   pts[offset]=X*scale+(X-a.b.neck[0])*camera;
   pts[offset+1]=Y*scale+(Y-a.b.neck[1])*camera;
   pts[offset+2]=Z;pts[offset+3]=vs[i].x;pts[offset+4]=vs[i].y
  }
 }
 function line(c,tone,w,x,y,u,v,a,b){
  c.strokeStyle=tone;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,a,b);c.stroke()
 }
 function ellipse(c,x,y,w,h,tone){
  c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fillStyle=tone;c.fill()
 }
 function grad(c,x0,y0,x1,y1,palette){
  const g=c.createLinearGradient(x0,y0,x1,y1);
  for(let i=0;i<palette.length;i++)g.addColorStop(i/(palette.length-1),palette[i]);return g
 }
 const rgb=(rgb,l=0,a=1)=>'rgba('+rgb.map(v=>min(255,max(0,v+l|0))).join(',')+','+a+')';
 function expression(c,a){
  const {b,s,j,t}=a;
  if(b.style==='mech'){
   const [x,y]=at(a.head,194,109,37);
   c.save();c.globalAlpha=.61+.22*cos(4*t)+.14*a.watch;
   ellipse(c,x,y,4.1,4.1,'#87f7ff');
   c.strokeStyle='#66f1f9';c.lineWidth=1.13;c.beginPath();c.arc(x,y,11.8,2*t,2*t+4.43);c.stroke();
   c.restore();return
  }
  if(b.style==='ring')return; // Opaque sunglasses
  const [,,w,theta]=b.eye,{x,y,z}=eyePoint(b,s,j);
  const [u,r]=at(a.head,x+(b.kid?.14*(x-b.head[0]):0),y-.73*a.eye+(b.kid?.097*(y-b.neck[1]):0),z);
  const child=school(s),aperture=(b.kid?2.41:1.88)*a.eye,hw=w*(b.kid?.59:.45);
  c.save();c.translate(u,r);c.rotate(theta+Math.atan2(a.head[4],a.head[0]));
  c.globalAlpha=(s===3?.34:.47)+.41*(1-a.eye);
  ellipse(c,0,0,hw+1.18,2.08,rgb(b.skin,-19,.78));
  if(aperture>.10){
   c.save();c.beginPath();c.moveTo(-hw,0);c.quadraticCurveTo(0,-aperture*1.73,hw,.1);
   c.quadraticCurveTo(.6,aperture*1.94,-hw,0);c.fillStyle=child?'#b88a60':'#ae7a52';c.fill();c.clip();
   // The closer-set pupil in Léon's first portrait follows the board.
   const focus=child&&!j?.42:-.65;
   const dx=a.dir*(focus+.86*a.play.carry+1.18*a.glance+.31*sin(2.6*t));
   const dy=1.13-1.45*a.glance-.78*a.play.lift;
   ellipse(c,dx,dy,2.26,2.57,'#351d1a');ellipse(c,dx,dy,1.12,1.40,'#110e14');
   ellipse(c,dx+.63,dy-.97,child?.47:.36,child?.42:.31,'#fff3cd');c.restore()
  }
  line(c,'#280f0b',1.15,-hw-.53,0,0,-1.74*aperture,hw+.37,.11);
  line(c,rgb(b.skin,29,.76),.63,-hw,1.7,0,1.9+.63*aperture,hw,1.42);
  c.restore()
 }
 // Draw a lit, tapered volume between the solved joints. Garment texture
 // stays in local coordinates as the elbow turns. Rings and cuffs ride at
 // constant fractions of the forearm, even when it points into the lens.
 function limb(c,p,q,ra,rb,tone,style,patch){
  const dx=q[0]-p[0],dy=q[1]-p[1],len=max(2,hypot(dx,dy)),angle=Math.atan2(dy,dx);
  const robotic=style==='mech',bare=style==='ring'||style==='watch'||style==='bare'||style==='band';
  c.save();c.translate(p[0],p[1]);c.rotate(angle);
  const side=cos(angle)+sin(angle)*.67<0?-1:1;
  const scale=max(ra,rb),top=-scale*side;
  const light=robotic?['#1d161a','#747486','#c6d8e8','#706b71','#191923','#34445b','#211e24']:
   [rgb(tone,52),rgb(tone,19),rgb(tone,7),rgb(tone,-11),rgb(tone,-38)];
  c.fillStyle=grad(c,0,top,0,-top,light);
  c.beginPath();c.moveTo(0,-ra);
  c.bezierCurveTo(len*.25,-ra-2,len*.79,-rb-.3,len,-rb);
  c.arc(len,0,rb,-PI/2,PI/2);
  c.bezierCurveTo(len*.7,rb+.52,len*.38,ra+3.81,0,ra);
  c.arc(0,0,ra,PI/2,PI*1.5);c.closePath();c.fill();
  c.save();c.clip();
  if(patch){
   c.globalAlpha=style==='band'?.95:bare?.56:.84;
   c.drawImage(patch,-ra,-scale-3,len+ra+rb,2*scale+7);
   c.globalAlpha=1
  }
  if(robotic){
   line(c,'#100d16',3,1,4,len*.5,3,len-1,4);
   line(c,'#54ebff',.93,2,3,len*.39,2,len*.64,2);
   line(c,'#12101b',1.5,1,-7,len*.36,-7,len,-6);
   ellipse(c,1,0,ra*.98,ra*.87,'#161724');
   ellipse(c,1,0,ra*.64,ra*.59,'#768093');
   ellipse(c,1,0,ra*.48,ra*.47,'#232328')
  }else if(!bare){
   for(let x=2;x<len-3;x+=6.2){
    const r=mix(ra,rb,x/len);
    line(c,'#46200724',.62,x,-r,x+4.4,0,x,r);
    line(c,'#ffdf9b12',.86,x+.9,-r,x+5.3,0,x+.9,r)
   }
  }
  c.restore();
  c.restore()
 }
 // The index and thumb anchor the rim just behind the knight's ears.
 // The other three fingers close in sequence. Shortening the projected
 // phalanges rolls their tips into the palm while the chin rests on it.
 function handAt(a){
  const {angle,dir,W,play}=a,c=cos(angle),s=sin(angle);
  const local=(x,y,z)=>[W[0]+dir*(x*c-y*s),W[1]+x*s+y*c,W[2]+z];
  const u=a.twist,v=play.open;
  const digits=[];
  for(let i=0;i<4;i++){
   const release=clamp(u-v*.083*i),z0=i*2.56;
   let x=24.6-.91*i,y=-6.33+4.46*i,z=z0;
   const finger=[local(x,y,z)];
   for(let k=0;k<3;k++){
    const grip=[.225,.88,1.38][k]+(.146+.063*k)*i-(.35-.037*i)*v+.029*sin(a.t*2.7+i);
    const rest=[.42,1.84,2.88][k]+.098*i;
    const rad=mix(rest,grip,release),len=[14.76,10.69,8.25][k]*[1,1,.92,.74][i];
    const yaw=mix((.72-.7*k)*(.97+.05*i),.048+.025*i+.041*k,release);
    x+=cos(rad)*cos(yaw)*len;y+=sin(rad)*cos(yaw)*len;z+=sin(yaw)*len;
    finger.push(local(x,y,z))
   }
   digits.push(finger)
  }
  const thumb=[local(7,5,-4),local(17,10,-6),
    local(mix(27,29,u),mix(9,15,u)+3.2*v,-8),
    local(mix(31,39,u),mix(1,22,u)+6*v,-9)];
  return {thumb,digits,palm:local(16,1,2)}
 }
 function chain(c,p,radii,tone,metal,highlight){
  const left=[],right=[];
  for(let i=0;i<p.length;i++){
   const [x,y]=p[i],a=p[max(0,i-1)],b=p[min(p.length-1,i+1)],d=max(.1,hypot(b[0]-a[0],b[1]-a[1]));
   const nx=(a[1]-b[1])*radii[i]/d,ny=(b[0]-a[0])*radii[i]/d;
   left.push([x+nx,y+ny]);right.push([x-nx,y-ny])
  }
  const [x,y]=p[0],[u,v]=p[p.length-1];
  const trace=path=>{
   for(let i=1;i<path.length-1;i++){
    const a=path[i],b=path[i+1];
    c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])*.5,(a[1]+b[1])*.5)
   }
   c.lineTo(...path[path.length-1])
  };
  const colors=metal?['#100d13','#5c606a','#212029','#07070c']:[rgb(tone,highlight-6),rgb(tone,highlight+10),rgb(tone,highlight-21),rgb(tone,highlight-35)];
  c.fillStyle=grad(c,x,y,u,v,colors);
  c.beginPath();c.moveTo(...left[0]);trace(left);
  const tip=p.at(-2),f=radii.at(-1)*1.68/max(1,hypot(u-tip[0],v-tip[1]));
  c.quadraticCurveTo(u+(u-tip[0])*f,v+(v-tip[1])*f,...right.at(-1));trace(right.reverse());
  c.quadraticCurveTo(x,y,...left[0]);c.closePath();c.fill();
  if(p.length<4)return;
  for(let i=1;i<3;i++){
   const point=p[i],other=left[i];
   line(c,metal?'#0c0b12':'#5e22154b',metal?1.24:.59,point[0],point[1],point[0]-.18,point[1]+.27,other[0],other[1]);
   const a=p[i+1],b=p[i];
   line(c,metal?'#afddff96':'#ffd2aa61',.69,b[0],b[1]-1.6,(a[0]+b[0])*.5,(a[1]+b[1])*.5-2,a[0],a[1]-1.27)
  }
  c.save();c.translate(u,v);c.rotate(Math.atan2(v-tip[1],u-tip[0]));
  const r=radii.at(-1);
  ellipse(c,-1.51,-.63,r*.99,r*.61,metal?'#718497':rgb(tone,29,.7));
  line(c,metal?'#a9ffff':'#ffe8d889',.69,-2.9,-r*.66,-.9,-r*.78,-.08,-r*.29);
  c.restore()
 }
 function hand(c,a,thumbOnly){
  const {b,W,dir,angle}=a,{thumb,digits,palm}=handAt(a),metal=b.style==='mech';
  if(thumbOnly){chain(c,thumb,[6.4,6.1,5.28,4.11],b.skin,metal,-5);return}
  c.save();c.translate(W[0],W[1]);c.scale(dir,1);c.rotate(angle);
  const tone=b.skin,colors=metal?['#14131b','#5b5964','#201c27','#101017']:
    [rgb(tone,39),rgb(tone,13),rgb(tone,-3),rgb(tone,-17),rgb(tone,-51)];
  c.fillStyle=grad(c,14,-12,9,13,colors);
  c.beginPath();c.moveTo(-6,-11);
  c.bezierCurveTo(2,-10,12,-12.5,22,-11.2);
  c.bezierCurveTo(34,-11.3,32,-4.5,32,3.03);
  c.bezierCurveTo(30,11.7,24,13.8,16,13);
  c.bezierCurveTo(7,12.23,2,10.8,-5,10.8);
  c.quadraticCurveTo(-10,3.47,-6,-11);c.fill();
  for(let i=0;i<3;i++){
   const h=-6.83+i*5.12;
   line(c,metal?'#18111a':'#783c1e50',.77,4,h*.49,15,h,24,h-.47);
   line(c,metal?'#9394a2':'#f6cd9647',.8,6,h*.49-.62,16,h-1,23,h-1.31)
  }
  c.restore();
  for(let i=0;i<4;i++){
   const r=i*.19;
   chain(c,digits[i],[5.06-r,4.24-r,3.48-r,3.11-r],tone,metal,15-i*4.3)
  }
  if(b.style==='ring'){
   const [x,y]=digits[2][1];ellipse(c,x,y,2.16,2.27,'#b97628');ellipse(c,x-.6,y-.61,1.1,1.35,'#ffefbc')
  }
 }
 // Each carved piece is rendered at high resolution once. A narrow
 // reflected highlight on each side keeps dark pieces visible in shade.
 function carve(type,j,s){
  const size=4,w=32,h=49;
  return buf(w*size,h*size,c=>{
   c.scale(size,size);c.translate(w*.5,h-3);c.scale(j?-1:1,1);
   const palette=s===3?(j?['#422151','#c884ff','#8744bd','#561d77','#dba1ff']:['#1b566c','#95fbff','#3adedb','#145670','#b1ffff']):
    j?['#100d18','#664532','#402316','#201312','#70503c']:['#8d5728','#ffe7ac','#e8b96b','#c08740','#ffe8ac'];
   const shine=s===3?(j?'#ecbeff':'#beffff'):j?'#ecc190':'#fff2c7';
   const radius=(w,y,h)=>{ellipse(c,0,y,w,h,grad(c,-w,0,w,0,palette));line(c,shine,.58,-w*.71,y-h*.62,-w*.32,y-h*1.18,w*.21,y-h*.98)};
   const body=(w,d,wp,h)=>{
    c.fillStyle=grad(c,-w,0,w,0,palette);
    c.beginPath();c.moveTo(-w,d);
    c.quadraticCurveTo(-wp+1,mix(d,h,.58),-wp,h);
    c.lineTo(wp,h);c.quadraticCurveTo(wp-1,mix(d,h,.58),w,d);
    c.closePath();c.fill()
   };
   const large=type==='king'||type==='queen',knight=type==='knight';
   const r=large?8.4:knight?8.6:type==='pawn'?6.05:7.14;
   radius(r,-1.45,2.01);body(r,-1.42,r*.84,-4.81);radius(r*.86,-4.67,1.65);
   radius(r*.76,-6.36,1.46);
   if(knight){
    c.fillStyle=grad(c,-8,-23,9,-19,palette);
    c.beginPath();c.moveTo(-6.82,-6.34);c.bezierCurveTo(-8,-16,-11,-22,-4.6,-27.16);
    c.lineTo(-5.8,-31.35);c.lineTo(-1.48,-28.75);c.lineTo(1.3,-31.5);c.lineTo(1.06,-28.63);
    c.bezierCurveTo(4.3,-26.55,7.83,-25.36,9.24,-22.12);
    c.lineTo(8.24,-19.27);c.lineTo(5.8,-19.16);c.lineTo(2.5,-20.73);
    c.bezierCurveTo(-.12,-17.57,2.03,-12.46,6.82,-6.3);c.closePath();c.fill();
    c.strokeStyle=palette[0];c.lineWidth=.48;c.stroke();
    for(let k=0;k<6;k++)line(c,palette[2],.66,-5.1-.35*k,-26+2*k,-6.55,-23+2*k,-8,-22+2*k);
    line(c,shine,.65,-5.13,-30.2,-2.56,-28.42,.89,-28.3);
    line(c,shine,.86,1.31,-27.31,4.12,-26.71,7.42,-24.3);
    line(c,palette[0],.52,4.1,-21.35,6,-20.61,8.8,-20.7);
    ellipse(c,2.7,-24.96,.9,.8,palette[0]);ellipse(c,2.56,-25.15,.32,.27,shine);
    line(c,shine,.71,-2.8,-19.1,-4.5,-14.26,-.6,-10.19);
    if(!j){
     c.beginPath();c.moveTo(-.83,-17.64);
     c.bezierCurveTo(-1.8,-15.16,-6.14,-11.48,-2.52,-9.73);
     c.bezierCurveTo(2.38,-8.43,1.28,-13.32,-.83,-17.64);
     c.fillStyle='#007c82';c.fill();c.strokeStyle='#e1bd6a';c.lineWidth=.64;c.stroke();
     ellipse(c,-2.13,-12.31,.85,1.19,'#a3f6e2')
    }
    return
   }
   const top=large?-27:type==='bishop'?-22:type==='rook'?-17:-14;
   body(r*.76,-6.26,r*.42,top);radius(r*.64,top,1.33);
   if(type==='rook'){
    body(r*.83,top,r*.84,top-6);radius(r*.89,top-6,1.36);
    c.fillStyle=palette[0];for(let x=-5;x<=5;x+=4)c.fillRect(x,top-7,1.35,2.36)
   }else if(large){
    body(r*.45,top-1,r*.71,top-6.38);radius(r*.75,top-6.38,1.46);
    radius(2.62,top-8,2.23);
    if(type==='king'){c.fillStyle=palette[2];c.fillRect(-1,top-14,2,6);c.fillRect(-3,top-12,6,1.68)}
    else radius(1.86,top-11,1.93)
   }else{
    radius(r*.65,top-4.62,type==='bishop'?6.15:4.11);
    if(type==='bishop')line(c,palette[0],.83,0,top-9,1.67,top-7.61,2.63,top-5.31)
   }
  })
 }
 function piece(c,shape,x,y,tilt=0){
  c.save();c.translate(x,y);c.rotate(tilt);c.drawImage(shape,-16,-46,32,49);c.restore()
 }
 function board(c,s){
  const [cx,y,w]=boards[s],glass=s===3;
  c.fillStyle=glass?'#2e3145':'#613b22';
  c.fillRect(cx-w/2-3,y-8,w+6,11.81);
  for(let row=0;row<8;row++)for(let col=0;col<8;col++){
   c.beginPath();
   for(const [x,r] of [[0,0],[1,0],[1,1],[0,1]]){
    const [u,v]=square(s,col+x,row+r);c.lineTo(u+(x?.24:-.24),v+(r?.21:-.21))
   }
   const dark=(col+row)%2;c.fillStyle=glass?(dark?'#284961':'#807ea2'):(dark?'#744527':'#e5c09a');c.fill()
  }
  line(c,glass?'#daabea':'#ffe3af',.92,cx-w*.5-2,y+.22,cx,y+.42,cx+w*.5+2,y+.22);
 }
 function placement(g){
  const {snapshot:v,moving,event}=g,layout=[];
  const airborne=moving&&g.elapsed>1.14&&g.t<event.land;
  const handoff=g.t>=event.land;
  const before=!handoff&&log.events[g.index-1]?.remove;
  const reserve=v.taken.slice();
  if(before)reserve.push(log.events[g.index-1].piece);
  if(event.remove&&handoff)reserve.push(event.piece);
  for(const [sq,piece] of Object.entries(v.board)){
   if(before&&sq===event.target||event.remove&&handoff&&sq===event.source)continue;
   if(airborne&&sq===event.source)continue;
   layout.push([sq,piece])
  }
  for(let i=0;i<reserve.length;i++)layout.push(['@'+i,reserve[i]]);
  return {layout,airborne}
 }
 function position(rig,g){
  const {layout,airborne}=placement(g);
  const serial=(g.index+1)*4+(g.t>=g.event.land?2:airborne?1:0);
  if(serial!==rig.serial){
   const {s,figures}=rig;
   const stack=layout.map(([sq,code])=>[target(s,sq),figures[code],sq[0]==='@']);
   stack.sort((a,b)=>a[0][2]-b[0][2]);
   rig.standing=buf(229,83,c=>{
    c.translate(-201,-229);
    for(const [[x,y],shape,taken] of stack){
     ellipse(c,x+2.6,y,11.31,1.87,'#1f0c0966');
     piece(c,shape,x,y,taken?-.16:0)
    }
   });
   rig.serial=serial
  }
  return airborne
 }
 const swatches=[
  [[113,196,32,58],[496,194,32,58]],
  [[146,222,41,26],[488,189,51,52]],
  [[127,192,31,54],[395,231,21,35]],
  [[134,175,21,36],[481,194,41,54]]
 ];
 // Montréal's familiar slab sits on a fluted iron base. Even when the
 // smaller seats change, the board, pedestal and worn edge stay put.
 function parkTable(c,s){
  c.save();
  const [x,y]=boards[s];
  c.translate(x,y);c.lineCap='round';
  const iron=grad(c,-24,0,24,0,['#120f10','#5b4833','#1a1c16','#3d3323','#100e10']);
  const stone=grad(c,-109,-10,110,15,['#735d48','#b0987e','#77624f','#bea082','#554337']);
  contact(c,0,250,101,7,.51);
  c.fillStyle=iron;c.fillRect(-24,13,48,231);
  for(let i=-20;i<=21;i+=6){
   line(c,'#080904ad',2,i,64,i-.26,134,i,199);
   line(c,'#eed59340',.68,i+1,64,i+.8,134,i+1,199)
  }
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   c.beginPath();c.moveTo(0,180);c.quadraticCurveTo(22,215,46,226);
   c.quadraticCurveTo(89,241,84,251);c.lineTo(63,251);
   c.quadraticCurveTo(48,236,0,236);c.fillStyle='#242018';c.fill();
   line(c,'#8a6e4d',2.2,24,210,48,235,80,240);
   line(c,'#100e0d',3.1,15,226,55,232,73,246);
   ellipse(c,74,251,13,3,'#211710');
   c.restore()
  }
  for(const [v,r] of [[30,47],[35,42],[43,36],[51,29],[58,26],[202,28],[208,32],[216,37],[237,21]]){
   ellipse(c,0,v,r,4,grad(c,-r,v,r,v,['#1a1511','#655038','#251f16','#473b28','#14130e']));
   line(c,'#bfa17185',.84,-r+5,v-2,-4,v-6,r*.41,v-4)
  }
  c.fillStyle=stone;c.fillRect(-113,-6,226,29);
  c.fillStyle='#4b3c2b';c.fillRect(-109,22,218,5);
  c.beginPath();c.moveTo(-95,-25);c.lineTo(95,-25);c.lineTo(113,-6);c.lineTo(-113,-6);c.closePath();
  c.fillStyle=grad(c,0,-25,0,-4,['#af9278','#d9bc9d']);c.fill();
  for(let k=0;k<1340;k++){
   const xx=111*sin(k*53.26),yy=7.1+12.84*sin(k*17.813);
   c.fillStyle=k%3===0?'#f5d4b941':'#251e132b';c.fillRect(xx,yy,.61+(k%5)*.33,(k%3)*.39+.42)
  }
  line(c,'#ffe2bd',1.24,-112,-5,0,-6,112,-5);
  line(c,'#4933229e',1.67,-113,20,22,21,112,19);
  c.fillStyle='#71604c';c.fillRect(-23,4,46,13);c.fillStyle='#372b1c';c.fillRect(-22,5,44,11);
  c.font='bold 8px Georgia';c.textAlign='center';c.fillStyle='#f2cea0';c.fillText('1895',0,13.5);
  for(let j of [-1,1])ellipse(c,18*j,10.5,.96,.98,'#d9bc88');
  c.restore()
 }
 function emptyChair(c,im,s){
  c.save();c.lineCap='round';
  contact(c,511,530,114,13,.25);
  for(let side of [-1,1]){
   const x=511+side*64;
   contact(c,x+18*side,533,13,3,.70);
   line(c,'#100d0b',11,x,369,x+4*side,466,x+18*side,534);
   line(c,'#8a7964',2,x-2,371,x-1+4*side,469,x+17*side,527)
  }
  for(let i=0;i<2;i++){
   line(c,'#241e18',10,574+i*31,236,581+i*28,305,566+i*17,390);
   line(c,'#81715e',2.5,573+i*31,234,583+i*28,308,567+i*17,390)
  }
  for(let i=0;i<4;i++){
   const t=237+i*26;
   c.fillStyle=grad(c,0,t,0,t+23,['#978064','#694328','#432b1b','#2a201a']);
   c.beginPath();c.moveTo(554-i,t);c.lineTo(616-i*3,t+5);c.lineTo(612-i*3,t+24);c.lineTo(551-i,t+20);c.closePath();c.fill();
   ellipse(c,571-i,t+9,2,2,'#2c211a');ellipse(c,606-i*3,t+13,2,2,'#2c211a')
  }
  c.fillStyle=grad(c,0,354,0,391,['#715436','#b68754','#785035','#372315']);
  c.beginPath();c.moveTo(445,354);c.lineTo(592,354);c.lineTo(594,380);c.quadraticCurveTo(526,396,428,385);c.lineTo(430,369);c.closePath();c.fill();
  for(let i=0;i<4;i++)line(c,'#412b20',1.1,431+i*37,370,462+i*36,373,467+i*36,375);
  // Only Léon sets out Rémi's cap. Other players practise at a bare seat.
  if(chapterNames[s]!=='solo'){c.restore();return}
  ellipse(c,511,369,62,8,'#281c179c');
  c.save();c.translate(499,365);c.rotate(.29);c.scale(.86,.86);c.translate(-423,-121);
  c.beginPath();c.moveTo(352,140);c.lineTo(367,64);c.lineTo(462,58);c.lineTo(475,98);c.lineTo(413,122);
  c.lineTo(389,140);c.lineTo(369,146);c.closePath();c.clip();c.drawImage(im,0,-N);
  c.restore();c.restore()
 }
 function contact(c,x,y,w,h,shade){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,.03,0,0,1);
  g.addColorStop(0,'rgba(24,15,9,'+shade+')');
  g.addColorStop(.58,'rgba(24,15,9,'+shade*.53+')');
  g.addColorStop(1,'rgba(24,15,9,0)');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 const footprints=[
  [[97,547,34,530,196,570],[527,543,583,527,397,569]],
  [[92,542,37,522,182,565],[527,544,580,528,454,567]],
  [[95,534,37,512,202,552],[520,528,579,511,412,554]]
 ];
 function stools(c,s){
  // A low timber dais raises a smaller chair to the adult table.
  for(const b of wardrobe[s]){
   if(b.none)continue;
   const left=b.X(b.side?570:45),right=b.X(b.side?418:220);
   const x=min(left,right)-13,w=abs(left-right)+29;
   const y=b.Y(b.side?529:542);
   const [ax,ay,rx,ry,fx,fy]=footprints[b.material][b.side];
   contact(c,b.X((ax+rx+fx*2)/4),max(b.Y(ay),b.kid?530:0),w*.86,20,.36);
   if(!b.kid){
    contact(c,b.X(ax),b.Y(ay),23,5,.69);
    contact(c,b.X(rx),b.Y(ry),19,4,.54);
    contact(c,b.X(fx),b.Y(fy),69,7,.69)
   }
   if(!b.kid)continue;
   c.save();c.lineCap='round';
   const h=530-y;
   const dark=grad(c,x,y,x+w,y,['#302215','#4e3621','#795235','#422b19','#27180d']);
   for(const f of [.08,.89]){
    c.fillStyle=dark;c.fillRect(x+f*w,y+3,14,h);
    c.fillStyle='#2d201a';c.fillRect(x+f*w-2,524,18,8)
   }
   c.fillStyle='#755034';c.fillRect(x,y-13,w,16);
   c.fillStyle=dark;c.fillRect(x-3,y,w+6,11);
   line(c,'#d8aa72',1,x,y,x+w*.5,y+.4,x+w,y);
   line(c,'#34291f',4,x+12,y+17,x+w*.43,y+17,x+w-11,y+17);
   for(let i of [.09,.899])ellipse(c,x+i*w+4,y+6,1.81,1.81,'#1c1410');
   c.restore()
  }
 }
 function mentorArt(im){
  if(!im?.width)return null;
  const canvas=buf(273,619,c=>{
   c.beginPath();c.moveTo(1,0);c.lineTo(272,0);c.lineTo(272,619);
   c.lineTo(32,619);c.lineTo(47,556);c.lineTo(57,377);c.lineTo(40,271);c.lineTo(46,157);c.lineTo(9,126);c.closePath();c.clip();
   c.drawImage(im,310,0,273,619,0,0,273,619)
  });
  const c=canvas.getContext('2d'),img=c.getImageData(0,0,canvas.width,canvas.height),data=img.data;
  for(let i=0;i<data.length;i+=4){
   if(!data[i+3])continue;
   const x=i/4%273,y=floor(i/1092);
   const l=data[i]*.22+data[i+1]*.64+data[i+2]*.14;
   const head=y<99&&x<116||x<90&&y<132;
   const hand=y>91&&y<151&&x<82&&x>33;
   const upper=head||hand;
   const hair=ramp(y,74-.31*(x-64),52-.28*(x-64))*ramp(l,141,78);
   const skin=clamp((data[i]-data[i+2]-22)/29);
   const edge=ramp(y,154,131)*ramp(x,119,104);
   const keep=upper?max(hair,skin*edge):0;
   const silver=49+l*.83+4*sin(x*127.35+y*28.28);
   data[i]=mix(l*.74,mix(data[i],silver+2,hair),keep);
   data[i+1]=mix(l*.68,mix(data[i+1],silver,hair),keep);
   data[i+2]=mix(l*.52,mix(data[i+2],silver-3,hair),keep)
  }
  c.putImageData(img,0,0);
  return canvas
 }
 function tutor(c,im,t){
  if(!im)return;
  c.save();c.translate(320,234);c.scale(.84,.84);
  const p=cycle(t,10.63),nod=pulse(p,1.17,1.9,3.82)+.81*pulse(p,6.48,6.94,8.02);
  const lean=.034*sin(t*.76)-.032*nod;
  c.drawImage(im,0,236,273,383,-108,0,273,383);
  c.rotate(lean);
  c.drawImage(im,0,0,273,239,-108,-236,273,239);
  c.translate(-108,-236);c.strokeStyle='#4c3426cd';c.lineWidth=1.18;
  c.beginPath();c.ellipse(39,86,7.5,6.29,.6,0,PI*2);c.stroke();
  line(c,'#3b2a1bcd',1.53,43,81,59,71,75,72);
  c.restore()
 }
 function identity(c,a){
  const {b,s,head}=a;
  if(s<4||b.none)return;
  const [,,,theta]=b.eye,{x:ex,y:ey,z}=eyePoint(b,s,a.j);
  const [x,y]=at(head,ex+(b.kid?.14*(ex-b.head[0]):0),ey+(b.kid?.097*(ey-b.neck[1]):0),z),scale=b.k;
  if(b.side&&b.age!=='novice'&&b.kit!=='dock'){
   c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(theta+Math.atan2(head[4],head[0]));
   c.strokeStyle='#231c1ba8';c.lineWidth=1.3;
   c.beginPath();c.ellipse(.31,2.7,10.1,7.01,.23,0,2*PI);c.stroke();
   c.fillStyle='#a5bec122';c.fill();
   line(c,'#3a2521',1.21,7,-.91,25,-3,40,-.68);
   line(c,'#f0dcc68f',.72,-7,-1.66,-3,-3,3,-2.36);
   c.restore()
  }
  if(b.age==='elder'){
   c.save();c.translate(x,y);c.scale(scale*a.dir,scale);c.rotate(theta+Math.atan2(head[4],head[0]));
   for(let i=0;i<3;i++){
    line(c,'#612d1c75',.62,-5,3*i,-8.5,3*i-1,-14,3.72*i);
    line(c,'#f9dbb462',.69,-4.5,3*i-.62,-9,3*i-1.43,-12,3.72*i-.66)
   }
   c.restore()
  }
  const [u,w]=at(a.torso,b.S[0]+(b.side?30:-5),b.S[1]-4,18);
  if(!b.side&&b.material===1){
   ellipse(c,u,w,5.51*scale,6.2*scale,'#d6a758');ellipse(c,u,w,4.04*scale,4.83*scale,'#14666a');
   ellipse(c,u-1.3,w-1,.97,.94,'#94eadb')
  }
 }
 let current;
 function sheet(im,s){return s>=4?composite(im,s):atlas(im,s)}
 function select(next){
  if(current&&current.source!==next.source)current.source.close?.();
  current=next
 }
 function artwork(im,s,n,opts,source){
  const scale=n/N,h=ceil(H*scale);
  const mentor=lesson(s)?mentorArt(opts?.mentor):null;
  const historical=s>=4,solo=!!wardrobe[s][1].none;
  const canvas=buf(n,n,c=>{
   c.save();c.scale(scale,scale);
   if(historical){
    if(solo)emptyChair(c,im,s);
    stools(c,s);tutor(c,mentor,0);parkTable(c,s)
   }
   c.drawImage(source,0,0);c.restore()
  });
  const fixed=buf(n,h,q=>{
   q.scale(scale,scale);q.drawImage(source,0,0);if(historical)parkTable(q,s);board(q,s)
  });
  const figures={};
  for(const id of new Set(Object.values(initial)))figures[id]=carve(role[id[1]],+(id[0]==='b'),s);
  const art=wardrobe[s].map((b,j)=>buf(48,72,q=>{
   const v=b.material??s,[x,y,w,h]=swatches[v][b.side??j];
   q.translate(48,0);q.rotate(PI/2);q.drawImage(im,v%2*N+x,(v>>1)*N+y,w,h,0,0,72,48);
   if(b.style==='knit'&&knit[b.age]){
    const img=q.getImageData(0,0,48,72),data=new Uint32Array(img.data.buffer),rgb=knit[b.age];
    for(let i=0;i<data.length;i++){
     const p=data[i],tone=.25*(p&255)+.58*(p>>8&255)+.17*(p>>16&255);
     data[i]=repr(rgb[0]*tone,rgb[1]*tone,rgb[2]*tone,p>>>24)
    }
    q.putImageData(img,0,0)
   }
  }));
  return {canvas,fixed,figures,art,mentor}
 }
 // Keep one layout for the worker transfer and the live canvas set. The
 // decoded images belong to the page. These small copies belong to one rig.
 function mapArt({canvas,fixed,figures,art,mentor},fn){
  return {canvas:fn(canvas),fixed:fn(fixed),art:art.map(fn),mentor:mentor==null?null:fn(mentor),
   figures:Object.fromEntries(Object.entries(figures).map(([id,img])=>[id,fn(img)]))}
 }
 function build(im,s,n,small,opts,prepared){
  if(!prepared&&(!current||current.im!==im||current.s!==s))select(sheet(im,s));
  const {source,body,sleeves,grip}=prepared||current,scale=n/N,h=ceil(H*scale);
  const material=prepared?mapArt(prepared.layout,i=>{
   const tile=prepared.tiles[i];
   return buf(tile.width,tile.height,c=>c.drawImage(tile,0,0))
  }):artwork(im,s,n,opts,source);
  const {canvas,fixed,figures,art,mentor}=material,c=canvas.getContext('2d');
  const skin=buf(n,h,()=>{}),z=skin.getContext('2d'),out=z.createImageData(n,h);
  const fore=layerRig(s,n,sleeves,false,small,prepared?.fore),hold=layerRig(s,n,grip,true,small,prepared?.hold);
  const shape=prepared?.shape||mesh(s,body,small);
  const fit=school(s)?shape.vs.map(v=>schoolFit(s,v)):undefined;
  return {im,s,scale,canvas,c,art,fixed,skin,z,out,figures,fore,hold,mentor,h,dim:n,n:N,data:body,px:new Uint32Array(out.data.buffer),zbuf:new Float32Array(n*h),...shape,fit}
 }
 function render(rig,t){
  const {s,c,px,zbuf,z,skin,out,scale,fixed,art,figures}=rig;
  const g=moment(t),airborne=position(rig,g);
  const alone=!!wardrobe[s][1].none;
  const actors=[actor(s,0,t,g,alone),actor(s,1,t,g,alone)];
  if(actors[0].b.style==='watch'&&actors[0].b.material===1)actors[0].cuff=watchCuff(actors[0]);
  px.fill(0);zbuf.fill(-500);
  project(rig,actors);
  Performers.raster(rig,false);
  z.putImageData(out,0,0);
  c.clearRect(0,0,rig.dim,rig.h);c.save();
  c.beginPath();c.rect(0,0,rig.dim,rig.h);c.clip();
  c.scale(scale,scale);c.lineCap='round';
  if(alone)emptyChair(c,rig.im,s);
  if(rig.mentor)tutor(c,rig.mentor,t);
  for(const a of actors){
   if(a.b.style==='watch'||a.b.none)continue;
   const b=a.b,bare=b.style==='bare',ring=b.style==='ring',style=b.style;
   const begin=plus(a.S,sub(a.E,a.S),bare?.32:ring?.23:.08);
   const fabric=a.b.style==='band'||style==='ring';
   const tone=bare?[178,107,74]:style==='band'?[39,60,66]:a.b.cloth;
   const fat=s===3&&!a.j?10.91:15.61;
   limb(c,begin,a.E,bare?16.85:fat+2.11,fat,tone,style,art[a.j]);
   if(rig.dim>=448&&bare&&s>=4&&b.material===2&&a.j){
    const tone=b.kit==='dock'?[37,88,128]:b.age==='elder'?[55,81,109]:b.age==='young'?[104,151,184]:
     b.age==='prime'?[214,193,177]:[76,126,101];
    const near=plus(a.S,sub(a.E,a.S),.36),cap=[a.S[0]+10,a.S[1]-11];
    limb(c,cap,near,19.7*b.k,15.8*b.k,tone,'rolled',null)
   }
   if(fabric){
    const h=plus(a.S,sub(a.E,a.S),ring?.56:.95);
    limb(c,[a.S[0]+15,a.S[1]+11],h,23.5,17.2,[65,69,88],style,art[a.j])
   }
  }
  c.restore();c.drawImage(skin,0,0);c.drawImage(fixed,0,0);
  forearm(rig.fore,actors,false);
  forearm(rig.hold,actors,true);
  c.save();c.scale(scale,scale);c.lineCap='round';
  c.drawImage(rig.standing,201,229);
  for(const a of actors){
   if(a.b.none)continue;
   if(rig.dim!==156)expression(c,a);
   identity(c,a);
   const {b,play,j}=a,[x,y]=play.pos;
   if(airborne&&play.active){
    const mid=boards[s][1]-6;
    c.save();c.globalAlpha=.77-.51*play.lift;
    ellipse(c,x+2+4*play.lift,mid+1,10+4*play.lift,1.94,'#270e0d98');c.restore()
   }
   const active=a.b.style==='watch'?1:ramp(a.twist,.19,.33);
   if(b.style==='mech'&&active)hand(c,a,true);
   if(b.style==='watch'){
    const arm=a.cuff?.arm||[a.S[0]+1,a.S[1]+29];
    const k=a.cuff?.fit||1;
    limb(c,arm,a.E,17.8*k,a.cuff?16.6*k:18.32,b.skin,b.style,art[j]);
    if(!a.cuff){
     const sx=a.S[0],sy=a.S[1]+21;
     c.save();c.beginPath();c.moveTo(sx-27,sy+16);
     c.quadraticCurveTo(sx-5,sy-6,sx+31,sy-3);
     c.lineTo(sx+29,sy-40);c.lineTo(sx-36,sy-35);c.closePath();c.clip();
     c.drawImage(skin,0,0,N,rig.h/scale);c.restore()
    }else{
     // The raising shoulder opens the cuff above the watch. Attach each
     // end to the arm so the sleeve travels with the reach.
     const k=b.k,{mound,cap,hem}=a.cuff;
     const dx=hem[0]-cap[0],dy=hem[1]-cap[1],len=max(hypot(dx,dy),4);
     c.save();c.translate(...cap);c.rotate(Math.atan2(-dx,dy));c.scale(k,k);
     const cuff=len/k+6;
     c.beginPath();c.moveTo(-23,1);
     c.bezierCurveTo(-18,-28,16,-32,22,-3);
     c.lineTo(19,cuff);c.quadraticCurveTo(-1,cuff-6,-20,cuff+1);c.closePath();
     if(rig.dim<448){
      // At street scale the cuff is 9-16 pixels wide. A solid silhouette
      // preserves its travel without a second skin read and texture clip.
      c.fillStyle='#304934';c.fill()
     }else{
      c.clip();
      c.drawImage(skin,(mound[0]-28)*scale,(mound[1]-6)*scale,40*scale,60*scale,-24,-24,48,cuff+26);
      c.fillStyle=grad(c,-22,0,21,0,['#0610276c','#07230714','#94bb831d','#040d065d']);
      c.fillRect(-24,-24,48,cuff+26);
      line(c,'#111b1090',2.4,-21,cuff,-1,cuff-8,22,cuff);
      line(c,'#b8c08867',.83,-21,cuff-3,1,cuff-11,21,cuff-3);
      for(let i=0;i<6;i++)line(c,'#cba1614a',.71,-20+i*6.7,cuff-4,-16+i*6.5,cuff-4.7,-17+i*6.6,cuff-5)
     }
     c.restore()
    }
   }
   if(active&&b.style!=='mech'){
    const u=plus(a.W,sub(a.E,a.W),.084);
    const end=[a.W[0]+a.dir*6*cos(a.angle),a.W[1]+6*sin(a.angle)];
    c.save();c.globalAlpha=active;limb(c,u,end,10.28,10.67,b.skin,'bare',null);c.restore()
   }
   if(airborne&&play.active)piece(c,figures[play.code],x,y,play.tilt);
  }
  c.restore();c.drawImage(rig.fore.skin,0,0);
  for(const a of actors){
   if(a.b.none)continue;
   const {b,j,play}=a,[x,y]=play.pos;
   const active=b.style==='watch'?1:ramp(a.twist,.19,.33);
   c.save();
   if(active&&b.style!=='mech'){
    c.globalAlpha=active;
    const origin=max(0,(a.W[0]-77)*scale),w=min(rig.dim-origin,154*scale);
    c.drawImage(rig.hold.skin,origin,0,w,rig.h,origin,0,w,rig.h)
   }
   c.restore();c.save();c.scale(scale,scale);
   if(b.style==='mech'&&active){c.save();c.globalAlpha=active;hand(c,a,false);c.restore()}
   c.restore()
  }
  rig.t=t
 }
 function palette(s,opts){
  const chapter=opts?.chapter,year=opts?.year??2045;
  // Calendar rosters are authoritative down to the day. Age may change a
  // coat, but it must not recruit an opponent or anticipate a first lesson.
  // Older, year-only callers can still select a chapter without a roster.
  const heirs=year>=2071?'senior':year>=2050?'adultStudent':'heir';
  const archivist=year<2106?'apprenticeYear':year<2130?'archive':'solitary';
  const bakery=year<1911?'bakery':'harbour',ferry=year<1949?'ferry':'regulars';
  if(Array.isArray(opts?.chess)){
   switch(opts.chess.join('/')){
    case 'raoul/claire':return chapterIndex[bakery];
    case 'agnes':return chapterIndex.morning;
    case 'agnes/isaac':return chapterIndex[ferry];
    case 'leon/remi/agnes':return chapterIndex[year<1964?'students':'classmates'];
    case 'leon/remi':return chapterIndex[chapter==='students'?'studentsOnly':year<2010?'adults':'friends'];
    case 'leon':return chapterIndex.solo;
    case 'leon/aya':return chapterIndex.apprentice;
    case 'aya':return chapterIndex.practice;
    case 'aya/jules':return chapterIndex[heirs];
    case 'paz':return chapterIndex[archivist];
    case 'paz/tom':return chapterIndex.successors;
    default:return -1
   }
  }
  if(chapter==='founders')return chapterIndex[year<1932?bakery:year<1938?'morning':ferry];
  if(chapter==='heir')return chapterIndex[year<2045?'practice':year<2102?heirs:year<2149?archivist:'successors'];
  return chapterIndex[chapter]??s
 }
 function cached(im,s,n,mentor){
  const rig=cache.get(s+n*wardrobe.length);
  if(rig&&rig.im===im&&!(lesson(s)&&!rig.mentor&&mentor?.width))return rig
 }
 function remember(rig){
  const key=rig.s+rig.dim*wardrobe.length;
  if(cache.size>=3&&!cache.has(key))cache.delete(cache.keys().next().value);
  cache.set(key,rig)
 }
 function paint(c,im,s,t,x,y,width,still,small,opts){
  s=palette(s,opts);
  if(s===-1)return true; // Intentionally unoccupied. Suppress the legacy fallback.
  if(!im?.width||!wardrobe[s]||!(width>0))return false;
  const n=small==='near'?264:small?156:width<441?448:N;
  let rig=cached(im,s,n,opts?.mentor);
  if(!rig){
   rig=build(im,s,n,small,opts);
   remember(rig)
  }
  if(rig.t!==t)render(rig,t);
  c.drawImage(rig.canvas,x-width*.5,y-width*(s===2||s>=4?.888:.918),width,width);
  return true
 }
 // Only static wardrobe layers and geometry travel from the worker. Create
 // mutable drawing surfaces locally and pose them at the live clock in paint.
 paint.preview={
  palette,
  ready:(im,s,mentor)=>!!cached(im,s,156,mentor),
  prepare(im,id,mentor){
   const page=sheet(im,id),{grip,source}=page;
   // Composite layers may be backed by non-transferable ImageData storage.
   const body=id>=4?page.body.slice():page.body,sleeves=id>=4?page.sleeves.slice():page.sleeves;
   const tiles=[],layout=mapArt(artwork(im,id,156,{mentor},source),c=>tiles.push(c.transferToImageBitmap())-1);
   return {id,body,sleeves,grip,tiles,layout,shape:mesh(id,body,true),fore:layerMesh(id,sleeves,false,true),
    hold:layerMesh(id,grip,true,true),source:source.transferToImageBitmap()}
  },
  accept(im,s,data,mentor){
   if(!im?.width||data.id!==s||!wardrobe[s]||cached(im,s,156,mentor)||!data.layout||!Array.isArray(data.tiles))return false;
   if(lesson(s)&&mentor?.width&&data.layout.mentor==null)return false;
   const {source,body,sleeves,grip}=data;
   if(source?.width!==N||source.height!==N||![body,sleeves,grip].every(a=>a instanceof Uint32Array&&a.length===N*H))return false;
   if(![data.shape,data.fore,data.hold].every(m=>Array.isArray(m?.vs)&&m.faces instanceof Uint16Array&&
    m.pts instanceof Float32Array&&m.pts.length===m.vs.length*5))return false;
   const rig=build(im,s,156,true,{mentor},data);
   select({im,s,source,body,sleeves,grip});
   remember(rig);
   return true
  }
 };
 return {paint,state}
})();

