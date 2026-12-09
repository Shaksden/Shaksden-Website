// Models, pictures and videos. The standalone file carries them inside the page as base64 <script> tags; on the website the
// same tags hold a file address instead (data-src): preload() fetches those before the world is built, except the ones marked
// data-lazy (videos, portraits), which load when they're needed.
import * as THREE from 'three';
const tag = (id) => document.getElementById('asset-' + id);
const files = new Map();

export async function preload(progress = () => {}) {
  const tags = [...document.querySelectorAll('script[data-src]:not([data-lazy])')]; let done = 0;
  await Promise.all(tags.map(async (t) => {
    const get = async () => { const r = await fetch(t.dataset.src); if (!r.ok) throw new Error(`${t.dataset.src}: ${r.status}`); return r.arrayBuffer(); };
    files.set(t.id.slice(6), new Uint8Array(await get().catch(get))); progress(++done / tags.length);
  }));
}
export const streamed = (id) => !!tag(id).dataset.lazy;

export function bytes(id) {
  if (files.has(id)) return files.get(id);
  const bin = atob(tag(id).textContent.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const urls = new Map();
export function blobURL(id) {
  if (streamed(id)) return tag(id).dataset.src;
  if (!urls.has(id)) urls.set(id, URL.createObjectURL(new Blob([bytes(id)], { type: tag(id).dataset.type })));
  return urls.get(id);
}
// Mesh format: see sculpt/pack.py
export function geometry(id) {
  const buf = bytes(id).buffer, dv = new DataView(buf);
  const nv = dv.getUint32(0, true), nf = dv.getUint32(4, true);
  const mn = [8, 12, 16].map((o) => dv.getFloat32(o, true)), sc = dv.getFloat32(20, true);
  const align = (o) => (o + 3) & ~3;
  let o = 24;
  const q = new Uint16Array(buf, o, nv * 3); o = align(o + nv * 6);
  const na = new Uint8Array(buf, o, nv * 4); o += nv * 4;
  const em = new Uint8Array(buf, o, nv); o = align(o + nv);
  const idx = new Uint16Array(buf, o, nf * 3);
  const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 4), ao = new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = mn[k] + q[i * 3 + k] * sc; nrm[i * 4 + k] = (na[i * 4 + k] << 24) >> 24; }
    ao[i * 4] = na[i * 4 + 3]; ao[i * 4 + 1] = em[i];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true));
  g.setAttribute('aAo', new THREE.BufferAttribute(ao, 4, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
export function texture(id, opts = {}) {
  const t = new THREE.TextureLoader().load(blobURL(id), opts.onLoad);
  t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = opts.mips !== false; t.anisotropy = 4;
  if (opts.mips === false) t.minFilter = THREE.LinearFilter;
  return t;
}
