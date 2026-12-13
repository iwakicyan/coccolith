import * as THREE from 'three'
import { wallBulbMaker, WALL_BULB } from './wallBulb.js'
import { addDoorGlow } from '../doorGlow.js'

// ============================================================
//  塔（tou） 室内
//  外観（my-3d-parts の landmark/tou.js。coccolith では 2 倍で置いている）の形をそのまま中の空間にしたワンフロア
//    平面は 3×3 のマス目: 四隅のマスは天井が低く（外観の角ブロックの高さ）、各辺の真ん中のマスは天井の高いくぼみ（外観の辺のブロックの高さ）
//    真ん中は円筒の吹き抜けで、そのまま円錐の天井（外観の屋根）まで見上げられる
//    扉は外観と同じ、角（+x+z）の切り欠きの斜めの面の両開き。その斜めの面で部屋の角を切り落としてある
//  座標: 外観と同じ向き（原点 = 中心、+x+z の角に扉）、y=0 が床（地面と同じ高さ）。寸法は外観 × SCALE (m)
// ============================================================

const SCALE = 2   // coccolith で外観を置いている倍率
const S = v => v * SCALE

// 外観（tou.js）の寸法
const W = 9, C = 3.2, H_CORNER = 2.0, H_EDGE = 4.6, CYL_R = 2.7, H_CYL = 5.6, H_CONE = 5.0, NOTCH = 1.6, DOOR_H = 2.0, BASE_Y = 2
const DOOR_T = 0.06, DOOR_GAP = 0.02, DOOR_INSET = 0.2
const h = W / 2, m = h - C
const INNER = h - NOTCH, OUTER = h - NOTCH * 0.1
const DOOR_W = Math.SQRT2 * (OUTER - INNER) / 2 - DOOR_GAP / 2   // 扉 1 枚の幅

// 室内の寸法 (m)
const HALF  = S(h)                      // 壁の内側の半分の幅（9）
const ARM   = S(m)                      // 辺の真ん中のくぼみの半分の幅（2.6）
const R     = S(CYL_R)                  // 吹き抜けの半径（5.4）
const Y_LOW  = S(BASE_Y + H_CORNER)     // 四隅のマスの天井（8）
const Y_HIGH = S(BASE_Y + H_EDGE)       // くぼみの天井（13.2）
const Y_CYL  = S(BASE_Y + H_CYL)        // 吹き抜けの円筒の上端（15.2）。ここから円錐
const Y_TOP  = Y_CYL + S(H_CONE)        // 円錐のてっぺん（25.2）
const K = S(INNER + OUTER - Math.SQRT2 * (DOOR_INSET + DOOR_T))   // 扉の斜めの面: x + z = K（外観の扉の裏の面）
const DOOR = { w: S(DOOR_W), h: S(DOOR_H), t: 0.12, gap: S(DOOR_GAP) }
const DOOR_C = K / 2                    // 扉の真ん中（x = z = DOOR_C）
const SPAWN_IN = 6.5                    // 入ったときの、扉から奥への距離
const ARC_SEG = 48                      // 吹き抜けの円の分割数

// 床のライン（sshall と同じ。壁から dist のところを一周する明るいグレーの線）
const FLOOR_LINE = { dist: 1.0, width: 0.05, color: 0xd4d4d4 }

// 壁のレーン: 扉の斜めの面以外の外の壁の、床から y の高さに幅 width の帯。壁の角の cut 手前で切る
const WALL_LANE = { y: 5, width: 0.08, cut: 0.2, color: 0x49495c }

const COLOR = { wall: 0xf2efe8, floor: 0x5a5856, ceil: 0xe2ddd3, cone: 0xa08a85, door: 0x6b5a50, line: 0xc9c1b2 }

// 吹き抜けの円の上の点の角度（x = R cos a, z = R sin a）。均等な分割に、くぼみの縁（|x| または |z| = ARM）の角度を足す
const A_EDGE = Math.asin(ARM / R)       // くぼみの縁が円と交わる角度（軸から）
const ANG = (() => {
  const a = Array.from({ length: ARC_SEG }, (_, i) => i * Math.PI * 2 / ARC_SEG)
  for (let q = 0; q < 4; q++) a.push(q * Math.PI / 2 + A_EDGE, q * Math.PI / 2 - A_EDGE + Math.PI * 2 * (q === 0))
  return [...new Set(a.map(v => +(((v % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).toFixed(9)))].sort((p, q) => p - q)
})()
const ZC = R * Math.cos(A_EDGE)         // くぼみの縁（x = ±ARM）が円と交わる z

// 円の角度 a0 → a1 の間（両端は含まない）の点。a1 < a0 なら逆回り
function arc(a0, a1) {
  const lo = Math.min(a0, a1), hi = Math.max(a0, a1)
  const pts = ANG.filter(a => a > lo + 1e-6 && a < hi - 1e-6).map(a => [R * Math.cos(a), R * Math.sin(a)])
  return a1 < a0 ? pts.reverse() : pts
}
const rot = ([x, z], q) => { const a = q * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return [x * c - z * s, x * s + z * c] }

// 多角形を半平面 x + z <= k で切る（扉の斜めの面）
function clipChamfer(poly, k = K) {
  const inside = p => p[0] + p[1] <= k + 1e-9
  const out = []
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]
    if (inside(a)) out.push(a)
    if (inside(a) !== inside(b)) {
      const t = (k - a[0] - a[1]) / (b[0] + b[1] - a[0] - a[1])
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  })
  return out
}

// 当たり判定: 外の壁と扉の斜めの面の内側に押し戻す
function resolve(pos, r) {
  pos.x = Math.max(-HALF + r, Math.min(HALF - r, pos.x))
  pos.z = Math.max(-HALF + r, Math.min(HALF - r, pos.z))
  const over = (pos.x + pos.z) - (K - r * Math.SQRT2)
  if (over > 0) { pos.x -= over / 2; pos.z -= over / 2 }
}

export function createTouInterior() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x2a2724)
  // 明かり: まわりの光に、斜め上からの光と、円錐の天井の中の 1 点の光（吹き抜けの下ほど明るい）
  scene.add(new THREE.AmbientLight(0xffffff, 0.45))
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x8a7f72, 0.8))
  const key = new THREE.DirectionalLight(0xfff2e0, 1.1)
  key.position.set(-6, 20, -9)
  scene.add(key)
  const top = new THREE.PointLight(0xfff0dc, 450, 0, 2)
  top.position.set(0, Y_TOP - 4, 0)
  scene.add(top)

  // 面は少し奥へずらして描き、角に重なる輪郭線とのチラつきを防ぐ
  const surface = (color, side = THREE.FrontSide) => new THREE.MeshLambertMaterial({ color, side, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
  const mWall = surface(COLOR.wall), mFloor = surface(COLOR.floor), mCeil = surface(COLOR.ceil)
  const mCone = surface(COLOR.cone, THREE.BackSide)   // 円錐は中から見る
  const mDoor = new THREE.MeshLambertMaterial({ color: COLOR.door })
  const mLine = new THREE.LineBasicMaterial({ color: COLOR.line })

  const solids = []   // カメラの視線を遮ったら隠す対象
  const add = (mesh, outline = true) => {
    scene.add(mesh)
    solids.push(mesh)
    if (outline) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 20), mLine))   // 子にして一緒に隠れるように
    return mesh
  }
  // 壁の板: 床から見た線分 (x0, z0)→(x1, z1) の、高さ y0〜y1。表は部屋の真ん中の側
  const wall = (x0, z0, x1, z1, y0, y1) => {
    const len = Math.hypot(x1 - x0, z1 - z0)
    if (len < 1e-6 || y1 - y0 < 1e-6) return
    let nx = z1 - z0, nz = -(x1 - x0)
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
    if (nx * -mx + nz * -mz < 0) { nx = -nx; nz = -nz }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, y1 - y0), mWall)
    mesh.position.set(mx, (y0 + y1) / 2, mz)
    mesh.rotation.y = Math.atan2(nx, nz)
    add(mesh, false)   // 壁には輪郭線を付けない
  }
  // 天井（下向き）・床（上向き）の多角形。点は [x, z]
  const ceiling = (poly, y, mat = mCeil) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, z)))).rotateX(Math.PI / 2).translate(0, y, 0)   // 形の (x, y) → (x, z)、下向き
    add(new THREE.Mesh(g, mat))
  }

  // 床: 外の壁の正方形の、扉の角を斜めに切り落とした形
  const room = clipChamfer([[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]])
  {
    const g = new THREE.ShapeGeometry(new THREE.Shape(room.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2)   // 形の (x, y) → (x, -y)、上向き
    add(new THREE.Mesh(g, mFloor), false)
  }

  // 床のライン: 壁（扉の斜めの面も）から dist のところを一周する、幅 width の帯。部屋は凸なので、内側へずらした多角形 2 つの間
  {
    const inset = d => clipChamfer([[-HALF + d, -HALF + d], [HALF - d, -HALF + d], [HALF - d, HALF - d], [-HALF + d, HALF - d]], K - d * Math.SQRT2)
    const v2 = poly => poly.map(([x, z]) => new THREE.Vector2(x, -z))
    const shape = new THREE.Shape(v2(inset(FLOOR_LINE.dist - FLOOR_LINE.width / 2)))
    shape.holes.push(new THREE.Path(v2(inset(FLOOR_LINE.dist + FLOOR_LINE.width / 2))))
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: FLOOR_LINE.color }))
    m.position.y = 0.004
    scene.add(m)
  }

  // 外の壁: 辺ごとに、くぼみ（|t| < ARM）の所は高く、ほかは低い。扉の斜めの面は低い天井まで
  room.forEach((a, i) => {
    const b = room[(i + 1) % room.length]
    const axisX = Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(Math.abs(a[1]) - HALF) < 1e-6   // z = ±HALF の辺（x に沿う）
    const axisZ = Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(Math.abs(a[0]) - HALF) < 1e-6   // x = ±HALF の辺（z に沿う）
    if (!axisX && !axisZ) { wall(a[0], a[1], b[0], b[1], 0, Y_LOW); return }   // 扉の斜めの面
    const k = axisX ? 0 : 1   // 辺に沿って変わる座標
    const cuts = [a[k], b[k], -ARM, ARM].filter(v => v >= Math.min(a[k], b[k]) - 1e-9 && v <= Math.max(a[k], b[k]) + 1e-9).sort((p, q) => p - q)
    for (let j = 0; j < cuts.length - 1; j++) {
      const t0 = cuts[j], t1 = cuts[j + 1], mid = (t0 + t1) / 2
      const p0 = [...a], p1 = [...a]; p0[k] = t0; p1[k] = t1
      wall(p0[0], p0[1], p1[0], p1[1], 0, Math.abs(mid) < ARM ? Y_HIGH : Y_LOW)
    }
  })

  // 壁のレーン（WALL_LANE）: 扉の斜めの面以外の辺ごとに、角から cut 手前まで。壁の面から少し浮かせる。レーンの上に電球
  {
    const mLane = new THREE.MeshLambertMaterial({ color: WALL_LANE.color })
    const bulb = wallBulbMaker({ ...WALL_BULB, scale: WALL_BULB.scale / 3, shadeColor: WALL_LANE.color })   // BABEL の 1/3 の大きさ、シェードはレーンの色
    room.forEach((a, i) => {
      const b = room[(i + 1) % room.length]
      if (Math.abs(a[0] - b[0]) > 1e-6 && Math.abs(a[1] - b[1]) > 1e-6) return   // 扉の斜めの面
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) - WALL_LANE.cut * 2
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
      const nx = -Math.sign(Math.round(mx * 1e6) * (Math.abs(a[0] - b[0]) < 1e-6)), nz = -Math.sign(Math.round(mz * 1e6) * (Math.abs(a[1] - b[1]) < 1e-6))   // 部屋の内向き
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(len, WALL_LANE.width), mLane)
      lane.position.set(mx + nx * 0.005, WALL_LANE.y, mz + nz * 0.005)
      lane.rotation.y = Math.atan2(nx, nz)
      add(lane, false)
      // 電球（BABEL と同じ形。wallBulb.js）: レーンの上に 1 面 2 つずつ。端・電球・電球・端の間隔が 1:2:1 になるところ
      for (const t of [1 / 4, 3 / 4]) scene.add(bulb(a[0] + (b[0] - a[0]) * t, WALL_LANE.y, a[1] + (b[1] - a[1]) * t, nx, nz))
    })
  }

  // 四隅のマスの天井（低い）: 角のマスから吹き抜けの円を除いた形。扉の角は斜めに切る
  for (let q = 0; q < 4; q++) {
    let poly = [[ZC, ARM], [HALF, ARM], [HALF, HALF], [ARM, HALF], [ARM, ZC], ...arc(Math.PI / 2 - A_EDGE, A_EDGE)].map(p => rot(p, q))
    if (q === 0) poly = clipChamfer(poly)
    ceiling(poly, Y_LOW)
  }
  // くぼみの天井（高い）と、くぼみの両脇の壁（低い天井から高い天井まで）
  for (let q = 0; q < 4; q++) {
    const poly = [[ARM, ZC], [ARM, HALF], [-ARM, HALF], [-ARM, ZC], ...arc(Math.PI / 2 + A_EDGE, Math.PI / 2 - A_EDGE)].map(p => rot(p, q - 1))
    ceiling(poly, Y_HIGH)
    for (const sx of [-1, 1]) {
      const [p0, p1] = [[sx * ARM, ZC], [sx * ARM, HALF]].map(p => rot(p, q - 1))
      wall(p0[0], p0[1], p1[0], p1[1], Y_LOW, Y_HIGH)
    }
  }
  // 吹き抜けの円筒の壁: 下の端は、くぼみの上（|x| か |z| < ARM）は高い天井、ほかは低い天井。上の端は円錐の始まり
  ANG.forEach((a0, i) => {
    const a1 = i + 1 < ANG.length ? ANG[i + 1] : ANG[0] + Math.PI * 2
    const am = (a0 + a1) / 2
    const inArm = Math.min(Math.abs(R * Math.cos(am)), Math.abs(R * Math.sin(am))) < ARM
    wall(R * Math.cos(a0), R * Math.sin(a0), R * Math.cos(a1), R * Math.sin(a1), inArm ? Y_HIGH : Y_LOW, Y_CYL)
  })
  // 円錐の天井（中から見る）
  add(new THREE.Mesh(new THREE.ConeGeometry(R, Y_TOP - Y_CYL, ARC_SEG, 1, true).translate(0, (Y_CYL + Y_TOP) / 2, 0), mCone), false)

  // 扉（斜めの面の内側、両開き）。原点 = 扉の下端の真ん中、+z が部屋の内側
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(DOOR.w * 2 + DOOR.gap, DOOR.h, DOOR.t), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))   // 光る輪郭とタップの当たり（見えない）
  {
    const n = 1 / Math.SQRT2
    exitDoor.position.set(DOOR_C - n * (DOOR.t / 2 + 0.01), DOOR.h / 2, DOOR_C - n * (DOOR.t / 2 + 0.01))
    exitDoor.rotation.y = Math.atan2(-1, -1)   // +z を部屋の内側（-x-z）へ
    scene.add(exitDoor)
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR.w, DOOR.h, DOOR.t), mDoor)
      leaf.position.x = s * (DOOR.w + DOOR.gap) / 2
      leaf.add(new THREE.LineSegments(new THREE.EdgesGeometry(leaf.geometry), new THREE.LineBasicMaterial({ color: 0x3a3028 })))
      exitDoor.add(leaf)
      solids.push(leaf)
    }
    addDoorGlow(exitDoor)
  }

  const nx = -1 / Math.SQRT2   // 部屋の内向き（-x-z）の成分
  return {
    scene,
    solids,
    floorAt: () => 0,
    resolve,
    // 入ったときの位置と向き（扉から SPAWN_IN 奥、部屋の真ん中を向く）。後ろのカメラ（6m）が扉の外に出ないくらい奥
    spawn: { x: DOOR_C + nx * SPAWN_IN, z: DOOR_C + nx * SPAWN_IN, fwd: new THREE.Vector3(nx, 0, nx) },
    // 扉。前にいれば輪郭が光り、タップで外へ出られる
    exitDoor,
    atExit: (p) => (p.x + p.z) / Math.SQRT2 > K / Math.SQRT2 - 2.2 && Math.abs(p.x - p.z) / Math.SQRT2 < DOOR.w + 0.6,
  }
}
