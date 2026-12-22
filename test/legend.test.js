'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const L = require('../src/legend/lore')
const {route} = require('../src/legend/dance')
const E = require('../assets/engine/VoltEngine')
test('All 384 boss, form and guardian combinations finish and replay deterministically', () => {
 for (let n=0;n<12;n++) for (let form=0;form<8;form++) for(let ally=0;ally<4;ally++) {
  const b=L.scene(n,form,ally), play=L.scene(n,form,ally,false)
  for (let i=0;i<8000&&!b.outcome;i++) L.tick(b)
  assert.equal(b.outcome,'Victory')
  assert.equal(b.phase,3)
  const rec=L.recording({version:1,n,form,ally,weapon:0,moves:b.replay,look:L.fresh()})
  for(let i=0;i<8000&&!play.outcome;i++) L.playback(play,rec)
  for(const k of ['time','hp','foe','power','outcome','perfect','frame','turn','replay'])assert.deepEqual(play[k],b[k])
 }
})
test('Retreat and last stand when left undefended', () => {
 for(let i=0;i<12;i++) {
  const b=L.scene(i,0,0,false)
  for(let j=0;j<8000&&!b.outcome;j++) L.tick(b)
  assert.equal(b.outcome,'Retreat')
  assert.ok(b.lastStand)
 }
})
test('Perfect parry, blade clash, exhaustion, elemental fusion',()=>{
 let b=L.scene(1,3,0,false); b.cycle=b.period-.12
 assert.ok(L.act(b,2)); assert.ok(!L.act(b,2))
 for(let i=0;i<9;i++)L.tick(b)
 assert.equal(b.perfect,1)
 b=L.scene(2,0,1,false);b.cycle=b.period-.35
 assert.ok(!L.act(b,4)); assert.ok(L.act(b,1))
 for(let i=0;i<18;i++)L.tick(b)
 assert.ok(b.clash<.1); assert.ok(b.foe<b.max-10)
 b=L.scene(2,0,1,false);b.power=32
 assert.ok(L.act(b,3))
 for(let i=0;i<37;i++)L.tick(b)
 assert.equal(b.power,28);assert.equal(b.reaction,'Conduct')
})
test('Save, guest and replay parsers bound data and drop malformed inputs',()=>{
 assert.equal(L.recording({version:1,n:1,form:0,ally:0,weapon:1,moves:[[4,2],[3,2]]}),null)
 assert.equal(L.recording({version:1,n:1,form:0,ally:0,weapon:1,moves:[[0,9]]}),null)
 assert.equal(L.visitor({look:[0,1,8,-1,3,2],tag:'Bad',form:0,dye:1}).tag,'Volt')
 const s=L.clean({tag:'<a>A',path:5,gear:[8,8,33],form:-4,mem:['One',2],heirs:[false]})
 assert.deepEqual(s.gear,[8]); assert.equal(s.path,-1);assert.equal(s.form,0)
 assert.deepEqual(s.mem,['One']);assert.equal(s.tag,'aA')
 assert.deepEqual(L.clean(s),s)
})
test('Branching story unlocks and personality',()=>{
 const s=L.fresh()
 assert.ok(!L.awake(s,8));s.path=2;assert.ok(L.awake(s,8))
 L.gain(s,7,'Hello');assert.equal(L.personality(s),'Protective')
 s.final=1;assert.ok(L.title(s)[5]);assert.ok(L.awake(s,9))
})
test('Desktop stage routes use valid poses on offset screens',()=>{
 const names=new Set(E.animations.map(x=>x.name))
 for (let i=0;i<12;i++) for(let step=0;step<=60;step++) {
  let at=route(i,step/60,{x:-1440,y:100,width:1440,height:780},[{left:-1320,right:-490,top:500}],{x:550,y:-400},2)
  assert.ok(at.x>=-1440&&at.x<=(i===7?120:0));assert.ok(at.y>=100&&at.y<=880)
  assert.ok(names.has(at.pose))
 }
})
test('Invasion preferences, relic sets and backups survive round trips',()=>{
 const first=L.fresh()
 first.first=Date.now();first.gear=[1,2];first.vest=1;first.prism=1;first.invasions=1
 assert.equal(L.setBonus(first),-1)
 first.gear.push(5);assert.equal(L.setBonus(first),1)
 assert.deepEqual(L.clean(JSON.parse(JSON.stringify(first))),first)
 assert.deepEqual(L.clean(null),L.fresh())
})
test('Manual actions and auto moves can share the same recording',()=>{
 const b=L.scene(4,5,1,false),manual=L.scene(4,5,1,false)
 for(let n=0;n<5000&&!b.outcome;n++){
  if(n===450)b.auto=true
  if(n%43===0)L.act(b,1)
  if(n%175===0)L.act(b,2)
  L.tick(b)
 }
 const record=L.recording({version:1,n:4,form:5,ally:1,weapon:0,moves:b.replay,look:L.fresh(),siege:true})
 assert.equal(record.siege,true)
 for(let n=0;n<5000&&!manual.outcome;n++)L.playback(manual,record)
 assert.equal(manual.outcome,b.outcome);assert.deepEqual(manual.replay,b.replay);assert.equal(manual.hp,b.hp)
})
