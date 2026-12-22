// Optional GPU postprocessing. Texture coordinates stay in native 640 by 360 space.
function legendLight(output,source){
 const gl=output.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true})
 if(!gl)return null
 const p=gl.createProgram()
 function use(type,text){
 const sh=gl.createShader(type);gl.shaderSource(sh,text);gl.compileShader(sh)
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
 gl.attachShader(p,sh)
 }
 use(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 uv;void main(){uv=vec2(.5+.5*a.x,.5-.5*a.y);gl_Position=vec4(a,0.,1.);}')
 use(gl.FRAGMENT_SHADER,`precision mediump float;
 uniform sampler2D art;uniform float power;uniform float clock;varying vec2 uv;
 void main(){
 vec2 r=uv-vec2(.685,.49);
 float d=length(r*vec2(1.,.56));
 vec2 v=uv+r*power*.035*sin(d*65.-clock*8.)*smoothstep(.5,.08,d);
 vec3 base=texture2D(art,v).rgb;
 vec3 sum=vec3(0.);
 for(int i=0;i<8;i++){float w=.785398*float(i);
 vec3 light=texture2D(art,v+.013*vec2(cos(w),sin(w)*1.78)).rgb;
 sum+=max(light-.64,0.);}
 gl_FragColor=vec4(base+power*(sum*.145+vec3(.16,.08,.02)*exp(-9.*d)),1.);
 }`.replace('smoothstep(.5,.08,d)','(1.-smoothstep(.08,.5,d))'))
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))return null
 gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
 for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)
 let pow=gl.getUniformLocation(p,'power'),time=gl.getUniformLocation(p,'clock')
 return (t,v)=>{if(gl.isContextLost()){output.hidden=true;return}
 gl.uniform1f(pow,v);gl.uniform1f(time,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);gl.drawArrays(gl.TRIANGLES,0,3)}
}
