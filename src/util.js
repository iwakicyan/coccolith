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

// 種から決まる乱数（mulberry32。種ごとに毎回同じ並び）
export const mulberry32 = seed => () => {
  seed |= 0; seed = seed + 0x6D2B79F5 | 0
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
  return ((t ^ t >>> 14) >>> 0) / 4294967296
}

// T 秒の移動のうち t 秒でどれだけ進んだか（0〜1）。始めの a 秒で速さが上がり、終わりの a 秒で止まる。あいだは同じ速さ
export const progress = (t, T, a) => {
  const v = 1 / (T - a)
  if (t < a) return v * t * t / (2 * a)
  if (t > T - a) { const u = T - t; return 1 - v * u * u / (2 * a) }
  return v * (t - a / 2)
}

// 日本時間の今日の日付（YYYY-MM-DD）。counter/worker.js と同じ式
export const todayJST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)

// シェーダーの文字列に書き込む小数（1 → "1.000"）
export const glslFloat = v => v.toFixed(3)

// ---- 球面の上の向き（dir: 星の中心からの向き。長さ 1） ----

const _axis = new THREE.Vector3()
// dir から、接する向き v へ dist (m) 進んだ向き
export function move(dir, v, dist, radius, out = new THREE.Vector3()) {
  _axis.crossVectors(dir, v).normalize()
  return out.copy(dir).applyAxisAngle(_axis, dist / radius).normalize()
}
// v を dir に接する向きにする
export const tangent = (v, dir) => v.addScaledVector(dir, -v.dot(dir)).normalize()
// dir から target への接平面の向きを out に入れる
export const tangentTo = (dir, target, out) => tangent(out.copy(target), dir)
// fwd を dir まわりに回して to（接平面の向き）へ、最大 maxAng (rad) だけ寄せる
export function turnToward(dir, fwd, to, maxAng) {
  const ang = Math.atan2(_axis.crossVectors(fwd, to).dot(dir), fwd.dot(to))
  fwd.applyAxisAngle(dir, Math.max(-maxAng, Math.min(maxAng, ang)))
}
