// Isolated scenes. The review player puts troops and bosses on their marks,
// then advances exactly the same combat simulation used by index.html.
function reviewScenes(W,E){
 let scenes=[]
 const add=(group,title,form,zone,id,frames,contact,note,variant=0)=>scenes.push({group,title,form,zone,id,frames,contact,note,variant})
 let notes=[
 'The spirit dragon catches a bolt between its jaws.',
 'Five afterimages converge on the same target.',
 'A staggered sword barrage falls through five portals.',
 'The rotating shield rings compress into a ram.',
 'The cut lands before the last scarlet trail appears.',
 'A tilted disk crosses in front of a collapsing star.',
 'Three rolling crests lift a curtain of spray.',
 'Radiant wings open as the central blade descends.'
 ]
 for(let i=0;i<8;i++)add('Limit breaks',E.forms[i][0]+'  /  '+W.finishers[i],[0,1,2,3,4,5,6,7][i],[0,2,1,3,1,3,0,3][i],3,209,117,notes[i])
 add('Volt','Chain Arc',0,1,1,109,59,'Three pulses land in sequence. The last one briefly stops the action.')
 add('Allies','Beacon  /  Full relay',6,0,2,219,150,'Pip fires, Kiko cuts, Momo heals and Luma drops a star.')
 for(let z=0;z<4;z++){
 let r=W.realms[z]
 add('Defense',r.ally+'  /  Prism Ward',[0,4,1,7][z],z,0,163,66,['Wing drones charge the guard.','Twin blades brace for the return.','Petals shelter the lantern.','Orbiting stars flare on contact.'][z]+' The counter follows the block.')
 }
 for(let z=0;z<4;z++){
 let r=W.realms[z]
 add('Boss attacks',r.boss+'  /  '+r.attack,[0,4,1,5][z],z,4,118,65,'Open lane. The lantern takes the full hit from '+r.boss+'.')
 }
 for(let j=0;j<3;j++)add('Volt',['Ground lunge','Diving strike','Lightning breath'][j],[4,1,0][j],[1,2,0][j],5,91,47,'A basic attack against an exposed boss.',j)
 for(let z=0;z<4;z++){
 let r=W.realms[z]
 add('Allies',r.ally+'  /  '+r.power,[2,4,1,5][z],z,6,101,49,r.role+' support during an ordinary invasion.')
 }
 for(let z=0;z<4;z++){
 let r=W.realms[z]
 add('Enemy troops',r.enemy+'  /  Rush',[0,4,1,5][z],z,7,156,52,'The first scout hits the lantern. The next is stopped by the ward.')
 }
 function start(n){
 let {zone,form,id,variant}=scenes[n],s=W.start({form,zone,assist:false,auto:false})
 W.preview(s,id<4?id:1)
 if(id>=4){
 Object.assign(s,{enemies:[],started:true,demo:5,demoEnd:5,rt:4.35,assault:id===4?5.43:99,fire:id===5?4.68:99,volley:id===6?4.68:99,move:variant})
 if(id===7){
 let v=58+4*zone
 s.enemies=[.86,1.77].map((sec,j)=>({hp:5,x:90+v*sec,y:j?161:245,age:0,seed:j}))
 }
 }
 return s
 }
 function step(s,n){
 if(scenes[n].id===7&&s.time>1&&s.ward<0)W.cast(s,0)
 W.update(s,1/60)
 }
 return {scenes,start,step}
}
if(typeof module!=='undefined')module.exports=reviewScenes
