'use strict'
// The companion remains the actor. Only ornaments go into the click-through FX canvas.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function route(i,p,area,windows,cursor,scale){
 const {x,y,width:w,height:h}=area,u=clamp(p,0,1)
 const side=Math.min(w*.3,53*scale),lo=x+side,hi=x+w-side,base=y+h,ceiling=Math.min(base,y+100*scale)
 let a=x+w*(.22+.56*u),b=base,pose='run',dir=1
 let options=windows.filter(r=>r.left>=x&&r.right<=x+w&&r.top>ceiling&&r.top<=base).sort((a,b)=>a.left-b.left)
 if(i===0){
 let pts=[{x:lo,y:base},...options.slice(0,4).map(r=>({x:(r.left+r.right)/2,y:r.top})),{x:hi,y:base}]
 let v=u*(pts.length-1),j=Math.min(pts.length-2,Math.floor(v)),k=v-j
 a=pts[j].x*(1-k)+pts[j+1].x*k;b=pts[j].y*(1-k)+pts[j+1].y*k-Math.sin(k*Math.PI)*95*scale;pose=k>.87?'land':k>.5?'glide':'jump'
 }
 if(i===1||i===9){a=x+w*(u<.5?.46-u*.47:.77-(u-.5)*.47);b=base-65*scale;pose='swoop';dir=-1}
 if(i===2){a=cursor.x+Math.sin(u*12)*84*scale;b=cursor.y+60*scale;pose='chase_spark';dir=a>cursor.x?-1:1}
 if(i===3){b-=29*scale;pose='sit'}
 if(i===4){b-=78*scale*clamp((.91-u)*6,0,1);pose=u<.66?'prance':u<.74?'startled':u<.91?'fall':'land'}
 if([5,6,8,10,11].includes(i)){
 let q=options[0];a=x+w*.46
 if(q&&(i===5||i===8)){a=(q.left+q.right)/2;b=q.top}
 else if(i===5)b-=86*scale
 pose=({5:'sit',6:'fire_puff',8:'paw_tap',10:'reach',11:'look_up'})[i]
 }
 if(i===7){a=x+w*(.52+Math.sin(u*Math.PI)*.56);pose=u<.5?'run':'treasure';dir=u<.5?1:-1}
 return {x:clamp(a,i===7?x:lo,i===7?x+w+60*scale:hi),y:clamp(b,ceiling,base),pose,dir}
}
module.exports={route}
