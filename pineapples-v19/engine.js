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
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in uvec4 aJoint;layout(location=3) in vec4 aWeight;layout(location=4) in vec2 aUV;
uniform mat4 uModel,uVP,uBones[20];uniform int uSkin,uKind;
out vec3 vLocal,vN,vWorld;out vec2 vUV;
void main(){mat4 sk=mat4(1.);if(uSkin==1)sk=uBones[aJoint.x]*aWeight.x+uBones[aJoint.y]*aWeight.y+uBones[aJoint.z]*aWeight.z+uBones[aJoint.w]*aWeight.w;
vec4 p=uModel*sk*vec4(aPos,1.);vWorld=p.xyz;vN=normalize(mat3(uModel*sk)*aNormal);vLocal=aPos;vUV=aUV;gl_Position=uVP*p;}`;
const FS=`#version 300 es
precision highp float;precision highp int;in vec3 vLocal,vN,vWorld;in vec2 vUV;uniform sampler2D uBase,uNormal,uORM,uDetail;uniform vec3 uEye;uniform float uOpacity,uUltra;uniform int uKind;out vec4 frag;
vec3 mappedNormal(vec3 normal,vec3 pos,vec2 uv){
 vec3 dp1=dFdx(pos),dp2=dFdy(pos);vec2 duv1=dFdx(uv),duv2=dFdy(uv);
 vec3 dp2p=cross(dp2,normal),dp1p=cross(normal,dp1);
 vec3 T=dp2p*duv1.x+dp1p*duv2.x,B=dp2p*duv1.y+dp1p*duv2.y;
 float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-8));vec3 tex=texture(uNormal,uv).xyz*2.-1.;tex.xy*=.72;return normalize(mat3(T*inv,B*inv,normal)*tex);
}
void main(){
 if(uKind==3){float r=length(vLocal.xz);frag=vec4(.14,.12,.16,uOpacity*pow(max(0.,1.-r),1.7));return;}
 if(uKind==4){frag=vec4(.82,.83,.84,uOpacity);return;}
 vec3 base=texture(uBase,vUV).rgb,normal=uKind==2?normalize(vN):normalize(mix(normalize(vN),mappedNormal(normalize(vN),vWorld,vUV),.62));
 vec3 light=normalize(vec3(-3.2,5.7,4.6)),fill=normalize(vec3(4.3,2.8,-2.7)),view=normalize(uEye-vWorld);
 float detail=texture(uDetail,fract(vLocal.xy*.89+vec2(vLocal.z*.36,vLocal.z*.17))).r;
 // Source albedo/normal are the real native maps; optional 8K coat micro-detail is separate.
 base*=1.+.07*(detail-.69)*uUltra;
 float facing=max(0.,dot(normal,light)),bounce=max(0.,dot(normal,fill)),wrap=max(0.,(dot(normal,light)+.20)/1.20),rim=pow(1.-max(0.,dot(normal,view)),2.4);
 float rough=clamp(texture(uORM,vUV).g,.35,1.);float spec=pow(max(0.,dot(normal,normalize(light+view))),mix(62.,13.,rough))*.035;
 vec3 c=base*(.60+.36*wrap+.12*bounce)+vec3(.060,.067,.080)*rim+spec;
 frag=vec4(uKind==2?c*1.09:c,uKind==2?.48:1.);
}`;
function shader(kind,src){let s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U={};for(let k of ['Model','VP','Bones[0]','Skin','Base','Normal','ORM','Detail','Eye','Opacity','Kind','Ultra'])U[k]=gl.getUniformLocation(prog,'u'+k);
function upload(p,n,ids,w,idx,hairUV=null){
 let vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function attr(a,data,size,type,normed,integer=false){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(a);if(integer)gl.vertexAttribIPointer(a,size,type,0,0);else gl.vertexAttribPointer(a,size,type,normed,0,0);}
 attr(0,p,3,gl.FLOAT,false);attr(1,n,3,gl.FLOAT,false);attr(2,ids,4,gl.UNSIGNED_BYTE,false,true);attr(3,w,4,gl.UNSIGNED_BYTE,true);if(hairUV)attr(4,hairUV,2,gl.FLOAT,false);
 let ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindVertexArray(null);return {vao,p,n,ids,w,idx,hairUV,count:idx.length,indexType:idx.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT};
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
function softMesh(mesh,root,skin){
 const ww=sw,hh=sh,p=mesh.p,n=mesh.n,idx=mesh.idx,ids=mesh.ids,weights=mesh.w,uv=mesh.hairUV,nt=p.length/3,dat=mesh.dat??=(new Float32Array(nt*6)),vp=mul(softVP,root),tx=tex[0],img=tx.data;
 for(let i=0;i<nt;i++){
  let k=i*3,x=p[k],y=p[k+1],z=p[k+2],nx=n[k],ny=n[k+1],nz=n[k+2],px=0,py=0,pz=0,n0=0,n1=0,n2=0;
  for(let j=0;j<4;j++){let at=i*4+j,w=weights[at]/255;if(!w)continue;let a=ids[at]*16;
   px+=(skin[a]*x+skin[a+4]*y+skin[a+8]*z+skin[a+12])*w;py+=(skin[a+1]*x+skin[a+5]*y+skin[a+9]*z+skin[a+13])*w;pz+=(skin[a+2]*x+skin[a+6]*y+skin[a+10]*z+skin[a+14])*w;
   n0+=(skin[a]*nx+skin[a+4]*ny+skin[a+8]*nz)*w;n1+=(skin[a+1]*nx+skin[a+5]*ny+skin[a+9]*nz)*w;n2+=(skin[a+2]*nx+skin[a+6]*ny+skin[a+10]*nz)*w;
  }
  let wx=root[0]*n0+root[4]*n1+root[8]*n2,wy=root[1]*n0+root[5]*n1+root[9]*n2,wz=root[2]*n0+root[6]*n1+root[10]*n2,ln=Math.hypot(wx,wy,wz)||1;wx/=ln;wy/=ln;wz/=ln;
  let wrap=Math.max(0,(wx*softLight[0]+wy*softLight[1]+wz*softLight[2]+.20)/1.20),fill=Math.max(0,wx*softFill[0]+wy*softFill[1]+wz*softFill[2]),light=.62+.36*wrap+.12*fill;
  let a=i*6;dat[a]=(vp[0]*px+vp[4]*py+vp[8]*pz+vp[12]+1)*ww*.5;dat[a+1]=(1-(vp[1]*px+vp[5]*py+vp[9]*pz+vp[13]))*hh*.5;dat[a+2]=vp[2]*px+vp[6]*py+vp[10]*pz+vp[14];dat[a+3]=uv[i*2];dat[a+4]=uv[i*2+1];dat[a+5]=light;
 }
 for(let k=0;k<idx.length;k+=3){
  let a=idx[k]*6,b=idx[k+1]*6,c=idx[k+2]*6,ax=dat[a],ay=dat[a+1],bx=dat[b],by=dat[b+1],cx=dat[c],cy=dat[c+1];
  let x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(ww-1,Math.ceil(Math.max(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(hh-1,Math.ceil(Math.max(ay,by,cy))),den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(x1<x0||y1<y0||Math.abs(den)<.04)continue;
  let iu=(by-cy)/den,iv=(cy-ay)/den,az=dat[a+2],bz=dat[b+2],cz=dat[c+2],u0=((by-cy)*(x0+.5-cx)+(cx-bx)*(y0+.5-cy))/den,v0=((cy-ay)*(x0+.5-cx)+(ax-cx)*(y0+.5-cy))/den,yu=(cx-bx)/den,yv=(ax-cx)/den;
  for(let y=y0;y<=y1;y++){let u=u0,v=v0,off=y*ww+x0;for(let x=x0;x<=x1;x++,off++,u+=iu,v+=iv){let w=1-u-v;if(u<-.003||v<-.003||w<-.003)continue;let z=u*az+v*bz+w*cz;if(z>=depth[off])continue;depth[off]=z;let q=off*4,fu=clamp(u*dat[a+3]+v*dat[b+3]+w*dat[c+3]),fv=clamp(u*dat[a+4]+v*dat[b+4]+w*dat[c+4]),pix=(Math.min(tx.h-1,Math.floor(fv*tx.h))*tx.w+Math.min(tx.w-1,Math.floor(fu*tx.w)))*4,light=u*dat[a+5]+v*dat[b+5]+w*dat[c+5];
    rgba[q]=img[pix]*light;rgba[q+1]=img[pix+1]*light;rgba[q+2]=img[pix+2]*light;rgba[q+3]=255;
  }u0+=yu;v0+=yv;}
 }
}
// Short individual guard hairs follow the new skinned surface, not the old pet.
function generateFur(mesh,count){
 let seed=32091,rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296},p=mesh.p,n=mesh.n,ix=mesh.idx,cum=[],sum=0,read=(a,i)=>[a[i*3],a[i*3+1],a[i*3+2]];
 for(let i=0;i<ix.length;i+=3){let a=read(p,ix[i]),b=read(p,ix[i+1]),c=read(p,ix[i+2]);sum+=len(cross(sub(b,a),sub(c,a)))*.5;cum.push(sum);}
 let P=[],N=[],J=[],W=[],UV=[],I=[];
 for(let k=0;k<count;k++){
  let q=rand()*sum,l=0,h=cum.length-1;while(l<h){let m=(l+h)>>1;if(cum[m]<q)l=m+1;else h=m;}
  let a=ix[l*3],b=ix[l*3+1],c=ix[l*3+2],r=Math.sqrt(rand()),t=rand(),A=1-r,B=r*(1-t),C=r*t;
  let v=add(add(ms(read(p,a),A),ms(read(p,b),B)),ms(read(p,c),C)),normal=norm(add(add(ms(read(n,a),A),ms(read(n,b),B)),ms(read(n,c),C)));
  // Preserve the sculpt's muzzle, nose, eyes, ear interiors and paw pads.
  if(v[1]<.09 || (v[2]>.69&&v[1]>.9) || (v[1]>1.31&&v[2]>.45))continue;
  let flow=norm([Math.sign(v[0])*.16,-.68,-.37]);if(v[2]<-.53)flow=norm([.01,-.2,-1]);
  flow=norm(sub(flow,ms(normal,dot(flow,normal))));if(len(flow)<.01)flow=norm(cross(normal,[1,0,0]));let side=norm(cross(normal,flow)),length=(.012+rand()*.017)*(v[1]<.30?.70:1)*(v[2]>.38&&v[1]>.55?1.23:1),width=.00075+rand()*.00045,vi=A>B?(A>C?a:c):(B>C?b:c),start=P.length/3;
  const uu=A*mesh.hairUV[a*2]+B*mesh.hairUV[b*2]+C*mesh.hairUV[c*2],vv=A*mesh.hairUV[a*2+1]+B*mesh.hairUV[b*2+1]+C*mesh.hairUV[c*2+1];
  for(let off of [-1,1]){P.push(...add(v,ms(side,width*off)));N.push(...normal);J.push(...mesh.ids.slice(vi*4,vi*4+4));W.push(...mesh.w.slice(vi*4,vi*4+4));UV.push(uu,vv);}
  P.push(...add(v,add(ms(normal,length*.79),ms(flow,length*.60))));N.push(...normal);J.push(...mesh.ids.slice(vi*4,vi*4+4));W.push(...mesh.w.slice(vi*4,vi*4+4));UV.push(uu,vv);I.push(start,start+1,start+2);
 }
 return upload(new Float32Array(P),new Float32Array(N),new Uint8Array(J),new Uint8Array(W),P.length/3>65535?new Uint32Array(I):new Uint16Array(I),new Float32Array(UV));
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
function select(c){clip=c;clock=clipTimes[c][0];playing=c!=='rest';last=null;document.querySelectorAll('[data-clip]').forEach(b=>b.classList.toggle('active',b.dataset.clip===c));$('playPause').textContent=playing?'Pause':'Play';}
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
 mats.push(mul(T(head),M.ry(a.hyaw+.035*walk*Math.sin(cy*.5)),M.rx(a.pitch),M.rz(.010*Math.sin(t*.003)),T(ms(hp,-1))));
 return {rootMat,skin:new Float32Array(mats.flat()),checks,head,tp};
}
function shadowMesh(){let p=[-1,0,-1,1,0,-1,1,0,1,-1,0,1],n=[0,1,0,0,1,0,0,1,0,0,1,0],j=new Uint8Array(16),w=new Uint8Array(16);for(let i=0;i<16;i+=4)w[i]=255;return upload(new Float32Array(p),new Float32Array(n),j,w,new Uint16Array([0,1,2,0,2,3]));}
const shadow=shadowMesh();
function draw(mesh,mat,skin,kind,opacity=1){gl.uniformMatrix4fv(U.Model,false,mat);gl.uniform1i(U.Skin,skin?1:0);if(skin)gl.uniformMatrix4fv(U['Bones[0]'],false,skin);gl.uniform1i(U.Kind,kind);gl.uniform1f(U.Opacity,opacity);gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,mesh.indexType,0);}
function render(t){
 const dt=last===null?0:Math.min(.18,Math.max(0,(t-last)/1000));last=t;if(playing){clock+=dt*speed;let [a,b]=clipTimes[clip];if(clock>b){if(clip==='all'||clip==='walk'||clip==='turn')clock=a;else{clock=b;playing=false;$('playPause').textContent='Play';}}}
 if(auto)orbit+=dt*.50;animation(clock);let r=rig(t);
 if(phase!==anatomy.p){phase=anatomy.p;$('state').textContent=phase;$('status').textContent=phase==='Walking'?'Four-beat walk · articulated limbs and planted contacts':phase==='Getting up'?'Shoulders rise first, then hips extend':phase==='Turning'?'Weight shifts through the turn':phase==='Lying down'?'Hip and foreleg folding':'Resting posture · gentle breathing and tail motion';}
 $('timeline').value=clock;$('timeLabel').textContent=clock.toFixed(1)+' / 18.5 s';
 let ratio=software?1:Math.min(2,devicePixelRatio||1),cw=canvas.clientWidth,ch=canvas.clientHeight,W=Math.max(2,Math.round(cw*ratio)),H=Math.max(2,Math.round(ch*ratio));if(software&&W>650){H=Math.round(H*650/W);W=650;}if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
 let target=close?point(r.rootMat,add(r.head,[0,.16,.19])):[root.x,.73,root.z],sz=close?.56:1.12,ar=W/H,eye=[target[0]+5.7*Math.sin(orbit),target[1]+.9,target[2]+5.7*Math.cos(orbit)],vp=mul(M.ortho(-sz*Math.max(1,ar),sz*Math.max(1,ar),-sz*Math.max(1,1/ar),sz*Math.max(1,1/ar),.1,30),M.look(eye,target,[0,1,0]));
 if(software){softBegin(W,H,vp);softShadow(root.x,root.z,.49,1.02,.30,.007,root.yaw);for(let p of feet)softShadow(p[0],p[2],.125,.16,.22,.006,root.yaw);softMesh(model,r.rootMat,r.skin);softEnd();}
 else{gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(prog);gl.uniformMatrix4fv(U.VP,false,vp);gl.uniform3fv(U.Eye,eye);gl.uniform1f(U.Ultra,1);['Base','Normal','ORM','Detail'].forEach((n,i)=>{gl.uniform1i(U[n],i);gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[i]);});gl.depthMask(false);draw(shadow,mul(r.rootMat,T([0,.008,0]),S([.56,1,1.02])),null,3,.28);for(let p of feet)draw(shadow,mul(T([p[0],.009,p[2]]),S([.14,1,.17])),null,3,.24);gl.depthMask(true);draw(model,r.rootMat,r.skin,1);gl.depthMask(false);if(fur)draw(fur,r.rootMat,r.skin,2);if(whiskers)draw(whiskers,r.rootMat,r.skin,4,.73);gl.depthMask(true);}
 requestAnimationFrame(render);
}
async function init(){
 $('status').textContent='Loading the new realistic mesh and custom skin weights…';
 const [buf,ws]=await Promise.all([fetch(SOURCE).then(r=>{if(!r.ok)throw Error('Source model unavailable');return r.arrayBuffer()}),fetch('pineapples-v19/weights.txt').then(r=>r.text())]);
 const packed=Uint8Array.from(atob(ws.trim()),c=>c.charCodeAt(0)),wb=new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()),loaded=loadGLB(buf,wb);model=loaded.mesh;if(!software){fur=generateFur(model,23000);whiskers=whiskerMesh();}
 let ims=await Promise.all(loaded.images.map(imageURL));
 tex=[matTexture(ims[0],0),software?null:matTexture(ims[2],1),software?null:matTexture(ims[1],2),null];loaded.images.forEach(URL.revokeObjectURL);
 if(!software){try{tex[3]=matTexture(await imageURL('pineapples-v17/coat-4k.compact.webp'),3,true);}catch(e){tex[3]=matTexture(ims[0],3,false);}}
 $('renderdiag').textContent=software?'CPU textured fallback · 2K native colour map':'GPU skinning · 2K colour, normal and ORM · 4K optional coat detail';
 $('textureQuality').disabled=software;$('textureQuality').textContent=software?'CPU mode · GPU 8K unavailable':'4K detail · switch to 8K';$('textureQuality').onclick=toggleUltra;
 document.querySelectorAll('[data-clip]').forEach(b=>{b.disabled=false;b.onclick=()=>select(b.dataset.clip)});
 $('playPause').onclick=()=>{if(clock>=clipTimes[clip][1])clock=clipTimes[clip][0];playing=!playing;$('playPause').textContent=playing?'Pause':'Play';last=null};
 $('replay').onclick=()=>select(clip);$('speed').onchange=()=>speed=Number($('speed').value);$('timeline').oninput=()=>{playing=false;clock=Number($('timeline').value);clip='all';$('playPause').textContent='Play';last=null;document.querySelectorAll('[data-clip]').forEach(b=>b.classList.toggle('active',b.dataset.clip==='all'))};
 $('turntable').onclick=()=>{auto=!auto;$('turntable').textContent=auto?'Stop orbit':'Auto orbit'};$('closeup').onclick=()=>{close=!close;$('closeup').textContent=close?'Full body':'Face close-up'};$('resetView').onclick=()=>{orbit=1.08;close=false;auto=false;$('turntable').textContent='Auto orbit';$('closeup').textContent='Face close-up';};
 let drag=null;if(canvas.addEventListener){canvas.addEventListener('pointerdown',e=>{drag=e.clientX;auto=false;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(drag!==null){orbit-=(e.clientX-drag)*.013;drag=e.clientX}});canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);}
 select('all');requestAnimationFrame(render);
}
init().catch(e=>{console.error(e);fail('Unable to load the new model. Please refresh.');});
