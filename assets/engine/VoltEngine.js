const VoltEngine=(()=>{
const S=160, pi=Math.PI, tau=2*pi, {cos,sin,round:R,abs:A,min,max,sqrt,hypot}=Math
const colors='000000 0b0a22 17143b 29205a 372e80 5145ad 7165dc a99aff 07516a 078898 0ac7c0 27f4dd 99fff2 f2ffff b99591 e8cfb7 fff3d5 ff9d32 ffe431 ffff94 8a3364 e94b80 ff90af 5489f7 71d6ff 6a379b a95ae0 372349 b66135 e99848 f5ce69 491f51'.split(' ')
let buf,L,transform,box,clips=[]
let marks=[];function dot(x,y,c){let v=transform(x,y);x=R(v[0]);y=R(v[1]);if(x<1||x>158||y<1||y>158){clips.push([x,y]);return}if(!L[y*S+x])marks.push(y*S+x);L[y*S+x]=c}
function circ(x,y,r,c,h=r){for(let a=-Math.floor(r);a<=r;a++)for(let b=-Math.floor(h);b<=h;b++)if(a*a/(r*r)+b*b/(h*h)<=1.08)dot(x+a,y+b,c)}
function ln(x,y,u,v,c,r=0,s=r){let n=max(1,Math.ceil(hypot(x-u,y-v)*1.3));for(let i=0;i<=n;i++){let t=i/n,w=r+(s-r)*t;w>=1?circ(x+(u-x)*t,y+(v-y)*t,w,c):dot(x+(u-x)*t,y+(v-y)*t,c)}}
function path(c,...pts){for(let i=0;i+3<pts.length;i+=2)ln(...pts.slice(i,i+4),c)}
function poly(c,...pts){let ys=pts.filter((x,i)=>i%2);for(let y=Math.ceil(min(...ys));y<=max(...ys);y++){let xs=[];for(let i=0,j=pts.length-2;i<pts.length;j=i,i+=2){let a=pts[i+1],b=pts[j+1];if((a>y)!=(b>y))xs.push(pts[i]+(y-a)/(b-a)*(pts[j]-pts[i]))}xs.sort((a,b)=>a-b);for(let j=0;j+1<xs.length;j+=2)for(let x=Math.ceil(xs[j]);x<=xs[j+1];x++)dot(x,y,c)}path(c,...pts,pts[0],pts[1])}
function layer(f,x=0,y=0,ang=0,scale=1,outline=1){
 marks=[];x+=32;y+=46;L=new Uint8Array(S*S);transform=(u,v)=>[x+scale*(u*cos(ang)-v*sin(ang)),y+scale*(u*sin(ang)+v*cos(ang))];if(!ang)f()
 if(ang){
 let raw=new Uint8Array(160*160),a=cos(ang)*scale,b=sin(ang)*scale
 let minX=159,maxX=0,minY=159,maxY=0
 transform=(u,v)=>[R(u)+80,R(v)+80]
 let prev=dot
 dot=(u,v,c)=>{u=R(u)+80;v=R(v)+80;raw[v*160+u]=c;minX=min(u,minX);maxX=max(u,maxX);minY=min(v,minY);maxY=max(v,maxY)}
 f();dot=prev;L.fill(0)
 let corners=[[minX,minY],[minX,maxY],[maxX,minY],[maxX,maxY]].map(([u,v])=>[x+(u-80)*a-(v-80)*b,y+(v-80)*a+(u-80)*b])
 let xs=corners.map(v=>v[0]),ys=corners.map(v=>v[1])
 for(let i=R(min(...ys))-1;i<=R(max(...ys))+1;i++)for(let j=R(min(...xs))-1;j<=R(max(...xs))+1;j++){
 let u=R(((j-x)*a+(i-y)*b)/(scale*scale))+80,v=R(((i-y)*a-(j-x)*b)/(scale*scale))+80
 let co=raw[v*160+u];if(co){if(i<1||i>158||j<1||j>158)clips.push([j,i]);else {marks.push(i*S+j);L[i*S+j]=co}}
 }
 }
 let t=marks
 if(outline)for(let i of t)for(let d of [-1,1,S,-S])buf[i+d]=outline
 for(let i of t)buf[i]=L[i]
}
function gem(x,y,z=1){poly(8,x-3*z,y-1,x-4*z,y-7*z,x+2*z,y-3*z,x+2*z,y);poly(10,x-3*z,y-6*z,x+1*z,y-3*z,x,y-1,x-2*z,y-2*z);ln(x-3*z,y-6*z,x,y-3*z,12)}
function bolt(x,y,z=1){poly(9,x-5*z,y+6*z,x-2*z,y-1*z,x-7*z,y,x-3*z,y-6*z,x+6*z,y-10*z,x+1*z,y-3*z,x+6*z,y-3*z);poly(11,x-4*z,y+5*z,x,y-2*z,x-6*z,y-1*z,x-2*z,y-6*z,x+6*z,y-10*z,x-1*z,y-3*z,x+5*z,y-3*z);path(12,x-4*z,y-2*z,x,y-6*z,x+5*z,y-9*z)}
function heart(x,y,z=1){for(let [i,r] of ['0110110','1111111','1111111','0111110','0011100','0001000'].entries())for(let [j,k] of [...r].entries())if(+k)for(let a=0;a<z;a++)for(let b=0;b<z;b++)dot(x+(j-3)*z+a,y+(i-3)*z+b,i==1&&j==1?13:i<2?22:i<4?21:20)}
function star(x,y,r,c=12){ln(x-r+1,y,x+r-1,y,c);ln(x,y-r,x,y+r,c);if(r>=3)circ(x,y,1,13)}
function head(p){
 let {X:x,Y:y,angle:a,eye:e,mouth:m,ear:q}=p
 layer(()=>{
 poly(14,-3,-7,-7,-13,-12,-17,-5,-15,0,-11,2,-6)
 poly(16,-11,-16,-5,-14,0,-10,0,-8)
 poly(3,-5,-7,-5,-13,1,-9,3,-12,5,-6,6,-1)
 path(5,-4,-12,1,-8,3,-10,5,-5)
 },x,y,a)
 layer(()=>{
 poly(3,-13,4,-13,-3,-9,-9,-3,-10,3,-7,6,-2,11,-2,11,2,8,5,2,6,-4,6,-11,8,-9,5)
 poly(4,-10,-3,-6,-9,-2,-9,3,-6,5,-1,10,-1,10,2,8,4,4,4,0,2,-6,3)
 poly(2,-8,3,-4,2,0,4,6,5,1,6,-10,7)
 poly(5,-10,-7,-5,-10,0,-8,4,-4,0,-5,-3,-6)
 path(11,-5,-9,-2,-8,1,-5,2,-5,4,-3)
 path(6,7,-1,10,-2,10,0)
 path(1,8,0,9,1)
 poly(1,-6,-4,0,-3,5,0,4,4,-1,4,-4,2)
 if(e=='shut'||e=='happy'||e=='wink'||e=='drowsy'){
 poly(4,-6,-4,2,-2,5,1,4,4,-2,4,-6,2)
 if(e=='happy')path(1,-4,2,-2,0,0,0,3,2)
 else {path(1,-5,0,-2,2,2,2,4,1);if(e=='drowsy')ln(-2,1,2,1,18)}
 }else if(e=='love'){heart(0,0)}
 else if(e=='star'){star(0,0,4,18)}
 else if(e=='dizzy'){path(18,-3,-2,2,3);path(18,-3,3,2,-2)}
 else{
 let w=e=='big'||e=='sad'
 if(w){circ(0,0,4,1);circ(0,0,3,18)}
 else{poly(17,-4,-3,3,0,3,3,-1,3,-3,1);poly(18,-3,-2,3,1,3,3,-1,3,-3,1)}
 let i=e=='back'?-2:e=='big'?0:1
 ln(i,w?-2:0,i,e=='up'?0:2,1,w?1:0)
 dot(i-1,w?-2:0,13)
 }
 if(!['big','happy','sad','love','star'].includes(e)){
 poly(3,-6,-2,-13,-8,-3,-6,4,-2,6,1,-2,-2)
 path(5,-12,-8,-5,-7,3,-3,5,-1)
 }
 poly(5,-10,1,-5,0,-7,2,-12,4);path(6,-10,2,-7,1)
 poly(4,-6,4,-13,7,-10,4)
 if(p.blush)ln(-5,4,-2,4,22)
 if(m>0){poly(1,0,4,9,4,7,6+m,1,6+m,-2,4);poly(20,1,5,8,5,6,5+m,2,5+m);ln(2,5+m,5,5+m,22);ln(1,6+m,7,6+m,4)}
 else path(1,0,4,2,5,8,5,10,3)
 poly(16,3,5,5,5,4,7)
 },x,y,a)
 layer(()=>{
 poly(8,-4,0,-10,-4,-16,-4,-11,0,-14,3,-9,2,-10,6,-6,3)
 poly(10,-5,0,-11,-3,-15,-3,-9,0,-13,2,-8,1,-10,5)
 path(12,-14,-3,-10,-2,-7,0)
 },x-7*cos(a),y-7*sin(a),a+q)
 layer(()=>{
 if([3,4,6,7].includes(V))return;poly(14,-8,-7,-14,-9,-20,-13,-23,-17,-18,-14,-10,-14,-4,-10)
 poly(15,-8,-8,-15,-11,-21,-15,-16,-13,-10,-13,-5,-10)
 poly(16,-19,-14,-12,-14,-6,-11,-10,-10)
 path(14,-15,-13,-16,-11);path(14,-10,-13,-12,-10)
 },x,y,a)
}
function wing(x,y,open,tilt,far=false,flap=null){
 // Joint, wrist and three fingers
 let j=[-11,-8-open*5],k=[-7-open*7,-27-open*13],u=[-35-open*11,-6-open*21],v=[-23-open*10,-2-open*14],w=[-10-open*9,1-open*8]

 if(flap!==null){
 let [a,b,d,e,g,h,l,m,r,t]=[
 [-12,-10,-15,-43,-47,-31,-35,-21,-19,-12],
 [-12,-9,-12,-36,-48,-31,-34,-19,-18,-10],
 [-12,-6,-12,-23,-51,-9,-37,-5,-24,1],
 [-12,-2,-24,4,-47,24,-30,21,-14,15],
 [-9,2,-17,12,-31,34,-15,30,-3,19],
 [-12,1,-22,7,-42,27,-24,25,-9,16],
 [-13,-4,-21,-9,-50,5,-33,9,-18,7],
 [-14,-8,-20,-28,-49,-18,-31,-10,-17,-6]][flap]
 j=[a,b];k=[d,e];u=[g,h];v=[l,m];w=[r,t];tilt=far?.12:0
 }
 if(specialWing(x,y,tilt,k,j,u,v,w,far,flap))return;let mid=(a,b,n)=>[(a[0]+b[0])/2+n,(a[1]+b[1])/2-6]
 let l=mid(u,v,3),r=mid(v,w,2);if(flap>=3&&flap<=5){l[0]-=2;r[0]-=1}
 layer(()=>{
 let lo=far?2:3,hi=far?4:5
 poly(far?8:9,...k,...u,...l,...v,...r,...w,0,0,...j)
 if(!far&&!(flap>=3&&flap<=5)){
 poly(10,k[0]-4,k[1]+5,u[0]+4,u[1]-5,...l,...v,...r,w[0]-3,w[1]-3,j[0]-4,j[1]-1)
 poly(11,k[0]-6,k[1]+7,u[0]+4,u[1]-3,...l,v[0]+1,v[1]-6)
 path(12,u[0]+4,u[1]-4,l[0]-1,l[1]-2,...l)
 }
 if(!far&&flap>=3&&flap<=5){poly(10,k[0],k[1]+2,u[0]+3,u[1]-2,...l,...v,...r,w[0]-2,w[1]-2,j[0],j[1]+2);poly(11,k[0],k[1]+3,u[0]+5,u[1]-4,...l,v[0],v[1]-4)}
 ln(...k,...v,1,1,0);ln(...k,...v,lo)
 ln(...k,...u,1,2,0);ln(...k,...u,lo,1,0);ln(k[0],k[1]-1,u[0]+3,u[1]-4,hi)
 ln(...k,...j,1,2,2);ln(...j,0,0,1,2,2)
 ln(...k,...j,lo,1,1);ln(...j,0,0,lo,1,1)
 path(hi,k[0]+1,k[1],j[0]+1,j[1]-1,0,-1)
 if(V==5||V==2){for(let t of [.25,.48,.76]){let cx=k[0]+(u[0]-k[0])*t,cy=k[1]+(u[1]-k[1])*t;if(V===5){star(cx+1,cy+5,2,12);ribbon(cx,cy,cx-8,cy+3,2,4)}else{ribbon(cx,cy,cx-6,cy-5,2,9)}}}circ(...k,2,hi);dot(k[0],k[1]-1,far?4:7)
 path(lo,-1,0,-5,0,-10,3);ln(-4,0,-9,2,hi)
 },x,y,tilt)
}
function tail(p){
 let {hx:x,hy:y,tx:u,ty:v,curl,sw}=p
 let travel=(i)=>{let t=i/36,h=1-t;return [x*h**3+3*(x-11)*t*h*h+3*(u-8+curl)*t*t*h+u*t**3,y*h**3+3*(y+6+sw)*t*h*h+3*(v+13+sw)*t*t*h+v*t**3]}
 for(let i of [7,14,21]){let [a,b]=travel(i);layer(()=>gem(a+1,b-(6-i/5),1-i/45))}
 layer(()=>{
 for(let i=36;i>=0;i--){let [a,b]=travel(i),r=7-i*.145;circ(a,b,r,3)}
 for(let i=0;i<=36;i++){let [a,b]=travel(i),r=7-i*.145;circ(a,b-r*.28,r*.64,4);if(i<20)ln(a-1,b+r*.66,a,b+r-0.5,i%6==0?8:11,1);if(i%8<4)circ(a,b-r*.55,1,5)}
 })
 tip(p,u,v)
}
function foot(x,y,far){let c=far?2:3;poly(c,x-3,y-1,x-2,y-5,x+3,y-4,x+6,y-1,x+6,y,x-3,y);ln(x-2,y-3,x+3,y-3,far?3:5);for(let i of [0,3,6]){poly(far?15:16,x+i-1,y-2,x+i,y-2,x+i+1,y);dot(x+i-1,y,far?14:15)}}
function leg(p,i){
 let far=i>=2,h=i%2==0,[dx,dy]=p.legs[i],x=(h?p.hx:p.sx)+(far?4:0),y=(h?p.hy:p.sy)+(far?-1:0)
 let fx=R(x+(h?-5:1)+dx+(far&&p.sx<69?4:0)),fy=R(86+dy+p.lift-(far?2:0))
 let a=R(x*.53+fx*.47+(h?3:-3)),b=R((y+fy-3)*.5+(h?-1:0)),c=far?2:3
 layer(()=>{
 ln(x,y,a,b,c,V===3?8:h?6:4,V===3?7:h?5:3);ln(a,b,fx,fy-3,c,3.4,2.7)
 if(!far){ln(x+1,y-2,a+1,b-1,4,h?4:3,2);ln(a+1,b+1,fx+1,fy-4,4,2,1);ln(a,b+2,fx+1,fy-4,5);ln(x-2,y+1,a-1,b,5,1,1)
 if(h){path(11,x+5,y-4,x-1,y,x+1,y,x-3,y+4);path(12,x+4,y-4,x,y-2);dot(x-1,y-1,11);dot(x,y+1,11)}
 }
 foot(fx,fy,far)
 })
}
function torso(p){
 let {hx:x,hy:y,sx:u,sy:v,X,Y}=p,nx=X-6,ny=Y+3
 for(let i=0;i<4;i++){let t=(i+1)/5;layer(()=>gem(x+(u-x)*t,y+(v-y)*t-8))}
 layer(()=>{
 ln(x,y,u,v,3,V===3?13:9,V===3?14:10)
 ln(x,y-2,u,v-2,4,6,7)
 ln(x,y+6,u,v+6,8,3,4)
 ln(x+4,y+7,u,v+7,10,2,3)
 ln(u,v,nx,ny,3,10,6)
 ln(u-1,v-4,nx-2,ny,4,6,4)
 ln(u+3,v+3,nx+2,ny,8,7,5)
 ln(u+4,v+3,nx+3,ny,10,6,4)
 ln(u+5,v+2,nx+4,ny,11,4,3)
 for(let i=0;i<3;i++){let t=.17+i*.3,a=u+(nx-u)*t,b=v+(ny-v)*t;path(8,a+1,b-1,a+6,b+1,a+9-i,b+3)}
 path(5,x-5,y-5,x+1,y-8,x+6,y-8,x+4,y-6)
 path(5,u-7,v,u-3,v-4,u-2,v-3,u+1,v-6)
 })
}
const names=[
'idle blink look_up look_back sniff stretch shake yawn',
'walk run sneak prance hop jump land skid',
'takeoff fly hover glide dive swoop air_brake descend',
'sit_down sit stand_up lie_down sleep dream nightmare wake_up',
'pet happy purr love shy sad angry startled',
'curious confused dizzy bored laugh cry annoyed proud',
'picked_up drag fall bounce wall_climb ledge_peek reach paw_tap',
'eat drink beg play_ball chase_spark treasure read music',
'charge lightning_breath fire_puff sneeze roar wing_display sparkle celebrate'
].map(row=>row.split(' '))
const groups=['At rest','On foot','In flight','Bedtime','Affection','Expressions','Desktop','Playtime','Storm magic']
const rates=[[6,9,7,7,9,7,14,6],[10,15,8,11,11,10,12,12],[11,12,10,8,12,11,12,9],[9,6,9,9,4,5,9,7],[8,9,10,7,7,7,10,11],[7,7,10,6,12,7,10,7],[9,10,10,13,11,7,9,11],[10,8,8,10,12,7,6,9],[11,11,10,12,10,9,10,11]]
const once='blink look_up look_back sniff stretch shake yawn hop jump land skid takeoff swoop air_brake descend sit_down stand_up lie_down wake_up pet love shy startled confused dizzy laugh bounce reach paw_tap treasure lightning_breath fire_puff sneeze roar wing_display sparkle celebrate'.split(' ')
function draw(id,f){
 let row=id>>3,n=names.flat()[id],t=f*pi/4,s=sin(t),c=cos(t),b=R(s),z=sin(t*2),w=cos(t*2),k=(1-c)/2,h=f/7,H=1-h,d=R(2*s),g=R(3*c),U=[0,.1,.35,.8,1,1,.65,.25][f]
 let p={hx:40,hy:69,sx:60,sy:68-b,X:76,Y:51-b,angle:0,ear:0,eye:'normal',mouth:0,tx:13+R(2*s),ty:38+g,curl:0,sw:b,ta:.12*s,open:0,tilt:.035*s,lift:0,legs:[[0,0],[0,0],[0,0],[0,0]]}
 let set=o=>Object.assign(p,o),E=e=>p.eye=e,M=m=>p.mouth=m
 function move(ax,ay){p.hx+=ax;p.sx+=ax;p.X+=ax;p.tx+=ax;p.hy+=ay;p.sy+=ay;p.Y+=ay;p.ty+=ay;p.lift+=ay}
 function sit(a=1){set({hx:40+R(3*a),hy:69+R(8*a),sx:60-R(4*a),sy:68-b-R(3*a),X:76-R(7*a),Y:51-b-R(8*a),ty:38+g+R(25*a),tx:13+d,tilt:-.22*a+.035*s,legs:[[7*a,0],[3*a,0],[8*a,0],[4*a,0]]})}
 function bed(a=1){set({hy:69+R(7*a),sy:68-b+R(8*a),sx:60-R(3*a),X:76-R(2*a),Y:51+R(27*a)-b,angle:.1*a,ty:38+g+R(37*a),tx:13+d,tilt:-.13*a+.028*s,open:-.5*a,ear:.3*a,legs:[[7*a,0],[9*a,0],[4*a,0],[10*a,0]]});if(a>.66)E('shut')}
 function air(){set({hy:61+d,sy:59+d,X:77,Y:49+d,tx:11,ty:60-g,ta:-.48,sw:2*s,legs:[[-7,-8+d],[-5,-12+d],[-5,-11+d],[-2,-10+d]],open:.82+.16*c,tilt:.03+.61*c})}
 function gait(speed,height){p.legs=Array.from({length:4},(_,i)=>{let a=t+[pi,0,0,pi][i];return [R(speed*cos(a)),R(min(0,height*sin(a)))]});p.hy+=R(w);p.sy=68+R(w);p.Y=51+R(w)}
 switch(n){
 case 'blink':if(f==3||f==4)E('shut');else if(f==2||f==5)E('drowsy');p.ear=.28*k;break
 case 'look_up':set({angle:-.48*k,Y:p.Y-R(5*k),X:76-R(4*k),ear:-.2*k});if(k>.3)E('up');break
 case 'look_back':set({angle:-.17*k,X:76-R(9*k),Y:p.Y-R(4*k),ear:.4*k,tx:14+R(6*k),ty:39-R(8*k)});if(k>.25)E('back');break
 case 'sniff':set({angle:.43*k,X:76+R(4*k),Y:p.Y+R(16*k+2*z),sy:68+R(5*k),ear:.2*z});break
 case 'stretch':set({angle:.23*k,hy:69-R(6*k),sy:68+R(9*k),Y:p.Y+R(16*k),X:76+R(3*k),ty:39-R(13*k),tilt:.31*k,legs:[[-4*k,0],[12*k,0],[-4*k,0],[12*k,0]]});if(k>.5)E('happy');break
 case 'shake':set({X:76+R(z*4),angle:.37*z,ear:.42*w,tilt:.14*w,ta:.38*z});E('shut');break
 case 'yawn':sit();M(R(6*k));p.angle=-.35*k;if(k>.2)E('shut');break
 case 'walk':gait(6,5);p.ty=48+g;break
 case 'run':{
 let stride=[[12,0],[5,0],[-3,0],[-11,0],[-13,-6],[-5,-10],[5,-8],[11,-5]]
 set({hy:68+R(3*s),sy:69+R(3*c),X:79,Y:60+R(4*c),angle:.1,tx:10,ty:57+R(6*s),ta:-.38,tilt:-.35+.12*c,open:-.17,legs:[4,0,3,7].map(i=>stride[(f+i)%8])});break}
 case 'sneak':gait(8,4);p.sy+=6;p.hy+=5;p.Y+=12;p.ty+=25;p.tilt-=.24;E('drowsy');break
 case 'prance':gait(7,12);p.angle=-.22;p.Y-=5;p.ty-=8;p.open=.25;E('happy');break
 case 'hop':case 'jump':{let a=n=='hop'?.58:1,dy=R([0,5,-5,-15,-19,-14,-4,4][f]*a)
 if(dy<0)move(0,dy);else{p.Y+=dy;p.sy+=dy;p.hy+=dy}
 p.legs=[[R(-8*s*a),-5*k],[R(9*s*a),-7*k],[-6*s*a,-2*k],[6*s*a,-3*k]];p.angle=-.32*s;p.tilt=-.07+.24*s;p.open=k*.25;p.ty+=R(11*k);break}
 case 'land':case 'bounce':{let dy=(n=='land'?[-11,-5,1,7,5,2,-1,0]:[3,-7,-10,-6,3,-3,-4,0])[f];if(dy<0)move(0,dy);else{p.Y+=2*dy;p.hy+=dy;p.sy+=dy}p.tilt=.33*H;p.open=.65*H;E(f==3?'shut':'normal');break}
 case 'skid':set({hy:74,sy:69-R(3*k),angle:-.3*k,legs:[[7,0],[11,0],[6,0],[9,0]],ty:48-g,open:.37*k});E('big');break
 case 'takeoff':air();move(0,[9,12,9,5,3,1,-2,-5][f]);p.legs=p.legs.map(([x,y])=>[x*h,y*h]);p.lift=R(-6*h);p.angle=-.22;p.tilt=.53*c;p.open=.85*h;break
 case 'fly':air();p.flap=f;p.legs=[[-12,-13+d],[-6,-14+d],[-12,-16+d],[-7,-15+d]];p.Y+=3;break
 case 'hover':air();p.tilt=.63*cos(2*t);p.open=.6+.23*w;p.X-=5;p.Y-=6;p.sy-=4;p.hy+=4;p.ty+=9;p.legs[0]=[-1,-5];p.legs[1]=[1,-8];break
 case 'glide':air();set({tilt:.27+.07*s,open:.97,X:79,Y:55+b,ty:54-g,legs:[[-12,-12],[-7,-13],[-8,-14],[-2,-13]]});break
 case 'dive':air();set({tilt:.59+.04*s,open:.26,hx:38,hy:51+b,sy:61+b,angle:.45,Y:66+d,ty:34+g,ta:.25,legs:[[-11,-22],[-6,-12],[-7,-21],[-2,-12]]});break
 case 'swoop':air();move(0,R(-2+7*k));p.angle=.42*s;p.Y+=R(10*s);p.ty-=R(16*s);p.tilt=.5-.75*k;break
 case 'air_brake':air();set({X:70,Y:42+b,angle:-.2,sy:56,hy:64,ty:63+g,legs:[[7,-9],[10,-10],[5,-11],[9,-9]],tilt:.48-.58*k});E('big');break
 case 'descend':air();move(0,R(7*h));p.legs=p.legs.map(([x,y])=>[x*H,y*H]);p.tilt=.44*w*H;p.open=.87*H;break
 case 'sit_down':sit(h);break
 case 'sit':sit();break
 case 'stand_up':sit(H);break
 case 'lie_down':bed(h);break
 case 'sleep':bed();p.ty=76+b;p.Y=78-R(k);p.sy=76-R(k);break
 case 'dream':bed();p.ear=.22*z;p.ty-=6;p.legs[1]=[9+d,-2+2*w];E('happy');break
 case 'nightmare':bed();p.X+=R(2*z);p.ear=.42*w;p.ty-=R(8*k);M(1);break
 case 'wake_up':bed(H);p.Y-=R(7*k);p.angle-=.4*k;M(R(4*k));if(f<6)E(f==5?'drowsy':'shut');break
 case 'pet':p.angle=-.27*k;p.Y+=R(k*3);p.ear=.31*z;E('happy');p.blush=true;break
 case 'happy':p.ear=.24*s;p.ty=39+R(8*z);p.tilt=.14*s;M(2+b);E('happy');break
 case 'purr':bed();p.Y-=4;p.ty-=4;p.angle=-.09+.05*z;p.ear=.12*w;E('happy');p.blush=true;break
 case 'love':sit();p.angle=-.18*k;E('love');p.blush=true;break
 case 'shy':sit();p.angle=.35*k;p.Y+=R(k*8);p.legs[1]=[5*k,-22*k];E('shut');p.blush=true;break
 case 'sad':sit();p.angle=.34;p.Y+=9;p.ear=.55;p.tilt-=.15;p.ty=75+d;E('sad');break
 case 'angry':p.angle=.17;p.Y+=6;p.X+=R(z);p.open=.24+.09*s;p.tilt=.12;p.ty=32+R(z*5);M(1);break
 case 'startled':move(0,-R(9*U));p.legs[1]=[5*U,-8*U];p.open=.36*U;p.ear=.38*U;p.angle=-.28*U;E('big');M(R(3*U));break
 case 'curious':sit();p.angle=-.1+.22*s;p.ear=.32*c;E('big');break
 case 'confused':p.X-=R(4*k);p.angle=.3*s;p.ear=.3*w;E('back');break
 case 'dizzy':p.X+=R(4*s);p.Y+=R(4*c);p.angle=.23*s;p.ear=.4;p.ty=54-g;E('dizzy');break
 case 'bored':bed();p.Y-=4;p.ty-=8;p.ear=.4;E(f==5?'shut':'drowsy');break
 case 'laugh':sit();p.angle=-.25+.16*z;p.Y+=R(3*w);M(R(3+2*z));E('happy');break
 case 'cry':sit();p.angle=-.25;p.Y+=R(2*z);M(3+b);E('shut');p.ear=.35;break
 case 'annoyed':p.ear=.33*z;E('drowsy');p.ty+=R(14+6*z);p.angle=.09;break
 case 'proud':p.sy-=4;p.Y-=7;p.angle=-.27;p.tilt=.17+s*.04;p.open=.19;E(f>=3&&f<6?'shut':'normal');break
 case 'picked_up':case 'drag':{let a=n=='drag'?1:.45;move(0,-9);p.X-=4;p.Y+=R(6*a);p.angle=.22*a;p.ty=52+g;p.tilt=-.28+.06*s;p.legs=[[-7*a+5*s,4],[5*a+4*s,2],[-6*a-4*s,3],[4*a-3*s,3]];E(a==1?'dizzy':'big');break}
 case 'fall':move(0,-6);p.ty=23+g;p.angle=.23;p.Y+=6;p.open=.33;p.tilt=.36+.04*s;p.legs=[[-8,-6+d],[10,-7-d],[-6,-6-d],[12,-7+d]];E('big');M(3);break
 case 'wall_climb':set({hx:59,hy:71+d,sx:71,sy:53+d,X:77,Y:34+d,angle:-.48,tx:25,ty:72+g,ta:-.68,tilt:-.34,legs:[[28,-16+7*s],[13,-44-7*s],[24,-16-7*s],[9,-38+7*s]]});break
 case 'ledge_peek':bed();p.Y=68-d;p.X=72;p.angle=-.14;p.ty=70+g;p.legs[1]=[7,-1];E(f==5?'shut':'big');break
 case 'reach':p.legs[1]=[20*k,-18*k];p.X+=R(k*3);p.angle=.06;p.sy-=R(3*k);break
 case 'paw_tap':p.legs[1]=[13,-R(12*k)];p.Y+=7;p.angle=.33;break
 case 'eat':p.angle=.45*k;p.Y+=R(21*k);p.sy+=R(6*k);M(R(3*k));E(k>.6?'happy':'normal');break
 case 'drink':p.angle=.43;p.Y=70+d;p.sy=74;p.ear=.15*s;M(1+b);break
 case 'beg':sit();p.legs[1]=[9,-14+d];p.legs[3]=[10,-15-d];p.angle=-.31;E('big');break
 case 'play_ball':p.legs[1]=[9,-9+g];p.Y+=R(6*c+6);p.angle=.16+.2*c;E('big');break
 case 'chase_spark':gait(9,8);p.Y-=R(k*7);p.angle=-.45*k;E('star');break
 case 'treasure':sit();p.angle=.31;p.Y+=7;E('star');break
 case 'read':sit();p.angle=.45+.05*c;p.Y+=11;E(f==4?'shut':'normal');break
 case 'music':sit();p.angle=.22*s;p.Y+=R(3*w);p.legs[1]=[4,-3+3*z];E('happy');break
 case 'charge':p.sy+=5;p.hy+=4;p.Y+=6;p.angle=.18;p.open=.47+.06*z;p.tilt=.11;p.tx+=3;E('shut');break
 case 'lightning_breath':case 'fire_puff':p.X-=R(6*U);p.Y-=R(6*U);p.angle=-.75*U;p.open=.3*U;M(R(5*U));break
 case 'sneeze':p.angle=[0,-.14,-.45,-.48,.35,.48,.22,0][f];p.Y+=R([0,-3,-6,-7,10,10,5,0][f]);if(f>1&&f<7)E('shut');M([0,2,3,1,4,3,1,0][f]);break
 case 'roar':p.angle=-.65*U;p.Y-=R(6*U);M(R(6*U));p.open=.69*k;p.tilt=.16;break
 case 'wing_display':p.open=.97*k;p.tilt=.34*k;p.angle=-.22*k;p.ty=43+g;break
 case 'sparkle':p.ty=33+g;p.tilt=.2*k;p.open=.27*k;E('star');break
 case 'celebrate':move(0,-R(10*k));p.angle=-.3*k;p.open=.32*k;p.tilt=.12;p.legs[1]=[10*k,-13*k];M(3);E('happy');break
 }
 buf=new Uint8Array(S*S)
 clips=[];morph(p,n,f,s,c);if(VoltEngine.pose)VoltEngine.pose(p);VoltEngine.joints=p;let {X,Y,sx,sy,open,tilt}=p;ambient(p,f,s,c)
 leg(p,2);leg(p,3)
 if(open>.27&&V!==3&&V!==4)wing(sx+4,sy-5,open*.89,tilt+.19,true,p.flap)
 tail(p);torso(p);leg(p,0);leg(p,1);gearBody(p);if((V!==3&&V!==4)||p.flap!=null||open>.51)wing(sx-2,sy-5,open,tilt,false,p.flap);back(p,f,s,c);collar(p,f,s,c);mane(p);head(p);crest(p,f);wear(p,f,s,c)
 if(!VoltEngine.pose)effects(n,p,f,s,c,k,h,z)
 if(clips.length)throw Error([V,n,f,clips.length,clips[0]])
 return buf
}

function effects(n,p,f,s,c,k,h,z){
 let {X:x,Y:y}=p,d=R(s*2),u=R(c*3)
 function drop(x,y){poly(23,x,y-4,x+2,y,x+1,y+2,x-1,y+2,x-2,y);ln(x-1,y,x-1,y+1,12)}
 function note(x,y){circ(x,y,2,11);path(11,x+1,y,x+1,y-7,x+5,y-5,x+5,y-4)}
 function cloud(x,y,r,col){circ(x,y,r,col);circ(x-r,y+1,.7*r,col);circ(x+r,y+1,.8*r,col)}
 function flame(x,y,r){poly(21,x-r,y+1,x-2,y-r,x+1,y-r*2,x+1,y-r,x+r,y-2,x+r,y+2,x,y+r);circ(x,y,r-1,17);circ(x-1,y+1,max(1,r-2),18);dot(x,y,16)}
 function sparks(){for(let i=0;i<5;i++){let v=(f+i*3)%8;star([9,29,52,74,88][i],[24,37,25,16,31][i]-v,1+R(2*sin(pi*v/8)),i%2?11:18)}}
 layer(()=>{
 switch(n){
 case 'sniff':case 'sneeze':if(n=='sniff'&&f>1&&f<7){let a=x+10;path(12,a,y+2,a+2,y,a+2,y-3)}else if(n=='sneeze'&&f>3&&f<7){for(let i=0;i<3;i++)cloud(86+i*2,y+7+(f-4)*3-i*4,2+i%2,24)}break
 case 'skid':case 'land':case 'bounce':case 'run':if(n=='run'||f>=2&&f<=6)for(let j=0;j<3;j++){let a=(f+2*j)%8;cloud(26-2*a,85-a,1+a%3,15)}break
 case 'dive':case 'glide':case 'fall':case 'drag':for(let i=0;i<3;i++){let a=(f*2+5*i)%16,b=14+17*i;if(n=='fall')ln(b,37-a,b,30-a,24);else ln(b,26-a,b+7,26-a+(n=='dive'?6:0),24)}break
 case 'sleep':case 'dream':case 'nightmare':
 if(n=='sleep'){for(let i=0;i<2;i++){let v=(f+4*i)%8,a=80+R(v*.8),b=61-v*3,r=2+Math.floor(v/3);path(12,a-r,b-r,a+r,b-r,a-r,b+r,a+r,b+r)}}
 else if(n=='dream'){circ(75,58,1,13);circ(79,53,2,12);cloud(76,41+d,9,13);heart(76,41+d,2)}
 else{drop(69,64+d);path(26,77,53+d,73,49,79,45,76,39,84,43,79,49,83,52)}
 break
 case 'pet':case 'love':for(let i=0;i<(n=='pet'?1:3);i++){let v=(f+i*3)%8;heart([81,60,42][i]+d,[26,19,31][i]-v*2,v<5?2:1)}break
 case 'sad':drop(x+1,y+5+(f*2)%14);break
 case 'angry':case 'annoyed':{let a=x-4,b=y-20+u;for(let i of [-1,1])for(let j of [-1,1])path(21,a+5*i,b+j,a+2*i,b+2*j,a+i,b+5*j);break}
 case 'startled':if(f>0&&f<7){ln(86,16-u,86,24-u,18,2,1);circ(86,29-u,1,18)}break
 case 'curious':case 'confused':{let a=x+7,b=y-25+d;path(18,a-3,b-1,a-3,b-3,a+2,b-3,a+3,b,a,b+2,a,b+4);circ(a,b+7,1,18);break}
 case 'dizzy':for(let j=0;j<3;j++){let t=(f/8+j/3)*tau;star(69+R(cos(t)*16),24+R(sin(t)*5),3,18)}break
 case 'bored':if(f>3){circ(87,68-f,2,24);dot(87,67-f,13)}break
 case 'laugh':for(let i=0;i<3;i++)ln(83,32+6*i+d,88,28+7*i+d,18,1,0);break
 case 'cry':for(let i=0;i<4;i++){let v=(f+2*i)%8;drop(x+4+2*v,y+3+R(.38*v*v)-v)}break
 case 'proud':star(86,y-12,3+d,18);break
 case 'picked_up':path(12,48,22,52,17,56,22);ln(52,18,52,29+d,11);break
 case 'ledge_peek':poly(4,44,85,89,85,89,89,44,89);ln(44,85,89,85,7);ln(68,85,76,85,16);break
 case 'paw_tap':if(f<2||f>6)star(83,82,3,18);break
 case 'eat':circ(83,82,5,21);circ(86,82,4,21);ln(84,78,86,75,28);ln(84,78,81,76,10,1,0);dot(80,81,13);if(f>3){dot(89,77-u,30);dot(78,76+d,17)}break
 case 'drink':poly(4,74,81,92,81,89,87,77,87);ln(74,81,92,81,24);ln(77,82,89,82,23);ln(79,83,80,86,6);ln(84,78+d,85,80,22,1,1);break
 case 'beg':heart(82,21+d);break
 case 'play_ball':circ(83,64+R(15*c),7,21);circ(81,62+R(15*c),4,22);ln(77,65+R(15*c),88,61+R(15*c),16,1,1);dot(81,60+R(15*c),13);break
 case 'chase_spark':star(87+d,28+u,4,18);dot(79,30+u,19);break
 case 'treasure':for(let i of [74,82,89])for(let j=0;j<(i==82?4:2);j++){ln(i-3,86-j*3,i+3,86-j*3,28);ln(i-3,85-j*3,i+3,85-j*3,18);dot(i-2,85-j*3,13)}star(85,69+u,3,18);break
 case 'read':poly(28,66,66,78,69,90,66,89,82,78,85,67,82);poly(16,67,64,78,68,89,64,88,79,78,82,68,79);ln(78,68,78,82,14);for(let i of [69,73,77]){ln(69,i,75,i+1,14);ln(81,i+1,86,i,14)}ln(82,79,82,84+d,21);break
 case 'music':note(83,23+d);note(51,15+u);note(30,26-d);break
 case 'charge':case 'lightning_breath':case 'fire_puff':
 if(n=='charge'){for(let j=0;j<3;j++){let a=16+j*29;path(11,a,48+d,a+6,36+u,a+1,38-u,a+7,26+d);star(a+6,26+d,2,13)}}else if(f>=2&&f<=6){
 let a=x+10,b=y-3
 if(n=='lightning_breath'){let line=[a,b,87,29+d,81,32+d,91,10+u];for(let j=0;j<6;j+=2)ln(...line.slice(j,j+4),10,2,2);path(13,...line);star(90,10+u,4,12)}
 else{for(let j=0;j<4;j++)flame(min(89,a+j*3), b-6*j+d,3+j%2);star(86,14+u,2,17)}
 }break
 case 'roar':if(f>1&&f<7)for(let i of [0,1,2])ln(82,29+i*5,85+i*3,21+i*6+d,16,1,0);break
 case 'sparkle':sparks();break
 case 'celebrate':for(let i=0;i<15;i++){let a=6+(i*17)%85,v=(f*6+i*7)%51;ln(a,6+v,a+(i%3)-1,8+v,[11,18,21,7][i%4])}break
 }
 })
}
let V=0,G=[],F=0
const forms=[
 ['Volt','Infant',1,'The first spark','A curious little dragon with a habit of falling asleep on the taskbar.',[0,0,0,0,0,0],1],
 ['Dash','Juvenile',5,'Static sprint','A cobalt runner with a split crest. Give him a trail to chase and he forgets to stop.',[0,0,1,0,0,1],1.1],
 ['Striker','Teen',12,'Overdrive','Aerial acrobat with swept horns and blade-shaped flight feathers. Loves to race the cursor.',[0,1,0,2,0,0],1.22],
 ['Bastion','Adult',20,'Thunder guard','A basalt guardian with curled ram horns. He plants his feet and keeps watch during focus time.',[0,0,0,1,0,2],1.42],
 ['Ronin','Adult',20,'Scarlet flash','A wandering duelist. Scarlet horns and a windblown silver mane mark his path.',[0,0,4,4,1,3],1.38],
 ['Nox','Adult',20,'Moonwalk','A midnight companion with torn nebula wings. His wisps drift along the screen after dark.',[2,0,3,0,0,4],1.36],
 ['Tide','Adult',20,'Tidal pulse','A reef dragon with coral antlers and tidal fins. Collects pearls and nudges you to take breaks.',[0,0,2,0,0,5],1.37],
 ['Zenith','Legend',35,'Solar eclipse','The sky opens for a six-winged dragon. Every path can reach this form.',[1,0,5,5,0,6],1.5]
]
const slots=['Head','Face','Neck','Armor','Back','Aura']
const catalog=[
 ['Bare','Solar halo','Moon arc','Royal crown','Songkok','Witch hat','Street cap','Sprout','Party hat'],
 ['Bare','Pulse visor','Shades','Monocle','Blush','Eye patch','Bandage','Star lens','Headset'],
 ['Bare','Red scarf','Pearls','Moon chain','War cord','Sun pendant','Bell','Bow tie','Fur collar'],
 ['Bare','Citadel','Night racer','Jade scale','Shogun','Seraph','Street jacket','Ranger','Frostguard'],
 ['Bare','Katana','Satchel','Twin pennants','Rose cape','Rocket pack','Frost lance','Banner','Sun shield'],
 ['Bare','Speed','Storm','Embers','Wisps','Bubbles','Sunlight','Hearts','Snow']
]
const pigments=['Original','Ruby','Gold','Jade','Glacier','Violet','Rose','Silver']
const formColors=['','101945 172d78 2151b2 3875ea 52a6ff b3dfff 084c83 0971b5 0ecbef 23fafd d8ffff','160e36 30205c 573096 7652cc 9876ff d5bbff 095372 1977b4 00bccb 3bf9f1 d2ffff','171727 292536 393548 535063 77768b b2adc3 913923 cb5619 ff9222 ffc744 fff4aa','1b1126 291932 42314b 604762 826589 dabaee 8b0e32 c11d35 f3383c ff6747 ffd5ab','170f2e 281544 412468 66368d 9b63d4 ddacff 461471 6426a1 9944df ce83fc fde7ff','0a343e 10505b 197776 35b79c 82e2b8 e5ffca 155984 1485ac 34c2ca 8cf5d9 ffffdf','4a4778 756eaa a39fd2 c7c5ea ebe9ff ffffff 155497 3377cb 37bafd 72e8ff efffff']
const dye=['','6c1431 c02843 f55058 ffa68c','8d411b ce7420 ffb42a fff4a1','125c51 149e79 39e6aa d1ffbc','184a81 1b8bce 4dddfc d4ffff','44226f 7636c2 b580ff f2d9ff','7c285e c83b81 ff81ba ffe1ef','4a4d77 8d97be cbd1e7 ffffff']
function palette(v,t){
 let b=[...colors];if(v)b.splice(2,11,...formColors[v].split(' '))
 b.push(...'652337 b92242 f3424c ff9980 82421b cd7629 ffb731 fff1a2 343354 7f81a8 cdd3ec ffffff 03494c 04817f 21cbae c4fff3 341958 6c37ad b575fa f9d3ff 152143 204d93 3384ed 65edff 632448 c83f7b ff82a9 ffd6e1 381f29 815237 b67e4a f9ce89'.split(' '))
 if(t)for(let i of [32,36,40,44,48,52,56,60])b.splice(i,4,...dye[t].split(' '))
 return b.map((x,i)=>i?[parseInt(x.slice(0,2),16),parseInt(x.slice(2,4),16),parseInt(x.slice(4),16),255]:[0,0,0,0])
}
function morph(p,n,f,s,c){
 let a=[0,2,6,3,8,7,8,10][V],low=max(0,min(1,(76-p.sy)/7))
 if(p.Y>65)low*=.28
 p.X+=V?R(low*(V>2?5:2)):0;p.Y-=R(a*1.5*low);p.sy-=R(a*low);p.hy-=R(.63*a*low);p.hx-=V>2?4:0;p.tx-=V>2?9:0
 if(V==1)p.open-=.18
 if(V==2||V==5||V==7)p.open+=.23
 if(V==3){p.X+=4;p.ty+=4}
 if(V==4){p.tx-=3;p.Y-=R(3*low)}
 if(V==6){p.X+=2;p.ty+=R(6*s)}
 if(V==7){p.tx-=3;p.Y-=R(2*low)}
}
function ribbon(x,y,u,v,w,c){
 let a=Math.atan2(v-y,u-x),l=hypot(u-x,v-y)
 poly(c,x,y,x+(u-x)*.45-sin(a)*w,y+(v-y)*.45+cos(a)*w,u,v,x+(u-x)*.4+sin(a)*w,y+(v-y)*.4-cos(a)*w)
 ln(x,y,u,v,c+1,w*.55,0);ln(x,y,(x+u)*.5,(y+v)*.5,c+2)
}
function moon(x,y,r,c){
 for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(i*i+j*j<=r*r&&(i+r*.42)**2+(j+r*.2)**2>(r*.85)**2)dot(x+i,y+j,i>r*.6?c+2:c+1)
}
function mane(p){
 if(V<1)return
 layer(()=>{
 if(V===4||V===7||V===6){
 let col=V===6?9:V===4?41:4
 for(let i=4;i>=0;i--){let k=-5+i*4,j=-25-(i%3)*4
 ribbon(-9,k,j,k+i*3-5,4,col);path(col+2,-11,k-1,j+7,k+i*3-5,j-2,k+i*3-7)}
 }else if(V===5||V===2){
 for(let i=0;i<4;i++)ribbon(-9,i*3-3,-30+i*2,6*i-7,3,4)
 }else if(V===3){for(let i=0;i<3;i++)ribbon(-9,4+i*4,-23,8+i*6,4,9)}
 else {ribbon(-6,0,-25,-10,4,9);ribbon(-7,5,-23,12,3,9)}
 },p.X,p.Y,p.angle)
}
function crest(p,f){
 if(!V)return
 layer(()=>{
 switch(V){
 case 1:for(let i=0;i<3;i++)ribbon(i*5-7,-7,i*6-18,-22+i*2,3,9);break
 case 2:ribbon(-6,-9,-30,-21,3,5);ribbon(-2,-8,-14,-24,2,9);ribbon(-13,2,-30,5,2,9);break
 case 3:
 for(let i=0;i<36;i++){let a=-.23-i*.145,r=14-i*.25,x=-16+cos(a)*r,y=-7+sin(a)*r
 circ(x,y,5-i*.096,i%5?14:2);circ(x,y-1,4-i*.09,15);circ(x,y-3,2-i*.04,16)}
 ribbon(-4,-4,-17,-17,3,9);break
 case 4:
 for(let i of [-1,1]){let x=i*5-2;poly(8,x,-6,x-4,-16,x-11,-19,x-17,-30,x-9,-22,x-1,-19,x+2,-8);path(10,x+1,-8,x-2,-18,x-10,-21,x-17,-30);ln(x,-13,x-3,-18,11)}
 break
 case 5:ribbon(-3,-8,-24,-18,3,5);path(12,-8,-9,-14,-14,-20,-15);break
 case 6:for(let i of [-1,1]){let x=i*6-3;ln(x,-7,x-6,-17,21,2,1);path(22,x-6,-17,x-16,-21,x-17,-26);path(22,x-6,-17,x-5,-24,x-8,-28);path(22,x-12,-19,x-12,-24);circ(x-17,-26,1,16)}
 path(15,8,4,14,8,13,15,8,20,9,24,13,23);path(16,6,4,9,10,6,16,7,18);break
 case 7:ribbon(-5,-6,-29,-23,4,36);ribbon(0,-7,-11,-25,3,37);ribbon(2,-6,2,-19,2,36);circ(-5,-7,3,38);circ(-5,-7,2,11);dot(-5,-8,13);break
 }
 },p.X,p.Y,p.angle)
}
function tip(p,u,v){
 layer(()=>{
 if(V===5){moon(0,-4,10,9);star(-4,-4,3,12)}
 else if(V===6){ribbon(-2,3,-10,-13,4,10);ribbon(-2,3,6,-16,4,9);ribbon(0,4,11,-7,3,5)}
 else{if(V===7||V===2){ribbon(-2,2,-12,-8,3,5);ribbon(-1,4,10,2,2,5)}
 if(V===3){ribbon(-2,1,-7,-14,4,9);ribbon(-2,1,10,-12,4,9)}
 bolt(0,0,V===7?1.25:1)}
 },u+2,v-4,p.ta)
}
function specialWing(x,y,tilt,k,j,u,v,w,far,flap){
 if(V<3||V===5)return false
 let fall=flap!=null&&flap>=3&&flap<=5
 layer(()=>{
 if(V===3||V===4){
 for(let i=0;i<5;i++)ribbon(0,0,u[0]+i*5,u[1]+i*4-10,4,far?3:8+i%2)
 return
 }
 let a=fall?1:-1
 if(V===7){
 for(let q=2;q>=0;q--){
 let xx=k[0]+q*1,yy=k[1]*(1-q*.26)+q*3
 let endX=u[0]-10+q*3,endY=u[1]+(q-1)*14-a*(-7)
 for(let i=4;i>=0;i--){
 let dx=endX+5*i,dy=endY-i*a*4
 ribbon(xx,yy,dx,dy,5,far?3:4);ln(xx,yy,dx+1,dy+a,far?5:7,1,0)
 }
 ln(0,0,xx,yy,3,3,2);ln(0,-1,xx,yy,6,2,1)
 circ(xx,yy,3,37);circ(xx,yy,2,39);dot(xx,yy,11)
 }
 }else{
 let points=[ [u[0]-3,u[1]+a*13],u,v,w]
 for(let i=0;i<4;i++){let [m,n]=points[i];let y0=k[1]*.55
 poly(8,0,0,k[0],y0,m+9,n+a*3,m,n,m+6,n-a*7,-9,2)
 poly(far?9:10,-3,-1,k[0],y0,m+9,n+a*3,m,n,m+10,n-a*3)
 path(12,0,0,k[0]-5,y0-2,m+8,n+a*4,m,n)
 ln(-5,-2,m+8,n,5);dot(m+8,n-2,13)
 }
 }
 },x,y,tilt)
 return true
}
function jewel(x,y,c,r=3){
 poly(36,x-r-1,y,x,y-r-2,x+r+1,y,x,y+r+2)
 poly(c,x-r,y,x,y-r,x+r,y,x,y+r)
 path(c+2,x-r+1,y,x,y-r+1,x+r-1,y);dot(x,y,43)
}
function ring(x,y,r,h,c,wide=0){for(let i=0;i<120;i++){let a=i*pi/60;ln(x+cos(a)*r,y+sin(a)*h,x+cos(a+.07)*r,y+sin(a+.07)*h,c,wide)}}
function wear(p,f,s,c){
 let {X:x,Y:y,angle:a}=p
 if(G[0])layer(()=>{
 switch(G[0]){
 case 1:ring(-5,-24,14,5,36,1);ring(-5,-25,14,5,39);for(let i=-2;i<3;i++)ln(-5+i*5,-32+A(i),-5+i*7,-36+A(i)*2,38);star(7,-27,3,43);break
 case 2:moon(-6,-24,11,49);star(-10,-24,4,51);break
 case 3:poly(36,-12,-9,-14,-21,-7,-15,-4,-24,1,-15,6,-21,3,-9);poly(38,-11,-10,-13,-19,-7,-14,-4,-22,1,-14,5,-19,2,-10);ln(-11,-10,3,-10,39);jewel(-4,-12,32,2);break
 case 4:poly(52,-12,-8,-13,-18,-9,-21,2,-21,5,-18,5,-8);poly(1,-10,-8,-11,-18,3,-19,4,-9);ln(-10,-19,2,-20,40);path(37,-12,-9,-4,-8,4,-9);moon(0,-14,3,37);break
 case 5:poly(48,-20,-9,-11,-13,-5,-28,-13,-30,-3,-32,4,-26,6,-13,11,-9);poly(49,-8,-12,-3,-27,-6,-30,2,-25,5,-12);ln(-11,-13,5,-13,36,1);jewel(0,-13,49,2);path(50,-20,-9,-7,-8,10,-9);break
 case 6:poly(32,-14,-7,-14,-14,-9,-18,0,-18,5,-14,5,-7);poly(34,-7,-9,-8,-16,0,-17,4,-14,4,-9);ln(-3,-7,12,-7,32,1);ln(1,-8,12,-8,35);star(0,-13,2,43);break
 case 7:path(44,-3,-10,-5,-17,-3,-21);ribbon(-5,-17,-14,-23,3,45);ribbon(-4,-18,5,-25,3,45);break
 case 8:poly(48,-12,-9,-5,-30,3,-9);poly(50,-8,-10,-5,-27,2,-10);ln(-10,-12,0,-15,39,1);ln(-8,-18,-3,-21,39);circ(-5,-29,3,58);break
 }
 },x,y,a)
 if(G[1])layer(()=>{
 switch(G[1]){
 case 1:poly(52,-10,-4,-4,-5,7,-1,7,3,1,5,-8,1);path(37,-7,-3,5,0,5,3,0,3,-6,0);ln(-6,-2,5,2,39,1);dot(-9,-2,55);break
 case 2:poly(1,-12,-3,7,-1,5,4,-2,4,-6,0,-12,-2);ln(-5,-2,6,-1,41);ln(-1,2,1,0,42);ln(2,2,4,0,41);break
 case 3:ring(0,0,5,5,38);path(39,-4,3,-6,10,-8,12,-11,10);ln(-4,-2,-2,-4,43);break
 case 4:for(let i=0;i<3;i++)ln(-9+i*2,4,-8+i*2,2,58);break
 case 5:ln(-12,-6,5,3,60,1);circ(0,0,4,1);path(41,-2,-2,2,2);path(41,-2,2,2,-2);break
 case 6:ln(-10,4,-4,1,63,1);ln(-10,1,-5,5,63,1);dot(-7,3,43);break
 case 7:ln(-11,-3,6,0,56);poly(58,-6,-1,-2,-1,0,-6,2,-1,6,-1,3,1,4,5,0,3,-4,5,-3,1);star(0,0,3,43);break
 case 8:path(52,-13,-1,-14,-10,-9,-14,-2,-14,3,-10);path(55,-13,-3,-13,-10,-8,-13,-3,-13);circ(-12,1,6,52);circ(-12,1,4,54);ring(-12,1,3,3,55);path(41,-12,5,-8,9,1,9);ln(0,9,3,9,52,1);break
 }
 },x,y,a)
}
function collar(p,f,s,c){
 if(!G[2])return
 let x=R((p.sx+p.X-6)/2),y=R((p.sy+p.Y+3)/2)+1
 layer(()=>{
 switch(G[2]){
 case 1:for(let i=0;i<2;i++){
 let q=R(3*s)+i*7
 poly(32,-4,0,-24,4,-38,q,-52,q+10,-42,q+6,-46,q+12,-28,q+7,-16,10)
 path(34,-4,0,-24,5,-38,q+1,-50,q+9);path(33,-18,7,-36,q+4,-43,q+7)}
 ln(-8,-3,6,4,32,3);ln(-8,-4,7,2,34,2);ln(-7,-5,6,1,35);jewel(7,5,37,2);break
 case 2:for(let i=0;i<7;i++){let a=i*3-10,b=R(5*sin(i*.5)+i);circ(a,b,2,41);circ(a,b-1,1,43)}jewel(4,12,45);break
 case 3:case 5:for(let i=0;i<19;i++){let a=i-10,b=R(6*sin(i*.15)+i*.47);dot(a,b,G[2]==3?41+i%3:37+i%3)}jewel(4,13,G[2]==3?49:53,4);break
 case 4:ln(-8,-4,6,5,32,2);for(let i=0;i<8;i++)ln(-9+i*2,i-3,-7+i*2,i-5,34,1);circ(5,5,3,37);circ(5,5,2,33);for(let i of [3,6])ln(i,8,i+dSign(i)*3,15,34,1);break
 case 6:ln(-8,-3,7,4,33,2);circ(5,7,4,37);circ(6,6,3,39);path(36,2,8,8,8);dot(6,9,1);break
 case 7:poly(56,-5,-1,3,3,10,-1,10,9,3,6,-6,9);ln(-4,2,8,6,58,1);circ(3,4,2,59);break
 case 8:for(let i=0;i<9;i++){circ(-10+2*i,i-3,4,41);circ(-11+2*i,i-4,3,43)}break
 }
 },x,y,0)
}
function dSign(i){return i==3?-1:1}
function gearBody(p){
 let {sx:x,sy:y,hx,hy}=p
 if(V===3||G[3]===1)layer(()=>{
 for(let i=0;i<5;i++){let a=hx+i*5,b=hy-7-i
 ribbon(a,b,a-14,b-11-i,5,36);ln(a,b,a-10,b-9,39);dot(a-4,b,10)}
 })
 let id=G[3];if(!id)return
 let col=[0,36,52,44,32,40,48,60,52][id]
 layer(()=>{
 for(let j=0;j<2;j++){
 let a=j?hx:x,b=j?hy:y
 for(let i=2;i>=0;i--){let r=b+4*i-5
 poly(col,a-9,r-2,a-2,r-6,a+6,r-3,a+8,r+4,a-2,r+1,a-10,r+4)
 poly(col+1,a-8,r-1,a-2,r-5,a+5,r-2,a+7,r+2,a-3,r,a-8,r+2)
 path(id===2?55:id===6?58:38,a-9,r+3,a-2,r,a+7,r+3)
 ln(a-7,r-1,a-2,r-4,col+2)
 }
 if(id===1||id===5||id===8)for(let i=0;i<3;i++)ribbon(a-3+i*4,b-4,a-12+i*5,b-13-i*2,3,id===8?53:col)
 if(id===6)star(a,b,4,58)
 else if(id===4)for(let i of [-5,0,5])circ(a+i,b,1,39)
 else jewel(a,b,id===5?53:col,2)
 }
 })
}
function back(p,f,s,c){
 if(!G[4])return
 let d=R(s*3)
 layer(()=>{
 switch(G[4]){
 case 1:ln(-22,-21,11,8,1,3);ln(-21,-21,10,7,40,2);ln(-21,-22,10,6,41);ln(-32,-31,-21,-21,52,2);for(let i=0;i<5;i++)dot(-31+i*2,-30+i*2,39);ln(-25,-16,-16,-26,36,2);ln(-25,-17,-16,-27,38,1);ln(-33,-32,-30,-34,39,1);path(34,-32,-28,-34,-20,-33+d,-17);ln(-33+d,-18,-33+d,-13,33,1);break
 case 2:ln(-14,-9,2,5,61,2);poly(60,-16,-4,-4,-5,-3,6,-16,6);poly(62,-15,-4,-5,-4,-4,1,-10,3,-15,1);jewel(-10,2,36,1);break
 case 3:for(let i=0;i<2;i++){let x=-i*9,r=i*5-32;ln(x,2,x-3,r,61,1);poly(i?53:34,x-4,r,x-22,r+3+d,x-15,r+6,x-22,r+10+d,x-4,r+9);star(x-10,r+5,3,39)}break
 case 4:poly(56,0,-6,-26,-1,-48,4+d,-35,7,-44,12+d,-12,9,0,2);poly(57,-2,-6,-24,1,-38,4+d,-28,5,-12,6,-2,1);path(59,-42,11+d,-15,7,0,0);jewel(-3,-3,57);break
 case 5:ln(-17,-7,-3,-2,40,5);ln(-16,-9,-4,-4,42,3);ln(-13,-4,-9,-11,33,2);ribbon(-19,-8,-33+d,-12,4,37);break
 case 6:ln(-29,-26,8,7,41,1);ribbon(-26,-22,-42,-38,5,53);ln(-31,-20,-24,-29,38,1);break
 case 7:ln(-10,1,-11,-34,38,1);poly(32,-13,-32,-26,-30,-24,-9,-18,-14,-12,-10);path(38,-13,-31,-25,-29,-24,-11);star(-19,-23,4,39);break
 case 8:circ(-8,-2,11,36);circ(-8,-2,10,39);circ(-8,-2,9,52);ring(-8,-2,7,7,38);jewel(-8,-2,53,4);break
 }
 },p.sx-5,p.sy-3,.06*s)
}
function ambient(p,f,s,c){
 let id=G[5];if(!id)return
 layer(()=>{
 for(let i=0;i<7;i++){
 let a=i*16-6,h=(i*3+f)%8,b=82-h*8-(i%3)*7,r=R(2*sin(h*pi/4))
 switch(id){
 case 1:ln(a-8,b,a+4+r,b,55);dot(a-10,b,43);break
 case 2:if(i%2==0){path(37,a,b+13,a+6,b,a+1,b+2,a+9,b-11);path(39,a+1,b+12,a+7,b-1,a+3,b,a+10,b-12)}break
 case 3:ribbon(a,b,a+r,b-6-r,2,32);dot(a+3,b-6,38);break
 case 4:moon(a,b,4,49);path(50,a,b+3,a-4,b+6,a+r,b+8);break
 case 5:ring(a,b,3+r,3+r,46);dot(a-1,b-2-r,43);break
 case 6:star(a,b,3+r,39);break
 case 7:heart(a,b);break
 case 8:star(a,90-b,2,55);dot(a+4,88-b,43);break
 }
 }
 })
}
const animations=names.flat().map((name,i)=>({name,x:i%3*S*8,y:Math.floor(i/3)*S,fps:rates.flat()[i],loop:!once.includes(name),group:groups[i>>3]}))
function render(v,g,t,id,f){
 V=v;G=g;F=f
 let pixels=draw(id,f),rgba=palette(v,t),out=new Uint8ClampedArray(S*S*4)
 for(let i=0;i<pixels.length;i++)if(pixels[i])out.set(rgba[pixels[i]],i*4)
 return out
}
return {S,render,forms,animations,catalog,slots,pigments}

})();
if(typeof module!=="undefined")module.exports=VoltEngine;