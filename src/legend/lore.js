'use strict'
const Legend=(()=>{
const list=s=>s.split('|')
const forms=list('Primordial Volt|Velocity Phantom|Tempest Emperor|World Fortress|Crimson Shogun|Abyss Sovereign|Leviathan Prime|Astral Divinity|Null|Genesis|Chronos|Glitch|Eidolon|Ragnarok')
const colors=list('#54eaff|#84ffa2|#acacff|#ffbf51|#ff4769|#d388ff|#50ffdf|#ffe590|#e8edff|#ffeecd|#ffc771|#ff63cc|#77fffc|#ff623f')
const boss=list('Orovar|Malakar|Abyssia|Kronyx|The Hollow King|Seraph Zero|Nytherion|Mordrake|The Weaver|Sol Invictus|The Nameless|The First Dragon')
const tint=list('#48fbb0|#ff762f|#5cf8ff|#ffd15d|#d58aff|#ffe391|#dc7aff|#ff373c|#e985ff|#ff982c|#53fbea|#fff2bb')
const powers=list('Coil prison|Ember cleave|Drowning palace|Second hand|Grave court|Mirror arsenal|Dead orbit|Three pyres|Portal web|Heat death|Stolen face|First breath')
const hints=list('Coils drain your charge. Break them with a ward.|Armor halves quick hits until phase two. Expect faster swings.|The water rises. Parry to drain the pool.|An open hit rewinds part of your damage.|Each missed guard calls another skeleton. Arc clears them.|The angel echoes your last move. Switch weapons.|Gravity drains charge. A quick strike steadies you.|Three heads breathe in sequence. Watch for the heavy hit.|A web punishes repeated moves. Alternate your attacks.|Heat builds every turn. A perfect ward cools the arena.|The shadow steals a guardian. Parry to get them back.|Every turn borrows another form. Expect a brutal final phase.')
const loot=list('Serpent crown|Fallen blade|Pearl of tides|Hourglass|Ghost lantern|Angel feather|Star ember|Hydra heart|Silk charm|Sun disk|Mirror shard|Origin scale')
const zones=list('Dragon’s Nest|Celestial Forge|Forgotten Library|Training Grounds|Merchant Village|Crystal Caverns|Floating Gardens|Observatory|Dragon Academy|Ancient Colosseum|Dimensional Gate|Hall of Legends')
const actions=list('Rest together|Forge a relic|Read a legend|Practise silat|Sell a crystal|Mine crystals|Tend the plot|Chart the stars|Learn a trick|Enter the arena|Send an expedition|Display trophies')
const events=list('Blood Moon|Meteor Shower|Dragon Festival|Dimensional Collapse|The Merchant|Aurora Night|The Great Flood|Celestial Parade|The Silent Visitor|Corrupted Reality|The Lost Egg|Hundred-Year Storm')
const activities=list('Fishing|Campfire cooking|Treasure hunting|Painting|Sword practice|Gardening|Robot building|Music|Stargazing|Writing|Dream|Nightmare')
const modes=list('Window parkour|Monitor portals|Cursor duel|Taskbar express|Invisible floor|Window fishing|Camping|Edge expedition|Window cleaning|Wallpaper rift|Construction|Dragon delivery')
const nature=list('Mischievous|Disciplined|Affectionate|Fearless|Adventurous|Intelligent|Fashionable|Protective')
const allies=list('Pip|Kiko|Momo|Luma')
const team=list('Orbital Thunder Cannon|Ten Thousand Scarlet Cuts|World Tree Leviathan|Death of a Star|Fortress of Heaven|The Last Revelation')
const titles=list('The Unbroken|Stormbringer|Slayer of Gods|The Wanderer|Shadow Keeper|For My Human')
const items=list('Crown of the Fallen Sun|Infinity Scarf|Phantom Katana|Wings of Extinction|Chains of Heaven|Voidwalker Cape|Halo of Eternity|Heart of Ragnarok|Grimoire of the Ancients|Mask of the First Dragon|Baju Melayu|Silat warrior|Nasi lemak|Raya lanterns')
const rarity=list('Common|Rare|Epic|Legendary|Mythical|Celestial|Forbidden')
const story=[
['A step behind','Volt waves. His shadow takes a whole second to wave back.'],
['Still awake','The lantern goes out. Volt falls asleep. Something beside him sits up.'],
['The escape','Two sets of footprints reach the gate. Only one comes back.'],
['The stranger','A pair of eyes watches the campfire. Volt leaves a second bowl out.'],
['The lesson','The stranger performs the same trick you taught Volt. Even the little stumble.'],
['The duel','The shadow raises a blade, then turns it aside. It remembers you, too.'],
['A place to stay','The shadow waits at the lantern. What home will you give it?']]
const paths=list('Purify|Merge|Raise together')
const endings=list('The stranger becomes a white wisp. It tends the lantern at dusk.|Two hearts, one heartbeat. A dark second halo follows Volt.|There are two bowls by the fire now. Your little shadow follows Volt home.')
const sets=[[0,3,7],[1,2,5],[4,6,8],[9,10,11],[12,13]]
const game={
 bound:(n,max,min=0)=>Number.isInteger(n)&&n>=min&&n<=max?n:min,
 fresh:()=>({invasions:0,prism:0,bond:0,shards:12,trait:Array(8).fill(0),wins:0,parries:0,levels:Array(12).fill(0),gear:[],built:[],visited:[],seen:[],eventLog:[],mem:[],friends:[0,0,0,0],chapter:0,path:-1,gen:1,food:3,plant:0,trip:0,title:-1,era:0,legacy:-1,recipes:[],learned:0,final:0,form:0,skin:-1,look:[0,0,0,0,0,0],dye:0,vest:-1,accent:0,presets:[],tag:'Volt',races:0,heirs:[],mastered:[],album:[],first:0}),
 clean(raw){
 const d=game.fresh(),s=raw||{},B=game.bound
 if(!raw||typeof raw!=='object')return d
 for(let k in d)if(typeof d[k]==='number')d[k]=B(s[k],({prism:1,invasions:1,form:7,skin:13,vest:13,accent:13,dye:7,path:2,chapter:6,title:5,legacy:7,trip:9e15,plant:9e15,first:9e15,gen:999,final:1})[k]??1e7,Math.min(d[k],0))
 for(let [k,max] of Object.entries({gear:13,built:11,visited:11,seen:11,eventLog:11,recipes:3,mastered:13}))d[k]=Array.isArray(s[k])?[...new Set(s[k].filter(n=>Number.isInteger(n)&&n>=0&&n<=max))]:[]
 for(let k of ['look','friends','trait','levels'])d[k]=d[k].map((_,i)=>B(s[k]?.[i],k==='look'?8:1e6))
 d.tag=safeName(s.tag);d.gen=Math.max(d.gen,1);d.bond=Math.min(9999,d.bond)
 d.mem=Array.isArray(s.mem)?s.mem.filter(v=>typeof v==='string').slice(0,60).map(x=>x.slice(0,150)):[]
 for(let k of ['album','presets','heirs'])d[k]=Array.isArray(s[k])?s[k].slice(0,k==='album'?32:12).map(visitor):[]
 return d
 },
 note(s,msg){s.mem.unshift(msg);s.mem.length=Math.min(60,s.mem.length)},
 gain(s,i,msg){s.trait[i]++;s.bond=Math.min(9999,s.bond+1);game.note(s,msg)},
 personality(s){return s.trait.some(Boolean)?nature[s.trait.indexOf(Math.max(...s.trait))]:'Curious'},
 visit(s,i){if(!s.visited.includes(i))s.visited.push(i)},
 add(a,n){if(!a.includes(n))a.push(n)},
 title(s){return [s.parries>=3,s.wins>0,s.seen.length===12,s.visited.length===12,s.path>=0,!!s.final]},
 awake(s,n){return n<8?s.bond>=3+n*2||s.seen.includes(n):[s.path>=0,s.final,s.parries>=2,s.eventLog.includes(9),s.chapter>=4,s.wins>=3][n-8]},
 setBonus(s){
 return sets.findIndex(set=>set.includes(s.vest)&&set.every(i=>s.gear.includes(i)))
 },
 reaction(n,form){
 // Target-specific elemental mix, triggered only by fusion.
 if([2,7].includes(n)&&[0,2].includes(form))return 'Conduct'
 if([1,7,9].includes(n)&&form===6)return 'Steam veil'
 if([0,4,8].includes(n)&&form===4)return 'Wildfire'
 if([5,6,10,11].includes(n)&&[5,7].includes(form))return 'Eclipse'
 if([3,6,9].includes(n)&&[1,3].includes(form))return 'Time fracture'
 return ''
 },
 recording(r){
 if(!r||r.version!==1||![r.n,r.form,r.ally,r.weapon].every((v,i)=>Number.isInteger(v)&&v>=0&&v<=[11,7,3,3][i]))return null
 if(!Array.isArray(r.moves)||r.moves.length>520||!r.moves.every((m,i)=>Array.isArray(m)&&m.length===2&&Number.isInteger(m[0])&&m[0]>=(i?r.moves[i-1][0]:0)&&m[0]<11000&&game.bound(m[1],4)>0))return null
 return {version:1,siege:r.siege===true,look:visitor(r.look),n:r.n,form:r.form,ally:r.ally,weapon:r.weapon,moves:r.moves}
 },
 playback(b,recording){
 while(b.cursor<recording.moves.length&&recording.moves[b.cursor][0]===b.frame)game.act(b,recording.moves[b.cursor++][1])
 game.tick(b)
 },
 scene(n,form,ally,auto=true){
 return {n,form,ally,auto,cursor:0,clash:9,reaction:'',surge:9,time:0,turn:0,cycle:0,period:3.25,phase:1,power:30,hp:100,foe:255+n*6,max:255+n*6,guard:-10,cool:0,freeze:0,skill:0,age:9,hit:4,blocked:false,last:0,chain:0,perfect:0,threat:0,status:'',any:0,replay:[],frame:0,lastStand:false,outcome:'',endTime:0,weapon:0,damage:0}
 },
 act(b,k){
 if(!b||b.outcome||!Number.isInteger(k)||k<1||k>4||b.freeze>0)return false
 if(k===2){
 if(b.guard>b.time-.94)return false
 b.guard=b.time;b.status='Ward raised'
 }else{
 if(b.cool>0||b.age<.48||k===4&&b.power<100||k===3&&b.power<32||k===3&&b.n===10&&b.threat>0)return false
 b.skill=k;b.age=0;b.fired=false;b.cool=k===4?2.15:k===3?1:.62
 if(k===3)b.power-=32
 if(k===4)b.power=0
 b.status=['','Arc strike','','Fusion','Limit break'][k]
 }
 b.replay.push([b.frame,k]);return true
 },
 tick(b){
 const dt=1/60
 if(b.outcome){b.endTime+=dt;return}
 if(b.freeze>0){b.frame++;b.freeze-=dt;return}
 let i=b.n,remain=b.period-b.cycle
 if(b.auto){
 if(remain<((b.turn+i)%3===0?.46:.2)&&b.time-b.guard>1)game.act(b,2)
 else if(b.cool<=0&&b.age>.5)game.act(b,b.power>=100?4:b.power>=52&&b.any===0?3:1)
 }
 b.frame++;b.time+=dt;b.age+=dt;b.hit+=dt;b.cool=Math.max(0,b.cool-dt)
 b.clash+=dt;b.surge+=dt
 if(b.skill&&b.age>=[0,.25,0,.56,1.06][b.skill]&&!b.fired){
 b.fired=true
 const j=b.skill,repeat=b.last===j
 b.chain=repeat?1:b.chain+1
 let damage=[0,9,0,27,57][j]+(b.chain>=3?9:0)+b.weapon
 if(i===1&&b.phase===1&&j===1)damage=4
 if((i===5||i===8)&&repeat)damage=Math.ceil(damage/2)
 if(i===4&&j===1||i===6&&j===1)b.threat=0
 if(j===3){
 b.any++
 b.reaction=game.reaction(i,b.form)
 if(b.reaction){
 b.surge=0
 if(b.reaction==='Steam veil')b.hp=Math.min(100,b.hp+17)
 if(b.reaction==='Conduct')b.power=Math.min(100,b.power+28)
 if(b.reaction==='Eclipse')b.threat=0
 if(b.reaction==='Time fracture')b.cycle=Math.max(0,b.cycle-1.3)
 damage+=b.reaction==='Wildfire'?18:8
 }
 }
 if(j===1&&remain<=.17&&b.time-b.guard>.83){
 b.clash=0;b.cycle=0;damage+=13;b.power=Math.min(100,b.power+18)
 }
 b.last=j;b.damage=damage;b.foe=Math.max(0,b.foe-damage)
 if(j===1)b.power=Math.min(100,b.power+13)
 if(j===3&&b.ally===2)b.hp=Math.min(100,b.hp+14)
 b.status=(b.chain>=3?'Combo! ':j===3?'Fusion ':j===4?'Limit ':repeat&&i===8?'Snared ':'Hit ')+damage
 if(b.clash===0)b.status='Blade clash +13'
 b.freeze=b.clash===0?.125:j===4?.105:.035
 }
 if(b.skill!==4||b.age>2.1)b.cycle+=dt
 if(b.foe<=0)b.outcome='Victory'
 let phase=b.foe/b.max<=.33?3:b.foe/b.max<=.67?2:1
 if(b.phase!==phase){b.phase=phase;b.transition=b.time;b.status=phase===2?'Armor broken':'Final phase';b.cycle=0;b.period=3.25-(phase-1)*.43-(i===1?.24:0)}
 if(!b.outcome&&b.cycle>=b.period){
 let g=b.time-b.guard,perfect=g<=.245,guard=g<=.83
 b.blocked=guard;b.hit=0;b.turn++;b.cycle=0
 if(guard){
 b.status=perfect?'Perfect parry':'Deflected';b.perfect+=+perfect
 b.foe=Math.max(0,b.foe-(perfect?14:5));b.power=Math.min(100,b.power+(perfect?30:14));b.threat=0
 }else{
 b.threat++;let dmg=11+b.phase*3+((i===4||i===2||i===9)?b.threat*3:0)+(i===7&&b.turn%3===0?15:0)+(i===11?9:0)+(i===5&&b.last===4?15:0)
 if(i===0||i===6)b.power=Math.max(0,b.power-22)
 if(i===3)b.foe=Math.min(b.max,b.foe+10)
 b.hp=Math.max(0,b.hp-dmg);b.status='Taken '+dmg
 if(b.hp<=27&&!b.lastStand){b.lastStand=true;b.hp=Math.max(1,b.hp);b.power=100;b.status='Last stand'}
 }
 b.freeze=.09
 }
 if(b.hp<=0||b.time>120)b.outcome='Retreat'
 if(b.foe<=0)b.outcome='Victory'
 }
}
function safeName(s){return typeof s==='string'?s.replace(/[^ A-Za-z0-9_-]/g,'').trim().slice(0,22)||'Volt':'Volt'}
function visitor(v){
 if(!v||!Array.isArray(v.look)||v.look.length!==6||!v.look.every(n=>Number.isInteger(n)&&n>=0&&n<=8)||![v.form,v.dye].every(n=>Number.isInteger(n)&&n>=0&&n<=7))return {form:0,look:[0,0,0,0,0,0],tag:'Volt',dye:0,skin:-1,vest:-1}
 return {tag:safeName(v.tag),form:v.form,dye:v.dye,look:v.look.slice(),skin:game.bound(v.skin,13,-1),vest:game.bound(v.vest,13,-1)}
}
return {...game,sets,forms,colors,boss,tint,powers,hints,loot,zones,actions,events,activities,modes,nature,allies,team,titles,items,rarity,story,paths,endings,visitor,safeName}
})()
if(typeof module!=='undefined')module.exports=Legend
