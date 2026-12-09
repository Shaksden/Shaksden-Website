import * as THREE from 'three';
import { geometry } from './assets.js';
import { metal, shared } from './metal.js';
const r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}); r.setPixelRatio(2); r.setSize(900,1120); r.setClearColor(0,0); document.body.appendChild(r.domElement); r.outputColorSpace=THREE.LinearSRGBColorSpace;
const sc=new THREE.Scene(), cam=new THREE.PerspectiveCamera(22,900/1120,.1,60); cam.position.set(0,.14,8.6); cam.lookAt(0,.14,0); let m;
const t='col=col*uGain*1.02; float hR=max(col.r-.42,0.); col.gb+=hR*hR*vec2(.044,.058)/(1.+hR*.35); col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.); col=pow(col,vec3(1./2.2)); gl_FragColor=vec4(col,1.);';
window.mask=(i)=>{ if(m) sc.remove(m); const mat=metal({ f0: [0.100, 0.050, 0.054], redLight: 0.5, red: 0.75, vein: 0.55, bump: 0.02, bumpScale: 9, emissive: [3.2, 0.16, 0.18] }); mat.fragmentShader=mat.fragmentShader.replace('gl_FragColor=vec4(mix(vec3(.006,.0004,.0008),col*uGain,fy*fz),1.);',t); m=new THREE.Mesh(geometry('mask'+i),mat); m.rotation.set(.04,-.30,0); sc.add(m); shared.uTime.value=3.4; shared.uCursor.value.set(1.8,1.2,2.6); r.render(sc,cam); };
window.__ready=true;
