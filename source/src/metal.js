// Dark steel: every hard surface in the world. It has no colour of its own to speak of; it shows you the room
// it stands in (glsl.js: hangar + red lights), and red energy runs through it.
import * as THREE from 'three';
import { noise, room, hangar } from './glsl.js';

const vert = /* glsl */`
attribute vec4 aAo;                       // x occlusion, y glow, z speaker-cone weight
varying vec3 vN, vW, vO; varying vec4 vAE; varying float vSeed, vDepth;
uniform float uKick, uSway, uTime;
void main(){
  vec3 p=position; vO=p; vAE=aAo; vSeed=0.;
  p.z+=aAo.z*uKick*.07;
  p.xz+=uSway*vec2(sin(uTime*.7+p.y*1.3),cos(uTime*.6+p.y*1.1));
  mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
    m=modelMatrix*instanceMatrix; vSeed=fract(dot(instanceMatrix[3].xyz,vec3(1.3,.731,.37)));
  #endif
  vec4 w=m*vec4(p,1.);
  vN=mat3(m)*normal; vW=w.xyz;
  vec4 mv=viewMatrix*w; vDepth=-mv.z; gl_Position=projectionMatrix*mv;
}`;

const frag = /* glsl */`
precision highp float;
${noise}${room}${hangar}
varying vec3 vN, vW, vO; varying vec4 vAE; varying float vSeed, vDepth;
uniform vec3 uF0, uEmissive, uCursor;
uniform float uRedLight, uRed, uBump, uBumpScale, uGain, uVein, uCharge, uFogY, uFogRange, uFogNear, uFogFar;
#ifdef SWORD
uniform sampler2D uMap; uniform vec4 uRect; uniform mat3 uNormalM;
#endif
vec3 steel(vec3 c){ return mix(vec3(dot(c,vec3(.20,.34,.30)))*vec3(1.,.95,.95),c,uRed); }
void main(){
  vec3 N; float ao=vAE.x*vAE.x, face=1., px=99.;
  #ifdef SWORD
    vec3 t=texture2D(uMap,(vO.xy-uRect.xy)/uRect.zw).rgb; vec2 nx=t.rg*2.-1.;        // rg = surface angle, b = distance to the cutting edge
    N=normalize(uNormalM*vec3(nx,sqrt(max(1.-dot(nx,nx),.03))*(vO.z<0.?-1.:1.)));
    px=t.b*24.; face=mix(1.08,.80,smoothstep(1.,13.,px)); ao=1.;
  #else
    N=normalize(vN); if(!gl_FrontFacing) N=-N;
  #endif
  vec3 V=normalize(cameraPosition-vW);

  // surface: a little uneven, a little hand-finished
  vec3 bump=vec3(0.); if(uBump>0.){ vec3 bp=vO*uBumpScale+vSeed*17.; bump=(bumpGrad(bp)+.5*bumpGrad(bp*2.7))*uBump*.3+(bumpGrad(vO*11.+vSeed*5.)+.4*bumpGrad(vO*25.))*uBump*1.2; }
  vec3 Nm=normalize(N+bump); float rough=.05+clamp(length(fwidth(Nm))*.45,0.,.35);

  // reflection
  vec3 R=reflect(-V,Nm);
  #ifdef SWORD
    R=normalize(R+vec3(vO.x*.20,vO.y*.155+.05*sin(vO.y*2.1),0.));                    // light changes along the blade
  #endif
  vec3 env=min(hangar(R,rough),vec3(2.6)); env=mix(env,env*env*1.25,.35)+steel(room(R,rough+.08))*uRedLight;
  float nv=clamp(dot(Nm,V),0.,1.), fr=pow(1.-nv,5.), kd=max(dot(N,KEY),0.);
  vec3 col=env*(uF0*(1.+fr*.6)+.03*fr)*face+uF0*(.018+.05*kd*kd*kd);

  // the cursor is a real red light
  vec3 L=uCursor-vW; float l=length(L); L/=l;
  col+=uCursorPower*vec3(1.,.09,.10)/(1.+l*l*1.1)*(max(dot(Nm,L),0.)*(uF0*1.6+.02)+pow(max(dot(Nm,normalize(L+V)),0.),90.)*4.);
  col*=ao;

  // energy: veins that smoulder, and flare as a pulse travels through
  if(uVein>0.){
    #ifdef SWORD
      float rn=abs(vnoise(vec3(vO.xy*vec2(5.5,4.2),2.7))-.5)+.35*abs(vnoise(vec3(vO.xy*13.,7.))-.5);
      float vein=smoothstep(.075,.0,rn)*smoothstep(3.2,6.5,px)+.55*exp(-pow((px-4.2)*2.4,2.));
      float wave=exp(-pow((vO.y-(fract(uTime*.21)*8.4-4.2))*1.25,2.)), razor=1.-smoothstep(0.,max(1.,fwidth(px)*1.7),px);
      col+=vec3(1.,.035,.075)*(vein*(.030+1.05*wave+1.4*uCharge)+razor*(.15+.70*wave+uCharge))*uVein;
    #else
      float rn=abs(vnoise(vO*4.3+vSeed*11.)-.5)+.35*abs(vnoise(vO*10.+vSeed*7.)-.5);
      float wave=pow(.5+.5*sin(vW.y*.95+uTime*1.5),10.);
      col+=vec3(1.,.030,.060)*smoothstep(.070,.0,rn)*(.10+1.05*wave)*uVein*(.35+.65*ao);
    #endif
  }
  col=mix(col,vec3(0.),vAE.y*.6)+uEmissive*vAE.y;

  float fy=smoothstep(uFogRange,uFogRange*.35,abs(vW.y-uFogY)), fz=smoothstep(uFogFar,uFogNear,vDepth);
  gl_FragColor=vec4(mix(vec3(.006,.0004,.0008),col*uGain,fy*fz),1.);
}`;

// Uniforms every material shares.
export const shared = {
  uTime: { value: 0 }, uMouse: { value: new THREE.Vector2() }, uFlash: { value: 0 }, uFollow: { value: 1 }, uCursorPower: { value: 0.6 }, uKick: { value: 0 },
  uCursor: { value: new THREE.Vector3(0, 0, 4) }, uFogY: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
};

export function metal(o = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, defines: o.map ? { SWORD: 1 } : {},
    uniforms: {
      ...shared,
      uF0: { value: new THREE.Vector3(...(o.f0 ?? [0.07, 0.044, 0.047])) }, uEmissive: { value: new THREE.Vector3(...(o.emissive ?? [0, 0, 0])) },
      uRedLight: { value: o.redLight ?? 0.5 }, uRed: { value: o.red ?? 0.5 }, uBump: { value: o.bump ?? 0 }, uBumpScale: { value: o.bumpScale ?? 8 },
      uGain: { value: 1 }, uSway: { value: o.sway ?? 0 }, uVein: { value: o.vein ?? 0 }, uCharge: { value: 0 },
      uFogRange: { value: o.fogRange ?? 60 }, uFogNear: { value: o.fogNear ?? 9 }, uFogFar: { value: o.fogFar ?? 22 },
      uMap: { value: o.map ?? null }, uRect: { value: o.rect ?? new THREE.Vector4(0, 0, 1, 1) }, uNormalM: { value: new THREE.Matrix3() },
    },
  });
}

// Plain geometries need the same per-vertex data as the sculpted ones.
export function withAo(g, fn) {
  const n = g.attributes.position.count, a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const v = fn ? fn(i, g) : [1, 0, 0]; a[i * 4] = v[0]; a[i * 4 + 1] = v[1]; a[i * 4 + 2] = v[2]; }
  g.setAttribute('aAo', new THREE.BufferAttribute(a, 4));
  return g;
}
