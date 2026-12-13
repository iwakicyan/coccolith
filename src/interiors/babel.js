import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { addArchDoorGlow } from '../doorGlow.js'
import { createBench, BENCH_BOUNDS } from '../../my-3d-parts/landmark/bench.js'

// ============================================================
//  バベルの塔 室内（土台の 1 段目の広間）
//  丸い（20 角形の）広間の真ん中に太い円柱が立つ、ワンフロアの部屋。広さは外観の土台と同じ（coccolith で置いている倍率 0.9 を掛けた半径）
//  壁は上の段ほど内へ下がって半径が小さくなる。壁の板 1 枚の幅はどの段も同じで、段ごとに角の数を 4 つずつ減らす（段の境目は下を向いた棚）
//  壁の東西南北に出入り口のアーチ（外観の土台の入り口と同じ向き）。どこから出ても、その方角の外の入り口の前に出る
//  2 段目から上の壁には、外観と同じ黒いアーチの窓を並べる
//  座標: 外観と同じ向き（原点 = 広間の中心、+Z = 北、−Z = 南、+X = 西、−X = 東）、y=0 が床
// ============================================================

const SIDES  = 20      // 1 段目の壁の角の数。辺の真ん中が東西南北に来るよう、角は 9° ずらす
const R      = 71 * 0.9   // 中心から壁の角までの距離 (m)。外観の土台の半径（部品 71m × 置いている倍率 0.9）
const TIER_H = 10      // 1 段の高さ（天井の高さは TIERS × TIER_H）
// 段ごとの壁の角の数（下から）。壁の板 1 枚の幅は 1 段目と同じまま、角の数を減らして半径を狭める
//   4 ずつ減らして、4（四角）になるまで段を重ねる。半径は 63.9 → 51.3 → 38.6 → 26.1 → 14.1m
const TIER_SIDES = Array.from({ length: SIDES / 4 }, (_, t) => SIDES - 4 * t)   // [20, 16, 12, 8, 4]
const TIERS  = TIER_SIDES.length   // 壁の段の数
const H      = TIERS * TIER_H
const PANEL  = 2 * R * Math.sin(Math.PI / SIDES)   // 壁の板 1 枚の幅（1 段目の辺の長さ。約 20m）
const tierR  = t => PANEL / (2 * Math.sin(Math.PI / TIER_SIDES[t]))   // t 段目（下から 0〜）の壁の角までの距離
const PILLAR = { r: 8, seg: 10 }     // 真ん中の円柱（半径・角の数）。天井まで伸びるので、いちばん上の四角い段（辺までの距離 10m）に収まる太さ
const DOOR   = { w: 3.6, h: 5.85, t: 0.12 }  // 出入り口のアーチ（幅・高さ（アーチの頂点まで）・厚み）。外観の入り口と同じ大きさ
const WIN    = { w: 1.2, h: 2.4, gap: 6 }   // 窓のアーチ（幅・高さ・だいたいの間隔）。2 段目から上の、段の高さの真ん中に置く
// 明かり（ドラマティックに）: 斜め上から差し込む暖かい強い光（key）が、円柱・ベンチの影を床と壁に落とす
//   影の側は青みのある弱い光（ambient・hemisphere）だけにして暗く沈ませる。上の段の壁がほのかに明るいよう、天井の上の 1 点の光（top）も弱く残す
//   key.dir: 光の来る向き（中心から光の方へ。y が上）。仰角 約 50°で、円柱の影が床を 40m ほど横切る
const LIGHT = {
  key: { color: 0xffd29a, intensity: 2.6, dir: [-0.55, 1, 0.38], shadowMap: 2048 },
  top: { color: 0xfff0dc, intensity: 1800, y: 75 },
  ambient: { color: 0x8090b0, intensity: 0.06 },
  hemi: { sky: 0x7d8fb5, ground: 0x2a2826, intensity: 0.22 },
  background: 0x0c0b10,
}
const COLOR  = { wall: 0xcbc8c0, wallFlat: 0x7d7870, wallFlatBottom: 0x665c52, floor: 0x6b6964, ceil: 0x4a4844, pillar: 0x6b6964, dark: 0x000000, top: 0x000000, door: 0x000000, line: 0x5a5852 }

const STEP = Math.PI * 2 / SIDES
const R_IN = R * Math.cos(STEP / 2)   // 中心から壁の辺までの距離（当たり判定は内接円）
// 出入り口: 名前（外の入り口と同じ方角）と、中心から見た向きの角度（外観と同じく x = cos, z = sin）
const EXITS = [['西', 0], ['北', Math.PI / 2], ['東', Math.PI], ['南', Math.PI * 1.5]]
  .map(([name, a]) => ({ name, a, x: R_IN * Math.cos(a), z: R_IN * Math.sin(a) }))

// ベンチ: 出入り口と円柱の真ん中に 1 つずつ（4 つ）。長い辺を出入り口→円柱の道と直角に、座る側（正面）を出入り口へ向ける
//   大きさは外のベンチと同じ（幅 3.5m）。沈める量は外（1m）より浅く 0.5m。外と同じく上に乗れて、乗ると真ん中へ吸い付いて座る（main.js の updateInterior。seats・seatAt）
const BENCH_W = 3.5, BENCH_SINK = 0.5

// 壁の電球: いちばん下の段の壁 1 面につき 1 つ（20 個）。外の夜の側のベンチの屋根の豆電球と同じ形（短いコードで下げた電球と、四角いシェード）を BULB.scale 倍にして、
//   壁の真ん中の高さ BULB.y から腕（ブラケット）で部屋の内へ出して下げる。いつも白く点いている（発光だけ。光源は置かない）
//   寸法は屋根の豆電球の単位（scale 倍する前）
const BULB = {
  scale: 3, y: 9.4,                 // 倍率・腕の付け根の床からの高さ (m)。1 段目の天井（棚、10m）のすぐ下
  r: 0.11, squash: 0.8, cord: 0.15, arm: 0.35,   // 電球の半径・縦の倍率（1 より小さいと縦につぶれる）・コードの長さ・腕の長さ
  drop: 0.04,    // 電球の下の端がシェードの下の端から出る量
  tilt: 20,      // シェードと電球を、コードの先を軸に壁の側へ傾ける角度（度）
  shade: { h: 0.22, top: 0.08, bottom: 0.26 },   // シェード（高さ・上と下の正方形の辺の半分）
  color: 0xffffff, glow: 0xffffff, glowIntensity: 1.0,   // 白く光る
  cordColor: 0x3a3028, shadeColor: 0x4a2c1a,
}
const BENCH_K = BENCH_W / BENCH_BOUNDS.w
const BENCH_DIST = (R_IN + PILLAR.r * Math.cos(Math.PI / PILLAR.seg)) / 2   // 中心からの距離（出入り口の壁と円柱の面の真ん中）
const BENCHES = EXITS.map(e => ({
  x: BENCH_DIST * Math.cos(e.a), z: BENCH_DIST * Math.sin(e.a),
  ux: -Math.sin(e.a), uz: Math.cos(e.a),   // 長い辺の向き（ローカル x）
  hw: BENCH_BOUNDS.w / 2 * BENCH_K, hd: BENCH_BOUNDS.d / 2 * BENCH_K,
  rotY: Math.atan2(Math.cos(e.a), Math.sin(e.a)),   // ローカル +z（正面）を出入り口の向きへ
}))
const BENCH_TOP = BENCH_BOUNDS.h * BENCH_K - BENCH_SINK   // 床から座面の上までの高さ（乗ったときの床の高さ）

// (x, z) が乗っているベンチ（なければ null）
function seatAt(x, z) {
  for (const b of BENCHES) {
    const dx = x - b.x, dz = z - b.z
    if (Math.abs(dx * b.ux + dz * b.uz) <= b.hw && Math.abs(-dx * b.uz + dz * b.ux) <= b.hd) return b
  }
  return null
}
const floorAt = (x, z) => seatAt(x, z) ? BENCH_TOP : 0

// 円柱の外・壁の内に押し戻す（ベンチは上に乗れるので通れる）。r: sabちゃんの半径
function resolve(pos, r) {
  const d = Math.hypot(pos.x, pos.z)
  const inner = PILLAR.r * Math.cos(Math.PI / PILLAR.seg) + r, outer = R_IN - r
  if (d < inner) {
    if (d < 1e-6) { pos.x = inner; return }
    pos.x *= inner / d; pos.z *= inner / d
  } else if (d > outer) {
    pos.x *= outer / d; pos.z *= outer / d
  }
}

// 床のざらざらの模様: 継ぎ目なく並べられる（端どうしがつながる）ノイズを、床の色の明るさの むら にして canvas に描く
//   大きなむら（cells 4）から細かい粒（1 px ごと）まで重ねる。同じ絵を bumpMap にも使い、明かりで小さな凹凸の陰影を出す
const FLOOR_TEX = { px: 512, tile: 40, octaves: [[4, 0.35], [8, 0.25], [16, 0.18], [32, 0.12], [64, 0.1]], grain: 0.3, contrast: 0.18, bump: 0.8, seed: 7 }
function floorTexture(color) {
  const { px: N, octaves, grain, contrast, seed } = FLOOR_TEX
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
  tex.repeat.set(1 / FLOOR_TEX.tile, 1 / FLOOR_TEX.tile)   // 床の UV はそのまま m なので、tile (m) ごとに 1 枚
  tex.anisotropy = 8
  return tex
}

// 上が半円のアーチの形（下端の真ん中が原点）。半円は 1/4 円を 2 つ（curveSegments 2 で 45° ごとの角になる。addArchDoorGlow と同じ分け方）
function archShape(w, h) {
  const r = w / 2, s = new THREE.Shape()
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r)
  s.absarc(0, h - r, r, 0, Math.PI / 2, false)
  s.absarc(0, h - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-r, 0)
  return s
}

export function createBabelInterior() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(LIGHT.background)
  // 明かり（LIGHT）。影を落とすのは円柱・ベンチ（と sabちゃん）だけ。壁・天井・段の棚は光の通り道にあっても影を落とさない（外から差し込む光に見せるため。棚は上から見ると床の外側を全部覆うので）
  scene.add(new THREE.AmbientLight(LIGHT.ambient.color, LIGHT.ambient.intensity))
  scene.add(new THREE.HemisphereLight(LIGHT.hemi.sky, LIGHT.hemi.ground, LIGHT.hemi.intensity))
  const top = new THREE.PointLight(LIGHT.top.color, LIGHT.top.intensity, 0, 2)
  top.position.set(0, LIGHT.top.y, 0)
  scene.add(top)
  {
    const k = LIGHT.key, key = new THREE.DirectionalLight(k.color, k.intensity)
    key.position.set(...k.dir).normalize().multiplyScalar(120)
    key.castShadow = true
    const sc = key.shadow.camera
    sc.left = sc.bottom = -75; sc.right = sc.top = 75; sc.near = 1; sc.far = 260   // 部屋全体（半径 64m・高さ 50m）を収める
    key.shadow.mapSize.set(k.shadowMap, k.shadowMap)
    key.shadow.bias = -0.0005
    key.shadow.normalBias = 0.08
    scene.add(key, key.target)   // target は原点（部屋の真ん中）
  }

  // 面は少し奥へずらして描き、角に重なる輪郭線とのチラつきを防ぐ
  const surface = (color) => new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
  const mWall = surface(COLOR.wall), mFloor = (t => new THREE.MeshLambertMaterial({ map: t, bumpMap: t, bumpScale: FLOOR_TEX.bump, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))(floorTexture(COLOR.floor)), mCeil = surface(COLOR.ceil)
  const mPillar = new THREE.MeshLambertMaterial({ color: COLOR.pillar, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })   // 円柱は面ごとに平らな陰影
  const mDark = new THREE.MeshLambertMaterial({ color: COLOR.dark })
  const mDoor = new THREE.MeshLambertMaterial({ color: COLOR.door })
  const mLine = new THREE.LineBasicMaterial({ color: COLOR.line })

  const solids = []   // カメラの視線を遮ったら隠す対象
  const add = (mesh, outline = false, cast = false) => {
    scene.add(mesh)
    solids.push(mesh)
    mesh.receiveShadow = true
    mesh.castShadow = cast
    if (outline) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 20), mLine))   // 子にして一緒に隠れるように
    return mesh
  }
  // t 段目の k 番目の角。どの段も角度 0（西）に辺の真ん中が来るよう、角は辺の半分ずらす
  const corner = (k, t = 0) => { const n = TIER_SIDES[t], a = (k + 0.5) * Math.PI * 2 / n, r = tierR(t); return [r * Math.cos(a), r * Math.sin(a)] }
  const polygon = t => Array.from({ length: TIER_SIDES[t] }, (_, k) => new THREE.Vector2(...corner(k, t)))

  // 床・段の境目の棚・天井（20 角形）。棚と天井は下向き（中から見える面）。20 角形は z を裏返しても同じ形
  add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(polygon(0))).rotateX(-Math.PI / 2), mFloor))
  for (let t = 0; t < TIERS - 1; t++) {
    const shape = new THREE.Shape(polygon(t))
    shape.holes.push(new THREE.Path(polygon(t + 1).reverse()))
    add(new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2).translate(0, (t + 1) * TIER_H, 0), mCeil), true)
  }
  add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(polygon(TIERS - 1))).rotateX(Math.PI / 2).translate(0, H, 0), surface(COLOR.top)))   // いちばん上（四角）の天井

  // 壁: 段ごと・辺ごとに 1 枚（カメラとの間に入った所だけ隠れるように）。中を向いた面
  //   いちばん下の段は明かりの影響を受けない（影も落ちない）。色は上半分が COLOR.wallFlat、半分から下は床に近いほど COLOR.wallFlatBottom（頂点の色で縦に変える）
  const mWallFlat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
  const flatTop = new THREE.Color(COLOR.wallFlat), flatBottom = new THREE.Color(COLOR.wallFlatBottom)
  const withFlatColors = g => {
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) c.lerpColors(flatBottom, flatTop, Math.min(1, (pos.getY(i) / TIER_H + 0.5) * 2)).toArray(col, i * 3)   // PlaneGeometry の y は -H/2〜H/2。真ん中の高さ（y = 0）から上は上の色
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }
  for (let t = 0; t < TIERS; t++) {
    for (let k = 0; k < TIER_SIDES[t]; k++) {
      const [x0, z0] = corner(k - 1, t), [x1, z1] = corner(k, t)
      const geo = new THREE.PlaneGeometry(Math.hypot(x1 - x0, z1 - z0), TIER_H, 1, t === 0 ? 2 : 1)   // いちばん下の段は真ん中の高さにも頂点（色の変わり目）
      const wall = new THREE.Mesh(t === 0 ? withFlatColors(geo) : geo, t === 0 ? mWallFlat : mWall)
      wall.position.set((x0 + x1) / 2, (t + 0.5) * TIER_H, (z0 + z1) / 2)
      wall.rotation.y = Math.atan2(-(x0 + x1), -(z0 + z1))   // 表（+z）を中心へ
      add(wall, true)
    }
  }

  // 真ん中の円柱（天井まで）
  add(new THREE.Mesh(new THREE.CylinderGeometry(PILLAR.r, PILLAR.r, H, PILLAR.seg).translate(0, H / 2, 0), mPillar), true, true)

  // 窓のアーチ: 2 段目から上の段ごと・辺ごとに、だいたい gap 間隔で均等に並べる（壁から 0.03m 浮かせた黒い板）。出入り口のある 1 段目には付けない
  {
    // 上の半円は外観の窓と同じく 2 つの直線だけ（てっぺんがとがった五角形）
    const r = WIN.w / 2, shape = new THREE.Shape()
    shape.moveTo(-r, 0); shape.lineTo(r, 0); shape.lineTo(r, WIN.h - r)
    shape.absarc(0, WIN.h - r, r, 0, Math.PI, false); shape.lineTo(-r, 0)
    const geo = new THREE.ShapeGeometry(shape, 1)
    const geos = []
    for (let t = 1; t < TIERS; t++) {
      const sides = TIER_SIDES[t], step = Math.PI * 2 / sides
      const rIn = tierR(t) * Math.cos(step / 2)
      const side = PANEL   // 辺の長さ（どの段も同じ）
      const n = Math.max(1, Math.floor(side / WIN.gap))
      const y = t * TIER_H + (TIER_H - WIN.h) / 2
      for (let k = 0; k < sides; k++) {
        const a = k * step   // 辺の真ん中の向き
        const rot = Math.atan2(-Math.cos(a), -Math.sin(a))
        const c = Math.cos(a), sn = Math.sin(a)
        for (let j = 0; j < n; j++) {
          const u = (j + 0.5) / n * side - side / 2   // 辺の真ん中からの横の位置
          const g = geo.clone().rotateY(rot)
          g.translate((rIn - 0.03) * c - u * sn, y, (rIn - 0.03) * sn + u * c)
          geos.push(g)
        }
      }
    }
    for (const g of geos) scene.add(new THREE.Mesh(g, mDark))   // 壁と一緒に隠すほど大きくないので solids には入れない

    // 円柱の窓: 上の方（いちばん上の段の高さの真ん中）に、円柱の面 1 つにつき 1 つ。色は壁と同じ（円柱から 0.03m 浮かせた板）
    //   CylinderGeometry の角は +z から +x へ回る角度 2π·i/seg にあるので、面の真ん中は (i + 0.5) 番目の角度
    const pIn = PILLAR.r * Math.cos(Math.PI / PILLAR.seg)   // 中心から円柱の面までの距離
    const py = (TIERS - 1) * TIER_H + (TIER_H - WIN.h) / 2
    const pgeos = []
    for (let i = 0; i < PILLAR.seg; i++) {
      const th = (i + 0.5) * Math.PI * 2 / PILLAR.seg
      pgeos.push(geo.clone().rotateY(th).translate((pIn + 0.03) * Math.sin(th), py, (pIn + 0.03) * Math.cos(th)))   // 表（+z）を外向きへ
    }
    const pw = new THREE.Mesh(mergeGeometries(pgeos), mWall)
    pw.receiveShadow = true   // 円柱の影の側では窓も暗く
    scene.add(pw)
  }

  // 壁の電球（BULB）: いちばん下の段の辺の真ん中ごと。group の原点 = 壁の面の上の腕の付け根、+z が部屋の内側
  {
    const B = BULB, sh = B.shade
    const bulbGeo = new THREE.SphereGeometry(B.r, 10, 8).scale(1, B.squash, 1)
    const shadeGeo = new THREE.CylinderGeometry(sh.top * Math.SQRT2, sh.bottom * Math.SQRT2, sh.h, 4, 1, true)
    const armGeo = new THREE.BoxGeometry(0.03, 0.03, B.arm).translate(0, 0, B.arm / 2)
    const cordGeo = new THREE.BoxGeometry(0.015, B.cord, 0.015)
    const mBulb = new THREE.MeshLambertMaterial({ color: B.color, emissive: B.glow, emissiveIntensity: B.glowIntensity })
    const mCord = new THREE.MeshLambertMaterial({ color: B.cordColor })
    const mShade = new THREE.MeshLambertMaterial({ color: B.shadeColor, side: THREE.DoubleSide, flatShading: true })
    for (let k = 0; k < SIDES; k++) {
      const a = k * STEP
      const g = new THREE.Group()
      g.position.set(R_IN * Math.cos(a), B.y, R_IN * Math.sin(a))
      g.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a))
      g.scale.setScalar(B.scale)
      const arm = new THREE.Mesh(armGeo, mCord)
      const cord = new THREE.Mesh(cordGeo, mCord)
      cord.position.set(0, -B.cord / 2, B.arm)
      // シェードと電球はコードの先（lamp の原点）から下げ、まとめて壁の側（-z）へ tilt 度傾ける
      //   シェードの上の端はコードの先の少し上（コードは上の穴を通る）。四角の辺を壁にそろえる。電球はシェードの下の端から drop だけ出す
      const lamp = new THREE.Group()
      lamp.position.set(0, -B.cord, B.arm)
      lamp.rotation.x = THREE.MathUtils.degToRad(B.tilt)   // +x 回りに回すと、下の端が -z（壁）の側へ向く
      const shade = new THREE.Mesh(shadeGeo, mShade)
      shade.position.y = 0.07 - sh.h / 2
      shade.rotation.y = Math.PI / 4
      const bulb = new THREE.Mesh(bulbGeo, mBulb)
      bulb.position.y = 0.07 - sh.h - B.drop + B.r * B.squash
      lamp.add(shade, bulb)
      for (const m of [arm, cord, shade]) m.castShadow = true
      g.add(arm, cord, lamp)
      scene.add(g)
    }
  }

  // ベンチ（BENCHES）
  for (const b of BENCHES) {
    const bench = createBench({ height: BENCH_BOUNDS.h * BENCH_K })
    bench.position.set(b.x, -BENCH_SINK, b.z)
    bench.rotation.y = b.rotY
    scene.add(bench)
    bench.traverse(o => { if (o.isMesh) { solids.push(o); o.castShadow = o.receiveShadow = true } })   // カメラとの間に入ったら隠す
  }

  // 出入り口のアーチ（東西南北）。原点 = 扉の下端の真ん中、+z が部屋の内側
  const exitDoors = {}
  {
    const geo = new THREE.ExtrudeGeometry(archShape(DOOR.w, DOOR.h), { depth: DOOR.t, bevelEnabled: false, curveSegments: 2 })
    geo.translate(0, 0, -DOOR.t / 2)
    for (const e of EXITS) {
      const door = new THREE.Group()
      door.position.set((R_IN - DOOR.t / 2) * Math.cos(e.a), 0, (R_IN - DOOR.t / 2) * Math.sin(e.a))
      door.rotation.y = Math.atan2(-Math.cos(e.a), -Math.sin(e.a))
      scene.add(door)
      const leaf = new THREE.Mesh(geo, mDoor)
      door.add(leaf)
      solids.push(leaf)   // カメラとの間に入ったら隠す（入ってすぐはカメラが扉の外側にある）
      addArchDoorGlow(door, { width: DOOR.w, height: DOOR.h, depth: DOOR.t, curveSegments: 2 })
      solids.push(door.userData.glow.halo)
      exitDoors[e.name] = door
    }
  }

  // 出入り口の前（中心から見てその向き、壁から 2.2m 以内・横に扉の幅＋0.6m 以内）にいれば、その名前
  const atExit = (p) => {
    for (const e of EXITS) {
      const c = Math.cos(e.a), s = Math.sin(e.a)
      const along = p.x * c + p.z * s, side = -p.x * s + p.z * c
      if (along > R_IN - 2.2 && Math.abs(side) < DOOR.w / 2 + 0.6) return e.name
    }
    return null
  }
  // 入ったときの位置と向き: 入った入り口と同じ方角の出入り口の内側に、部屋の中心を向いて立つ
  const spawnFor = (name) => {
    const e = EXITS.find(x => x.name === name) ?? EXITS[0]
    const d = R_IN - 1.6
    return { x: d * Math.cos(e.a), z: d * Math.sin(e.a), fwd: new THREE.Vector3(-Math.cos(e.a), 0, -Math.sin(e.a)) }
  }

  return {
    scene,
    solids,
    floorAt,
    resolve,
    outdoorSpeed: true,   // とても広いので、歩く速さは外と同じ（main.js の SPEED）
    seats: BENCHES,   // ベンチ（x, z が真ん中）。main.js が真ん中へ吸い付かせる
    seatAt,
    spawn: spawnFor('西'),
    spawnFor,
    exitDoor: exitDoors['西'],
    exitDoors,
    atExit,
  }
}
