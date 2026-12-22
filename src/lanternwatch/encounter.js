/* Volt Cataclysm encounter simulation: the kit's src/world.js, unchanged except that randomness comes from
   a seeded generator on the state (s.rng), so runs replay exactly. Pure: no clocks, no DOM, no Electron.
   Balance, contact times and hit counts are the kit's. Loaded as a classic script (global Watch)
   by the theatre and overlay, and as CommonJS by main. */
const Watch=(()=>{
const realms=[
 {name:'KL Afterglow',weather:'Neon rain',boss:'Vector Talon',attack:'Rail burst',enemy:'Bitwing',ally:'Pip',role:'Gunner',power:'Twin shot',perk:'Pip fires a rapid three-shot volley.',trick:'Glide between the towers',color:'#66f7ff',bad:'#ff48bb',sky:'#372674',floor:320,tip:'Three pulses travel together. Guard as the reticle closes.',token:'Prism feather'},
 {name:'Cloudbell Shrine',weather:'Petal wind',boss:'Lord Akagane',attack:'Crimson draw',enemy:'Oni mask',ally:'Kiko',role:'Duelist',power:'Quickdraw',perk:'Kiko boosts counter damage to 22.',trick:'Chase a falling petal',color:'#ffce78',bad:'#ff4d61',sky:'#912f52',floor:331,tip:'His sword glints before a dash. Reflect the slash.',token:'Broken hilt'},
 {name:'Mosslight Hollow',weather:'Glow spores',boss:'The Old Root',attack:'Thorn crown',enemy:'Briar mite',ally:'Momo',role:'Medic',power:'Regrowth',perk:'Momo restores your lantern after every volley.',trick:'Search the ruins for glass',color:'#5bffc2',bad:'#beff51',sky:'#064033',floor:318,tip:'Thorns creep along the floor. Strike the rune before it erupts.',token:'A living acorn'},
 {name:'Cinderfall Keep',weather:'Ember tide',boss:'Vharos',attack:'Black sun',enemy:'Ash imp',ally:'Luma',role:'Arcanist',power:'Solar core',perk:'Charge your finisher faster.',trick:'Charge under the eclipse',color:'#ffba53',bad:'#ff652f',sky:'#771e33',floor:324,tip:'The eclipse launches a fireball. Keep the last guard for its impact.',token:'Eclipse glass'}
]
const edges=['Left','Top left','Top','Top right','Right','Bottom right','Bottom','Bottom left']
const finishers=['Thunderheart','Flash relay','Skybreaker','Aegis nova','One scarlet cut','Nightfall','Tsunami','Solar verdict']
const hues=['Native','Electric','Sakura','Jade','Magma','Moonstone','Aurora']
const select=(n,r)=>Math.floor(r()*n)
function rng(s){let t=(s.rng=(s.rng+0x6d2b79f5)|0);t=Math.imul(t^(t>>>15),1|t);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}
function start(options={}){
 let s={time:0,rt:0,age:0,zone:0,form:0,friend:false,mode:'home',pause:false,auto:true,raids:false,assist:true,reduce:false,peek:null,nextPeek:11,nextWorld:35,nextRaid:55,seed:2,hero:200,face:1,action:'idle',ambient:0,pulse:0,color:-1,phase:0,fx:[],log:[],codex:[],cool:[0,0,0,0],rng:1,...options}
 return s
}
function note(s,msg,d=2){s.news=msg;s.until=s.time+d}
function effect(s,type,x,y,u,v,c,d=.65){s.fx.push({type,x,y,u,v,c,d,t:s.time});if(s.fx.length>60)s.fx.shift()}
function peek(s,e){if(s.mode!=='home')return;s.peek={e,t:s.time};s.nextPeek=s.time+13+rng(s)*6}
function swap(s,i){
 if(s.mode!=='home')return
 s.zone=i;s.age=0;s.seed=select(1e6,()=>rng(s));s.nextWorld=s.time+33+select(15,()=>rng(s));s.peek=null;s.fx=[];s.nextPeek=s.time+10;s.pulse=s.time;note(s,realms[i].weather+'  /  '+realms[i].trick,3)
}
function signal(s,type,data={}){s.fx.push({type,t:s.time,...data})}
function reset(s){
 Object.assign(s,{alt:0,mode:'home',rt:0,age:0,fx:[],peek:null,nextRaid:s.time+55+select(28,()=>rng(s)),nextPeek:s.time+12,nextWorld:s.time+34,until:0,cool:[0,0,0,0],hero:200,action:'idle',ambient:0,guard:-1,ultUntil:-1,stop:0,demo:0,queue:[],audio:[],cut:-20,reflect:-20,beacon:-20,arc:-20,ward:-20,impact:-20,stagger:-20,clash:-20,lastDmg:-20,chain:0})
}
function sound(s,name){s.audio.push(name);if(s.audio.length>30)s.audio.shift()}
function raid(s){
 reset(s);Object.assign(s,{mode:'raid',hp:150,max:150,core:100,enemies:[],intro:false,started:false,arcOnce:false,teamOnce:false,wave:0,boost:0,charges:22,fire:1.42,volley:2.1,assault:7.3,turn:0,hero:170,face:1,counter:0,move:0,telegraph:false})
 sound(s,'open')
}
function schedule(s,delay,kind,data={}){s.queue.push({at:s.time+delay,kind,...data})}
function end(s,win){
 s.mode=win?'won':'retreat';s.after=0;s.queue=[]
 if(win&&!s.demo){
 if(!s.codex.includes(s.zone))s.codex.push(s.zone)
 s.log.unshift(realms[s.zone].boss+'  ·  '+s.counter+' counters');s.log=s.log.slice(0,6)
 }
 signal(s,win?'break':'save');sound(s,win?'crack':'heavy')
}
function strike(s,n,weight=1,unit=null,source=''){
 if(s.mode!=='raid')return
 if(unit&&s.enemies.includes(unit)){
 unit.hp-=n;signal(s,'hit',{x:unit.x,y:unit.y,n,weight:0,source})
 if(unit.hp<=0){s.enemies=s.enemies.filter(e=>e!==unit);s.charges=Math.min(100,s.charges+7)}
 return
 }
 if(s.rt<3.4)return
 s.hp=Math.max(0,s.hp-n);s.stagger=s.time;s.force=weight
 if(s.time-s.lastDmg>2.4)s.chain=0
 s.lastDmg=s.time;s.chain++
 signal(s,'hit',{x:465,y:189,n,weight,source,chain:s.chain})
 if(weight>=2){s.stop=s.reduce?0:weight===3?.108:.062;s.clash=s.time}
 sound(s,weight>=3?'boom':weight===2?'heavy':weight===1?'cut':'tick')
 if(!s.hp)end(s,true)
}
function cast(s,i){
 if(s.mode!=='raid'||s.pause||s.cool[i]>0||s.ultUntil>s.time||i<0||i>3)return false
 let t=s.time
 if(i===0){
 s.ward=t;s.guard=t+1.65;s.cool[0]=3.3;sound(s,'ward')
 }else if(i===1){
 s.cool[1]=3.8;s.arc=t;s.charges=Math.min(100,s.charges+12);sound(s,'rise')
 for(let j=0;j<3;j++)schedule(s,.36+.14*j,'arc',{j})
 }else if(i===2){
 s.beacon=t;s.cool[2]=10;s.boost=t+3.3;sound(s,'call')
 for(let j=0;j<4;j++)schedule(s,.65+.47*j,'team',{j})
 }else{
 if(s.charges<100||s.rt<3.4||t-s.beacon<2.55||t-s.arc<.9||t-s.reflect<.85)return false
 s.queue=s.queue.filter(a=>a.kind!=='basic'&&a.kind!=='ally');s.charges=0;s.cut=t;s.ultUntil=t+2.78;s.cool[3]=4;sound(s,'ascend')
 schedule(s,.91,'unleash');schedule(s,1.62,'final')
 }
 return true
}
function preview(s,i){
 raid(s);s.demo=i+1;s.rt=4.2;s.wave=10;s.charges=100;s.assault=i===0?5.28:99;s.volley=99;s.fire=99
 s.demoStart=s.time;s.demoEnd=[3.24,2.45,4.2,3.65][i];s.audio=[]
 if(i===1)s.enemies=[{hp:6,x:365,y:248},{hp:6,x:445,y:109}]
 s.intro=true
}
function resolve(s,a){
 const j=a.j
 switch(a.kind){
 case 'arc':if(j===0){for(let e of [...s.enemies])strike(s,9,0,e);sound(s,'beam')}strike(s,[3,3,6][j],j===2?2:0,null,'arc');break
 case 'team':
 sound(s,['guns','blade','heal','chime'][j]);if(j===2)s.core=Math.min(100,s.core+15)
 strike(s,[3,5,2,7][j],j===3?2:1,null,'team');s.charges=Math.min(100,s.charges+3);break
 case 'counter':strike(s,s.zone===1?22:13,2,null,'counter');break
 case 'unleash':sound(s,'launch');break
 case 'final':s.enemies=[];strike(s,44,3,null,'ult');break
 case 'basic':strike(s,j===2?7:5,1,a.unit);s.charges=Math.min(100,s.charges+5);break
 case 'ally':if(s.zone===2)s.core=Math.min(100,s.core+3);strike(s,2+(s.friend?2:0),0,a.unit,'ally');break
 }
}
function update(s,dt){
 if(s.pause)return
 if(s.stop>0){s.stop=Math.max(0,s.stop-dt);return}
 s.time+=dt;s.age+=dt;let t=s.time,r=realms[s.zone]
 s.fx=s.fx.filter(a=>t-a.t<(a.d||2.1))
 if(s.mode==='home'){
 if(s.raids&&t>=s.nextRaid)return raid(s)
 if(s.auto&&t>=s.nextWorld)swap(s,(s.zone+1+select(3,()=>rng(s)))%4)
 if(s.auto&&t>=s.nextPeek&&!s.peek)peek(s,select(8,()=>rng(s)))
 if(s.peek&&t-s.peek.t>4.1)s.peek=null
 let q=s.age%21
 s.hero=195;s.face=1;s.alt=0;s.action=q<2?'idle':q<6?'walk':q<11?['fly','chase_spark','treasure','charge'][s.zone]:q<15?'run':q<18?'sit':q<20?'sleep':'wake_up'
 if(q>=2&&q<6)s.hero+=43*(q-2)
 if(q>=6&&q<11){s.hero=367;if(s.zone===0){s.alt=132*Math.sin((q-6)*Math.PI/5);s.hero+=71*Math.sin((q-6)*Math.PI/5)}if(s.zone===1)s.hero+=Math.sin((q-6)*Math.PI/5)*85}
 if(q>=11&&q<15){s.hero=367-43*(q-11);s.face=-1}
 if(s.ambient>t){s.action=s.special;s.face=1}
 return
 }
 if(s.mode!=='raid'){s.after+=dt;if(s.after>4.8)reset(s);return}
 if(s.demo){
 if(!s.started&&t-s.demoStart>.32){s.started=true;cast(s,s.demo-1)}
 if(t-s.demoStart>=s.demoEnd){reset(s);return}
 }
 s.cool=s.cool.map(n=>Math.max(0,n-dt))
 let q=s.queue.filter(a=>a.at<=t);s.queue=s.queue.filter(a=>a.at>t)
 for(let a of q){resolve(s,a);if(s.mode!=='raid')return}
 if(s.ultUntil>t){s.guard+=dt;s.ward+=dt;return}
 s.rt+=dt;let b=s.rt
 s.charges=Math.min(100,s.charges+dt*(s.zone===3?6:4))
 if(s.wave<7&&b>=.22+s.wave*3.75){
 let j=s.wave++;s.enemies.push({x:535,y:r.floor-34-(j%3)*42,hp:5,age:0,seed:j})
 if(j===0)s.enemies.push({x:619,y:r.floor-122,hp:5,age:0,seed:j+1})
 }
 for(let e of s.enemies){e.age+=dt;e.x-=dt*(58+4*s.zone);if(e.x<=90){const blocked=s.guard>t;if(!blocked)s.core=Math.max(0,s.core-5);signal(s,'breach',{blocked,y:e.y,d:.56})}}
 s.enemies=s.enemies.filter(e=>e.x>90)
 if(b>=2.33&&!s.intro){s.intro=true;sound(s,'thud')}
 let safe=s.assault-b>1.08&&t-s.impact>.9&&t-s.beacon>2.9&&t-s.arc>1.04
 if(b>=s.fire&&safe&&(s.enemies.length||b>3.4)){
 let e=s.enemies[0],j=s.move++%3;s.fire=b+1.65
 signal(s,'basic',{j,x:e?e.x-25:455,y:e?e.y:194});schedule(s,.44,'basic',{j,unit:e});sound(s,'swing')
 }
 if(b>=s.volley&&safe&&(s.enemies.length||b>3.4)){
 let e=s.enemies[0];s.volley=b+(s.zone===0?1.13:1.98)
 signal(s,'ally',{j:s.zone,x:e?e.x-27:463,y:e?e.y:180})
 schedule(s,.48,'ally',{unit:e})
 }
 if(s.assault-b<1.65&&!s.telegraph){s.telegraph=true;sound(s,'warn')}
 if(!s.demo&&s.assist){
 if(b>=3.78&&!s.arcOnce){s.arcOnce=true;if(t-s.beacon>3)cast(s,1)}
 if(b>=8.56&&!s.teamOnce){s.teamOnce=true;if(t-s.arc>1.1)cast(s,2)}
 if(s.assault-b<.61&&s.turn%3!==1&&s.guard<t&&s.cool[0]===0)cast(s,0)
 if(s.charges>=100&&b>12&&safe&&s.assault-b>1.5)cast(s,3)
 }
 if(b>=s.assault){
 s.impact=t;s.wasGuarded=s.guard>t;s.telegraph=false
 if(s.wasGuarded){
 s.counter++;s.charges=Math.min(100,s.charges+21);s.reflect=t;s.stop=s.reduce?0:.082
 sound(s,'parry');schedule(s,.51,'counter')
 }else{
 s.core=Math.max(0,s.core-[20,23,25,27][s.zone]);s.stop=s.reduce?0:.065;sound(s,'slam')
 }
 s.turn++;s.assault+=s.hp<66?4.5:5.45
 }
 if(s.core<=0)end(s,false)
}
return {start,realms,edges,hues,finishers,update,peek,swap,raid,reset,cast,note,preview}
})()
if(typeof module!=='undefined')module.exports=Watch
