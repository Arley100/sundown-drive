'use strict';
// One calendar for the district. The player can step across a century
// without advancing the bodies for a century. Only the current date, live
// seconds, optional player changes and the observer's album are saved.
const Almanac=(()=>{
 const schema='sundown.history/1',version=1,minYear=1895,maxYear=2149;
 const guide=[1895,1915,1959,1986,2021,2026,2031,2034,2038,2054,2071,2085,2149];
 const check=(k,msg)=>{if(!k)throw Error(msg)};
 const clone=a=>JSON.parse(JSON.stringify(a));
 function sealed(o){
  if(o&&typeof o==='object'&&!Object.isFrozen(o)){
   for(const val of Object.values(o))sealed(val);
   Object.freeze(o)
  }
  return o
 }
 const pad=a=>String(a).padStart(2,'0');
 const yearOf=a=>Number(a.slice(0,4));
 function date(value){
  let k=String(value);
  if(/^\d{4}$/.test(k))k+='-09-17';
  check(/^\d{4}-\d\d-\d\d$/.test(k)&&yearOf(k)>=minYear&&yearOf(k)<=maxYear&&
   Number.isFinite(Date.parse(k+'T00:00:00Z'))&&new Date(k+'T00:00:00Z').toISOString().slice(0,10)===k,'Date outside the district calendar.');
  return k
 }
 function age(b,d){return yearOf(d)-yearOf(b)-(d.slice(4)<b.slice(4)?1:0)}
 function era(y){return y<1915?3:y<1986?4:y<2026?0:y<2149?1:2}
 const seasons=['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'];
 // Birth is the first day of physical presence. Death is the first day
 // of absence. Parents, children and friends only enter each other's
 // histories at the event that joins them.
 const bios=[
  ['claire','Claire','1868-02-14','1944-02-21','baker','patient','ochre','house','cafe'],
  ['raoul','Raoul','1865-05-09','1932-01-23','boatbuilder','gregarious','indigo','house','pier'],
  ['agnes','Agnès','1905-04-02','1996-06-28','pâtissière','curious','ivory','house','table'],
  ['isaac','Isaac','1911-03-10','1984-09-11','luthier','playful','plum','workshop','table'],
  ['leon','Léon','1948-06-20','2038-04-02','letter painter','meticulous','straw','loft','table'],
  ['remi','Rémi','1949-04-12','2031-03-12','ferry engineer','wry','blue','wharf','table'],
  ['june','June','1973-01-31','2057-03-19','café owner','inventive','vermilion','house','cafe'],
  ['noe','Noé','1998-07-03','2082-01-11','restorer','reserved','linen','loft','pier'],
  ['mina','Mina','2000-03-01','2096-02-11','illustrator','observant','marigold','house','cafe'],
  ['aya','Aya','2016-03-18','2107-04-03','sign maker','bold','ochre','wharf','table'],
  ['lou','Lou','2028-08-02','2113-05-21','shipwright','sociable','coral','house','pier'],
  ['jules','Jules','2032-04-25','2116-11-01','horticulturist','gentle','sage','house','maple'],
  ['sol','Sol','2058-05-13','2147-02-03','archivist','restless','ochre','workshop','cafe'],
  ['paz','Paz','2088-06-16',null,'teacher','calm','linen','loft','table'],
  ['eli','Éli','2118-03-04',null,'café owner','inventive','marigold','house','cafe'],
  ['tom','Tom','2134-05-03',null,'apprentice','determined','blue','wharf','table']
 ];
 const cmp=(a,b)=>a.date<b.date?-1:a.date>b.date?1:a.at-b.at;
 const events=[];
 function entry(id,d,who,note,changes={},requires=[],at=0){
  events.push({id,date:date(d),at,who:who.split(' ').filter(Boolean),note,changes,requires})
 }
 // Each recorded change references an earlier cause. For a possession
 // the receiver is carried by the object, so a handoff is one operation.
 entry('open','1895-03-04','claire raoul','Claire opens a bakery in the boat shed.',{
  link:['partners'],make:[['cafe','L’Hirondelle','claire','bakehouse'],['swallow','Hand-cut swallow sign','claire','new'],
  ['pier','Clock quay','district','timber'],['table','Granite table','district','new'],['avenue','River street','district','cobbles']]});
 entry('first-game','1895-05-17','raoul claire','Raoul carves a knight from the leftover pearwood.',{
  make:[['knight','Pearwood knight','raoul','carved']]},['open']);
 entry('daughter','1905-04-02','claire agnes','Agnès grows up above the ovens.',{link:['mother','daughter']},['open']);
 entry('launch','1911-05-18','raoul agnes','Agnès gives the new launch the bakery’s name.',{
  link:['father','daughter'],make:[['hirondelle','Hirondelle','raoul','active']]},['daughter']);
 entry('apron','1928-04-20','claire agnes','Agnès takes the morning shift. The window gains a striped awning.',{
  give:[['cafe','agnes','striped awning'],['swallow','agnes','painted']]},['open','daughter']);
 entry('legacy','1931-09-29','raoul agnes','The launch and the pearwood knight go to Agnès.',{give:[['hirondelle','agnes'],['knight','agnes','inlaid']]},['launch','first-game']);
 entry('delays','1938-06-07','agnes isaac','A late ferry makes time for their first match.',{link:['friends']},['legacy']);
 entry('wall','1945-04-05','agnes','The timber walk gives way to stone.',{give:[['pier','district','stone'],['avenue','district','paved']]},['open']);
 entry('lessons','1959-04-03','leon remi agnes','Two school friends learn to lose with grace.',{link:['friends'],give:[['knight','leon','inlaid']]},['delays']);
 entry('lesson-a','1959-04-04','agnes leon','Agnès teaches Léon the fork.',{link:['teacher','pupil']},['lessons']);
 entry('lesson-b','1959-04-05','agnes remi','Rémi learns to study his friend’s next move.',{link:['teacher','pupil']},['lessons']);
 entry('repaint','1971-06-10','leon agnes','Léon repaints the swallow and keeps the original outline.',{give:[['swallow','agnes','gilded'],['cafe','agnes','terrace']]},['lessons','apron']);
 entry('welcome','1971-09-17','leon remi agnes','Léon paints a swallow on each lamp. Rémi wires them from the landing to their chess table.',{
   make:[['lanterns','Swallow lights','district','painted glass']]},['wall','lessons','repaint']);
 entry('june-born','1973-01-31','leon june','June learns to trace letters in flour.',{link:['father','daughter']},['lessons']);
 entry('restore-house','1994-03-02','agnes june','June reopens the bakery as a café and saves the old sign.',{link:['mentor','successor'],give:[['cafe','june','coffeehouse'],['swallow','june','gilded'],['hirondelle','remi']]},['repaint','june-born']);
 entry('workshop','2000-06-12','remi','The launch returns to the water after a winter in the shed.',{give:[['hirondelle','remi','restored']]},['restore-house']);
 entry('mina-born','2000-03-01','june mina','Mina grows up at a table by the window.',{link:['mother','daughter']},['restore-house']);
 entry('pupil','2017-06-18','remi noe','Noé becomes Rémi’s apprentice and mends an old deck seam.',{link:['mentor','apprentice']},['workshop']);
 entry('meet','2021-09-17','noe mina','A spare chair, two cups and an unexpectedly long conversation.',{
   link:['friends'],make:[['sketch','Swallow in the margin','mina','pencil']]},['mina-born','pupil']);
 entry('maple','2022-05-19','noe mina','They plant a maple opposite the café.',{
   link:['partners'],make:[['maple','Silver maple','district','growing']]},['meet']);
 entry('launch-transfer','2024-05-02','remi noe','Rémi trusts the restored boat to Noé.',{give:[['hirondelle','noe']]},['pupil']);
 entry('ring','2026-08-09','noe','Noé has a small swallow engraved inside the band.',{make:[['ring','Engraved ring','noe','boxed']]},['maple']);
 entry('answer','2026-09-17','noe mina','The first nod beneath the maple.',{link:['engaged'],give:[['ring','mina','accepted']]},['ring','meet'],15.36);
 entry('fitted','2026-09-17','noe mina','Mina slips the ring on. She turns the swallow towards the water.',{give:[['ring','mina','worn']]},['answer'],19.575);
 entry('vows','2027-06-12','noe mina','They share their wedding cake with the whole quay.',{link:['married']},['fitted']);
 entry('lessons-afloat','2028-05-02','noe','The old boat starts taking apprentices out.',{give:[['hirondelle','noe','training']]},['launch-transfer']);
 entry('lou-born','2028-08-02','mina lou','Lou arrives before the morning bread.',{link:['mother','child']},['vows']);
 entry('parent-a','2028-08-02','noe lou','Noé makes a cradle from a spare thwart.',{link:['father','child']},['lou-born']);
 entry('empty','2031-03-12','leon','Léon sets the board for two and plays Rémi’s opening.',{give:[['knight','leon','polished']]},['lessons']);
 entry('jules-born','2032-04-25','mina jules','Jules is born in blossom season.',{link:['mother','child']},['vows']);
 entry('parent-b','2032-04-25','noe jules','A second name on the cradle.',{link:['father','child']},['jules-born']);
 entry('teach','2033-04-28','leon aya','Aya asks why a horse can jump. The chair is occupied again.',{link:['teacher','pupil']},['empty']);
 entry('handmade','2037-12-18','leon aya','The knight still has the notch where a thumb should rest.',{give:[['knight','aya','inlaid']]},['teach']);
 entry('studio','2041-06-28','june mina','The upstairs becomes a drawing studio. Coffee is still served below.',{
   give:[['cafe','mina','print studio'],['swallow','mina','restored']]},['restore-house','meet']);
 entry('lesson-c','2045-07-13','aya jules','A game after closing time.',{link:['teacher','pupil']},['handmade','jules-born']);
 entry('mooring','2053-03-10','lou noe','Lou preserves the original launch in a glass boat shed.',{give:[['hirondelle','district','exhibit']]},['lessons-afloat','lou-born']);
 entry('sol-born','2058-05-13','lou sol','Sol inherits the family fascination with river maps.',{link:['parent','child']},['lou-born']);
 entry('garden','2064-04-19','jules mina','The family saves a seat by the maple.',{make:[['bench','Window bench','district','cedar']],give:[['pier','district','garden walk']]},['maple','jules-born']);
 entry('return','2071-09-17','mina noe','Fifty years after their first coffee, their hands still meet the same way.',{},['garden','vows']);
 entry('last-ride','2081-06-17','noe mina','They mark a last summer passage in the old logbook.',{give:[['sketch','mina','framed']]},['return']);
 entry('flowers','2082-05-07','mina','Fresh yellow flowers by the bench.',{make:[['flowers','Marigolds','mina','blooming']]},['last-ride']);
 entry('reading-room','2087-07-19','mina sol','Sol opens a reading room in the café.',{
   give:[['cafe','sol','reading room'],['swallow','sol','restored'],['ring','sol','kept'],['sketch','sol','framed']]},['studio','sol-born','last-ride']);
 entry('inherit','2102-05-21','aya paz','A new teacher takes the set to the square.',{link:['teacher','pupil'],give:[['knight','paz']]},['handmade']);
 entry('great-child','2118-03-04','paz eli','Éli grows up in the loft.',{link:['parent','child']},['inherit']);
 entry('paz-born','2088-06-16','sol paz','A first ferry ride for Paz.',{link:['parent','child']},['sol-born']);
 entry('river-rise','2120-05-01','paz','The walkway is raised. The old paving stones edge the plant beds.',{
   give:[['pier','district','raised walk'],['avenue','district','quiet stone']]},['garden']);
 entry('reopen','2140-05-03','sol eli','Éli uses the drawing on the first menu. A marigold goes on every table.',{
   give:[['cafe','eli','garden bakery'],['swallow','eli','heritage'],['ring','eli','kept'],['sketch','eli','menu']]},['reading-room','great-child']);
 entry('next','2149-06-15','paz tom','Another pair of hands reach across the board.',{link:['teacher','pupil']},['inherit']);
 events.sort(cmp);
 const fitted=events.find(e=>e.id==='fitted'),leadIn=11.4;
 const byId=new Map(bios.map(row=>[row[0],row]));
 function present(id,d){const b=byId.get(id);return !!b&&b[2]<=d&&(!b[3]||d<b[3])}
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function validate(ledger=events){
  const past=new Set(),things=new Set();
  let last=null;
  check(byId.size===bios.length,'Duplicate character.');
  for(const [id,,born,died] of bios)check(!died||born<died,'Invalid lifetime '+id);
  for(const e of ledger){
   check(!past.has(e.id)&&(!last||cmp(e,last)>=0)&&date(e.date)===e.date&&Number.isFinite(e.at)&&e.at>=0,'Invalid event order or duplicate '+e.id);
   check(e.requires.every(k=>past.has(k)),'Missing cause for '+e.id);
   check(new Set(e.who).size===e.who.length&&e.who.every(id=>present(id,e.date)),'Invalid participant for '+e.id);
   const {link,make=[],give=[]}=e.changes;
   if(link)check(e.who.length>1&&link.length>0&&link.length<3,'Unpaired relationship.');
   for(const [id,,owner] of make){
    check(!things.has(id)&&!byId.has(id)&&(!owner||owner==='district'||present(owner,e.date)),'Duplicate or impossible object '+id);
    things.add(id)
   }
   for(const [id,who] of give)check(things.has(id)&&(who==='district'||present(who,e.date)),'Transfer before creation or invalid owner '+id);
   past.add(e.id);last=e
  }
  return true
 }
 validate();
 const complete=(e,d,t)=>e.date<d||e.date===d&&e.at<=t;
 function weather(d,t){
  const season=seasons[+d.slice(5,7)-1],cold=season==='winter';
  const shift=(yearOf(d)*7+Number(d.slice(5,7))*13+Number(d.slice(8))*3)%29;
  const wave=Math.sin(t/173+shift)*.1;
  const k=(t+shift)%762;
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
  const shower=ease((k-187)/47)*(1-ease((k-297)/76));
  const fog=ease((k-400)/77)*(1-ease((k-509)/80));
  const wind=.28+wave+.083*Math.sin(t*.203)+.47*shower;
  const sun=(.82+.128*Math.cos(2*Math.PI*k/762)-.6*shower-.235*fog)*(cold?.72:1);
  return {season,wind,rain:cold?0:shower,snow:cold?.26+.74*shower:0,fog:.015+.58*fog,sun,
   label:cold?'Snow':shower>.1?'Shower':fog>.12?'River mist':sun>.76?'Clear':'Hazy'}
 }
 // The ledger is evaluated at boundaries, never once for every intervening
 // day. Birth, job and death information from the future stay out of a snapshot.
 function history(value,elapsed=0,actions=[]){
  const d=date(value),year=yearOf(d),people={},objects={},happened=[];
  check(Number.isFinite(elapsed)&&elapsed>=0,'Invalid seconds.');
  for(const [id,name,born,died,job,character,colour,home,place] of bios){
   if(born>d)continue;
   const active=present(id,d),years=age(born,active?d:died);
   people[id]={id,name,born,active,age:years,...active?{}:{died},job:years<6?'at home':years<17?'student':years>=72?'retired '+job:job,
    character,home,place,appearance:{colour,stage:years<7?'little':years<18?'student':years<42?'adult':years<64?'mature':'elder',
     grey:Math.min(1,Math.max(0,(years-41)/36)),scale:Math.min(1,.475+.032*years)},
    connections:{},memories:[],possessions:[],
    routine:years<17?['home','class','square','home']:['home',place,'cafe',place,'quay','home'],mood:active?'at ease':'remembered'}
  }
  for(const e of events){
   if(!complete(e,d,elapsed))break;
   const {link,make=[],give=[]}=e.changes;
   for(const id of e.who)people[id].memories.push(e.id);
   if(link){
    const [a,b]=e.who;
    people[a].connections[b]=link[0];people[b].connections[a]=link[1]||link[0]
   }
   for(const [id,name,owner,state] of make)objects[id]={id,name,born:e.date,owner,state,changed:[e.id]};
   for(const [id,who,state] of give){
    const item=objects[id];item.owner=who;
    if(state)item.state=state;
    item.changed.push(e.id)
   }
   happened.push(e.id)
  }
  // A separate layer holds actions the observer actually chose. The same
  // action cannot be stacked. A new branch never mutates the canonical data.
  for(const action of actions)if(complete(action,d,elapsed)){
   if(action.kind==='plant'){
    objects.linden={id:'linden',born:action.date,name:'Linden',owner:'district',state:'growing',changed:['plant']}
   }else if(action.kind==='repair'&&objects.swallow){
    objects.swallow.restored=action.date;objects.swallow.changed.push('repair')
   }else if(action.kind==='donate'&&objects.bench){
    objects.bench.plaque=action.date;objects.bench.changed.push('donate')
   }
  }
  for(const x of Object.values(objects)){
   x.age=age(x.born,d);
   if(x.owner!=='district'&&!people[x.owner]?.active)x.owner='district';
   if(people[x.owner])people[x.owner].possessions.push(x.id)
  }
  const boat=objects.hirondelle||null;
  const has=k=>happened.includes(k),live=(...ids)=>ids.filter(id=>people[id]?.active);
  const chapter=!has('meet')?'roots':!has('maple')?'encounter':d<'2026-09-17'?'courtship':!has('vows')?'promise':
   !has('lou-born')?'newlyweds':year<2054?'family':!has('garden')?'garden':people.noe.active?'bench':people.mina.active?'flowers':'beyond';
  // The apprentice has the table to herself between her father's death
  // and the delayed ferry. A birth date alone never earns a seat.
  const founders=!has('open')?[]:people.raoul.active?live('raoul','claire'):live('agnes',...(has('delays')?['isaac']:[]));
  // From the first lesson Jules spends this hour at the chess table.
  // Keep the family links, but never draw the same child in two places.
  const pair=chapter==='roots'?(has('restore-house')?live('june'):founders):
   chapter==='beyond'?live(...(has('reopen')?['eli']:['sol','paz'])):chapter==='family'?
    live('noe','mina','lou',...(has('lesson-c')?[]:['jules'])):live('noe','mina');
  const game=!has('lessons')?'founders':year<1970?'students':year<2010?'adults':!has('empty')?'friends':
   !has('teach')?'solo':people.leon.active?'apprentice':'heir';
  const chess=!objects.knight?[]:game==='founders'?founders.slice():
   game==='students'?live('leon','remi','agnes'):game==='apprentice'?live('leon','aya'):game==='heir'?
   (has('inherit')?live('paz',...(has('next')?['tom']:[])):live('aya',...(has('lesson-c')?['jules']:[]))):live('leon','remi');
  if(has('answer')&&people.mina.active)people.mina.mood=chapter==='flowers'?'reflective':'fond';
  if(chapter==='promise'&&!has('answer'))people.noe.mood='expectant';
  if(game==='solo')people.leon.mood='reminiscing';
  if(game==='apprentice')people.leon.mood='encouraged';
  const scene=chapter==='encounter'||chapter==='beyond'?0:['family','courtship','newlyweds','garden'].includes(chapter)?3:chapter==='roots'?(objects.knight?1:0):2;
  return {date:d,year,era:era(year),people,objects,boat,happened,chapter,pair,chess,game,scene,elapsed}
 }
 const arc=(n,start,duration)=>Math.min(1,Math.max(0,(n-start)/duration));
 // The daily schedule has no dependence on the player's distance. These
 // are opportunities to notice activity, never an interruption or mission.
 const schedule=[
  [0,41,'opening','cafe','raise the awning'],
  [7,28,'salute','pier','wave to the approaching launch'],
  [28,14,'arrival','pier','trade a parcel'],
  [43,57,'break','cafe','share two pastries'],
  [102,58,'rehearsal','square','practice a new tune'],
  [164,27,'wind','garden','follow the leaves'],
  [226,84,'shelter','cafe','wait beneath the awning'],
  [346,51,'clearing','garden','walk the dog'],
  [408,80,'homecoming','pier','watch the ferry'],
  [531,63,'supper','cafe','meet after the last shift'],
  [605,56,'night-lights','square','test the lamps'],
  [684,65,'closing','pier','return to the house']
 ];
 function living(base,elapsed){
  const sky=weather(base.date,elapsed),cycle=Math.floor(elapsed/762),u=elapsed-762*cycle;
  const launch=base.boat&&base.boat.state!=='exhibit'&&sky.season!=='winter';
  const action=[];
  for(const [a,b,key,at,description] of schedule){
   if(u<a||u>=a+b||at==='pier'&&!base.objects.pier||at==='cafe'&&!base.objects.cafe)continue;
   if(key==='salute'&&!launch||key==='night-lights'&&!base.objects.lanterns||
      key==='shelter'&&sky.rain+sky.snow<=.24)continue;
   let verb=description;
   if(key==='arrival'&&!launch)verb='watch the river from the landing';
   if(at==='cafe'&&!base.happened.includes('apron')){
    if(key==='opening')verb='unlock the bakery';
    if(key==='shelter')verb='shelter in the bakery'
   }
   action.push({id:cycle+'-'+key,key,at,verb,elapsed:u-a,duration:b,progress:arc(u,a,b)})
  }
  const chapter=base.chapter;
  const answer=base.date===fitted.date?elapsed-leadIn:chapter==='promise'?17+elapsed:-1;
  const familiar=base.objects.cafe?.owner;
  const host=base.people[familiar]?.active?familiar:null;
  const sceneTime={proposal:answer,cafe:elapsed,chess:elapsed,boats:elapsed};
  const time=Math.floor(elapsed/10)+17*60+45;
  return {...base,season:sky.season,weather:sky,elapsed,action,host,sceneTime,
   dayTime:pad(Math.floor(time/60)%24)+':'+pad(time%60),
   role:chapter==='promise'?(answer<0?'waiting':answer<1.54?'lowering':answer<3.96?'asking':answer<9?'answer':'together'):chapter}
 }
 function explain(id,value,at=0,actions=[]){
  const b=history(value,at,actions),subject=b.people[id]||b.objects[id];
  if(!subject)return {date:b.date,id,absent:true,events:[]};
  const ids=subject.memories||subject.changed;
  const rows=events.filter(e=>ids.includes(e.id)).map(e=>({id:e.id,date:e.date,seconds:e.at,note:e.note,requires:[...e.requires]}));
  for(const a of actions)if(ids.includes(a.kind)&&complete(a,b.date,at))rows.push({id:a.kind,date:a.date,seconds:a.at,note:'Player choice',requires:[]});
  rows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.seconds-b.seconds);
  return {id,date:b.date,subject,events:rows}
 }
 // A portrait may hold the actors while weather and world time move on.
 // A replay can start on a later day. Only the ring and the pair's shared
 // event use this performance clock. Its last change is the fitting.
 function proposalMoment(h,actionTime){
  const at=Math.min(Math.ceil(fitted.at*60),Math.round((leadIn+actionTime)*60))/60;
  return {date:fitted.date,at,preview:h.date===fitted.date&&at>h.elapsed}
 }
 // Only use the history visible at exposure. Turning a print over must
 // neither advance a visit nor import knowledge from the current branch.
 function inscription(h,f){
  const people=f.people.map(id=>h.people[id]).filter(p=>p?.active);
  const things=f.props.map(id=>h.objects[id]).filter(Boolean);
  const peopleIn=people.map(p=>p.id);
  const visible=new Set(h.happened);
  const meansSomething=e=>e.who.length>=2&&e.who.filter(x=>peopleIn.includes(x)).length>=2;
  const past=events.filter(e=>visible.has(e.id));
  const photograph=people.length>1&&past.findLast(meansSomething)
   ||people.length&&past.findLast(e=>e.who.some(x=>peopleIn.includes(x)))
   ||past.findLast(e=>things.some(o=>o.changed.includes(e.id)));
  const tags=things.map(o=>{
   const owner=h.people[o.owner];
   const note=o.plaque?'inscribed':o.restored?'repainted':o.state;
   return {id:o.id,name:o.name,detail:note,owner:owner?.active?owner.name:''}
  });
  const names=people.map(({name,id,age,job})=>({name,id,age,job}));
  return {date:h.date,time:h.dayTime,weather:h.weather.label,people:names,objects:tags,
   event:photograph?{id:photograph.id,date:photograph.date,note:photograph.note}:null}
 }
 const validTick=n=>Number.isSafeInteger(n)&&n>=0&&n<=60*3600*24*365*12;
 const timelineKey=(line,d)=>line+'/'+d;
 const kinds=['plant','repair','donate'];
 function sketchView(v,d){
  return v.sketch===undefined||v.sketch===false||v.sketch===true&&v.site===0&&d>='2021-09-17'
 }
 // Saved tripod coordinates are road-grid metres, before the district
 // warp. Arcade.offRoad also checks the actual network when opening.
 function isPin(p){
  if(!p||typeof p!=='object'||Array.isArray(p))return false;
  const inRange=(k,min,max)=>Number.isFinite(p[k])&&p[k]>=min&&p[k]<=max;
  const lane=x=>Math.abs(x-108*Math.round(x/108));
  return inRange('x',-332.751,332.751)&&inRange('z',-332.751,332.751)&&Math.min(lane(p.x),lane(p.z))<=8.751&&
   inRange('yaw',-Math.PI,Math.PI)&&inRange('bearing',-180,180)&&inRange('tilt',-28,25)&&inRange('height',.65,6)&&
   inRange('mm',20,94)&&['car','street','quay'].includes(p.stand)&&(p.stand!=='quay'||p.x>315&&p.x<333&&Math.abs(p.z)<=319)
 }
 function panSetting(v){
  return Number.isFinite(v.scroll)&&Math.abs(v.scroll)<=4&&
   (v.fixedPan===undefined||v.fixedPan===true&&v.site===3&&!v.follow)
 }
 function validView(v,d){
  return v&&(v.tripod===undefined||v.site===-1&&isPin(v.tripod))&&sketchView(v,d)&&Number.isInteger(v.site)&&v.site>=-1&&v.site<=3&&typeof v.near==='boolean'&&typeof v.follow==='boolean'&&
   panSetting(v)&&Number.isInteger(v.craft)&&v.craft>=0&&v.craft<4&&
   Number.isFinite(v.track)&&Math.abs(v.track)<=100000
 }
 function validateBook(b){
  if(b&&b.view!==undefined)check(validView(b.view,b.date),'Invalid observation view.');
  check(b&&b.schema===schema&&b.version===version&&validTick(b.journey)&&date(b.date)===b.date,'Unsupported history.');
  check(Array.isArray(b.lines)&&b.lines.length>0&&b.lines.length<=65&&b.lines[0].id==='original'&&b.lines[0].parent===null,'Original timeline unavailable.');
  const names=new Map();
  for(const [i,line] of b.lines.entries()){
   check(line.id===(i?'path-'+i:'original')&&(!i||names.has(line.parent))&&Array.isArray(line.actions)&&line.actions.length<=3,'Invalid branch.');
   if(!i)check(!line.actions.length,'The original must remain unchanged.');
   const last=names.get(line.parent);
   if(last)check(line.actions.length===last.actions.length+1&&last.actions.every((a,j)=>JSON.stringify(a)===JSON.stringify(line.actions[j])),'An inherited event changed.');
   let seen=new Set();
   for(const a of line.actions){
    check(kinds.includes(a.kind)&&date(a.date)===a.date&&Number.isFinite(a.at)&&a.at>=0&&a.at<=b.journey/60+.01&&!seen.has(a.kind),'Invalid consequence.');
    const h=history(a.date,a.at);
    check(a.kind==='plant'||a.kind==='repair'&&h.objects.swallow||a.kind==='donate'&&h.objects.bench,'Object not present on action date.');
    seen.add(a.kind)
   }
   names.set(line.id,line)
  }
  check(names.has(b.active)&&b.clocks&&typeof b.clocks==='object'&&!Array.isArray(b.clocks)&&Object.keys(b.clocks).length<=4096,'Invalid active history.');
  for(const [k,n] of Object.entries(b.clocks)){
   const [line,d]=k.split('/');
   check(names.has(line)&&timelineKey(line,date(d))===k&&validTick(n)&&n<=b.journey,'Invalid time checkpoint.')
  }
  if(b.scatters!==undefined){
   check(b.scatters&&typeof b.scatters==='object'&&!Array.isArray(b.scatters),'Invalid flock history.');
   for(const [day,visits] of Object.entries(b.scatters)){
    check(own(b.clocks,day)&&visits&&typeof visits==='object'&&!Array.isArray(visits),'Unknown flock visit.');
    for(const [site,event] of Object.entries(visits)){
     check((site==='0'||site==='1')&&event&&validTick(event.at)&&event.at<=b.clocks[day]&&
      Number.isInteger(event.air)&&event.air>=0&&event.air<=31&&(site!=='0'||!(event.air&14)),'Invalid flock departure.')
    }
   }
  }
  check(Array.isArray(b.observations)&&b.observations.length<=2048,'Invalid observations.');
  for(const e of b.observations){
   check(names.has(e.line)&&date(e.date)===e.date&&validTick(e.tick)&&e.tick<=e.when&&e.when<=b.journey&&validTick(e.when)&&Number.isInteger(e.site)&&e.site>=0&&e.site<=3,'Invalid visit.')
  }
  check(new Set(b.observations.map(o=>o.line+'/'+o.date+'/'+o.site)).size===b.observations.length,'Duplicate visit.');
  for(const l of b.lines)for(const a of l.actions){
   check((b.clocks[timelineKey(l.id,a.date)]||0)>=Math.round(a.at*60),'Action precedes visit.')
  }
  check(Array.isArray(b.frames)&&b.frames.length<=96,'Invalid album.');
  for(const f of b.frames){
   check(names.has(f.line)&&date(f.date)===f.date&&validTick(f.tick)&&validTick(f.when)&&f.tick<=f.when&&f.when<=b.journey&&
    Number.isInteger(f.site)&&(f.site===-1?isPin(f.tripod)&&!f.lens:f.site>=0&&f.site<=3&&f.tripod===undefined)&&typeof f.near==='boolean'&&typeof f.follow==='boolean'&&panSetting(f)&&
    Number.isFinite(f.actionTime)&&f.actionTime>=0&&f.actionTime<1e10&&Array.isArray(f.people)&&Array.isArray(f.props),'Invalid image metadata.');
   check(f.tick<=(b.clocks[timelineKey(f.line,f.date)]||0),'Memory from an unvisited time.');
   check(f.held===undefined||typeof f.held==='boolean','Invalid portrait.');
   const s=history(f.date,f.tick/60,names.get(f.line).actions);
   check(f.people.every(id=>own(s.people,id)&&s.people[id].active)&&f.props.every(id=>own(s.objects,id)),'Unknown subject.');
   check(new Set(f.people).size===f.people.length&&new Set(f.props).size===f.props.length,'Duplicated subject.');
   if(f.picture!==undefined){
    check(typeof f.picture==='string'&&f.picture.length<=150000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(f.picture),'Invalid memory image.');
    check(Number.isFinite(f.ratio)&&f.ratio>0&&f.ratio<40&&Number.isInteger(f.craft)&&f.craft>=0&&f.craft<4&&Number.isFinite(f.track)&&Math.abs(f.track)<=100000,'Invalid camera.');
   }
   check(sketchView(f,f.date)&&(!f.sketch||!f.lens&&!f.people.length&&f.props.length===1&&f.props[0]==='sketch'&&s.objects.sketch),'Invalid keepsake.');
   if(f.craft!==undefined)check(Number.isInteger(f.craft)&&f.craft>=0&&f.craft<4,'Invalid craft.');
   if(f.track!==undefined)check(Number.isFinite(f.track)&&Math.abs(f.track)<=100000,'Invalid tracking offset.');
   if(f.lens!==undefined&&f.lens!==null)for(const k of ['x','y','width','dolly','pan','rise']){
    check(Number.isFinite(f.lens[k])&&Math.abs(f.lens[k])<6&&(k!=='width'||f.lens[k]>0),'Invalid frame.')
   }
  }
  return true
 }
 function create(value=2026,recovered){
  let data=recovered?clone(recovered):{schema,version,date:date(value),journey:0,active:'original',
   lines:[{id:'original',parent:null,actions:[]}],clocks:{},observations:[],frames:[]};
  validateBook(data);
  const line=id=>data.lines.find(l=>l.id===(id||data.active));
  const key=()=>timelineKey(data.active,data.date);
  const now=()=>data.clocks[key()]||0;
  let fraction=0,cache=null,threshold=0;
  function scatter(site,air){
   check((site===0||site===1)&&Number.isInteger(air)&&air>=0&&air<=31&&(!air||site!==0||!(air&14)),'Invalid flock departure.');
   const k=key(),at=now();
   const prev=data.scatters?.[k]?.[site];
   if(prev&&at-prev.at<440)return false;
   check(own(data.clocks,k)||Object.keys(data.clocks).length<4096,'Calendar full.');
   data.clocks[k]=at;
   const today=(data.scatters??={})[k]??={};
   today[site]=Object.freeze({at,air});return true
  }
  function read(){
   const t=now()/60;
   if(!cache||t>=threshold){
    const actions=line().actions;
    cache=sealed(history(data.date,t,actions));
    threshold=Infinity;
    for(const e of [...events,...actions])if(e.date===data.date&&e.at>t)threshold=Math.min(threshold,e.at)
   }
   const h={...living(cache,t),line:data.active,journey:data.journey/60};
   const f=data.scatters?.[key()];
   if(f)h.flock={...f};
   return h
  }
  function advance(seconds){
   check(Number.isFinite(seconds)&&seconds>=0,'Time must run forward within a visit.');
   const q=fraction+seconds*60,n=Math.floor(q+1e-8),j=data.journey+n;
   check(validTick(j),'Time limit for this book reached.');
   if(n){
    const k=key();
    check(own(data.clocks,k)||Object.keys(data.clocks).length<4096,'Calendar full. Keep an archive before continuing.');
    data.clocks[k]=now()+n;data.journey=j
   }
   fraction=q-n;
   return read()
  }
  function roomFor(d,id=data.active){
   return own(data.clocks,timelineKey(id,date(d)))||Object.keys(data.clocks).length<4096
  }
  function travel(d,id=data.active){
   check(typeof id==='string'&&id.length>0&&!!line(id),'Unknown timeline.');
   const next=date(d);
   check(roomFor(next,id),'Calendar full. Choose a previously visited date.');
   if(data.date!==next||data.active!==id)delete data.view;
   data.date=next;data.active=id;cache=null;fraction=0;return read()
  }
  function act(kind){
   const parent=line(),h=read();
   check(kinds.includes(kind)&&!parent.actions.some(a=>a.kind===kind),'Already present on this path.');
   check(kind==='plant'||kind==='repair'&&h.objects.swallow||kind==='donate'&&h.objects.bench,'No such object here.');
   check(data.lines.length<65,'Keep a copy of the current histories before adding more.');
   const a={kind,date:data.date,at:h.elapsed};
   const duplicate=data.lines.find(l=>l.parent===parent.id&&JSON.stringify(l.actions.at(-1))===JSON.stringify(a));
   if(duplicate)return travel(data.date,duplicate.id);
   const id='path-'+data.lines.length,carry=Object.entries(data.clocks).filter(([k])=>k.startsWith(parent.id+'/'));
   // A paused first visit may not have advanced even one tick. Reserve
   // both sides of that day before mutating either branch.
   const missing=!own(data.clocks,key());
   check(Object.keys(data.clocks).length+carry.length+(missing?2:0)<=4096,'Too many recorded days. Your path is unchanged.');
   if(missing){data.clocks[key()]=0;carry.push([key(),0])}
   for(const [k,v] of carry){
    const dst=timelineKey(id,k.split('/')[1]);
    data.clocks[dst]=v;
    if(data.scatters?.[k])data.scatters[dst]=clone(data.scatters[k])
   }
   data.lines.push({parent:parent.id,id,actions:parent.actions.concat(a)});
   return travel(data.date,id)
  }
  function visit(site){
   check(Number.isInteger(site)&&site>=0&&site<=3,'Unknown location.');
   if(!data.observations.some(e=>e.date===data.date&&e.line===data.active&&e.site===site)){
    check(data.observations.length<2048,'No space left for new visits.');
    data.observations.push({site,tick:now(),when:data.journey,date:data.date,line:data.active})
   }
  }
  function rememberView(v){
   check(validView(v,data.date),'Invalid observation view.');
   data.view=clone(v)
  }
  function remember(frame){
   check(data.frames.length<96,'The album is full. Export your history to keep it.');
   const snap=read();
   const row={...frame,date:data.date,line:data.active,tick:now(),when:data.journey,weather:snap.weather.label};
   const trial={...data,frames:[...data.frames,row]};validateBook(trial);
   check(JSON.stringify(trial).length<4194304,'The album is full. Your existing memories are safe.');
   data.frames.push(clone(row));return data.frames.length-1
  }
  function inspect(id,d=data.date){
   const tick=data.clocks[timelineKey(data.active,date(d))]||0;
   return explain(id,d,tick/60,line().actions)
  }
  function snapshot(d,t,branch=data.active){
   const row=line(branch);check(row&&row.id===branch,'Missing timeline.');
   return {...living(history(date(d),t,row.actions),t),line:branch}
  }
  function back(index){
   check(Number.isInteger(index)&&index>=0&&index<data.frames.length,'Choose a photograph from this album.');
   const frame=data.frames[index];
   const h=snapshot(frame.date,frame.tick/60,frame.line);
   if(frame.site===2&&h.chapter==='promise'&&(frame.held||frame.recall)){
    const moment=proposalMoment(h,frame.actionTime);
    if(frame.recall&&moment.preview){
     // Older albums may have saved a preview before its real occurrence.
     const note=inscription(h,{...frame,props:frame.props.filter(k=>k!=='ring')});
     return {...note,event:null,preview:true}
    }
    if(moment.preview)return inscription(h,frame);
    const stage=snapshot(moment.date,moment.at,frame.line);
    return inscription({...h,objects:{...h.objects,ring:stage.objects.ring},happened:stage.happened},frame)
   }
   return inscription(h,frame)
  }
  function serialize(){
   validateBook(data);
   const raw=JSON.stringify(data);
   check(raw.length<4194304,'History exceeds safe local size.');
   return JSON.stringify({format:schema,check:sum(raw),book:data})
  }
  return {read,advance,roomFor,travel,act,visit,scatter,remember,rememberView,inspect,snapshot,back,serialize,
   get view(){return data.view?clone(data.view):null},exportData:()=>clone(data)}
 }
 function sum(s){
  let h=2166136261;
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
  return (h>>>0).toString(16)
 }
 function restore(raw){
  check(typeof raw==='string'&&raw.length<=4400000,'Read a local history under 4.4 MB.');
  const p=JSON.parse(raw);
  check(p?.format===schema&&p.book&&p.check===sum(JSON.stringify(p.book)),'Damaged or unrelated file. Your open history is unchanged.');
  return create(undefined,p.book)
 }
 return {date,guide,age,era,history,weather,living,explain,create,restore,validate,validateBook,isPin,proposalMoment,ledger:()=>clone(events),version,schema}
})();
if(typeof module==='object'&&module.exports&&typeof document==='undefined')module.exports=Almanac;
