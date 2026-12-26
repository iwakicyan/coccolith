import * as THREE from 'three'

// 床のざらざらの模様: 継ぎ目なく並べられる（端どうしがつながる）ノイズを、床の色の明るさの むら にして canvas に描く
//   大きなむら（cells 4）から細かい粒（1 px ごと）まで重ねる。同じ絵を bumpMap にも使い、明かりで小さな凹凸の陰影を出す
export const BABEL_FLOOR_TEX = { px: 512, tile: 40, octaves: [[4, 0.35], [8, 0.25], [16, 0.18], [32, 0.12], [64, 0.1]], grain: 0.3, contrast: 0.18, bump: 0.8, seed: 7 }
// color: 床の色、opt: 模様の決め方（既定はバベルの床。tile は 1 枚の大きさ (m)。床の UV は m で持つこと）
export function floorTexture(color, opt = BABEL_FLOOR_TEX) {
  const { px: N, octaves, grain, contrast, seed, tile } = opt
  let a = seed   // 決まった並びの乱数（mulberry32）
  const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const v = new Float32Array(N * N)
  for (const [cells, amp] of octaves) {
    const g = Array.from({ length: cells * cells }, rnd)
    const at = (i, j) => g[((j % cells) * cells) + (i % cells)]
    const sm = t => t * t * (3 - 2 * t)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x / N * cells, fy = y / N * cells, i = Math.floor(fx), j = Math.floor(fy), u = sm(fx - i), w = sm(fy - j)
      const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u, bot = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u
      v[y * N + x] += (top + (bot - top) * w - 0.5) * amp
    }
  }
  const rgb = [(color >> 16) & 255, (color >> 8) & 255, color & 255]   // sRGB のまま（canvas は sRGB）
  const cv = document.createElement('canvas')
  cv.width = cv.height = N
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N)
  for (let k = 0; k < N * N; k++) {
    const m = 1 + v[k] * contrast * 2 + (rnd() - 0.5) * grain
    for (let ch = 0; ch < 3; ch++) img.data[k * 4 + ch] = Math.max(0, Math.min(255, rgb[ch] * m))
    img.data[k * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1 / tile, 1 / tile)   // 床の UV はそのまま m なので、tile (m) ごとに 1 枚
  tex.anisotropy = 8
  return tex
}
