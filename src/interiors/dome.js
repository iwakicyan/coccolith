import * as THREE from 'three'
import { domeGeometry } from '../../my-3d-parts/landmark/dome.js'
import { floorTexture, BABEL_FLOOR_TEX } from './floorTexture.js'

// ============================================================
//  岩のドーム（dome） 洞窟の中
//  壁は外観（my-3d-parts の landmark/dome.js。coccolith では 3 倍で置いている）の凸凹をそのまま内側から見たもの
//    外のくぼみの所は球の面に戻してふさぎ（domeGeometry の fillDent）、その正面（+z）の地面にカマボコ型の入口を置く
//    入口は光っていて、洞窟の明かりはこの入口だけ（入口の少し内側の点の光と、ごく弱いまわりの光）
//    地面は入口（y = 0）から奥へなだらかに下がる（RAMP m で DROP m）
//    入口まで戻ると自動で外へ出る（autoExit）
//  座標: 外観と同じ向き（原点 = ドームの底の円の中心、+z が正面）、単位は m（外観 × SCALE）
//  広さは外観の 1.5 倍（SCALE = 外観の倍率 3 × 1.5）。入口の大きさはそのまま。歩く速さは外と同じ（outdoorSpeed）
// ============================================================

const SCALE = 3 * 1.5   // coccolith で外観を置いている倍率（coccolith.js の DOME_SCALE = 3）の 1.5 倍
const ARCH = { w: 4, h: 4.5, color: 0xfff1d2 }   // 入口のカマボコ（幅・てっぺんまでの高さ (m)。下は四角、上は半円）
const ARCH_GAP = 0.4    // 入口を壁から内側へ離す (m)
const DROP = 1.5 * 1.5, RAMP = 14 * 1.5   // 地面が入口から奥へ下がる量と、下がりきるまでの距離 (m)。広さに合わせて 1.5 倍
const WALL_PAD = 0.8    // 壁（地面の高さの線）からさらに離す (m)。壁は内側へ傾いているので
const SPAWN_IN = 8      // 入ったときの、入口から奥への距離 (m)。後ろのカメラ（6m）が入口の外に出ないくらい
const EXIT_NEAR = 2.2   // 入口からこの距離 (m) まで来たら外へ出る
const COLOR = { wall: 0xa8765f, floor: 0x5b4a40, bg: 0x0b0908 }

// 多角形（[x, z] の並び）の中か
function inPoly(poly, x, z) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i]
    if ((az > z) !== (bz > z) && x < ax + (z - az) * (bx - ax) / (bz - az)) inside = !inside
  }
  return inside
}
// pos を多角形の中へ、辺から pad 以上内側に入れる
function keepInPoly(poly, pos, pad) {
  let best = Infinity, qx = 0, qz = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i]
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((pos.x - ax) * dx + (pos.z - az) * dz) / l2)) : 0
    const cx = ax + dx * t, cz = az + dz * t, d2 = (pos.x - cx) ** 2 + (pos.z - cz) ** 2
    if (d2 < best) { best = d2; qx = cx; qz = cz }
  }
  const inside = inPoly(poly, pos.x, pos.z), d = Math.sqrt(best)
  if (inside && d >= pad) return
  // 内へ向かう向き：中にいるときは近い点から自分へ、外にいるときは自分から近い点へ（ちょうど辺の上なら原点の向き）
  let nx = inside ? pos.x - qx : qx - pos.x, nz = inside ? pos.z - qz : qz - pos.z
  let nl = Math.hypot(nx, nz)
  if (nl < 1e-6) { nx = -qx; nz = -qz; nl = Math.hypot(nx, nz) || 1 }
  pos.x = qx + nx / nl * pad; pos.z = qz + nz / nl * pad
}

export function createDomeInterior() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COLOR.bg)

  // 壁：外観の形を内側から（外から見ると面の裏なので見えない。カメラが壁の外に出ても中が見える）
  const geo = domeGeometry({ fillDent: true, inside: true }).scale(SCALE, SCALE, SCALE)
  const wall = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: COLOR.wall }))
  scene.add(wall)
  const ground = geo.userData.groundPoly.map(([x, z]) => [x * SCALE, z * SCALE])   // 地面の高さ（y = 0）で壁と接する線
  const pa = geo.attributes.position
  const rim = Array.from({ length: 24 }, (_, k) => [pa.getX(200 + k), pa.getZ(200 + k)])   // 底のふち（地面の下）

  // 入口の位置：正面（x = 0）の壁が、地面からカマボコのてっぺんまでの高さでいちばん手前に来る所から ARCH_GAP 内側
  const ray = new THREE.Raycaster()
  let zWall = Infinity
  for (let y = 0.05; y <= ARCH.h + 0.3; y += 0.25) {
    ray.set(new THREE.Vector3(0, y, 0), new THREE.Vector3(0, 0, 1))
    const hit = ray.intersectObject(wall, false)[0]
    if (hit) zWall = Math.min(zWall, hit.point.z)
  }
  const Z_ENT = zWall - ARCH_GAP

  // 地面：入口から奥へなだらかに下がる
  const floorAt = (x, z) => {
    const t = THREE.MathUtils.clamp((Z_ENT - z) / RAMP, 0, 1)
    return -DROP * t * t * (3 - 2 * t)
  }
  {
    // 底のふちを囲む格子を作り、ふちの外の三角形を捨てる（入口のあたりの地面は壁の外まで出るが、壁に隠れて見えない）
    const half = Math.max(...rim.flat().map(Math.abs)) + 1, n = 64
    const g = new THREE.PlaneGeometry(half * 2, half * 2, n, n).rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, floorAt(p.getX(i), Math.min(p.getZ(i), Z_ENT)))
    const ix = g.index.array, keep = []
    for (let i = 0; i < ix.length; i += 3) {
      const cx = (p.getX(ix[i]) + p.getX(ix[i + 1]) + p.getX(ix[i + 2])) / 3
      const cz = (p.getZ(ix[i]) + p.getZ(ix[i + 1]) + p.getZ(ix[i + 2])) / 3
      if (inPoly(rim, cx, cz)) keep.push(ix[i], ix[i + 1], ix[i + 2])
    }
    g.setIndex(keep)
    g.computeVertexNormals()
    // バベルの床と同じざらざらの模様（floorTexture.js）。UV は m（上から見た x, z）にして、模様の大きさをバベルとそろえる
    const uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i))
    const tex = floorTexture(COLOR.floor)
    scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, bumpMap: tex, bumpScale: BABEL_FLOOR_TEX.bump })))
  }

  // 入口のカマボコ：光る板（光を受けない色）。原点 = 下の真ん中、表は洞窟の内側（-z）
  const archShape = new THREE.Shape()
  {
    const r = ARCH.w / 2, yTop = ARCH.h - r
    archShape.moveTo(-r, 0)
    archShape.lineTo(r, 0)
    archShape.lineTo(r, yTop)
    archShape.absarc(0, yTop, r, 0, Math.PI, false)
    archShape.lineTo(-r, 0)
  }
  const exitDoor = new THREE.Mesh(new THREE.ShapeGeometry(archShape, 24), new THREE.MeshBasicMaterial({ color: ARCH.color }))
  exitDoor.position.set(0, 0, Z_ENT)
  exitDoor.rotation.y = Math.PI
  scene.add(exitDoor)
  // まわりのにじみ（ひとまわり大きいカマボコを薄く重ねる）
  const halo = new THREE.Mesh(new THREE.ShapeGeometry(archShape, 24), new THREE.MeshBasicMaterial({ color: ARCH.color, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }))
  halo.scale.set(1.25, 1.12, 1)
  halo.position.z = 0.02   // 入口の板の少し内側（板の表の向き = 板の座標の +z が洞窟の内側）
  exitDoor.add(halo)

  // 明かり：入口のすぐ内側の点の光（入口のほうほど明るく、奥は暗い）と、ごく弱いまわりの光
  //   入口に近すぎると入口のまわりの壁が白く飛ぶので、3m 内側に置く
  const light = new THREE.PointLight(0xffe6c4, 700, 0, 2)   // 広くした分、奥が暗くなりすぎないよう 350 → 700
  light.position.set(0, ARCH.h * 0.55, Z_ENT - 3)
  scene.add(light)
  scene.add(new THREE.AmbientLight(0xffffff, 0.12))
  scene.add(new THREE.HemisphereLight(0xffe9cf, 0x2a2018, 0.2))

  return {
    scene,
    solids: [exitDoor],   // カメラと sabちゃんの間に入口の板が来たら隠す（壁は外から見えないので入れない）
    floorAt,
    resolve: (pos, r) => {
      keepInPoly(ground, pos, r + WALL_PAD)
      pos.z = Math.min(pos.z, Z_ENT - r)
    },
    // 入ったときは入口から SPAWN_IN 奥で、奥（-z）を向く
    spawn: { x: 0, z: Z_ENT - SPAWN_IN, fwd: new THREE.Vector3(0, 0, -1) },
    exitDoor,
    atExit: p => p.z > Z_ENT - EXIT_NEAR && Math.abs(p.x) < ARCH.w / 2 + 0.6,
    autoExit: true,
    outdoorSpeed: true,   // 広いので、歩く速さは外と同じ（バベルの塔と同じ。main.js の SPEED）
  }
}
