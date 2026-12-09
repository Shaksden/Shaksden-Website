// Render pipeline: world -> refraction copy -> glass -> bloom -> lens / grade / slash -> screen.
import * as THREE from 'three';
import { noise, tone } from './glsl.js';

const vs = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const pass = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });

export class Post {
  constructor(renderer, shared) {
    this.r = renderer; this.shared = shared;
    const rt = (o) => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.main = rt({ depthBuffer: true }); this.refr = rt(); this.levels = Array.from({ length: 5 }, () => rt());
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const px = { value: new THREE.Vector2() }, t = { value: null };
    this.mCopy = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c=texture2D(t,vUv+px*vec2(.5,.5)).rgb+texture2D(t,vUv+px*vec2(-.5,.5)).rgb+texture2D(t,vUv+px*vec2(.5,-.5)).rgb+texture2D(t,vUv-px*.5).rgb; gl_FragColor=vec4(c*.25,1.); }`, { t, px });
    this.mBright = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(14.)); float l=max(c.r,max(c.g,c.b)); return c*smoothstep(.8,2.6,l)/(1.+l*.06); }
      void main(){ gl_FragColor=vec4((s(vec2(1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.)))*.25,1.); }`, { t, px });
    this.mDown = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px*vec2(1.,-1.)).rgb; gl_FragColor=vec4(c/8.,1.); }`, { t, px });
    this.mUp = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c=texture2D(t,vUv+vec2(px.x*2.,0.)).rgb+texture2D(t,vUv-vec2(px.x*2.,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y*2.)).rgb+texture2D(t,vUv-vec2(0.,px.y*2.)).rgb;
      c+=2.*(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px*vec2(1.,-1.)).rgb); gl_FragColor=vec4(c/12.,1.); }`, { t, px }, { blending: THREE.AdditiveBlending, transparent: true });
    this.u = {
      tMain: { value: this.main.texture }, tBloom: { value: this.levels[0].texture }, uTime: shared.uTime, uMouse: shared.uMouse,
      uPx: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uVel: { value: 0 }, uFade: { value: 0 }, uLine: { value: 0 }, uSplit: { value: 0 }, uGlitch: { value: 0 }, uSink: { value: 0 }, uRedGain: { value: 1 }, uWash: { value: 1 },
    };
    this.mOut = pass(/* glsl */`
      precision highp float; varying vec2 vUv;
      uniform sampler2D tMain,tBloom; uniform vec2 uPx,uMouse; uniform float uTime,uAspect,uVel,uFade,uLine,uSplit,uGlitch,uSink,uWash,uRedGain;
      ${noise}${tone}
      float lum(vec3 c){ return dot(c/(1.+c),vec3(.35,.5,.15)); }
      vec3 fxaa(vec2 uv){
        vec3 m=texture2D(tMain,uv).rgb; float a=lum(texture2D(tMain,uv+uPx*vec2(-1.,-1.)).rgb),b=lum(texture2D(tMain,uv+uPx*vec2(1.,-1.)).rgb),c=lum(texture2D(tMain,uv+uPx*vec2(-1.,1.)).rgb),d=lum(texture2D(tMain,uv+uPx).rgb),e=lum(m);
        float mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));
        vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max((a+b+c+d)*.03,.008)),-6.,6.)*uPx;
        vec3 A=.5*(texture2D(tMain,uv-dir*.1667).rgb+texture2D(tMain,uv+dir*.1667).rgb), B=A*.5+.25*(texture2D(tMain,uv-dir*.5).rgb+texture2D(tMain,uv+dir*.5).rgb);
        float l=lum(B); return (l<mn||l>mx)?A:B;
      }
      void main(){
        // the slash: cut the whole picture along a diagonal and pull the halves apart
        vec2 q=(vUv-.5)*vec2(uAspect,1.), n=normalize(vec2(.36,1.)), tg=vec2(n.y,-n.x);
        float s=dot(q,n), side=s>0.?1.:-1.;
        vec2 p=q-side*(n+tg*.45)*uSplit; float gap=dot(p,n)*side;
        if(gap<0.){ float g=(exp(gap*70.)*.9+exp(gap*18.)*.25)*smoothstep(1.2,.1,uSplit); gl_FragColor=vec4(vec3(1.,.07,.10)*g,g*.8); return; }
        vec2 uv=p/vec2(uAspect,1.)+.5;
        // lens
        vec2 c=uv-.5; float r2=dot(c,c);
        uv=.5+c*(1.-.035*r2+abs(uVel)*.10*r2);
        float row=floor(uv.y*46.), gl=step(.86-.25*uGlitch,hash11(row+floor(uTime*18.)*7.))*uGlitch; uv.x+=(hash11(row*3.1+floor(uTime*18.))-.5)*.09*gl;
        uv.x+=sin(uv.y*26.+uTime*3.)*.010*uSink; uv.y+=sin(uv.x*18.+uTime*2.)*.010*uSink;
        vec2 ca=c*(.0022+abs(uVel)*.030+uGlitch*.02)+vec2(uGlitch*.006,0.);
        vec3 col=fxaa(uv);
        vec3 soft=(texture2D(tMain,uv+vec2(uPx.x,0.)).rgb+texture2D(tMain,uv-vec2(uPx.x,0.)).rgb+texture2D(tMain,uv+vec2(0.,uPx.y)).rgb+texture2D(tMain,uv-vec2(0.,uPx.y)).rgb)*.25;
        col=max(col+clamp(col-soft,-.25,.25)*.60,0.);                                        // sharpen
        float ghost=max(texture2D(tMain,uv+ca).r,texture2D(tMain,uv-ca*1.4).r*.85);
        col.r=max(col.r,min(ghost,4.)*(.30+.5*smoothstep(.03,.3,r2)+.4*clamp(abs(uVel)+uGlitch,0.,1.)));                                                  // only ever splits into red
        col+=texture2D(tBloom,uv).rgb*vec3(.20,.10,.10);
        // two red lights drifting in opposite corners, over everything
        vec2 a=vUv*vec2(uAspect,1.); float gr=hash21(gl_FragCoord.xy+fract(uTime)*91.);
        float w1=exp(-length(a-vec2(-.05+.10*sin(uTime*.11),-.02+.06*cos(uTime*.13)))*2.1), w2=exp(-length(a-vec2(uAspect+.02,1.02+.05*sin(uTime*.17)))*2.6);
        col+=(vec3(.018,.0002,.001)*w1+vec3(.009,.0001,.0005)*w2)*(.75+.5*gr)*uWash;
        col*=1.-smoothstep(.35,1.05,length(c*vec2(1.05,1.18))*1.15)*.86;
        // slash line
        float along=dot(q,tg)/uAspect+.5, ln=smoothstep(.0035,0.,abs(s))*step(along,uLine)*step(uLine-.75,along);
        col+=vec3(8.,1.1,1.2)*ln*step(.001,uLine)*(1.-smoothstep(0.,.25,uSplit));
        col+=vec3(5.,.2,.25)*smoothstep(.012,0.,gap)*smoothstep(0.,.02,uSplit)*(1.-smoothstep(.3,.9,uSplit));
        float hotR=max(col.r-.42,0.); col.gb+=hotR*hotR*vec2(.044,.058)/(1.+hotR*.35); col=aces(col*1.02); col=pow(col,vec3(1./2.2)); col=mix(col,col*col*(3.-2.*col),.55);
        float base=max(col.g,col.b), red=max(col.r-base,0.); col.r=base+red*uRedGain*(.78+.30*smoothstep(.10,.75,red));   // red is an accent, not a flood
        col+=(gr-.5)*.042;
        col*=1.-uFade;
        gl_FragColor=vec4(max(col,0.),1.);
      }`, this.u, { transparent: true, blending: THREE.NoBlending });
  }
  resize(w, h, dpr) {
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    this.main.setSize(W, H); this.refr.setSize(W >> 1, H >> 1);
    this.levels.forEach((l, i) => l.setSize(Math.max(W >> (i + 1), 2), Math.max(H >> (i + 1), 2)));
    this.u.uPx.value.set(1 / W, 1 / H); this.u.uAspect.value = w / h; this.shared.uRes.value.set(W, H);
  }
  blit(mat, src, dst, sx = 1) {
    if (src) { mat.uniforms.t.value = src.texture; mat.uniforms.px.value.set(sx / src.width, sx / src.height); }
    this.quad.material = mat; this.r.setRenderTarget(dst); this.r.render(this.scene, this.cam);
  }
  render(scene, camera) {
    const r = this.r; r.autoClear = false;
    r.setRenderTarget(this.main); r.setClearColor(0x000000, 1); r.clear();
    camera.layers.set(0); r.render(scene, camera);
    this.blit(this.mCopy, this.main, this.refr);
    r.setRenderTarget(this.main); camera.layers.set(1); r.render(scene, camera); camera.layers.set(2); r.render(scene, camera);
    this.blit(this.mBright, this.main, this.levels[0]);
    for (let i = 1; i < 5; i++) this.blit(this.mDown, this.levels[i - 1], this.levels[i]);
    for (let i = 4; i > 0; i--) this.blit(this.mUp, this.levels[i], this.levels[i - 1], 0.5);
    this.blit(this.mOut, null, null);
    camera.layers.enableAll();
  }
}
