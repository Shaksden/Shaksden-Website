// Thousands of glossy red beads and embers streaming around the spine. Fully GPU-driven.
import * as THREE from 'three';
import { noise } from './glsl.js';
import { shared } from './metal.js';

const vert = /* glsl */`
attribute vec4 aSeed; varying float vHot,vSoft,vA; varying vec3 vTone;
uniform float uTime,uCamY,uAngle,uDensity,uPx,uFront,uWord;                // uWord: keep clear of the landing-page letters
${noise}
void main(){
  vec4 s=aSeed; float H=15.;
  float rise=uTime*(.05+.16*s.z);
  float y=mod(s.y*H+rise-uCamY*(.86+.10*s.x),H)-H*.5;
  vec3 p;
  if(s.w<.64){                                                       // two ribbons wound round the spine
    float arm=step(.32,s.w)*3.14159, th=arm+y*.52+uAngle*.9+uTime*.10+(s.x-.5)*1.25;
    float r=1.55+.75*sin(y*.9+arm*2.+uTime*.2)+.95*(s.z*s.z)+.25*sin(s.x*40.+uTime*.6);
    p=vec3(sin(th)*r,y,cos(th)*r);
  } else {                                                           // dust
    float th=s.x*6.2832+uAngle*.45+uTime*.02; float r=2.+5.5*sqrt(s.z);
    p=vec3(sin(th)*r,y,cos(th)*r);
  }
  float n1=vnoise(p*.6+uTime*.12)-.5,n2=vnoise(p*.6+9.-uTime*.1)-.5; p+=vec3(n1,n2*.6,n1*n2*2.)*1.3;
  vec4 mv=viewMatrix*vec4(p+vec3(0.,uCamY,0.),1.); float z=-mv.z;
  gl_Position=projectionMatrix*mv;
  float keep=step(fract(s.x*7.13+s.z*3.7),uDensity); vec2 sc=gl_Position.xy/gl_Position.w; keep*=1.-step(abs(sc.y-uWord),.20)*step(abs(sc.x),.86)*step(-5.,uWord);
  float layer=uFront>.5?step(z,5.6):step(5.6,z);
  float blur=smoothstep(4.6,1.2,z)+smoothstep(9.,16.,z)*.6; vSoft=blur;
  float big=pow(fract(s.x*31.7+s.y*17.3),6.);
  float ember=step(.97,fract(s.z*57.3+s.y*11.));
  float size=(.020+.030*s.z+.085*big*(1.-ember))*(1.+blur*1.5*(1.-.7*ember));
  gl_PointSize=min(size*uPx/z,64.)*keep*layer*step(.6,z);
  if(keep*layer<.5) gl_Position=vec4(2.,2.,2.,1.);
  vHot=step(.97,fract(s.z*57.3+s.y*11.)); vA=smoothstep(7.5,6.,abs(y))*(1.-.55*smoothstep(8.,15.,z));
  vTone=mix(vec3(.20,.005,.010),vec3(.86,.022,.040),fract(s.y*91.)); vTone=mix(vTone,vec3(.02,.004,.006),step(.52,fract(s.x*53.)));
}`;
const frag = /* glsl */`
precision highp float; varying float vHot,vSoft,vA; varying vec3 vTone; uniform vec2 uMouse;
void main(){
  vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float r=length(q); if(r>1.) discard;
  float z=sqrt(1.-r*r); vec3 n=vec3(q,z);
  float spec=pow(max(dot(n,normalize(vec3(.45+uMouse.x*.3,.6,.65))),0.),34.), spec2=pow(max(dot(n,normalize(vec3(-.8,.1,.3))),0.),10.);
  vec3 bead=vTone*(.02+.12*max(n.y*.5+.5,0.))+vec3(1.,.85,.83)*spec*.40+vec3(.9,.06,.08)*(spec2*.16+pow(1.-z,2.5)*.10)+vec3(.075,.060,.063)*pow(1.-z,1.6);
  vec3 hot=vec3(1.9,.07,.08)*(smoothstep(1.,0.,r)*1.2+.2);
  vec3 col=mix(bead,hot,vHot); float a=smoothstep(1.,.82,r);
  float bokeh=smoothstep(1.,.9,r)*(.35+.5*smoothstep(.55,.95,r)); float soft=clamp(vSoft,0.,1.);
  col=mix(col,vTone*.25+vec3(.02,.001,.002)+vHot*vec3(.30,.008,.012),soft); a=mix(a,bokeh*.13,soft);
  gl_FragColor=vec4(col,a*vA);
}`;
export function embers(count) {
  const g = new THREE.BufferGeometry(), seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const u = { uTime: shared.uTime, uMouse: shared.uMouse, uCamY: { value: 0 }, uAngle: { value: 0 }, uDensity: { value: 0.2 }, uPx: { value: 1000 }, uWord: { value: -9 } };
  const mk = (front) => { const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { ...u, uFront: { value: front } }, transparent: true, depthWrite: false })); m.frustumCulled = false; m.layers.set(front ? 2 : 0); m.renderOrder = front ? 20 : 5; return m; };
  return { far: mk(0), near: mk(1), u };
}
