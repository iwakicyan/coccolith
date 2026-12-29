import * as THREE from 'three'
import { pointPixelScale } from './util.js'
import { DAIBA_MUZZLES, DAIBA_ARCHES } from '../my-3d-parts/landmark/daiba.js'

// ============================================================
//  台場の筒から撃ち出す光の玉：右の筒から青、左の筒からオレンジの大きな光の玉が、尾を引きながら飛び出す
//  海面から ALTITUDE の高さまでゆっくり上がり、筒の向きのまま星を 1 周して、戻ってきたら反対側の後ろのアーチのへこみへ水平に滑り込んで消える
//    道すじ：台場の真上の向き n と、筒の向きを地面に沿わせた向き d で決まる大円（星の中心を通る平面の円）を 1 周する
//      高さは、筒の口から筒の傾きのまま出て、だんだん水平に近づきながら CLIMB_DIST かけて ALTITUDE へ（折れ目なし）
//      戻ってきたら DIVE_DIST かけて、水平からなめらかに下りはじめ、水平に戻りながらアーチの高さへ
//      始めは筒の口、終わりはアーチの奥にぴったり合うよう、大円からのずれを始めと終わりだけ足す
//    道すじの長さを測っておき、筒を出たときは SPEED_START、上がりきる（高度 ALTITUDE）までにだんだん SPEED へ落とし、あとは SPEED で進む
//    玉ごとに、尾は TRAIL_N 個の粒（少し前の時刻の位置）。後ろほど小さく、薄い。色を足し合わせて光らせる（AdditiveBlending）
//    右（青）と左（オレンジ）は半周期ずらして撃つ（交互に飛び出し、同時に 2 つ飛ぶ）。どちらも自分の玉がアーチに入りきってから PAUSE 秒おいて次を撃つ
//    撃つ時刻は時刻だけで決まる（覚えておく状態はない）
// ============================================================

const ALTITUDE   = 120        // 上がる高さ（海面から m）
const SPEED_START = 30        // 筒を出たときの速さ (m/s)
const SPEED      = 20         // 上がりきってからの速さ (m/s)。1 周は約 3000m なので約 2 分半
const PAUSE      = 1          // アーチに入りきってから次を撃つまで (s)
const CLIMB_DIST = 330        // 上がりきるまでに地面に沿って進む距離の最小 (m)。筒の傾き（約 30°）で出て水平になるのに要る距離（高度 120m なら約 400m）の方が長ければそちら
const DIVE_DIST  = 330        // 戻ってきて下りはじめる所からアーチまでの距離 (m)
const TRAIL_N    = 31         // 粒の数（頭 1 つ + 尾 30）
const TRAIL_LEN  = 80         // 尾の長さ (m)
const HEAD_SIZE  = 12         // 頭の粒の大きさ (m)
const TAIL_SIZE  = 1.5        // 尾の端の粒の大きさ (m)
const COLORS     = { [-1]: 0x3d8bff, [1]: 0xff8a2a }   // 頭の色。右の筒（-x）= 青、左の筒（+x）= オレンジ
const TAIL_COLORS = { [-1]: 0x0a3cff, [1]: 0xff4a00 }  // 尾の色（彩度を高く。粒が重なって足し合わさっても白くなりすぎないよう、弱い色の成分を少なく）
const HEAD_WHITE = 0.6        // 頭の芯を白っぽくする割合（尾は後ろほど 0 に近づけて色を濃く）

const vertexShader = /* glsl */ `
  uniform float uPixel;   // 画面の高さ / (2 tan(fov/2))。m の大きさを画面のピクセルにする
  attribute vec3 aColor;
  attribute float aWhite;
  attribute float aSize;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vWhite;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vColor = aColor;
    vWhite = aWhite;
    vAlpha = aAlpha;
    gl_PointSize = aSize * uPixel / -mv.z;
  }
`
const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vWhite;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = dot(q, q);
    if (d > 1.0) discard;
    float glow = (1.0 - d) * (1.0 - d);                       // 真ん中ほど明るい丸いぼかし
    vec3 c = mix(vColor, vec3(1.0), glow * glow * vWhite) * glow;   // 芯は白っぽく（尾は白くしない）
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
    // 上がりきるまでの角度：筒の傾きで出て水平になる 2 次の曲線（高さ h(u) = H (1 - (1-u)²)、出る所の傾き = 2H / 距離）を、筒の傾きに合わせて長さを決める
    const tilt = Math.max(dir.dot(n), 0.05) / Math.max(flat(dir).length(), 0.05)   // 筒の傾き（tan）
    const climb = Math.max(CLIMB_DIST, 2 * (rTop - r0) / tilt) / rTop
    return {
      side: m.side, d, r0, r1, climb, color: new THREE.Color(COLORS[m.side]), tailColor: new THREE.Color(TAIL_COLORS[m.side]),
      o0: flat(pos), o1: flat(arch.pos),   // 始め・終わりの、大円からのずれ
    }
  })

  const TAU = Math.PI * 2, DIVE = DIVE_DIST / rTop
  const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
  // 角度 th（0 = 筒の口 → 2π = アーチの奥。星の中心から見た、台場の真上からの角度）での位置
  const pathAt = (g, th, out) => {
    let r = rTop
    if (th < g.climb) { const u = th / g.climb; r = g.r0 + (rTop - g.r0) * (1 - (1 - u) ** 2) }   // 筒の傾きで出て、だんだん水平に
    else if (th > TAU - DIVE) r = g.r1 + (rTop - g.r1) * (1 - smooth(TAU - DIVE, TAU, th))   // 水平から下りはじめ、水平に戻りながらアーチの高さへ
    out.copy(n).multiplyScalar(Math.cos(th)).addScaledVector(g.d, Math.sin(th)).multiplyScalar(r)
    out.addScaledVector(g.o0, 1 - smooth(0, g.climb, th))
    out.addScaledVector(g.o1, smooth(TAU - DIVE, TAU, th))
    return out
  }
  // 道すじを細かく分けて長さを測る（進んだ距離 → 角度の表）。どこでも同じ速さで進めるため
  const SEG = 4096, a = new THREE.Vector3(), b = new THREE.Vector3()
  for (const g of guns) {
    g.len = new Float32Array(SEG + 1)
    pathAt(g, 0, a)
    for (let j = 1; j <= SEG; j++) { pathAt(g, (j / SEG) * TAU, b); g.len[j] = g.len[j - 1] + a.distanceTo(b); a.copy(b) }
    g.total = g.len[SEG]
    // 進んだ距離ごとの時刻（速さは上がりきるまでに SPEED_START → SPEED へなめらかに落とす）
    const climbLen = g.len[Math.ceil((g.climb / TAU) * SEG)]
    g.time = new Float32Array(SEG + 1)
    for (let j = 1; j <= SEG; j++) {
      const x = (g.len[j] + g.len[j - 1]) / 2, v = SPEED_START + (SPEED - SPEED_START) * smooth(0, climbLen, x)
      g.time[j] = g.time[j - 1] + (g.len[j] - g.len[j - 1]) / v
    }
    g.lap = g.time[SEG]   // 撃ってからアーチの奥に着くまで (s)
  }
  // 撃ってからの秒 → 頭の進んだ距離 (m)。アーチに着いた後も SPEED で進めたことにする（尾が入りきるまで）
  const distAt = (g, age) => {
    if (age >= g.lap) return g.total + (age - g.lap) * SPEED
    let lo = 0, hi = SEG
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (g.time[mid] <= age) lo = mid; else hi = mid }
    const f = (age - g.time[lo]) / Math.max(g.time[hi] - g.time[lo], 1e-6)
    return g.len[lo] + (g.len[hi] - g.len[lo]) * f
  }
  // 進んだ距離 dist (m) での位置
  const at = (g, dist, out) => {
    let lo = 0, hi = SEG
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (g.len[mid] <= dist) lo = mid; else hi = mid }
    const f = (dist - g.len[lo]) / Math.max(g.len[hi] - g.len[lo], 1e-6)
    return pathAt(g, ((lo + f) / SEG) * TAU, out)
  }
  const SHOT = Math.max(...guns.map(g => g.lap)) + TRAIL_LEN / SPEED + PAUSE   // 同じ筒で撃ってから次を撃つまで (s)

  const MAX = guns.length * TRAIL_N
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX), alpha = new Float32Array(MAX), white = new Float32Array(MAX)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aWhite', new THREE.BufferAttribute(white, 1).setUsage(THREE.DynamicDrawUsage))
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), rTop + HEAD_SIZE)   // 星をぐるっと回るので星全体

  const uniforms = { uPixel: { value: 500 } }
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const points = new THREE.Points(geo, mat)
  points.name = '台場の光の玉'
  points.frustumCulled = false
  parent.add(points)

  const p = new THREE.Vector3(), c = new THREE.Color()
  // timeSec: 秒 / camera・renderer: 粒の大きさを画面に合わせる
  function update(timeSec, camera, renderer) {
    uniforms.uPixel.value = pointPixelScale(camera, renderer)
    let k = 0
    for (const [gi, g] of guns.entries()) {
        const age = (timeSec - gi * SHOT / guns.length) % SHOT   // この筒が撃ってからの秒（右 → 左の順に半周期ずらす）
        if (age < 0) continue
        const head = distAt(g, age)
        for (let i = 0; i < TRAIL_N; i++) {
          const f = i / (TRAIL_N - 1)   // 0 = 頭 → 1 = 尾の端
          const dist = head - f * TRAIL_LEN   // 進んだ距離 (m)。尾は頭の後ろ TRAIL_LEN まで
          if (dist <= 0) continue   // まだ筒から出ていない
          at(g, Math.min(dist, g.total), p)
          pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z
          c.copy(g.color).lerp(g.tailColor, smooth(0, 0.25, f))   // 頭のすぐ後ろから尾の濃い色へ
          col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b
          white[k] = HEAD_WHITE * (1 - smooth(0, 0.15, f))
          size[k] = HEAD_SIZE + (TAIL_SIZE - HEAD_SIZE) * Math.sqrt(f)
          // 筒から出るとき（最初の 10m）にふわっと現れ、アーチの奥に入る（最後の 8m）と消える。尾は後ろほど薄い
          alpha[k] = smooth(0, 10, dist) * (1 - smooth(g.total - 8, g.total, dist)) * (1 - f) ** 1.5
          k++
        }
    }
    geo.setDrawRange(0, k)
    for (const name of ['position', 'aColor', 'aSize', 'aAlpha', 'aWhite']) geo.attributes[name].needsUpdate = true
  }
  return { points, update }
}
