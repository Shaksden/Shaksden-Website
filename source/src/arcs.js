// Lightning that jumps between the points of the sword. At most two strikes a second, so it never strobes.
import * as THREE from 'three';
import { noise } from './glsl.js';
import { shared } from './metal.js';

export function arcs() {
  const u = { uTime: shared.uTime, uOn: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 6.4), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`precision highp float; varying vec2 vP; uniform float uTime,uOn; ${noise}
    float bolt(vec2 a,vec2 b,float seed,float amp){
      vec2 d=b-a; float L=length(d); d/=L; vec2 n=vec2(-d.y,d.x); float t=dot(vP-a,d)/L; if(t<-.02||t>1.02) return 0.;
      float jig=floor(uTime*20.)*3.7+seed, o=(vnoise(vec3(t*6.,jig,seed))-.5)*1.1+(vnoise(vec3(t*17.,jig,seed+9.))-.5)*.5+(vnoise(vec3(t*44.,jig,seed+4.))-.5)*.2;
      float x=abs(dot(vP-a,n)-o*amp*sin(clamp(t,0.,1.)*3.1416)); return .010/(x+.006)*smoothstep(.22,.0,x);
    }
    float fire(float period,float phase,float len){ float k=uTime/period+phase, f=fract(k); return step(f,len/period)*(1.-f*period/len)*step(.35,hash11(floor(k)+phase*17.)); }
    void main(){
      float g=0.;
      g+=bolt(vec2(0.,.52),vec2(-.735,1.19),1.,.26)*fire(2.3,.0,.26); g+=bolt(vec2(0.,.52),vec2(.765,1.19),2.,.26)*fire(2.3,.0,.26);
      g+=bolt(vec2(-.345,2.16),vec2(.36,2.16),3.,.30)*fire(3.1,.42,.22);
      g+=bolt(vec2(-.735,1.19),vec2(-2.02,-.62),4.,.34)*fire(4.3,.2,.30); g+=bolt(vec2(.765,1.19),vec2(2.03,-.63),5.,.34)*fire(4.3,.7,.30);
      float core=exp(-dot(vP-vec2(0.,.52),vP-vec2(0.,.52))*26.)*(.10+.10*sin(uTime*2.3));
      gl_FragColor=vec4((vec3(1.,.16,.20)*g*1.1+vec3(1.,.02,.05)*core)*uOn,1.);
    }`,
  }));
  mesh.position.z = 0.16; mesh.layers.set(2); mesh.renderOrder = 15;
  return { mesh, u };
}
