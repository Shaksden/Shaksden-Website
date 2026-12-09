// The whole 3D world and how it responds to scroll position S (measured in stops).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { geometry, texture, blobURL, streamed } from './assets.js';
import { metal, shared, withAo } from './metal.js';
import { arcs } from './arcs.js';
import { glass } from './glass.js';
import { panelType } from './type.js';
import { embers } from './embers.js';
import { noise, room, hangar } from './glsl.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, { lerp, clamp, smoothstep: ss0 } = THREE.MathUtils;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const PITCH = 0.93, CROWN = -2.42, SWORD_RECT = new THREE.Vector4(-2.225, -2.92, 4.45, 5.84);
const pad2 = (n) => String(n).padStart(2, '0');

const SIZES = {
  wide: { event: [3.5, 2.2, 2.5, 1.25, 2.35], resident: [1.72, 2.5, 2.8, 0.66, 0.16], set: [3.3, 1.75, 2.5, 1.2, 2.1], footage: [3.9, 2.2, 2.55, 1.3, 2.45], apparel: [2.15, 2.6, 2.75, 0.85, 0.2] },
  tall: { event: [2.15, 2.95, 2.5, 1.2, 3.1], resident: [1.95, 2.9, 2.7, 0.78, 0.2], set: [2.15, 2.1, 2.5, 1.2, 2.5], footage: [2.2, 1.75, 2.5, 1.2, 2.2], apparel: [2.1, 2.8, 2.7, 0.85, 0.2] },
};

export class World {
  constructor(post, content, q) {
    this.post = post; this.c = content; this.q = q;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    this.ray = new THREE.Raycaster(); this.ray.layers.set(1);
    this.panels = []; this.videos = {}; this.hover = null; this.S = 0; this.pulse = 0;
    this.makeBackdrop(); this.makeSword(); this.makeSpine(); this.makeEmbers();
  }

  /* ---------- video ---------- */
  video(id) {
    if (this.videos[id]) return this.videos[id];
    const el = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: streamed(id) ? 'none' : 'auto', src: blobURL(id) });
    el.setAttribute('muted', ''); el.setAttribute('playsinline', '');
    const tex = new THREE.VideoTexture(el); tex.colorSpace = THREE.NoColorSpace;
    return (this.videos[id] = { el, tex, want: false });
  }

  /* ---------- background: smoke, lasers, ghost footage; and the headline, in front of everything ---------- */
  makeBackdrop() {
    this.inkCanvas = document.createElement('canvas'); this.inkCanvas.width = this.inkCanvas.height = 2;
    this.ink = new THREE.CanvasTexture(this.inkCanvas); this.ink.colorSpace = THREE.NoColorSpace; this.ink.generateMipmaps = false; this.ink.minFilter = THREE.LinearFilter;
    const ghost = this.video('foot1');
    this.bg = {
      ...shared, uCamY: { value: 0 }, uAspect: { value: 1 }, uGhost: { value: 0 }, uHalo: { value: 1 }, uSmoke: { value: 1 }, uLaser: { value: 1 }, uVid: { value: ghost.tex },
    };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.bg, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; ${noise}
      uniform float uTime,uCamY,uAspect,uGhost,uSmoke,uLaser,uHalo; uniform vec2 uMouse; uniform sampler2D uVid;
      void main(){
        vec2 a=(vUv-.5)*vec2(uAspect,1.); vec2 d=a+uMouse*vec2(-.012,.012)+vec2(0.,uCamY*.10);
        float s=fbm2(d*1.5+vec2(uTime*.018,uTime*.012)); s*=.55+.9*fbm2(d*3.2+s*1.4-uTime*.02);
        vec3 col=vec3(.0006,.00004,.0001);
        col+=vec3(.015,.0001,.0007)*pow(s,2.6)*uSmoke*(.35+.65*smoothstep(1.1,.1,length(a-vec2(.1,.05))));
        float back=exp(-dot(a-vec2(0.,.06),a-vec2(0.,.06))*5.); col+=vec3(.0060,.0001,.0003)*back*(.2+s*1.3)*uSmoke;
        vec2 hv=(a-vec2(0.,.14))*vec2(2.5,2.15); col+=vec3(.014,.0001,.0011)*exp(-dot(hv,hv))*(.55+.8*s)*uHalo;      // dim glow behind the logo
        for(int i=0;i<6;i++){ float f=float(i); vec2 o=vec2((mod(f,2.)*2.-1.)*(uAspect*.5+.12),.62-.05*f);
          float th=-1.57+(mod(f,2.)*2.-1.)*-(.55+.16*f+.16*sin(uTime*(.16+.03*f)+f*1.7)); vec2 u=vec2(cos(th),sin(th)); vec2 w=a-o;
          float dist=abs(w.x*u.y-w.y*u.x); col+=vec3(1.,.015,.04)*(.000125/(dist+.0006))*smoothstep(.22,.75,s+.22)*uLaser*step(0.,dot(w,u)); }
        if(uGhost>.002){ vec2 v=a/vec2(1.24,.78)+.5; float m=smoothstep(0.,.28,v.x)*smoothstep(1.,.72,v.x)*smoothstep(0.,.3,v.y)*smoothstep(1.,.7,v.y)*smoothstep(.15,.6,s+.25);
          float l=dot(texture2D(uVid,v).rgb,vec3(.4,.45,.15)); l=l*l; col+=mix(vec3(.30,.004,.012),vec3(.9,.34,.32),smoothstep(.1,.8,l))*l*m*uGhost; }
        gl_FragColor=vec4(col,1.);
      }`,
    }));
    m.frustumCulled = false; m.renderOrder = -10; this.scene.add(m);
    // headline canvas: red = letter coverage, blue = white letters (0 for red ones), green = soft dark halo
    this.inkU = { uInk: { value: this.ink }, uMix: { value: 0 } };
    this.headline = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.inkU, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform sampler2D uInk; uniform float uMix; void main(){ vec3 k=texture2D(uInk,vUv).rgb; float a=max(k.r,smoothstep(0.,1.,k.g)*.82)*uMix; if(a<.003) discard; gl_FragColor=vec4(vec3(1.10,k.b,k.b)*k.r,a); }',
    }));
    this.headline.frustumCulled = false; this.headline.layers.set(2); this.headline.renderOrder = 60; this.scene.add(this.headline);
  }

  /* ---------- sword + forged wordmark ---------- */
  makeSword() {
    this.swordGeo = geometry('sword'); this.swordTex = texture('sword_nl');
    const mat = () => metal({ map: this.swordTex, rect: SWORD_RECT, f0: [0.122, 0.0235, 0.0285], redLight: 0.55, red: 1, vein: 1 });
    const bind = (mesh) => { mesh.onBeforeRender = () => { const e = mesh.matrixWorld, s = e.getMaxScaleOnAxis(); mesh.material.uniforms.uNormalM.value.setFromMatrix4(e).multiplyScalar(1 / s); mesh.material.uniformsNeedUpdate = true; }; return mesh; };
    this.swordMat = mat; this.bindSword = bind;
    this.sword = bind(new THREE.Mesh(this.swordGeo, mat())); this.scene.add(this.sword);

    this.arcs = arcs(); this.sword.add(this.arcs.mesh);

    const wt = texture('wordmark'); this.wordU = { ...shared, uTex: { value: wt }, uOn: { value: 1 } };
    this.word = new THREE.Mesh(new THREE.PlaneGeometry(1, 272 / 2048), new THREE.ShaderMaterial({
      uniforms: this.wordU, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; varying vec3 vW; ${noise}${room}${hangar} uniform sampler2D uTex; uniform float uOn; uniform vec3 uCursor;
      void main(){ vec3 t=texture2D(uTex,vUv).rgb; if(t.b<.02||uOn<.01) discard; vec2 n=t.rg*2.-1.; vec3 N=normalize(vec3(n,sqrt(max(1.-dot(n,n),.04))));
        vec3 V=normalize(cameraPosition-vW);
        float den=step(.629,vUv.x); vec3 tint=mix(vec3(.80,.775,.775),vec3(.66,.0060,.052),den);        // bone-white steel | blood-red steel
        vec3 R=normalize(reflect(-V,N)+vec3(vW.x*.045,(vUv.y-.46)*1.25,0.)), env=min(hangar(R,.16),vec3(1.5)); env=mix(env,env*env*1.1,.18); float kd=max(dot(N,KEY),0.);
        vec3 col=tint*(.075+.28*kd*kd)+env*tint*mix(.50,.42,den); vec3 L=uCursor-vW; float l=dot(L,L); col+=uCursorPower*vec3(1.,.08,.10)*(max(dot(N,normalize(L)),0.)*tint*1.6)/(1.+l*.35);
        gl_FragColor=vec4(col*mix(1.16,.84,smoothstep(.80,.97,N.z)),t.b*uOn); }`,
    }));
    this.word.renderOrder = -5; this.scene.add(this.word);
  }

  /* ---------- the spine ---------- */
  makeSpine() {
    this.column = new THREE.Group(); this.scene.add(this.column);
    this.spineMat = metal({ f0: [0.078, 0.042, 0.046], redLight: 0.6, red: 0.55, vein: 0.9, bump: 0.05, bumpScale: 8, fogRange: 6.6 });
    this.spine = new THREE.InstancedMesh(geometry('vert'), this.spineMat, 18); this.spine.frustumCulled = false; this.column.add(this.spine);
    // glowing cord inside, seen between the bones
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 400, 12, 1, true), new THREE.ShaderMaterial({ uniforms: (this.cordU = { ...shared, uEnd: { value: -999 } }), vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vW; uniform float uTime,uFogY,uKick,uEnd; void main(){ if(vW.y<uEnd) discard; float p=pow(.5+.5*sin(vW.y*2.2+uTime*2.4),6.); gl_FragColor=vec4(vec3(.8,.02,.03)*(.08+.9*p+.4*uKick)*smoothstep(6.,2.,abs(vW.y-uFogY)),1.); }` }));
    cord.position.y = CROWN - 200; this.column.add(cord);
    // cables wound through the bones
    const chrome = metal({ f0: [0.036, 0.030, 0.032], redLight: 0.16, red: 0.35, fogRange: 6.6 }); this.chrome = chrome;
    const P = (this.cableP = 3.4), geos = [];
    for (const [ph, r, rad] of [[0.2, 0.86, 0.052], [2.4, 0.94, 0.036], [4.3, 0.80, 0.044]]) {
      const pts = []; for (let i = 0; i <= 160; i++) { const y = -P * 2.5 + (P * 5 * i) / 160, a = ph + (y / P) * TAU; const rr = r + 0.07 * Math.sin((y / P) * TAU * 2 + ph); pts.push(new V3(Math.sin(a) * rr, y, Math.cos(a) * rr)); }
      geos.push(withAo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, rad, 8)));
    }
    this.cables = new THREE.Mesh(mergeGeometries(geos), chrome); this.cables.frustumCulled = false; this.column.add(this.cables);
    // the two cables that cross under the sword
    const hg = []; for (const s of [-1, 1]) for (const [rad, pts] of [
      [0.050, [[5.2, 6.4, -2.0], [3.6, 4.2, -1.4], [2.2, 2.6, -0.8], [1.25, 1.25, -0.42], [0.62, 0.15, 0.16], [0.0, -0.62, 0.30], [-0.40, -1.35, 0.30], [-0.34, -2.1, 0.46], [-0.2, -2.9, 0.62]]],
      [0.030, [[11.0, 5.0, -2.4], [5.4, 1.9, -1.6], [3.0, 0.35, -0.9], [1.7, -0.75, -0.15], [0.86, -1.55, 0.30], [0.50, -2.2, 0.56], [0.34, -3.0, 0.5]]],
      [0.038, [[1.8, 6.4, -1.2], [1.5, 4.4, -1.0], [1.12, 2.6, -0.66], [0.70, 0.9, -0.36], [0.20, -0.35, -0.30], [0.42, -1.5, -0.26], [0.62, -2.6, -0.2]]],
    ]) hg.push(withAo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new V3(x * s + (s > 0 ? 0.06 : 0), y + (s > 0 ? 0.08 : 0), s > 0 && x < 0.3 ? z + 0.07 : z))), 160, rad, 9)));
    this.heroCables = new THREE.Mesh(mergeGeometries(hg), metal({ f0: [0.034, 0.028, 0.030], redLight: 0.14, red: 0.35, sway: 0.02 })); this.heroCables.frustumCulled = false; this.scene.add(this.heroCables);
  }

  makeEmbers() { this.embers = embers(this.q.embers); this.scene.add(this.embers.far, this.embers.near); }

  /* ---------- panels: rebuilt when the screen flips between wide and tall ---------- */
  layout(tall) {
    if (this.tall === tall) return; this.tall = tall;
    for (const p of this.panels) { this.scene.remove(p.group); p.text.dispose(); p.front.geometry.dispose(); }
    for (const o of this.rings ?? []) this.scene.remove(o);
    this.panels = []; this.rings = [];
    const c = this.c, T = SIZES[tall ? 'tall' : 'wide'], items = [], soon = 'Coming soon';
    c.events.forEach((e, i) => items.push({ kind: 'event', i, n: c.events.length, vid: ['foot1', 'foot3', 'foot2', 'foot1'][i % 4], data: e, type: { kicker: 'Operations', title: e.name, sub: e.lineup, meta: `${e.venue} / ${e.area}`, tags: e.tags, big: e.day, bigSub: e.month, cta: e.tickets ? 'Tickets' : 'Notify me', titleSize: tall ? 15 : 17 } }));
    c.residents.forEach((e, i) => items.push({ kind: 'resident', i, n: c.residents.length, data: e, type: { kicker: `Unit ${pad2(i + 1)}`, low: true, title: e.name, sub: e.genre, titleSize: 17, titleMax: 18 } }));
    c.sets.forEach((e, i) => items.push({ kind: 'set', i, n: c.sets.length, data: e, type: { kicker: 'Recorded sets', title: e.title.replace('// ', '//\u00a0'), sub: e.by, meta: e.link ? '' : soon, wave: i + 3, titleSize: 12, titleMax: 26 } }));
    c.footage.forEach((e, i) => items.push({ kind: 'footage', i, n: c.footage.length, vid: e.video, data: e, type: { kicker: 'From the floor', title: e.title, cta: 'Play', titleSize: 9.5, titleMax: 11 } }));
    c.apparel.forEach((e, i) => items.push({ kind: 'apparel', i, n: c.apparel.length, data: e, type: { kicker: e.tag || 'Apparel', title: e.name, price: e.price, cta: e.link ? 'Acquire' : soon, titleSize: 11, titleMax: 14 } }));

    const maskGeo = {}; let y = -8.2, a = 0.9, prev = null;
    this.stops = [{ id: 'home', y: 0, a: 0 }, { id: 'manifesto', y: 0.25, a: 0.5 }];
    for (const it of items) {
      const [w, h, R, da, dy] = T[it.kind];
      if (prev) { if (prev.kind === it.kind) { a += da; y -= dy; } else { a += 1.35; y -= tall ? 3.1 : 2.55; } }
      it.type.count = `${pad2(it.i + 1)}/${pad2(it.n)}`;
      const text = panelType(it.type, w, h, { split: it.kind === 'event', res: tall ? 420 : 400 });
      const vid = it.vid ? this.video(it.vid) : null, ar = 16 / 9, pr = w / h, fit = new THREE.Vector2(pr > ar ? 1 : pr / ar, pr > ar ? ar / pr : 1);
      const g = glass({ w, h, text, img: vid?.tex, fit, scene: { value: this.post.refr.texture }, bend: it.kind === 'resident' || it.kind === 'apparel' ? 0.10 : 0.17, tone: it.kind === 'resident' || it.kind === 'apparel' ? 0.5 : it.kind === 'set' ? 0.7 : 1, pic: it.kind === 'footage' ? 2.3 : 1, mask: it.vid && !tall ? (it.kind === 'footage' ? 0 : 1) : 0 });
      const p = { ...g, ...it, w, h, R, angle: a, y, text, vid, act: 0, run: 1, stop: this.stops.length };
      g.front.userData.panel = p;
      if (it.kind === 'resident') {
        maskGeo[it.i] ??= geometry('mask' + ((it.i % 6) + 1));
        p.obj = new THREE.Mesh(maskGeo[it.i], metal({ f0: [0.100, 0.050, 0.054], redLight: 0.5, red: 0.75, vein: 0.55, bump: 0.02, bumpScale: 9, emissive: [3.2, 0.16, 0.18] })); p.obj.position.set(0, tall ? 0.42 : 0.36, 0.30); p.objScale = tall ? 0.70 : 0.60; p.obj.layers.set(2); g.group.add(p.obj);
      }
      if (it.kind === 'apparel') {
        const u = { ...shared, t: { value: texture(it.data.image) }, uOn: { value: 1 } };
        p.obj = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform float uOn; uniform vec2 uMouse; void main(){ vec4 c=texture2D(t,vUv); vec3 k=pow(c.rgb,vec3(2.2)); float sw=smoothstep(.16,.0,abs(vUv.x+vUv.y*.4-.7-uMouse.x*.5)); gl_FragColor=vec4((k*1.35+vec3(.06,.05,.05)*sw)*mix(.35,1.,uOn),c.a*mix(.55,1.,uOn)); }' }));
        p.obj.position.set(0, 0.30, 0.26); p.objScale = w * 0.72; p.obj.layers.set(2); p.obj.renderOrder = 12; p.objU = u; g.group.add(p.obj);
      }
      if (it.kind === 'set') this.rings.push(this.makeRing(y));
      this.scene.add(g.group); this.panels.push(p); this.stops.push({ id: it.kind, y, a, panel: p }); prev = it;
    }
    this.altarY = y - 11.5; this.stops.push({ id: 'signup', y: this.altarY, a: a + 1.6 }); this.N = this.stops.length;
    this.makeAltar();
  }
  // sound made visible: a ring of bars round the spine
  makeRing(y) {
    const n = 150, m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 1, 0.018), new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: `varying float vA,vH; uniform float uTime,uKick; void main(){ vec3 c=instanceMatrix[3].xyz; float a=atan(c.x,c.z); vA=a; float h=.06+.34*pow(abs(sin(a*7.+uTime*2.1)*sin(a*3.-uTime*1.3)),1.4)+.22*pow(abs(sin(a*23.-uTime*3.7)),3.)*(.5+uKick); vH=h; vec3 p=position; p.y*=h; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }`, fragmentShader: 'varying float vA,vH; void main(){ gl_FragColor=vec4(mix(vec3(.16,.002,.005),vec3(.95,.05,.06),smoothstep(.1,.5,vH)),1.); }' }), n);
    const o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; o.position.set(Math.sin(a) * 1.75, 0, Math.cos(a) * 1.75); o.rotation.y = a; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.position.y = y - 0.25; m.rotation.z = 0.10; m.userData.y = y; m.frustumCulled = false; this.scene.add(m); return m;
  }

  /* ---------- the altar: speaker cathedral over black water ---------- */
  makeAltar() {
    if (this.altar) { this.scene.remove(this.altar); this.scene.remove(this.mirror); this.scene.remove(this.water); }
    const yw = (this.waterY = this.altarY - (this.tall ? 0.4 : 0.95)), G = (this.altar = new THREE.Group());
    const cab = this.cabinet(), mat = metal({ f0: [0.026, 0.009, 0.010], redLight: 0.35, red: 0.6, bump: 0.012, bumpScale: 40, emissive: [0.6, 0.011, 0.02], fogNear: 10, fogFar: 22 });
    const spots = []; for (const s of [-1, 1]) for (let row = 0; row < 4; row++) for (let k = 0; k < 6 - (row % 2); k++) spots.push([s * (3.0 + row * 0.35 + (this.tall ? -1.2 : 0)), yw + 0.62 + k * 1.24, -0.6 - row * 2.6, -s * (0.62 - row * 0.06), 1 + (row === 0 ? 0 : 0.05)]);
    const inst = new THREE.InstancedMesh(cab, mat, spots.length), o = new THREE.Object3D();
    spots.forEach(([x, y, z, ry, sc], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(sc); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); }); inst.frustumCulled = false; G.add(inst);
    // plinth
    const ped = mergeGeometries([[1.35, 0.10, 0.05], [1.05, 0.14, 0.17], [0.62, 0.20, 0.34]].map(([r, h, y]) => withAo(new THREE.CylinderGeometry(r, r * 1.06, h, 64).translate(0, y, 0))));
    const pm = new THREE.Mesh(ped, metal({ f0: [0.11, 0.045, 0.051], redLight: 0.3, red: 0.6 })); pm.position.y = yw; G.add(pm);
    // hanging cables
    const cg = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { const a = Math.PI * (1.02 + 0.96 * rnd()), r = 1.0 + rnd() * 3.2, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.7 - 0.4, e = new V3(Math.cos(a) * 0.95, yw + 0.12, Math.sin(a) * 0.95); cg.push(withAo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(x, yw + 8, z), new V3(x * 0.95, yw + 4.2, z), new V3(x * 0.8 + e.x * 0.2, yw + 1.5 + rnd(), z * 0.8), e]), 50, 0.018 + rnd() * 0.03, 6))); }
    G.add(new THREE.Mesh(mergeGeometries(cg), this.heroCables.material));
    const mkSword = () => { const s = this.bindSword(new THREE.Mesh(this.swordGeo, this.swordMat())); s.scale.setScalar(0.56); s.position.set(0, yw + 0.40 + 2.66 * s.scale.x, 0); return s; };
    this.altarSword = mkSword(); G.add(this.altarSword);
    // shaft of light
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.7, 9, 48, 1, true), new THREE.ShaderMaterial({ uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; varying vec3 vW,vN; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec2 vUv; varying vec3 vW,vN; ${noise} uniform float uTime; void main(){ vec3 V=normalize(cameraPosition-vW); float f=pow(abs(dot(normalize(vN),V)),2.2); float s=fbm2(vec2(vW.x*1.4+uTime*.05,vW.y*.7-uTime*.12)); gl_FragColor=vec4(vec3(1.,.05,.07)*f*(.02+.16*s)*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.6,vUv.y)*.16,1.); }` }));
    this.beam.position.set(0, yw + 4.6, 0); this.beam.renderOrder = 8; G.add(this.beam); this.scene.add(G);

    // exact reflection: the altar again, upside down, under the surface
    const M = (this.mirror = new THREE.Group()); M.scale.y = -1; M.position.y = yw * 2;
    for (const ch of G.children) { if (ch === this.altarSword) { this.mirrorSword = mkSword(); M.add(this.mirrorSword); } else if (ch !== this.beam) { const k = ch.isInstancedMesh ? new THREE.InstancedMesh(ch.geometry, ch.material, ch.count) : new THREE.Mesh(ch.geometry, ch.material); if (ch.isInstancedMesh) k.instanceMatrix = ch.instanceMatrix; k.position.copy(ch.position); k.frustumCulled = false; M.add(k); } }
    this.scene.add(M);
    this.waterU = { ...shared, uScene: { value: this.post.refr.texture }, uRip: { value: 99 } };
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(70, 46).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.waterU, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: /* glsl */`precision highp float; varying vec3 vW; ${noise}${room} uniform sampler2D uScene; uniform vec2 uRes; uniform float uRip;
      float h(vec2 p){ float r=length(p); return .5*vnoise2(p*vec2(1.6,3.)+uTime*.35)+.28*vnoise2(p*vec2(4.,7.)-uTime*.5)+.5*sin(r*9.-uTime*1.8)*exp(-r*.9)*.18+sin((r-uRip*3.2)*8.)*exp(-pow((r-uRip*3.2)*1.2,2.))*1.6*exp(-uRip*.8); }
      void main(){ vec2 p=vW.xz; vec2 e=vec2(.03,0.); vec2 g=vec2(h(p+e)-h(p-e),h(p+e.yx)-h(p-e.yx))/(2.*e.x); vec3 V=normalize(cameraPosition-vW); vec3 N=normalize(vec3(-g.x*.10,1.,-g.y*.10));
        float fr=.10+.90*pow(1.-max(abs(dot(N,V)),0.),3.); vec2 su=gl_FragCoord.xy/uRes; vec3 c=texture2D(uScene,su+g*vec2(.020,.030)).rgb; c.r=max(c.r,texture2D(uScene,su+g*vec2(.030,.042)).r*.9);
        vec3 col=c*fr*.66+vec3(.004,.0003,.0007); col+=vec3(1.,.04,.06)*pow(max(dot(reflect(-V,N),normalize(vec3(0.,.55,-.9))),0.),60.)*.5;
        float d=length(cameraPosition-vW); col*=smoothstep(26.,9.,d); gl_FragColor=vec4(col,.985); }` }));
    this.water.position.y = yw; this.water.layers.set(1); this.water.renderOrder = -2; this.scene.add(this.water);
  }
  cabinet() {
    const parts = [withAo(new THREE.BoxGeometry(1.2, 1.2, 0.95), (i, g) => { const z = g.attributes.position.getZ(i), front = g.attributes.normal.getZ(i) > 0.5; return [front ? 0.72 : z > 0 ? 0.62 : 0.12, 0, 0]; })];
    const lip = (r, t, z, glow = 0) => withAo(new THREE.TorusGeometry(r, t, 10, 40).translate(0, 0, z), () => [1, glow, 0]);
    parts.push(withAo(new THREE.CylinderGeometry(0.54, 0.56, 0.18, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.56)), lip(0.50, 0.045, 0.655), lip(0.585, 0.012, 0.485, 1));
    const cone = new THREE.LatheGeometry([[0.0, -0.20], [0.14, -0.20], [0.16, -0.17], [0.38, -0.01], [0.42, 0.035], [0.455, 0.0], [0.47, 0.0]].map(([x, y]) => new THREE.Vector2(x, y)), 40).rotateX(Math.PI / 2).translate(0, 0, 0.69);
    parts.push(withAo(cone, (i, g) => { const p = g.attributes.position, r = Math.hypot(p.getX(i), p.getY(i)); return [0.30 + r * 1.5, 0, r < 0.43 ? 1 : 0]; }));
    parts.push(withAo(new THREE.SphereGeometry(0.15, 24, 12, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.7).translate(0, 0, 0.50), () => [0.9, 0, 1]));
    for (const [x, y] of [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]) parts.push(withAo(new THREE.SphereGeometry(0.045, 10, 8).translate(x, y, 0.475)));
    return mergeGeometries(parts.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'aAo'].includes(k)) g.deleteAttribute(k); return g.index ? g : g; }));
  }

  resize(w, h) {
    const asp = w / h; this.aspect = asp; this.vw = w; this.vh = h; this.cam.aspect = asp; this.layout(asp < 0.95);
    this.dist = this.tall ? Math.max(9.2, 2.46 / asp / (2 * Math.tan((17 * Math.PI) / 180)) + 2.5) : Math.max(8.8, 8.8 * (1.45 / Math.max(asp, 1.0)) ** 0.5);
    this.cam.updateProjectionMatrix(); this.bg.uAspect.value = asp; this.embers.u.uPx.value = h * this.q.dpr * 1.65;
    const viewW = 2 * (this.dist + (this.tall ? -0.75 : 1.2)) * Math.tan((17 * Math.PI) / 180) * asp; this.word.scale.setScalar(viewW * (this.tall ? 0.93 : 0.84));
  }

  at(S) { const n = this.N, i = clamp(Math.floor(S), 0, n - 1), f = S - i, A = this.stops[i], B = this.stops[Math.min(i + 1, n - 1)]; return { y: lerp(A.y, B.y, f), a: lerp(A.a, B.a, f) }; }

  pick(mx, my) {
    if (this.S < 1.5 || this.S > this.N - 1.6) return null;
    this.ray.setFromCamera({ x: mx, y: my }, this.cam); const hit = this.ray.intersectObjects(this.panels.filter((p) => p.group.visible && p.facing > 0.25).map((p) => p.front), false)[0];
    return hit ? hit.object.userData.panel : null;
  }

  update(S, vel, t, dt, mouse) {
    this.S = S; const N = this.N, last = N - 1, tall = this.tall, still = this.q.still;
    const loop = clamp(S - last, 0, 1), sinkT = ss(0, 0.5, loop), riseT = ss(0.5, 1, loop), under = loop > 0.5;
    const s = under ? 0 : Math.min(S, last), k = this.at(s);
    let camY = k.y - sinkT * 3.0; if (under) camY = (1 - riseT) * 5.5;
    this.camY = camY; const A = k.a + t * 0.015;
    /* camera */
    const breathe = still ? 0 : Math.sin(t * 0.5) * 0.03, alt = ss(last - 0.7, last, s);
    this.cam.position.set(mouse.x * 0.22, camY + breathe + mouse.y * 0.12, this.dist + alt * 0.5 - Math.abs(vel) * 0.25); this.cam.lookAt(mouse.x * 0.05, camY + breathe * 0.4, 0); this.cam.rotation.z += still ? 0 : clamp(vel * 0.02, -0.03, 0.03); this.cam.updateMatrixWorld();
    shared.uFogY.value = camY; shared.uKick.value = still ? 0 : Math.exp(-((t * 2.3) % 1) * 5);
    // cursor light, floating between the lens and the spine
    this.ray.setFromCamera(mouse, this.cam); shared.uCursor.value.copy(this.ray.ray.origin).addScaledVector(this.ray.ray.direction, this.dist - 2.1);

    this.spineMat.uniforms.uGain.value = lerp(1.0, 1.25, ss(1.2, 2, s)); shared.uFollow.value = lerp(0.6, 1, ss(0.25, 0.8, s)); // calmer on the landing screen

    /* sword */
    const sw = this.sword, out = ss(0.0, 0.55, s), near = ss(0.42, 1.0, s), gone = ss(1.12, 1.75, s);
    const sc0 = tall ? 0.74 : 0.78;
    sw.visible = s < 1.9 || under; sw.scale.setScalar(lerp(sc0, 1.0, near));
    sw.position.set(lerp(0, tall ? 0.0 : 0.28, near), lerp(lerp(tall ? 0.10 : 0.06, 1.15, out), tall ? -1.75 : -0.62, near) + gone * 6.5 + (still ? 0 : Math.sin(t * 0.8) * 0.035 * out), lerp(out * 0.5, this.dist - (tall ? 6.6 : 4.15), near));
    const idle = still ? 0 : Math.sin(t * 0.45) * 0.20; sw.rotation.set(near * 0.10 - mouse.y * 0.08, idle * (1 - near * 0.6) + mouse.x * 0.30 + out * Math.PI + near * (Math.PI - 0.46) + gone * 1.2, near * -0.24 + gone * 0.6);
    this.arcs.u.uOn.value = s < 2 ? 1 - ss(1.1, 1.5, s) : 0; this.arcs.mesh.visible = !still && this.arcs.u.uOn.value > 0.01;
    sw.material.uniforms.uCharge.value = this.charge = damp(this.charge ?? 0, 0, 2.2, dt);
    this.word.position.set(0, (tall ? -1.35 : -1.02) - out * 2.6, tall ? 0.75 : -1.2); this.wordU.uOn.value = (1 - ss(0.12, 0.55, s)) * (s < 1 ? 1 : 0); this.word.visible = this.wordU.uOn.value > 0.01;
    this.heroCables.visible = s < 1.95 || under;

    /* spine */
    this.column.rotation.y = -A; const m = new THREE.Object3D(), k0 = Math.max(0, Math.floor((CROWN - (camY + 6.6)) / PITCH)); let n = 0;
    const floor = this.waterY + 5.4; this.cordU.uEnd.value = floor;
    for (let i = k0; i < k0 + 18; i++) { const y = CROWN - i * PITCH; if (y < camY - 7 || y < floor) break; const b = still ? 1 : 1 + 0.018 * Math.sin(t * 1.6 - i * 0.55); m.position.set(0, y, 0); m.rotation.set(0, i * 0.23 + Math.sin(i * 1.7) * 0.05, 0); m.scale.set(b, 1, b); m.updateMatrix(); this.spine.setMatrixAt(n++, m.matrix); }
    this.spine.count = n; this.spine.instanceMatrix.needsUpdate = true; this.column.visible = n > 0;
    const P = this.cableP, lim = Math.floor((CROWN - P * 2.5) / P) * P; this.cables.position.y = Math.min(Math.round(camY / P) * P, lim); this.cables.visible = camY > floor + 4;

    /* panels */
    const a0 = tall ? 0 : 0.27; let zoomed = null;
    for (const p of this.panels) {
      const ds = p.stop - s, off = p.kind === 'resident' || p.kind === 'apparel' ? (tall ? 0 : 0.12) : a0, th = p.angle - k.a + off, dy = p.y - camY;
      p.group.visible = Math.abs(dy) < 5.2 && Math.abs(th) < 3.3 && !under; p.facing = Math.cos(th);
      if (!p.group.visible) { p.act = 0; p.run = 1; continue; }
      const hov = this.hover === p && p.facing > 0.5, on = Math.abs(ds) < 0.46 || hov;
      if (on && p.act < 0.05 && p.run >= 1) p.run = 0;
      p.act = damp(p.act, on ? 1 : 0, on ? 6 : 4, dt); p.run = Math.min(1, p.run + dt * 1.1);
      const front = Math.max(0, Math.cos(th)); p.tx = damp(p.tx ?? 0, hov ? mouse.x * 0.14 : 0, 6, dt); p.ty = damp(p.ty ?? 0, hov ? -mouse.y * 0.10 : 0, 6, dt);
      const R = p.R + (hov ? 0.08 : 0) + p.act * 0.10; p.group.position.set(Math.sin(th) * R, p.y + (still ? 0 : Math.sin(t * 0.7 + p.stop) * 0.03), Math.cos(th) * R); p.group.rotation.set(p.ty, th * 0.92 + p.tx, (1 - p.act) * 0.045 * Math.sin(p.stop * 2.1), 'YXZ');
      p.u.uAct.value = p.act; p.u.uRun.value = p.run < 1 ? p.run : 0; p.u.uGlow.value = damp(p.u.uGlow.value, hov ? 0.5 : 0, 8, dt);
      p.u.uDim.value = lerp(0.30, 1, ss(-0.2, 0.75, p.facing)) * ss(5.0, 2.6, Math.abs(dy)) * lerp(0.55, 1, p.act); if (p.u.uRun.value === 0) p.u.uRun.value = 0.0;
      if (p.obj) {
        const vis = front * ss(4.2, 2.2, Math.abs(dy)); p.obj.visible = vis > 0.15; p.obj.scale.setScalar(p.objScale * lerp(0.84, 1, p.act)); p.obj.position.z = lerp(0.12, 0.42, p.act);
        if (p.kind === 'resident') { p.obj.rotation.set(-mouse.y * 0.25 * p.act, (mouse.x - p.group.position.x * 0.15) * 0.55 * p.act + (still ? 0 : Math.sin(t * 0.6 + p.i) * 0.08), 0); const U = p.obj.material.uniforms; U.uGain.value = lerp(0.22, 1.1, p.act) * ss(0.1, 0.8, vis); U.uEmissive.value.set(3.2, 0.16, 0.18).multiplyScalar(lerp(0.12, 1.0 + 0.5 * shared.uKick.value, p.act)); }
        else { p.objU.uOn.value = p.act * vis; p.obj.rotation.set(-mouse.y * 0.18 * p.act, mouse.x * 0.35 * p.act + (still ? 0 : Math.sin(t * 0.7) * 0.06), 0); }
      }
      if (on && Math.abs(ds) < 0.46) zoomed = p;
    }
    this.active = zoomed;
    for (const r of this.rings) { r.visible = Math.abs(r.userData.y - camY) < 4.5; r.rotation.y = t * 0.12; }

    /* altar */
    const show = camY < this.altarY + 9 && !under; for (const o of [this.altar, this.mirror, this.water]) o.visible = show;
    if (show) { const r = still ? 0 : Math.sin(t * 0.35) * 0.28 + mouse.x * 0.25; this.altarSword.rotation.y = this.mirrorSword.rotation.y = r; this.pulse = Math.max(0, this.pulse - dt * 0.55); for (const x of [this.altarSword, this.mirrorSword]) x.material.uniforms.uGain.value = 1.08 + this.pulse * 2.2; this.waterU.uRip.value += dt; this.mirrorSword.material.uniforms.uGain.value *= 0.8; }

    /* atmosphere */
    const e = this.embers.u; e.uCamY.value = camY; e.uWord.value = s < 0.35 && !under ? this.word.getWorldPosition(new V3()).project(this.cam).y : -9; e.uAngle.value = -A; e.uDensity.value = damp(e.uDensity.value, lerp(0.10, lerp(0.95, lerp(0.62, 0.22, alt), ss(1.4, 2.2, s)), ss(0.1, 0.8, s)) * (under ? 0.2 : 1), 3, dt);
    const b = this.bg; b.uCamY.value = camY; b.uGhost.value = 0.8 * ss(0.12, 0.5, s) * (1 - ss(1.2, 1.9, s)); this.inkU.uMix.value = near * (1 - ss(1.15, 1.5, s)); this.headline.visible = this.inkU.uMix.value > 0.01; b.uHalo.value = 1 - ss(0.1, 0.6, s); b.uSmoke.value = lerp(1.25, 0.9, ss(0, 2, s)); b.uLaser.value = lerp(1.0, 0.75, near);
    const P2 = this.post.u; P2.uRedGain.value = lerp(1, 1.16, ss(0.2, 0.85, s)); // a little redder everywhere except the landing screen
    P2.uSink.value = sinkT * (1 - riseT); P2.uFade.value = Math.max(this.fadeIn ?? 0, ss(0.25, 0.5, loop) * (1 - ss(0.5, 0.8, loop))); P2.uWash.value = lerp(1, 0.8, alt);

    /* only run the videos you can see */
    const want = new Set(); if (b.uGhost.value > 0.01) want.add('foot1'); for (const p of this.panels) if (p.vid && p.group.visible && Math.abs(p.stop - s) < 1.6) want.add(p.vid === this.videos.foot1 ? 'foot1' : p.vid === this.videos.foot2 ? 'foot2' : 'foot3');
    for (const [id, v] of Object.entries(this.videos)) { const w = want.has(id) && !this.paused; if (w && !v.want) v.el.play().catch(() => {}); if (!w && v.want) v.el.pause(); v.want = w; }
  }
  ripple() { this.pulse = 1; this.waterU.uRip.value = 0; }
}
