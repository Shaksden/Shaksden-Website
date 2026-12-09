// Shared GLSL used by every material, so the whole world is lit by the same room.
export const noise = /* glsl */`
float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2  hash22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float hash31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float vnoise2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
float fbm2(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise2(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
vec3 bumpGrad(vec3 p){ const vec2 e=vec2(.35,0.); float n=vnoise(p); return vec3(vnoise(p+e.xyy),vnoise(p+e.yxy),vnoise(p+e.yyx))-n; }
`;

// The room: black, with razor-thin strip lights and red soft boxes. Everything glossy reflects this.
export const room = /* glsl */`
uniform float uTime; uniform vec2 uMouse; uniform float uFlash, uFollow, uCursorPower;   // uFollow: strip lights that track the cursor
const vec3 KEY=vec3(-.40,.56,.72);                       // one soft key light, so shapes read clearly without relying on glare
float strip(float a,float c,float w,float s){ return smoothstep(w+s,max(w-s,0.),abs(a-c)); }
vec3 room(vec3 d,float s){
  float az=atan(d.x,d.z), el=d.y;
  float tall=smoothstep(1.02,.55,abs(el+.04));
  float drift=sin(uTime*.23)*.10;
  vec3 c=vec3(0.);
  c+=vec3(1.,.92,.90)*(11.*uFollow+uFlash*12.)*strip(az,.66+uMouse.x*.35+drift,.028,s)*tall;
  c+=vec3(1.,.88,.86)*5.*strip(az,-1.75-drift,.022,s)*tall;
  c+=vec3(1.,.022,.040)*3.0*uFollow*strip(az,-.80+uMouse.x*.28,.10,s*1.4)*tall;
  c+=vec3(1.,.02,.04)*1.2*strip(az,1.55,.10,s*1.5)*tall;
  c+=vec3(.95,.014,.032)*2.6*strip(abs(az),2.5,.15,s*2.)*smoothstep(1.,.25,abs(el));
  c+=vec3(.55,.03,.045)*.8*pow(max(el+.02,0.),3.);
  c+=vec3(1.,.84,.82)*2.6*smoothstep(.80-s,.93,el)*(.55+.45*sin(az*3.));
  c+=vec3(.10,.0015,.004)*smoothstep(.05,-1.,el);
  return c;
}
`;

// What polished metal sees: a dark hangar, a bright horizon, ceiling panels, one long soft box and a thin key light.
export const hangar = /* glsl */`
vec3 hangar(vec3 d,float s){
  float az=atan(d.x,d.z), el=d.y, tall=smoothstep(1.02,.5,abs(el+.04));
  float c=.030+.11*smoothstep(-.15,.8,el);
  c+=1.15*exp(-pow((el-.20)/(.075+s*.55),2.))/(1.+s*2.2);
  c+=1.5*smoothstep(.60-s*.6,.78+s*.4,el)*(.35+.65*smoothstep(.36+s,.22-s*.5,abs(fract(az*.95+.2)-.5)));
  c+=.95*smoothstep(.44+s,.30-s*.4,abs(az+.92))*tall;
  c+=5.2*uFollow*strip(az,.62+uMouse.x*.35,.045,s)*tall/(1.+s*4.);
  c+=1.8*strip(abs(az),2.35,.16,s)*tall;
  c*=smoothstep(-.75,-.05,el)*.85+.15;
  return vec3(c)*vec3(1.,.97,.965);
}
`;

export const tone = /* glsl */`
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
`;
