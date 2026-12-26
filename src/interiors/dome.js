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
// 地面の跡：動いた所に、少し暗い帯を描いていく（外へ出たら消す）
//   地面をすっぽり覆う canvas（px 四方）に、STEP m ごとにぼかした丸（直径 WIDTH m、濃さ ALPHA）を重ねる。何度も通ると濃くなり、いちばん濃くて MAX_DARK
//   canvas を絵にして、地面の少し上に重ねた同じ形の板の透けぐあい（alphaMap）に使う。絵の送り直しは UPLOAD 秒に 1 回まで
const TRAIL = { px: 1024, width: 0.9, step: 0.12, alpha: 0.1, maxDark: 0.85, color: 0x000000, upload: 0.1 }
// sabちゃんのライトが当たった所の跡を消す：光の円錐の中の何本かの向きで地面に当たる所を出し、そこを少しずつ薄くする
//   1 回に「RATE × 経った秒」の濃さの黒を重ねる（4 で、照らされた真ん中あたりは 0.5 秒ほどでほぼ消える）。8m より遠いほど・円錐のふちほど弱く、REACH m より先は消さない
const ERASE = { rate: 4, reach: 20, rings: [0, 0.35, 0.7, 0.95], spokes: 12 }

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

  // 地面の跡（TRAIL）。canvas は黒で塗りつぶし、通った所を白くする（alphaMap は明るさを透けぐあいに使う）
  const trail = { canvas: null, ctx: null, tex: null, half: 1, mesh: null, last: null, dirty: false, wait: 0 }
  function clearTrail() {
    trail.ctx.globalCompositeOperation = 'source-over'
    trail.ctx.fillStyle = '#000'
    trail.ctx.fillRect(0, 0, TRAIL.px, TRAIL.px)
    trail.tex.needsUpdate = true
    trail.last = null
    trail.dirty = false
  }
  function stamp(x, z) {
    const k = TRAIL.px / (trail.half * 2), cx = (x + trail.half) * k, cz = (z + trail.half) * k, r = TRAIL.width / 2 * k
    const gr = trail.ctx.createRadialGradient(cx, cz, 0, cx, cz, r)
    gr.addColorStop(0, `rgba(255,255,255,${TRAIL.alpha})`)
    gr.addColorStop(0.6, `rgba(255,255,255,${TRAIL.alpha * 0.7})`)
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    trail.ctx.fillStyle = gr
    trail.ctx.fillRect(cx - r, cz - r, r * 2, r * 2)
  }
  // ライトの光の円錐が地面に当たる所の跡を薄くする（canvas の白の上に黒を薄く重ねる。削ると透けた所の色が残って alphaMap が変わらないので）
  const _u = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3()
  function eraseByLight({ pos, dir, angle }, dt) {
    _u.set(0, 1, 0).cross(dir); if (_u.lengthSq() < 1e-6) _u.set(1, 0, 0); _u.normalize()
    _w.crossVectors(dir, _u)
    const k = TRAIL.px / (trail.half * 2), ctx = trail.ctx
    for (const ring of ERASE.rings) {
      const a = angle * ring, n = ring === 0 ? 1 : ERASE.spokes
      for (let s = 0; s < n; s++) {
        const b = s / n * Math.PI * 2
        _d.copy(dir).multiplyScalar(Math.cos(a)).addScaledVector(_u, Math.sin(a) * Math.cos(b)).addScaledVector(_w, Math.sin(a) * Math.sin(b))
        if (_d.y > -0.02) continue   // 上向き・ほぼ水平の光は地面に当たらない
        // 地面（下がっているので 2 回だけ高さを合わせる）に当たる所
        let y = floorAt(pos.x, pos.z), t = 0
        for (let it = 0; it < 2; it++) { t = (y - pos.y) / _d.y; y = floorAt(pos.x + _d.x * t, pos.z + _d.z * t) }
        if (t <= 0 || t > ERASE.reach) continue
        const x = pos.x + _d.x * t, z = pos.z + _d.z * t
        const r = Math.max(0.6, t * Math.tan(angle) * 0.45) * k   // となりの向きの当たる所と重なるくらい
        const amt = Math.min(1, ERASE.rate * dt * (1 - 0.5 * ring * ring) * Math.min(1, 8 / Math.max(t, 8)))
        const cx = (x + trail.half) * k, cz = (z + trail.half) * k
        const gr = ctx.createRadialGradient(cx, cz, 0, cx, cz, r)
        gr.addColorStop(0, `rgba(0,0,0,${amt})`)
        gr.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = gr
        ctx.fillRect(cx - r, cz - r, r * 2, r * 2)
      }
    }
    trail.dirty = true
  }

  // 毎フレーム：前に描いた所から STEP m 以上動いたら、その間に STEP ごとに丸を描く。ライトが点いていれば、当たった所の跡を薄くする
  function updateTrail(pos, dt, light) {
    if (light) eraseByLight(light, dt)
    if (!trail.last) { trail.last = { x: pos.x, z: pos.z }; stamp(pos.x, pos.z); trail.dirty = true }
    const dx = pos.x - trail.last.x, dz = pos.z - trail.last.z, d = Math.hypot(dx, dz)
    if (d >= TRAIL.step) {
      const n = Math.floor(d / TRAIL.step)
      for (let i = 1; i <= n; i++) stamp(trail.last.x + dx * i * TRAIL.step / d, trail.last.z + dz * i * TRAIL.step / d)
      trail.last.x += dx * n * TRAIL.step / d; trail.last.z += dz * n * TRAIL.step / d
      trail.dirty = true
    }
    trail.wait -= dt
    if (trail.dirty && trail.wait <= 0) { trail.tex.needsUpdate = true; trail.dirty = false; trail.wait = TRAIL.upload }
  }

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

    // 地面の跡（TRAIL）を描く板：地面と同じ形で、UV は地面を覆う canvas の位置（x, z を -half〜half → 0〜1）
    const tg = g.clone(), tuv = tg.attributes.uv
    for (let i = 0; i < p.count; i++) tuv.setXY(i, (p.getX(i) + half) / (half * 2), 1 - (p.getZ(i) + half) / (half * 2))
    trail.canvas = document.createElement('canvas')
    trail.canvas.width = trail.canvas.height = TRAIL.px
    trail.ctx = trail.canvas.getContext('2d')
    trail.tex = new THREE.CanvasTexture(trail.canvas)
    trail.half = half
    trail.mesh = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({
      color: TRAIL.color, alphaMap: trail.tex, transparent: true, opacity: TRAIL.maxDark, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,   // 地面より手前に描く
    }))
    scene.add(trail.mesh)
    clearTrail()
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
    update: updateTrail,   // 動いた所に地面の跡を描く
    onExit: clearTrail,    // 外へ出たら跡を消す（次に入ったときはまっさら）
    outdoorSpeed: true,   // 広いので、歩く速さは外と同じ（バベルの塔と同じ。main.js の SPEED）
  }
}
