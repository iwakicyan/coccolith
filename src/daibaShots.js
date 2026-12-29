import * as THREE from 'three'
import { pointPixelScale } from './util.js'
import { DAIBA_MUZZLES, DAIBA_ARCHES } from '../my-3d-parts/landmark/daiba.js'

// ============================================================
//  台場の筒から撃ち出す光の玉：右の筒から青、左の筒からオレンジの大きな光の玉が、尾を引きながら飛び出す
//  海面から ALTITUDE の高さまで上がり、筒の向きのまま星を 1 周して、戻ってきたら反対側の後ろのアーチのへこみへ水平に滑り込んで消える
//    道すじ：台場の真上の向き n と、筒の向きを地面に沿わせた向き d で決まる大円（星の中心を通る平面の円）を 1 周する
//      高さは、上がり始めは筒の口から急に上がって ALTITUDE で水平になり、最後はアーチの高さへ下りながら水平に近づく
//      始めは筒の口、終わりはアーチの奥にぴったり合うよう、大円からのずれを始めと終わりだけ足す
//    玉ごとに、尾は TRAIL_N 個の粒（少し前の時刻の位置）。後ろほど小さく、薄い。色を足し合わせて光らせる（AdditiveBlending）
//    撃つ時刻は時刻だけで決まる（筒ごとに FIRE_EVERY 秒おき。左右は半分ずらす）。覚えておく状態はない
// ============================================================

const ALTITUDE   = 100        // 上がる高さ（海面から m）
const LAP_TIME   = 40         // 撃ってからアーチに戻るまで (s)
const FIRE_EVERY = 8          // 同じ筒から次を撃つまで (s)
const CLIMB      = 0.15       // 上がりきるまでの角度（rad。星の中心から見た角度。0.15 で地面に沿って約 55m）
const DIVE       = 0.22       // 戻ってきて下りはじめる所からアーチまでの角度（rad。約 80m）
const TRAIL_N    = 48         // 尾の粒の数（頭を含む）
const TRAIL_TIME = 1.6        // 尾の長さ（何秒前の位置まで残すか）
const HEAD_SIZE  = 9          // 頭の粒の大きさ (m)
const TAIL_SIZE  = 1.5        // 尾の端の粒の大きさ (m)
const COLORS     = { [-1]: 0x3d8bff, [1]: 0xff8a2a }   // 右の筒（-x）= 青、左の筒（+x）= オレンジ

const vertexShader = /* glsl */ `
  uniform float uPixel;   // 画面の高さ / (2 tan(fov/2))。m の大きさを画面のピクセルにする
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vColor = aColor;
    vAlpha = aAlpha;
    gl_PointSize = aSize * uPixel / -mv.z;
  }
`
const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = dot(q, q);
    if (d > 1.0) discard;
    float glow = (1.0 - d) * (1.0 - d);                       // 真ん中ほど明るい丸いぼかし
    vec3 c = mix(vColor, vec3(1.0), glow * glow * 0.6) * glow;   // 芯は白っぽく
    gl_FragColor = vec4(c * vAlpha, 1.0);
  }
`

// parent: 星（coccolith のグループ）/ daiba: 置いた台場（createDaiba の戻り値。parent の中にあること）/ rOcean: 海面の半径 (m)
export function createDaibaShots({ parent, daiba, rOcean }) {
  // 台場の座標 → 星の座標
  parent.updateMatrixWorld(true)
  const toParent = parent.matrixWorld.clone().invert().multiply(daiba.matrixWorld)
  const center = new THREE.Vector3().setFromMatrixPosition(toParent)
  const n = center.clone().normalize()   // 台場の真上の向き
  const rTop = rOcean + ALTITUDE
  const flat = v => v.clone().addScaledVector(n, -v.dot(n))   // 地面に沿う向きの成分

  // 筒ごとの道すじ。アーチは、戻ってくる向き（d）と外向きがいちばん逆を向く方（反対側の後ろのアーチ）
  const arches = DAIBA_ARCHES.map(a => ({ pos: a.pos.clone().applyMatrix4(toParent), dir: a.dir.clone().transformDirection(toParent) }))
  const guns = DAIBA_MUZZLES.map(m => {
    const pos = m.pos.clone().applyMatrix4(toParent), dir = m.dir.clone().transformDirection(toParent)
    const d = flat(dir).normalize()
    const arch = arches.reduce((best, a) => (a.dir.dot(d) < best.dir.dot(d) ? a : best))
    const r0 = pos.dot(n), r1 = arch.pos.dot(n)
    return {
      side: m.side, d, r0, r1, color: new THREE.Color(COLORS[m.side]),
      o0: flat(pos), o1: flat(arch.pos),   // 始め・終わりの、大円からのずれ
      offset: m.side > 0 ? FIRE_EVERY / 2 : 0,
    }
  })

  const TAU = Math.PI * 2
  const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
  // s（0 = 筒の口 → 1 = アーチの奥）での位置
  const at = (g, s, out) => {
    const th = s * TAU
    let r = rTop
    if (th < CLIMB) { const u = th / CLIMB; r = g.r0 + (rTop - g.r0) * (1 - (1 - u) ** 2) }   // 急に上がって水平に
    else if (th > TAU - DIVE) { const u = (th - (TAU - DIVE)) / DIVE; r = g.r1 + (rTop - g.r1) * (1 - u) ** 2 }   // 下りながら水平に
    out.copy(n).multiplyScalar(Math.cos(th)).addScaledVector(g.d, Math.sin(th)).multiplyScalar(r)
    out.addScaledVector(g.o0, 1 - smooth(0, CLIMB * 1.5, th))
    out.addScaledVector(g.o1, smooth(TAU - DIVE * 1.2, TAU, th))
    return out
  }

  // 同時に飛んでいる玉の数の上限（筒ごと）
  const perGun = Math.ceil((LAP_TIME + TRAIL_TIME) / FIRE_EVERY) + 1
  const MAX = guns.length * perGun * TRAIL_N
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX), alpha = new Float32Array(MAX)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage))
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), rTop + HEAD_SIZE)   // 星をぐるっと回るので星全体

  const uniforms = { uPixel: { value: 500 } }
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const points = new THREE.Points(geo, mat)
  points.name = '台場の光の玉'
  points.frustumCulled = false
  parent.add(points)

  const p = new THREE.Vector3()
  // timeSec: 秒 / camera・renderer: 粒の大きさを画面に合わせる
  function update(timeSec, camera, renderer) {
    uniforms.uPixel.value = pointPixelScale(camera, renderer)
    let k = 0
    for (const g of guns) {
      const t = timeSec - g.offset
      const last = Math.floor(t / FIRE_EVERY)
      for (let shot = last; shot > last - perGun; shot--) {
        const age = t - shot * FIRE_EVERY   // 撃ってからの秒
        if (age < 0 || age > LAP_TIME + TRAIL_TIME) continue
        for (let i = 0; i < TRAIL_N; i++) {
          const f = i / (TRAIL_N - 1)   // 0 = 頭 → 1 = 尾の端
          const s = (age - f * TRAIL_TIME) / LAP_TIME
          if (s <= 0) continue   // まだ筒から出ていない
          at(g, Math.min(s, 1), p)
          pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z
          col[k * 3] = g.color.r; col[k * 3 + 1] = g.color.g; col[k * 3 + 2] = g.color.b
          size[k] = HEAD_SIZE + (TAIL_SIZE - HEAD_SIZE) * Math.sqrt(f)
          // 筒から出るときにふわっと現れ、アーチの奥に入ると消える。尾は後ろほど薄い
          alpha[k] = smooth(0, 0.004, s) * (1 - smooth(0.993, 1, s)) * (1 - f) ** 1.5
          k++
        }
      }
    }
    geo.setDrawRange(0, k)
    for (const name of ['position', 'aColor', 'aSize', 'aAlpha']) geo.attributes[name].needsUpdate = true
  }
  return { points, update }
}
