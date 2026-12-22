'use strict'
let stuntFx=null
window.fx.onStunt(v=>{stuntFx=v})
function drawStunt(c){
 const v=stuntFx
 if(!v||![v.i,v.p,v.x,v.y,v.s].every(Number.isFinite))return
 const {i,p,x,y,s}=v,t=p*6,osc=Math.sin(t*4)
 c.save();c.translate(x,y);c.scale(s,s)
 const rect=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x|0,y|0,w,h)}
 const orb=(x,y,r,k,w=0,ry=r)=>{c.beginPath();c.ellipse(x,y,r,ry,0,0,Math.PI*2);if(w){c.strokeStyle=k;c.lineWidth=w;c.stroke()}else{c.fillStyle=k;c.fill()}}
 const line=(x,y,u,v,k,r=1)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=k;c.lineWidth=r;c.stroke()}
 const cyan='#64edff',gold='#ffcb55',red='#ff684f',night='#141437',white='#fff9bf'
 if(i===0||i===2||i===4)for(let j=1;j<13;j++)rect(-j*6,Math.sin(t*6+j)*4-4,3,3,j%2?gold:cyan)
 if(i===1||i===9||i===7){
 for(let j=0;j<3;j++)orb((p<.5?-1:1)*(60-40*Math.sin(Math.PI*p)),-39,15+j*4,[cyan,white,'#b179ff'][j],2,45+j*3)
 }
 if(i===3){
 rect(-80,-2,160,23,night);rect(-77,1,154,13,red);rect(-76,2,152,3,gold)
 for(let j=-2;j<=2;j++){orb(j*27,20,9,night);orb(j*27,20,6,gold);line(j*27,20,j*27+osc*6,20+Math.cos(t*4)*6,night,2)}
 }
 if(i===5){line(12,-28,62,-91,gold,3);line(62,-91,93,46+osc*3,cyan);orb(93,46+osc*3,4,red);orb(93,50,27,cyan,2,4)}
 if(i===6){for(let j=0;j<6;j++)orb(68+Math.cos(j)*10,-4-((t*26+j*4)%20),5,j%2?gold:red,0,8);line(47,-24,82,-24,night,4);orb(64,-28,8,white)}
 if(i===8){rect(34+osc*7,-46,18,24,cyan);for(let j=0;j<9;j++)orb(51+Math.cos(j)*18,-14-(t*28+j*8)%62,3,'#c4fbff',1)}
 if(i===10)for(let j=0;j<Math.floor(p*22);j++)rect(42+j%5*14,-10-10*Math.floor(j/5),13,9,j%2?'#9195cb':night)
 if(i===11){let h=-150+Math.min(142,p*190);orb(61,h-26,19,white,0,7);line(42,h-26,61,h,night);line(80,h-26,61,h,night);rect(50,h-7,22,15,'#aa5528');rect(59,h-7,4,15,gold)}
 c.restore()
}
