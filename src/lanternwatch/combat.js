// Volt Cataclysm battle renderer: the kit's src/combat.js. Changes are marked "app:" and only add
// (1) the pre-pixelated combat sheet and 640x360 realms (crisp at whole-number scales), and
// (2) battle(s, paint, o): o.low forces the simpler path, o.actors=false leaves the dragons to the
//     desktop pet windows, o.hudY moves the screen-space HUD into a desktop strip.
// All trajectories, particles and hit-stop read the same combat clock.
function battleRenderer({c,Engine,W,scene,rivals,allies,attacks,sprite,box,line,shape,circle,star,glow,words,small,bolt,sheet,realms}){
 const {sin,cos,round:R,floor,min,max,abs,PI,hypot,atan2}=Math,T=2*PI
 const clamp=x=>max(0,min(x,1)),ease=x=>1-(1-clamp(x))**3,fade=x=>1-clamp(x),lerp=(a,b,q)=>a+(b-a)*q
 const seed=i=>(sin(i*345.21+23.17)*2321.45%1+1)%1
 const pal=['#40eeff','#72fc95','#a1acff','#ffb837','#ff355c','#cc76ff','#28eed9','#ffdf68'],team=['#47e8ff','#ff4461','#51ff98','#c995ff']
 const crops=sheet?sheet.crops:[ // app: sheet rects when pre-pixelated
 [[78,6,294,261],[440,46,388,226],[888,5,362,269]],
 [[64,268,311,293],[390,301,450,264],[873,293,380,277]],
 [[65,561,278,314],[410,577,421,299],[877,572,374,305]],
 [[40,878,318,315],[361,889,503,311],[878,878,369,322]]]
 const old=sheet?sheet.old:[[18,35,576,505],[638,36,611,508],[10,648,580,563],[620,648,624,568]]
 const atlas=sheet?sheet.allies:[
 [[27,82,255,178],[356,87,216,171],[620,80,310,179],[945,21,290,249]],
 [[5,355,289,246],[311,353,248,248],[634,381,355,218],[951,315,303,234]],
 [[21,679,266,238],[332,630,225,290],[618,684,329,235],[947,580,307,320]],
 [[27,994,270,224],[342,992,242,217],[622,990,317,228],[936,906,318,344]]]
 const allyDiv=sheet?[1,1,1,1].map(()=>sheet.allyDiv):[175,236,219,212] // app
 let low=false,clock=0,actors=true
 function withAlpha(n,fn){if(n<=0)return;c.save();c.globalAlpha*=clamp(n);fn();c.restore()}
 function plus(fn){c.save();c.globalCompositeOperation='lighter';fn();c.restore()}
 function stroke(col,w,pts){c.beginPath();for(let i=0;i<pts.length;i+=2)c[i?'lineTo':'moveTo'](R(pts[i]),R(pts[i+1]));c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 function ray(x,y,dx,dy,r,col){let d=hypot(dx,dy)||1,nx=dy/d*r,ny=-dx/d*r;shape(col,x-nx,y-ny,x+nx,y+ny,x+dx,y+dy)}
 function flare(x,y,r,col,rot=0){
 if(r<1)return
 glow(x,y,r*1.2,col,.82)
 for(let i=0;i<8;i++){let a=rot+i*PI/4,l=r*(i%2?.35:i%4===0?1:.74)
 ray(x,y,cos(a)*l,sin(a)*l,r*.12,col);ray(x,y,cos(a)*l*.92,sin(a)*l*.92,r*.062,'#fffde5')}
 circle(x,y,r*.105,'white')
 }
 function blast(x,y,q,col,rad=97,n=28){
 if(q<0||q>=1)return
 let e=ease(q),k=1-q
 withAlpha(k,()=>{
 circle(x,y,rad*e*.76,col,2+k*3,rad*e*.65)
 circle(x,y,rad*e*.9,'#ffffff',1,rad*e*.77)
 if(!low)for(let i=0;i<n;i++){
 let a=i*2.4,l=(.22+seed(i)*.9)*rad*(.1+e),dx=cos(a)*l,dy=sin(a)*l
 ray(x+dx,y+dy,-dx*.37*k,-dy*.37*k,(1+seed(i+7)*3)*k,(i%3===0?'#fff':col))
 if(i%2===0)box(x+dx*.65,y+dy*.65+q*q*40,3,3,col)
 }
 flare(x,y,rad*k*k*.77,col,.14)
 })
 }
 function ground(x,y,q,col,rad=122){
 if(q<=0||q>=1)return
 withAlpha(1-q*q,()=>{
 let u=ease(q)
 circle(x,y,u*rad,col,3,u*rad*.18)
 circle(x,y-1,u*rad*.87,'#fffae2',1,u*rad*.14)
 for(let i=0;i<(low?4:24);i++){
 let a=(seed(i+40)-.5)*2,xx=x+rad*a*u,yy=y-(.23+seed(i)*.85)*rad*.56*sin(q*PI),d=2+seed(i+7)*6
 shape('#130f26',xx-d,yy,xx,yy-d,xx+d,yy+3,xx+2,yy+d)
 line(xx-d,yy,xx,yy-d,col,1.6)
 }
 })
 }
 function sigil(x,y,r,rot,col,ratio=1,points=8){
 if(r<2)return
 c.save();c.translate(R(x),R(y));c.scale(1,ratio);c.rotate(rot)
 circle(0,0,r,col,1.6);circle(0,0,r*.94,col,1);circle(0,0,r*.69,col,1)
 for(let k=0;k<points;k++){
 c.rotate(T/points)
 let angle=2*T/points
 line(r*.76,0,cos(angle)*r*.76,sin(angle)*r*.76,col+'9a',1)
 for(let j=0;j<6;j++){let a=T/points*j/6;line(cos(a)*r*.84,sin(a)*r*.84,cos(a)*r*(j?.9:.96),sin(a)*r*(j?.9:.96),col,1.4)}
 shape(col,r*.82,0,r,-r*.049,r*1.15,0,r,r*.049);shape('#fff',r*.92,0,r,-r*.022,r*1.05,0,r,r*.022)
 }
 c.restore()
 }
 function arc(x,y,rad,angle,span,width,col,tilt=0,h=1){
 if(width<.4)return
 c.save();c.translate(R(x),R(y));c.rotate(tilt);c.scale(1,h)
 for(let [f,k] of [[1.5,col+'40'],[1,col],[.46,'#fffce4']]){
 let a=[],b=[]
 for(let i=0;i<=34;i++){
 let d=i/34,ang=angle+span*d,v=width*f*sin(d*PI)**.74
 a.push((rad+v*.3)*cos(ang),(rad+v*.3)*sin(ang));b.unshift((rad-v)*cos(ang),(rad-v)*sin(ang))
 }
 shape(k,...a,...b)
 }
 c.restore()
 }
 function laser(x,y,u,v,w,col,noise=true){
 if(w<.25)return
 let a=atan2(v-y,u-x),len=hypot(u-x,v-y)
 c.save();c.translate(R(x),R(y));c.rotate(a)
 for(let [q,tone] of [[2,col+'25'],[1.32,col+'55'],[.86,col],[.44,'#fffff4']]){
 let a=[],b=[]
 for(let i=0;i<=21;i++){let r=w*q*(.6+.4*i/21)*(1+(noise?.29:0)*sin(i*9+floor(clock*25)))
 a.push(i*len/21,-r);b.unshift(i*len/21,r)}
 shape(tone,...a,...b)
 }
 if(w>6&&!low)for(let j=0;j<14;j++){let k=((clock*3+seed(j))%1),h=(j%2?1:-1)*w*(1+seed(j+8))
 line(k*len,h,k*len-24,h,'#fffcda',1)}
 c.restore()
 }
 function sparkline(x,y,u,v,col,w=1.8){
 let p=[x,y]
 for(let j=1;j<17;j++){let a=j/17,b=(seed(j+floor(clock*22))-.5)*30;p.push(x+(u-x)*a+b*.6,y+(v-y)*a+b)}
 p.push(u,v)
 stroke(col+'49',w*5,p);stroke(col,w*2,p);stroke('#fff',w,p)
 }
 function vortex(x,y,q,col,rad=100){
 if(q<=0)return
 glow(x,y,rad*.7,col,.65)
 for(let i=0;i<(low?4:33);i++){
 let a=i*2.39+clock*1.6,l=rad*((i*.137+3-clock*1.26%1)%1),k=l/rad
 ray(x+l*cos(a),y+l*sin(a),cos(a+.3)*l*.25,sin(a+.3)*l*.25,1.65,i%3?col:'white')
 }
 arc(x,y,rad*.48,clock*7,4,4,col,.4,.43)
 arc(x,y,rad*.58,-clock*6,4,5,col,-.35,.41)
 flare(x,y,14+q*23,col,.5*clock)
 }
 function guardian(i,pose,x,y,size,alpha=1){
 let rect=atlas[i][pose],width=size*rect[2]/allyDiv[i],height=size*rect[3]/allyDiv[i]
 withAlpha(alpha,()=>{c.drawImage(allies,...rect,R(x-width/2),R(y-height/2),R(width),R(height))})
 }
 function hero(form,x,y,size,action,f,tint,alpha=1,flip=false){
 if(!actors)return // app: the desktop pets are the dragons
 withAlpha(alpha,()=>{c.translate(R(x),R(y));if(flip)c.scale(-1,1);let img=sprite(form,action,f%8,tint)
 c.drawImage(img,R(-80*size),R(-133*size),R(160*size),R(160*size))})
 }
 function invader(s,x,y,pose,w,alpha=1,cut=0){
 const z=s.zone,rect=pose<0?old[z]:crops[z][pose],h=R(w*rect[3]/rect[2]),img=pose<0?rivals:attacks
 withAlpha(alpha,()=>{
 if(!cut||low)c.drawImage(img,...rect,R(x-w/2),R(y-h),w,h)
 else for(let i=0;i<26;i++){let shift=(seed(i)-.5)*180*cut,up=seed(i+40)*100*cut
 c.drawImage(img,rect[0],rect[1]+rect[3]*i/26,rect[2],rect[3]/26,R(x-w/2+shift),R(y-h+h*i/26-up),w,Math.ceil(h/26))}
 })
 }
 function cutin(s,q,col){
 if(q<0||q>1||low)return
 let f=s.form,e=clamp(q*6)*clamp((1-q)*5),dx=(1-e)*440*(q<.5?1:-1)
 c.save();c.translate(dx,0)
 shape('#05051ef6',-60,135,720,46,730,227,-45,312)
 line(-55,135,690,49,col,4);line(-30,310,710,228,col,3)
 c.beginPath();c.moveTo(-60,136);c.lineTo(720,48);c.lineTo(730,226);c.lineTo(-45,310);c.closePath();c.clip()
 glow(189,201,230,col)
 for(let i=0;i<65;i++){let x=(seed(i)*900+clock*1030)%900-150;line(x,i*4+58,x+155,i*4+40,col+'52',1+seed(i+1)*2)}
 let image=sprite(f,'angry',floor(q*7),0)
 let eyeX=[108,110,110,117,113,113,115,113][f],eyeY=[103,100,94,98,88,92,91,86][f],shift=176+q*42
 c.drawImage(image,R(shift-eyeX*5),R(194-eyeY*5),800,800)
 withAlpha(sin(q*PI),()=>{glow(shift,197,28,col,.7);ray(shift,197,76,-7,2,'#fff9a7')})
 shape('#100f2bdc',327,103,715,60,648,244,258,288)
 line(338,120,286,252,col,3)
 words(Engine.forms[f][0].toUpperCase()+'   /   LIMIT BREAK',345,151,col,12)
 words(W.finishers[f].toUpperCase(),330,192,'#fff',f===4?22:26)
 line(331,208,588,208,col,2);star(588,208,6,'#fff')
 c.restore()
 }
 function wings(x,y,q,col){
 for(let d of [-1,1])for(let i=0;i<8;i++){
 let ang=i*.16-.9-.15*q,l=(139-i*7)*ease(q)
 let u=x+cos(ang)*l*d,v=y+sin(ang)*l
 shape(col+'ae',x,y,x+d*44,y-35+i*6,u,v,x+d*34,y-11+i*6)
 line(x+d*13,y,u,v,'#fff7b3',1.4)
 }
 }
 function barrier(q,z,t,impact,col){
 if(q<0||q>2)return
 let k=ease(q*4)*clamp((2-q)*3),x=249,y=207
 withAlpha(k,()=>{
 c.save();c.translate(x,y);c.scale(.51*k,k);c.rotate(.12)
 circle(0,0,126,'#14769c80');circle(0,0,127,col,4);circle(0,0,131,'white',1)
 c.save();c.beginPath();c.arc(0,0,120,0,T);c.clip()
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
 let x=i*44,y=j*50+(i%2)*25,p=[]
 for(let l=0;l<=6;l++)p.push(x+28*cos(l*PI/3),y+28*sin(l*PI/3))
 shape(col+(i===0&&j===0?'ac':'19'),...p);stroke(col+'cf',2,p)
 }
 c.restore();sigil(0,0,114,t*1.1,col)
 c.restore()
 glow(x,y,75,col,.52)
 for(let j=0;j<3;j++)arc(x,y,105+j*12,t*2.12+j*2,1.64,7,col,1.66,.54)
 if(impact>=0&&impact<.41)blast(257,206,impact/.41,col,103,35)
 })
 }
 function special(s,age,x,y,col){
 let f=s.form,t=clock,a=age-1.62
 if(age<0||age>2.78)return
 if(a<0){
 let u=clamp((age-.73)/.88)
 withAlpha(ease(age*3),()=>{
 if(f===0){c.save();c.globalCompositeOperation='screen';hero(7,200,316,3.55,'wing_display',4,1,.48*u);c.restore()}
 if(f===7){wings(x,y-60,u,col);sigil(464,121,89*u,t*.8,col,.62,12)}
 if(f===5){circle(470,172,77*u,'#130521');moon(470,172,72*u,t,col)}
 if(f===3)for(let i=0;i<3;i++)sigil(224+i*28,201,(85+i*13)*u,t*(i%2?1:-1),col,.95,6)
 if(f===6)for(let i=0;i<4;i++)arc(x,270,50+i*23,t*4+i,4,9,col,.02,.39)
 if(f===4){line(x-103,y-42,x+380,y-82,col,2);flare(x+70,y-55,44*u,col)}
 if(f===2)for(let i=0;i<3;i++)sigil(387+75*i,101+i*23,32*u,t*2,col,.4,6)
 if(f===1)for(let i=0;i<3;i++)hero(1,x-45+i*58,244-i*42,1.25,'run',floor(t*14),1,.25+.4*u)
 sigil(x,y-1,86+12*u,t*2,col,.25)
 vortex(x+58,y-42,u,col,107);if(u>.78)flare(x+51,y-50,95*(u-.78)*4,col)
 })
 return
 }
 let p=clamp(a/1.16),k=clamp((1-p)*1.9)
 withAlpha(k,()=>{
 if(f===0){
 for(let i=0;i<3;i++)sparkline(200,201,476,186+i*6,col,1.8)
 laser(188,202,505,189,24*k,col);sigil(235,196,57,t*3,col,.9)
 sparkline(385,-25,461,185,col,5)
 }else if(f===1){
 for(let j=0;j<5;j++){let v=clamp((a-j*.085)*6)
 if(v>0){let y0=100+44*j;laser(95,y0,130+425*v,251-30*j,7*k,col)
 hero(1,110+444*v,135+36*j,1.12,'run',j,3,.66*k)}}
 }else if(f===2){
 for(let j=0;j<4;j++){let x0=366+j*55
 if(a>=j*.066){laser(x0+120,-20,x0,291,12*k,col);sigil(x0,289,48,t,col,.3)}}
 }else if(f===3){
 for(let i=0;i<5;i++){let x0=165+(360-i*38)*ease(p*3)
 c.save();c.translate(x0,210);c.scale(.44,1);sigil(0,0,134-i*10,t+i,col,1,6);c.restore()}
 laser(175,210,530,210,31*k,col)
 }else if(f===4){
 for(let i=0;i<6;i++)if(a>i*.048){
 let y0=90+i*38
 laser(72,y0,650,322-i*51,7*k,col,false);arc(375,186,163+i*7,PI+.37*i+qAngle(a),2.2,11,col,i*.42,.65)}
 }else if(f===5){
 glow(459,180,198,col,.87);circle(459,180,86*k,'#080320')
 moon(459,180,91*k,t,col);arc(457,169,132,t*4,5.92,18,col,-.42,.35)
 for(let i=0;i<6;i++){let b=i*T/6+t;arc(459+56*cos(b),180+55*sin(b),82,b,2.8,8,col)}
 }else if(f===6){
 for(let i=0;i<7;i++){let q=clamp((a+.12-i*.05)*2),xx=180+420*ease(q),yy=226+42*sin(q*T)
 arc(xx,yy,99-i*5,-2.9+q,4.1,39,i%2?col:'#2693ff',.4,1.24)
 for(let j=0;j<9;j++)circle(xx-55+seed(i+j)*124,yy-118+seed(j)*64,2+j%4,'#ddfffd')}
 }else{
 wings(x,y-50,1,col);sigil(462,100,108,t,col,.43,12)
 for(let j=0;j<5;j++)laser(456+(j-2)*55,-32,463+(j-2)*23,313,15*k,col)
 laser(463,-22,466,308,45*k,'#ffbd31');sigil(469,304,161,t*2,col,.25,12)
 }
 blast(468,194,p,col,161,48);ground(466,311,p,col,160)
 })
 }
 function qAngle(a){return a*.3}
 function moon(x,y,r,t,col){
 if(r<1)return
 circle(x,y,r,col,4);circle(x,y,r*.93,'#fff',1)
 for(let j=0;j<14;j++)arc(x,y,r*(1.15+.22*seed(j)),j*.73+t*2,1.2,4,col,-.41,.78)
 }
 function party(kind,q,x,y,u,v,big){
 const tint=team[kind],a=q-.48,d=clamp(q/.48),i=kind
 if(q<0||q>1.16)return
 if(i===0){
 for(let j=0;j<3;j++){let n=clamp((q-.1-j*.06)*3.5)
 if(n>0&&n<1){
 let xx=lerp(x,u,n),yy=lerp(y+j*11,v+j*7,n)
 laser(xx-56,yy-(v-y)*.17,xx,yy,4,tint)
 flare(xx,yy,13,tint)
 }}
 }else if(i===1){
 if(q>=.18&&q<.83){
 let k=ease((q-.18)/.35)
 for(let j=0;j<3;j++)guardian(1,3,x+(u-x-48)*k-j*27,lerp(y,v,k)+23-j*9,71,1-j*.36)
 arc(u,v,68,-2.8+k*2.31,3.67,14,tint,-.56,.7)
 }
 }else if(i===2){
 let k=ease(q*2)
 if(big&&q>.14&&q<.74){sigil(x,y,38,q*3,tint);sparkline(x,y,55,279,tint,1.25)}
 if(big){sigil(55,287,39,tick(q),tint,.35,6)
 for(let j=0;j<6;j++){let xx=29+seed(j)*50,yy=299-(j*17+q*150)%106;box(xx-5,yy-1,10,3,tint);box(xx-1,yy-5,3,10,tint)}}
 if(q<.9)for(let j=0;j<4;j++){let a=u-69+j*40,b=291-100*k*sin(j*.72+.44)
 shape('#1b9e62',a-19,311,a-12,b+20,a+18,b,a+7,307);line(a,290,a+17,b,tint,3)}
 }else{
 if(q>.09&&q<.89){
 if(big&&q>.38){sigil(461,116,62,clock,tint,.45,5);laser(461,108,460,243,14*fade((q-.5)*2.3),'#ffcc66')}
 let xx=lerp(x,u,d*d),yy=lerp(y,v,d)-78*sin(d*PI)
 sigil(xx,yy,25,q*5,tint,1,5);flare(xx,yy,40,'#ffdf68',q*3)
 }
 }
 if(a>=0)blast(u,v,a/.64,tint,big?77:41,13)
 }
 function tick(q){return q*T}
 // Small 3D effects stage. World units equal pixels at z=0. Positive Z faces the viewer.
 const F=405,P=([x,y,z=0])=>{const m=F/(F-z);return [320+(x-320)*m,180+(y-180)*m,m]}
 const rem=x=>x-floor(x), {exp,pow,sqrt}=Math
 function face(path,fill,edge,w=1){
 c.beginPath(); c.moveTo(...path[0].slice(0,2))
 for(let i=1;i<path.length;i++)c.lineTo(path[i][0],path[i][1])
 c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}
 }
 function haze(x,y,rx,ry,col,o=1,a=0){
 if(rx<.1||ry<.1||o<=0)return
 c.save();c.translate(x,y);c.rotate(a);c.scale(rx,ry);c.globalCompositeOperation='lighter';c.globalAlpha*=clamp(o)
 let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(.32,col+'82');g.addColorStop(.69,col+'23');g.addColorStop(1,col+'00')
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 function grad(a,b,cols){
 let g=c.createLinearGradient(...a.slice(0,2),...b.slice(0,2))
 cols.forEach((k,i)=>g.addColorStop(i/(cols.length-1),k));return g
 }
 function lens(x,y,r,col,a=0){
 haze(x,y,r,r*.48,col,.82,a);haze(x,y,r*1.5,4,col,1,a);haze(x,y,4,r*.56,col,.72,a)
 c.save();c.translate(x,y);c.rotate(a)
 face([[-r,0],[-3,-1],[0,-r*.24],[2,-1],[r,0],[2,1],[0,r*.24],[-2,1]],'#ffffe8')
 c.restore()
 }
 // A pair of triangular fans with different facing and edge light.
 function shard(p,r,angle,col,hot=false){
 const [x,y,k]=P(p),h=r*k
 if(h<.45)return
 let u=cos(angle)*h,v=sin(angle)*h
 let A=[x+u,y+v],B=[x-v*.42,y+u*.42],C=[x-u*.76,y-v*.76],D=[x+v*.57,y-u*.57],M=[x+u*.24,y+v*.24]
 face([A,B,C,D],hot?col:'#100b29','#170e32',.8)
 face([A,B,M],hot?'#fffcea':col)
 face([A,D,M],hot?'#ffffff':col+'b9')
 face([C,B,M],col+'7a')
 }
 function shatter(x,y,age,scale,gold=false){
 let q=clamp(age/(.33+.25*scale)),e=1-(1-q)**2,k=1-q
 if(k<=0)return
 let color=gold?'#ffad33':'#2bcdff'
 haze(x,y,125*scale,116*scale,color,k)
 if(q<.44)lens(x,y,159*scale*(1-q/.44),color,-.21)
 withAlpha(1-q*q,()=>{
 for(let i=0;i<48*scale;i++){
 let a=i*2.4,rad=scale*(.3+seed(i+20))*(9+e*124),z=(seed(2*i)-.32)*e*300*scale
 let v=[x+cos(a)*rad,y+sin(a)*rad+q*q*55,z],p=P(v)
 let col=i%4?'#a2ffff':'#ffc24a'
 if(i%3===0&&q>.055)shard(v,(3+seed(i)*11)*k,a+q*6,col,i%2)
 else{let dx=p[0]-x,dy=p[1]-y
 ray(...p.slice(0,2),-dx*.52*k,-dy*.52*k,(1+seed(i)*3)*p[2]*k,col)}
 }
 })
 }
 function prism(q,impact,floorY){
 if(q<0||q>2)return
 const h=impact>=0&&impact<2?impact:9,deflect=exp(-h*8),on=ease(q*3.85)*clamp((2-q)*3.5)
 if(on<=.001)return
 let lean=.12+.99*ease(q*1.9)+.39*deflect-.48*sin(clamp(h*1.85)*PI)-.42*clamp((q-1.56)*1.8),
 rad=94*on, cx=288-23*deflect+7*sin(q*4),cy=203,cz=-15,
 rot=-.79+ease(q*2.5)*.83+q*.27+ease(h*2.2)*1.04,
 nx=sin(lean),nz=cos(lean)
 function pt(u,v,d=0){
 let r=u*cos(rot)-v*sin(rot),s=u*sin(rot)+v*cos(rot)
 return [cx+r*nz+d*nx,cy+s,cz-r*nx+d*nz]
 }
 const polar=(a,r,d)=>P(pt(cos(a)*r,sin(a)*r,d))
 let origin=P(pt(0,0,70*on)); emitter=origin
 haze(cx,floorY-4,117*on,24*on,'#00bcff',.7)
 haze(cx,cy,148*on,184*on,'#006bff',.59)
 // Gold, cobalt and glass. The stepped outer rim is built from solid extrusions.
 let mesh=[]
 const poly=(pts,fill,edge,w)=>mesh.push([pts.reduce((s,p)=>s+p[2],0)/pts.length,()=>face(pts,fill,edge,w)])
 function rim(ang,span,r1,r2,bottom,top,gloss,cap){
 let a=ang,b=ang+span
 let A=polar(a,r1,bottom),B=polar(b,r1,bottom),C=polar(a,r2,bottom),D=polar(b,r2,bottom),
 E=polar(a,r1,top),G=polar(b,r1,top),H=polar(a,r2,top),I=polar(b,r2,top)
 poly([C,D,I,H],gloss?grad(C,H,['#c88636','#622a39','#d6782a']):'#0d265b','#07102f')
 poly([A,B,G,E],'#0c376e','#1b82cd')
 poly([A,E,H,C],'#1267a3','#111433');poly([B,G,I,D],'#164381','#191935')
 poly([E,G,I,H],cap||grad(H,E,gloss?['#fff3a1','#ffae29','#8d4232','#ffcd52']:['#85fcff','#3682ce','#172863','#2fbaf2']),gloss?'#ffc550':'#47cbfb',.7)
 }
 const size=14.8*on
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
 let x=i*size*1.5,y=(j+(i%2)*.5)*size*1.732,l=hypot(x,y)/rad
 if(l>.98)continue
 let wave=exp(-(((l-h*3.75)/.235)**2)),rise=clamp((q-.06*l)*6)
 let depth=(56+wave*9+26*(1-rise))*on
 let cell=(a,d,m)=>{
 let u=x+cos(a)*size*m,v=y+sin(a)*size*m
 return P(pt(u,v,d+depth-47*(u*u+v*v)/rad/rad*on))
 }
 let nodes=Array.from({length:6},(_,n)=>cell(n*PI/3,0,.96))
 let lit=.5+.5*sin((x*cos(rot)-y*sin(rot))/28+q*3+.6*y/50)
 let wall=lit<.25?'#15276cb5':lit<.8?'#075ea8ae':'#1cbfffad'
 for(let n=0;n<6;n++)poly([nodes[n],nodes[(n+1)%6],cell((n+1)*PI/3,-6,.96),cell(n*PI/3,-6,.96)],'#1264ad9a')
 poly(nodes,grad(nodes[1],nodes[4],wave>.46?['#ffc853','#fffcd8']:['#08164bb8',wall,lit>.81?'#8cffffec':'#22b2eb93']),wave>.3?'#fff7bd':'#4fefff',1)
 if(lit>.76||wave>.17)poly(nodes.map((_,n)=>cell(n*PI/3,.7,.74)),null,'#d3ffffb0',.8)
 }
 for(let i=0;i<48;i++){
 let a=i*T/48,span=T/48
 rim(a,span,rad*.985,rad*1.066,-8,7,false)
 rim(a,span,rad*1.065,rad*1.084,-5,7.5,false,'#cfffff')
 if(i%8<5)rim(a,span,rad*1.09,rad*(1.16+.046*sin((i%8)/5*PI)),-13,10,true)
 }
 for(let i=0;i<12;i++){
 let a=i*PI/6
 rim(a,PI/6,rad*.191,rad*.29,50*on,64*on,true)
 poly([polar(a,rad*.21,64*on),polar(a+PI/6,rad*.21,64*on),polar(0,0,74*on)],i%3===1?'#fffce4':i%3===2?'#45eeff':'#0594ef')
 }
 for(let i=0;i<6;i++){
 let a=i*T/6+.26
 let tip=polar(a,rad*1.34,1),left=polar(a-.132,rad*1.1,7),right=polar(a+.132,rad*1.1,7),mid=polar(a,rad*1.05,20)
 poly([left,tip,mid],'#ffdc5e','#fff8b4');poly([right,tip,mid],'#c47519','#f6ba47')
 }
 withAlpha(min(on*2,1),()=>{mesh.sort((a,b)=>a[0]-b[0]);for(let m of mesh)m[1]()})
 haze(...origin.slice(0,2),52*on,60*on,'#1bbdff')
 for(let i=0;i<3;i++){
 let a=i*T/3-q*2.8,[x,y,k]=polar(a,rad*1.075,10)
 lens(x,y,k*29*on,'#39dcff',.13)
 }
 if(h<.5)shatter(...origin.slice(0,2),h,.86,true)
 }
 let emitter=[337,204]
 // A tapered, lit cable following a world-space curve. Twisting cable bundles
 // are sorted per short length, so front strands pass over the hot core.
 function cable(path,profile,out,colors,fuzz=0){
 let left=[],right=[],hi=[],lo=[]
 for(let i=0;i<path.length;i++){
 let a=path[max(0,i-1)],b=path[min(i+1,path.length-1)],p=path[i],l=hypot(b[0]-a[0],b[1]-a[1])||1,
 r=profile(i/(path.length-1))*p[2],x=(b[1]-a[1])*r/l,y=(a[0]-b[0])*r/l
 left.push([p[0]+x,p[1]+y]);right.push([p[0]-x,p[1]-y])
 hi.push([p[0]+x*.54,p[1]+y*.54]);lo.push([p[0]+x*.23,p[1]+y*.23])
 }
 let n=left.length-1,half=n>>1
 if(fuzz)face(left.concat(right.slice().reverse()),null,colors[0]+'54',fuzz)
 face(left.concat(right.reverse()),grad(left[half],right[n-half],colors),out,.6)
 face(hi.concat(lo.reverse()),'#ffffefc8')
 }
 function sphere(x,y,r,col,deep){
 if(r<1)return
 haze(x,y,r*2.5,r*2.5,col,.65)
 let g=c.createRadialGradient(x-r*.26,y-r*.4,0,x,y,r)
 ;['#fffefa','#cbffff',col,deep,col,'#f4ffff'].forEach((tone,i)=>g.addColorStop([0,.22,.51,.81,.94,1][i],tone))
 c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,T);c.fill()
 haze(x-r*.33,y-r*.4,r*.57,r*.52,'#8bffff',.86)
 }
 function chain(q,x,y,f){
 let n=clamp(q/.28),on=fade((q-.275)/.156),spin=q*13
 if(on>0){
 let cx=x+12,cy=y-4,r=(8+21*n)*on
 for(let i=0;i<4;i++){
 let a=i*.78+spin*.55
 let orbit=u=>{let b=PI*1.28*u+i*1.61+spin, l=(1.6+n*.63)*r
 let dx=cos(b)*l,dy=sin(b)*l*.29
 return P([cx+dx*cos(a)-dy*sin(a),cy+dx*sin(a)+dy*cos(a),l*sin(b)])}
 if(i===2)sphere(cx,cy,r,'#14dcff','#0925bc')
 let path=Array.from({length:37},(_,j)=>orbit(j/36))
 cable(path,v=>.07+4.6*sin(v*PI)*on,'#4edfff',['#1666ff','#f6ffff','#38ecff'],3)
 }
 for(let i=0;i<27;i++){
 let t=rem(q*3.2+seed(i)),a=i*2.4+q*1.8,b=(1-t)*99
 let p=P([cx+cos(a)*b,cy+sin(a)*b,b*cos(i*113)])
 ray(p[0],p[1],cos(a)*15,sin(a)*15,1.9*on*t,'#89ffff')
 }
 lens(cx,cy,68*n*on,'#42dcff',-.19)
 }
 if(q>.25)jet(x+9,y-4,q-.25,.11,.87,false,f)
 }
 function jet(x,y,age,travel,duration,gold,f){
 let main=gold?'#ffc14c':'#00d3ff',light=gold?'#ffec8b':'#a9ffff',deep=gold?'#ed5419':'#1651ff',
 n=clamp(age/travel),alpha=clamp((duration-age)*5),life=fade((age-(gold?.37:.48))/.39)
 if(life<=0||n<=0)return
 let w=life*(gold?.82:1),t=age*13,hd=n,tail=clamp((age-duration+.185)/.195)
 let length=hd-tail
 if(length<=0)return
 const pt=(u,angle,r)=>{
 let b=sin(PI*u),d=(gold?87:148+33*cos(t*2.14))*b,twist=angle+u*(gold?7.5:10.25)-t
 return [lerp(x,465,u)+.14*r*cos(twist),lerp(y,189,u)-(gold?26:39+15*cos(t*2.14)+6*sin(t+u*12))*b+r*cos(twist),d+r*sin(twist)]
 }
 let proj=u=>P(pt(u,0,0))
 let start=proj(tail),end=proj(hd)
 haze(358,f-8,196,38,main,.51*w)
 let parts=[]
 for(let i=0;i<19;i++){
 let [a,b,k]=proj(tail+length*i/18)
 haze(a,b,k*38*w,k*35*w,deep,.44*w)
 }
 const cols=[deep,main,'#eaffff','#ffffff','#fffdd5',main,deep]
 for(let i=0;i<13;i++){
 let at=v=>tail+length*(i+v)/13
 let path=Array.from({length:8},(_,j)=>proj(at(j/7)))
 let radius=u=>(12+4*sin(t*3-u*19)+5*u+3*sin(t*6+u*48))*w
 let p=path[4]
 parts.push([p[2],()=>cable(path,v=>radius(at(v)),null,cols,7)])
 }
 for(let i=0;i<(gold?2:4);i++){
 let a=i*(gold?T/2:T/4),hot=i===1||i===3
 let ribbon=u=>P(pt(u,a,((gold?19:35)+10*cos(u*17+t+i)+5*sin(u*43+i-t))*sin(PI*u)**.65*w))
 for(let j=0;j<8;j++){
 let path=Array.from({length:10},(_,l)=>ribbon(tail+length*(j+l/9)/8)),m=path[5]
 let colors=hot?[deep,main,'#ffffff','#bffffb',deep]:['#2c3bc2','#4162fa',light,main,'#090966']
 parts.push([m[2],()=>cable(path,v=>(hot?3.65:1.9)*w*(1+.34*sin((j+v)*5+t)),hot?main:'#2c3dc1',colors,hot?4:1)])
 }}
 for(let i=0;i<3;i++){
 let u=gold?n:clamp((age-i*.14)/travel)
 if(u<.01||u>=1||(gold&&i>0))continue
 let p=proj(u),r=(gold?20:23)*w*p[2]
 parts.push([p[2]+.06,()=>sphere(p[0],p[1],r,main,deep)])
 }
 withAlpha(alpha,()=>{
 parts.sort((a,b)=>a[0]-b[0]);for(let p of parts)p[1]()
 for(let i=0;i<3;i++){
 let path=[]
 for(let j=0;j<=30;j++){
 let u=tail+length*j/30,off=seed(j+floor(age*26)*50+i*137)
 let p=P(pt(u,i*2+1.6,((off-.45)*29+(gold?15:34))*sin(u*PI)*life))
 path.push(p[0],p[1])
 }
 stroke(main+'b3',3.2,path);stroke('#fafffc',1.23,path)
 }
 for(let i=0;i<60;i++){
 let u=tail+length*rem(seed(i)+1.89*age),a=i*2.4,r=(42+seed(i+11)*31)*sin(PI*u)**.5
 let p=P(pt(u,a,r)),d=P(pt(max(tail,u-.033),a,r))
 if(i%6===0)shard(pt(u,a,r),4*w,a+age*11,light,true)
 else ray(p[0],p[1],d[0]-p[0],d[1]-p[1],seed(i+8)*1.62*p[2]*w,i%4?main:light)
 }
 // Three separate pulses along the path, one for each scheduled hit.
 if(!gold)for(let j=0;j<3;j++){
 let u=(age-j*.14)/travel
 if(u<=0||u>=1)continue
 let [x,y,z]=proj(u)
 haze(x,y,41*z,36*z,main,.81)
 lens(x,y,38*z,light,-.48)
 }
 if(!tail)lens(start[0],start[1],72*w,main,-.22)
 if(n<1)lens(end[0],end[1],57*w,main,-.16)
 })
 }
 function night(age,hx,hy,f){
 const q=age-.84,h=age-1.62
 if(q<0)return
 const spin=q*4.17+ease((h-.19)*2)*2.7, collapse=clamp((h-.38)/.32)**2,
 build=(.31+.69*ease((q-.25)/.57))*ease(q/.25),punch=h<0?0:exp(-h*6),k=build*(1-collapse),
 r=(63+22*punch+sin(q*7)*4)*k,
 transfer=clamp((q-.15)/.48),lerped=transfer*transfer*(3-2*transfer),
 X=lerp(hx+60,448-21*sin(q*2)+17*collapse,lerped),Y=lerp(hy-68,159+21*sin(q*1.6)+13*collapse,lerped)-46*sin(PI*lerped),
 yaw=.44*sin(2.88*q-2.21)-.12,tilt=.37*sin(q*4.1)+.05,ct=cos(tilt),st=sin(tilt),
 bright='#ffaf57',hot='#ff3488',purple='#8431ff'
 function orbit(a,l,v=0){
 let u=cos(a)*l,dy=sin(a)*l*st+v*ct,dz=l*sin(a)*ct-v*st
 return [X+u*cos(yaw)-dy*sin(yaw),Y+u*sin(yaw)+dy*cos(yaw),dz]
 }
 function track(a,l,v=0){return P(orbit(a,l,v))}
 // The inner shadow blocks the far side of the accretion disk.
 function disc(front){
 let start=front?0:PI
 for(let j=0;j<8;j++){
 let inner=1.095+j*.145,outer=inner+.157,points=[],l=[],b=[]
 for(let i=0;i<=58;i++){
 let a=start+PI*i/58,m=.026*sin(a*8-spin*8)+.024*cos(a*3-spin)
 l.push(track(a,(inner+m)*r));b.unshift(track(a,(outer+m)*r))
 }
 face(l.concat(b),['#ffca7fe0','#ff593bcf','#ef2386bf','#b316817d','#7011aa7a','#7c269c51','#e431763f','#7923831a'][j])
 }
 for(let i=0;i<104;i++){
 let d=seed(i)**1.45,angle=i*2.39+spin*(1.52-.93*d),
 len=.12+seed(i+60)*2.29
 let j=0,tail=[],head=[]
 for(let l=0;l<=29;l++){
 let u=l/29,a=angle-len*u
 if((sin(a)>0)!==front){if(head.length>1)face(head.concat(tail),ink(i,d));tail=[];head=[];continue}
 let m=r*(1.08+d*1.35+.032*sin(5*a-spin+i)),v=sin(PI*u)*r*(.013+seed(i+17)*.028)
 let dy=(seed(i+23)-.5)*r*.12
 head.push(track(a,m+v,dy));tail.unshift(track(a,m-v,dy))
 }
 if(head.length>1)face(head.concat(tail),ink(i,d))
 }
 function ink(i,d){return d<.22?(i%3?'#fffacd':'#ffac4f'):d<.69?(i%4?'#ff6d3e':'#ffefaff2'):(i%2?'#e55bffe0':'#ff426d')}
 for(let i=0;i<77;i++){
 let a=spin*(.74+seed(i*2)*.71)+i*2.399
 if((sin(a)>0)!==front)continue
 let l=(1.38+seed(i*.4)*1.81)*r,off=r*(seed(i)-.46)*1.07
 let p=orbit(a,l,off),b=P(p)
 let sz=(.03+seed(71+i)**5*.21)*r
 if(i%4===1)haze(b[0],b[1],17*b[2],17*b[2],hot,.62*k)
 shard(p,sz,i+spin*1.63,i%3===0?'#ff9451':'#ce76ff',i%6===0)
 }
 }
 if(r>.7){
 haze(X,f-7,178*k,36*k,purple,.81)
 haze(X,Y,r*3.72,r*3.14,purple,.77)
 haze(hx+23,hy-47,74,87,purple,.84*k)
 for(let i=0;i<32;i++){
 let a=i*2.39+spin,l=(1+rem(seed(i)-q*1.14)*1.84)*r
 let b=[],d=[]
 for(let j=0;j<18;j++){
 let w=j/17,u=l+w*64,v=a-w*.62
 let x=X+cos(v)*u,y=Y+sin(v)*u*.74
 b.push([x,y+sin(w*PI)*1.33]);d.unshift([x,y-sin(w*PI)*1.33])
 }
 face(b.concat(d),i%4?'#8a43ec98':'#ff8c5fa2')
 }
 disc(false)
 // Lensed back light curls around the sphere. Inner boundary is opaque.
 let g=c.createRadialGradient(X,Y,0,X,Y,r*1.52)
 ;[[0,'#01000e'],[.45,'#05021b'],[.539,'#190934'],[.567,'#6a1245'],[.586,'#ffd3a6'],[.60,'#fff6ae'],[.631,'#ff8734'],[.687,'#e42c5de8'],[.77,'#950cb4bf'],[1,'#8c0aff00']].forEach(([a,col])=>g.addColorStop(a,col))
 c.fillStyle=g;c.fillRect(X-r*1.53,Y-r*1.53,r*3.06,r*3.06)
 for(let i=0;i<68;i++){
 let a=i*2.4+spin*(1.18+seed(i)*.7),dr=seed(i+1),l=(.9+.36*dr)*r
 let A=[],B=[]
 for(let j=0;j<=18;j++){
 let v=j/18,ang=a+v*(.25+seed(i+2)*1.3),radius=l*(1+.065*sin(ang-yaw)),w=sin(v*PI)*r*.027
 A.push([X+(radius+w)*cos(ang),Y+(radius+w)*sin(ang)])
 B.unshift([X+(radius-w)*cos(ang),Y+(radius-w)*sin(ang)])
 }
 face(A.concat(B),dr<.38?'#ffefaca5':i%3?'#ff7859b3':'#d575ffd4')
 }
 disc(true)
 for(let i of [-1,1]){
 let x=X+i*cos(yaw)*r*.99,y=Y+i*sin(yaw)*r
 haze(x,y,r*1.32,r*.74,hot,.64,yaw)
 if(i===-1)lens(x,y,r*(.71+punch),bright,yaw)
 }
 if(h>=0&&h<.22){
 let a=h/.22
 haze(X,Y,229,53,hot,(1-a)**2,yaw)
 lens(X,Y,(1-a)**2*145,bright,yaw)
 }
 }
 if(h>.56){
 const pulse=(h-.56)/.6,e=ease(pulse),alpha=(1-pulse)**1.32
 withAlpha(alpha,()=>{
 let size=34+e*195
 for(let i=0;i<3;i++){
 let path=[]
 for(let j=0;j<=96;j++){
 let a=T*j/96,z=sin(a)*size
 path.push(P([X+cos(a)*size,Y+sin(a)*size*(.24+i*.11)-cos(a)*size*.23,z]))
 }
 face(path,null,i===0?'#fff6d7':i===1?'#fc52aa':'#8532ff',1+alpha*4)
 size*=.86
 }
 haze(X,Y,215,188,hot,.96*alpha)
 lens(X,Y,210*alpha,'#ff9752',-.18)
 for(let i=0;i<86;i++){
 let a=i*2.399,l=(19+e*202)*(.41+.78*seed(i)),z=(seed(i+66)-.37)*e*389
 let p=[X+l*cos(a),Y+l*sin(a)*.78+pulse*pulse*56,z],b=P(p)
 if(i%3===0)shard(p,15*seed(i+5)+4,a+spin*2,i%2?bright:'#d063ff')
 else ray(b[0],b[1],(X-b[0])*.46*alpha,(Y-b[1])*.45*alpha,2.71*b[2],i%2?'#ffe4a5':'#ff43cc')
 }
 })
 }
 }

 // Cataclysm. All world positions use the same lens as the Power Lab.
 const colors=['#28deff','#66ff93','#acbaff','#ffbc3f','#ff3054','#cf6cff','#26ffed','#ffda5e']
 const darks=['#1043ee','#029c5d','#572aff','#ea5619','#b0082c','#7617db','#085cf4','#f36c14']
 const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
 function ribbon(fn,w,col,deep,quality=24){
 if(w<=.11)return
 const path=seq(quality,fn)
 cable(path,u=>Math.max(.05,w*sin(u*PI)**.64),col,[deep,col,'#fffff0',col,deep],w*.75)
 }
 function streaks(x,y,q,col,N=56,D=1){
 if(q<=0)return
 withAlpha(q,()=>{
 for(let i=0;i<N;i++){
 let a=i*2.399,r=(75+seed(i+8)*256+rem(seed(i+2)-clock*2.1)*145)*D,l=(85+seed(i)*220)*D
 let dx=cos(a),dy=sin(a)*.69
 ray(x+dx*(r+l),y+dy*(r+l),-dx*l,-dy*l,(1+seed(i)*5)*D,i%4===2?'#ffffff8e':col+'99')
 }
 })
 }
 // Luminous ring in an arbitrarily tilted plane, split into near and far halves.
 function halo3(x,y,r,tilt,roll,spin,col,deep,front=0,weight=1){
 if(r<1)return
 function map(a,d,h=0){
 let u=d*cos(a),v=d*sin(a)*sin(tilt)-h*cos(tilt)
 return P([x+u*cos(roll)-v*sin(roll),y+u*sin(roll)+v*cos(roll),d*sin(a)*cos(tilt)+h*sin(tilt)])
 }
 let n=36
 for(let j=0;j<n;j++){
 let a=spin+j*T/n,b=a+T/n+.003
 if(front&&sin(a+.06)*front<0)continue
 let side=[map(a,r,-r*.055),map(b,r,-r*.055),map(b,r,0),map(a,r,0)]
 face(side,j%4?deep:col,deep,.55)
 let mesh=[map(a,r),map(b,r),map(b,r*.935),map(a,r*.935)]
 face(mesh,j%4?col:'#fffad2',col,.54)
 if(j%3===0){
 let A=map(a,r*.875),B=map(a,r*(j%6?.815:.69))
 line(A[0],A[1],B[0],B[1],col,weight*A[2]*1.6)
 }
 if(j%6===0){
 let A=map(a,r*(1+.19*weight)),B=map(a-.09,r*.96),C=map(a+.09,r*.96),M=map(a,r*.89,r*.075)
 face([A,B,M],deep,col,.84);face([A,C,M],'#fffeda',col,1)
 }
 }
 }
 function shock(x,y,q,col,deep,r=131){
 if(q<=0||q>=1)return
 let k=1-q,e=ease(q)
 withAlpha(k,()=>{
 for(let i=0;i<2;i++)ribbon(u=>{
 let a=T*u+i*2,d=(i?.73:1)*r*e
 return P([x+cos(a)*d,y+sin(a)*d*.21+cos(a)*d*.12,sin(a)*d])
 },(i?3:7)*k,col,deep,54)
 })
 haze(x,y,r*1.24,31,col,k*.9)
 }
 function quake(x,f,q,col,deep,scale=1){
 if(q<=0||q>=1)return
 let k=1-q,e=ease(q),size=scale*(.7+.3*k)
 shock(x,f-6,q,col,deep,162*scale)
 withAlpha(min(1,k*3.5),()=>{
 for(let i=0;i<14;i++){
 let a=i*2.399,pts=[],l=e*(65+seed(i)*137)*scale
 for(let j=0;j<=7;j++){
 let r=l*j/7,an=a+seed(i*60+j)*.24
 pts.push(x+cos(an)*r,f-8+sin(an)*r*.16)
 }
 stroke('#110b24',4,pts);stroke(col,1.3,pts)
 }
 for(let i=0;i<44;i++){
 let a=i*2.4,l=e*(33+seed(i)*136)*scale,dx=cos(a)*l,h=(28+seed(i+33)*113)*sin(q*PI)**.68*scale
 let z=sin(a)*l,rx=x+dx-z*(x-320)/F,ry=f-(f-180)*z/F
 shard([rx,ry-h,z],(4+seed(i+4)**2*15)*size,i+q*(i%2?-6:7),i%3?col:deep,i%7===1)
 }
 })
 }
 // A localized manga impact held for the simulation's existing hit-stop.
 function ink(x,y,age,col,deep,angle=0,scale=1){
 if(age<0||age>=.165)return
 let k=1-age/.165,s=scale*(.9+.25*ease(age/.16))
 withAlpha(k*k,()=>{
 c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s)
 let path=[]
 for(let i=0;i<66;i++){
 let a=T*i/66,d=i%2?45+seed(i)*25:75+seed(i)*143
 path.push([cos(a)*d,sin(a)*d*.7])
 }
 face(path,'#090518',deep,2)
 face(path.map(([a,b])=>[a*.72,b*.72]),col)
 face(path.map(([a,b])=>[a*.47,b*.47]),'#fffdf5')
 for(let i=0;i<28;i++){
 let a=i*2.4,u=cos(a),v=sin(a),l=61+seed(i)*76
 ray(l*u,l*v,u*seed(i+2)*138,v*seed(i+2)*138,1+seed(i)*4,i%2?col:'#fffae0')
 }
 face([[-454,1],[-13,-5],[-3,-121],[7,-5],[301,-1],[9,4],[1,134],[-7,4]],'#ffffff')
 c.restore()
 })
 }
 function cut3(x,y,r,a,tilt,phase,k,col,deep,w=21){
 if(k<=0)return
 let map=(u,offset=0)=>{
 let t=phase+4.38*u,d=r+offset,dx=d*cos(t),dy=d*sin(t)*sin(tilt)
 return P([x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a),d*sin(t)*cos(tilt)])
 }
 ribbon(u=>map(u),w*k,col,deep,42)
 ribbon(u=>map(u,r*.16),w*.19*k,'#fffddd',col,36)
 for(let i=0;i<13;i++){
 let u=seed(i),p=map(u,(seed(i+1)-.5)*r*.6),b=map(u-.074,(seed(i+1)-.5)*r*.6)
 ray(p[0],p[1],b[0]-p[0],b[1]-p[1],2.4*k,i%3?col:'#fffdeb')
 }
 }
 function blade(x,y,len,w,rot,col,deep,light='#fff8c2'){
 if(len<=0||w<=0)return
 c.save();c.translate(x,y);c.rotate(rot)
 let a=[0,0],b=[-w,-len*.16],d=[w,-len*.16],m=[0,-len*.8]
 haze(0,-len*.42,w*4,len*.76,col,.62)
 face([a,b,[-w*.78,-len*.8],m],grad(a,m,[col,deep,'#170e48',deep]),col,1)
 face([a,d,[w*.78,-len*.8],m],grad(a,m,[light,col,light,col]),light,1.45)
 for(let j of [-1,1]){
 let tip=[w*j*3.1,-len*.92],root=[0,-len*.71],stop=[w*j*1.45,-len*.74],top=[0,-len*.87]
 face([tip,root,stop],deep,col,1)
 face([tip,root,top],col,light,1)
 face([[0,-len*.12],[w*.29*j,-len*.62],[0,-len*.74]],light)
 }
 face([[0,-len*.68],[w,-len*.81],[0,-len],[-w,-len*.81]],'#20114b',col,2)
 face([[0,-len*.71],[w*.66,-len*.81],[0,-len*.94],[-w*.66,-len*.81]],col,light,1)
 lens(0,-len*.8,w*2.4,col)
 c.restore()
 }
 function thunder(x,y,q,col,deep){
 // Sculpted spirit snout, jaw, antlers and lightning mane.
 let e=ease((q+.23)/.36),s=(.53+e*.62)*clamp((q+.75)*2.5)*fade((q-.47)/.45)
 if(s<=.01)return
 let px=lerp(x+14,367,e)+34*clamp(q),py=lerp(y-81,170,e)-29*sin(e*PI)
 c.save();c.translate(px,py);c.rotate(-.26+.5*e);c.scale(s,s)
 haze(0,0,174,129,deep,.88)
 for(let i=0;i<9;i++){
 let v=i*14-79
 let tail=-132-i%3*34-14*sin(q*17+i)
 face([[0,0],[-50,v*.55],[tail,v-32],[-103,v*.91],[-124,v+1],[-60,v+8]],i%2?'#0c2396ca':'#1168ece0',col,1.4)
 }
 let faceFill=grad([0,-69],[0,32],['#69f8ff','#0077dd','#0d2886','#071848'])
 face([[-100,-57],[-70,-45],[-101,-101],[-44,-59],[-20,-68],[21,-26],[66,-23],[83,-9],[66,12],[13,7],[-22,12],[-62,57],[-57,30],[-92,42],[-64,6],[-115,12],[-77,-19]],faceFill,col,2.2)
 face([[-30,-33],[-128,-95],[-83,-51],[-106,-57],[-58,-24]],'#1552b8','#d5fdff',2)
 face([[-24,-34],[-109,-82],[-66,-46]],'#b4fdff')
 let jaw=.12+.41*clamp(1-abs(q-.025)*3)+.11*sin(10*q)
 c.save();c.translate(-15,9);c.rotate(jaw)
 face([[0,-1],[84,5],[91,-3],[83,17],[27,23],[3,20],[-27,32]],faceFill,col,2)
 for(let j=0;j<5;j++)shape('#fffab5',26+11*j,6,32+11*j,-6-(j===4?10:0),34+11*j,6)
 c.restore()
 for(let j=0;j<6;j++)shape('#fffadd',6+11*j,6,10+11*j,16+(j===5?13:0),16+11*j,6)
 face([[-58,-36],[14,-19],[10,-5],[-18,-9]],'#030c3a')
 face([[-34,-26],[11,-16],[3,-10],[-12,-13]],'#fff36e','#ffb61d',1)
 face([[53,-14],[72,-10],[61,-6]],'#092050')
 face([[-57,-6],[-15,1],[-70,16],[-38,2]],col)
 lens(-3,-16,53,'#ffd329',.16)
 c.restore()
 if(q>-.06&&q<.76){
 let k=fade((q-.29)/.47)
 for(let i=0;i<3;i++){
 let path=seq(25,(u,j)=>P([462+(i-1)*(1-u)*175+(seed(j+floor(q*23)+i*40)-.5)*55*sin(u*PI),-42+u*331,64*sin(u*PI+i)*sin(u*PI)]))
 cable(path,u=>(i===1?11:4)*k*(1+.45*cos(u*30)),col,[deep,col,'#fff','#fff',col,deep],13*k)
 }
 }
 }
 function sunWings(x,y,u,q,col,deep){
 let size=ease(u)
 if(size<.01)return
 for(let d of [-1,1]){
 for(let i=0;i<11;i++){
 let a=-1.33+i*.142+.21*sin(q*5),l=(184-i*7+13*cos(q*8+i*.46))*size,
 tip=P([x+d*(cos(a)*l+27),y+sin(a)*l,59*sin(i*.77+q*4)]),
 base=[x+10*d,y+15],b=[x+d*(27+l*.39*cos(a)),y+sin(a)*l*.44+i*1.36]
 face([base,[b[0],b[1]-24],tip,[b[0]+d*28,b[1]-2],[b[0]+d*34,b[1]+7]],grad(b,tip,[deep,col,'#fffbcd']),col,1)
 face([b,tip,[b[0]-d*8,b[1]-8]],'#ffffdb')
 }
 }
 haze(x,y,137,83,col,.52)
 }
 function surf(t,x,f,sz,col,deep,phase){
 // Outer breaker, translucent face, inner curl and rolling foam.
 let ox=x+(t*43),oy=f,sz1=sz*(.85+.12*sin(t*4+phase))
 if(sz1<.03)return
 let rot=t*2.8+phase
 function wave(u,k){
 let a=u*5.38-2.99,d=(132-103*u)*sz1,dx=cos(a)*d,dy=sin(a)*d
 let z=(k-.5)*121*sz1
 return P([ox+dx+(k-.5)*40,oy-97*sz1+dy+k*7,z])
 }
 for(let i=0;i<16;i++){
 let k=i/16
 let p=wave(.985,k),l=wave(.06,k),outer=seq(40,u=>wave(u,k)),inner=seq(40,u=>wave(u,k+.094))
 face(outer.concat(inner.reverse()),grad(l,p,['#082374',deep,'#00afea',col,'#d5fff8']),null)
 if(i%4===0)ribbon(u=>wave(u,k),3.4*sz1,col,deep)
 }
 for(let j=0;j<82;j++){
 let u=seed(j)*.92+.06,k=rem(seed(j+77)+t*.96),[a,b,m]=wave(u,k)
 let r=(.8+seed(j+5)*6)*sz1*m
 circle(a,b,r,j%3?'#ebffff':'#89fcff')
 if(j%2)circle(a+12*sin(j)+15*k,b-12*seed(j+2)-24*k,r*.51,'#9dfaff')
 }
 }
 // Every finisher shares the original casting clock. Negative q is anticipation.
 function finale(s,age,x,y,f,paint,size,act,fr,dir){
 let i=s.form,col=colors[i],deep=darks[i],q=age-1.62,u=clamp((q+.75)/.75),k=fade((q-.48)/.65),spin=age*4.6,groundY=f-6
 if(q<-.8)return
 if(i===5){
 night(age,x,y,f)
 if(q>.56)quake(438,groundY,(q-.56)/.6,col,deep,.98)
 if(q>=0)streaks(439,175,fade(q*4)*.7,col)
 return
 }
 if(q<0){
 let pull=ease(u)
 withAlpha(pull,()=>{
 haze(x,y-60,139,148,deep,.52)
 halo3(x,y-3,64*pull,.19,-.02,spin,col,deep,1,.71)
 for(let j=0;j<41;j++){
 let t=rem(seed(j)+age*1.27),a=j*2.4+spin,d=(1-t)*111
 let p=P([x+cos(a)*d,y-t*140,sin(a)*d])
 ray(p[0],p[1],0,4+t*17,2*p[2],j%2?col:'#fff6d0')
 }
 })
 }
 let rise=ease((q+.24)/.24),burst=clamp(q/.95)
 const impactX=464
 if(q>=0)streaks(464,190,fade(q*2.65)*.67,col,60)
 if(i===0)thunder(x,y,q,col,deep)
 if(i===1){
 for(let j=0;j<5;j++){
 let a=(q+.67-j*.09),charge=clamp(a/.29),p=clamp((q+.19-j*.079)/.27),d=clamp((q+.19-j*.079)/.67)
 if(a<=0||d>=1)continue
 let trail=v=>{
 let w=v*1.08,depth=sin(w*PI)*((j%2?1:-1)*123)
 return P([124+425*w,125+36*j+(2-j)*w*61+sin(w*PI)*(j%2?-52:33),depth])
 }
 let [xx,yy,m]=trail(p)
 withAlpha((1-d*d)*charge,()=>{
 if(p>0){
 ribbon(v=>trail(max(0,p-.77+v*.77)),13*m,col,deep,33)
 for(let l of [-1,1])ribbon(v=>{let [xx,yy,sz]=trail(max(0,p-.73+v*.73));return [xx,yy+l*19*sz,sz]},2.4,col,deep)
 }
 hero(1,xx,yy+41*m,1.16*m,'run',j,3,.84)
 lens(xx+24*m,yy,39*m,col,j%2?-.46:.42)
 })
 }
 if(q>=0)for(let j=0;j<3;j++){
 let a=q-j*.1
 if(a>=0)cut3(451,183,83+j*23,(j-1)*.96,.46,a*5+j,fade(a*1.57),col,deep,12)
 }
 }
 if(i===2){
 for(let j=0;j<5;j++){
 let p=q-abs(j-2)*.088,x0=451+(j-2)*74,y0=85+(j%2)*35,dy=ease((p+.13)/.153)
 let g=ease((p+.68)*3.5)*fade((p-.38)*2.82)
 if(g<=0)continue
 halo3(x0,y0,47*g,.36,.1,spin+j,col,deep,-1)
 let ax=x0-67*dy,ay=lerp(y0+13,307,dy)
 withAlpha(g,()=>{blade(ax,ay,(155+52*dy)*g,12,.28,col,deep)
 if(dy>.05)haze(ax+28,ay-92,39,178,deep,.79,.31)})
 halo3(x0,y0,47*g,.36,.1,spin+j,col,deep,1)
 if(p>0){shock(ax,f-12,p*1.9,col,deep,69);lens(ax,ay,77*fade(p*2.57),col,.09)}
 }
 }
 if(i===3){
 let launch=ease((q+.17)/.2)
 for(let j=0;j<4;j++){
 let rad=(113-j*13)*ease((q+.76-j*.095)*4.1)*k,xx=263+j*41+launch*(178-j*13)
 halo3(xx,199,rad,.22+.39*(1-launch),1.53,(j%2?-spin:spin),col,deep,-1)
 }
 let xx=lerp(269,505,launch),w=ease(u)*k
 if(launch>0){
 ribbon(v=>P([lerp(201,xx,v),202+sin(v*22+spin)*2,sin(v*PI)*76]),39*w,col,deep,46)
 for(let j=0;j<8;j++)ribbon(v=>{let a=j*.7854+spin*2+v*5
 return P([lerp(201,xx,v),202+cos(a)*w*52,sin(a)*w*52])},5*w,col,deep)
 }
 sphere(xx,198,47*w,col,deep)
 for(let j=0;j<4;j++){
 let rad=(113-j*13)*ease((q+.76-j*.095)*4.1)*k,rx=263+j*41+launch*(178-j*13)
 halo3(rx,199,rad,.22+.39*(1-launch),1.53,(j%2?-spin:spin),col,deep,1)
 }
 }
 if(i===4){
 if(q<0)lens(x+56,y-38,98*u,col,-.21)
 if(q>=0)for(let j=0;j<5;j++){
 let delay=j*.068,m=clamp((q-delay)*9.3),a=[-.27,.44,-.63,.89,-.05][j],h=fade((q-delay-.18)*2.14)
 if(q<delay||h<=0)continue
 let p=v=>P([470+(v-.68)*701,196+(v-.68)*701*a,105*sin((v-.68)*PI)])
 ribbon(v=>p(j===0?v:v*m),h*(j===0?11:6),col,deep,35)
 if(m<1){let [tx,ty]=p(m);lens(tx,ty,107,col,a)}
 }
 if(q>=0&&q<.78)cut3(403,190,170,-.3,.49,.4+q*6,fade(q/.78),col,deep,14)
 for(let j=0;j<56;j++){
 let a=j*2.41+spin,l=60+seed(j)*230,p=P([385+cos(a)*l,173+sin(a)*l*.5,l*cos(a+.64)*.84])
 let [xx,yy,m]=p
 withAlpha(u*k,()=>{c.save();c.translate(xx,yy);c.rotate(a+j);c.scale(m,m)
 face([[-6,-1],[-1,-3],[5,-1],[3,1],[5,2],[-2,3]],j%3?'#ff4963':'#ffd7cc')
 c.restore()})
 }
 if(q>=0&&q<.9)hero(i,x,y,size,act,fr,paint,1,dir)
 }
 if(i===6){
 for(let j=0;j<3;j++){
 let t=q+.43-.15*j,g=ease(t/.43)*fade((t-.56)/.53)
 if(g<=0)continue
 let xx=165+350*ease(t*.99)+47*j
 withAlpha(clamp(g*2),()=>{
 surf(t,xx,groundY,1.11*g,col,deep,j)
 for(let m=0;m<4;m++)ribbon(v=>P([lerp(116,xx+19,v),groundY-9-m*12-sin(v*PI*3+spin+m)*11-92*g*v**4,40*cos(m+v*5)]),9*g,col,deep)
 })
 }
 }
 if(i===7){
 let radial=117*ease(u)*k,drop=ease((q+.129)/.171)
 halo3(458,94,radial,.27,.02,spin,col,deep,-1)
 let ay=lerp(108,317,drop)
 for(let j of [-2,-1,1,2]){
 let delay=abs(j)*.079,g=ease((q-delay+.08)/.13)*fade((q-.37-delay)*2.6)
 if(g>0){
 let xx=458+j*56
 ribbon(v=>P([xx+j*16*(1-v),-56+v*373,15*sin(v*PI)]),11*g,col,deep)
 haze(xx,182,39,225,col,.57*g)
 }
 }
 blade(457,ay,282*k,31*k,0,col,deep)
 halo3(458,94,radial,.27,.02,spin,col,deep,1)
 if(q>0){halo3(458,294,134*ease(q*6)*k,.19,0,-spin,col,deep);lens(459,300,183*k,col)}
 }
 if(q>=0){
 let loc=i===2?289:i===6?225:i===7?247:185
 if(i!==6)quake(impactX,groundY,q/1.13,col,deep,i===1?.72:1)
 else shock(466,groundY,q,col,deep,178)
 ink(impactX,loc,q,col,deep,i===4?-.27:i===2||i===7?1.52:.14,i===4?1.21:.95)
 }
 }
 // Support technique, enemy technique, and contact layers.
 function trail(x,y,u,v,amount,w,col,deep,curve=0,reach=70,tail=.55,rot=0){
 if(amount<=0||amount>1+tail)return
 const end=clamp(amount),start=clamp(amount-tail)
 if(start>=end)return
 const path=t=>P([lerp(x,u,t)+rot*sin(PI*t),lerp(y,v,t)+curve*sin(PI*t),reach*sin(PI*t)])
 ribbon(t=>path(lerp(start,end,t)),w,col,deep)
 let [a,b,k]=path(end)
 haze(a,b,w*3*k,w*3*k,col,.86)
 if(amount<=1)lens(a,b,w*3*k,col,atan2(v-y,u-x))
 }
 function bloom(x,y,r,col,deep,t,count=6){
 for(let j=0;j<count;j++){
 let a=j*T/count+t
 let A=[x+cos(a)*r,y+sin(a)*r],m=[x+cos(a)*r*.62,y+sin(a)*r*.62]
 let b=[m[0]+sin(a)*r*.175,m[1]-cos(a)*r*.175],d=[2*m[0]-b[0],2*m[1]-b[1]]
 face([[x,y],b,A],deep,col,.9)
 face([[x,y],d,A],col,'#fffae5',.8)
 }
 lens(x,y,r*.9,col,t)
 }
 function root(x,y,h,w,skew,col,deep,a){
 let base=[x,y],top=[x+skew,y-h],left=[x+skew*.25-w,y-h*.54],right=[x+skew*.18+w,y-h*.39]
 face([[x-w*1.18,y],left,top,base],grad(base,top,['#17112d',deep,col]),'#100d24',1.7)
 face([base,top,right,[x+w*1.28,y]],grad(base,top,[deep,'#053e45',col]),col,1)
 face([[x-w*.62,y-h*.31],[x+skew-w*2.32,y-h*.62],[x+skew*.4-w*.6,y-h*.53]],deep,col,1)
 line(...top,...left,'#ddffcb',1.8)
 if(a)bloom(...top,w*1.29,col,deep,a,5)
 }
 function relay(i,q,x,y,u,v,big){
 if(q<0||q>1.14)return
 let col=team[i],deep=['#135fff','#c70945','#05704d','#6625d9'][i],m=big?1:.64,contact=q-.48,
 charge=ease(q/.21),release=fade((q-.42)*3.66)
 if(q<.6){haze(x,y,55*m,46*m,col,charge*release);lens(x+19,y-8,24*m*charge*release,col,-.21)}
 if(i===0){
 for(let j=-1;j<=1;j++){
 let p=(q-.15-abs(j)*.078)/(.33-.078*abs(j))
 trail(x,y+j*14,u,v+j*7,p,8*m,col,deep,j*57*m,83+j*51,.56)
 if(p>0&&p<1.27){
 let d=clamp(p),[a,b,k]=P([lerp(x,u,d),lerp(y+j*14,v+j*7,d)+j*57*m*sin(d*PI),(83+j*51)*sin(d*PI)])
 withAlpha(fade((p-1)*3.82),()=>{blade(a,b,k*m*58,m*4.8,atan2(v-y,u-x)-PI/2,col,deep)})
 }
 }
 if(q<.47&&big)halo3(x+33,y,30*charge,.52,1.52,q*7,col,deep)
 }else if(i===1){
 let p=clamp((q-.18)/.31),e=p*p*(3-2*p)
 if(q>=.18&&q<.82){
 let xx=lerp(x,u-39,e),yy=lerp(y,v+22,e)-43*sin(e*PI)
 if(e>.01)ribbon(d=>P([lerp(x,xx,d),lerp(y,yy,d),69*sin(d*PI)]),11*m,col,deep)
 for(let j=2;j>=0;j--)guardian(1,3,xx-j*24,yy+j*7,big?72:53,1-j*.33)
 if(q>.33)cut3(u-26,v,103*m,-.63,.65,1.33+e*3.1+contact*2,fade(contact/.36),col,deep,17*m)
 if(contact>=0)cut3(u-26,v,93*m,.71,.45,3.3+contact*8,fade(contact/.32),'#ffca68',deep,9*m)
 }
 }else if(i===2){
 if(big&&q>.08){
 let h=ease((q-.08)/.37)*fade((q-.77)*3.1)
 withAlpha(h,()=>{
 trail(x,y,51,267,(q-.08)/.4,6,col,deep,-42,30,1.1)
 bloom(50,264,36*h,col,deep,q*2,8)
 halo3(52,305,48*h,.27,0,q*4,col,deep)
 for(let j=0;j<6;j++){let dx=19+seed(j)*66,dy=310-rem(q*1.3+j*.17)*102;box(dx-5,dy-1,11,3,'#aeffa8');box(dx-1,dy-5,3,11,'#aeffa8')}
 })
 }
 for(let j=-2;j<=2;j++){
 let h=ease((q-.24-.045*abs(j))/.18)*fade((q-.54)/.33)
 if(h>.01)root(u+j*31*m,309,(319-v+39-abs(j)*26)*h,13*m*h,-j*9*m,col,deep,clock*2+j)
 }
 if(contact>0)shock(u,301,contact/.62,col,deep,126*m)
 }else{
 let p=clamp(q/.48),fly=p*p,xx=lerp(x,u,fly),yy=lerp(y,v,fly)-87*sin(p*PI)
 if(q<=.51){
 if(fly>0)ribbon(d=>{let b=p*d;return P([lerp(x,u,b*b),lerp(y,v,b*b)-87*sin(b*PI),31*sin(PI*b)])},8*m,col,deep)
 bloom(xx,yy,43*charge*m,'#ffdf89',deep,q*6,5)
 }
 if(q>.17&&q<.96){
 let k=ease((q-.17)/.24)*fade((q-.58)*2.8)
 halo3(u,103,63*k*m,.36,.12,clock*3,col,deep)
 if(q>.38){
 let d=ease((q-.38)/.115)
 ribbon(a=>P([u+7*cos(a*8)*k,96+d*a*171,14*sin(a*PI)]),19*k*m,'#ffcd6b',deep)
 haze(u,v,78*m*k,137*m*k,col,.62)
 }
 }
 }
 if(contact>=0){
 ink(u,v,contact,col,deep,i===1?-.59:.23,m*.54)
 if(contact<.55)shatter(u,v,contact,.57*m,i===3)
 }
 }
 function strikeTrail(j,q,x,y,u,v,col,deep){
 if(j===2){
 let k=ease(q/.42)
 if(q<.43){sphere(x+55,y-63,13*k,col,deep);lens(x+55,y-63,27*k,col)}
 if(q>.33)trail(x+49,y-61,u,v,(q-.33)/.114,12,col,deep,-23,61,1.84)
 }else if(q>.14&&q<.79){
 let p=clamp((q-.14)/.29),h=fade((q-.45)/.34)
 for(let a of [-1,1]){
 ribbon(t=>P([lerp(124,x+17,t),lerp(249,y-65,t)+a*14-((j===1)?65:9)*sin(t*PI),a*41*sin(t*PI)]),p*h*(a===1?8:4),col,deep)
 }
 if(q>.27)cut3(u,v,j===0?71:86,j===1?.91:-.53,.42,1.48+p*2+q*1.8,h,col,deep,14)
 }
 }
 function minion(e,z,t,col,guard,f){
 let x=e.x,y=e.y+sin(t*6)*4,deep=['#6527ce','#a01b44','#277435','#a32721'][z]
 let p=clamp((192-x)/101)
 if(z===0){
 for(let j of [-1,1])ribbon(u=>P([x+10+u*39,y+7*j+sin(u*7+t*13)*2,9*sin(u*6)]),2+p,col,deep,9)
 }else if(z===1){
 for(let j=0;j<5;j++){let k=rem(t*1.3+j*.2);shard([x+k*29,y+sin(j+t*6)*13,k*14],3,j+t,col)}
 }else if(z===2){
 for(let j=0;j<4;j++)circle(x+18+sin(j*.9+t*3)*10,y-20*rem(t+j*.25),2.5,col)
 }else{haze(x+11,y,32,20,col,.7);for(let j=0;j<4;j++)ray(x+6,y+(j-2)*3,18+sin(t*19+j)*9,-3,2,col)}
 small(x,y,z,false,t,col)
 if(e.hp<5)cut3(x,y,20,.86,.84,t*3,.65,col,deep,2.4)
 if(p>0){
 let tx=guard?97:50,ty=guard?y:f-45
 withAlpha(p,()=>{trail(x,y,tx,ty,p*p,4+p*3,col,deep,[0,-18,12,-26][z],18,.86);if(guard)halo3(94,y,26*p,.56,1.5,t*3,'#7cffff','#155fce')})
 }
 }
 function moonDisc(q){
 let k=fade((q-.48)/.65),r=ease((q+.75)/.75)*98*k
 if(r<.5)return
 let g=c.createLinearGradient(0,76,0,279);g.addColorStop(0,'#ffdf8e');g.addColorStop(.42,'#ff183f');g.addColorStop(1,'#520529')
 haze(437,167,183,188,'#ff2541',.68*k);circle(437,167,r,g)
 for(let j=0;j<9;j++){let v=sin(j*432)*r*.9,l=sqrt(max(0,r*r-v*v));box(437-l,167+v,2*l,1+j%4,'#470936ca')}
 }
 // Incoming boss powers have a distinct tell for the full guard window.
 function nemesis(z,wind,age,bx,by,guard,f,red,cast){
 let q=clamp(1-wind/1.65),t=clock,col=red,deep=['#a60ee5','#be071e','#0b7343','#d30d32'][z],
 u=guard?317:55,v=guard?204:f-44,x=bx-72,y=by-91
 if(cast){
 let r=22+fade(q)*43
 withAlpha(q,()=>{
 if(z===0){
 for(let j=-1;j<=1;j++){
 let a=t*3+j*T/3,xx=x+cos(a)*36,yy=y+sin(a)*36
 line(xx,yy,u,v,col+'de',1)
 sphere(xx,yy,8*q,col,deep)
 }
 halo3(x,y,56*q,.66,1.24,t*3,col,deep)
 sphere(x,y,24*q,col,deep)
 for(let j=0;j<4;j++)arc(u,v,r,j*PI/2+t*4,1.12,4,col)
 }else if(z===1){
 let xx=bx-59,yy=110
 halo3(xx,yy,74*q,.37,-.88,t*3,col,deep)
 for(let j=0;j<12;j++){let dx=rem(j*.213+t*.3),a=j+t*3;shard([u+(xx-u)*dx,lerp(v,yy,dx)+sin(a)*38,39*cos(a)],5+q*3,a,'#ff9571',true)}
 line(68,292,591,55,'#ff4c4e',1.4)
 lens(xx,yy,31+q*52,'#ffa951',-.46)
 if(wind<.38)cut3(354,179,141,-.51,.37,1+(1-wind/.38)*2,q,col,deep,18)
 }else if(z===2){
 for(let j=0;j<8;j++){
 let l=clamp(q*2-.136*j),xx=491-j*(495-u)/7
 root(xx,f,l*(66+sin(j)*16),12*l,-18*l,col,deep,0)
 }
 halo3(430,295,133*q,.18,0,t,col,deep)
 bloom(472,174,48*q,col,deep,t*1.8)
 }else{
 let p=ease((q-.68)/.32),xx=lerp(418,u,p),yy=lerp(145,v,p)-50*sin(p*PI)
 let r=52*q
 halo3(xx,yy,1.53*r,.46,-.35,t*4,col,deep,-1)
 sphere(xx,yy,r,'#ff9029',deep)
 circle(xx,yy,r*.81,'#220d27')
 for(let j=0;j<6;j++)arc(xx,yy,r*.82,j*1.05+t*3,.87,7,'#ffcb53')
 halo3(xx,yy,1.53*r,.46,-.35,t*4,col,deep,1)
 lens(xx-.75*r,yy,40*q,'#ffbc45',-.27)
 }
 })
 return
 }
 if(age<0||age>=.64)return
 let k=fade(age/.6)
 withAlpha(k,()=>{
 if(z===0){
 for(let j=-1;j<=1;j++){
 let a=t*11+j*T/3
 ribbon(d=>P([lerp(422,u,d),lerp(141+28*j,v,d)+sin(5*d+a)*31*sin(PI*d),cos(5*d+a)*39*sin(PI*d)]),10*k,col,deep)
 }
 lens(408,144,64*k,col)
 }else if(z===1){
 cut3(u+62,v-14,138,-.54,.44,1.96+age*7,k,col,deep,28)
 ribbon(d=>P([lerp(u-64,527,d),lerp(v+37,71,d),102*sin(d*PI)]),10*k,'#ffb560',deep)
 }else if(z===2){
 for(let j=0;j<=6;j++){
 let p=1-j/6,xx=lerp(u,470,p),h=(164+31*sin(j))*fade(age*1.83)
 root(xx,f,h*(.44+seed(j+5)*.68),11*k,-35*k,col,deep,j+clock)
 }
 quake(u,f,age/.63,col,deep,.82)
 }else{
 for(let j=0;j<4;j++)ribbon(d=>P([lerp(433,u,d),lerp(193,v,d)+sin(d*6+t*9+j*1.6)*26*sin(d*PI),sin(d*7+j*1.6)*42*sin(d*PI)]),18*k,j%2?'#ffad33':'#ff541c',deep)
 for(let j=0;j<27;j++){
 let d=rem(seed(j)+age*2.3)
 shard([lerp(436,u,d),lerp(188,v,d)+sin(j*2.4)*49,64*sin(j)*sin(d*PI)],8*k,j+t*5,'#ffac4c',true)
 }
 }
 if(!guard){ink(u,v,age,col,deep,-.3,.76);shatter(u,v,age,.91,true)}
 })
 }
 function contactArmor(x,y,q,col,z,power,smallHit){
 let k=fade(q/.39),d=ease(q/.28)
 if(k<=0)return
 const size=smallHit?26:56
 const metal=['#57edff','#ffbf6d','#9dfa81','#ff8559'][z]
 withAlpha(k*.88,()=>{
 // A short, visibly broken set of plates. This is hit feedback, not immunity.
 for(let j=0;j<6;j++){
 let a=j*T/6+q*.8,l=size*(.71+seed(j)*.26+d*.4)
 let p=P([x+cos(a)*l*.69,y+sin(a)*l,sin(a)*l*.35])
 shard([p[0],p[1],0],size*(.35-d*.29),a+q*4,metal)
 }
 })
 if(power>0)ink(x,y,q,col,darks[z],.18,.49)
 }
 function aid(z,q,h,xx,yy,f){
 if(q<0||q>2)return
 let m=ease(q*4)*fade((q-1.39)/.6),col=team[z],deep=['#224ada','#ba194b','#196b4d','#7d28d7'][z],t=q*4
 if(m<.02)return
 let braced=h<.41?1-h/.41:0
 withAlpha(m,()=>{
 let center=90,w=28+braced*7
 haze(xx,yy,47,47,col,.49)
 if(z===0){
 for(let a of [-1,1]){
 let x=xx+31,y=yy+a*25
 face([[x+17,y],[x-2,y-6],[x-16,y],[x-2,y+6]],deep,col,1.5)
 line(x-6,y,x+12,y,'#fff',2)
 if(braced)trail(x,y,280,207,1,2.5,col,deep,a*28,45,1)
 }
 }else if(z===1){
 for(let a of [-1,1])blade(xx+a*37,yy+26,58,3.5,a*.81,col,deep)
 if(braced)cut3(183,180,105,-.35,.37,3+h*6,braced,col,deep,6)
 }else if(z===2){
 for(let j=-1;j<=1;j++)root(52+j*23,f-8,58+braced*38-abs(j)*16,8,j*11,col,deep,t)
 if(braced)bloom(xx,yy-31,17*braced,col,deep,t)
 }else{
 for(let j=0;j<3;j++){
 let a=j*T/3+t,x=xx+w*cos(a),y=yy+sin(a)*w
 bloom(x,y,9,col,deep,t,5)
 }
 if(braced)halo3(256,202,119*braced,.4,1.55,t,col,deep)
 }
 if(h>.16&&h<.64){
 let p=(h-.16)/.4
 trail(xx,yy,309,191,p*1.5,5,col,deep,-68,35,.52)
 }
 })
 }
 function bossBrace(z,q,x,y,col){
 let k=fade(q/.26),decay=ease(q/.24)
 if(k<=0)return
 withAlpha(k*.75,()=>{
 let deep=['#4b167d','#7c1931','#1d602f','#6e1329'][z]
 for(let j=0;j<5;j++){
 let a=PI+(j-2)*.52,d=56+31*decay
 let X=x+cos(a)*d,Y=y+sin(a)*d
 if(z===0){
 let p=seq(6,v=>[X+cos(v*T)*12,Y+sin(v*T)*12])
 face(p,deep+'bc',col,1.5)
 }else if(z===1){
 let tip=[X+cos(a)*23,Y+sin(a)*23]
 face([tip,[X-5,Y-4],[X+20,Y],[X,Y+12]],deep,col,1.4)
 }else if(z===2)shard([X,Y,0],17*k,a+q*2,col)
 else{
 cut3(X,Y,18,a,.56,q*4,1,col,deep,4)
 }
 }
 })
 }

 function battle(s,paint,o={}){
 low=o.low===undefined?s.reduce:!!o.low;actors=o.actors!==false // app
 const time=s.time,t=clock=low?floor(time*8)/8:time,b=s.rt,z=s.zone,r=W.realms[z],form=s.form,f=r.floor,col=pal[form],red=r.bad
 const defeated=s.mode!=='raid',won=s.mode==='won',after=defeated?s.after:0,wind=s.assault-b,ia=time-s.impact,ga=time-s.ward,ca=time-s.reflect,ba=time-s.beacon,da=time-s.stagger,ua=time-s.cut,aa=time-s.arc
 const ult=ua>=0&&ua<2.78,blastAt=ua-1.62,reflect=ca<1.1,hit=da<.38,partyOn=ba<3.22,arcOn=aa<1.12
 let a=s.fx.findLast(x=>x.type==='basic'&&time-x.t<.92),normal=a?time-a.t:8,casting=wind<1.67&&!defeated&&!ult
 let viewX=320,viewY=175,zoom=1,shake=0
 if(!low){
 if(casting){zoom+=.12*ease((1.66-wind)*1.4)*clamp(wind*4);viewX=445}
 if(ult){zoom+=.27*ease(ua*2)*clamp((1.68-ua)*3)+.12*clamp(1-blastAt*2)*clamp(blastAt*30);viewX=blastAt<0?160:457}
 if(partyOn)zoom+=.06*sin(ba/3.22*PI)
 if(normal<.82)zoom+=.05*sin(normal/.82*PI)
 if(hit)shake+=s.force*3.8*fade(da*3)
 if(ia<.4)shake+=7*fade(ia*3)
 if(aa>.36&&aa<.81)shake+=2.3
 if(da<.19)zoom+=s.force*.029*fade(da*5)
 }
 let pan=R(shake*sin(t*172)),tilt=R(shake*.7*cos(t*119))
 c.save();c.imageSmoothingEnabled=false;box(0,0,640,360,'#0a0b1d')
 c.save();c.translate(viewX+pan,viewY+tilt);c.scale(zoom,zoom);c.translate(-viewX,-viewY)
 if(realms)c.drawImage(realms[z],0,0);else c.drawImage(scene,z%2*836+3,floor(z/2)*470+3,830,464,-4,-4,648,368) // app: 1:1 pixel realm
 let dark=.29+(casting?.17:0)+(ult?.41:0)+(partyOn?.15:0)+(arcOn?.2:0)
 withAlpha(low?.36:dark,()=>box(-12,-12,670,400,'#07041f'))
 if(ult||arcOn||reflect||casting||partyOn){
 let shade=ult||arcOn?col:reflect?'#64eaff':partyOn?'#a476ff':red
 if(!low)for(let j=0;j<68;j++){let p=(seed(j)+t*1.22)%1,ang=j*2.41
 let x=317+cos(ang)*p*503,y=185+sin(ang)*p*300
 if(p>.54)ray(x,y,cos(ang)*111,sin(ang)*53,1.5,shade+'6a')}
 }
 for(let i=0;i<22;i++){let x=(i*71+t*35)%658,y=346-((seed(i)*310+t*46)%309);box(x,y,2,2,r.color+'9d')}
 const lx=50,ly=f-43
 box(lx-3,ly+7,6,40,'#191629');box(lx-12,f-4,24,5,'#231b39')
 glow(lx,ly,55,r.color,.64);shape('#160f23',lx-17,ly-14,lx,ly-27,lx+17,ly-14,lx+12,ly-12,lx+10,ly+14,lx-10,ly+14,lx-12,ly-12)
 box(lx-8,ly-11,16,20,r.color);star(lx,ly,6,'#fff');box(lx-13,ly+11,26,3,'#ef9659');box(lx-11,ly-16,22,2,'#ffdf78')
 let bx=494,by=f-(z===0?61:0)+(z===0?sin(t*3)*6:0),pose=-1,bw=[225,224,228,246][z]
 if(b<4.3){let q=clamp((b-1.46)/1.42)
 withAlpha(clamp(4.3-b),()=>{glow(483,183,175,red);sigil(483,183,1+117*q,t*1.3,red);for(let i=0;i<3;i++)arc(483,183,102*q+i*8,i*2-t*3,1.74,11,red)})
 bx+=193*(1-ease((b-2.16)/1.43))}
 if(casting){pose=wind<.27?1:0;bx+=15*sin((1.67-wind)*2.13)}
 if(ia<.52)pose=1
 if(hit&&s.force>=1&&!casting&&ia>.34){pose=2;bx+=low?0:s.force*11*fade(da*3.2)}
 if(won)pose=2
 if(pose===0)bw=[207,194,184,230][z]
 if(pose===1)bw=[263,296,284,292][z]
 if(pose===2)bw=[235,233,219,201][z]
 if(pose===1&&!low){let k=casting?ease((.27-wind)/.27):fade(ia*2.4);bx-=k*[43,138,34,45][z]}
 let vanish=won?clamp((after-.21)*1.8):0
 if(!low&&ult&&form===4)moonDisc(blastAt)
 if(b>2.16&&vanish<1){
 circle(bx,f+1,92,'#0c081c8e',0,8);glow(bx,by-105,135,red,.3)
 invader(s,bx,by,pose,bw,1-vanish,vanish)
 }
 if(won&&low)blast(484,194,after/1.3,'#ffd665',177,51);else if(won&&after<1.31){quake(475,f,after/1.3,'#ffc979',red,.92);shatter(468,189,after*.61,1.2,true)}
 for(let e of s.enemies)if(!defeated&&e.x<633){if(low)small(e.x,e.y+sin(t*6)*4,z,false,t,red);else minion(e,z,t,red,s.guard>time,f)}
 let hx=160,hy=f,act=b<.8?'startled':b<2?'run':'idle',size=1.43,fr=floor(t*9)%8,dir=false
 if(won&&!ult&&after>1.05)act='celebrate'
 if(!won&&defeated)act='purr'
 if(casting)act='angry'
 if(normal<.92&&!ult&&!defeated&&!arcOn&&ga>1.7&&!reflect){
 let q=normal,target=a.x
 act=q<.19?'charge':q<.5?['run','swoop','lightning_breath'][a.j]:q<.74?'air_brake':'land'
 let k=ease((q-.16)/.27)*fade((q-.49)/.37)
 if(a.j!==2){
 hx+=k*(target-230);hy+=k*(a.y-f+59)-sin(k*PI)*(a.j?84:13)
 if(!low&&k>.1)for(let j=1;j<=3;j++)hero(form,hx-j*18,hy+3*j,size,act,fr,paint,.33-.075*j)
 if(low&&q>.22&&q<.78)arc(target,a.y,65,PI*(q*3.3-1.8),3.65,14*fade((q-.43)*3),col,a.j?.78:-.72,.59)
 }else{
 hy-=sin(clamp(q/.86)*PI)*55
 if(low){
 if(q<.42)vortex(hx+42,hy-61,q/.42,col,54)
 else if(q<.69)laser(hx+47,hy-61,target,a.y,10*fade((q-.45)/.24),col)
 }
 }
 }
 if(!low&&normal<.86&&!ult&&!defeated&&!arcOn&&ga>1.7&&!reflect)strikeTrail(a.j,normal,hx,hy,a.x,a.y,col,darks[form])
 if(ga<1.74||reflect){act=ca<.68?'roar':'wing_display';hx=154-(low?0:17*fade(ia*3))}
 if(arcOn){act=aa<.34?'charge':'lightning_breath';hx-=12*sin(clamp(aa)*PI);hy-=17*sin(aa*PI)}
 if(ult){
 let rise=ease((ua-.51)/.86)*fade((ua-2.11)/.64)
 act=ua<.72?'charge':ua<1.35?'takeoff':ua<1.62?'wing_display':ua<2.24?'roar':'descend'
 hy-=rise*(low?15:66);size+=.26*rise;fr=ua>1.31&&ua<2.22?4:floor(ua*11)%8
 if(form===4&&blastAt>0&&!low){
 let k=ease(blastAt/.16)*fade((blastAt-.77)/.31);hx+=391*k;hy+=47*k;dir=k>.8;act='skid'
 }
 }
 if(!low&&ia<.37&&!s.wasGuarded){act='skid';hx-=35*fade(ia*3)}
 circle(hx,f,55,'#0a071b8c',0,6)
 glow(hx,hy-55,93,ult?col:r.color,.48)
 if(!low&&hit&&!ult&&s.force>0)bossBrace(z,da,489,185,red)
 if(!ult&&s.friend&&!partyOn)hero(form===6?1:6,85,174+sin(t*4)*9,.99,partyOn?'lightning_breath':'hover',fr,0)
 if(!ult&&partyOn){
 let q=clamp(ba*3)*fade((ba-2.71)*2)
 withAlpha(q,()=>{sigil(153,206,113,t*.56,'#c694ff',.95)
 for(let i=0;i<4;i++){
 let x=[96,263,71,216][i],y=[117,277,264,102][i]
 let delay=ba-.17-.47*i,ap=delay<0?1:delay<.23?3:delay<.57?2:0
 let yy=y+sin(t*5+i)*6+(low?0:65*(1-q))
 glow(x,yy,51,team[i],.72);if(i!==1||delay<.18||delay>.82)guardian(i,ap,x,yy,delay>0&&delay<.71?71:53)
 if(low)party(i,delay,x+8,yy,453,185,true);else relay(i,delay,x+8,yy,453,185,true)
 }
 if(s.friend&&ba>1.7&&ba<2.49){hero(form===6?1:6,151,214,.9,"lightning_breath",fr,0);if(low)sparkline(174,163,461,197,"#72e6ff");else trail(174,163,461,197,(ba-1.7)/.44,8,"#72faff","#2754cf",-72,66,.83)}
 })
 }else if(!ult){
 let ally=s.fx.findLast(e=>e.type==='ally'&&time-e.t<1.14),a=ally?time-ally.t:5
 let x=82,y=199+7*sin(t*4),p=a<.21?1:a<.55?2:a<.8?3:0
 if(!low&&ga<2)aid(z,ga,ca,x,y,f);guardian(z,p,x,y,48)
 if(ally){if(low)party(z,a,x+13,y,ally.x,ally.y,false);else relay(z,a,x+13,y,ally.x,ally.y,false);if(s.friend&&a>.2&&a<.56){if(low)laser(115,141,ally.x,ally.y,3,'#9bdbff');else trail(115,141,ally.x,ally.y,(a-.2)/.27,5,'#92ffff','#244ade',-26,49,.82)}}
 }
 if(!low&&ult&&form===7)withAlpha(fade((ua-2.31)/.47),()=>sunWings(hx,hy-64,(ua-.71)/.78,ua,col,darks[7]))
 hero(form,hx,hy,size,act,fr,paint,1,dir)
 if(!low&&casting)nemesis(z,wind,ia,bx,by,s.guard>time,f,red,true)
 else if(casting){
 let q=clamp(1-wind/1.65),tx=ga<1.65?242:103,ty=211
 if(z===0){
 sigil(bx-86,by-90,38*q,-t*2,red)
 for(let j=-1;j<=1;j++){line(bx-79,by-90+j*29,tx,ty,red,1);circle(tx,ty,16+(1-q)*72,red,2)}
 vortex(bx-75,by-92,q,red,69)
 }else if(z===1){
 let k=ease(q);laser(255,283,591,78,2*k,red,false);flare(bx-48,112,14+q*34,'#ff9077')
 if(wind<.35)arc(301,175,113,1+q*2,3.9,16,red,-.2,.6)
 }else if(z===2){
 sigil(447,f-5,q*128,t,red,.26,9)
 for(let j=0;j<9;j++){let x=467-j*31,h=clamp(q*2-j*.14)*76
 shape('#19523f',x-14,f,x-35,f-h,x+13,f);line(x-13,f,x-35,f-h,red,3)}
 ground(452,f,q,red,90)
 }else{
 let p=ease((q-.73)/.34),x=393-171*p,y=130+83*p,k=9+q*41
 glow(x,y,108,red,.91);circle(x,y,k,'#10091a');moon(x,y,k,t,red);flare(x+k,y,17,'#ffde67')
 }
 }
 if(!low&&ia<.64)nemesis(z,wind,ia,bx,by,s.wasGuarded,f,red,false)
 else if(ia<.53){
 let x=s.wasGuarded?251:58,y=s.wasGuarded?212:ly
 let k=fade(ia/.53)
 if(z===0)for(let i=-1;i<=1;i++)laser(413,136+27*i,x,y+6*i,8*k,red)
 if(z===1){arc(x+29,y,114,2.92+ia*4,3.66,21*k,red,-.58,.73);laser(x-42,y+53,452,90,8*k,red)}
 if(z===2){ground(x,f,ia/.53,red,148);for(let j=0;j<7;j++)ray(367-j*36,f,-36,-112*k,16*k,red)}
 if(z===3){laser(430,205,x,y,24*k,red);moon(x+23,y,47*k,t,'#ff9632')}
 if(!s.wasGuarded)blast(x,y,ia/.57,red,124)
 }
 if(!low&&(ga<2||reflect)){
 let hold=reflect?min(ga,1.37+max(0,ca-.53)*1.38):ga
 prism(hold,ca,f)
 if(reflect){
 ink(emitter[0],emitter[1],ca,'#79ffff','#064ddc',-.28,.76)
 shock(emitter[0],f-8,ca/.58,'#52ffef','#1850ed',119)
 if(ca>.18&&ca<.71)halo3(361,196,51*ease((ca-.18)*8)*fade((ca-.45)*4),.38,1.44,ca*8,'#ffdf7f','#ef6715')
 }
 }else if(ga<2||reflect)barrier(reflect?min(1.45+max(0,ca-.74)*1.4,ga):ga,z,t,ca,'#53faff')
 if(!low&&reflect&&ca>.22&&ca<1.05)jet(emitter[0],emitter[1],ca-.22,.29,.83,true,f);else if(reflect&&ca>.22&&ca<1.05){
 let k=ease((ca-.22)/.3),w=19*fade((ca-.55)/.5)
 laser(237,207,237+231*k,207-22*k,w,'#5eeeff')
 sparkline(237,209,237+231*k,209-22*k,'#fff195')
 sigil(263+192*k,193,48*fade(ca-.4),t*3,'#77ffff',.66)
 }
 if(!low&&arcOn){
 chain(aa,hx+56,hy-68,f)
 if(aa>.25&&aa<.91){
 let g=ease((aa-.25)*7)*fade((aa-.58)*3)
 streaks(463,186,.46*g,'#67deff',31)
 shock(hx+36,f-2,(aa-.25)/.66,'#54deff','#1241fc',96)
 }
 }else if(arcOn){
 let px=hx+55,py=hy-69
 if(aa<.39)vortex(px,py,aa/.39,col,127)
 if(aa>.26){
 let k=ease((aa-.26)/.11),w=21*fade((aa-.66)/.46)
 laser(px,py,px+(474-px)*k,py+(179-py)*k,w,col);sparkline(px,py-10,466,185,col)
 for(let i=0;i<3;i++)arc(272+71*i,220-13*i,54,t*7+i*2,4.8,7,col,1.4,.42)
 sigil(px,py,49,t*2,col);flare(px,py,39,col)
 }}
 if(!low&&ult)finale(s,ua,hx,hy,f,paint,size,act,fr,dir);else if(ult){special(s,ua,hx,hy,col);if(form===4&&blastAt>0&&blastAt<.9)hero(form,hx,hy,size,act,fr,paint,1,dir)}
 for(let e of s.fx){
 let a=time-e.t
 if(!low&&e.type==='breach'&&a<.54){
 let color=e.blocked?'#69ffff':red
 if(e.blocked)cut3(96,e.y,34,1.52,.58,a*5,fade(a*2),color,'#1865ce',5)
 shatter(e.blocked?90:lx,e.blocked?e.y:ly,a,.48,!e.blocked)
 }
 if(e.type!=='hit'||a<0||a>.86)continue
 if(!low&&e.weight<3){
 let tone=e.source==='counter'?'#ffcd51':e.source==='arc'?'#6bedff':col
 if(e.source!=='team'&&e.source!=='ally'){
 shatter(e.x,e.y,a,e.weight===2?1:e.weight?.64:.43,e.source==='counter')
 contactArmor(e.x,e.y,a,tone,z,e.weight,!e.chain)
 }
 if(e.weight===2&&e.source!=='team')shock(e.x,f-6,a/.62,tone,darks[form],142)
 }else if(e.weight<3)blast(e.x,e.y,a/(.36+e.weight*.12),e.source==='counter'?'#7dffff':col,39+e.weight*32,14+e.weight*8)
 withAlpha(fade((a-.56)/.28),()=>{let tx=e.x-8+((e.chain||1)%3)*22,ty=e.y-18-53*ease(a/.64)
 words('−'+e.n,tx,ty,e.weight>1?'#fff095':'#fbffff',e.weight>1?27:17,'center')})
 }
 c.restore()
 // HUD stays locked to the viewport during the camera move.
 if(o.hudY)c.translate(0,o.hudY) // app
 let bar=ult?20*clamp(ua*4)*clamp((2.78-ua)*4):0
 if(bar){box(0,0,640,bar,'#060615');box(0,360-bar,640,bar,'#060615')}
 function meter(x,w,name,hp,bg){
 box(x,10,w,32,'#080b21de');words(name,x+9,24,'#fff',11);words(Math.ceil(hp*100)+'%',x+w-8,24,bg,10,'right')
 box(x+9,30,w-18,5,'#3a3553');box(x+9,30,(w-18)*clamp(hp),5,bg)
 for(let j=1;j<8;j++)box(x+9+(w-18)*j/8,30,1,5,'#15122977')
 }
 if(!ult&&!defeated){
 meter(11,176,'LANTERN',s.core/100,'#68ffe3');meter(411,218,r.boss.toUpperCase(),s.hp/s.max,red)
 let msg=casting?'GUARD   '+wind.toFixed(1)+' s':reflect?'PERFECT GUARD':arcOn?'CHAIN ARC':partyOn?['PIP  /  CROSS FIRE','KIKO  /  QUICKDRAW','MOMO  /  REGROWTH','LUMA  /  STARFALL'][min(3,floor(max(0,ba-.25)/.48))]:ga<1.65?'PRISM WARD':b<2?'RIFT OPEN':b<4?r.boss.toUpperCase():s.time-s.lastDmg<1.9?s.chain+' HIT CHAIN':''
 if(msg){box(209,12,183,28,'#0b0c25ea');box(208,12,3,28,casting?red:col);words(msg,300,30,casting?'#ffbd91':'#fff',11,'center')}
 if(casting){box(211,37,180*wind/1.67,3,red);words(r.attack.toUpperCase(),520,59,'#fff5de',11,'center')}
 if(!s.demo){box(11,340,149,11,'#0d0c29');box(14,343,143*clamp(s.charges/100),5,col);words(s.charges>=100?'LIMIT READY':'LIMIT   '+floor(s.charges)+'%',14,335,'#fff',10)}
 }
 if(ult){
 cutin(s,ua/1.02,col)
 if(ua>1||low){words(W.finishers[form].toUpperCase(),320,34,col,16,'center');words(Engine.forms[form][0].toUpperCase(),320,51,'white',10,'center')}
 }
 if(defeated&&after>1.23){
 let k=ease((after-1.23)/.46)
 withAlpha(k,()=>{box(120,96,400,73,'#08071ce9');box(120,96,400,2,col);words(won?'LANTERN SECURED':'SPARK RESCUED',320,130,'#fff2b0',22,'center');words(won?r.token.toUpperCase()+'   /   '+s.counter+' REFLECTED':'No trophies lost',320,153,'white',12,'center')})
 }
 c.restore()
 }
 battle.effects={sync(t,quiet=false){clock=t;low=quiet},halo3,shock,quake,ink,cut3,blade,thunder,sunWings,surf,finale,trail,bloom,root,relay,guardian,shard,lens,haze,shatter,sphere,prism,jet,night,streaks,flare,sparkline,laser,blast,arc,vortex,ribbon,P}
 return battle
}
if(typeof module!=='undefined')module.exports=battleRenderer
