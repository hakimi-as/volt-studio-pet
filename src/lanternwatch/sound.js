// Small, deterministic percussion and oscillator bank shared by the game and capture tool.
function soundBank(rate=24000){
 const specs={
 open:[.95,225,44,.24,.29],thud:[.54,142,36,.27,.35],swing:[.28,460,70,.16,.22],
 cut:[.25,890,102,.25,.26],tick:[.14,570,200,.12,.19],heavy:[.46,173,32,.4,.35],
 ward:[.73,293,885,.15,.055],parry:[.85,1140,790,.19,.3],warn:[.82,138,335,.1,.025],
 slam:[.69,126,26,.44,.38],crack:[1.08,304,36,.23,.42],rise:[.39,86,1190,.14,.09],
 call:[.81,197,538,.17,.09],beam:[.79,422,43,.35,.27],guns:[.31,680,116,.18,.26],
 blade:[.45,1363,388,.18,.23],heal:[.64,548,857,.14,.022],chime:[.8,813,1241,.14,.035],
 ascend:[1.55,76,710,.23,.12],launch:[.68,148,995,.16,.16],boom:[1.42,125,27,.53,.48]
 }
 let cache={}
 return function synth(name){
 if(cache[name])return cache[name]
 let [dur,from,to,amp,noise]=specs[name]||specs.tick
 let buf=new Float32Array(Math.ceil(rate*dur)),rng=1729,phase=0,flt=0,sub=0
 let hit=['boom','heavy','slam','thud','cut','crack','parry'].includes(name),swell=['ascend','launch','rise','warn','swing'].includes(name)
 const T=Math.PI*2
 for(let i=0;i<buf.length;i++){
 let t=i/rate,q=t/dur
 rng=rng*16807%2147483647;let white=rng/1073741824-1
 flt+=.17*(white-flt)
 let freq=from*(to/from)**(hit?1-Math.exp(-9*q):q)
 phase+=T*freq/rate;sub+=T*(35+95*Math.exp(-23*t))/rate
 let env=Math.min(1,t*300,(dur-t)*23)*(swell?.14+q*.8:Math.exp(-3.8*q))
 let tone=Math.sin(phase)+.26*Math.sin(phase*2.01)+.15*Math.sin(phase*3)
 if(['ward','chime','parry','heal','call'].includes(name))tone=.58*tone+.42*Math.sin(T*from*t*1.5)+.27*Math.sin(T*from*t*2)
 let sample=tone*amp+noise*(flt*1.34+white*(hit?.45:.24))
 if(name==='guns'||name==='warn')sample*=.64+.36*Math.sin(t*85)
 if(hit)sample+=Math.sin(sub)*.26*(name==='boom'?1.5:.76)+.18*white*Math.exp(-68*t)
 buf[i]=Math.tanh(sample*env)
 }
 return cache[name]=buf
 }
}
if(typeof module!=='undefined')module.exports=soundBank
