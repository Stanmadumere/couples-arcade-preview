"use strict";
const $=id=>document.getElementById(id),canvas=$('view');
const PI=Math.PI,TAU=2*PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t)},angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),ms=(a,s)=>a.map(v=>v*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),len=a=>Math.hypot(...a),norm=a=>ms(a,1/(len(a)||1)),lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const M={i:()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],mul:(a,b)=>{let r=Array(16).fill(0);for(let c=0;c<4;c++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[c*4+row]+=a[k*4+row]*b[c*4+k];return r},t:(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1],s:(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1],rx:a=>[1,0,0,0,0,Math.cos(a),Math.sin(a),0,0,-Math.sin(a),Math.cos(a),0,0,0,0,1],ry:a=>[Math.cos(a),0,-Math.sin(a),0,0,1,0,0,Math.sin(a),0,Math.cos(a),0,0,0,0,1],rz:a=>[Math.cos(a),Math.sin(a),0,0,-Math.sin(a),Math.cos(a),0,0,0,0,1,0,0,0,0,1],ortho:(l,r,b,t,n,f)=>[2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1],look:(e,c,u)=>{let z=norm(sub(e,c)),x=norm(cross(u,z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1]}};
// Column-major transforms and true 3-D skeleton matrices.
M.rz=a=>[Math.cos(a),Math.sin(a),0,0,-Math.sin(a),Math.cos(a),0,0,0,0,1,0,0,0,0,1];
const mul=(...m)=>m.reduce(M.mul),T=p=>M.t(...p),S=p=>M.s(...p),point=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
let gl;
try{gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false,powerPreference:'high-performance'});}catch{}
function fail(msg){$('err').style.display='block';$('err').textContent=msg;$('status').textContent='3D renderer unavailable';document.querySelectorAll('button').forEach(b=>b.disabled=true);}
// Same mesh, bone matrices, head texture and projected camera rendered with a
// depth-tested CPU triangle rasterizer where hardware WebGL is unavailable.
const software=!gl;
let sc,layer,lc,pixels,depth,rgba,softVP,sw=0,sh=0;
if(software){
 sc=canvas.getContext('2d',{alpha:true});layer=document.createElement('canvas');lc=layer.getContext('2d',{alpha:true});
 const noop=()=>{};gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:()=>({}),createShader:()=>({}),createProgram:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),createTexture:()=>({})},{get:(o,k)=> k in o?o[k]:/^[A-Z0-9_]+$/.test(k)?1:noop});
}
function softBegin(W,H,vp){
 softVP=vp;
 if(W!==sw||H!==sh){sw=W;sh=H;layer.width=W;layer.height=H;pixels=lc.createImageData(W,H);rgba=pixels.data;depth=new Float32Array(W*H);}
 rgba.fill(0);depth.fill(Infinity);sc.clearRect(0,0,W,H);
}
function softEnd(){
 // Preserve interior detail; soften only the transparent edge of fur and whiskers.
 const alpha=depth, W=sw,H=sh;
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  let k=y*W+x,j=k*4;if(alpha[k]===Infinity)continue;
  let count=(alpha[k-1]!==Infinity)+(alpha[k+1]!==Infinity)+(alpha[k-W]!==Infinity)+(alpha[k+W]!==Infinity);
  if(count<4)rgba[j+3]=Math.min(255,100+count*40);
 }
 lc.putImageData(pixels,0,0);sc.drawImage(layer,0,0);
}
function softProject(x,y,z){
 return [(softVP[0]*x+softVP[4]*y+softVP[8]*z+softVP[12]+1)*sw*.5,(1-(softVP[1]*x+softVP[5]*y+softVP[9]*z+softVP[13]))*sh*.5,softVP[2]*x+softVP[6]*y+softVP[10]*z+softVP[14]];
}
function softShadow(x,z,sx,sz,opacity,y,yaw){
 let p=softProject(x,y,z),a=softProject(x+Math.cos(yaw)*sx,y,z-Math.sin(yaw)*sx),b=softProject(x+Math.sin(yaw)*sz,y,z+Math.cos(yaw)*sz);
 sc.save();sc.transform(a[0]-p[0],a[1]-p[1],b[0]-p[0],b[1]-p[1],p[0],p[1]);let g=sc.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(53,35,59,'+opacity+')');g.addColorStop(1,'rgba(53,35,59,0)');sc.fillStyle=g;sc.fillRect(-1,-1,2,2);sc.restore();
}
const softLight=norm([-3,5.4,4.5]),softFill=norm([3.5,4.2,-2.7]);
function softTex(tex,u,v,ch){
 let fx=clamp(u)*(tex.w-1),fy=clamp(v)*(tex.h-1),x=Math.floor(fx),y=Math.floor(fy),xx=Math.min(x+1,tex.w-1),yy=Math.min(y+1,tex.h-1),tx=fx-x,ty=fy-y,k=(xx-x)*4;
 let a=tex.data[(y*tex.w+x)*4+ch],b=tex.data[(y*tex.w+xx)*4+ch],c=tex.data[(yy*tex.w+x)*4+ch],d=tex.data[(yy*tex.w+xx)*4+ch];
 return mix(mix(a,b,tx),mix(c,d,tx),ty)/255;
}
const VS=`#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in uvec4 aJoint;layout(location=3) in vec4 aWeight;layout(location=4) in vec2 aUV;layout(location=5) in vec2 aFurMeta;
uniform mat4 uModel,uVP,uBones[20];uniform int uSkin,uKind;
out vec3 vLocal,vN,vWorld,vM;out vec2 vUV,vHair;
uniform vec4 uFaceA,uFaceB,uFaceC;
float bell(float v,float w){float q=v/w;return exp(-q*q);}
vec3 faceMorph(vec3 p){
 float x=p.x,y=p.y,z=p.z,fx=abs(x),side=sign(x),front=smoothstep(.66,.81,z),eyeY=1.151+.09*(fx-.085),dx=(fx-.085)/.067,dy=(y-eyeY)/.057;
 float ew=exp(-1.40*(dx*dx+dy*dy))*front,lid=x<0.?uFaceA.x:uFaceA.y,w=uFaceA.z;
 p.x+=side*(fx-.085)*ew*w*.06;p.y+=(y-eyeY)*ew*(w*.29-lid*.84);
 float cheek=bell(fx-.125,.085)*bell(y-1.035,.070)*front;
 p.y+=.019*uFaceB.y*cheek;p.z+=.010*uFaceB.y*cheek;
 float jaw=bell(x,.125)*bell(y-.955,.058)*front;p.y-=.020*uFaceB.z*jaw;p.z-=.006*uFaceB.z*jaw;
 float ear=smoothstep(1.265,1.430,y)*smoothstep(.167,.247,fx)*smoothstep(.43,.61,z);
 p.x+=side*.045*uFaceA.w*ear;p.y-=.052*max(0.,uFaceA.w)*ear;p.z-=.095*uFaceB.x*ear;
 if(uKind==4){float k=smoothstep(.12,.35,fx);p.z+=uFaceC.x*.065*k;p.y+=uFaceC.x*.016*k;}
 return p;
}

void main(){mat4 sk=mat4(1.);if(uSkin==1)sk=uBones[aJoint.x]*aWeight.x+uBones[aJoint.y]*aWeight.y+uBones[aJoint.z]*aWeight.z+uBones[aJoint.w]*aWeight.w;
vec3 local=uKind==3?aPos:faceMorph(aPos);vec4 p=uModel*sk*vec4(local,1.);vWorld=p.xyz;vN=normalize(mat3(uModel*sk)*aNormal);vLocal=aPos;vM=local;vUV=aUV;vHair=aFurMeta;gl_Position=uVP*p;}`;
const FS=`#version 300 es
precision highp float;precision highp int;in vec3 vLocal,vN,vWorld,vM;in vec2 vUV,vHair;uniform vec4 uFaceA,uFaceB,uFaceC;uniform sampler2D uBase,uNormal,uORM,uDetail;uniform vec3 uEye;uniform float uOpacity,uUltra;uniform int uKind;out vec4 frag;
vec3 mappedNormal(vec3 normal,vec3 pos,vec2 uv){
 vec3 dp1=dFdx(pos),dp2=dFdy(pos);vec2 duv1=dFdx(uv),duv2=dFdy(uv);
 vec3 dp2p=cross(dp2,normal),dp1p=cross(normal,dp1);
 vec3 T=dp2p*duv1.x+dp1p*duv2.x,B=dp2p*duv1.y+dp1p*duv2.y;
 float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-8));vec3 tex=texture(uNormal,uv).xyz*2.-1.;tex.xy*=.72;return normalize(mat3(T*inv,B*inv,normal)*tex);
}
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 expressionColor(vec3 base){
 float x=abs(vLocal.x),y=vLocal.y,z=vLocal.z,lid=vLocal.x<0.?uFaceA.x:uFaceA.y,ey=1.151+.09*(x-.085);
 float mask=(1.-smoothstep(.91,1.29,length(vec2((x-.085)/.052,(y-ey)/.038))))*smoothstep(.76,.83,z);
 float cover=smoothstep(.60,.96,lid)*mask;
 float t=noise(vLocal*vec3(230.,72.,210.));
 vec3 fur=vec3(.66,.72,.80)*(.96+.09*t);
 base=mix(base,fur,cover);
 float bend=ey-.004-.008*(1.-pow(clamp((abs(vM.x)-.085)/.045,-1.,1.),2.));
 float crease=(1.-smoothstep(.0018,.0043,abs(vM.y-bend)))*(1.-smoothstep(.036,.051,abs(x-.085)))*smoothstep(.78,.95,lid)*smoothstep(.78,.84,z);
 base=mix(base,vec3(.235,.275,.32),crease*.88);
 float pupilD=length(vec2((x-.083)/(.010+.012*uFaceB.w),(y-ey)/(.021+.004*uFaceB.w)));
 float pupil=(1.-smoothstep(.81,1.05,pupilD))*uFaceB.w*(1.-smoothstep(.28,.68,lid))*mask;
 float highlight=smoothstep(.71,.90,min(min(base.r,base.g),base.b));
 base=mix(base,vec3(.045,.039,.035),pupil*.85*(1.-highlight*.95));
 return base;
}
void main(){
 if(uKind==3){float r=length(vLocal.xz);frag=vec4(.14,.12,.16,uOpacity*pow(max(0.,1.-r),1.7));return;}
 if(uKind==4){frag=vec4(.87,.88,.91,uOpacity);return;}
 vec3 base=texture(uBase,vUV).rgb,normal=uKind==2?normalize(vN):normalize(mix(normalize(vN),mappedNormal(normalize(vN),vWorld,vUV),.62));
 vec3 light=normalize(vec3(-3.2,5.7,4.6)),fill=normalize(vec3(4.3,2.8,-2.7)),view=normalize(uEye-vWorld);
 float detail=texture(uDetail,fract(vLocal.xy*.89+vec2(vLocal.z*.36,vLocal.z*.17))).r;
 // Source albedo/normal are the real native maps; optional 8K coat micro-detail is separate.
 float fibers=noise(vLocal*vec3(235.,69.,230.));
 float grain=noise(vLocal*vec3(490.,160.,440.));
 float tone=noise(vLocal*vec3(16.,23.,16.));
 float facial=smoothstep(.73,.84,vLocal.z)*smoothstep(.88,1.0,vLocal.y);
 base*=1.+(.25*(fibers-.5)+.10*(grain-.5)+.06*(tone-.5)+.22*(detail-.69)*uUltra)*(1.-facial*.62);
 if(uKind==1)base=expressionColor(base);
 float facing=max(0.,dot(normal,light)),bounce=max(0.,dot(normal,fill)),wrap=max(0.,(dot(normal,light)+.20)/1.20),rim=pow(1.-max(0.,dot(normal,view)),2.4);
 float rough=clamp(texture(uORM,vUV).g,.35,1.);float spec=pow(max(0.,dot(normal,normalize(light+view))),mix(62.,13.,rough))*.035;
 vec3 c=base*(.54+.43*wrap+.14*bounce)+vec3(.054,.064,.082)*rim+spec;
 if(uKind==2){float t=vHair.x,shade=vHair.y;float tip=mix(.80,1.20,t)*mix(.83,1.14,shade);
 vec3 g=normalize(vec3(sign(vLocal.x)*.12,-.53,-.67));vec3 h=normalize(light+view);float lobe=pow(sqrt(max(0.,1.-dot(g,h)*dot(g,h))),22.);
 c=base*tip*(.66+.32*wrap+.11*bounce)+vec3(.048,.057,.068)*rim*(.6+.7*t)+.022*lobe;
 float alpha=mix(.50,.78,shade)*(1.-smoothstep(.57,1.05,t));frag=vec4(c,alpha);return;}
 frag=vec4(c,1.);
}`;
function shader(kind,src){let s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U={};for(let k of ['Model','VP','Bones[0]','Skin','Base','Normal','ORM','Detail','Eye','Opacity','Kind','Ultra','FaceA','FaceB','FaceC'])U[k]=gl.getUniformLocation(prog,'u'+k);
function upload(p,n,ids,w,idx,hairUV=null,hairMeta=null){
 let vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function attr(a,data,size,type,normed,integer=false){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(a);if(integer)gl.vertexAttribIPointer(a,size,type,0,0);else gl.vertexAttribPointer(a,size,type,normed,0,0);}
 attr(0,p,3,gl.FLOAT,false);attr(1,n,3,gl.FLOAT,false);attr(2,ids,4,gl.UNSIGNED_BYTE,false,true);attr(3,w,4,gl.UNSIGNED_BYTE,true);if(hairUV)attr(4,hairUV,2,gl.FLOAT,false);if(hairMeta)attr(5,hairMeta,2,gl.FLOAT,false);
 let ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindVertexArray(null);return {vao,p,n,ids,w,idx,hairUV,hairMeta,count:idx.length,indexType:idx.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT};
}
function rotationBetween(a,b){a=norm(a);b=norm(b);let d=dot(a,b),c=cross(a,b);if(d<-.999){c=norm(cross(a,Math.abs(a[0])>.8?[0,1,0]:[1,0,0]));return quaternion(c[0],c[1],c[2],0)}let q=[...c,1+d],l=Math.hypot(...q)||1;return quaternion(...q.map(v=>v/l));}
function quaternion(x,y,z,w){return [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,0,0,0,1];}
function ik(a,b,l1,l2,bend){let delta=sub(b,a),raw=len(delta),d=clamp(raw,.08,l1+l2-.012),axis=norm(delta),p=norm(sub(bend,ms(axis,dot(bend,axis))));let x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(.0001,l1*l1-x*x));return add(a,add(ms(axis,x),ms(p,h)));}
const home={x:-2.17,z:.23},bowl={x:2.40,z:.32},toy={x:1.91,z:-.68},stations={eat:{x:1.04,z:.32},play:{x:.65,z:-.68},groom:{x:-.34,z:.48}};
function bedHeight(x,z){let q=1-Math.pow((x-home.x)/.88,2)-Math.pow((z-home.z)/.60,2);return .23*smooth(q/.5);}
function localWorld(p,x,z,yaw){return [x+Math.cos(yaw)*p[0]+Math.sin(yaw)*p[2],p[1],z-Math.sin(yaw)*p[0]+Math.cos(yaw)*p[2]];}
function worldLocal(p,x,z,yaw,y){let dx=p[0]-x,dz=p[2]-z;return [Math.cos(yaw)*dx-Math.sin(yaw)*dz,p[1]-y,Math.sin(yaw)*dx+Math.cos(yaw)*dz];}
function pathFrom(fn,steps=90){let pts=[],total=0;for(let i=0;i<=steps;i++){let p=fn(i/steps);if(i)total+=Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z);pts.push({...p,d:total});}return {pts,total};}
function samplePath(path,d){d=clamp(d,0,path.total);let l=0,h=path.pts.length-1;while(l<h-1){let m=(l+h)>>1;if(path.pts[m].d<=d)l=m;else h=m;}let a=path.pts[l],b=path.pts[h],t=(d-a.d)/(b.d-a.d||1);return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),yaw:angle(a.yaw,b.yaw,t)};}
function cubic(a,b,dir){let dx=b.x-a.x,dist=Math.max(.35,Math.abs(dx)*.35),c={x:a.x+dir*dist,z:a.z},d={x:b.x-dir*dist,z:b.z};return pathFrom(t=>{let f=1-t,x=f*f*f*a.x+3*f*f*t*c.x+3*f*t*t*d.x+t*t*t*b.x,z=f*f*f*a.z+3*f*f*t*c.z+3*f*t*t*d.z+t*t*t*b.z;let vx=3*f*f*(c.x-a.x)+6*f*t*(d.x-c.x)+3*t*t*(b.x-d.x),vz=3*f*f*(c.z-a.z)+6*f*t*(d.z-c.z)+3*t*t*(b.z-d.z);return{x,z,yaw:Math.atan2(vx,vz)};});}
function makeRoutes(k){let st=stations[k],rb={x:st.x-.25,z:st.z},r=.39,end={x:rb.x,z:rb.z+2*r},door={x:home.x,z:home.z+.66};return {
 out:cubic(home,st,1),
 retreat:pathFrom(t=>({x:mix(st.x,rb.x,t),z:rb.z,yaw:PI/2}),30),
 turn:pathFrom(t=>({x:rb.x+r*Math.sin(PI*t),z:rb.z+r*(1-Math.cos(PI*t)),yaw:PI/2-PI*t}),90),
 back:cubic(end,door,-1),
 homeTurn:pathFrom(t=>({x:home.x-.33*Math.sin(PI*t),z:home.z+.33*(1+Math.cos(PI*t)),yaw:-PI/2-PI*t}),90)
};}
const footOffsets=[0,.5,.73,.23];
const RIG={"legs":[[[-0.185,0.76,0.365],[-0.18,0.4,0.34],[-0.175,0.135,0.4],[-0.175,0.045,0.44]],[[0.185,0.76,0.365],[0.18,0.4,0.34],[0.175,0.135,0.4],[0.175,0.045,0.44]],[[-0.2,0.75,-0.34],[-0.18,0.395,-0.2],[-0.17,0.16,-0.385],[-0.175,0.045,-0.345]],[[0.2,0.75,-0.34],[0.18,0.395,-0.2],[0.17,0.16,-0.385],[0.175,0.045,-0.345]]],"tail":[[0,0.75,-0.49],[0,0.66,-0.57],[0,0.61,-0.66],[0,0.598,-0.75],[0,0.61,-0.84],[0,0.66,-0.94]],"headPivot":[0,0.99,0.415]};
const SOURCE='https://cdn.mint.gg/owned-artifacts/3b07f06ba460af719ca45d6c130193b6f233ff546e128d97edc210a32ddabd0e';
const ID=M.i();
let model,fur,whiskers,tex=[],detail8K=false,busy=false;
const MOODS={
 calm:{label:'Calm',lid:.06,wide:.04,ear:.04,earBack:.01,cheek:.04,jaw:0,tilt:.01,pitch:0,yaw:0,pupil:.10,whisker:0,caption:'Relaxed ears and gentle natural blinks'},
 happy:{label:'Content',lid:.34,wide:0,ear:.03,earBack:.04,cheek:.65,jaw:.02,tilt:.035,pitch:-.035,yaw:0,pupil:.35,whisker:.22,caption:'Soft squint, lifted cheeks and relaxed whiskers'},
 curious:{label:'Curious',lid:0,wide:.66,ear:-.24,earBack:-.16,cheek:.10,jaw:0,tilt:.12,pitch:-.045,yaw:.085,pupil:.53,whisker:.60,caption:'Wide eyes, ears forward and a questioning head tilt'},
 sleepy:{label:'Sleepy',lid:.88,wide:0,ear:.20,earBack:.10,cheek:.18,jaw:0,tilt:.02,pitch:.13,yaw:0,pupil:0,whisker:-.17,caption:'Heavy eyelids, lowered head and relaxed ears'},
 startled:{label:'Startled',lid:0,wide:1,ear:-.30,earBack:-.19,cheek:0,jaw:.22,tilt:0,pitch:-.085,yaw:0,pupil:.82,whisker:.65,caption:'Alert wide eyes, forward ears and tense whiskers'},
 grumpy:{label:'Grumpy',lid:.36,wide:0,ear:.83,earBack:.78,cheek:-.23,jaw:.08,tilt:-.03,pitch:.045,yaw:-.09,pupil:.12,whisker:-.60,caption:'Ears angled back, a narrowed gaze and whiskers drawn in'},
 love:{label:'Affectionate',lid:.75,wide:0,ear:.15,earBack:.03,cheek:.60,jaw:0,tilt:-.095,pitch:-.02,yaw:.035,pupil:.20,whisker:.17,caption:'Slow-blink affection, a soft head lean and relaxed face'},
 playful:{label:'Playful',lid:.02,wide:.40,ear:-.18,earBack:-.10,cheek:.32,jaw:.03,tilt:.10,pitch:-.055,yaw:.05,pupil:.93,whisker:.72,caption:'Dilated pupils, ears forward and eager head movement'}
};
const moodOrder=Object.keys(MOODS);let mood='calm',moodAuto=true,moodElapsed=0,moodTime=0,faceLast=0,blinkAt=2.3,blinkStart=-99,face=Object.fromEntries(Object.entries(MOODS.calm).filter(([k,v])=>typeof v==='number')),lidL=0,lidR=0;
const bell=(v,w)=>Math.exp(-((v/w)**2));
function updateMood(t){
 const dt=faceLast?Math.min(.10,Math.max(0,(t-faceLast)/1000)):0;faceLast=t;moodTime+=dt;moodElapsed+=dt;
 if(moodAuto&&moodElapsed>4.35){mood=moodOrder[(moodOrder.indexOf(mood)+1)%moodOrder.length];moodElapsed=0;showMood();}
 const goal=MOODS[mood],ease=1-Math.exp(-dt*5.7);
 for(let k in face)face[k]=mix(face[k],goal[k],ease);
 if(moodTime>=blinkAt){blinkStart=moodTime;blinkAt=moodTime+2.9+1.4*(.5+.5*Math.sin(moodTime*1.79));}
 let blink=0,bt=moodTime-blinkStart;
 if(bt>=0&&bt<.46)blink=bt<.12?smooth(bt/.12):1-smooth((bt-.12)/.34);
 let slow=mood==='love'?.20*(.5+.5*Math.sin(moodElapsed*2.4)):0,drowse=mood==='sleepy'?.09*(.5+.5*Math.sin(moodElapsed*1.6)):0;
 lidL=clamp(Math.max(face.lid+slow+drowse,blink));lidR=clamp(Math.max(face.lid+slow+drowse,blink*.97));
}
function showMood(){let g=MOODS[mood];$('moodTag').textContent=g.label;$('moodDescription').textContent=g.caption;document.querySelectorAll('[data-mood]').forEach(b=>b.classList.toggle('active',b.dataset.mood===mood));$('autoMoods').textContent=moodAuto?'Auto moods: on':'Auto moods: off';}
function chooseMood(k,portrait=true){if(!MOODS[k])return;mood=k;moodAuto=false;moodElapsed=0;if(k==='love'){blinkStart=moodTime;blinkAt=moodTime+3.0;}showMood();if(portrait){playing=false;clock=3.0;clip='all';close=true;orbit=1.35;$('closeup').textContent='Full body';$('playPause').textContent='Play';}}
function deformFace(x,y,z,kind){
 if(y<.86||z<.43)return [x,y,z];
 const fx=Math.abs(x),front=smooth((z-.66)/.15),side=x<0?-1:1,eyeY=1.151+.09*(fx-.085),dx=(fx-.085)/.067,dy=(y-eyeY)/.057,ew=Math.exp(-1.40*(dx*dx+dy*dy))*front;
 let lid=side<0?lidL:lidR,eyefactor=face.wide*.29-lid*.84;
 let nx=x+side*(fx-.085)*ew*(face.wide*.06),ny=y+(y-eyeY)*ew*eyefactor,nz=z;
 const cheek=bell(fx-.125,.085)*bell(y-1.035,.070)*front;
 ny+=.019*face.cheek*cheek;nz+=.010*face.cheek*cheek;
 let jaw=bell(x,.125)*bell(y-.955,.058)*front;ny-=.020*face.jaw*jaw;nz-=.006*face.jaw*jaw;
 // Rotate the ear tips around the base rather than bending the whole skull.
 let ear=smooth((y-1.265)/.165)*smooth((fx-.167)/.08)*smooth((z-.43)/.18);
 nx+=side*(.045*face.ear)*ear;ny-=.052*Math.max(0,face.ear)*ear;nz-=.095*face.earBack*ear;
 if(kind===4){const w=smooth((fx-.12)/.23);nz+=face.whisker*.065*w;ny+=face.whisker*.016*w;}
 return [nx,ny,nz];
}

function softMesh(mesh,root,skin){
 const ww=sw,hh=sh,p=mesh.p,n=mesh.n,idx=mesh.idx,ids=mesh.ids,weights=mesh.w,uv=mesh.hairUV,nt=p.length/3,dat=mesh.dat??=(new Float32Array(nt*10)),vp=mul(softVP,root),tx=tex[0],img=tx.data;
 for(let i=0;i<nt;i++){
  let k=i*3,x=p[k],y=p[k+1],z=p[k+2],nx=n[k],ny=n[k+1],nz=n[k+2],px=0,py=0,pz=0,n0=0,n1=0,n2=0;let ox=x,oy=y,oz=z;[x,y,z]=deformFace(x,y,z,1);
  for(let j=0;j<4;j++){let at=i*4+j,w=weights[at]/255;if(!w)continue;let a=ids[at]*16;
   px+=(skin[a]*x+skin[a+4]*y+skin[a+8]*z+skin[a+12])*w;py+=(skin[a+1]*x+skin[a+5]*y+skin[a+9]*z+skin[a+13])*w;pz+=(skin[a+2]*x+skin[a+6]*y+skin[a+10]*z+skin[a+14])*w;
   n0+=(skin[a]*nx+skin[a+4]*ny+skin[a+8]*nz)*w;n1+=(skin[a+1]*nx+skin[a+5]*ny+skin[a+9]*nz)*w;n2+=(skin[a+2]*nx+skin[a+6]*ny+skin[a+10]*nz)*w;
  }
  let wx=root[0]*n0+root[4]*n1+root[8]*n2,wy=root[1]*n0+root[5]*n1+root[9]*n2,wz=root[2]*n0+root[6]*n1+root[10]*n2,ln=Math.hypot(wx,wy,wz)||1;wx/=ln;wy/=ln;wz/=ln;
  let wrap=Math.max(0,(wx*softLight[0]+wy*softLight[1]+wz*softLight[2]+.20)/1.20),fill=Math.max(0,wx*softFill[0]+wy*softFill[1]+wz*softFill[2]),light=.62+.36*wrap+.12*fill;
  let a=i*10;dat[a]=(vp[0]*px+vp[4]*py+vp[8]*pz+vp[12]+1)*ww*.5;dat[a+1]=(1-(vp[1]*px+vp[5]*py+vp[9]*pz+vp[13]))*hh*.5;dat[a+2]=vp[2]*px+vp[6]*py+vp[10]*pz+vp[14];dat[a+3]=uv[i*2];dat[a+4]=uv[i*2+1];dat[a+5]=light;dat[a+6]=ox;dat[a+7]=oy;dat[a+8]=oz;dat[a+9]=y;
 }
 for(let k=0;k<idx.length;k+=3){
  let a=idx[k]*10,b=idx[k+1]*10,c=idx[k+2]*10,ax=dat[a],ay=dat[a+1],bx=dat[b],by=dat[b+1],cx=dat[c],cy=dat[c+1];
  let x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(ww-1,Math.ceil(Math.max(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(hh-1,Math.ceil(Math.max(ay,by,cy))),den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(x1<x0||y1<y0||Math.abs(den)<.04)continue;
  let iu=(by-cy)/den,iv=(cy-ay)/den,az=dat[a+2],bz=dat[b+2],cz=dat[c+2],u0=((by-cy)*(x0+.5-cx)+(cx-bx)*(y0+.5-cy))/den,v0=((cy-ay)*(x0+.5-cx)+(ax-cx)*(y0+.5-cy))/den,yu=(cx-bx)/den,yv=(ax-cx)/den;
  for(let y=y0;y<=y1;y++){let u=u0,v=v0,off=y*ww+x0;for(let x=x0;x<=x1;x++,off++,u+=iu,v+=iv){let w=1-u-v;if(u<-.003||v<-.003||w<-.003)continue;let z=u*az+v*bz+w*cz;if(z>=depth[off])continue;depth[off]=z;let q=off*4,fu=clamp(u*dat[a+3]+v*dat[b+3]+w*dat[c+3]),fv=clamp(u*dat[a+4]+v*dat[b+4]+w*dat[c+4]),pix=(Math.min(tx.h-1,Math.floor(fv*tx.h))*tx.w+Math.min(tx.w-1,Math.floor(fu*tx.w)))*4,light=u*dat[a+5]+v*dat[b+5]+w*dat[c+5];
    let ox=u*dat[a+6]+v*dat[b+6]+w*dat[c+6],oy=u*dat[a+7]+v*dat[b+7]+w*dat[c+7],oz=u*dat[a+8]+v*dat[b+8]+w*dat[c+8],my=u*dat[a+9]+v*dat[b+9]+w*dat[c+9];
 let R=img[pix],G=img[pix+1],B=img[pix+2],fx=Math.abs(ox);
 let hash=Math.imul((ox*510)|0,1597334677)^Math.imul((oy*210)|0,3812015801)^Math.imul((oz*510)|0,95868919);hash=Math.imul(hash^(hash>>>16),2246822519);let detail=1+.135*((hash>>>0)/4294967295-.5);
 if(oz>.77&&oy>1.09&&oy<1.22&&fx>.025&&fx<.15){
  let lid=ox<0?lidL:lidR,ey=1.151+.09*(fx-.085),mask=(1-smooth((Math.hypot((fx-.085)/.052,(oy-ey)/.038)-.91)/.38))*smooth((oz-.76)/.07),cover=smooth((lid-.60)/.36)*mask;
  R=mix(R,168*detail,cover);G=mix(G,184*detail,cover);B=mix(B,204*detail,cover);
  let bend=ey-.004-.008*(1-clamp((fx-.085)/.045,-1,1)**2),crease=(1-smooth((Math.abs(my-bend)-.0018)/.0025))*(1-smooth((Math.abs(fx-.085)-.036)/.015))*smooth((lid-.78)/.17)*smooth((oz-.78)/.06)*.88;
  R=mix(R,60,crease);G=mix(G,70,crease);B=mix(B,82,crease);
  let pupilD=Math.hypot((fx-.083)/(.010+.012*face.pupil),(oy-ey)/(.021+.004*face.pupil)),pupil=(1-smooth((pupilD-.81)/.24))*face.pupil*(1-smooth((lid-.28)/.4))*mask*.85*(1-.95*smooth((Math.min(R,G,B)/255-.71)/.19));
  R=mix(R,12,pupil);G=mix(G,10,pupil);B=mix(B,9,pupil);detail=1;
 }
 rgba[q]=R*light*detail;rgba[q+1]=G*light*detail;rgba[q+2]=B*light*detail;rgba[q+3]=255;
  }u0+=yu;v0+=yv;}
 }
}
// Short individual guard hairs follow the new skinned surface, not the old pet.
// Curved, tapered, directionally groomed fur with barycentric skin weights.
function generateFur(mesh,count){
 let seed=32091,rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296},p=mesh.p,n=mesh.n,ix=mesh.idx,cum=[],sum=0,read=(a,i)=>[a[i*3],a[i*3+1],a[i*3+2]];
 for(let i=0;i<ix.length;i+=3){let a=read(p,ix[i]),b=read(p,ix[i+1]),c=read(p,ix[i+2]);sum+=len(cross(sub(b,a),sub(c,a)))*.5;cum.push(sum);}
 let P=[],N=[],J=[],W=[],UV=[],I=[],HA=[],strands=[];
 const uv=mesh.hairUV;
 for(let k=0;k<count;k++){
  let q=rand()*sum,l=0,h=cum.length-1;while(l<h){let m=(l+h)>>1;if(cum[m]<q)l=m+1;else h=m;}
  let a=ix[l*3],b=ix[l*3+1],c=ix[l*3+2],r=Math.sqrt(rand()),t=rand(),A=1-r,B=r*(1-t),C=r*t;
  let v=add(add(ms(read(p,a),A),ms(read(p,b),B)),ms(read(p,c),C)),normal=norm(add(add(ms(read(n,a),A),ms(read(n,b),B)),ms(read(n,c),C)));
  const fx=Math.abs(v[0]),face=v[2]>.77&&v[1]>.86,eyes=face&&Math.abs(fx-.085)<.079&&Math.abs(v[1]-1.151)<.071,nose=face&&fx<.060&&Math.abs(v[1]-1.073)<.05,ear=v[1]>1.268&&fx>.173&&normal[2]>.50;
  if(v[1]<.075||eyes||nose||ear)continue;
  let tuft=rand(),guard=tuft>.76,flow=[Math.sign(v[0])*.11,-.50,-.65];
  if(v[2]<-.48)flow=[.04,-.12,-1];
  else if(v[1]>1.02)flow=[Math.sign(v[0])*.60,-.45,-.18];
  else if(v[2]>.34)flow=[Math.sign(v[0])*.17,-.92,.08];
  flow=add(flow,[(rand()-.5)*.35,(rand()-.5)*.28,(rand()-.5)*.40]);flow=norm(sub(flow,ms(normal,dot(flow,normal))));
  if(len(flow)<.01)flow=norm(cross(normal,[1,0,0]));let side=norm(cross(normal,flow));
  const length=(guard?.029+rand()*.022:.013+rand()*.015)*(v[1]<.28?.68:1)*(face?.44:1)*(v[2]>.30&&v[1]>.55&&v[1]<1.03?1.26:1)*(v[2]<-.48?1.12:1);
  const width=(guard?.00068:.00086)*(0.7+rand()*.55),lean=guard?.82:.56,variation=rand(),start=P.length/3;
  // Blend weights from the actual surface sample, then keep the four strongest.
  let sums=new Float32Array(20);for(let [vi,f] of [[a,A],[b,B],[c,C]])for(let j=0;j<4;j++)sums[mesh.ids[vi*4+j]]+=f*mesh.w[vi*4+j];
  const ids=Array.from({length:20},(_,i)=>i).sort((a,b)=>sums[b]-sums[a]).slice(0,4),ws0=ids.map(i=>sums[i]),total=ws0.reduce((s,x)=>s+x,0),ws=ws0.map(x=>Math.round(x*255/total));ws[0]+=255-ws.reduce((s,x)=>s+x,0);
  const u=A*uv[a*2]+B*uv[b*2]+C*uv[c*2],vv=A*uv[a*2+1]+B*uv[b*2+1]+C*uv[c*2+1];
  const mid=add(v,add(ms(normal,length*.49),ms(flow,length*.20))),tip=add(v,add(ms(normal,length*.70),ms(flow,length*lean)));
  for(let [center,t,scale] of [[v,0,1],[mid,.52,.61]])for(let sign of [-1,1]){P.push(...add(center,ms(side,width*sign*scale)));N.push(...normal);J.push(...ids);W.push(...ws);UV.push(u,vv);HA.push(t,variation);}
  P.push(...tip);N.push(...normal);J.push(...ids);W.push(...ws);UV.push(u,vv);HA.push(1,variation);I.push(start,start+1,start+2,start+1,start+3,start+2,start+2,start+3,start+4);
  if(software)strands.push({v,mid,tip,normal,ids,ws,u,vv,variation,guard});
 }
 let meshOut=upload(new Float32Array(P),new Float32Array(N),new Uint8Array(J),new Uint8Array(W),P.length/3>65535?new Uint32Array(I):new Uint16Array(I),new Float32Array(UV),new Float32Array(HA));meshOut.strands=strands;return meshOut;
}
function softFur(mesh,root,skin){
 if(!mesh?.strands)return;
 const tx=tex[0],vp=mul(softVP,root),light=softLight;
 function projected(p,ids,ws){let [x,y,z]=deformFace(...p,2),ox=0,oy=0,oz=0;for(let k=0;k<4;k++){let j=ids[k]*16,w=ws[k]/255;if(!w)continue;ox+=(skin[j]*x+skin[j+4]*y+skin[j+8]*z+skin[j+12])*w;oy+=(skin[j+1]*x+skin[j+5]*y+skin[j+9]*z+skin[j+13])*w;oz+=(skin[j+2]*x+skin[j+6]*y+skin[j+10]*z+skin[j+14])*w;}return [(vp[0]*ox+vp[4]*oy+vp[8]*oz+vp[12]+1)*sw*.5,(1-(vp[1]*ox+vp[5]*oy+vp[9]*oz+vp[13]))*sh*.5,vp[2]*ox+vp[6]*oy+vp[10]*oz+vp[14]];}
 for(let s of mesh.strands){let a=projected(s.v,s.ids,s.ws),b=projected(s.mid,s.ids,s.ws),c=projected(s.tip,s.ids,s.ws);
  if(a[0]<-5||a[0]>sw+5||a[1]<-5||a[1]>sh+5)continue;let k=(Math.min(tx.h-1,Math.floor(s.vv*tx.h))*tx.w+Math.min(tx.w-1,Math.floor(s.u*tx.w)))*4;
  let gain=.81+.24*s.variation,rgba0=[tx.data[k]*gain,tx.data[k+1]*gain,tx.data[k+2]*gain];
  for(let [p,q] of [[a,b],[b,c]]){let steps=Math.min(12,Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1]))));for(let j=0;j<=steps;j++){let t=j/steps,x=Math.round(mix(p[0],q[0],t)),y=Math.round(mix(p[1],q[1],t)),z=mix(p[2],q[2],t);if(x<0||x>=sw||y<0||y>=sh)continue;let off=y*sw+x;if(z>depth[off]+.0018)continue;let f=off*4,alpha=(s.guard?.49:.32)*(1-t*.48);if(rgba[f+3]===0){rgba[f]=rgba0[0];rgba[f+1]=rgba0[1];rgba[f+2]=rgba0[2];rgba[f+3]=Math.round(255*alpha);}else{for(let ch=0;ch<3;ch++)rgba[f+ch]=mix(rgba[f+ch],rgba0[ch],alpha);rgba[f+3]=Math.min(255,rgba[f+3]+Math.round(alpha*85));}depth[off]=Math.min(depth[off],z);}}
 }
}

// CPU fallback: draw the same bent whisker curves with depth-tested subpixel coverage.
function softWhiskers(root,skin){
 const mat=mul(softVP,root,Array.from(skin.slice(19*16,20*16)));
 for(let side of [-1,1])for(let j=0;j<6;j++){
  let x=.105+.009*j,y=1.045-.012*j,z=.938-.007*j,last=null;
  for(let k=0;k<=16;k++){
   let t=k/16,v=point(mat,deformFace(side*(x+(.22+.013*j)*t),y+(.045-.014*j)*t-.035*t*t,z+.045*Math.sin(t*PI)-.045*t,4)),p=[(v[0]+1)*sw*.5,(1-v[1])*sh*.5,v[2]];
   if(last){let steps=Math.max(1,Math.ceil(Math.hypot(p[0]-last[0],p[1]-last[1])*1.6));
    for(let i=0;i<steps;i++){let f=i/steps,px=mix(last[0],p[0],f),py=mix(last[1],p[1],f),pz=mix(last[2],p[2],f);
     for(let X=Math.floor(px);X<=Math.ceil(px);X++)for(let Y=Math.floor(py);Y<=Math.ceil(py);Y++){
      if(X<0||X>=sw||Y<0||Y>=sh)continue;let off=Y*sw+X;if(pz>depth[off]+.001)continue;
      let a=(1-Math.min(1,Math.hypot(px-X,py-Y)))*(.47+.11*(1-t)),h=off*4;if(a<=.02)continue;
      if(!rgba[h+3]){rgba[h]=220;rgba[h+1]=225;rgba[h+2]=231;rgba[h+3]=255*a;}else{rgba[h]=mix(rgba[h],220,a);rgba[h+1]=mix(rgba[h+1],225,a);rgba[h+2]=mix(rgba[h+2],231,a);rgba[h+3]=Math.min(255,rgba[h+3]+255*a);}
      depth[off]=Math.min(depth[off],pz);
     }
    }
   }last=p;
  }
 }
}
function whiskerMesh(){
 let P=[],N=[],J=[],W=[],I=[];
 for(let side of [-1,1])for(let j=0;j<6;j++){
  let x=.105+.009*j,y=1.045-.012*j,z=.938-.007*j,start=P.length/3;for(let k=0;k<=12;k++){let t=k/12,xx=side*(x+(.22+.013*j)*t),yy=y+(.045-.014*j)*t-.035*t*t,zz=z+.045*Math.sin(t*PI)-.045*t,w=.0016*(1-t)+.00022;P.push(xx,yy-w,zz,xx,yy+w,zz);N.push(0,0,1,0,0,1);J.push(19,0,0,0,19,0,0,0);W.push(255,0,0,0,255,0,0,0);if(k)I.push(start+2*k-2,start+2*k-1,start+2*k,start+2*k-1,start+2*k+1,start+2*k);}
 }
 return upload(new Float32Array(P),new Float32Array(N),new Uint8Array(J),new Uint8Array(W),new Uint16Array(I));
}

function matTexture(img,unit,gray=false){if(software){let c=document.createElement('canvas');c.width=img.width;c.height=img.height;let cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(img,0,0);return {w:c.width,h:c.height,data:cx.getImageData(0,0,c.width,c.height).data};}
 let t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gray?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gray?gl.REPEAT:gl.CLAMP_TO_EDGE);
 if(gray){let W=img.width,H=img.height,bytes=new Uint8Array(W*H),c=document.createElement('canvas');c.width=W;c.height=128;let cx=c.getContext('2d',{willReadFrequently:true});for(let y=0;y<H;y+=128){let n=Math.min(128,H-y);cx.clearRect(0,0,W,128);cx.drawImage(img,0,y,W,n,0,0,W,n);let a=cx.getImageData(0,0,W,n).data;for(let i=0;i<a.length/4;i++)bytes[y*W+i]=a[i*4];}gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,W,H,0,gl.RED,gl.UNSIGNED_BYTE,bytes);}
 else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);return t;
}
function imageURL(url){return new Promise((res,rej)=>{let i=new Image();i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=rej;i.src=url;});}
function loadGLB(buf,weights){
 let v=new DataView(buf),len=v.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),bin=20+len+8;
 if(v.getUint32(0,true)!==0x46546c67)throw Error('invalid GLB');
 function acc(i){let a=doc.accessors[i],b=doc.bufferViews[a.bufferView],n=a.count*({VEC3:3,VEC2:2,SCALAR:1}[a.type]),ctor={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType];return new ctor(buf,bin+(b.byteOffset||0)+(a.byteOffset||0),n).slice();}
 let p=acc(0),n=acc(1),uv=acc(2),idx=acc(3),j=new Uint8Array(p.length/3*4),w=new Uint8Array(j.length);
 if(weights.length!==j.length*2)throw Error('model/rig mismatch');for(let i=0;i<p.length/3;i++){p[i*3+1]+=.7232829332351685;j.set(weights.subarray(i*8,i*8+4),i*4);w.set(weights.subarray(i*8+4,i*8+8),i*4);}
 let images=doc.images.map(x=>{let b=doc.bufferViews[x.bufferView];return URL.createObjectURL(new Blob([new Uint8Array(buf,bin+b.byteOffset,b.byteLength)],{type:x.mimeType}));});return {mesh:upload(p,n,j,w,idx,uv),images};
}
async function toggleUltra(){if(software||busy)return;let b=$('textureQuality');if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<8192){b.textContent='8K unavailable on this GPU';return;}busy=true;b.disabled=true;b.textContent='Preparing 8K detail…';try{let im=await imageURL('pineapples-v17/coat-'+(detail8K?'4k':'8k')+'.compact.webp'),t=matTexture(im,3,true);if(gl.getError()!==gl.NO_ERROR)throw Error('texture upload');if(tex[3])gl.deleteTexture(tex[3]);tex[3]=t;detail8K=!detail8K;b.textContent=detail8K?'8K detail · switch to 4K':'4K detail · switch to 8K';}catch(e){b.textContent='8K unavailable · 4K detail';console.warn(e)}finally{busy=false;b.disabled=false;}}
let root={x:0,z:0,yaw:PI/2},clock=0,playing=true,speed=1,last=null,clip='all',orbit=1.08,auto=false,close=false,feet=[],gaits=[],anatomy=null,phase='';
const clipTimes={all:[0,18.5],rise:[.8,3],walk:[3,6.8],turn:[6.8,9.2],settle:[14.8,17.8],rest:[17.8,18.5]}, L=1.68,R=.35,A=PI*R,total=2*(L+A);
const path=pathFrom(u=>{let d=u*total,x=-L/2,z=.27;if(d<L)return{x:x+d,z,yaw:PI/2};if(d<L+A){let q=(d-L)/R;return{x:L/2+R*Math.sin(q),z:z-R*(1-Math.cos(q)),yaw:PI/2+q}}if(d<2*L+A)return{x:L/2-(d-L-A),z:z-2*R,yaw:-PI/2};let q=(d-2*L-A)/R;return{x:x-R*Math.sin(q),z:z-2*R+R*(1-Math.cos(q)),yaw:-PI/2+q}},450);
const win=(t,a,b)=>smooth((t-a)/(b-a)), offsets=[.0,.5,.75,.25];
function select(c){close=false;$('closeup').textContent='Face close-up';clip=c;clock=clipTimes[c][0];playing=c!=='rest';last=null;document.querySelectorAll('[data-clip]').forEach(b=>b.classList.toggle('active',b.dataset.clip===c));$('playPause').textContent=playing?'Pause':'Play';}
function animation(time){
 let front=0,rear=0,reachF=.17,reachH=.08,pitch=-.04,hyaw=-.10,neck=0,d=0,move=0,p='Resting';root={x:-L/2,z:.27,yaw:PI/2};
 if(time<1){pitch=.03*Math.sin(time*2);}
 else if(time<3){let u=(time-1)/2;reachF*=1-win(u,.04,.40);reachH*=1-win(u,.38,.82);front=win(u,.10,.64);rear=win(u,.40,.92);pitch=-.12*Math.sin(PI*u);hyaw*=1-u;neck=.035*Math.sin(PI*u);p='Getting up';}
 else if(time<14.8){front=rear=1;reachF=reachH=0;p='Walking';hyaw=0;
  let u=clamp((time-3)/11.8),r=.065,progress=(u<r?u*u/(2*r):u>1-r?1-r-(1-u)*(1-u)/(2*r):u-r/2)/(1-r);
  d=total*progress;
  if(d>L&&d<L+A){p='Turning';hyaw=.16*Math.sin(PI*(d-L)/A);}
  else if(d>2*L+A){p='Turning';hyaw=.16*Math.sin(PI*(d-2*L-A)/A);}
  root=samplePath(path,d/path.total*path.total);move=smooth(d/.22)*smooth((total-d)/.22);pitch=.025*Math.sin(d/.52*TAU);
 }
 else if(time<17.8){let u=(time-14.8)/3;rear=1-win(u,.03,.65);front=1-win(u,.24,.87);reachF*=win(u,.42,.96);reachH*=win(u,.08,.62);pitch=.09*Math.sin(PI*u);p='Lying down';}
 const stride=.53,stance=.69;feet=[];gaits=[];
 RIG.legs.forEach((leg,i)=>{let toe=leg[3],base=[toe[0],toe[1],toe[2]+(i<2?reachF:reachH)],flat=localWorld(base,root.x,root.z,root.yaw);if(move<.001){feet.push(flat);gaits.push(0);return;}
 let f=(d/stride+offsets[i])%1,at=d+(stance*.5-f)*stride,contact=s=>{let a=samplePath(path,s);return localWorld(toe,a.x,a.z,a.yaw)},pos=contact(at),roll=0;
 if(f>=stance){let t=(f-stance)/(1-stance),lift=Math.sin(PI*t);pos=lerp(pos,contact(at+stride),smooth(t));pos[1]+=(i<2?.105:.085)*lift;roll=.18*Math.sin(TAU*t)*lift;}else if(f>.58)roll=.08*smooth((f-.58)/.11);
 feet.push(lerp(flat,pos,move));gaits.push(roll*move);
 });anatomy={front,rear,pitch,hyaw,neck,d,move,p};return anatomy;
}
function segment(a,b,c,d){return mul(T(c),rotationBetween(sub(b,a),sub(d,c)),T(ms(a,-1)));}
function rig(t){
 let a=anatomy,cy=a.d/.53*TAU,walk=a.move,breath=.004*Math.sin(t*.0029),fr=a.front,hr=a.rear;
 let fy=-.284*(1-fr)-.028*walk+breath+.012*walk*Math.cos(cy),ry=-.272*(1-hr)-.022*walk+breath+.013*walk*Math.cos(cy+1.5);
 let rootMat=mul(T([root.x,0,root.z]),M.ry(root.yaw)),local=feet.map(p=>worldLocal(p,root.x,root.z,root.yaw,0));
 function spine(y,front){let p=front?[0,.79,.25]:[0,.76,-.31],roll=(front?-.033:.028)*walk*Math.sin(cy),yaw=(front?.036:-.033)*walk*Math.sin(cy*.5),pitch=(front?.055*(1-fr):-.045*(1-hr))+.020*walk*Math.cos(cy);return mul(T([.010*walk*Math.sin(cy*.5),y,0]),T(p),M.ry(yaw),M.rz(roll),M.rx(pitch),T(ms(p,-1)))}
 let pelvis=spine(ry,false),chest=spine(fy,true);
 for(let i=0;i<4;i++){let [hip,knee,ank,toe]=RIG.legs[i],h=point(i<2?chest:pelvis,hip),at=add(local[i],sub(ank,toe)),dx=at[0]-h[0],dz=at[2]-h[2],limit=len(sub(knee,hip))+len(sub(ank,knee))-.008,maxY=Math.sqrt(Math.max(.001,limit*limit-dx*dx-dz*dz)),err=Math.max(0,h[1]-at[1]-maxY);if(err){if(i<2){fy-=err;chest=spine(fy,true)}else{ry-=err;pelvis=spine(ry,false)}}}
 let mats=[pelvis,chest],checks=[];
 for(let i=0;i<4;i++){let [hip,knee,ank,toe]=RIG.legs[i],h=point(i<2?chest:pelvis,hip),paw=mul(T(local[i]),M.rx(gaits[i]),T(ms(toe,-1))),target=point(paw,ank),L1=len(sub(knee,hip)),L2=len(sub(ank,knee)),dist=len(sub(target,h)),at=dist>L1+L2-.009?add(h,ms(norm(sub(target,h)),L1+L2-.009)):target;
 let k=ik(h,at,L1,L2,i<2?[0,0,-1]:[0,0,1]);mats.push(segment(hip,knee,h,k),segment(knee,ank,k,at),paw);checks.push({length:Math.max(Math.abs(len(sub(k,h))-L1),Math.abs(len(sub(at,k))-L2)),gap:len(sub(target,at))});}
 let tp=[point(pelvis,RIG.tail[0])];
 for(let i=0;i<5;i++){let v=sub(RIG.tail[i+1],RIG.tail[i]),l=len(v),restDir=norm([.10,-.60+(i*.13),-.9]),raise=norm([.10,.20+i*.04,-1]),dir=lerp(norm(v),raise,.52*walk);dir=lerp(dir,restDir,1-hr);dir[0]+=.14*Math.sin(t*.003-i*.6)*(.4+.6*walk);dir=norm(dir);let next=add(tp[i],ms(dir,l));if(next[1]<.10){let dy=.10-tp[i][1],v=norm([dir[0],0,dir[2]]),h=Math.sqrt(Math.max(0,l*l-dy*dy));next=[tp[i][0]+v[0]*h,.10,tp[i][2]+v[2]*h]}mats.push(segment(RIG.tail[i],RIG.tail[i+1],tp[i],next));tp.push(next);}
 const hp=RIG.headPivot,head=point(chest,hp);head[1]+=a.neck+.006*walk*Math.cos(cy);
 mats.push(mul(T(head),M.ry(a.hyaw+.035*walk*Math.sin(cy*.5)+face.yaw*(1-.65*walk)),M.rx(a.pitch+face.pitch*(1-.60*walk)),M.rz(.010*Math.sin(t*.003)+face.tilt*(1-.7*walk)),T(ms(hp,-1))));
 return {rootMat,skin:new Float32Array(mats.flat()),checks,head,tp};
}
function shadowMesh(){let p=[-1,0,-1,1,0,-1,1,0,1,-1,0,1],n=[0,1,0,0,1,0,0,1,0,0,1,0],j=new Uint8Array(16),w=new Uint8Array(16);for(let i=0;i<16;i+=4)w[i]=255;return upload(new Float32Array(p),new Float32Array(n),j,w,new Uint16Array([0,1,2,0,2,3]));}
const shadow=shadowMesh();
function draw(mesh,mat,skin,kind,opacity=1){gl.uniformMatrix4fv(U.Model,false,mat);gl.uniform1i(U.Skin,skin?1:0);if(skin)gl.uniformMatrix4fv(U['Bones[0]'],false,skin);gl.uniform1i(U.Kind,kind);gl.uniform1f(U.Opacity,opacity);gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,mesh.indexType,0);}
function render(t){
 const dt=last===null?0:Math.min(.18,Math.max(0,(t-last)/1000));last=t;if(playing){clock+=dt*speed;let [a,b]=clipTimes[clip];if(clock>b){if(clip==='all'||clip==='walk'||clip==='turn')clock=a;else{clock=b;playing=false;$('playPause').textContent='Play';}}}
 if(auto)orbit+=dt*.50;updateMood(t);animation(clock);let r=rig(t);
 if(phase!==anatomy.p){phase=anatomy.p;$('state').textContent=phase;$('status').textContent=phase==='Walking'?'Four-beat walk · articulated limbs and planted contacts':phase==='Getting up'?'Shoulders rise first, then hips extend':phase==='Turning'?'Weight shifts through the turn':phase==='Lying down'?'Hip and foreleg folding':'Resting posture · gentle breathing and tail motion';}
 $('timeline').value=clock;$('timeLabel').textContent=clock.toFixed(1)+' / 18.5 s';
 let ratio=software?1:Math.min(2,devicePixelRatio||1),cw=canvas.clientWidth,ch=canvas.clientHeight,W=Math.max(2,Math.round(cw*ratio)),H=Math.max(2,Math.round(ch*ratio));if(software&&W>650){H=Math.round(H*650/W);W=650;}if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
 let target=close?point(r.rootMat,point(Array.from(r.skin.slice(19*16,20*16)),[0,1.145,.72])):[root.x,.73,root.z],sz=close?.45:1.12,ar=W/H,eye=[target[0]+5.7*Math.sin(orbit),target[1]+.9,target[2]+5.7*Math.cos(orbit)],vp=mul(M.ortho(-sz*Math.max(1,ar),sz*Math.max(1,ar),-sz*Math.max(1,1/ar),sz*Math.max(1,1/ar),.1,30),M.look(eye,target,[0,1,0]));
 if(software){softBegin(W,H,vp);softShadow(root.x,root.z,.49,1.02,.30,.007,root.yaw);for(let p of feet)softShadow(p[0],p[2],.125,.16,.22,.006,root.yaw);softMesh(model,r.rootMat,r.skin);softFur(fur,r.rootMat,r.skin);softWhiskers(r.rootMat,r.skin);softEnd();}
 else{gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(prog);gl.uniformMatrix4fv(U.VP,false,vp);gl.uniform3fv(U.Eye,eye);gl.uniform1f(U.Ultra,1);gl.uniform4fv(U.FaceA,[lidL,lidR,face.wide,face.ear]);gl.uniform4fv(U.FaceB,[face.earBack,face.cheek,face.jaw,face.pupil]);gl.uniform4fv(U.FaceC,[face.whisker,0,0,0]);['Base','Normal','ORM','Detail'].forEach((n,i)=>{gl.uniform1i(U[n],i);gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[i]);});gl.depthMask(false);draw(shadow,mul(r.rootMat,T([0,.008,0]),S([.56,1,1.02])),null,3,.28);for(let p of feet)draw(shadow,mul(T([p[0],.009,p[2]]),S([.14,1,.17])),null,3,.24);gl.depthMask(true);draw(model,r.rootMat,r.skin,1);gl.depthMask(false);if(fur)draw(fur,r.rootMat,r.skin,2);if(whiskers)draw(whiskers,r.rootMat,r.skin,4,.73);gl.depthMask(true);}
 requestAnimationFrame(render);
}
async function init(){
 $('status').textContent='Loading the new realistic mesh and custom skin weights…';
 const [buf,ws]=await Promise.all([fetch(SOURCE).then(r=>{if(!r.ok)throw Error('Source model unavailable');return r.arrayBuffer()}),fetch('pineapples-v19/weights.txt').then(r=>r.text())]);
 const packed=Uint8Array.from(atob(ws.trim()),c=>c.charCodeAt(0)),wb=new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()),loaded=loadGLB(buf,wb);model=loaded.mesh;fur=generateFur(model,software?11000:62000);if(!software)whiskers=whiskerMesh();
 let ims=await Promise.all(loaded.images.map(imageURL));
 tex=[matTexture(ims[0],0),software?null:matTexture(ims[2],1),software?null:matTexture(ims[1],2),null];loaded.images.forEach(URL.revokeObjectURL);
 if(!software){try{tex[3]=matTexture(await imageURL('pineapples-v17/coat-4k.compact.webp'),3,true);}catch(e){tex[3]=matTexture(ims[0],3,false);}}
 $('renderdiag').textContent=software?'CPU textured fallback · facial morphs · groomed strand approximation':'GPU skinning · facial morphs · curved guard hairs and undercoat · 4K/8K micro-detail';
 $('textureQuality').disabled=software;$('textureQuality').textContent=software?'CPU mode · GPU 8K unavailable':'4K detail · switch to 8K';$('textureQuality').onclick=toggleUltra;
 document.querySelectorAll('[data-clip]').forEach(b=>{b.disabled=false;b.onclick=()=>select(b.dataset.clip)});
 $('playPause').onclick=()=>{if(clock>=clipTimes[clip][1])clock=clipTimes[clip][0];playing=!playing;$('playPause').textContent=playing?'Pause':'Play';last=null};
 $('replay').onclick=()=>select(clip);$('speed').onchange=()=>speed=Number($('speed').value);$('timeline').oninput=()=>{playing=false;clock=Number($('timeline').value);clip='all';$('playPause').textContent='Play';last=null;document.querySelectorAll('[data-clip]').forEach(b=>b.classList.toggle('active',b.dataset.clip==='all'))};
 $('turntable').onclick=()=>{auto=!auto;$('turntable').textContent=auto?'Stop orbit':'Auto orbit'};$('closeup').onclick=()=>{close=!close;$('closeup').textContent=close?'Full body':'Face close-up'};$('resetView').onclick=()=>{orbit=1.08;close=false;auto=false;$('turntable').textContent='Auto orbit';$('closeup').textContent='Face close-up';};
 let drag=null;if(canvas.addEventListener){canvas.addEventListener('pointerdown',e=>{drag=e.clientX;auto=false;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(drag!==null){orbit-=(e.clientX-drag)*.013;drag=e.clientX}});canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);}
 document.querySelectorAll('[data-mood]').forEach(b=>b.onclick=()=>chooseMood(b.dataset.mood));
 $('autoMoods').onclick=()=>{moodAuto=!moodAuto;moodElapsed=0;showMood();};
 $('petHer').onclick=()=>chooseMood('love');
 showMood();select('all');playing=false;clock=3;close=true;orbit=1.35;$('playPause').textContent='Play';$('closeup').textContent='Full body';requestAnimationFrame(render);
}
init().catch(e=>{console.error(e);fail('Unable to load the new model. Please refresh.');});
