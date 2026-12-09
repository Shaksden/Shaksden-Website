// Smoked-glass panels: refraction, wet-paint image smear, glitching type, hot bevelled edge.
import * as THREE from 'three';
import { noise, room } from './glsl.js';
import { shared } from './metal.js';

const vert = /* glsl */`
varying vec2 vUv; varying vec3 vN,vT,vW; varying vec2 vC;
uniform float uBend; uniform vec2 uSize;
void main(){
  vUv=uv; vec3 p=position; float k=p.x*uBend; p.z-=p.x*k*.5;
  vN=normalize(mat3(modelMatrix)*vec3(k,0.,1.)); vT=normalize(mat3(modelMatrix)*vec3(1.,0.,-k));
  vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz;
  vec4 c=projectionMatrix*viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); vC=c.xy/c.w*.5+.5;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const frag = /* glsl */`
precision highp float;
${noise}${room}
varying vec2 vUv; varying vec3 vN,vT,vW; varying vec2 vC;
uniform sampler2D uScene,uImg,uText; uniform vec2 uRes,uSize,uFit; uniform vec3 uCursor;
uniform float uAct,uRun,uSeed,uHasImg,uDim,uBack,uMaskDir,uGlow,uTone,uPic;
float sd(vec2 p){
  vec2 b=uSize*.5, q=abs(p)-b+.06; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.06;
  return max(d,(abs(p.x-p.y)-(b.x+b.y-.15*min(uSize.x,uSize.y)))*.7071);        // two opposite corners cut off by the blade
}
vec3 img(vec2 uv){ vec3 c=texture2D(uImg,(uv-.5)*uFit+.5).rgb; return c*c; }
void main(){
  vec2 p=(vUv-.5)*uSize; float d=sd(p), aa=fwidth(d);
  float shape=smoothstep(aa,-aa,d); if(shape<.003) discard;
  float edge=smoothstep(-.075,0.,d), line=smoothstep(.0055+aa,.0015,abs(d+.008));
  float around=atan(p.y/uSize.y,p.x/uSize.x)/6.2832+.5, run=exp(-pow(min(abs(around-fract(uRun)),1.-abs(around-fract(uRun)))*9.,2.));
  vec3 hot=vec3(1.,.07,.09);
  if(uBack>.5){ gl_FragColor=vec4(hot*line*(.03+.10*uAct)*uDim+vec3(.003,0.,.0003)*edge,shape*max(line,edge*.45)*uDim); return; }
  vec3 V=normalize(cameraPosition-vW); vec2 e=vec2(.012,0.);
  vec2 g=vec2(sd(p+e)-sd(p-e),sd(p+e.yx)-sd(p-e.yx))/(2.*e.x);
  vec3 N=normalize(vN+(vT*g.x+vec3(0.,1.,0.)*g.y)*edge*edge*1.5); if(dot(N,V)<0.) N=-N;
  float nv=max(dot(N,V),0.), fr=pow(1.-nv,5.), still=1.-uAct;
  vec2 su=gl_FragCoord.xy/uRes; vec3 vn=(viewMatrix*vec4(N,0.)).xyz;
  vec2 fl=vec2(fbm2(p*2.1+uSeed*9.+uTime*.05),fbm2(p*2.1+31.+uSeed*9.-uTime*.04))-.5;

  // what you see through the glass
  vec2 off=-vn.xy*.075*(.35+edge*1.6)+(vC-su)*.10+fl*(.016+.055*still);
  vec3 bg=vec3(0.); float jit=hash21(gl_FragCoord.xy+fract(uTime)*37.)*6.2832;
  for(int i=0;i<4;i++){ float a=jit+float(i)*1.5708; bg+=texture2D(uScene,su+off+vec2(cos(a),sin(a))*(.0025+.010*still)*(.5+.5*float(i)*.33)).rgb; } bg*=.25;
  bg.r=max(bg.r,texture2D(uScene,su+off*1.35).r*.9);
  vec3 col=bg*vec3(.72,.60,.61)*uTone*.78+vec3(.0040,.0003,.0006);

  // picture: dry paint when resting, sharp when it faces you
  float calm=smoothstep(.0,1.,uAct);
  if(uHasImg>.5){
    vec2 gp=vUv*vec2(26.,17.)*vec2(uSize.x/3.5,uSize.y/2.2)+fl*2.2, id=floor(gp), best=gp; float bd=9.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=id+vec2(x,y); vec2 c=o+.15+.7*hash22(o+uSeed); float dd=dot(c-gp,c-gp); if(dd<bd){bd=dd;best=c;} }
    vec2 pu=mix(vUv,(best-fl*2.2)/(vec2(26.,17.)*vec2(uSize.x/3.5,uSize.y/2.2)),still)+fl*.16*still;
    vec3 im=img(pu); float l=dot(im,vec3(.36,.48,.16)); im*=1./(1.+1.6*l); l=l/(1.+.75*l)*1.15;      // bright footage is held back so type stays readable
    vec3 duo=mix(vec3(.002,0.,.0002),vec3(.31,.006,.013),smoothstep(0.,.30,l)); duo=mix(duo,vec3(.80,.15,.15),smoothstep(.30,.95,l));
    vec3 pic=mix(duo,im*vec3(1.35,.42,.27),(.28+.30*(uPic-1.))*calm)*mix(.16,.62*uPic,calm);
    float m=smoothstep(.02,.62,mix(vUv.x,1.-vUv.x,step(uMaskDir,-.5))+(fl.x+fl.y)*.55+.18*calm); if(abs(uMaskDir)<.5) m=.85;
    col=mix(col,pic,m*mix(.55,min(.86+.12*(uPic-1.),.98),calm));
  }
  // darken behind type
  float ta=texture2D(uText,vUv).a; float shade=texture2D(uText,vUv,6.2).a;
  col*=1.-clamp(shade*3.4,0.,.90)*mix(.5,1.,calm);

  // type: sliced and split at rest, locks together when active
  float row=floor(vUv.y*54.), k=hash11(row+uSeed*91.+floor(uTime*7.)*(.5+still)); float shift=(k-.5)*.16*still*step(.45,k);
  vec4 T=texture2D(uText,vUv+vec2(shift,0.)); float G1=texture2D(uText,vUv+vec2(shift+.014*still,0.)).a, G2=texture2D(uText,vUv+vec2(shift-.026*still,0.)).a;
  float ink=mix(.30,1.,calm);
  col+=hot*(G1+G2)*.16*still; col=mix(col,pow(T.rgb/max(T.a,.001),vec3(2.2))*mix(.6,1.22,calm),T.a*ink);

  // gloss
  vec3 R=reflect(-V,N); col+=.35*min(room(R,.10),vec3(6.))*(.007+.10*fr)*(.6+1.6*edge);
  float sweep=dot(p,normalize(vec2(1.,.42)))-uMouse.x*1.3-dot(vN,vec3(1.,0.,0.))*4.2; col+=.35*vec3(1.,.72,.70)*(smoothstep(.30,.27,abs(sweep-.35))*.020+smoothstep(.045,.03,abs(sweep+.16))*.034);
  vec3 Lc=uCursor-vW; float lc=dot(Lc,Lc); col+=uCursorPower*hot*.05/(1.+lc*2.4)*(.4+edge*4.);
  col*=1.-.55*edge*(1.-line);
  col+=hot*line*(.04+.38*calm+uGlow*.7)+vec3(3.,.55,.6)*line*run*smoothstep(0.,.2,uAct)*step(.001,uRun);
  col+=hot*edge*edge*.020*calm;
  // lock-on: brackets close in on the panel, then a scan line runs down it
  vec2 bq=abs(p), bb=uSize*.5-mix(.42,.085,smoothstep(0.,.85,calm));
  float bx=smoothstep(.0085,.003,abs(bq.x-bb.x))*step(bb.y-.26,bq.y)*step(bq.y,bb.y+.006), by=smoothstep(.0085,.003,abs(bq.y-bb.y))*step(bb.x-.26,bq.x)*step(bq.x,bb.x+.006);
  col+=vec3(1.,.80,.80)*max(bx,by)*step(0.,p.x*p.y)*smoothstep(.02,.5,calm)*.85;
  float sy=1.12-uRun*1.35; col+=hot*(smoothstep(.012,0.,abs(vUv.y-sy))*1.3+smoothstep(.20,0.,vUv.y-sy)*step(sy,vUv.y)*.10)*step(.001,uRun);
  col+=(hash21(gl_FragCoord.xy+uTime)-.5)*.022*(.4+col);
  gl_FragColor=vec4(col*uDim,shape*mix(.90,.97,calm));
}`;

let blank;
export function glass(o) {
  blank ??= new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
  const u = {
    ...shared, uScene: o.scene, uImg: { value: o.img ?? blank }, uText: { value: o.text ?? blank }, uSize: { value: new THREE.Vector2(o.w, o.h) },
    uFit: { value: o.fit ?? new THREE.Vector2(1, 1) }, uBend: { value: o.bend ?? 0.16 }, uAct: { value: 0 }, uRun: { value: 0 }, uSeed: { value: Math.random() },
    uHasImg: { value: o.img ? 1 : 0 }, uDim: { value: 1 }, uBack: { value: 0 }, uMaskDir: { value: o.mask ?? 0 }, uGlow: { value: 0 }, uTone: { value: o.tone ?? 1 }, uPic: { value: o.pic ?? 1 },
  };
  const make = (uniforms) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const g = new THREE.PlaneGeometry(o.w, o.h, 24, 1);
  const front = new THREE.Mesh(g, make(u)), back = new THREE.Mesh(g, make({ ...u, uBack: { value: 1 } }));
  back.position.z = -0.11; front.renderOrder = 1; front.layers.set(1); back.layers.set(1);
  const group = new THREE.Group(); group.add(back, front);
  return { group, front, u };
}
