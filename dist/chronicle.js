'use strict';
// The physics clock owns steering and the replay checks. The calendar owns
// memories. A scene replay may rewind a performance, never the player's day.
const Chronicle=(()=>{
 const storage='sundown.vieuxport.1';
 let book,localBook,raw=null,lock='',unwritten=false,elapsedSave=0,imported=false;
 let comparison=null,slide=.50,token=0,fullVisit=false;
 function local(){
  if(localBook)return localBook;
  try{
   raw=localStorage.getItem(storage);
   if(raw)try{localBook=Almanac.restore(raw)}
   catch{lock='The existing history could not be read. It is protected. Save this visit separately.'}
  }catch{lock='Browser storage is unavailable. Save a copy to keep your visit.'}
  return localBook??=Almanac.create(2026)
 }
 function store(){
  if(lock||imported||!unwritten||!localBook)return false;
  try{
   const latest=localStorage.getItem(storage);
   if(latest!==raw){
    lock='Another window has saved a visit. This window will keep its own copy in memory.';return false
   }
   const serialized=localBook.serialize();
   localStorage.setItem(storage,serialized);
   raw=serialized;unwritten=false;elapsedSave=0;return true
  }catch{lock='There is no room to save automatically. Save a file to keep your visit.';return false}
 }
 function yearChoice(y){return y||active().read().date}
 function arrive(s,d,isolated=false,offset=0){
  s.parked=s.stopping=false;hideComparison();
  if(!s.land.harbour){s.history=null;if(typeof PortWarm!=='undefined')PortWarm.cancel();return}
  const desired=d||years[s.era];
  // A dated launch link may request a new day with all local clocks in
  // use. Keep the saved album intact and start the linked day separately.
  fullVisit=!isolated&&!active().roomFor(desired);
  if(isolated||fullVisit){
   store();book=Almanac.create(desired);if(offset)book.advance(offset)
  }else{
   book=active();book.travel(desired);unwritten=book===localBook
  }
  s.history=book.read();
  if(typeof PortWarm!=='undefined')PortWarm.request(s)
 }
 function refresh(s){
  s.history=book.read();
  if(typeof PortWarm!=='undefined')PortWarm.request(s);
  if(book===localBook){unwritten=true;store()}
 }
 function advance(s,dt){
  // Visiting another street on the same excursion does not put the
  // neighbourhood to sleep. Time spent in another year belongs to that day.
  if(!book||!s.running&&!stopView||pending||s.lastLight)return;
  const active=s.land.harbour;
  if(!active&&(![localBook,guest].includes(book)||typeof DriveTake!=='undefined'&&DriveTake.enabled()))return;
  const h=book.advance(dt);
  if(active)s.history=h;
  if(book===localBook){
   unwritten=true;elapsedSave+=dt;
   if(elapsedSave>=15)store()
  }
 }
 function actorClock(h,kind,t,recall=false){
  if(!h||recall)return t;
  if(kind===2&&h.chapter==='promise')return h.sceneTime.proposal;
  if(kind===1)return h.sceneTime.chess;
  return h.elapsed
 }
 function mark(m=stopView){
  if(!book||!S.history||S.trial||!S.land?.harbour)return;
  book.rememberView({site:m?.kind??-1,near:!!m?.closeUp,follow:!!m?.follow,
   scroll:clamp(m?.scroll||0,-4,4),...(m?.fixedPan?{fixedPan:true}:{}),craft:m?.craft||0,track:m?.track||0,...(m?.sketch?{sketch:true}:{}),...(!m&&S.tripod?{tripod:{...S.tripod}}:{})});
  if(book===localBook)unwritten=true
 }
 function scene(s,m){
  if(!s.land.harbour||!s.history)return;
  hideComparison();
  m.t=s.history.elapsed;m.arrival=m.t;
  if(m.kind===3)m.changed=0;
  if(m.kind===1||m.kind===0||m.kind===2)m.closeUp=true;
  if(book){
   try{book.visit(m.kind);mark(m);touch()}catch(err){announce(err.message)}
  }
 }
 function links(s){
  if(!$('riverTime'))return;
  const on=!!s.land.harbour&&!s.trial&&!s.lastLight&&!(typeof DriveTake!=='undefined'&&DriveTake.enabled());
  $('riverTime').hidden=$('sceneTime').hidden=$('riverPhoto').hidden=!on;
  $('ignition').hidden=!on||!s.running;
  $('pinCall').hidden=!on||!s.parked;
  $('ignition').textContent=s.parked?'Drive':s.stopping?'Cancel stop':s.era===3?'Halt':'Park';
  $('ignition').setAttribute('aria-pressed',!!s.parked);
  if(on&&s.history)$('year').textContent=s.history.year;
  app.classList.toggle('inPort',on);app.classList.toggle('stationary',!!(on&&s.parked))
 }
 function stop(s,on){
  if(!s.land.harbour||s.trial||stopView||s.lastLight||pending||s.opening||typeof DriveTake!=='undefined'&&DriveTake.enabled())return false;
  if(!s.running)start(true);
  clearInput();s.cruise=false;
  s.stopping=on??!(s.parked||s.stopping);
  s.parkPressure=0;
  if(!s.stopping)s.parked=false;
  else if(s.speed<=.22&&!s.air&&!s.onRamp)park(s);
  links(s);sound.mix();return true
 }
 function park(s){
  clearInput();s.parked=true;s.stopping=false;
  s.velocity=s.speed=s.turnRate=s.steer=s.follow=s.boost=s.burst=s.sprint=0;
  s.braking=s.drive=false;s.rpm=0;s.aim=null;s.course=s.yaw;s.camYaw=s.yaw;
  links(s)
 }
 function drive(s,dt){
  if(!s.land.harbour||s.trial)return false;
  if(s.parked&&keys.up){s.parked=false;links(s)}
  if(s.parked){
   s.camLift*=Math.exp(-7*dt);s.kick*=Math.exp(-9*dt);s.jolt*=Math.exp(-12*dt);
   s.front*=Math.exp(-7*dt);s.rpm=0;Arcade.listen?.(s);return true
  }
  if(!s.stopping)return false;
  if(s.speed<=.22&&!s.air&&!s.onRamp){park(s);return true}
  const a=keys.up,b=keys.down;
  keys.up=false;keys.down=true;
  try{Arcade.motion(s,dt)}finally{keys.up=a;keys.down=b}
  return true
 }
 function props(h,site){
  // A print records objects at the stop. The ledger can know about an
  // item for years after it has left this frame. Old exposures stay intact.
  const related=[
   ['cafe','swallow','lanterns'],['table','knight'],
   ['maple','ring','bench','flowers','linden'],['hirondelle','pier']
  ];
  return related[site].filter(k=>{
   if(!h.objects[k])return false;
   if(k==='ring')return h.chapter==='promise'||
    (h.chapter==='bench'||h.chapter==='flowers')&&h.objects.ring.owner==='mina';
   if(k==='flowers')return h.chapter==='flowers'&&h.objects.flowers.owner==='mina';
   if(k==='table')return !!h.objects.knight;
   return true
  })
 }
 function cast(h,site){
  if(site===1)return h.chess;
  if(site===3)return ['family','courtship','newlyweds','garden'].includes(h.chapter)?h.pair:[];
  if(site===0)return h.chapter==='encounter'?h.pair:[];
  return ['promise','bench','flowers'].includes(h.chapter)?h.pair:[]
 }
 // Imported visits are isolated for the entire session. File values never
 // become DOM markup. The previous local visit remains explicitly selectable.
 let guest=null;
 function active(){return imported?guest:local()}
 // Test runs and replays must never replace a player’s ordinary album.
 // They can still be exported as a separate book.
 function saveMessage(){
  if(fullVisit)return 'Calendar full. This is a separate visit. Save a file to keep it, or reopen a recorded day.';
  if(imported)return 'Separate visit. Save a file to keep changes before leaving.';
  if(book!==localBook)return 'Test drive. Save a file to keep this visit before closing or reloading.';
  return lock
 }
 function touch(){
  if(book===localBook){unwritten=true;store()}
 }
 function announce(msg){
  const out=$('riverStatus');
  if(panel.open&&out){out.textContent=msg;out.scrollIntoView?.({block:'nearest'})}
  else notify(msg,3000)
 }
 function seasonLabel(d){
  return new Date(d+'T12:00Z').toLocaleDateString('en-CA',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 }
 function subjectList(h,m){
  if(m.sketch)return [];
  if(m.kind===3&&typeof QuayWalk!=='undefined'){
   const frame=typeof Marina!=='undefined'&&Marina.shoreView?Marina.shoreView(S,m):m;
   return QuayWalk.inspect(S,frame).actors.filter(a=>a.visible&&a.id&&h.people[a.id]?.active).map(a=>a.id)
  }
  if(m.kind===1&&!h.objects.knight||m.kind===0&&!h.objects.cafe)return [];
  return cast(h,m.kind)
 }
 function keep(){
  if(!S.history||!book||pending||S.trial||panel.open||!stopView&&!S.tripod)return;
  const m=stopView||{kind:-1,t:S.history.elapsed};
  const pins=S.tripod?Tripod.saved(S.tripod):null;
  if(S.tripod&&!pins){announce('Wait for the view to settle.');return}
  if(m.look){announce('Return from the lookout to keep a waterfront memory.');return}
  if(fadeTime>0){announce('Wait for the view to settle.');return}
  const h=S.history;
  const actionTime=Math.max(0,m.poseTime??actorClock(h,m.kind,m.t,m.recall));
  if(m.kind===2&&m.recall&&h.chapter==='promise'&&Almanac.proposalMoment(h,actionTime).preview){
   announce('Preview only. Wait for the original proposal before saving this moment.');return
  }
  let picture;
  try{
   const canvas=document.createElement('canvas'),ratio=Math.min(1,576/Math.max(view.width,view.height));
   canvas.width=Math.max(1,Math.round(view.width*ratio));canvas.height=Math.max(1,Math.round(view.height*ratio));
   canvas.getContext('2d').drawImage(view,0,0,canvas.width,canvas.height);
   picture=canvas.toDataURL('image/jpeg',.78);
   if(picture.length>150000)picture=canvas.toDataURL('image/jpeg',.49)
  }catch{announce('Unable to capture this frame. Your album is unchanged.');return}
  const frame={site:m.kind,near:!!m.closeUp,follow:!!m.follow,scroll:clamp(m.scroll||0,-4,4),...(m.fixedPan?{fixedPan:true}:{}),
   actionTime,recall:!!m.recall,...(m.portrait?{held:true}:{}),
   lens:m.lens?{...m.lens}:null,craft:m.craft||0,track:m.track||0,ratio:view.width/view.height,
   people:pins?pins.people:subjectList(h,m),props:pins?pins.props:m.sketch?['sketch']:props(h,m.kind),picture,
   ...(m.sketch?{sketch:true}:{}),...(pins?{tripod:{...S.tripod}}:{})};
  try{
   const id=book.remember(frame);mark();touch();
   announce('Memory '+(id+1)+'  ·  '+seasonLabel(h.date)+(saveMessage()?'  ·  Save a file to keep it':''));
   return id
  }catch(e){announce(e.message)}
 }
 // The saved lens is expressed in fractions of the photographed canvas.
 // Keep that aspect for both halves even when the phone is rotated.
 function dimensions(w,h,ratio){
  if(!Number.isFinite(ratio)||ratio<.14||ratio>7)return [w,h];
  return [Math.min(w,h*ratio),Math.min(h,w/ratio)]
 }
 function printSize(w,h){
  if(!comparison)return [w,h];
  const [x,y]=dimensions(w,h,comparison.ratio);
  for(const el of [view,$('memorySplit')]){
   el.style.setProperty('--printW',x+'px');
   el.style.setProperty('--printH',y+'px');
   el.style.setProperty('--sliderY',h-y>348?'-54px':'23%')
  }
  return [x,y]
 }
 function hideComparison(){
  if(!comparison)return;
  comparison=null;
  if(stopView)stopView.match=null;
  const el=$('memorySplit');
  if(el){el.hidden=true;$('memoryImage').removeAttribute('src')}
  for(const tag of [view,el]){
   tag?.style?.removeProperty('--printW');tag?.style?.removeProperty('--printH');tag?.style?.removeProperty('--sliderY')
  }
  resize()
 }
 function locationName(f){
  return f.tripod?'Street camera':f.sketch?'Mina’s sketch':OldPort.sceneNames[f.site]
 }
 function showComparison(frame){
  hideComparison();
  if(!frame?.picture||!stopView&&!S.tripod)return;
  comparison=frame;
  const img=$('memoryImage'),slider=$('riverSlide');
  img.src=frame.picture;
  img.alt=locationName(frame)+' · '+seasonLabel(frame.date);
  $('memoryDate').textContent=seasonLabel(frame.date)+'  /  '+seasonLabel(S.history.date);
  $('memorySplit').hidden=false;
  resize();
  $('riverClose').onclick=hideComparison;
  slider.value=Math.round(100*slide);
  slider.oninput=()=>{
   slide=Number(slider.value)/100;
   $('memorySplit').style.setProperty('--slice',slider.value+'%')
  };
  slider.oninput()
 }
 function matchSubject(h,source){
  if(!source||!source.people?.length)return -1;
  let score=0,best=-1;
  for(const site of [0,1,2,3]){
   const visible=cast(h,site);
   const n=source.people.filter(id=>visible.includes(id)&&h.people[id]?.active).length;
   if(n>score){score=n;best=site}
  }
  return best
 }
 function select(h,where){
  return where==='here'?stopView?.kind??-1:where==='people'?h.scene:Number(where)
 }
 async function jump(d,where='here',line,options={}){
  if(!S.land.harbour||pending||S.trial||S.lastLight||S.transition||S.opening)return false;
  const target=options.target||book;
  const saved=where==='saved'?target.view:null;
  const pin=options.frame?.tripod||saved?.tripod||(where==='here'&&S.tripod?S.tripod:null);
  if(where==='saved')where=saved?.site??'here';
  const prior=target.read();
  let newDate,snap,era,site;
  try{
   newDate=Almanac.date(d);
   if(!target.roomFor(newDate,line||prior.line))throw Error('Calendar full. Choose a previously visited date.');
   snap=target.snapshot(newDate,0,line||prior.line);era=snap.era;site=select(snap,where);
   if(options.subject){
    site=matchSubject(snap,options.subject);
    if(site<0)throw Error('No one in this picture has a known appearance on that day. Compare the place instead.')
   }
   if(pin&&(site!==-1||!Tripod.valid(pin)))throw Error('This camera position is outside the road network.');
   if((options.frame?.sketch||saved?.sketch)&&!Keepsake.available(snap,site))
    throw Error('Mina drew the swallow on 17 September 2021. Choose that date or later.');
   if(!Number.isInteger(site)||site< -1||site>3)throw Error('Choose a stop or the street.')
  }catch(e){announce(e.message);return false}
  const n=++token,hadDialog=!!panel.open,was=stopView?.quiet??false;
  const latched={x:S.x,nz:S.nz,yaw:S.yaw,course:S.yaw,camYaw:S.yaw};
  pending=true;clearInput();
  // A calendar choice can be the first interaction. Unlock the audio
  // context on the click, before asynchronous artwork loading.
  if(hadDialog&&!sound.muted&&!was)sound.init?.();
  if(hadDialog)$('riverStatus').textContent='Opening '+seasonLabel(newDate)+'…';
  try{
   const files=cityAssets(OldPort.land,era);
   if(site>=0&&site<3)files.push(stories[site],'leaf-3','proposal');
   await Promise.all([...new Set(files)].map(load));
   if(n!==token||!S.land.harbour||hadDialog&&!panel.open)return false
  }catch{announce('Some artwork is unavailable. Your current day is unchanged.');return false}
  finally{pending=false}
  if(options.target){
   store();
   if(options.target!==localBook)guest=options.target;
   fullVisit=false;
   imported=options.target!==localBook;book=options.target
  }
  const h=book.travel(newDate,line||prior.line);
  if(panel.open)closeMenu();
  if(stopView?.look)Lookout.end();
  if(S.tripod)Tripod.leave(true);
  hideComparison();
  cut(.81);
  if(S.era!==era){
   Arcade.reset(S,false,OldPort.land,era);
   if(sound.index===4)sound.tune?.(4,era,true);
   Object.assign(S,latched);
   Night.roadster=era===1;Night.driverClose=Night.hood=Night.tracking=false
  }
  S.history=h;S.running=true;S.cruise=false;
  if(typeof PortWarm!=='undefined')PortWarm.request(S);
  if(pin){
   Arcade.clear(S);Night.resetCamera();
   Object.assign(S,{x:pin.x,nz:pin.z,yaw:pin.yaw,camLift:0,suspension:0,bank:0,sideSlip:0})
  }else if(S.air||S.onRamp)Arcade.recovery(S);
  park(S);prepareLife(era);visit();updateHud();
  if(site>=0){
   showScene(site,true);
   const m=stopView;
   m.quiet=was;
   if(saved)Object.assign(m,{closeUp:saved.near,follow:saved.follow,scroll:saved.scroll,fixedPan:!!saved.fixedPan,craft:saved.craft,track:saved.track,sketch:!!saved.sketch});
   if(options.frame){
    const f=options.frame;
    Object.assign(m,{closeUp:f.near,follow:f.follow,scroll:f.scroll,fixedPan:!!f.fixedPan,craft:f.craft||0,track:f.track||0,match:f.lens||null,sketch:!!f.sketch});
    showComparison(f)
   }
   const story=options.story||!!options.subject||where==='people';
   if(options.subject)showComparison(options.subject);
   if(story&&site===3&&h.elapsed>4.5&&cast(h,site).length){
    m.recall=true;m.t=m.epoch=m.changed=0
   }
   if(story&&site===2&&h.chapter==='promise'&&h.sceneTime.proposal>9){
    m.recall=true;m.t=0
   }
   if(story&&site===0&&h.chapter==='encounter'&&h.elapsed>12){m.recall=true;m.t=0}
   tagScene()
  }else if(stopView){
   stopView=null;app.classList.remove('onFoot');$('scenes').hidden=true
  }
  if(pin){
   Tripod.enter(pin,true);
   if(options.frame)showComparison(options.frame)
  }
  mark();sound.mix();touch();
  return true
 }
 function download(){
  try{
   mark();const raw=book.serialize(),file=new Blob([raw],{type:'application/json'});
   const url=URL.createObjectURL(file),a=document.createElement('a');
   a.href=url;a.download='Vieux-Port-'+book.read().date+'.json';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),10000)
  }catch(e){announce(e.message)}
 }
 async function openCopy(file){
  if(!file||pending)return;
  try{
   if(file.size>4500000)throw Error('Choose a Sundown history smaller than 4.5 MB.');
   const read=Almanac.restore(await file.text());
   if(!panel.open||!S.land.harbour||panel.className!=='riverBook')return;
   if(await jump(read.read().date,'saved',read.read().line,{target:read}))announce('Opened as a separate visit. Save a file to keep new changes.')
  }catch{announce('Could not read this history. Your current visit is unchanged.')}
 }
 const stops=['Outside the café','At the chess table','Under the maple','On the quay'];
 const letters=[
  [1895,0,'The first oven'],[1915,3,'A wooden launch'],[1959,1,'The lesson'],[1986,1,'A close game'],
  [2021,0,'Two coffees'],[2026,2,'The question'],[2031,1,'An empty chair'],[2034,3,'Four on the quay'],
  [2034,1,'A new opponent'],[2054,0,'The studio'],[2071,2,'Fifty Septembers'],[2085,2,'Marigolds'],[2149,0,'Back to the bakery']
 ];
 function pathName(line){
  if(!line.parent)return 'Original';
  const a=line.actions.at(-1);
  return line.id.slice(5)+' / '+({repair:'Sign',plant:'Linden',donate:'Bench'})[a.kind]+' · '+a.date.slice(0,4)
 }
 // A single print has two sides. Delay the calendar lookup until someone
 // turns it over. Never interpolate imported names or captions into markup.
 function turnButton(f,index){
  const title=locationName(f)+' · '+seasonLabel(f.date);
  const turn=document.createElement('button'),img=document.createElement('img'),extra=document.createElement('div');
  const text=(el,str,cls='')=>{
   const k=document.createElement(el);if(cls)k.className=cls;
   k.textContent=str;return k
  };
  turn.className='memoryTurn';extra.className='memoryBack';
  extra.id='photo-back-'+index;extra.hidden=true;
  turn.setAttribute('aria-controls',extra.id);
  turn.setAttribute('aria-expanded','false');
  turn.setAttribute('aria-label','Turn over '+title);
  if(f.picture){
   img.alt=title;img.loading='lazy';img.src=f.picture;turn.append(img)
  }
  const cue=text('b','Turn over');turn.append(cue);
  turn.onclick=()=>{
   const open=extra.hidden;
   if(open&&!extra.childElementCount){
    const a=book.back(index);
    const view=f.tripod?Math.round(f.tripod.mm)+' mm':f.sketch?'Sketch':f.site===3?(f.follow?'Following a boat':'On the quay'):f.near?'Close-up':'Wide view';
    const mode=a.preview?'Preview':f.recall?'Recalled scene':f.held?'Held portrait':'';
    const head=text('div',seasonLabel(a.date)+'   ·   '+a.time+'  /  '+a.weather+'   ·   '+view+(mode?'   ·   '+mode:''),'memoryStamp');
    extra.append(head);
    if(a.people.length)extra.append(text('p',a.people.map(p=>p.name+' ('+p.age+')').join('   ·   '),'presentNames'));
    if(a.event){
     const quote=text('p',a.event.note,'riverNote');
     if(a.event.date!==a.date)quote.append(text('small',seasonLabel(a.event.date)));
     extra.append(quote)
    }
    const meta=a.people.map(p=>p.name+' — '+p.job);
    if(meta.length)extra.append(text('div',meta.join('   ·   '),'memoryLine'));
    if(a.objects.length)extra.append(text('div',a.objects.map(o=>o.name+(o.owner?' ('+o.owner+')':'')+' / '+o.detail).join('   ·   '),'memoryLine'))
   }
   extra.hidden=!open;
   turn.setAttribute('aria-expanded',String(open));turn.setAttribute('aria-label',(open?'Turn back ':'Turn over ')+title);
   cue.textContent=open?'Turn back':'Turn over';
   if(open)extra.scrollIntoView?.({block:'nearest'})
  };
  return {turn,extra}
 }
 function showBook(){
  if(!S.history||S.trial||S.lastLight||pending||S.opening||!S.land.harbour||S.transition||S.film||photoMode)return;
  const h=book.read(),data=book.exportData();
  const group=data.lines.find(l=>l.id===h.line),marks=group.actions.map(a=>a.kind);
  const films=stopView?.look||typeof RiverFilm==='undefined'?[]:RiverFilm.catalogue;
  const ui='<div class="riverIntro"><b>'+seasonLabel(h.date)+'</b>   ·   '+h.dayTime+'   ·   '+h.weather.label+'</div>'+
  '<div class="riverTools"><label>Return to<input id="journeyDate" type="date" min="1895-01-01" max="2149-12-31" value="'+h.date+'"></label>'+
  '<label>Where<select id="journeyPlace"><option value="here">Same view</option><option value="people">Follow the family</option><option value="-1">Park on the street</option>'+
  stops.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select></label>'+
  '<button class="primary" id="journeyGo">Go</button></div>'+
  '<div id="riverStatus" role="status"></div>'+
  (!films.length?'':'<div class="riverFilms" role="group" aria-label="Short films">'+
   films.map(f=>'<button id="'+f.button+'" aria-label="Play '+f.title+'"><strong>'+f.title+'</strong><span>'+icon('play')+' Play · '+f.length+'</span></button>').join('')+
   '</div><p class="riverText">A family at the café. Friends at the chessboard. Your visit will wait here.</p>')+
  '<div class="riverHeader"><h3>Along the river</h3><span>17 September</span></div>'+
  '<div class="riverLetters">'+letters.map(([year,site,title],i)=>'<button id="letter'+i+'" aria-label="'+title+', '+year+'"><b>'+year+'</b>'+title+'</button>').join('')+'</div>'+
  '<div class="riverHeader"><h3>My path</h3><select id="timeline" aria-label="Timeline">'+data.lines.map(l=>'<option value="'+l.id+'"'+(l.id===group.id?' selected':'')+'>'+pathName(l)+'</option>').join('')+'</select></div>'+
  '<div class="riverChoices" id="consequences"></div>'+
  '<p class="riverText">Each change keeps the previous path. Choose Original to go back. Visits remember how much time has passed on each date.</p>'+
  '<div class="riverHeader"><h3>Album</h3><span>'+data.frames.length+' of 96</span></div>'+
  '<div id="riverAlbum"></div>'+
  '<div class="riverChoices"><button id="riverExport">Save a file</button><button id="riverOpen">Open a copy</button><button id="riverLocal" hidden></button><input hidden type="file" accept="application/json,.json" id="riverFile"></div>'+
  '<p class="riverText">'+(saveMessage()?'Save a file before leaving. This visit is temporary.':'Your history stays in this browser. Save a file to take it with you.')+' Files open as separate visits.</p>';
  if(!menu('riverBook','Montréal',ui))return;
  const sel=$('timeline'),source=$('journeyDate'),go=$('journeyGo');
  $('riverStatus').textContent=saveMessage();
  for(const f of films)$(f.button).onclick=()=>RiverFilm.start(f.id);
  go.onclick=()=>jump(source.value,$('journeyPlace').value,sel.value);
  sel.onchange=()=>jump(h.date,'here',sel.value);
  letters.forEach(([date,site],i)=>$('letter'+i).onclick=()=>jump(date,site,sel.value,{story:true}));
  for(const [kind,label,site] of [['plant','Plant a linden',2],['repair','Restore the sign',0],['donate','Inscribe the bench',2]]){
   if(marks.includes(kind)||kind==='repair'&&!h.objects.swallow||kind==='donate'&&!h.objects.bench)continue;
   const b=document.createElement('button');
   b.id='choice-'+kind;b.textContent=label;
   b.onclick=()=>{
    if(pending)return;
    try{
     book.act(kind);refresh(S);hideComparison();
     jump(h.date,site,book.read().line).then(ok=>{if(!ok)showBook()})
    }catch(e){announce(e.message)}
   };
   $('consequences').append(b)
  }
  if(!$('consequences').childElementCount)$('consequences').textContent='All three gifts are part of this path.';
  const album=$('riverAlbum'); 
  if(!data.frames.length)album.textContent='Park and open the tripod, or visit a stop. Press K or use the camera to keep a view. Choose another date to compare it.';
  else{
   const tip=document.createElement('p');tip.textContent='Choose a date above. Compare keeps the place and framing. Follow finds the people in the picture.';album.append(tip);
   for(let index=data.frames.length-1;index>=0;index--){
    const f=data.frames[index],{turn,extra}=turnButton(f,index);
    const row=document.createElement('div'),caption=document.createElement('span');
    const before=document.createElement('button'),after=document.createElement('button');
    row.className='memoryRow';
    caption.textContent=seasonLabel(f.date)+' · '+locationName(f)+' · '+pathName(data.lines.find(l=>l.id===f.line));
    before.textContent='Revisit';after.textContent='Compare';
    before.onclick=()=>jump(f.date,f.site,f.line,{frame:f});
    after.onclick=()=>jump(source.value,f.site,sel.value,{frame:f});
    row.append(turn,caption,before,after);
    if(f.people.length){
     const follow=document.createElement('button');
     follow.textContent='Follow';follow.title='Compare the people on the selected day';
     follow.onclick=()=>jump(source.value,'people',sel.value,{subject:f});
     row.append(follow)
    }
    row.append(extra);album.append(row)
   }
  }
  $('riverExport').onclick=download;$('riverOpen').onclick=()=>$('riverFile').click();
  $('riverFile').onchange=e=>openCopy(e.target.files?.[0]);
  const other=imported?localBook:guest;
  if(other){
   $('riverLocal').hidden=false;$('riverLocal').textContent=imported?'Local visit':'Open visit';
   $('riverLocal').onclick=()=>jump(other.read().date,'saved',other.read().line,{target:other})
  }
 }
 const api={menu:showBook,keep,hideComparison,jump,arrive,advance,actorClock,scene,links,drive,stop,store,yearChoice,cast,props,matchSubject,subjects:subjectList,
   mark,printSize,get current(){return book},get warning(){return book?saveMessage():lock}};
 return api
})();
