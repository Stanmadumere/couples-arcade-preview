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
function softMaterials(mesh,kind,close,hair,color){
 let p=mesh.p,n=mesh.n,N=p.length/3;
 let mat=mesh.materials?.[kind];
 if(!mat||mat.kind!==kind){
  let c1=new Float32Array(N*3),c2=new Float32Array(N*3),phot=new Float32Array(N),phot2=new Float32Array(N);
  let ft=textures[2],f=textures[0],bl=textures[1];
  for(let i=0;i<N;i++){let k=i*3,x=p[k],y=p[k+1],z=p[k+2],nx=n[k],ny=n[k+1],nz=n[k+2];
   let noise=.992+.016*(Math.sin(x*133+y*291+z*217)*.5+.5);let fr=(q)=>q-Math.floor(q);
   let fur=(kind===1||kind===2)?[0,1,2].map(ch=>color[ch]*(.55+.65*softTex(ft,fr(x*.83+z*.3),fr(y*.68+z*.21),0))*noise):color;
   if(kind===4||kind===5){let u=((kind===4?143.5:220.0)+x*24.6)/479,v=((kind===4?157.0:158.5)-y*24.8)/480; for(let c=0;c<3;c++)c1[k+c]=c2[k+c]=softTex(f,u,v,c);phot[i]=phot2[i]=1;}else if(kind===2){let u=(181+x*231)/479,v=(165-y*211)/480,a=smooth((nz-.04)/.51)*mix(smooth((z+.17)/.30),1,smooth((y-.24)/.18));phot[i]=a*softTex(f,u,v,3);phot2[i]=a*softTex(bl,u,v,3);
    for(let ch=0;ch<3;ch++){c1[k+ch]=mix(fur[ch],softTex(f,u,v,ch),phot[i]);c2[k+ch]=mix(fur[ch],softTex(bl,u,v,ch),phot2[i]);}
   }else{if(kind===1){
    let side= Math.pow(Math.abs(nx),1.8),front=Math.max(0,nz),mask=smooth((y-.22)/.20)*smooth((1.31-y)/.21);
    let su=(278-z*170)/479,sv=(447-y*187)/480,fu=(180+x*170)/479,fv=(438-y*175)/480;
    let a=mask*side*softTex(f,su,sv,3)*.34,b=mask*front*softTex(f,fu,fv,3)*.56;
    for(let ch=0;ch<3;ch++)fur[ch]=mix(mix(fur[ch],softTex(f,su,sv,ch)*1.105,a),softTex(f,fu,fv,ch)*1.105,b);
    phot[i]=phot2[i]=Math.max(a,b)*.87;
   }
   for(let ch=0;ch<3;ch++)c1[k+ch]=c2[k+ch]=fur[ch];}
  }
  mat={kind,c1,c2,phot,phot2};if(kind!==0){mesh.materials??={};mesh.materials[kind]=mat;}
 }
 return mat;
}
let detailMap;
function softDraw(mesh,model,kind,color,skin,close,hair,shine){
 if(!detailMap&&textures[2]){let f=textures[2];detailMap=new Float32Array(512*512);for(let y=0;y<512;y++)for(let x=0;x<512;x++){let c=softTex(f,x/511,y/511,0);detailMap[y*512+x]=Math.max(-.05,Math.min(.05,(c-.69)*.35));}}
 let p=mesh.p,n=mesh.n,ids=mesh.ids,weights=mesh.w,N=p.length/3,idx=mesh.idx;
 let data=mesh.soft??=(new Float32Array(N*9)),vp=mul(softVP,model),mat=(kind===1||kind===2||kind===4||kind===5)?softMaterials(mesh,kind,close,hair,color):null;
 for(let i=0;i<N;i++){
  let j=i*3,x=p[j],y=p[j+1],z=p[j+2],nx=n[j],ny=n[j+1],nz=n[j+2],px=x,py=y,pz=z,n0=nx,n1=ny,n2=nz;
  if(kind===2){[px,py,pz]=morphFace(x,y,z,face);py-=Math.max(0,y-.284)*.09;px+=Math.sign(x)*.008*smooth((y-.27)/.31);}
  if(skin){px=py=pz=n0=n1=n2=0;for(let k=0;k<4;k++){let at=i*4+k,w=weights[at]/255;if(w===0)continue;let s=ids[at]*16;
   px+=(skin[s]*x+skin[s+4]*y+skin[s+8]*z+skin[s+12])*w;py+=(skin[s+1]*x+skin[s+5]*y+skin[s+9]*z+skin[s+13])*w;pz+=(skin[s+2]*x+skin[s+6]*y+skin[s+10]*z+skin[s+14])*w;
   n0+=(skin[s]*nx+skin[s+4]*ny+skin[s+8]*nz)*w;n1+=(skin[s+1]*nx+skin[s+5]*ny+skin[s+9]*nz)*w;n2+=(skin[s+2]*nx+skin[s+6]*ny+skin[s+10]*nz)*w;
  }}
  let wx=model[0]*n0+model[4]*n1+model[8]*n2,wy=model[1]*n0+model[5]*n1+model[9]*n2,wz=model[2]*n0+model[6]*n1+model[10]*n2,ln=Math.hypot(wx,wy,wz)||1;wx/=ln;wy/=ln;wz/=ln;
  let d=Math.max(0,wx*softLight[0]+wy*softLight[1]+wz*softLight[2]),f=Math.max(0,wx*softFill[0]+wy*softFill[1]+wz*softFill[2]),r=Math.pow(1-Math.max(0,wy*.47+wz*.88),2.7);
  let wrap=Math.max(0,(wx*softLight[0]+wy*softLight[1]+wz*softLight[2]+.24)/1.24),light=(kind===1||kind===2)?(.64+.30*wrap+.13*f):(.52+.43*d+.13*f),blend=smooth((close-.67)/.10),phot=mat?mix(mat.phot[i],mat.phot2[i],blend):0,lit=mix(light,.80+.19*wrap+.09*f,phot)*(kind===1?mix(.88,1,smooth((y-.09)/.71)):1),rim=r*(kind===1||kind===2?.12:.008),k=i*9;
  data[k]=(vp[0]*px+vp[4]*py+vp[8]*pz+vp[12]+1)*sw*.5;data[k+1]=(1-(vp[1]*px+vp[5]*py+vp[9]*pz+vp[13]))*sh*.5;data[k+2]=vp[2]*px+vp[6]*py+vp[10]*pz+vp[14];data[k+6]=x;data[k+7]=y;data[k+8]=z;
  let eyeSample=null;
  if(kind===4||kind===5){let e=(1-smooth((Math.hypot(x,y)-.50)/.49))*1.55,mx=x-face.gx*e,my=y-face.gy*e;eyeSample=[0,1,2].map(ch=>softTex(textures[0],((kind===4?143.5:220)+mx*24.6)/479,((kind===4?157:158.5)-my*24.8)/480,ch));}
  for(let ch=0;ch<3;ch++){let c=eyeSample?eyeSample[ch]:mat?mix(mat.c1[j+ch],mat.c2[j+ch],blend):color[ch];c*=mix([.97,.962,1.035][ch],[1.04,1.015,.982][ch],wrap);data[k+3+ch]=Math.min(255,255*(c*lit+rim+(kind===4||kind===5 ? .13*Math.pow(Math.max(0,wx*(-.28)+wy*.64+wz*.72),36):0)));}
 }
 for(let k=0;k<idx.length;k+=3){let a=idx[k]*9,b=idx[k+1]*9,c=idx[k+2]*9,ax=data[a],ay=data[a+1],bx=data[b],by=data[b+1],cx=data[c],cy=data[c+1];
  let x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(sw-1,Math.ceil(Math.max(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(sh-1,Math.ceil(Math.max(ay,by,cy)));
  if(x1<x0||y1<y0)continue;let den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<.06)continue;
  let iu=(by-cy)/den,iv=(cy-ay)/den,az=data[a+2],bz=data[b+2],cz=data[c+2];
  let u0=((by-cy)*(x0+.5-cx)+(cx-bx)*(y0+.5-cy))/den,v0=((cy-ay)*(x0+.5-cx)+(ax-cx)*(y0+.5-cy))/den;
  let yu=(cx-bx)/den,yv=(ax-cx)/den;
  for(let y=y0;y<=y1;y++){let u=u0,v=v0,offset=y*sw+x0;for(let x=x0;x<=x1;x++,offset++,u+=iu,v+=iv){let w=1-u-v;if(u<-.005||v<-.005||w<-.005)continue;let z=u*az+v*bz+w*cz;if(z>=depth[offset])continue;depth[offset]=z;let at=offset*4;let detail=1;if(kind===1&&detailMap){let lx=u*data[a+6]+v*data[b+6]+w*data[c+6],ly=u*data[a+7]+v*data[b+7]+w*data[c+7],lz=u*data[a+8]+v*data[b+8]+w*data[c+8];detail+=detailMap[((Math.floor((ly*.68+lz*.21)*512)&511)*512)+(Math.floor((lx*.83+lz*.3)*512)&511)];}
 rgba[at]=(u*data[a+3]+v*data[b+3]+w*data[c+3])*detail;rgba[at+1]=(u*data[a+4]+v*data[b+4]+w*data[c+4])*detail;rgba[at+2]=(u*data[a+5]+v*data[b+5]+w*data[c+5])*detail;if(kind===2&&!hair){let lx=u*data[a+6]+v*data[b+6]+w*data[c+6],ly=u*data[a+7]+v*data[b+7]+w*data[c+7],lz=u*data[a+8]+v*data[b+8]+w*data[c+8];if(lz>.20&&Math.abs(lx)<.43){let k0=(181+lx*231)/479,k1=(165-ly*211)/480,bl=smooth((close-.67)/.10),f=textures[0],bk=textures[1],alpha=softTex(f,k0,k1,3)*smooth((lz-.20)/.17)*.44;for(let ch=0;ch<3;ch++)rgba[at+ch]=mix(rgba[at+ch],255*mix(softTex(f,k0,k1,ch),softTex(bk,k0,k1,ch),bl),alpha);}}if(kind===2&&face.jaw>.025){let lx=u*data[a+6]+v*data[b+6]+w*data[c+6],ly=u*data[a+7]+v*data[b+7]+w*data[c+7],lz=u*data[a+8]+v*data[b+8]+w*data[c+8],m=mouthMask(lx,ly,lz,face);if(m){for(let ch=0;ch<3;ch++)rgba[at+ch]=mix(rgba[at+ch],255*m[ch+1],m[0]);}}
 rgba[at+3]=255;}u0+=yu;v0+=yv;}
 }
}


// Facial controls are eased independently of the quadruped's established gait.
let face={close:1,smile:.2,jaw:0,curious:0,ear:-.18,gx:0,gy:0,tongue:0},faceTime=0;
function facialPose(t,p){
 const wave=Math.sin(t*.0028),breath=Math.sin(t*.0018);
 let q={close:blink,smile:.22,jaw:0,curious:.22,ear:.03,gx:.08*Math.sin(t*.0017),gy:.03*Math.sin(t*.0021),tongue:0};
 switch(phase){
 case 'sleep':q={...q,close:1,smile:.35,curious:0,ear:-.27};break;
 case 'wake':{let yawn=Math.pow(Math.sin(PI*clamp((p-.08)/.68)),2);q.jaw=.76*yawn;q.close=Math.max(blink,.89*yawn);q.smile=.24+.6*smooth((p-.61)/.39);q.curious=.7;q.ear=.40*Math.sin(p*PI);q.gy=.12;break;}
 case 'out':case 'back':q.smile=.24;q.curious=.40;q.gx=.14*Math.sin(t*.002+root.yaw);q.gy=-.09;break;
 case 'align':q.gy=-.21;q.curious=.6;q.smile=.42;break;
 case 'eat':{let chew=.5+.5*Math.sin(t*.021);q.jaw=.10+.31*chew;q.close=Math.max(blink,.22+.14*chew);q.gy=-.25;q.smile=.42;q.tongue=.10+.22*chew;break;}
 case 'play':q.smile=.85;q.jaw=.12+.13*Math.pow(Math.max(0,Math.sin(t*.008)),2);q.curious=.88;q.ear=.36;q.gx=.20*Math.sin(t*.005);q.gy=-.12;break;
 case 'groom':q.smile=.98;q.close=Math.max(blink,.87+.07*wave);q.jaw=.07;q.ear=-.19;q.curious=-.20;break;
 case 'pet':q.smile=.98;q.close=Math.max(blink,.67+.25*wave);q.jaw=.05+.10*Math.sin(PI*p);q.ear=-.18;q.curious=.2;q.gx=.0;q.gy=.08;break;
 case 'lift':q.smile=.92;q.close=Math.max(blink,.35*Math.sin(PI*p));q.jaw=.22*Math.sin(PI*p);q.tongue=job==='eat'?.78*Math.sin(PI*p):0;q.curious=.4;break;
 case 'settle':q.smile=.45;q.close=Math.max(blink,p);q.ear=-.21;break;
 case 'turn':case 'homeTurn':q.gx=.15*Math.sin(p*PI);q.ear=.16;break;
 }
 if(studio){q={close:blink,smile:.18,jaw:0,curious:.23,ear:.03,gx:reviewActive?.045*Math.sin(t*.001):0,gy:0,tongue:0};}
 let dt=faceTime?Math.min(90,t-faceTime):16;faceTime=t;
 for(let k of Object.keys(face)){let a=1-Math.exp(-dt/(k==='close'?55:k==='jaw'||k==='tongue'?75:170));face[k]=mix(face[k],q[k],a);}
 return face;
}
const bell=(v,w)=>Math.exp(-((v/w)**2));
function morphFace(x,y,z,f){
 const front=smooth((z-.12)/.21),eyeW=bell(Math.abs(x)-.167,.145)*bell(y-.037,.147)*front;
 const cheek=bell(Math.abs(x)-.20,.15)*bell(y+.128,.15)*front;
 const jaw=bell(x,.24)*bell(y+.25,.15)*front;
 const brow=bell(Math.abs(x)-.17,.15)*bell(y-.185,.095)*front;
 const ear=smooth((y-.27)/.31);
 return [x+Math.sign(x)*(.012*f.smile*cheek+.057*f.ear*ear), y+(.037*f.smile*cheek-.078*f.jaw*jaw+.041*f.curious*brow)+(.037-y)*eyeW*.73*f.close+f.ear*.015*ear,z+.019*f.smile*cheek-.015*f.jaw*jaw+.009*f.curious*brow];
}
// Texture coordinates are attached to the deforming eyelids and muzzle, not a
// separate video or sticker. The dark mouth uses a lit cavity and moist tongue.
function mouthMask(x,y,z,f){
 if(z<.31||Math.abs(x)>.18||y<-.31||y>-.095||f.jaw<.025)return null;
 let w=.099+.025*f.smile,h=.007+.055*f.jaw,xx=x/w,center=-.176-.013*f.jaw+.025*f.smile*xx*xx,yy=(y-center)/h;
 let d=Math.hypot(xx,yy),a=(1-smooth((d-.88)/.14))*smooth(f.jaw/.13);
 if(a<.001)return null;
 let tongue=smooth((-.10-yy)/.32)*smooth((1-Math.abs(xx))/.36)*(.54+.46*f.tongue);
 let shade=.76+.24*(1-Math.min(1,d));
 return [a,mix(.16,.67,tongue)*shade,mix(.065,.259,tongue)*shade,mix(.094,.34,tongue)*shade];
}
const VS=`#version 300 es
precision highp float;precision highp int;layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in uvec4 aJoint;layout(location=3) in vec4 aWeight;layout(location=4) in vec2 aHairUV;
uniform mat4 uModel,uVP,uBones[19];uniform int uSkin,uKind;uniform float uShell,uClose;uniform vec4 uExpr;
out vec3 vLocal,vNormal,vWorld,vLocalNormal;out vec2 vHairUV;
float bell(float v,float w){float q=v/w;return exp(-q*q);}
void main(){mat4 sk=mat4(1.);if(uSkin==1){sk=uBones[aJoint.x]*aWeight.x+uBones[aJoint.y]*aWeight.y+uBones[aJoint.z]*aWeight.z+uBones[aJoint.w]*aWeight.w;}
vec3 local=aPos;
if(uKind==2){
 float x=aPos.x,y=aPos.y,z=aPos.z,front=smoothstep(.12,.33,z);
 float eyeW=bell(abs(x)-.167,.145)*bell(y-.037,.147)*front,cheek=bell(abs(x)-.20,.15)*bell(y+.128,.15)*front;
 float jaw=bell(x,.24)*bell(y+.25,.15)*front,brow=bell(abs(x)-.17,.15)*bell(y-.185,.095)*front,ear=smoothstep(.27,.58,y);
 local.x+=sign(x)*(.012*uExpr.x*cheek+.057*uExpr.w*ear+.008*ear);
 local.y-=max(0.,y-.284)*.09;local.y+=.037*uExpr.x*cheek-.078*uExpr.y*jaw+.041*uExpr.z*brow+(.037-y)*eyeW*.73*uClose+uExpr.w*.015*ear;
 local.z+=.019*uExpr.x*cheek-.015*uExpr.y*jaw+.009*uExpr.z*brow;
}
if(uShell>0.){vec3 g=vec3(sign(aPos.x)*.18,-1.,-.15);g=normalize(g-aNormal*dot(g,aNormal)+vec3(.0001));float f=uShell;float plush=uKind==2?mix(.040,.093,smoothstep(.25,.51,abs(aPos.x))):mix(.031,.105,smoothstep(.22,.82,aPos.y));
 if(uKind==1&&aPos.z<-.82)plush*=1.25;
 local+=aNormal*(plush*f)+g*(plush*.43*f*f);}
vec4 w=uModel*sk*vec4(local,1.);vWorld=w.xyz;vNormal=normalize(transpose(inverse(mat3(uModel*sk)))*aNormal);vLocal=aPos;vLocalNormal=aNormal;vHairUV=aHairUV;gl_Position=uVP*w;}`;
const FS=`#version 300 es
precision highp float;precision highp int;in vec3 vLocal,vNormal,vWorld,vLocalNormal;in vec2 vHairUV;
uniform sampler2D uFace,uBlink,uFur;uniform vec3 uColor,uEye;uniform float uClose,uHair,uShine,uOpacity,uShell;uniform int uKind;uniform vec4 uExpr;uniform vec3 uGaze;
out vec4 frag;
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
 if(uKind==3){float r=length(vLocal.xz);frag=vec4(.16,.10,.19,uOpacity*pow(max(0.,1.-r),1.6));return;}
 vec3 n=normalize(vNormal),v=normalize(uEye-vWorld),ln=normalize(vLocalNormal),l=normalize(vec3(-3.0,5.4,4.5)),l2=normalize(vec3(3.5,4.2,-2.7));
 float diffuse=max(0.,dot(n,l)),fill=max(0.,dot(n,l2)),rim=pow(1.-max(0.,dot(n,v)),2.7);
 if(uKind==4||uKind==5){
  float cx=uKind==4?143.5:220.,cy=uKind==4?157.:158.5;
  vec2 p=vLocal.xy;
  float eyeInterior=1.-smoothstep(.50,.99,length(p));
  vec2 moving=p-uGaze.xy*eyeInterior*1.55;
  vec3 iris=texture(uFace,vec2((cx+moving.x*24.6)/479.,(cy-moving.y*24.8)/480.)).rgb;
  iris*=vec3(.98,1.015,1.045);
  float rad=length(moving),ar=atan(moving.y,moving.x);
  float irisVeins=(sin(ar*83.+rad*25.)*.5+.5)*smoothstep(.35,.50,rad)*(1.-smoothstep(.77,.96,rad));
  iris+=vec3(.022,.047,.065)*irisVeins;
  float shine=pow(max(dot(n,normalize(l+v)),0.),83.)*.26+pow(max(dot(n,normalize(l2+v)),0.),135.)*.075;
  frag=vec4(iris*(.98+.04*diffuse)+shine+rim*.025,1.);return;
 }
 vec3 base=uColor;
 float phot=0.;
 if(uKind==1||uKind==2){
  vec3 w=pow(abs(ln),vec3(3.));w/=max(.001,w.x+w.y+w.z);
  vec2 u1=fract(vLocal.zy*vec2(.83,.68)),u2=fract(vLocal.xz*vec2(.83,.68)),u3=fract(vLocal.xy*vec2(.83,.68));
  float coat=texture(uFur,u1).r*w.x+texture(uFur,u2).r*w.y+texture(uFur,u3).r*w.z;
  vec2 px=vec2(2.0)/vec2(textureSize(uFur,0));float dx=texture(uFur,u3+vec2(px.x,0.)).r-texture(uFur,u3-vec2(px.x,0.)).r;
  float dy=texture(uFur,u3+vec2(0.,px.y)).r-texture(uFur,u3-vec2(0.,px.y)).r;
  vec3 tang=normalize(cross(n,vec3(.01,1.,.03))+vec3(.001));vec3 bit=normalize(cross(n,tang));n=normalize(n+.46*(dx*tang+dy*bit));
  float strand=noise(vLocal*vec3(220.,68.,220.)),soft=noise(vLocal*11.);
  base=uColor*(.55+.65*coat)*(1.+.065*(strand-.5)+.06*(soft-.5));
  if(uKind==2){
   vec2 uv=vec2((181.+vLocal.x*231.)/479.,(165.-vLocal.y*211.)/480.);
   vec2 eyeCoord=vec2((abs(vLocal.x)-.167)/.105,(vLocal.y-.037)/.11);
   float eyeW=(1.-smoothstep(.45,1.,length(eyeCoord)))*(1.-smoothstep(.55,.84,uClose));
   vec2 eyeUV=uv-vec2(uGaze.x,-uGaze.y)*vec2(.039,.037)*eyeW;
   vec4 face=mix(texture(uFace,eyeUV),texture(uBlink,uv),smoothstep(.67,.77,uClose));
   float ear=smoothstep(.24,.42,vLocal.y);float faceSide=smoothstep(-.17,.13,vLocal.z);
   phot=face.a*smoothstep(.04,.55,ln.z)*mix(faceSide,1.,ear);
   base=mix(base,face.rgb,phot);base*=1.+(coat-.69)*.10*(1.-smoothstep(.42,.78,phot));
   if(vLocal.z>.31 && abs(vLocal.x)<.18 && vLocal.y>-.31&&vLocal.y<-.095&&uExpr.y>.025){
    float xx=vLocal.x/(.099+.025*uExpr.x),center=-.176-.013*uExpr.y+.025*uExpr.x*xx*xx;
    float yy=(vLocal.y-center)/(.007+.055*uExpr.y),d=length(vec2(xx,yy));
    float a=(1.-smoothstep(.88,1.02,d))*smoothstep(0.,.13,uExpr.y);
    float tongue=smoothstep(.10,.42,-yy)*smoothstep(0.,.36,1.-abs(xx))*(.54+.46*uGaze.z);
    vec3 cavity=mix(vec3(.16,.065,.094),vec3(.67,.259,.34),tongue)*(.76+.24*(1.-min(1.,d)));
    base=mix(base,cavity,a);
   }
  } else {
    float mask=smoothstep(.22,.42,vLocal.y)*(1.-smoothstep(1.10,1.31,vLocal.y));
    vec4 sideTex=texture(uFace,vec2((278.-vLocal.z*170.)/479.,(447.-vLocal.y*187.)/480.));
    vec4 frontTex=texture(uFace,vec2((180.+vLocal.x*170.)/479.,(438.-vLocal.y*175.)/480.));
    float a=mask*pow(abs(ln.x),1.8)*sideTex.a*.34,b=mask*max(0.,ln.z)*frontTex.a*.56;
    base=mix(mix(base,sideTex.rgb*1.105,a),frontTex.rgb*1.105,b);phot=max(a,b)*.87;
    float px0=abs(vLocal.x)-(vLocal.z>0.0?.232:.267);
    float toeGroove=exp(-((abs(px0)-.049)/.010)*((abs(px0)-.049)/.010));
    float toeMask=smoothstep(.04,.09,vLocal.y)*(1.-smoothstep(.16,.235,vLocal.y))*smoothstep(.0,.65,ln.z);
    base*=1.-.20*toeMask*toeGroove;
  }
 }
 float wrapped=max(0.,(dot(n,l)+.24)/1.24);
 float lighting=(uKind==1||uKind==2) ? (.64+.30*wrapped+.13*fill) : (.52+.43*diffuse+.13*fill);
 float ao=uKind==1 ? mix(.88,1.,smoothstep(.09,.8,vLocal.y)) : 1.;
 vec3 col=base*mix(lighting,.80+.19*wrapped+.09*fill,phot)*ao;
 col*=mix(vec3(.97,.962,1.035),vec3(1.04,1.015,.982),wrapped);
 col+=vec3(.18,.155,.20)*rim*((uKind==1||uKind==2) ? .76 : .22);
 if(uHair>0.5){
  float across=abs(vHairUV.x*2.-1.),along=vHairUV.y;
  float coverage=(1.-smoothstep(.53,1.,across))*(1.-smoothstep(.75,1.,along));
  if(uKind==2 && vLocal.z>.13 && abs(vLocal.x)<.40 && vLocal.y<.23 && vLocal.y>-.28)discard;
  coverage*=mix(.18,.66,smoothstep(.05,.9,rim));
  if(coverage<.012)discard;
  vec3 fdir=normalize(vec3(sign(vLocal.x)*.33,-1.,-.20));
  vec3 h=normalize(l+v);float strandLobe=pow(sqrt(max(0.,1.-(dot(fdir,h)*dot(fdir,h)))),19.);
  float strandTone=noise(vLocal*88.);col*=mix(.95,1.045,along)*(.98+.04*strandTone);
  col+=vec3(.016,.014,.019)*strandLobe+vec3(.026,.023,.03)*rim*along;
  frag=vec4(col,coverage*.64);return;
 }
 float spec=pow(max(dot(n,normalize(l+v)),0.),mix(12.,75.,uShine))*uShine*.40;
 if(uShell>0.){
   if(uKind==2 && vLocal.z>.18 && vLocal.y<.22 && vLocal.y>-.30 && abs(vLocal.x)<.35)discard;
   float density=noise(vLocal*vec3(270.,61.,270.));
   float strand=smoothstep(.46+.19*uShell,.64+.20*uShell,density);
   float alpha=strand*(.085-.037*uShell)*smoothstep(.02,.75,rim);
   if(alpha<.008)discard;
   col=mix(col*.97,col*1.04+vec3(.018,.016,.021)*rim,uShell);
   frag=vec4(col+spec,alpha);return;
 }
 frag=vec4(col+spec,uOpacity);
}`;
function shader(kind,src){let s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U={};for(let k of ['Model','VP','Bones[0]','Skin','Face','Blink','Fur','Color','Eye','Close','Hair','Shine','Opacity','Kind','Shell','Expr','Gaze'])U[k]=gl.getUniformLocation(prog,'u'+k);
function upload(p,n,ids,w,idx,hairUV=null){
 let vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function attr(a,data,size,type,normed,integer=false){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(a);if(integer)gl.vertexAttribIPointer(a,size,type,0,0);else gl.vertexAttribPointer(a,size,type,normed,0,0);}
 attr(0,p,3,gl.FLOAT,false);attr(1,n,3,gl.FLOAT,false);attr(2,ids,4,gl.UNSIGNED_BYTE,false,true);attr(3,w,4,gl.UNSIGNED_BYTE,true);if(hairUV)attr(4,hairUV,2,gl.FLOAT,false);
 let ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindVertexArray(null);return {vao,p,n,ids,w,idx,hairUV,count:idx.length,indexType:idx.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT};
}
function primitive(p,n,idx){const j=new Uint8Array(p.length/3*4),w=new Uint8Array(j.length);for(let i=0;i<w.length;i+=4)w[i]=255;return upload(new Float32Array(p),new Float32Array(n),j,w,new Uint16Array(idx));}
function sphere(lat=15,lon=24){let p=[],n=[],i=[];for(let a=0;a<=lat;a++){let t=a*PI/lat;for(let b=0;b<=lon;b++){let q=b*TAU/lon,x=Math.sin(t)*Math.cos(q),y=Math.cos(t),z=Math.sin(t)*Math.sin(q);p.push(x,y,z);n.push(x,y,z)}}for(let a=0;a<lat;a++)for(let b=0;b<lon;b++){let c=a*(lon+1)+b;i.push(c,c+lon+1,c+1,c+1,c+lon+1,c+lon+2)}return primitive(p,n,i);}
function lathe(profile,segments=64){let p=[],n=[],ii=[];for(let k=0;k<profile.length;k++){let [r,y]=profile[k],a=profile[Math.max(0,k-1)],b=profile[Math.min(profile.length-1,k+1)],dr=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dr,dy)||1;for(let j=0;j<=segments;j++){let t=j*TAU/segments;p.push(r*Math.cos(t),y,r*Math.sin(t));n.push(dy/l*Math.cos(t),-dr/l,dy/l*Math.sin(t))}}
 for(let k=0;k<profile.length-1;k++)for(let j=0;j<segments;j++){let a=k*(segments+1)+j;ii.push(a,a+1,a+segments+1,a+1,a+segments+2,a+segments+1)}return primitive(p,n,ii);}
function whiskerMesh(){
 let p=[],n=[],ids=[];
 for(let side of [-1,1])for(let h=0;h<5;h++){
  let from=[side*(.16+.018*h),-.108-.032*h,.405-.009*h],end=[side*(.62+.045*(1-Math.abs(h-2)/3)),-.045-.044*h,.245-.017*h],start=p.length/3;
  for(let t=0;t<=12;t++){
   let q=t/12,x=mix(from[0],end[0],q),y=mix(from[1],end[1],q)-.027*q*q,z=mix(from[2],end[2],q)+.026*Math.sin(q*PI),w=.0018*(1-q)+.00045;
   p.push(x,y-w,z,x,y+w,z);n.push(0,0,1,0,0,1);if(t)ids.push(start+2*t-2,start+2*t-1,start+2*t,start+2*t-1,start+2*t+1,start+2*t);
  }
 }
 return primitive(p,n,ids);
}
const whiskers=whiskerMesh();
function irisDome(){let p=[],n=[],idx=[],nr=26,nt=64;for(let r=0;r<=nr;r++){let a=r/nr*Math.PI/2;for(let j=0;j<=nt;j++){let t=j/nt*TAU,x=Math.sin(a)*Math.cos(t),y=Math.sin(a)*Math.sin(t),z=Math.cos(a);p.push(x,y,z);n.push(x,y,z);if(r&&j){let k=r*(nt+1)+j;idx.push(k,k-1,k-nt-2,k,k-nt-2,k-nt-1);}}}return primitive(p,n,idx);}
const eyeGlobe=irisDome();
let eyeZ=.337,noseZ=.431;
function frontAt(mesh,x,y){
 let best=-Infinity,nearest=Infinity,z=.36;
 for(let i=0;i<mesh.p.length;i+=3){const d=(mesh.p[i]-x)**2+(mesh.p[i+1]-y)**2,b=mesh.p[i+2];if(d<.0022&&b>best)best=b;if(b>0&&d<nearest){nearest=d;z=b;}}
 return Number.isFinite(best)?best:z;
}
function makeNose(){
 let p=[],n=[],idx=[],rings=12,segments=48;
 for(let j=0;j<=rings;j++){
  let f=j/rings,depth=.018*Math.sqrt(Math.max(0,1-f*f));
  for(let k=0;k<=segments;k++){
   let t=k/segments*TAU,y=.033*Math.cos(t),x=.055*Math.sin(t)*(.84+.32*Math.cos(t));
   p.push(f*x,f*y,depth);n.push(...norm([f*x/.055,f*y/.033,Math.sqrt(Math.max(0,1-f*f))]));
   if(k&&j){let v=j*(segments+1)+k;idx.push(v,v-1,v-segments-2,v,v-segments-2,v-segments-1);}
  }
 }
 return primitive(p,n,idx);
}
const pinkNose=makeNose();
function nose(hm){
 let c=morphFace(0,-.087,noseZ,face);
 draw(pinkNose,mul(hm,T(c)),0,[.80,.52,.56],null,0,0,.37);
}

function eyes(hm,closed){
 let open=1-.94*closed;if(closed>.23)return;
 for(let side of [-1,1]){
  let center=morphFace(side*.167,.037,eyeZ,face),sx=.105*(1+.020*face.curious),sy=.110*open,sz=.080;
  let eyeMat=mul(hm,T(center),M.ry(side*.078),S([sx,sy,sz]));
  // Material codes pick the actual left and right iris in the approved artwork.
  draw(eyeGlobe,eyeMat,side<0?4:5,[.42,.54,.64],null,0,0,.78);
 }
}

const ball=sphere(),small=sphere(8,12),plate=lathe([[0,.022],[.32,.022],[.40,.045],[.435,.102],[.431,.13],[.398,.149],[.365,.142],[.335,.108],[.30,.075],[0,.075]]);
const yarnRing=lathe([[.96,-.06],[1.04,-.06],[1.04,.06],[.96,.06]],32);
const plane=primitive([-1,0,-1,1,0,-1,1,0,1,-1,0,1],[0,1,0,0,1,0,0,1,0,0,1,0],[0,1,2,0,2,3]);
const eye=[0,5.08,8.8],view=M.look(eye,[0,.72,-.25],[0,1,0]);
const ID=M.i(),IDs=new Float32Array(19*16);for(let i=0;i<19;i++)IDs.set(ID,i*16);
let body,head,bodyFur,headFur,SKELETON={"legs":[[[-0.23,0.753,0.38],[-0.235,0.431,0.342],[-0.232,0.155,0.505],[-0.232,0.107,0.575]],[[0.23,0.753,0.38],[0.235,0.431,0.342],[0.232,0.155,0.505],[0.232,0.107,0.575]],[[-0.25,0.7,-0.48],[-0.267,0.411,-0.275],[-0.267,0.149,-0.49],[-0.267,0.101,-0.415]],[[0.25,0.7,-0.48],[0.267,0.411,-0.275],[0.267,0.149,-0.49],[0.267,0.101,-0.415]]],"tail":[[0,0.82,-0.76],[0,0.98,-0.99],[0.015,1.23,-1.12],[0.035,1.48,-1.09],[0.07,1.62,-0.9],[0.09,1.6,-0.7]]},textures=[];

function readGLB(bytes){
 let dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2)throw Error('Invalid GLB model');
 let jsonLen=dv.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonLen))),bin=20+jsonLen+8;
 function accessor(i){let a=doc.accessors[i],v=doc.bufferViews[a.bufferView],count=a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type]),start=bin+(v.byteOffset||0)+(a.byteOffset||0),ctor={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[a.componentType];if(!ctor)throw Error('Unsupported glTF accessor');return new ctor(bytes.buffer,bytes.byteOffset+start,count).slice();}
 function mesh(m){let a=m.primitives[0],at=a.attributes,p=accessor(at.POSITION),n=accessor(at.NORMAL),j=at.JOINTS_0!==undefined?accessor(at.JOINTS_0):new Uint8Array(p.length/3*4),w=at.WEIGHTS_0!==undefined?accessor(at.WEIGHTS_0):new Uint8Array(p.length/3*4);if(at.WEIGHTS_0===undefined)for(let i=0;i<w.length;i+=4)w[i]=255;
 if(at.WEIGHTS_0!==undefined)for(let i=0;i<p.length;i+=3){let x=p[i],y=p[i+1],z=p[i+2];let neck=Math.exp(-((y-1.04)**2/.10+(z-.50)**2/.145));p[i]=x*(1+.075*neck);p[i+1]=y+.062*neck;p[i+2]=z+.036*neck;}
 return upload(p,n,j,w,accessor(a.indices));}
 return {body:mesh(doc.meshes[0]),head:mesh(doc.meshes[1]),meta:doc};
}
function faceScale(r){
 // The approved kitten has a broad, round baby face and oversized cheeks.
 // Scale about the mouth, so she still reaches precisely the same dish.
 let a=[0,-.13,.37];
 return mul(r.hm,T(a),S([1.26,1.12,1.09]),T(ms(a,-1)));
}

function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;}}

function furMesh(m,num,isFace){
 let random=rng(isFace?7741:883),cum=[],sum=0;const p=m.p,n=m.n,idx=m.idx,read=(ar,i)=>[ar[i*3],ar[i*3+1],ar[i*3+2]];
 for(let i=0;i<idx.length;i+=3){let a=read(p,idx[i]),b=read(p,idx[i+1]),c=read(p,idx[i+2]);sum+=len(cross(sub(b,a),sub(c,a)))*.5;cum.push(sum)}
 let pp=[],nn=[],jj=[],ww=[],ii=[],uv=[];
 for(let k=0;k<num;k++){
  let q=random()*sum,lo=0,hi=cum.length-1;while(lo<hi){let mid=(lo+hi)>>1;if(cum[mid]<q)lo=mid+1;else hi=mid;}
  let i0=idx[lo*3],i1=idx[lo*3+1],i2=idx[lo*3+2],r1=Math.sqrt(random()),r2=random(),a=1-r1,b=r1*(1-r2),c=r1*r2;
  let P=add(add(ms(read(p,i0),a),ms(read(p,i1),b)),ms(read(p,i2),c)),N=norm(add(add(ms(read(n,i0),a),ms(read(n,i1),b)),ms(read(n,i2),c)));
  if(isFace&&P[2]>.18){
   let eyeDist=((Math.abs(P[0])-.167)/.138)**2+((P[1]-.037)/.145)**2;
   if(eyeDist<1.3||(Math.abs(P[0])<.225&&P[1]<-.035&&P[1]>-.285))continue;
  }
  // Groom the coat outward from crown, then down the cheek and chest.
  let flow=isFace?[Math.sign(P[0])*(.35+.35*smooth((Math.abs(P[0])-.10)/.38)),-.9,-.10]:[Math.sign(P[0])*.16,-1,-.12];
  if(!isFace&&P[2]<-.80&&P[1]>.89)flow=[Math.sin(P[1]*2)*.24,.65,.20];
  flow=add(flow,[(random()-.5)*.22,(random()-.5)*.20,(random()-.5)*.19]);
  let groom=norm(sub(flow,ms(N,dot(flow,N))));if(len(groom)<.01)groom=norm(cross(N,[1,0,0]));
  let side=norm(cross(groom,N)),length=(isFace?.034:.042)+random()*(isFace?.076:.10);
  if(!isFace&&P[1]<.25)length*=.44;if(isFace&&P[2]>.20)length*=.48;if(isFace&&Math.abs(P[0])>.33&&P[1]<.12)length*=1.25;
  if(!isFace&&P[2]<-.78&&P[1]>.70)length*=1.28;if(!isFace&&P[2]>.25&&P[1]>.55)length*=1.34;
  let width=.0011+random()*.0013,curve=(random()-.5)*.36;
  let vi=a>b?(a>c?i0:i2):(b>c?i1:i2),start=pp.length/3;
  for(let j=0;j<3;j++){
   let f=j*.36,mid=add(P,add(ms(N,length*(f*.98-f*f*.22)),add(ms(groom,length*f*f*.80),ms(side,curve*length*f*f))));
   let w=width*(1-f*.93);for(let dir of [-1,1]){pp.push(...add(mid,ms(side,dir*w)));nn.push(...N);jj.push(...m.ids.slice(vi*4,vi*4+4));ww.push(...m.w.slice(vi*4,vi*4+4));uv.push(dir<0?0:1,f);}
  }
  let tip=add(P,add(ms(N,length*.76),add(ms(groom,length*.82),ms(side,curve*length))));
  pp.push(...tip);nn.push(...N);jj.push(...m.ids.slice(vi*4,vi*4+4));ww.push(...m.w.slice(vi*4,vi*4+4));uv.push(.5,1);
  for(let j=0;j<2;j++){let v=start+j*2;ii.push(v,v+1,v+2,v+1,v+3,v+2);}
  ii.push(start+4,start+5,start+6);
 }
 return upload(new Float32Array(pp),new Float32Array(nn),new Uint8Array(jj),new Uint8Array(ww),pp.length/3>65535?new Uint32Array(ii):new Uint16Array(ii),new Float32Array(uv));
}
let coatResolution=4096,ultraBusy=false;
function imageTexture(src,unit){return new Promise((resolve,reject)=>{let i=new Image();i.onload=()=>{try{
 if(unit===2&&(!i.naturalWidth||i.naturalWidth!==i.naturalHeight))throw Error('Invalid coat texture');
 if(software){let cc=document.createElement('canvas');let ratio=Math.min(1,1024/i.naturalWidth);cc.width=Math.max(1,Math.round(i.naturalWidth*ratio));cc.height=Math.max(1,Math.round(i.naturalHeight*ratio));let ctx=cc.getContext('2d',{willReadFrequently:true});ctx.drawImage(i,0,0,cc.width,cc.height);resolve({w:cc.width,h:cc.height,data:ctx.getImageData(0,0,cc.width,cc.height).data});return;}
 let t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,unit===2?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,unit===2?gl.REPEAT:gl.CLAMP_TO_EDGE);
 // Upload coat as a single-channel R8 texture to save three quarters of
 // texture memory; actual 8K image resolution is preserved on supported GPUs.
 if(unit===2){
  let w=i.naturalWidth,h=i.naturalHeight,bytes=new Uint8Array(w*h),tile=256;let cc=document.createElement('canvas');cc.width=w;cc.height=tile;let ctx=cc.getContext('2d',{willReadFrequently:true});
  for(let y=0;y<h;y+=tile){let rows=Math.min(tile,h-y);ctx.clearRect(0,0,w,tile);ctx.drawImage(i,0,y,w,rows,0,0,w,rows);let a=ctx.getImageData(0,0,w,rows).data;for(let n=0;n<a.length/4;n++)bytes[y*w+n]=a[n*4];}
  cc.width=cc.height=1;gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,h,0,gl.RED,gl.UNSIGNED_BYTE,bytes);
 }else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i);
 gl.generateMipmap(gl.TEXTURE_2D);if(gl.getError&&gl.getError()!==gl.NO_ERROR)throw Error('GPU texture upload failed');resolve(t);
 }catch(e){reject(e)}};i.onerror=reject;i.src=src;})}
async function toggleUltra(){
 const b=$('textureQuality');if(ultraBusy||software)return;
 if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<8192){b.textContent='8K not supported on this GPU';b.disabled=true;return;}
 ultraBusy=true;b.textContent='Loading texture…';b.disabled=true;
 try{let resolution=coatResolution===8192?4096:8192,tex=await imageTexture('pineapples-v17/coat-'+(resolution===8192?'8k':'4k')+'.compact.webp',2);
  let old=textures[2];textures[2]=tex;gl.deleteTexture(old);coatResolution=resolution;b.textContent=resolution===8192?'8K coat · switch to 4K':'4K coat · switch to 8K';
 }catch(e){b.textContent='8K unavailable — using 4K';console.warn(e);}
 finally{ultraBusy=false;b.disabled=false;}
}
function draw(mesh,model,kind,color=[.68,.65,.70],skin=null,close=0,hair=0,shine=0,opacity=1,shell=0){if(software){softDraw(mesh,model,kind,color,skin,close,hair,shine);return;}gl.uniformMatrix4fv(U.Model,false,model);gl.uniform1i(U.Skin,skin?1:0);if(skin)gl.uniformMatrix4fv(U['Bones[0]'],false,skin);gl.uniform1i(U.Kind,kind);gl.uniform3fv(U.Color,color);gl.uniform1f(U.Close,close);gl.uniform1f(U.Hair,hair);gl.uniform1f(U.Shine,shine);gl.uniform1f(U.Opacity,opacity);gl.uniform1f(U.Shell,shell);gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,mesh.indexType,0);}
function ellipsoid(matrix,center,scale,color,shine=0){draw(ball,mul(matrix,T(center),S(scale)),0,color,null,0,0,shine);}
function shade(x,z,sx,sz,opacity=.31,y=.012,yaw=0){if(software){softShadow(x,z,sx,sz,opacity,y,yaw);return;}gl.depthMask(false);draw(plane,mul(T([x,y,z]),M.ry(yaw),S([sx,1,sz])),3,[0,0,0],null,0,0,0,opacity);gl.depthMask(true)}
function rotationBetween(a,b){a=norm(a);b=norm(b);let d=dot(a,b),c=cross(a,b);if(d<-.999){c=norm(cross(a,Math.abs(a[0])>.8?[0,1,0]:[1,0,0]));return quaternion(c[0],c[1],c[2],0)}let q=[...c,1+d],l=Math.hypot(...q)||1;return quaternion(...q.map(v=>v/l));}
function quaternion(x,y,z,w){return [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,0,0,0,1];}
function segment(restA,restB,a,b){let r=sub(restB,restA),p=sub(b,a),u=norm(r),ratio=clamp(len(p)/(len(r)||1),.68,1.28),ss=ID.slice();for(let i=0;i<3;i++)for(let j=0;j<3;j++)ss[i*4+j]+=(ratio-1)*u[i]*u[j];return mul(T(a),rotationBetween(r,p),ss,T(ms(restA,-1)));}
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
function nominal(toe,root){let p=localWorld(toe,root.x,root.z,root.yaw);p[1]=toe[1]+bedHeight(p[0],p[2]);return p}
function stepTargets(path,d,root,stride){
 const stance=.65;
 return SKELETON.legs.map((leg,i)=>{
  let toe=leg[3],cycle=d/stride+footOffsets[i],f=cycle-Math.floor(cycle),at=d+(stance*.5-f)*stride;
  const contact=ds=>nominal(toe,samplePath(path,ds));
  let p=contact(at);
  if(f>=stance){let t=(f-stance)/(1-stance);p=lerp(p,contact(at+stride),smooth(t));p[1]+=Math.sin(PI*t)*.135;}
  let fade=smooth(d/.36)*smooth((path.total-d)/.36);
  return lerp(nominal(toe,root),p,fade);
 });
}
const scores={eat:50,play:50,groom:50};
let studio=true,studioTurn=false,studioClose=false,studioYaw=-1.03,studioLast=0;
let reviewActive=true,reviewAngle=.27,reviewClock=0,reviewDuration=19.5,reviewSpeed=1,reviewPlaying=true,reviewLast=null,reviewClip='all';
let gaits=[],reviewAnatomy=null,reviewLabel='',reviewCamX=0,reviewCamZ=0;
const clipTimes={all:[0,19.5],rise:[.8,3.0],walk:[3.0,6.8],turn:[6.8,9.3],settle:[15.7,18.7],rest:[18.7,19.5]};
const timing={rest:1.0,rise:2.0,walk1:3.8,turn1:2.5,walk2:3.8,turn2:2.6,settle:3.0};
const naturalWalk=pathFrom(u=>{
 // Arc-length parametrization of a continuous rounded rectangle, four straight/turn phases.
 const R=.38,L=2.13,A=PI*R,P=2*(L+A),d=u*P,x0=-L/2,z0=.32;
 if(d<L)return{x:x0+d,z:z0,yaw:PI/2};
 if(d<L+A){let q=(d-L)/R;return{x:-x0+R*Math.sin(q),z:z0-R*(1-Math.cos(q)),yaw:PI/2+q};}
 if(d<2*L+A)return{x:-x0-(d-L-A),z:z0-2*R,yaw:-PI/2};
 let q=(d-2*L-A)/R;return{x:x0-R*Math.sin(q),z:z0-2*R+R*(1-Math.cos(q)),yaw:-PI/2+q};
},450);
const walkL=2.13,walkArc=PI*.38;
function reviewHome(){return {x:-walkL/2,z:.32,y:0,yaw:PI/2};}
const easeWindow=(x,a,b)=>smooth((x-a)/(b-a));
function clipRange(){return clipTimes[reviewClip]||clipTimes.all}
function selectClip(c){reviewClip=c;reviewClock=clipRange()[0];reviewLast=null;reviewPlaying=c!=='rest';studioClose=false;studioTurn=false;reviewCamX=0;reviewCamZ=0;
 document.querySelectorAll('[data-clip]').forEach(b=>b.classList.toggle('active',b.dataset.clip===c));
 if($('playPause'))$('playPause').textContent=reviewPlaying?'Pause':'Play';
}
function updateMotionReview(t){
 let [start,end]=clipRange(),dt=reviewLast===null?0:Math.min(.10,Math.max(0,(t-reviewLast)/1000));reviewLast=t;if(studioTurn)reviewAngle+=dt*.48;
 if(reviewPlaying){
  reviewClock+=dt*reviewSpeed;
  if(reviewClock>end){if(reviewClip==='all'||reviewClip==='walk'||reviewClip==='turn')reviewClock=start;else{reviewClock=end;reviewPlaying=false;if($('playPause'))$('playPause').textContent='Play';}}
 }
 let time=reviewClock,front=0,rear=0,foreReach=.25,hindReach=.14,headPitch=-.04,headYaw=-.12,neck=.0,phase='Resting',d=0,move=0;
 root=reviewHome();feeding=playing=grooming=petting=walk=0;
 if(time<1.0){headYaw=-.25+.08*Math.sin(time*1.5);}
 else if(time<3.0){
  let p=(time-1.0)/2.0;
  // Forepaws are gathered first, shoulders rise, then the hindquarters extend.
  foreReach=.25*(1-easeWindow(p,.06,.38));hindReach=.14*(1-easeWindow(p,.43,.82));
  front=easeWindow(p,.17,.61);rear=easeWindow(p,.43,.88);
  neck=.06*Math.sin(p*PI);headPitch=-.13*Math.sin(p*PI);headYaw=mix(-.25,0,smooth(p));phase='Getting up';
 }
 else if(time<15.7){
  front=rear=1;foreReach=hindReach=0;
  if(time<6.8){let p=(time-3.0)/3.8;d=walkL*smooth(p);phase='Walking';}
  else if(time<9.3){let p=(time-6.8)/2.5;d=walkL+walkArc*smooth(p);phase='Turning';headYaw=.19*Math.sin(PI*p);}
  else if(time<13.1){let p=(time-9.3)/3.8;d=walkL+walkArc+walkL*smooth(p);phase='Walking';}
  else {let p=(time-13.1)/2.6;d=2*walkL+walkArc+walkArc*smooth(p);phase='Turning';headYaw=.19*Math.sin(PI*p);}
  // Path position is sampled by distance; stance paws remain at world contacts.
  root={...samplePath(naturalWalk,d),y:0};walk=move=smooth(d/.26)*smooth((naturalWalk.total-d)/.25);headPitch=-.02+.025*Math.sin(d/.60*TAU);headYaw+=.035*Math.sin(d/.60*TAU*.5);
 }
 else if(time<18.7){
  let p=(time-15.7)/3.;
  // Reverse: fold hips, lower front chest, then slide forepaws into a comfortable sphinx pose.
  rear=1-easeWindow(p,.04,.56);front=1-easeWindow(p,.28,.80);hindReach=.14*easeWindow(p,.06,.50);foreReach=.25*easeWindow(p,.54,.94);
  headPitch=.10*Math.sin(p*PI);headYaw=-.16*smooth(p);phase='Lying down';
 }
 else {headYaw=-.18;}
 stand=(front+rear)/2;let f=(t%6300)/6300;blink=f>.97?Math.sin(PI*(f-.97)/.03):0;
 const stride=.62,stance=.65;
 gaits=[];feet=SKELETON.legs.map((leg,i)=>{
  let toe=leg[3],isFront=i<2,base=[toe[0],toe[1],toe[2]+(isFront?foreReach:hindReach)];
  let flat=localWorld(base,root.x,root.z,root.yaw);
  if(move<.001){gaits.push({pitch:0,swing:0});return flat;}
  // Natural lateral-sequence walk: hind paw reaches ahead, ipsilateral front follows.
  let cycle=d/stride+footOffsets[i],f=cycle-Math.floor(cycle),at=d+(stance*.5-f)*stride;
  const contact=ds=>{let r=samplePath(naturalWalk,ds);return localWorld(toe,r.x,r.z,r.yaw);};
  let pos=contact(at),swing=0,rotation=0;
  if(f>=stance){let a=(f-stance)/(1-stance);swing=Math.sin(PI*a);pos=lerp(pos,contact(at+stride),smooth(a));pos[1]+=(isFront?.135:.107)*swing;rotation=.28*Math.sin(2*PI*a)*swing;}
  else if(f>.52){rotation=.10*smooth((f-.52)/(.65-.52));}
  const fade=move;gaits.push({pitch:rotation*fade,swing:swing*fade});return lerp(flat,pos,fade);
 });
 reviewAnatomy={front,rear,d,move,headYaw,headPitch,neck,phase};
 if(phase!==reviewLabel){reviewLabel=phase;$('state').textContent=phase;$('status').textContent=phase==='Walking'?'Four-beat gait · planted paws':phase==='Turning'?'Stepping through the turn · no pivot sliding':phase==='Getting up'?'Forequarters rise before hindquarters':phase==='Lying down'?'Controlled lowering and paw placement':'Relaxed sphinx pose · breathing and blinks';}
 $('story').textContent='Movement approval · real-time 3D';$('clock').textContent=reviewClock.toFixed(1)+'s';
 if($('timeline')){$('timeline').value=reviewClock;$('timeLabel').textContent=reviewClock.toFixed(1)+' / '+reviewDuration.toFixed(1)+' s';}
 return 0;
}

let job=null,phase='sleep',started=performance.now(),phaseStart=started,routes=null,food=27,foodAt=27,ballShift=0,clock=0,actionQueue=[];
let root={x:home.x,z:home.z,y:bedHeight(home.x,home.z),yaw:PI/2},stand=0,feeding=0,playing=0,grooming=0,petting=0,walk=0,blink=1,feet=[];
const durations={wake:1.8,out:3.8,align:1.0,eat:5.2,play:5.2,groom:4.8,pet:3.6,lift:.85,retreat:.72,turn:2.25,back:3.5,homeTurn:1.65,settle:1.6};
const info={sleep:['Sleeping','Snuggled up in her bed','She’s having a little nap.'],wake:['Waking up','Stretching and opening her eyes','Waking up…'],out:['Walking','Crossing her room','On her way…'],align:['Getting ready','Settling by her destination','Getting comfortable…'],eat:['Eating','Nibbling food from her dish','Nom nom!'],play:['Playing','Chasing her yarn ball','Playtime!'],groom:['Being groomed','Enjoying a gentle brush','Purr…'],pet:['Being petted','Enjoying some affection','Pineapples feels loved.'],lift:['Finished','Lifting her head','All done.'],retreat:['Stepping back','Making room to turn','Taking a step back…'],turn:['Turning around','Taking small steps around','Heading home…'],back:['Walking home','Walking to her cushion','Going back to bed…'],homeTurn:['Turning on her bed','Finding a cozy position','Getting comfy…'],settle:['Settling down','Tucking her paws','Time for a nap…']};
function setStudio(on){
 studio=on;studioLast=0;studioTurn=false;studioClose=false;studioYaw=-1.03;
 const sc=$('scene');if(sc?.classList)sc.classList.toggle('studio',on);if($('studioToggle'))$('studioToggle').textContent=on?'Enter live room':'Inspect 3D model';
 if($('studioTools'))$('studioTools').hidden=!on;
 if($('camera'))$('camera').hidden=on;
 if($('reference'))$('reference').hidden=!on;
 if($('state'))$('state').textContent=on?'Model inspection':'Sleeping';
 if($('story'))$('story').textContent=on?'Drag to inspect · real-time 3D':'Snuggled up in her bed';
 if($('status'))$('status').textContent=on?'Pineapples · model likeness review':'She’s having a little nap.';
 if($('turntable'))$('turntable').textContent='↻ Auto rotate';
 if($('closeup'))$('closeup').textContent='Face close-up';
}
function setPhase(p,t){phase=p;phaseStart=t;const a=info[p];$('state').textContent=a[0];$('story').textContent=a[1];$('status').textContent=a[2];}
function lock(on,k){document.querySelectorAll('button').forEach(b=>{b.disabled=b.id==='textureQuality'?software||ultraBusy||textures.length!==3:on&&b.id!=='camera';b.classList.toggle('active',on&&b.dataset.action===k)});}
function updateScores(){for(let k in scores){$(k+'Val').textContent=scores[k]+'%';$(k+'Meter').style.width=scores[k]+'%'}}
function start(k){if(job)return;setStudio(false);job=k;routes=k==='pet'?null:makeRoutes(k);actionQueue=k==='pet'?['wake','pet','settle']:['wake','out','align',k,'lift','retreat','turn','back','homeTurn','settle'];if(k==='eat'){food=27;foodAt=27;}if(k==='play')ballShift=0;lock(true,k);setPhase(actionQueue[0],performance.now());}
function next(t){if(!job)return;let i=actionQueue.indexOf(phase);if(phase===job){let key=job==='pet'?'play':job;scores[key]=Math.min(100,scores[key]+(job==='pet'?8:15));updateScores();}
 if(i===actionQueue.length-1){job=null;setPhase('sleep',t);lock(false);$('prog').style.width='0%';}else setPhase(actionQueue[i+1],t);}
function motion(t){
 if(studio&&reviewActive)return updateMotionReview(t);
 reviewAnatomy=null;gaits=[];
 if(studio){
  if(studioTurn&&studioLast)studioYaw+=Math.min(.07,(t-studioLast)*.00031);
  studioLast=t;stand=1;feeding=playing=grooming=petting=walk=0;root={x:0,z:0,y:0,yaw:studioYaw};
  feet=SKELETON.legs.map(l=>nominal(l[3],root));let f=(t%6100)/6100;blink=f>.966?Math.sin(PI*(f-.966)/.034):0;return 0;
 }
 if(job&&t-phaseStart>durations[phase]*1000)next(t);
 let p=job?clamp((t-phaseStart)/(durations[phase]*1000)):0,q=smooth(p);
 stand=0;feeding=playing=grooming=petting=walk=0;root={x:home.x,z:home.z,y:bedHeight(home.x,home.z),yaw:PI/2};
 let path=null,d=0;
 if(phase==='wake')stand=q;
 else if(phase==='pet'){stand=1;petting=Math.sin(PI*p);}
 else if(phase==='settle')stand=1-q;
 else if(phase==='sleep')stand=0;
 else if(routes&&routes[phase]){path=routes[phase];d=path.total*q;root={...samplePath(path,d)};root.y=bedHeight(root.x,root.z);stand=1;walk=smooth(d/.24)*smooth((path.total-d)/.24);}
 else if(job){let st=stations[job];root={x:st.x,z:st.z,y:bedHeight(st.x,st.z),yaw:PI/2};stand=1;
  if(phase==='align'){if(job==='eat')feeding=q*.94;else if(job==='play')playing=q*.2;}
  else if(phase==='eat'){feeding=.94+.04*Math.sin(t*.012);food=Math.max(0,Math.ceil(foodAt*(1-q)));blink=.30;}
  else if(phase==='play'){playing=.80;ballShift=.16*Math.sin(t*.006)*Math.sin(p*PI);}
  else if(phase==='groom')grooming=Math.sin(PI*p);
  else if(phase==='lift'){if(job==='eat')feeding=.94*(1-q);else if(job==='play')playing=.2*(1-q);}
 }
 if(path){const stride=phase==='turn'||phase==='homeTurn'||phase==='retreat'?.39:.58;feet=stepTargets(path,d,root,stride);}
 else feet=SKELETON.legs.map(l=>nominal(l[3],root));
 if(job){let total=actionQueue.reduce((a,k)=>a+durations[k],0),idx=actionQueue.indexOf(phase),done=actionQueue.slice(0,idx).reduce((a,k)=>a+durations[k],0)+p*durations[phase];$('prog').style.width=100*done/total+'%';}
 // blinking is a surface material blend on the single 3D head.
 let b=(t%5300)/5300,blinkPulse=b>.955?Math.sin(PI*(b-.955)/.045):0;
 blink=clamp(Math.max(1-stand,blinkPulse,feeding*.23,petting*.4));
 return p;
}
function rigidSegment(restA,restB,a,b){return mul(T(a),rotationBetween(sub(restB,restA),sub(b,a)),T(ms(restA,-1)));}
function reviewRig(t){
 const a=reviewAnatomy,cy=a.d/.62*TAU,breath=.006*Math.sin(t*.0028),fr=a.front,hr=a.rear,walk=a.move;
 const sy=1.075;
 let rearY=-.285*(1-hr)-.036*walk +breath+.016*walk*Math.cos(cy+1.5),
  frontY=-.335*(1-fr)-.054*walk+breath+.018*walk*Math.cos(cy);
 let rearTilt=.035*walk*Math.sin(cy),frontTilt=-.042*walk*Math.sin(cy),rearYaw=-.043*walk*Math.sin(cy*.5),frontYaw=.047*walk*Math.sin(cy*.5+.6);
 const rootMat=mul(T([root.x,0,root.z]),M.ry(root.yaw),S([1,sy,1]));
 let localFeet=feet.map(a=>{let v=worldLocal(a,root.x,root.z,root.yaw,0);v[1]=.107+(v[1]-.107)/sy;return v;});
 function spine(y,front){let pivot=front?[0,.76,.35]:[0,.70,-.42],yaw=front?frontYaw:rearYaw,roll=front?frontTilt:rearTilt,shift=walk*(front?.017:-.013)*Math.sin(cy*.5);
  let pitch=(front?.06*(1-fr):-.06*(1-hr))+.022*walk*Math.cos(cy+(front?0:1.2));
  return mul(T([shift,y,0]),T(pivot),M.ry(yaw),M.rz(roll),M.rx(pitch),T(ms(pivot,-1)));}
 let pelvis=spine(rearY,false),chest=spine(frontY,true);
 // Correct shoulder/hip height to keep every ankle within the real bone length.
 // This prevents stretching the legs to reach a planted paw.
 for(let i=0;i<4;i++){
  let [hip,knee,ank,toe]=SKELETON.legs[i],front=i<2,bone=front?chest:pelvis,ph=point(bone,hip),ankTarget=add(localFeet[i],sub(ank,toe));
  let dx=ankTarget[0]-ph[0],dz=ankTarget[2]-ph[2],maxLen=len(sub(knee,hip))+len(sub(ank,knee))-.009,maxY=Math.sqrt(Math.max(.001,maxLen*maxLen-dx*dx-dz*dz));
  let excess=Math.max(0,ph[1]-ankTarget[1]-maxY);
  if(excess>.0){if(front){frontY-=excess;chest=spine(frontY,true);}else{rearY-=excess;pelvis=spine(rearY,false);}}
 }
 let matrices=[pelvis,chest],pawChecks=[];
 for(let i=0;i<4;i++){
  let [hip,knee,ank,toe]=SKELETON.legs[i],front=i<2,h=point(front?chest:pelvis,hip),target=localFeet[i].slice(),rot=gaits[i]?.pitch||0;
  // The paw rolls about the toe during swing. A planted paw is flat on the floor.
  const paw=mul(T(target),M.rx(rot),T(ms(toe,-1))),ankle=point(paw,ank),L1=len(sub(knee,hip)),L2=len(sub(ank,knee));
  let axis=sub(ankle,h),dist=len(axis),aa=ankle;
  if(dist>L1+L2-.004)aa=add(h,ms(norm(axis),L1+L2-.004));
  let bend=front?[0,.03,-1]:[0,.02,1],kp=ik(h,aa,L1,L2,bend);
  matrices.push(rigidSegment(hip,knee,h,kp),rigidSegment(knee,ank,kp,aa),paw);
  pawChecks.push({hip:h,knee:kp,ank:aa,contact:target,roll:rot,boneLengthError:Math.max(Math.abs(len(sub(kp,h))-L1),Math.abs(len(sub(aa,kp))-L2)),ankleGap:len(sub(ankle,aa))});
 }
 // Five articulated tail segments retain their lengths; hand-audited shape goes
 // from the original plume curl to a low relaxed tail, never stretches or telescopes.
 let tp=[point(pelvis,SKELETON.tail[0])],rest=1-hr;
 const restVectors=[[.03,-.42,-.87],[.04,-.20,-1],[.13,.02,-1],[.30,.02,-.95],[.47,.035,-.88]];
 for(let i=0;i<5;i++){
  let bone=sub(SKELETON.tail[i+1],SKELETON.tail[i]),L=len(bone),dir=lerp(norm(bone),norm(restVectors[i]),rest);
  let side=.055*Math.sin(t*.0028-i*.69)+walk*.075*Math.sin(cy*.5-i*.65);
  dir[0]+=side*(i+1)*.40;dir=norm(dir);let next=add(tp[i],ms(dir,L));if(next[1]<.16){next[1]=.16;let horiz=norm([dir[0],0,dir[2]]);const dy=.16-tp[i][1],sz=Math.sqrt(Math.max(0,L*L-dy*dy));next=[tp[i][0]+horiz[0]*sz,.16,tp[i][2]+horiz[2]*sz];}tp.push(next);
  matrices.push(rigidSegment(SKELETON.tail[i],SKELETON.tail[i+1],tp[i],tp[i+1]));
 }
 // Neck follows shoulder movement with a natural nod; independent eyes look along
 // the direction of travel rather than swivelling the whole head toward the viewer.
 let center=point(chest,[0,1.16,.665]);center[1]+=a.neck+.012*walk*Math.cos(cy+.4);
 let headPitch=a.headPitch-.034*walk*Math.sin(cy+.4),headYaw=a.headYaw+.036*walk*Math.sin(cy*.5);
 let hm=mul(rootMat,T(center),M.ry(headYaw),M.rx(headPitch),M.rz(.018*Math.sin(t*.002)+.011*walk*Math.sin(cy)));
 return {rootMat,skin:new Float32Array(matrices.flat()),hm,center,headPitch,pawChecks,tp};
}
function pose(t,p){
 if(studio&&reviewActive&&reviewAnatomy)return reviewRig(t);
 let rest=1-stand,lower=-.365*rest-.025*playing,breath=.007*Math.sin(t*.0025),pitch=.49*feeding+.08*playing;
 let pelvis=M.t(0,lower+breath,0),chest=mul(T([0,lower+breath,0]),T([0,.78,-.21]),M.rx(pitch),T([0,-.78,.21]));
 let matrices=[pelvis,chest],rootMat=mul(T([root.x,root.y,root.z]),M.ry(root.yaw),S([1,1.14-.08*feeding,1]));
 let localFeet=feet.map(a=>worldLocal(a,root.x,root.z,root.yaw,root.y));
 // The four legs have separate upper/lower matrices and solid planted paw targets.
 for(let i=0;i<4;i++){let [hip,knee,ank,toe]=SKELETON.legs[i],front=i<2,hipPose=point(front?chest:pelvis,hip),target=localFeet[i].slice();
  if(rest>.01){target[2]=mix(target[2],toe[2]+(front?.04:.13),rest*.5);}
  if(i===1&&playing>.1){let tap=Math.pow(Math.max(0,Math.sin(t*.012)),2)*playing;target[2]+=.31*tap;target[1]+=.14*tap;}
  let ankle=add(target,sub(ank,toe)),kp=ik(hipPose,ankle,len(sub(knee,hip)),len(sub(ank,knee)),[0,0,front?-1:1]);
  matrices.push(segment(hip,knee,hipPose,kp),segment(knee,ank,kp,ankle),T(sub(target,toe)));
 }
 let bend=.09*Math.sin(t*.0032)+playing*.08*Math.sin(t*.009),restTail=[[0,.45,-.76],[-.16,.34,-.92],[-.40,.24,-.76],[-.51,.21,-.47],[-.43,.19,-.20],[-.21,.21,-.06]];
 let tp=SKELETON.tail.map((a,i)=>lerp([a[0]+bend*i*.42,a[1]+lower+breath,a[2]],restTail[i],rest));
 for(let i=0;i<5;i++)matrices.push(segment(SKELETON.tail[i],SKELETON.tail[i+1],tp[i],tp[i+1]));
 // Face is surface-mapped onto a full, round skull. She actually turns her head
 // toward the dish, with a neck hinge, rather than compressing a picture.
 let center=point(chest,[0,1.215,.70]);
 center[1]-=.14*feeding+.225*rest;center[2]+=.105*feeding;
 let lookYaw=-Math.atan2(Math.sin(root.yaw),Math.cos(root.yaw))*.76;
 if(phase==='turn'||phase==='homeTurn')lookYaw*=1-.55*Math.sin(p*PI);
 lookYaw*=1-feeding;lookYaw=mix(lookYaw,-root.yaw,petting*.62+grooming*.40);let headPitch=.95*feeding+.17*rest+.10*playing+.025*feeding*Math.sin(t*.026),roll=.035*Math.sin(t*.002)+.15*petting-.07*grooming;
 if(studio){lookYaw=.85;headPitch=-.035;roll=.018;}
 let hm=mul(rootMat,T(center),M.ry(lookYaw),M.rx(headPitch),M.rz(roll));
 return {rootMat,skin:new Float32Array(matrices.flat()),hm,center,headPitch};
}
let kb=[];const rand=rng(5311);for(let i=0;i<27;i++){let a=rand()*TAU,r=Math.sqrt(rand())*.29;kb.push([r*Math.cos(a),.087+rand()*.025,r*Math.sin(a),.038+rand()*.015]);}
function props(t,rig){
 draw(plate,T([bowl.x,.014,bowl.z]),0,[.73,.52,.87],null,0,0,.33);for(let i=0;i<food;i++){let k=kb[i];ellipsoid(ID,[bowl.x+k[0],k[1]+.014,bowl.z+k[2]],[k[3],k[3]*.65,k[3]*.83],[.53+.055*(i%4),.32+.03*(i%3),.15],.07);}
 let bx=toy.x+ballShift,bz=toy.z;ellipsoid(ID,[bx,.20,bz],[.19,.19,.19],[.59,.31,.70],.09);
 for(let a=-2;a<=2;a++){let mat=mul(T([bx,.20+a*.057,bz]),M.rx(a*.21),S([.188,.022,.188]));draw(yarnRing,mat,0,[.73,.47,.83]);}
 let bm=grooming>.01?mul(rig.rootMat,T([.31,.96,-.45+.59*(.5+.5*Math.sin(t*.007))]),M.rz(-.35)):mul(T([-.25,.07,-1.22]),M.ry(-.55));
 ellipsoid(bm,[0,0,0],[.16,.055,.26],[.63,.39,.75],.25);ellipsoid(bm,[0,0,-.29],[.055,.043,.20],[.77,.52,.87],.24);
 if(grooming>.01)for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)ellipsoid(bm,[a*.044,-.065,b*.067],[.009,.042,.010],[.84,.69,.88]);
}
let last=0,frame=0,perfFrames=0,perfTime=0,camMode='auto',camZoom=1,camX=0,camY=0;
function cameraFrame(r,vp,t){
 let stage=$('scene'),control=$('camera');if(!stage||!control||!stage.style)return;
 let faceFocus=['pet','groom','wake','lift'].includes(phase),desired=camMode==='room'?1:camMode==='face'?2.40:faceFocus?1.94:phase==='play'?1.45:phase==='sleep'?1.42:1;
 // Watchful, smoothly damped camera move; it never cuts or replaces the environment.
 let headPos=point(r.hm,[0,.018,.06]),w=canvas.clientWidth,h=canvas.clientHeight,px=(vp[0]*headPos[0]+vp[4]*headPos[1]+vp[8]*headPos[2]+vp[12]+1)*w*.5,py=(1-(vp[1]*headPos[0]+vp[5]*headPos[1]+vp[9]*headPos[2]+vp[13]))*h*.5;
 camZoom=mix(camZoom,desired,.045);let tx=clamp(w*.51-px*camZoom,w*(1-camZoom),0),ty=clamp(h*.48-py*camZoom,h*(1-camZoom),0);
 camX=mix(camX,tx,.095);camY=mix(camY,ty,.095);stage.style.transform='translate('+camX+'px,'+camY+'px) scale('+camZoom+')';
}

function render(t){
 requestAnimationFrame(render);if(t-last<(software?42:15))return;last=t;
 let p=motion(t);facialPose(t,p);let r=pose(t,p);
 let dpr=software?Math.min(1.45,740/canvas.clientWidth):Math.min(2.6,devicePixelRatio||1),W=Math.min(1420,Math.round(canvas.clientWidth*dpr)),H=Math.min(1180,Math.round(canvas.clientHeight*dpr));
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
 gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 let ar=W/H,half=3.65/ar,vp=mul(M.ortho(-3.65,3.65,-half,half,.1,30),view),activeEye=eye;
 if(studio){let target=studioClose?point(r.hm,[0,.08,.16]):reviewActive?[root.x,.86+stand*.12,root.z]:[0,1.13,0],size=studioClose?.89:reviewActive?1.74:1.49,hw=size*Math.max(1,ar),hh=size*Math.max(1,1/ar);
 let orbit=reviewActive?reviewAngle:0;activeEye=[target[0]+8.4*Math.sin(orbit),target[1]+1.25,target[2]+8.4*Math.cos(orbit)];vp=mul(M.ortho(-hw,hw,-hh,hh,.1,30),M.look(activeEye,target,[0,1,0]));}

 if(studio){$('scene').style.transform='none';}else cameraFrame(r,vp,t);if(software)softBegin(W,H,vp);gl.useProgram(prog);gl.uniform4fv(U.Expr,[face.smile,face.jaw,face.curious,face.ear]);gl.uniform3fv(U.Gaze,[face.gx,face.gy,face.tongue]);gl.uniformMatrix4fv(U.VP,false,vp);gl.uniform3fv(U.Eye,activeEye);gl.uniform1i(U.Face,0);gl.uniform1i(U.Blink,1);gl.uniform1i(U.Fur,2);for(let i=0;i<3;i++){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures[i]);}
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);
 if(studio){shade(root.x,root.z,.69,1.22,.35,.009,root.yaw);for(let f of feet)shade(f[0],f[2],.20,.22,.31,.009);}else{
 shade(root.x+.24,root.z-.18,.80,1.20,.18,root.y+.009,root.yaw);
 shade(root.x,root.z,.63,1.02,.36,root.y+.012,root.yaw);
 let hs=point(r.hm,[0,0,0]);shade(hs[0]+.18,hs[2]-.15,.52,.47,.14,bedHeight(hs[0],hs[2])+.010,root.yaw);
 for(let f of feet)shade(f[0],f[2],.18,.20,.25,bedHeight(f[0],f[2])+.014);
 shade(bowl.x,bowl.z,.54,.40,.28);shade(toy.x+ballShift,toy.z,.27,.25,.27);}
 // Actual body mesh + volume fur, rigid 3D head + volume fur. Depth testing
 // also means the food dish and the kitten can occlude each other correctly.
 draw(body,r.rootMat,1,[.79,.755,.82],r.skin);
 let hm=faceScale(r);draw(head,hm,2,[.80,.765,.83],null,face.close);
 if(!software){
  gl.depthMask(false);
  for(let shell of [.25,.47,.68,.90]){draw(body,r.rootMat,1,[.79,.755,.82],r.skin,0,0,0,1,shell);draw(head,hm,2,[.80,.765,.83],null,face.close,0,0,1,shell);}
  gl.depthMask(true);
 }
 gl.depthMask(false);draw(bodyFur,r.rootMat,1,[.79,.755,.82],r.skin,0,1);draw(headFur,hm,2,[.80,.765,.83],null,face.close,1);gl.depthMask(true);eyes(hm,face.close);nose(hm);draw(whiskers,mul(hm,T([0,.018*face.smile,-.005*face.jaw])),0,[.85,.80,.85],null,0,0,0,.68);
 if(!studio)props(t,r);if(software)softEnd();
 if($('renderdiag')){if(!perfTime)perfTime=t;perfFrames++;if(t-perfTime>=1500){$('renderdiag').textContent=(software?'Software 3D':'WebGL 2')+' · '+Math.round(1000*perfFrames/(t-perfTime))+' fps · '+Math.round((body.count+head.count+bodyFur.count+headFur.count)/3).toLocaleString()+' character triangles · '+(software?'CPU texture proxy':coatResolution+' × '+coatResolution+' coat');perfFrames=0;perfTime=t;}}
 if(++frame%12===0&&!reviewActive){const secs=Math.floor((t-started)/1000);$('clock').textContent=String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');}
}
async function init(){
 lock(true);$('status').textContent='Preparing the 3D kitten…';
 const [packed,...tex]=await Promise.all([Promise.all([0,1,2,3,4,5,6,7].map(i=>fetch('pineapples-v17/model'+i+'.txt').then(r=>{if(!r.ok)throw Error('Model asset unavailable');return r.text()}))),...['face-2k.webp','blink-2k.webp','coat-4k.compact.webp'].map((p,i)=>imageTexture('pineapples-v17/'+p,i))]);
 textures=tex;
 const raw=Uint8Array.from(atob(packed.join('').trim()),c=>c.charCodeAt(0)),unpacked=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
 let model=readGLB(unpacked);body=model.body;head=model.head;
 // Heat-diffused skin weights smooth the abrupt legacy leg and tail boundaries.
 const wsrc=await fetch('pineapples-v18/weights.txt').then(r=>{if(!r.ok)throw Error('Corrected skin weights missing');return r.text()});
 const wz=Uint8Array.from(atob(wsrc.trim()),c=>c.charCodeAt(0)),wb=new Uint8Array(await new Response(new Blob([wz]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
 if(wb.length!==body.ids.length*2)throw Error('Skin weight count mismatch');
 for(let i=0;i<body.p.length/3;i++){body.ids.set(wb.subarray(i*8,i*8+4),i*4);body.w.set(wb.subarray(i*8+4,i*8+8),i*4);}
 body=upload(body.p,body.n,body.ids,body.w,body.idx);eyeZ=(frontAt(head,-.167,.037)+frontAt(head,.167,.037))*.5-.058;noseZ=frontAt(head,0,-.087)+.003;
 bodyFur=furMesh(body,software?6000:26000,false);headFur=furMesh(head,software?5000:23000,true);
 if($('textureQuality')){let b=$('textureQuality');b.disabled=software;b.textContent=software?'CPU render · 8K requires a GPU':'4K coat · switch to 8K';b.onclick=toggleUltra;}
 document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>start(b.dataset.action));$('pet').onclick=()=>start('pet');$('nap').onclick=()=>{if(!job)$('status').textContent='She is already tucked in for a nap.'};canvas.onclick=()=>{if(!job&&!studio)start('pet')};
 $('camera').onclick=()=>{camMode=camMode==='auto'?'face':camMode==='face'?'room':'auto';$('camera').textContent=camMode==='auto'?'Auto camera':camMode==='face'?'Face camera':'Room camera';};
 updateScores();setPhase('sleep',performance.now());lock(false);setStudio(true);reviewActive=true;selectClip('all');
 document.querySelectorAll('[data-clip]').forEach(b=>b.onclick=()=>selectClip(b.dataset.clip));
 $('playPause').onclick=()=>{if(reviewClock>=clipRange()[1])reviewClock=clipRange()[0];reviewPlaying=!reviewPlaying;$('playPause').textContent=reviewPlaying?'Pause':'Play';reviewLast=null;};
 $('replay').onclick=()=>selectClip(reviewClip);
 $('timeline').oninput=()=>{reviewPlaying=false;reviewClip='all';reviewClock=Number($('timeline').value);$('playPause').textContent='Play';reviewLast=null;};
 $('speed').onchange=()=>reviewSpeed=Number($('speed').value);
 $('turntable').onclick=()=>{studioTurn=!studioTurn;$('turntable').textContent=studioTurn?'Stop orbit':'Auto orbit';};
 $('closeup').onclick=()=>{studioClose=!studioClose;$('closeup').textContent=studioClose?'Full body':'Face close-up';};
 $('resetView').onclick=()=>{reviewAngle=.27;studioTurn=false;studioClose=false;$('closeup').textContent='Face close-up';$('turntable').textContent='Auto orbit'};
 if(canvas.addEventListener){let dragX=null;canvas.addEventListener('pointerdown',e=>{dragX=e.clientX;studioTurn=false;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(dragX!==null){reviewAngle-=(e.clientX-dragX)*.012;dragX=e.clientX;}});canvas.addEventListener('pointerup',()=>dragX=null);canvas.addEventListener('pointercancel',()=>dragX=null);}
 requestAnimationFrame(render);
}
init().catch(e=>{console.error(e);fail('Could not initialize the 3D model. Please refresh the page.');});
