// Movement smears the picture as it would on film: what rushes past the windows, not the cabin, which moves along with the driver.
import * as THREE from 'three';
import { half, pass } from './quad.js';

const TILE = 24, OPEN = 1 / 320; // pixels of the finished picture in a tile, and seconds the shutter is open

export class Blur {
  constructor() {
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.tile = half(4, 4, near);
    this.wide = half(4, 4, near);
    this.out = half(4, 4);
    const u = { t: { value: null }, tMotion: { value: null }, tTile: { value: null }, k: { value: 1 }, most: { value: new THREE.Vector2() }, turn: { value: 0 } };
    // the longest movement in each tile, then in each tile and its neighbours
    this.a = pass({ tMotion: u.tMotion, k: u.k, most: u.most, tiles: { value: new THREE.Vector2() } }, /* glsl */ `uniform sampler2D tMotion; uniform float k; uniform vec2 most, tiles; varying vec2 u;
      void main(){
        vec2 best = vec2(0.), S = vec2(textureSize(tMotion, 0)), size = 1. / tiles; float l = 0.;
        for (int y = 0; y < 5; y++) for (int x = 0; x < 5; x++) { vec3 m = texelFetch(tMotion, ivec2(min((u + (vec2(x, y) / 4. - .5) * size) * S, S - 1.)), 0).xyz; if (m.z < .355) continue; float q = dot(m.xy, m.xy); if (q > l) { l = q; best = m.xy; } }
        best *= k; vec2 r = abs(best) / most; gl_FragColor = vec4(best / max(1., max(r.x, r.y)), 0., 1.);
      }`);
    this.b = pass({ t: { value: this.tile.texture } }, /* glsl */ `uniform sampler2D t;
      void main(){ ivec2 o = ivec2(gl_FragCoord.xy), e = textureSize(t, 0) - 1; vec2 best = vec2(0.); float l = 0.;
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 v = texelFetch(t, clamp(o + ivec2(x, y), ivec2(0), e), 0).xy; float q = dot(v, v); if (q > l) { l = q; best = v; } }
        gl_FragColor = vec4(best, 0., 1.); }`);
    this.c = pass(u, /* glsl */ `uniform sampler2D t, tMotion, tTile; uniform float k, turn; uniform vec2 most; varying vec2 u;
      float noise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main(){
        vec4 c = textureLod(t, u, 0.); vec2 S = vec2(textureSize(t, 0)); float j = noise(gl_FragCoord.xy + turn);
        vec2 v = texelFetch(tTile, clamp(ivec2((gl_FragCoord.xy + (j - .5) * 14.) / ${TILE}.), ivec2(0), textureSize(tTile, 0) - 1), 0).xy; float far = length(v * S);
        if (far < 2. || c.a < .5) { gl_FragColor = c; return; }
        ivec2 M = textureSize(tMotion, 0); vec3 m = texelFetch(tMotion, ivec2(u * vec2(M)), 0).xyz; float own = length(m.xy * k * S);
        float w = 1. / max(own, 1.); vec3 sum = c.rgb * w;
        for (int i = 0; i < 9; i++) {
          if (i == 4) continue;
          float s = (float(i) + (j - .5) * .95) / 8. - .5; vec2 p = u + v * s; if (min(p.x, p.y) < 0. || max(p.x, p.y) > 1.) continue;
          vec4 q = texelFetch(t, ivec2(p * S), 0); if (q.a < .5) continue; // whole pixels: between two of them what lies behind the cabin would leak out
          vec3 n = texelFetch(tMotion, ivec2(p * vec2(M)), 0).xyz; float d = abs(s) * far, its = min(length(n.xy * k * S), far), rel = (n.z - m.z) / (min(n.z, m.z) * .08 + .05);
          // in front of us it is smeared over us if it moves far enough; behind us it shows if we do
          float g = clamp(1. - rel, 0., 1.) * clamp(1.5 - 2. * d / max(its, .5), 0., 1.) / max(its, 1.) + clamp(1. + rel, 0., 1.) * clamp(1.5 - 2. * d / max(own, .5), 0., 1.) / max(own, 1.);
          sum += q.rgb * g; w += g;
        }
        gl_FragColor = vec4(sum / w, c.a);
      }`);
  }
  setSize(W, H) {
    this.out.setSize(W, H);
    const x = Math.ceil(W / TILE), y = Math.ceil(H / TILE);
    this.tile.setSize(x, y);
    this.wide.setSize(x, y);
    this.a.u.tiles.value.set(W / TILE, H / TILE);
    this.a.u.most.value.set((H / W) * 0.026, 0.026); // of the height: signs have to stay readable
  }
  render(r, src, motion, dt, turn) {
    const u = this.c.u;
    u.k.value = Math.min(1, OPEN / Math.max(dt, 1e-3));
    u.t.value = src.texture;
    u.tMotion.value = motion.texture;
    u.tTile.value = this.wide.texture;
    u.turn.value = turn;
    this.a.draw(r, this.tile);
    this.b.draw(r, this.wide);
    this.c.draw(r, this.out);
    return this.out;
  }
  dispose() {
    for (const t of [this.tile, this.wide, this.out]) t.dispose();
  }
}
