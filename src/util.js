import * as THREE from 'three'

// ============================================================
//  小さな共通の計算（いくつものファイルで同じものを使う）
// ============================================================

// [a, b] のあいだの一様な乱数
export const rand = ([a, b]) => a + Math.random() * (b - a)

// x が a → b へ進むあいだに 0 → 1 へなめらかに変わる（smoothstep）
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// 緯度経度（度）→ 球面上の単位ベクトル
export function dirOf(lat, lon) {
  const phi   = (90 - lat)  * Math.PI / 180
  const theta = (lon + 180) * Math.PI / 180
  return new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
}

// 光の粒（Points のシェーダー）の大きさを画面に合わせる係数: 距離 1m で 1m の大きさが何ピクセルになるか（描く解像度の縦で測る）
const _size = new THREE.Vector2()
export function pointPixelScale(camera, renderer) {
  renderer.getDrawingBufferSize(_size)
  return _size.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
}
