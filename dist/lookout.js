'use strict';
// A stationary observation point. The same world-space ray caster runs
// with a drag camera or with the headset's asymmetric projection per eye.
const Lookout=(()=>{
 const vertex=`
 attribute vec2 pos;
 uniform vec4 lens;
 uniform mat4 camera;
 varying vec3 look;
 void main(){
   gl_Position=vec4(pos,0.,1.);
   look=mat3(camera)*vec3((pos+lens.zw)/lens.xy,-1.);
 }`;
 const fragment=`
 precision highp float;
 uniform sampler2D horizon,craft,tender,stone;
 uniform float clock,cut,focus,night;
 uniform vec3 origin,tint;
 uniform vec4 nearShip,farShip;
 varying vec3 look;
 const float TAU=6.28318531;
 vec3 sky(vec3 r){
   float a=atan(r.x,-r.z)/TAU;
   // Feather the join behind the viewer. Panoramas cover about 200 degrees.
   float u=focus+1.78*a;
   vec2 uv=vec2(1.-abs(mod(u,2.)-1.),max(.005,cut-1.23*asin(clamp(r.y,-1.,1.))));
   vec3 col=texture2D(horizon,uv).rgb;
   float back=smoothstep(.421,.499,abs(a));
   vec3 seam=texture2D(horizon,vec2(1.-abs(mod(focus+.89,2.)-1.),uv.y)).rgb;
   col=mix(col,seam,back);
   vec3 top=texture2D(horizon,vec2(.51,.02)).rgb;
   return mix(col,top*.8,smoothstep(.46,.97,r.y));
 }
 float ripple(vec2 p){
   float a=sin(dot(p,vec2(.63,2.51))+clock*1.43);
   float b=sin(dot(p,vec2(2.1,-3.73))-clock*2.71+.61*a);
   float c=sin(dot(p,vec2(4.31,8.17))+clock*3.1+1.85*b);
   float d=sin(dot(p,vec2(11.9,18.15))-clock*4.3+2.41*c);
   return .43*a+.31*b+.22*c+.17*d+.095*sin(dot(p,vec2(31.6,-45.9))+d*3.2+clock*6.1)+.13*sin(dot(p,vec2(61.5,97.1))+c*5.8-d*6.4+clock*6.7);
 }
 vec3 vessel(vec3 col,sampler2D boat,vec4 spec,vec3 ray,float chop){
   float ang=spec.x;
   vec2 f=vec2(sin(ang),-cos(ang)),side=vec2(-f.y,f.x);
   float front=dot(ray.xz,f);
   if(front<.455)return col;
   float t=(spec.y-dot(origin.xz,f))/front;
   vec3 p=origin+t*ray;
   float s=dot(p.xz,side)/spec.z;
   float v=p.y-.063*sin(1.66*clock+ang*7.)-s*.102*sin(clock*.74+ang);
   float u=.5+s;
   float height=spec.w;
   float osc=chop*.159+sin(p.x*22.+clock*4.)*.014;
   float h=.968-(v<0.?abs(v+osc):v)/height;
   if(v<0.)u+=.046*chop;
   if(u>0.&&u<1.&&h>0.&&h<1.){
     vec4 frag=texture2D(boat,vec2(u,h));
     float light=v<0.?.65*max(0.,1.+v/height):1.;
     col=mix(col,frag.rgb,frag.a*light);
   }
   float run=.92-u;
   if(run>0.&&run<2.4){
     float k=sin(15.*s+clock*4.)+sin(66.*s+clock*6.+v*71.);
     float spread=.06+.089*run+abs(k)*.031;
     float foam=1.-smoothstep(.0,spread,abs(v+.01+k*.031+chop*.035));
     col+=vec3(.76,.82,.86)*foam*(1.-night*.64)*(.38+.14*k)*(1.-run/2.4);
   }
   return col;
 }
 void main(){
   vec3 ray=normalize(look);
   vec3 col;float wave=0.;
   if(ray.y>=-.0001)col=sky(ray);
   else{
     float t=origin.y/(-ray.y);
     vec2 p=origin.xz+t*ray.xz;
     vec2 deck=origin.xz+(origin.y-.78)/(-ray.y)*ray.xz;
     float edge=length(deck);
     if(edge<1.5){
       vec3 slab=texture2D(stone,fract(deck*.43)).rgb;
       slab*=mix(vec3(1.,.91,.81),vec3(.23,.29,.46),night);
       slab*=1.-smoothstep(1.34,1.37,edge)*.48;
       float seam=abs(edge-1.32);
       col=slab+vec3(.62,.42,.16)*(1.-smoothstep(.002,.011,seam));
       gl_FragColor=vec4(col,1.);return;
     }
     wave=ripple(p)*(1.-.86*smoothstep(45.,220.,t));
     vec3 rr=vec3(ray.x,-ray.y,ray.z);
     rr.y=max(.004,rr.y*.87+.098*wave);
     rr.x+=.032*wave;
     vec3 water=sky(normalize(rr));
     float fresnel=pow(1.-abs(ray.y),4.);
     col=mix(tint,water,.36+.59*fresnel)*(.81+.28*wave);
     col+=vec3(.94,.79,.53)*smoothstep(.81,1.17,wave)*(.075+.33*smoothstep(.58,.99,water.r))*(1.-night*.65);
   }
   col=vessel(col,tender,farShip,ray,wave);
   col=vessel(col,craft,nearShip,ray,wave);
   gl_FragColor=vec4(col,1.);
 }`;
 const button=$('lookout'),screen=$('quayView');
 let session=null,engine=null,enabled=false,capable=true,busy=false,software=false;
 const xr=typeof navigator!=='undefined'&&navigator.xr;
 if(xr?.isSessionSupported)xr.isSessionSupported('immersive-vr').then(ok=>{
  enabled=ok;if(stopView?.kind===3)update(stopView)
 }).catch(()=>{});
 function update(m){
   button.hidden=!capable||m?.kind!==3;
   button.textContent=m?.look?'Exit lookout':enabled?'Enter VR':'Lookout';
   button.setAttribute('aria-pressed',!!m?.look);
   $('portrait').hidden=!!m?.look;
   if(!m?.look)screen.hidden=true
 }
 function gpu(){
  if(engine)return engine;
  const gl=screen.getContext('webgl',{alpha:false,antialias:false,depth:false,xrCompatible:!!enabled});
  if(!gl)throw Error('WebGL unavailable');
  const prog=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(prog,s);gl.deleteShader(s)
  }
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const p=gl.getAttribLocation(prog,'pos');
  gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
  const handles={},u=n=>handles[n]??=gl.getUniformLocation(prog,n);
  const maps=['horizon','craft','tender','stone'].map((n,i)=>{
   const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.uniform1i(u(n),i);return tex
  });
  let key='',primary,secondary;
  function setup(m){
   const L=S.land,e=S.era,id=L.id,plate=S.night?'skyline':backdrop(L,e);
   const signature=[id,plate,e,m.craft||0].join('/');
   if(signature===key)return;
   const n=['skyline','uk','no','cn'].includes(plate);
   const cut=({skyline:.754,usold:.81,auold:.76,cnold:.75,ke:.954,eg:.942})[plate]||L.hor;
   const aim=({skyline:.51,usold:.721,auold:.62,cnold:.56})[plate]||L.focus;
   const ship=j=>Marina.sprite(Marina.boatType(id,e,(m.craft||0)+j),n,e);
   const a=ship(0),b=ship(1);
   primary=a.height/a.width;secondary=b.height/b.width;
   [images[plate],a,b,images.slab].forEach((src,i)=>{
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,maps[i]);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)
   });
   gl.uniform1f(u('cut'),cut);gl.uniform1f(u('night'),+n);
   gl.uniform1f(u('focus'),aim);
   gl.uniform3fv(u('tint'),Marina.color[id].map(v=>v/255));
   key=signature
  }
  function draw(m,t,mat,lens){
   setup(m);
   const speed=S.era>=3?.048:S.era===2?.115:.083;
   const d=S.era>=3&&m.craft?1:0;
   gl.uniform1f(u('clock'),t);
   gl.uniform4f(u('nearShip'),-.236+t*speed,18+d*7,11.2+d*2,primary*(11.2+d*2));
   gl.uniform4f(u('farShip'),.843+t*.047,51,14.7,secondary*14.7);
   gl.uniformMatrix4fv(u('camera'),false,mat);
   gl.uniform3f(u('origin'),mat[12],mat[13]+2.26,mat[14]);
   gl.uniform4fv(u('lens'),lens);
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
  return engine={gl,draw}
 }
 function paint(m){
  if(!m.look)return false;
  if(session)return true;
  if(software){
   screen.hidden=true;
   Marina.view(S,m);
   return true
  }
  const {gl,draw}=gpu(),a=m.yaw,b=m.pitch;
  const ratio=min(1,sqrt(1280000/(W*H))),w=Math.round(W*ratio),h=Math.round(H*ratio);
  if(screen.width!==w||screen.height!==h){screen.width=w;screen.height=h}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
  const mat=[cos(a),0,sin(a),0,-sin(a)*sin(b),cos(b),cos(a)*sin(b),0,-sin(a)*cos(b),-sin(b),cos(a)*cos(b),0,0,0,0,1];
  const f=max(1.43,.935*w/h);
  draw(m,m.t-m.epoch,mat,[f*h/w,f,0,0]);return true
 }
 function end(){
  screen.hidden=true;
  if(session)session.end().catch(()=>{});
  if(stopView)stopView.look=false
 }
 async function enter(m){
  const s=await xr.requestSession('immersive-vr');
  if(m!==stopView){await s.end();return}
  session=s;
  s.addEventListener('end',()=>{
   session=null;screen.hidden=true;
   if(stopView===m){m.look=false;tagScene()}
  });
  const {gl,draw}=gpu();
  if(gl.makeXRCompatible)await gl.makeXRCompatible();
  if(session!==s||stopView!==m){await s.end();return}
  const layer=new XRWebGLLayer(s,gl,{alpha:false,depth:false,antialias:false,framebufferScaleFactor:.88});
  s.updateRenderState({baseLayer:layer});
  const space=await s.requestReferenceSpace('local');
  let start;
  if(session!==s||m!==stopView){await s.end();return}
  m.look=true;update(m);
  s.addEventListener('select',()=>s.end().catch(()=>{}));
  function frameFn(ms,frame){
   if(session!==s)return;
   start??=ms;
   const pose=frame.getViewerPose(space);
   if(pose){
    gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
    for(const eye of pose.views){
     const vp=layer.getViewport(eye),p=eye.projectionMatrix;
     gl.viewport(vp.x,vp.y,vp.width,vp.height);
     draw(m,(ms-start)/1000,eye.transform.matrix,[p[0],p[5],p[8],p[9]])
    }
   }
   s.requestAnimationFrame(frameFn)
  }
  s.requestAnimationFrame(frameFn)
 }
 async function toggle(){
  const m=stopView;
  if(busy||m?.kind!==3)return;
  if(m.look){end();tagScene();return}
  busy=true;
  try{
   if(enabled){
    if(!images.vessels||!images.slab||!images[S.night?'skyline':backdrop(S.land,S.era)]){notify('Wait for the harbour to load');return}
    await enter(m)
   }else{
    await Promise.all([load('vessels'),load('slab'),load(S.night?'skyline':backdrop(S.land,S.era))]);
    if(m!==stopView)return;
    Object.assign(m,{look:true,yaw:0,pitch:-.073,epoch:m.t,follow:false,scroll:0,track:0,changed:m.t});
    if(!software){
     try{gpu();paint(m)}catch(err){
      software=true;
      console.info('Using canvas lookout.',err.message)
     }
    }
    screen.hidden=software;tagScene()
   }
  }catch(err){
   end();
   if(enabled){enabled=false;notify('VR unavailable. Tap Lookout for the touch view.')}
   else{capable=false;notify('Lookout is unavailable. Drag the waterfront to pan.')}
   if(stopView===m)tagScene()
  }finally{busy=false}
 }
 button.onclick=toggle;
 screen.addEventListener('webglcontextlost',e=>{e.preventDefault();engine=null;end();if(stopView)tagScene()});
 return {end,paint,update}
})();

