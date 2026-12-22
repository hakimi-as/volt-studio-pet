'use strict'
function makeStage(cv,images,E,L,sheet,combat,canvas){
 const c=cv.getContext('2d'),{sin,cos,PI,round:R,floor,min,max,abs}=Math,T=2*PI,cache=new Map()
 const bound=n=>min(1,max(0,n)),frac=n=>n-floor(n),rng=n=>frac(sin(n*173.56+9)*5788)
 const pale='#fff6c6',ice='#87eeff',pink='#fe76ac',mint='#6af4ae',gold='#ffc352',dark='#120f30',vio='#b580ff'
 const anim=Object.fromEntries(E.animations.map((v,i)=>[v.name,i]))
 const alpha=(a,fn)=>{if(a<=0)return;c.save();c.globalAlpha*=bound(a);fn();c.restore()}
    const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(R(x), R(y), R(w), R(h)); };
    function line(x, y, u, v, col, w = 1) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(R(x), R(y)); c.lineTo(R(u), R(v)); c.stroke(); }
    function shape(col, ...a) { c.fillStyle = col; c.beginPath(); c.moveTo(R(a[0]), R(a[1])); for (let i = 2; i < a.length; i += 2) c.lineTo(R(a[i]), R(a[i + 1])); c.closePath(); c.fill(); }
    function circle(x, y, r, col, w = 0, h = r) { if (r <= 0 || h <= 0) return; c.beginPath(); c.ellipse(R(x), R(y), r, h, 0, 0, T); if (w) { c.strokeStyle = col; c.lineWidth = w; c.stroke(); } else { c.fillStyle = col; c.fill(); } }
    function star(x, y, r, col) { box(x - r, y, 2 * r + 1, 1, col); box(x, y - r, 1, 2 * r + 1, col); if (r >= 4) box(x - 1, y - 1, 3, 3, '#ffffff'); }
    function glow(x, y, r, col, a = 0.55) {
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00');
      c.save(); c.globalAlpha *= a; c.globalCompositeOperation = 'screen'; box(x - r, y - r, 2 * r, 2 * r, g); c.restore();
    }
    function words(t, x, y, col = '#ffffff', size = 11, align = 'left') {
      c.save(); c.font = 'bold ' + size + 'px monospace'; c.textAlign = align; c.fillStyle = '#110e24'; c.fillText(t, R(x) + 1, R(y) + 1); c.fillStyle = col; c.fillText(t, R(x), R(y)); c.restore();
    }
    function bolt(x, y, u, v, col, w = 2, seed = 0) {
      let px = x, py = y;
      for (let j = 1; j <= 14; j++) {
        let nx = x + (u - x) * j / 14, ny = y + (v - y) * j / 14;
        if (j < 14) { ny += sin(j * 7.67 + seed) * 11; nx += cos(j * 12.97 + seed) * 6; }
        line(px, py, nx, ny, col + '60', w * 4); line(px, py, nx, ny, col, w * 2); line(px, py, nx, ny, '#ffffff', w * 0.9); px = nx; py = ny;
      }
    }
    /** The procedural small units: scouts (friend=false) and the four guardians Pip, Kiko, Momo, Luma. */
 function sprite(form,act,frame,dye=0,gear=E.forms[form][5]){
 let key=[form,act,frame,dye,...gear].join('/')
 if(cache.has(key))return cache.get(key)
 let cv=canvas(160,160),ct=cv.getContext('2d'),buf=ct.createImageData(160,160)
 buf.data.set(E.render(form,gear,dye,anim[act]??0,frame));ct.putImageData(buf,0,0);cache.set(key,cv)
 if(cache.size>172)cache.delete(cache.keys().next().value)
 return cv
 }
 const fx=combat({c,Engine:E,allies:images.combat,sheet,sprite,line,box,shape,circle,star,words,bolt,glow}).effects
 let t=0,s,ui,quiet=false,ground=293
 function caption(a,y=325,sub=''){
 let w=min(628,max(a.length*8.42,sub.length*6.75)+34)
 box(320-w/2,y-19,w,sub?46:29,'#0a0a21ec')
 box(320-w/2,y-19,3,sub?46:29,gold);words(a,320,y,pale,min(14,940/a.length),'center')
 if(sub)words(sub,320,y+17,'#dddaff',min(11,957/sub.length),'center')
 }
 function land(id){
 if(!id){c.drawImage(images.home,0,0,640,360);ground=253}
 else{let w=images.lands.width/2,h=images.lands.height/2;c.drawImage(images.lands,(id-1)%2*w+3,floor((id-1)/2)*h+3,w-6,h-6,0,0,640,360);ground=296}
 for(let j=0;j<(quiet?9:53);j++){
 let x=frac(rng(j)+t*(.015+.01*rng(j+54)))*640,y=ground-frac(rng(j+5)+t*(.033+.09*rng(j+20)))*ground
 if(j%6)box(x,y,2,2,id===2?gold:'#fff5baad')
 else{star(x,y,1+sin(t*3+j),pale);glow(x,y,9,pale,.4)}
 }
 }
 function ally(i,x,y,m=66,pose=0){fx.guardian(i,pose,x,y+5*sin(t*3+i),m)}
 function aura(n,x,y,d,front){
 if(n<0)return
 let col=L.colors[n],k=n%8
 c.save();c.translate(x,y);c.scale(d,d)
 const ring=(a,r=56)=>fx.halo3(0,-47,r,.36,a,t*1.88,col,'#4b2375',front?1:-1,.62)
 if(!front){
 glow(0,-52,104,col,.61)
 if(k===0||k===2)for(let j=0;j<5;j++){
 let a=j*T/5+t;bolt(0,-53,cos(a)*68,-52+sin(a)*61,col,1,j+floor(t*10))
 }
 if(k===1||k===5||k===7)fx.sunWings(0,-44,k===7?.206:.155,t,col,n===13?'#c92308':'#6011aa')
 if(k===3||k===4)for(let j=0;j<6;j++){
 let a=T*j/6+t*.66
 fx.blade(cos(a)*41,-53+sin(a)*40,47+9*cos(a*2+t),k===3?7:3,a+PI/2,col,'#621451')
 }
 if(k===6)for(let j=0;j<5;j++)fx.cut3(0,-40,47+j*4,t+j,.41,t*4+j,.37,col,'#264de4',5)
 }
 if(n!==0)ring([0,.4,1.5,.09,-.5,.64,-.13,0][k])
 if(n===10||n===7||n===8)ring(1.57,67)
 if(front)for(let j=0;j<11;j++){
 let k=frac(j*.13+t*.51);star(60*cos(1.2*t+j*5),-9-95*k,k*2,col)
 }
 c.restore()
 }
 function relic(i,x,y,d){
 if(i<0)return
 c.save();c.translate(x,y);c.scale(d,d)
 if(i===0||i===6||i===9){fx.halo3(8,-94,28,.31,sin(t)*.14,t,gold,'#911738');if(i===0)circle(8,-112,9,dark)}
 if(i===1||i===5)for(let j=0;j<4;j++)fx.ribbon(u=>[-9-83*u,-43+j*2+u*9+sin(u*8-t*4)*6,1],3,i===1?pink:vio,'#4b154f')
 if(i===2||i===11)fx.blade(44,-21,71,4,.7+sin(t)*.22,pale,'#29205e')
 if(i===3)fx.sunWings(1,-52,.28,t,gold,'#df4a37')
 if(i===4)for(let j=0;j<18;j++)circle(55*cos(t+j*.35),-45+16*sin(t+j*.35),4,gold,2,3)
 if(i===7)fx.bloom(18,-33,14,'#ff5e24','#b90025',t)
 if(i===8){let v=-73+sin(t*3)*5;box(-66,v,30,17,'#83442c');box(-64,v,26,13,pale);line(-51,v,-51,v+16,dark);star(-51,v-10,4,gold)}
 if(i===9)fx.bloom(26,-62,12,pale,'#e67722',t)
 if(i===10){box(-3,-26,24,12,'#07625b');for(let j=0;j<5;j++)line(j*5-3,-26,j*5,-14,gold);line(-4,-22,21,-22,pale)}
 if(i===12){circle(55,-4,18,'#327d52',0,6);circle(55,-8,10,pale,0,7);circle(64,-6,4,'#d63321');circle(47,-7,3,gold)}
 if(i===13)for(let j of [-1,1]){let v=-80+j*6*sin(t*2);glow(50*j,v,24,gold);box(50*j-5,v-9,10,17,'#46e391');star(50*j,v,3,pale);line(50*j,v+8,50*j,v+15,gold)}
 c.restore()
 }
 function pet(p,x,y,d=1.8,a='idle',dir=1,shadow=false,clock=t){
 let n=p.skin??-1,form=p.form,gear=p.look||E.forms[form][5],v=p.vest??-1
 let dye=p.dye||0,f=floor(clock*(E.animations[anim[a]]?.fps||8))%8
 if(n>=0)dye=[4,3,5,2,1,5,4,7,5,7,2,6,4,1][n]
 if(v===10)gear=[4,0,6,3,0,0]
 if(v===11)gear=[4,0,4,4,1,0]
 c.save();c.translate(R(x),R(y));c.scale(dir,1)
 if(!shadow)aura(n,0,0,d,false)
 const img=sprite(form,a,f,dye,gear)
 if(shadow||n===8){c.filter='brightness(0.10)';c.globalAlpha*=shadow?.86:1}
 if(n===11&&!quiet&&sin(t*11)>.42){
 for(let i=0;i<20;i++)c.drawImage(img,0,i*8,160,8,R(-80*d+sin(i*7+floor(t*22))*11),R((-133+i*8)*d),R(160*d),Math.ceil(8*d))
 }else c.drawImage(img,R(-80*d),R(-133*d),R(160*d),R(160*d))
 c.filter='none'
 if(shadow||n===8)fx.lens(29*d,-35*d,12*d,shadow?ice:pale)
 if(!shadow){aura(n,0,0,d,true);relic(v,0,0,d)}
 c.restore()
 }
 function enemy(n,x,y,size,phase=1,hurt=0){
 const top=[0,326,651][floor(n/4)],h=[324,320,373][floor(n/4)],color=L.tint[n],w=size*384/h
 let fly=[2,5,6,10,11].includes(n),dy=fly?12+9*sin(t*2.6):0
 glow(x,y-size*.47,size*.73,color,.5)
 if(phase>=2)fx.halo3(x,y-size*.5,size*.55,.78,.2,t*.7,color,'#291244',-1)
 c.drawImage(images.raids,n%4*384+2,top+2,380,h-5,R(x-w/2),R(y-size-dy),R(w),R(size))
 if(n!==8){circle(x,y-dy,w*.5,'#100e2f',0,11);fx.haze(x,y-dy,w*.82,32,color,.58);fx.arc(x,y-dy,w*.48,t*4,4,4,color,0,.09)}
 if(phase===3)for(let j=0;j<8;j++)fx.shard([x+cos(j*2.4+t)*132,y-86+sin(j*2.4+t)*95,cos(t+j)*42],11,j+t,color,true)
 if(hurt>0)fx.lens(x-55,y-105,hurt*86,color,-.22)
 }
 function attack(i,q,phase,b){
 let k=L.tint[i],deep='#511352',x=425,y=165,d=bound(q/.82),sweep=bound((q-.42)*2.3),tx=161
 if(q<0||q>1.42)return
 alpha(bound(q*6)*bound((1.42-q)*2.7),()=>{
 if(i===0){for(let j=0;j<3;j++)fx.cut3(435-d*265,180,91-j*18,.21+j,.41,q*8+j,.84,k,'#006454',16)}
 if(i===1){fx.blade(420-246*sweep,118+122*sweep,177,21,-1.65+2.11*sweep,k,deep);fx.cut3(306,179,148,-.57,.45,q*5,1,k,deep,21)}
 if(i===2){fx.surf(q,365-245*sweep,292,d*1.2,k,'#1778fc',0);box(0,292-33*phase,640,100+phase*43,'#007cee55')}
 if(i===3){let u=397-225*sweep;fx.halo3(u,180,99*d,1.1,0,-t*3,k,deep);for(let j of [1,2])fx.blade(u,180,j*40,5,-t*j,k,deep)}
 if(i===4){for(let j=0;j<4;j++){let v=152+j*68;fx.root(v,297,d*(93+45*cos(j+q*4)),18,-20,k,deep,t);circle(v-12,207,16,pale);for(let a of [-6,6])circle(v-12+a,205,4,dark)}}
 if(i===5){fx.jet(x,y,q*.57,.42,.86,true,295)}
 if(i===6){fx.night(q+.87,111,215,293)}
 if(i===7)for(let j=-1;j<=1;j++){fx.trail(471,153+j*53,160,207+j*27,sweep,21,j===0?gold:k,'#c50d0e',j*85,62,1);fx.sphere(435-260*sweep,168+j*53,20*d,j?k:gold,deep)}
 if(i===8)for(let j=0;j<7;j++){let a=j*.9+t*.39,X=189+cos(a)*115,Y=191+sin(a)*108;line(x,y,X,Y,k,2);line(X,Y,163,194,pale);fx.bloom(X,Y,21*d,k,deep,t)}
 if(i===9){fx.sphere(288,114,77*d,gold,'#da3309');for(let j=0;j<9;j++)fx.arc(288,114,89+j*3,t*3+j,1.45,10,k);fx.trail(288,114,151,247,sweep,28,gold,deep,0,40,1)}
 if(i===10){pet(s,410-190*sweep,265,1.82,'swoop',-1,true);fx.cut3(286,189,118,-.4,.31,q*7,1,ice,deep)}
 if(i===11){for(let j=0;j<4;j++)fx.trail(x,y,tx,189,sweep,12,L.colors[(j+b.turn)%8],deep,(j-1.5)*74,115,1.25)}
 })
 }
 function fight(b){
 let n=b.n,k=L.tint[n],u=b.age,g=b.time-b.guard,win=b.outcome==='Victory',ending=b.endTime,skill=b.skill,mark=skill===4?1.06:skill===3?.56:.25
 let lag=u-mark,jolt=quiet?0:max(0,1-min(b.hit,lag>=0?lag:10,b.clash)*5)
 let climax=skill===4&&u<2.17&&!quiet,zoom=climax?.12*sin(PI*u/2.2):0
 c.save();c.translate(325+sin(t*171)*jolt*5,183+cos(t*114)*jolt*4);c.scale(1+zoom,1+zoom);c.translate(-325,-183)
 land(b.siege?0:[3,2,3,1,1,4,1,2,3,2,1,4][n]);box(-5,-5,650,370,climax?'#100731aa':'#10063148')
 if(b.siege)c.translate(0,-40)
 let attackAt=b.period-b.cycle,q=1-attackAt
 let x=479+17*jolt-66*bound(q)**3+(win?ending*80:0),y=297
 if(!quiet)for(let i=0;i<b.turn;i++){let xx=145+310*(i%2);for(let j=0;j<6;j++)line(xx,290,xx+cos(j)*67,290+sin(j)*13,k,1.3)}
 const rise=quiet?1:bound(b.time/.87),enter=1-(1-rise)**3
 if(!quiet&&b.time<1.25)alpha(bound((1.25-b.time)*2),()=>{
 fx.vortex(482,160,rise,k,143)
 fx.halo3(480,173,147*enter,.36,1.19,t*4,k,dark)
 })
 alpha((win?1-ending*1.32:1)*enter,()=>enemy(n,x+49*(1-enter),y-65*(1-enter),(197+b.phase*12)*(.44+.56*enter),b.phase,jolt))
 if(!quiet&&!win&&b.transition&&b.time-b.transition<.73){
 let p=(b.time-b.transition)/.73
 fx.shatter(x,156,p*.53,1.4,true)
 fx.quake(x,y,p,k,dark,1)
 }
 if(!win&&(b.siege||n===4&&b.threat)){
 const count=b.siege?4-b.phase:min(b.threat,3)
 for(let j=0;j<count;j++){
 let pos=sheet.crops[(j+n)%4][floor(t*3+j)%3],xp=373+j*83+sin(t*3+j)*18,yp=270+sin(t*4+j)*6
 c.drawImage(images.combat,...pos,R(xp-31),R(yp),62,R(62*pos[3]/pos[2]))
 if(!quiet&&q>.58)fx.trail(xp,yp+15,157,208,(q-.58)*2.4,5,k,dark,33,29,.8)
 }
 }
 if(!b.outcome&&!quiet){
 if(q>0||b.hit<.4)attack(n,q>0?q:b.hit+1,b.phase,b)
 if(attackAt<1.18)fx.lens(381,133,54,k,-.2)
 }
 let px=137,py=291,act=win?'celebrate':b.outcome?'lie_down':'idle'
 if(!b.outcome||ending<.52){
 if(skill===1&&u<.56){let p=sin(u/.56*PI)**2;px+=196*p;py-=p*(b.phase>1?98:38);act=b.phase>1?'swoop':'run';if(!quiet)fx.trail(102,248,439,184,u*3.8,13,ice,'#223cfe',-49,63,.72)}
 if(skill===3&&u<1.12)act='lightning_breath'
 if(climax){act=u<.44?'takeoff':u<1.46?'roar':'descend';py-=65*sin(u/2.17*PI)}
 if(g<.86)act='wing_display'
 if(b.hit<.26&&!b.blocked){act='skid';px-=20}
 }
 circle(152,295,64,'#110927a8',0,8)
 pet({...s,form:b.form,skin:b.lastStand?b.form:s.skin},px,py,1.72,act)
 let aid=b.ally
 if(!(n===10&&b.threat))ally(aid,61,148,57,u<.6?2:0)
 if(!quiet){
 if(g<1)fx.prism(g*1.86,b.blocked?b.hit:10,292)
 if(b.hit<.51){fx.ink(b.blocked?315:147,209,b.hit,b.blocked?ice:k,dark,.14,.69);fx.shatter(b.blocked?315:144,206,b.hit,.82,b.blocked)}
 if(skill===3&&u<1.24){
 fx.relay(aid,u*.87,95,149,441,181,true)
 fx.trail(185,213,451,175,u*1.85,13,L.colors[b.form],dark,37,69,.78)
 if(b.form===7)for(let j=0;j<4;j++)ally(j,116+cos(t+j*1.57)*75,159+sin(t+j*1.57)*74,46,3)
 if(b.form===3&&aid===0)fx.halo3(262,198,94,.32,1.54,t*3,gold,dark)
 }
 if(climax)fx.finale({form:b.form},u+.56,px,py,296,0,1.72,act,4,false)
 if(skill&&lag>=0&&lag<.38)fx.ink(427,187,lag,L.colors[b.form],dark,.18,skill===4?1:.49)
 if(b.clash<.62){
 let p=b.clash/.62,xx=321+85*p*p,yy=192-16*sin(PI*p)
 alpha(1-p,()=>{
 bolt(168,224,xx,yy,ice,3,t*20);bolt(477,139,xx,yy,k,3,t*23)
 glow(xx,yy,123,pale,.88);fx.halo3(xx,yy,30+110*p,.27,1.15,p*5,ice,k)
 fx.cut3(xx,yy,140,.65,.32,p*3,1-p,ice,k);fx.cut3(xx,yy,140,-.65,.32,p*3,1-p,k,ice)
 star(xx,yy,33,pale)
 })
 }
 if(b.surge<.94){
 const p=b.surge/.94,c=L.colors[b.form]
 alpha(1-p,()=>{
 fx.halo3(439,190,75+p*82,.46,-.45,t*5,c,k)
 for(let i=0;i<15;i++){
 const a=i*T/15+p*1.4
 let x=443+cos(a)*(48+p*112),y=181+sin(a)*(34+p*85)
 if(i%3===0)bolt(441,188,x,y,c,1,t*12+i)
 else star(x,y,5,i%2?k:c)
 }
 })
 }
 if(win&&ending<1.4){fx.quake(449,293,ending/1.38,k,dark,1);fx.shatter(462,162,ending*.64,1.41,true);fx.cut3(442,188,112,n*.72,.44,ending*9,bound(1-ending),k,dark)}
 }
 c.restore()
 let bar=(x,y,w,p,col)=>{box(x,y,w,6,'#29203e');box(x,y,w*bound(p),6,col)}
 box(12,12,616,47,'#090b22de');words(s.tag.toUpperCase(),25,32,ice,13);words(L.boss[n].toUpperCase(),615,32,k,13,'right')
 bar(25,42,213,b.hp/100,mint);bar(402,42,213,b.foe/b.max,k)
 words('PHASE '+['','I','II','III'][b.phase],320,31,pale,13,'center');words(b.hp+'  /  '+b.foe,320,48,'#ebeeff',10,'center')
 if(!b.outcome&&b.time<1.52&&!quiet)alpha((1.52-b.time)*3,()=>{
 box(0,66,640,36,'#080a24da')
 words((b.siege?'BREACH   /   ':'')+L.boss[n].toUpperCase()+'   •   '+L.powers[n].toUpperCase(),320,90,k,17,'center')
 })
 if(b.outcome)caption(win?'VICTORY   /   '+L.loot[n]:'Lantern dimmed',319,b.rerun?'Replay complete.':win?'Relic secured.':'Rest and try again. No progress lost.')
 else{
 if(b.surge<1.12)words(b.reaction.toUpperCase(),457,103-25*b.surge,L.colors[b.form],18,'center')
 if(b.clash<.7)words('CLASH',320,114-36*b.clash,pale,24,'center')
 let message=attackAt<1.16?'WARD   '+attackAt.toFixed(1)+' s   /   '+L.powers[n]:climax?['Thunderheart','Flash Relay','Skybreaker','Aegis Nova','One Scarlet Cut','Nightfall','Tsunami','Solar Verdict'][b.form]:skill===3&&u<1.15?L.team[b.form===7?5:b.form===3&&aid===0?4:aid]:b.status||'Protect the lantern'
 caption(message,326);bar(20,346,600,b.power/100,gold)
 }
 }
 function prop(i,x,y){
 c.save();c.translate(x,y)
 let w=sin(t*4)
 if(i===0){line(-25,-37,12,-99,gold,4);line(12,-99,49,13+w*6,pale);circle(49,13+w*6,4,pink);circle(50,18,19,ice,2,4)}
 if(i===1){for(let j=0;j<7;j++){let y=-10-frac(j/7+t*1.7)*32;circle(14*cos(j*3),y,6,j%2?gold:'#ff6037',0,11)}box(-25,-40,50,10,dark);glow(0,-20,47,gold,.73);circle(2,-42,9,pale,0,5)}
 if(i===2||i===6){box(-18,-28,36,28,dark);box(-15,-25,30,22,i===6?'#347b90':'#ad5929');box(-15,-19,30,4,gold);for(let j of [-1,1])circle(j*8,-16,3,pale);star(0,-37-w*3,6,ice)}
 if(i===3||i===9){line(0,-60,-18,0,'#703921',5);line(0,-60,18,0,'#703921',5);box(-22,-60,44,44,pale);box(-18,-56,36,36,'#447bbe');circle(8,-46,6,gold);shape(mint,-18,-20,1,-37,18,-20)}
 if(i===4)fx.blade(7,-14,99,6,w*.62,ice,'#241f67')
 if(i===5){box(-26,-17,52,17,'#743445');box(-29,-22,58,8,'#ed9264');line(0,-18,w*4,-56,mint,4);fx.bloom(w*4,-56,17,pink,'#7b3b70',t*.4)}
 if(i===7){for(let j=0;j<4;j++){let y=-17-frac(j*.25+t*.47)*68;circle(j*14,y,5,ice);line(j*14+4,y,j*14+4,y-17,pale,3)}}
 if(i===8){line(0,-45,-15,0,gold,4);line(0,-45,15,0,gold,4);line(-19,-40,25,-69,dark,15);line(-19,-42,25,-71,gold,8);circle(25,-71,8,ice)}
 if(i>=10){circle(12,-86,40,'#101430dc',0,32);circle(-17,-55,6,pale);circle(-24,-44,3,pale)
 if(i===10)pet({form:7},9,-65,.71,'fly');else enemy(10,11,-62,47)}
 c.restore()
 }
 function weather(i){
 if(i<0)return
 const col=[pink,ice,gold,vio,mint,ice,'#1a95ed',gold,vio,mint,gold,ice][i]
 if(i===0){box(0,0,640,360,'#9b0a3788');circle(402,69,44,'#fd4255');glow(400,69,91,pink)}
 if(i===1||i===11)for(let j=0;j<(i===1?15:57);j++){let x=frac(rng(j)+t*.21)*689,y=frac(rng(j+6)+t*.66)*340;line(x,y,x-22,y-48,col,1.6);if(i===1)star(x,y,4,pale)}
 if(i===11&&!quiet&&frac(t*.7)>.78)bolt(371,0,450,196,ice,3,floor(t*11))
 if(i===2)for(let j=0;j<4;j++)fx.shatter(115+j*147,72+sin(j)*25,frac(t*.62+j*.22)*.5,.68,j%2)
 if(i===3||i===5)for(let j=0;j<5;j++)fx.ribbon(u=>[u*640,70+sin(u*8+t+j*.33)*42,1],8,j%2?mint:vio,'#373178')
 if(i===4||i===8)ally(i===4?2:3,124,201+sin(t)*14,69,1)
 if(i===6){box(0,235+sin(t)*9,640,141,'#087eddaa');for(let j=0;j<15;j++)line((t*41+j*91)%645,247+j*6,(t*41+j*91)%645+29,247+j*6,ice,1)}
 if(i===7)for(let j=0;j<4;j++)pet({form:j+2},(t*57+j*169)%784-70,88+sin(t+j)*17,.84,'fly')
 if(i===9&&!quiet)for(let j=0;j<16;j++)box(627*rng(j+floor(t*8)),288*rng(j),62,3,mint+'aa')
 if(i===10){circle(210,237,14,vio,0,19);star(211,235,6,pale);glow(210,235,39,gold)}
 }
 function playground(i){
 let u=frac(t/5),x=142+u*354,y=ground,act='walk',w=abs(sin(u*T))
 if(i===0||i===5||i===8){
 for(let j=0;j<3;j++){let h=244-j*51;box(61+j*171,h,158,59,'#11213ac2');box(61+j*171,h,158,11,'#67c6f6');for(let k=0;k<3;k++)circle(72+j*171+k*9,h+5,2,pale)}
 let j=floor(3*u);y=244-j*51-78*abs(sin(3*u*PI));act='jump'
 if(i===5){x=304;y=193;act='sit';prop(0,366,195)}
 if(i===8){x=304;y=193;act='paw_tap';box(x+49+sin(t*5)*16,y-48,15,29,pale);star(x+55,y-72,5,ice)}
 }
 if(i===1||i===9){for(let j of [127,511])fx.halo3(j,184,75,.63,1.5,t*3,j===127?vio:ice,dark);x=u<.5?323-u*395:510-(u-.5)*395;act='swoop';y=230}
 if(i===2){x=275;act='chase_spark';star(ui.mouseX||418,ui.mouseY||165,14,gold);fx.cut3(355,178,46,.51,.41,t*4,.78,ice,dark,7)}
 if(i===3){box(x-114,y-33,225,40,'#eb6645');box(x-115,y-36,228,7,gold);for(let j=-2;j<=2;j++){circle(x+43*j,y+9,13,dark);star(x+43*j,y+9,6,gold)}y-=36;act='sit'}
 if(i===4){y=ground-(u<.72?89:89*(1-bound((u-.72)*5)**2));act=u<.54?'prance':u<.72?'startled':u<.92?'fall':'land'}
 if(i===6){x=274;act='sit';prop(1,369,ground);shape('#662530',99,ground,152,144,208,ground);shape('#ef9354',101,ground,152,144,174,ground)}
 if(i===7){x=325+sin(t*1.25)*393;act=u<.53?'run':'treasure'}
 if(i===10){x=224;act='paw_tap';for(let j=0;j<floor(u*25);j++)box(326+j%5*28,ground-17*(floor(j/5)+1),27,16,j%2?'#758bb5':'#45537f')}
 if(i===11){x=284;act='look_up';ally(0,410,115+31*w);prop(2,410,155+w*34)}
 pet(s,x,y,1.58,act,i===1||i===9?-1:1)
 caption(L.modes[i],326)
 }
 function shadowStory(i){
 box(0,0,640,360,'#0606306f')
 let x=247,xx=391,act=['happy','sleep','startled','curious','prance','roar','sit'][i],sh=i===1?'idle':act
 if(i===2){xx=390+frac(t*.39)*302;sh='run'}
 if(i===3){xx=620+sin(t)*31;sh='ledge_peek'}
 if(i===4)act=sh=['prance','wing_display','sparkle','roar'][s.learned%4]
 if(i===5){x+=sin(t*5)*37;xx-=sin(t*5)*37;fx.cut3(326,206,77,.68,.59,t*6,abs(sin(t*5)),vio,dark);sh='angry'}
 pet(s,x,ground,1.77,act)
 if(i===6&&s.path===0)fx.bloom(381,178,31,pale,vio,t)
 else if(i===6&&s.path===1)fx.halo3(248,179,84,.51,.5,t,vio,dark)
 else pet(s,xx,ground,s.path===2&&i===6?1.18:1.68,sh,-1,true,max(0,t-1.07))
 caption(L.story[i][0],303,i===6&&s.path>=0?L.endings[s.path]:L.story[i][1])
 }
 function genesis(v){
 let col=L.colors[floor(v*3)%8]
 box(0,0,640,360,'#060219a0')
 if(v<3){enemy(11,481,297,213,3);pet(s,182,292,1.67,'lie_down')
 for(let j=0;j<4;j++)ally(j,260+cos(j*1.57)*45,202+sin(j*1.57)*61,50,2)
 caption('The lantern went dark.',318)}
 else if(v<7){let j=floor(v-3),m=s.album[j]||{...s,form:j}
 box(134,51,372,216,'#150e31dd');box(134,50,372,3,gold)
 pet(m,319,242,2.23,['eat','happy','celebrate','love'][j]);caption('I remember.',306,s.mem[j]||['That first spark.','The way you called me home.','The lantern we guarded.','The day you chose me.'][j])}
 else if(v<11){for(let j=0;j<8;j++){
 let a=j*T/8+t*.73,x=320+cos(a)*203,y=177+sin(a)*95;pet({form:j},x,y+38,1.13,'hover',x>320?-1:1);fx.trail(x,y,320,171,bound((v-8)*.5),4,L.colors[j],dark)}
 fx.sphere(320,174,20+7*(v-7),col,dark);caption('FOR MY HUMAN',319)}
 else if(v<15){let a=v-11;fx.sunWings(305,190,.97,a,gold,'#c64d22');pet({form:7,skin:9},310,264,2.36,'roar')
 if(a>1){fx.streaks(320,166,.82,gold,74);fx.shatter(321,180,frac((a-1)*.56)*.66,1.47,true);fx.lens(310,173,171,gold)}
 caption('GENESIS',302,'The Promise of Eternity')}
 else{let k=bound((v-15)*.54),x=200+145*k
 shape(pale,380,202,380,248,391,239,403,259,412,254,401,234,420,232)
 pet({form:0},x,267,1.79,k<1?'run':v<18?'love':'sleep');caption('Home again.',319)}
 }
 function draw(profile,state,time){
 s=profile;ui=state;quiet=!!ui.quiet;t=quiet?floor(time*5)/5:time
 c.save();c.imageSmoothingEnabled=false;fx.sync(t,quiet);box(0,0,640,360,dark)
 if(ui.battle){if(ui.battle.look)s={...s,...ui.battle.look};t=ui.battle.time+ui.battle.endTime;fx.sync(t,quiet);fight(ui.battle)}
 else if(ui.final){land(t<3||t>=15?0:1);genesis(t)}
 else{
 let z=ui.zone||0,mode=ui.page
 land(mode==='Raid'?1:mode==='Atelier'?ui.back||0:mode==='Sanctuary'?[0,2,1,4,4,3,0,1,4,1,3,1][z]:0)
 if(mode==='Raid'){
 let i=ui.enemy
 enemy(i,461,297,227,1)
 pet(s,170,285,2.01,'wing_display')
 ally(ui.ally,78,139,56)
 caption(L.powers[i],323)
 }else if(mode==='Shadow')shadowStory(s.chapter)
 else if(mode==='Playground')playground(ui.stunt)
 else if(mode==='Race'){
 let r=ui.race||{score:0,jump:0,x:400}
 for(let j=0;j<16;j++)box(640-frac(j/16+t*.25)*640,260,26,4,gold)
 pet(s,143,250-abs(sin(PI*r.jump))*113,1.5,r.jump?'jump':'run')
 fx.shard([r.x,227,0],27,t*3,pink,true);caption(r.over?'Run complete   /   '+r.score:'Jump the crystal   /   '+r.score,321)
 }else if(mode==='Atelier'){
 let p=ui.preview||s,a=ui.pose||'wing_display'
 if(ui.guest)pet(ui.guest,456,ground,1.81,'idle',-1)
 let x=ui.guest?224:320
 if(ui.special){
 let age=(t*ui.rate)%1.92,pulse=quiet?0:sin(age*PI/1.92),z=ui.camera===1?1+.4*pulse:1
 c.save();c.translate(320,180);c.scale(ui.camera===3?-z:z,z)
 if(ui.camera===2)c.rotate(.13*pulse*sin(age*4))
 c.translate(-320,-180)
 if(ui.palette)c.filter='hue-rotate('+[0,75,180,287][ui.palette]+'deg)'
 let size=(ui.zoom||1.91)*.89
 pet(p,147,287,size,'roar');fx.finale({form:p.form},.85+age,147,247,298,0,size,'roar',4,false)
 c.restore()
 }
 else{circle(x,ground+1,84,dark+'88',0,7);pet(p,x,ground,ui.zoom||1.91,a)}
 if(!ui.hideText)caption(p.skin>=0?L.forms[p.skin]:E.forms[p.form][0],328)
 }else{
 let act=ui.act??-1,now=ui.anim||['sit','fire_puff','treasure','paw_tap','wing_display','proud','curious','music','look_up','read','dream','nightmare'][act]||'idle'
 if(mode==='Sanctuary'){
 for(let j of s.built)if(j!==z){let x=74+j*43;box(x,ground-24,21,24,dark);shape('#df7050',x-4,ground-24,x+11,ground-41,x+25,ground-24);box(x+6,ground-15,7,9,gold)}
 if([1,2,3,5,6,7,8,10,11].includes(z))prop([2,1,9,4,2,2,5,8,6,4,8,2][z],398,ground)
 }
 if(mode==='Festival'||ui.event>=0)weather(ui.event)
 let a=ui.ally??0
 if(mode==='Guardians'){for(let j=0;j<4;j++)ally(j,[98,204,425,531][j],186+sin(j*4)*33,j===a?83:52,j===a?3:0)
 if(ui.fusion)fx.relay(a,t%1.26,198,164,481,175,true)}
 else if(mode!=='Sanctuary'&&act<0)ally(a,429,164,60,floor(t*.56)%4)
 circle(303,ground,76,'#160f3688',0,8)
 if(act>=0)prop(act,399,ground)
 if(s.path===2)pet(s,172,ground,1.02,'prance',1,true)
 if(s.path===0)fx.bloom(192,185+8*sin(t),13,pale,vio,t)
 if(s.path===1)fx.halo3(290,172,85,.4,.3,t,vio,dark)
 if(mode==='Home'&&s.prism&&s.skin<0){
 let a=floor(t/4)%8,f=frac(t/4)
 pet({...s,dye:(s.dye+a)%8},300,ground,1.95,now)
 if(f>.86)alpha((f-.86)/.14,()=>pet({...s,dye:(s.dye+a+1)%8},300,ground,1.95,now))
 }else pet(s,300,ground,1.95,now)
 if(ui.guest)pet(ui.guest,486,ground,1.57,'idle',-1)
 if(ui.note)caption(ui.note,325)
 }
 }
 c.restore()
 }
 return draw
}
if(typeof module!=='undefined')module.exports=makeStage
