'use strict'
;(async()=>{
const $=id=>document.getElementById(id),E=VoltEngine,L=Legend,cv=$('screen'),gl=$('gl'),side=$('panel'),bar=$('bar'),nav=$('nav')
const sources=['../../assets/legend/home.png','../../assets/legend/lands.png','../../assets/legend/raids.png','../../assets/lanternwatch/combat.png']
const images={}
await Promise.all(sources.map((url,i)=>new Promise((yes,no)=>{let im=new Image();im.onload=yes;im.onerror=no;im.src=url;images[['home','lands','raids','combat'][i]]=im})))
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const paint=makeStage(cv,images,E,L,LanternSheet,battleRenderer,canvas)
let post=null
try{post=legendLight(gl,cv)}catch{}
const key='volt.livinglegend.v1'
let s=L.fresh(),memory=true
try{s=L.clean(JSON.parse(localStorage.getItem(key)||'null'))}catch{memory=false}
let desktop=await window.haven?.profile()
if(!s.first){s.first=Date.now();s.shards=12;s.food=3;if(desktop)Object.assign(s,L.visitor(desktop));L.note(s,'The lantern lit up for '+s.tag+'.')}
const prefs={page:'Home',zone:0,act:-1,ally:0,event:-1,enemy:0,stunt:0,quiet:!!desktop?.quiet||matchMedia('(prefers-reduced-motion: reduce)').matches,rate:1,back:0,auto:true,pose:'wing_display',race:null}
const u=prefs
let nextWave=70,clock=0,elapsed=0,prev=0,paused=false,audio=null,sound=false,beat=-1,nextIdle=11,stopped=false,lastSummary=0,acc=0,resetAct=0,replay,lastReplay,rerun,entry,chosen=0,selectedItem=0,screenPic=0,editing=false
try{lastReplay=L.recording(JSON.parse(localStorage.getItem(key+'.replay')))}catch{}
const pages=['Home','Sanctuary','Atelier','Raid','Guardians','Shadow','Festival','Playground','Race','Journal']
const names=['Lantern Haven','Sanctuary','Ascension','Calamities','Guardians','The Shadow','World events','Playground','Sky sprint','Journal']
function msg(t){$('message').textContent=t}
function tone(hz,d=.16,vol=.052,kind='sine'){
 if(!audio||!sound||paused||document.hidden)return
 let o=audio.createOscillator(),g=audio.createGain();o.frequency.value=hz;o.type=kind
 let a=audio.currentTime;g.gain.setValueAtTime(vol,a);g.gain.exponentialRampToValueAtTime(.0001,a+d);o.connect(g);g.connect(audio.destination);o.start();o.stop(a+d)
}
function save(){
 try{localStorage.setItem(key,JSON.stringify(s));memory=true}catch{memory=false}
 $('saved').textContent=memory?'Offline  /  Progress saved locally':'Session only  /  Storage unavailable'
 $('ledger').textContent='◆ '+s.shards+' shards     ·     '+s.food+' meals     ·     '+s.wins+' wins'
 $('bond').textContent='♥  Bond '+s.bond
}
function el(parent,type,text,cls=''){
 const e=document.createElement(type);e.textContent=text;e.className=cls;parent.append(e);return e
}
function btn(p,text,fn,cls='',disabled=false){
 let e=el(p,'button',text,cls);e.disabled=disabled;e.onclick=()=>{tone(494,.09,.023);fn()};return e
}
const grid=()=>el(side,'div','','set'),para=t=>el(side,'p',t),sub=t=>el(side,'small',t)
const b=(t,f,c='',d=false)=>btn(side,t,f,c,d),hot=(t,f,d=false)=>btn(bar,t,f,'hot',d)
function select(label,arr,n,fn){
 let h=el(side,'label',label),a=el(h,'select','');a.setAttribute('aria-label',label)
 arr.forEach((t,i)=>{let op=el(a,'option',t);op.value=i});a.value=n;a.onchange=()=>fn(+a.value);return a
}
function card(title,text){let c=el(side,'div','','card');el(c,'h3',title);el(c,'p',text);return c}
function group(arr,chosen,click){let p=grid();arr.forEach((t,i)=>btn(p,t,()=>click(i),i===chosen?'chosen':''))}
function act(i,t,a='happy',h=-1){
 L.gain(s,i,t);if(s.bond%3===0)s.shards++
 u.anim=a;u.act=h;resetAct=elapsed+4;nextIdle=elapsed+12
 if(s.bond===1||s.bond%4===0)snap()
 msg(t);save();menu()
}
function snap(p=s){s.album.unshift(L.visitor(p));s.album.length=Math.min(32,s.album.length)}
function go(p){
 if(u.battle&&!u.battle.outcome&&p!=='Raid')msg('Raid closed. Your rewards are safe.')
 else msg(({Home:'Tap Volt to say hello. Leave him alone to discover his hobbies.',Raid:'Choose a Calamity. Auto plays for you, or use keys 1–4.',Shadow:'Each chapter is a playable memory. The ending is your choice.',Atelier:'Preview every look here. Wardrobe changes stay in this adventure.'})[p]||'Choose an action to explore.')
 Object.assign(u,{siege:false,page:p,demoFinal:false,battle:null,final:false,act:-1,anim:null,event:p==='Festival'?0:-1,preview:null,special:false,guest:null,hideText:false,fusion:false,note:'',back:0,zoom:1.91})
 if(p==='Home')nextWave=elapsed+70+Math.random()*75
 if(p==='Atelier'){u.preview=L.visitor(s);chosen=Math.max(0,s.skin);selectedItem=Math.max(0,s.vest)}
 if(p==='Sanctuary')L.visit(s,u.zone)
 if(p==='Race')u.race={score:0,x:565,jump:0,over:false,ready:true}
 clock=0;resetAct=0;nextIdle=elapsed+12;paused=false;prev=0;side.scrollTop=0
 menu()
}
function visitZone(z){
 u.zone=z;u.act=-1;u.anim=null;L.visit(s,z);menu()
}
function zoneAction(){
 const z=u.zone
 if(z===9)return go('Raid')
 if(z===1){if(s.shards<3)return msg('Mine three crystals at Crystal Caverns.');let i=L.items.findIndex((_,i)=>!s.gear.includes(i));if(i<0)return msg('The forge collection is complete.');s.shards-=3;L.add(s.gear,i);s.vest=i;return act(6,'Forged '+L.items[i]+'.','treasure')}
 if(z===4){if(!s.shards)return msg('Mine a crystal first.');s.shards--;s.food+=3}
 if(z===5)s.shards+=3
 if(z===6){
 if(!s.plant){s.plant=Date.now()+15000;return act(7,'A moonseed will bloom in 15 seconds.','paw_tap',5)}
 if(s.plant>Date.now())return msg('Moonseed grows in '+Math.ceil((s.plant-Date.now())/1000)+' seconds.')
 s.plant=0;s.food+=4;return act(7,'Harvested four sweet moonfruit.','happy',5)
 }
 if(z===10){
 if(!s.trip){s.trip=Date.now()+30000;return act(4,'A scout leaves through the gate. Collect the report in 30 seconds.','takeoff')}
 if(s.trip>Date.now())return msg('Scout returns in '+Math.ceil((s.trip-Date.now())/1000)+' seconds.')
 s.shards+=6;s.trip=0;u.event=s.bond%12;L.add(s.eventLog,u.event);snap();return act(4,'Scout returned with six shards from '+L.events[u.event]+'.','treasure',2)
 }
 if(z===8)s.learned++
 if(z===7){u.event=(s.bond+3)%12;L.add(s.eventLog,u.event)}
 if(z===11)return go('Journal')
 act([7,6,5,1,0,4,7,5,1,3,4,7][z],['Napped under the lantern.','','Studied the twelve Calamities.','Practised a silat form.','Traded a crystal for three meals.','Unearthed three shards.','','Found '+L.events[u.event]+'.','Learned trick '+s.learned+'.'][z],['sleep','fire_puff','read','wing_display','eat','treasure','paw_tap','look_up','sparkle'][z])
}
function alarm(){
 go('Home')
 u.enemy=Math.floor(Math.random()*12);u.siege=true
 start()
 msg('A breach at the lantern! '+L.boss[u.enemy]+' has entered the sanctuary.')
}
function start(repeat=false){
 if(repeat&&!lastReplay)return
 let p=repeat?lastReplay:{n:u.enemy,form:s.form,ally:u.ally,weapon:(s.vest>=0?1:0)+(L.setBonus(s)>=0?1:0)+(s.friends[u.ally]>=5?1:0),look:L.visitor(s)}
 u.battle=L.scene(p.n,p.form,p.ally,repeat?false:u.siege||u.auto);u.battle.weapon=p.weapon;u.battle.look=p.look;u.battle.rerun=repeat;u.battle.siege=repeat?p.siege:u.siege
 entry=p;rerun=repeat;replay=0;stopped=false;paused=false;acc=0;clock=0
 msg(repeat?'Replay · no rewards':L.hints[p.n]);menu()
}
function finish(bat){
 stopped=true
 if(!rerun){
 lastReplay={...entry,version:1,siege:bat.siege,moves:bat.replay.slice()}
 try{localStorage.setItem(key+'.replay',JSON.stringify(lastReplay))}catch{}
 s.parries+=bat.perfect
 if(bat.outcome==='Victory'){
 s.wins++;s.levels[bat.n]++;s.shards+=5;L.add(s.seen,bat.n);L.add(s.gear,bat.n);s.friends[bat.ally]++
 L.gain(s,3,'Defeated '+L.boss[bat.n]+' with '+L.allies[bat.ally]+'.');snap()
 msg('Recovered '+L.loot[bat.n]+' and unlocked '+L.items[bat.n]+'.')
 }else msg('The lantern dimmed. No progress lost.')
 }else msg('Replay complete.')
 menu()
}
function cast(i){if(!paused&&!rerun&&L.act(u.battle,i)){tone([0,640,900,460,110][i],.3);return true}return false}
function exportFile(name,url){
 let a=document.createElement('a');a.download=name;a.href=url;document.body.append(a);a.click();a.remove()
}
function photo(){
 u.hideText=true;paint(s,u,clock);exportFile('Volt-'+Date.now()+'.png',cv.toDataURL());u.hideText=false;snap(u.preview||s);save();msg('Photo saved to your album. PNG export requested.')
}
function downloadLook(){let data={format:'volt-visitor-1',...L.visitor(u.preview||s),land:u.back,ally:u.ally};exportFile('Volt-visitor.json','data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(data)))}
async function loadLook(f){
 try{if(!f||f.size>4096)throw Error()
 let p=JSON.parse(await f.text());if(p.format!=='volt-visitor-1'||!Array.isArray(p.look)||p.look.length!==6||![p.form,p.dye,...p.look].every((n,i)=>Number.isInteger(n)&&n>=0&&n<=(i<2?7:8)))throw Error()
 u.guest=L.visitor(p);u.ally=L.bound(p.ally,3);u.back=L.bound(p.land,4);msg(u.guest.tag+' arrived for a visit.');menu()
 }catch{msg('Choose a valid Volt visitor JSON under 4 KB.')}}
async function restore(file){
 try{
 if(!file||file.size>100000)throw Error()
 const raw=JSON.parse(await file.text())
 if(raw.format!=='volt-legend-save-1'||!raw.save?.first||!Array.isArray(raw.save.look)||!Array.isArray(raw.save.mem))throw Error()
 let next=L.clean(raw.save)
 if(!confirm('Replace this Legend adventure with '+next.tag+' at bond '+next.bond+'? Your Windows companion stays unchanged.'))return
 s=next;lastReplay=L.recording(raw.recording)
 try{localStorage.setItem(key+'.replay',JSON.stringify(lastReplay))}catch{}
 go('Home');msg('Welcome back, '+s.tag+'.')
 }catch{msg('Select a Legend save file under 100 KB.')}
}
function nextChapter(){
 if(s.chapter<6){s.chapter++;clock=0;act(5,L.story[s.chapter][0],'curious')}
}
function choose(i){if(s.path!==-1)return;s.path=i;snap();act(7,L.endings[i],'love')}
function finale(){Object.assign(u,{battle:null,final:true});clock=0;paused=false;menu()}
function menu(){
 const scroll=side.scrollTop
 side.replaceChildren();bar.replaceChildren();nav.replaceChildren()
 pages.forEach((p,i)=>btn(nav,names[i]==='Lantern Haven'?'Home':names[i],()=>go(p),u.page===p?'chosen':''))
 let bat=u.battle
 $('quiet').textContent=u.quiet?'Less motion':'Full motion'
 $('pause').textContent=paused?'▶ Resume':'Ⅱ Pause'
 $('title').textContent=u.final?'For My Human':bat?L.boss[bat.n]:u.page==='Sanctuary'?L.zones[u.zone]:names[pages.indexOf(u.page)]
 $('over').textContent=u.final?'GENESIS   /   FINALE':bat?'CALAMITY   /   '+String(bat.n+1).padStart(2,'0'):u.page==='Home'?'SANCTUARY   /   FLOATING ISLES':u.page.toUpperCase()+'   /   VOLT STUDIO'
 save()
 if(u.final){
 sub('The promise of eternity');para('A twenty-second memory of your time together. Your saved looks and diary entries appear in the montage.')
 hot('Return home',()=>go('Home'));b('Restart finale',finale)
 }else if(bat){
 if(u.siege)hot('Return to sanctuary',()=>go('Home'))
 sub((rerun?'Replay':bat.auto?'Auto battle':'Manual')+'   /   '+L.allies[bat.ally])
 card(L.powers[bat.n],L.hints[bat.n])
 para('Guard within the final 0.245 seconds for a perfect return. Fusion costs 32 charge. Limit needs 100. Land Arc in the last 0.17 s to clash. Vary attacks for a combo.')
 if(bat.outcome){
 hot('Choose another raid',()=>go('Raid'));b('Replay fight',()=>start(true));b('Fight again',()=>start())
 }else{
 ;['1   Arc','2   Ward','3   Fusion','4   Limit'].forEach((v,i)=>btn(bar,v,()=>cast(i+1),i===1?'hot':'',rerun))
 if(!rerun)b(bat.auto?'Switch to manual':'Switch to auto',()=>{bat.auto=!bat.auto;menu()})
 }
 b('Leave arena',()=>go('Raid'))
 }else if(u.page==='Home'){
 sub('Companion   /   Generation '+s.gen)
 el(side,'h2',s.tag+'  ·  '+L.personality(s))
 para((s.skin<0?E.forms[s.form][0]:L.forms[s.skin])+'   /   '+(L.titles[s.title]||'Lantern keeper'))
 card('Next adventure',s.path<0?'Find out why Volt’s shadow is a second behind.':s.bond<16?'Reach bond 16 to unlock the memory finale.':'Your finale is ready in The Shadow.')
 b('Follow the shadow   →',()=>go('Shadow'),'hot')
 sub('Life at the lantern')
 select('Hobby or dream', ['Let Volt choose',...L.activities],u.act+1,i=>{u.act=i-1;u.anim=null;nextIdle=elapsed+18;msg(L.activities[i-1]||'Volt will choose his next activity.')})
 const g=grid()
 btn(g,'Visit the garden',()=>{u.zone=6;go('Sanctuary')});btn(g,'Open raids',()=>go('Raid'))
 hot('♥   Pet',()=>act(2,'Volt leans into your hand.','love'))
 btn(bar,'Feed',()=>{if(!s.food)return msg('Collect food at the garden or market.');s.food--;act(2,'Shared a mooncake.','eat')})
 btn(bar,'Play',()=>act(0,'He caught a spark in mid-air.','chase_spark'))
 btn(bar,'Dream',()=>act(7,'A dream about growing wings.','dream',10))
 sub('At home')
 b(s.invasions?'Surprise raids · On':'Surprise raids · Off',()=>{s.invasions=1-s.invasions;nextWave=elapsed+70;menu()})
 b('Summon an invasion',alarm)
 b(s.prism?'Colour cycle · On':'Colour cycle · Off',()=>{s.prism=1-s.prism;menu()})
 para('Optional raids arrive after a minute or two at home. Colour cycling uses the natural forms.')
 if(desktop)b('Use my Windows pet’s look',async()=>{desktop=await window.haven.profile();if(desktop)Object.assign(s,L.visitor(desktop));menu()})
 }else if(u.page==='Sanctuary'){
 sub(s.visited.length+' / 12 explored   ·   '+s.built.length+' built')
 group(L.zones,u.zone,visitZone)
 let z=u.zone
 hot(z===6&&s.plant?'Harvest garden':z===10&&s.trip?'Collect expedition':L.actions[z],zoneAction)
 btn(bar,s.built.includes(z)?'Built ✓':'Build   ·   3 ◆',()=>{if(s.shards<3)return msg('Mine more crystals first.');s.shards-=3;s.built.push(z);act(4,'Built '+L.zones[z]+'.','celebrate')},'',s.built.includes(z))
 b('Cook a meal   ·   1 ◆',()=>{if(!s.shards)return msg('Visit Crystal Caverns to mine.');s.shards--;s.food+=2;let id=z%4;L.add(s.recipes,id);act(0,'Cooked '+['nasi lemak','satay','kaya toast','onde-onde'][id]+'.','fire_puff',1)})
 }else if(u.page==='Raid'){
 sub('Bestiary   /   '+s.seen.length+' of 12')
 select('Calamity',L.boss.map((v,i)=>(s.seen.includes(i)?'✓ ':'')+v),u.enemy,i=>{u.enemy=i;menu()})
 card(L.powers[u.enemy],L.hints[u.enemy])
 para('Trophy   ·   '+L.loot[u.enemy]+'   /   Wins '+s.levels[u.enemy])
 let reaction=L.reaction(u.enemy,s.form)
 if(reaction)card('Fusion  /  '+reaction,{'Wildfire':'Burn for 18 extra damage.','Steam veil':'Recover 17 health.','Conduct':'Recycle 28 charge.','Eclipse':'Clear the enemy curse.','Time fracture':'Push their strike back 1.3 seconds.'}[reaction])
 select('Guardian',L.allies,u.ally,i=>{u.ally=i;menu()})
 select('Dragon',E.forms.map(f=>f[0]),s.form,i=>{s.form=i;s.skin=-1;s.look=E.forms[i][5].slice();menu()})
 hot('Start raid',()=>start());btn(bar,u.auto?'Auto   ✓':'Manual',()=>{u.auto=!u.auto;menu()})
 btn(bar,'Next boss   →',()=>{u.enemy=(u.enemy+1)%12;menu()})
 if(lastReplay)b('Replay last encounter',()=>start(true))
 }else if(u.page==='Atelier'){
 let p=u.preview
 select('Base form',E.forms.map(f=>f[0]),p.form,i=>{p.form=i;p.skin=-1;p.look=E.forms[i][5].slice();menu()})
 select('Awakened and secret forms',['Natural',...L.forms.map((n,i)=>n+(L.awake(s,i)?'':' · Preview'))],p.skin+1,i=>{p.skin=i-1;if(i>0)p.form=(i<=8?i-1:[5,7,3,1,6,4][i-9]);menu()})
 let locked=p.skin>=0&&!L.awake(s,p.skin)
 if(locked)para(p.skin<8?'Earn bond '+(3+p.skin*2)+' or defeat boss '+(1+p.skin)+'.':['Resolve the shadow story.','Complete the finale.','Make two perfect parries.','Visit Corrupted Reality.','Reach chapter five.','Win three raids.'][p.skin-8])
 select('Relic or festival look',['None',...L.items.map((v,i)=>v+(s.gear.includes(i)?'':' · Preview'))],p.vest+1,i=>{p.vest=i-1;menu()})
 if(p.vest>=0)para(L.rarity[Math.floor(p.vest/2)]+'  ·  '+(s.gear.includes(p.vest)?'Owned':'Forge or win this item'))
 if(p.vest>=0){
 let set=L.sets.find(row=>row.includes(p.vest))
 card(['Sunfire','Phantom','Celestial','Heritage','Festival'][L.sets.findIndex(row=>row.includes(p.vest))]+' set   /   '+set.filter(i=>s.gear.includes(i)).length+' of '+set.length,set.map(i=>L.items[i]).join(' · ')+'. Complete this set and wear one piece for +1 attack.')
 }
 select('Pose',E.animations.map(x=>x.name),E.animations.findIndex(x=>x.name===u.pose),i=>{u.pose=E.animations[i].name;u.special=false;menu()})
 select('Scenery',['Sanctuary','Colosseum','Forge','Caverns','Market'],u.back,i=>u.back=i)
 hot('Wear in Legend',()=>{Object.assign(s,L.visitor(p));if(s.skin>=0)L.add(s.mastered,s.skin);snap();act(6,'Changed into '+(L.forms[s.skin]||E.forms[s.form][0])+'.','proud')},locked||p.vest>=0&&!s.gear.includes(p.vest))
 btn(bar,'Photo PNG',photo);btn(bar,'Loop GIF',exportGif);btn(bar,u.special?'Stop limit':'Finisher',()=>{u.special=!u.special;clock=0;menu()})
 sub('Wardrobe')
 select('Dye',E.pigments,p.dye,i=>p.dye=i)
 E.slots.forEach((v,j)=>select(v,E.catalog[j],p.look[j],i=>p.look[j]=i))
 select('Finisher speed',['Half','Normal','Fast'],[.5,1,1.4].indexOf(u.rate),i=>u.rate=[.5,1,1.4][i])
 select('Shot size',['Wide','Portrait','Close'],[1.55,1.91,2.34].indexOf(u.zoom),i=>u.zoom=[1.55,1.91,2.34][i])
 select('Finisher camera',['Steady','Crash zoom','Orbit tilt','Reverse angle'],u.camera||0,i=>u.camera=i)
 select('Finisher palette',['Original','Aurora','Solar','Infrared'],u.palette||0,i=>u.palette=i)
 b('Save preset',()=>{s.presets.unshift(L.visitor(p));s.presets.length=Math.min(12,s.presets.length);menu()})
 if(s.presets.length)select('Presets',['Select…',...s.presets.map((v,i)=>(i+1)+' · '+(L.forms[v.skin]||E.forms[v.form][0]))],0,i=>{if(i)u.preview=L.visitor(s.presets[i-1]);menu()})
 b('Export pose strip',()=>{
 const strip=canvas(1280,160),ct=strip.getContext('2d')
 let idx=E.animations.findIndex(a=>a.name===u.pose)
 const buf=ct.createImageData(160,160)
 for(let f=0;f<8;f++){buf.data.set(E.render(p.form,p.look,p.dye,idx,f));ct.putImageData(buf,160*f,0)}
 exportFile('Volt-'+u.pose+'.png',strip.toDataURL())
 msg('Eight transparent 160 × 160 frames. Uses your base gear and dye without effects.')
 })
 b('Export visitor JSON',downloadLook)
 let pick=el(side,'label','Invite a visitor · local JSON'),file=el(pick,'input','');file.type='file';file.accept='.json';file.onchange=()=>loadLook(file.files[0])
 if(u.guest)b('Wave goodbye',()=>{u.guest=null;menu()})
 }else if(u.page==='Guardians'){
 sub('The four guardians')
 group(L.allies,u.ally,i=>{u.ally=i;menu()})
 let i=u.ally
 card(['Pip • Inventor','Kiko • Duelist','Momo • Gardener','Luma • Astronomer'][i],['Pip turns broken gears into toys.','Kiko teaches Volt the opening cut.','Momo grows a flower in the ashes.','Luma has named a star after you.'][i])
 para('Friendship '+s.friends[i]+'   ·   '+L.team[s.form===7?5:s.form===3&&i===0?4:i])
 hot('Spend time',()=>{s.friends[i]++;act(2,'Visited '+L.allies[i]+'.',['happy','roar','love','look_up'][i])})
 btn(bar,'Fusion drill',()=>{u.fusion=!u.fusion;clock=0;menu()})
 b('Fight together',()=>go('Raid'))
 }else if(u.page==='Shadow'){
 sub('Chapter '+(s.chapter+1)+'   /   7');card(...L.story[s.chapter])
 if(s.chapter<6)hot('Next chapter   →',nextChapter)
 else if(s.path<0){para('Choose one lasting ending for this generation.');L.paths.forEach((p,i)=>b(p,()=>{if(confirm('Choose '+p+' for this generation?'))choose(i)}))}
 else para(L.endings[s.path])
 b('For My Human   ·   Finale',finale,'hot',s.path<0||s.bond<16)
 para('Choose an ending and reach bond 16. You can replay the finale anytime after unlocking it.')
 b('Preview cinematic',()=>{u.demoFinal=true;finale()})
 }else if(u.page==='Festival'){
 sub('Seasonal encounters')
 group(L.events,u.event,i=>{u.event=i;clock=0;menu()})
 hot('Collect event memory',()=>{if(s.eventLog.includes(u.event))return msg('This memory is already in your journal.');L.add(s.eventLog,u.event);s.shards+=2;snap();act(4,L.events[u.event]+' • a new memory.','celebrate')})
 btn(bar,'Random sky',()=>{u.event=Math.floor(Math.random()*12);menu()})
 }else if(u.page==='Playground'){
 sub('Stage rehearsals')
 group(L.modes,u.stunt,i=>{u.stunt=i;clock=0;menu()})
 para('These stunts run inside the scene. Try moving the pointer during the cursor duel.')
 hot('Repeat stunt',()=>{clock=0});btn(bar,'Next   →',()=>{clock=0;u.stunt=(u.stunt+1)%12;menu()})
 }else if(u.page==='Race'){
 card('Jump the crystal','Tap the scene or press Space to jump. Each crystal speeds up the next pass.')
 para('Personal best   ·   '+s.races)
 hot(u.race.over?'Retry':u.race.ready?'Start sprint':'Jump',jump)
 }else{
 sub('Memories   /   '+s.album.length+' portraits')
 b('Back up adventure',()=>exportFile('Volt-legend-save.json','data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({format:'volt-legend-save-1',save:s,recording:lastReplay}))))
 const upload=el(side,'label','Restore adventure'),picker=el(upload,'input','')
 picker.type='file';picker.accept='.json';picker.onchange=()=>restore(picker.files[0])
 let input=el(side,'input','');input.value=s.tag;input.maxLength=22;input.setAttribute('aria-label','Name')
 b('Name your dragon',()=>{s.tag=L.safeName(input.value);menu()})
 select('Titles',['Lantern keeper',...L.titles.map((n,i)=>n+(L.title(s)[i]?'':' · Locked'))],s.title+1,i=>{if(i===0||L.title(s)[i-1])s.title=i-1;menu()})
 para(s.visited.length+' places  ·  '+s.eventLog.length+' events  ·  '+s.recipes.length+' recipes  ·  '+s.parries+' perfect guards')
 if(s.seen.length)card('Hall of Legends',s.seen.map(n=>L.loot[n]).join(' · '))
 if(s.album.length)select('Invite a memory',['Choose a portrait',...s.album.map((p,i)=>String(i+1)+' · '+p.tag+' • '+(L.forms[p.skin]||E.forms[p.form][0]))],0,i=>u.guest=s.album[i-1])
 if(s.heirs.length)select('Ancestors',['Choose…',...s.heirs.map(p=>p.tag)],0,i=>u.guest=s.heirs[i-1])
 hot('Raise an heir',()=>{if(confirm('Begin a new generation? Keepsakes and memories stay. Bond and the shadow story restart.')){
 s.heirs.unshift(L.visitor(s));s.heirs.length=Math.min(s.heirs.length,12);s.gen++;s.legacy=s.trait.indexOf(Math.max(...s.trait));s.trait.fill(0);s.trait[s.legacy]=3
 Object.assign(s,{bond:0,chapter:0,path:-1,skin:-1,form:0,vest:-1,look:[0,0,0,0,0,0],tag:'Spark '+s.gen,final:0});L.note(s,'Inherited '+L.nature[s.legacy]+'.');go('Home')}},!s.final)
 btn(bar,'Visit sanctuary',()=>go('Sanctuary'))
 s.mem.slice(0,16).forEach(v=>para('✦  '+v))
 }
 side.scrollTop=scroll
}
function exportGif(){
 let out=canvas(320,180),ct=out.getContext('2d',{willReadFrequently:true}),frames=[]
 u.hideText=true
 for(let j=0;j<16;j++){
 paint(s,u,clock+j*.125);ct.drawImage(cv,0,0,320,180);let pixels=ct.getImageData(0,0,320,180).data
 for(let k=0;k<pixels.length;k+=4){
 pixels[k]=Math.round(pixels[k]*5/255)*51;pixels[k+1]=Math.round(pixels[k+1]*6/255)*42;pixels[k+2]=Math.round(pixels[k+2]*5/255)*51
 }
 frames.push(pixels)
 }
 u.hideText=false
 let url=URL.createObjectURL(new Blob([encodeGif(frames,{width:320,height:180,delayMs:125})],{type:'image/gif'}))
 exportFile('Volt-loop.gif',url);setTimeout(()=>URL.revokeObjectURL(url),30000);msg('Exported 16 animation frames.')
}
function jump(){
 let r=u.race;if(!r||paused)return
 if(r.ready||r.over){Object.assign(r,{x:609,ready:false,over:false,score:0,jump:0});menu();return}
 if(!r.jump){r.jump=.001;tone(800)}
}
function tick(){
 let b=u.battle
 if(b){
 if(rerun)L.playback(b,lastReplay)
 else L.tick(b)
 if(b.clash===0&&b.freeze===.125){tone(110,.7,.11,'sawtooth');tone(1245,.41,.13)}
 if(b.surge===0&&b.freeze===.035)tone(988,.32,.05)
 if(b.hit===0&&b.freeze===.09)tone(b.blocked?920:80,.38,.095,'triangle')
 if(b.freeze===.105)tone(66,.58,.19,'triangle')
 if(b.outcome&&!stopped)finish(b)
 }
 if(u.page==='Race'&&!u.race.over&&!u.race.ready){
 let r=u.race
 r.x-=4+Math.min(6,r.score*.38)
 if(r.jump){r.jump+=1/47;if(r.jump>=1)r.jump=0}
 if(Math.abs(r.x-163)<32&&Math.sin(r.jump*Math.PI)<.49){
 r.over=true;s.races=Math.max(s.races,r.score);s.shards+=Math.min(5,r.score);act(0,'Sprint score '+r.score+'.','skid')
 }else if(r.x<15){r.score++;r.x=670+Math.random()*154;tone(981)}
 }
}
function loop(now){
 const dt=prev?Math.min(.125,(now-prev)/1000):0;prev=now
 if(!paused&&!document.hidden){
 acc+=dt;elapsed+=dt;clock+=dt
 while(acc>=1/60){acc-=1/60;tick()}
 if(u.final&&clock>20.2){
 if(!u.demoFinal){s.final=1;L.note(s,'I would do it all again. For my human.');snap()}
 u.demoFinal=false;go('Home');u.anim='sleep';msg('For my human. ♥')
 }
 if(resetAct&&elapsed>resetAct){resetAct=0;u.anim=null;u.act=-1}
 if(u.siege&&u.battle?.outcome&&u.battle.endTime>4.8)go('Home')
 if(u.page==='Home'&&!u.battle&&!u.final&&s.invasions&&!u.quiet&&elapsed>nextWave)alarm()
 if(u.page==='Home'&&!u.battle&&!u.final&&elapsed>nextIdle){
 let favorite=[6,4,1,2,0,9,3,8][L.nature.indexOf(L.personality(s))]
 let i=favorite!=null&&Math.random()<.42?favorite:Math.floor(Math.random()*L.activities.length);u.act=i;u.anim=null;u.ally=(u.ally+1)%4
 nextIdle=elapsed+14;resetAct=elapsed+7;msg(s.tag+' • '+L.activities[i]);if(Math.random()<.25)u.event=Math.floor(Math.random()*12);else u.event=-1
 }
 let b=u.battle
 let count=Math.floor(elapsed*(b?2.4+b.phase*.3:1.6))
 if(beat!==count){
 beat=count
 const motif=b?[[0,7,12,15,19,15,12,7],[0,3,7,13,12,7,3,-2],[0,5,8,12,17,8,7,5],[0,12,7,3,10,12,15,7]][b.n%4]:[0,7,12,15,19,14,12,7]
 let f=146.83*Math.pow(2,(motif[count%8]+(b?Math.floor(b.n/4)*2-4:0))/12)
 if(b&&!b.outcome&&count%2===0)tone(64+b.phase*4,.29,.076,'triangle')
 if(sound){tone(f*(b?1:1.5),.64,.035,'triangle');if(count%2===0)tone(f/2,1,.049)}
 }
 if(now-lastSummary>(u.quiet?80:1000/50)){
 paint(rerun&&b?{...s,...entry.look}:s,u,clock)
 let strength=u.quiet?0:b?Math.max(0,1-b.hit*3,1-b.clash*2,1-b.surge*2,b.skill===4&&b.age<1.93?.58:0):u.final&&clock>11&&clock<15?.64:0
 gl.hidden=!post||strength<=0
 if(!gl.hidden)post(clock,strength)
 lastSummary=now
 }
 }
 requestAnimationFrame(loop)
}
cv.onpointermove=e=>{let m=cv.getBoundingClientRect();u.mouseX=(e.clientX-m.left)*640/m.width;u.mouseY=(e.clientY-m.top)*360/m.height}
cv.onclick=()=>{if(paused||u.final)return;if(u.battle)cast(2);else if(u.page==='Race')jump();else if(u.page==='Home')act(2,'A very happy dragon.','purr')}
$('quiet').onclick=()=>{u.quiet=!u.quiet;menu()}
$('pause').onclick=()=>{paused=!paused;prev=0;menu()}
$('audio').onclick=()=>{audio=audio||new AudioContext();audio.resume();sound=!sound;$('audio').textContent=sound?'Sound on':'Sound off';tone(523)}
document.addEventListener('keydown',e=>{
 if(e.repeat||['INPUT','SELECT'].includes(e.target.tagName))return
 if(e.key==='Escape'){go('Home');return}
 if(e.key.toLowerCase()==='p')$('pause').click()
 if(u.battle&&/^[1-4]$/.test(e.key))cast(Number(e.key))
 if(u.page==='Race'&&e.code==='Space'){e.preventDefault();jump()}
})
document.addEventListener('visibilitychange',()=>{prev=0;if(document.hidden)audio?.suspend();else if(sound)audio?.resume()})
$('loading').hidden=true;go('Home');requestAnimationFrame(loop)
})().catch(err=>{console.error(err);document.getElementById('loading').textContent='Could not start. Open the complete local copy.'})
