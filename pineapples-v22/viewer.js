import * as THREE from 'https://esm.sh/three@0.170.0';
import { GLTFLoader } from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js';
const partCount=7;
export async function load(box,update,status){
 const chunks=await Promise.all(Array.from({length:partCount},(_,i)=>fetch(new URL('model-'+String(i).padStart(2,'0')+'.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error('Model data unavailable');return r.arrayBuffer()})));
 const bytes=new Uint8Array(chunks.reduce((n,c)=>n+c.byteLength,0));let p=0;for(let c of chunks){bytes.set(new Uint8Array(c),p);p+=c.byteLength;}
 const buf=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const gltf=await new Promise((res,rej)=>new GLTFLoader().parse(buf,'',res,rej));
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xa28c78);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;box.appendChild(renderer.domElement);
 scene.add(gltf.scene);gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true; if(o.material){o.material.side=THREE.DoubleSide;}}});
 scene.add(new THREE.HemisphereLight(0xdce9ff,0xa86b40,2.0));const sun=new THREE.DirectionalLight(0xffe1b1,3.0);sun.position.set(1,5,4);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.camera.left=-6;sun.shadow.camera.right=6;sun.shadow.camera.top=5;sun.shadow.camera.bottom=-5;sun.shadow.bias=-.00045;scene.add(sun);const rim=new THREE.DirectionalLight(0xcbe0ff,1.4);rim.position.set(-4,4,-3);scene.add(rim);
 const camera=new THREE.PerspectiveCamera(36,1,.1,100);camera.position.set(5.4,2.55,6.5);const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(-.25,1.0,0);controls.enableDamping=true;controls.minDistance=3;controls.maxDistance=14;controls.update();
 const mixer=new THREE.AnimationMixer(gltf.scene),clip=gltf.animations[0],act=mixer.clipAction(clip);act.setLoop(THREE.LoopRepeat,Infinity);act.play();
 let on=true,autoOrbit=false,last=performance.now();function resize(){const w=Math.max(1,box.clientWidth),h=Math.max(1,box.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}new ResizeObserver(resize).observe(box);resize();
 function draw(t){requestAnimationFrame(draw);const dt=Math.min(.07,(t-last)/1000);last=t;if(box.style.display==='none')return;if(on)mixer.update(dt);controls.autoRotate=autoOrbit;controls.update();renderer.render(scene,camera);update(act.time,clip.duration);}
 requestAnimationFrame(draw);status.textContent='Interactive 3D mode · drag to orbit, pinch to zoom, scrub the real animation.';
 return{seek(t){act.time=Math.max(0,Math.min(clip.duration-.002,t));mixer.update(0);},pause(){on=false;},play(){on=true},toggle(){on=!on;return on},reset(){camera.position.set(5.4,2.55,6.5);controls.target.set(-.25,1,0);controls.update()},orbit(){autoOrbit=!autoOrbit}};
}
