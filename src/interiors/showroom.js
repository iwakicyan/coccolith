import * as THREE from 'three'
import { createShowroom, showroomDoorPoints, updateShowroomKagu, showroomStyle, SHOWROOM, SHOWROOM_WALLS, SHOWROOM_WALL_COLORS, SHOWROOM_FLOOR_COLORS, SHOWROOM_LIGHT } from '../../my-3d-parts/landmark/showroom.js'
import { addShapeDoorGlow } from '../doorGlow.js'

// ============================================================
//  モデルルーム 室内（my-3d-parts の landmark/showroom.js。外観は coccolith で 2 倍の箱として置いている）
//  createShowroom でスタイルの部屋（床・壁・天井・家具・スイッチパネル）をそのまま作り、SCALE 倍して置く
//  座標: 部屋と同じ向き（原点 = 床の真ん中、+z が出入口の側）、y=0 が床。寸法は部屋 × SCALE (m)
//  当たり判定は壁（外形に沿った 8 枚。出入口も閉じた扉として壁扱い）と、床に置いた背の高さのある家具の外形の箱（片付けで消えるものは除く）
//  出入口の内側の黒い面に近づくと輪郭が光り、タップで外へ出る
//  スイッチパネル（出入口の右わき）はタップで使える（main.js が def.tap に画面のタップの光線を渡す）：
//    WALL / FLOOR は押した所に色を選ぶパネルを出す、WARM / BRIGHT は光の色・明るさを 5 段で、TIDY は散らかったものを隠す
//    変えたものは建物ごとに、ページを開いているあいだ残る（室内は一度作ったら使い回すので）
// ============================================================

const SCALE = 2   // coccolith で外観を置いている倍率
const { O, H, DOOR } = SHOWROOM
const WALL_T = 1                  // 壁の当たり判定の厚さ（外側へ）(m)
const LOW = 0.15                  // これより背の低い家具（敷物・くつ・散らばった物）は通り抜けられる（部屋の寸法 m）
const SMALL = 0.25                // 縦横ともこれより小さい家具も通り抜けられる（部屋の寸法 m）
const EXIT_DIST = 1.4             // 出入口からこの距離 (m) 以内で外へ出られる
const SPAWN_IN = 1.2              // 入ったときの、出入口から奥への距離 (m)

// pos(x, y, z) を当たり判定の箱の外へ押し戻す。r: sabちゃんの半径, h: 身長
function resolveIn(boxes, pos, r, h) {
  for (let pass = 0; pass < 2; pass++) {
    for (const [x0, x1, z0, z1, y0, y1] of boxes) {
      if (pos.y + h * 0.1 >= y1 || pos.y + h * 0.9 <= y0) continue
      const dl = pos.x - (x0 - r), dr = (x1 + r) - pos.x
      const dn = pos.z - (z0 - r), df = (z1 + r) - pos.z
      if (dl <= 0 || dr <= 0 || dn <= 0 || df <= 0) continue
      const m = Math.min(dl, dr, dn, df)
      if      (m === dl) pos.x = x0 - r
      else if (m === dr) pos.x = x1 + r
      else if (m === dn) pos.z = z0 - r
      else               pos.z = z1 + r
    }
  }
}

export function createShowroomInterior(style) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x1c1c22)
  // 作業台（my-3d-parts/workspace/showroom.html）と同じ光
  const amb = new THREE.AmbientLight(0xffffff, 1.5)
  scene.add(amb)
  const sun = new THREE.DirectionalLight(0xfff8f0, 1.7)
  sun.position.set(3, 9, 4.5)
  scene.add(sun)
  const fill = new THREE.DirectionalLight(0xd0e0ff, 0.6)
  fill.position.set(-4, 2, -3)
  scene.add(fill)

  const room = createShowroom({ style })
  room.scale.setScalar(SCALE)
  scene.add(room)
  room.updateMatrixWorld(true)
  const { shell, kagu } = room.userData

  // カメラとの間に入ったら隠すもの：壁・天井
  const solids = shell.children.filter(o => o.isMesh && (o.name === '壁' || o.name === '天井'))

  // 当たり判定の箱 [x0, x1, z0, z1, y0, y1]（m）
  const boxes = []
  const top = H * SCALE
  for (const w of SHOWROOM_WALLS) {
    const xs = [w.a[0], w.b[0]].map(v => v * SCALE), zs = [w.a[1], w.b[1]].map(v => v * SCALE)
    let [x0, x1] = [Math.min(...xs), Math.max(...xs)], [z0, z1] = [Math.min(...zs), Math.max(...zs)]
    if (w.n[0] > 0) x0 -= WALL_T; else if (w.n[0] < 0) x1 += WALL_T   // 部屋の外側へ厚みを付ける
    if (w.n[1] > 0) z0 -= WALL_T; else if (w.n[1] < 0) z1 += WALL_T
    boxes.push([x0, x1, z0, z1, 0, top])
  }
  const bb = new THREE.Box3()
  for (const m of kagu.children) {
    const mount = m.userData.mount
    if (!m.isMesh || m.userData.wall || m.userData.mess || mount === 'ceil' || mount === 'flat' || mount === 'wall') continue   // 片付けで消えるもの（mess）は通り抜けられる
    m.geometry.computeBoundingBox()
    bb.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)   // 本体だけ（子の、片付けで消える干した服などは入れない）
    if (bb.max.y < LOW * SCALE) continue
    if (bb.max.x - bb.min.x < SMALL * SCALE && bb.max.z - bb.min.z < SMALL * SCALE) continue
    boxes.push([bb.min.x, bb.max.x, bb.min.z, bb.max.z, 0, bb.max.y])
  }

  // 出入口の内側の黒い面（外に出る扉）。壁の穴の中に置き、輪郭を光らせる
  const doorGeo = new THREE.ShapeGeometry(new THREE.Shape(showroomDoorPoints()))
  const exitDoor = new THREE.Mesh(doorGeo, new THREE.MeshBasicMaterial({ color: 0x101014, side: THREE.DoubleSide }))
  exitDoor.scale.setScalar(SCALE)
  exitDoor.position.z = (O + SHOWROOM.T * 0.5) * SCALE
  scene.add(exitDoor)
  const halo = new THREE.ShapeGeometry(new THREE.Shape(showroomDoorPoints(0.06)))
  halo.translate(0, 0, 0.004)
  const outline = showroomDoorPoints(0).map(p => new THREE.Vector3(p.x, p.y, -0.004))
  outline.push(outline[0].clone())
  addShapeDoorGlow(exitDoor, { haloGeo: halo, outline })

  // ── スイッチパネル
  const st = showroomStyle(style)
  const panel = shell.userData.panel
  const state = { wall: st.wall, floor: st.floor, warm: 2, bright: 2, tidy: false }
  const sync = () => panel.userData.setState(state)
  const applyLight = () => {
    const c = new THREE.Color(SHOWROOM_LIGHT.warm[state.warm]), k = SHOWROOM_LIGHT.bright[state.bright]
    for (const l of [amb, sun, fill]) l.userData.base ??= l.intensity   // main.js が室内の明るさを掛けたあとの値を基準にする
    amb.color.copy(c); amb.intensity = amb.userData.base * k
    sun.color.copy(c).lerp(new THREE.Color(0xfff8f0), 0.3); sun.intensity = sun.userData.base * k
    fill.intensity = fill.userData.base * k
    sync()
  }
  const setColor = (key, c) => {
    state[key] = c
    if (key === 'wall') shell.userData.setWallColor(c); else shell.userData.setFloorColor(c)
    sync()
  }
  // 色を選ぶパネル（画面の上の HTML）。外をタップか Esc で閉じる
  const box = document.createElement('div')
  box.style.cssText = 'position:fixed;z-index:60;display:none;background:#fff;border-radius:12px;box-shadow:0 4px 18px rgba(0,0,0,.3);padding:10px;font:bold 12px sans-serif;color:#555'
  document.body.appendChild(box)
  const closeBox = () => { box.style.display = 'none' }
  window.addEventListener('pointerdown', e => { if (box.style.display !== 'none' && !box.contains(e.target)) closeBox() }, true)
  window.addEventListener('keydown', e => { if (e.key === 'Escape') closeBox() })
  const openBox = (key, x, y) => {
    const own = key === 'wall' ? st.wall : st.floor
    const list = key === 'wall' ? SHOWROOM_WALL_COLORS : SHOWROOM_FLOOR_COLORS
    const all = [own, ...list.filter(c => c.toLowerCase() !== own.toLowerCase())]
    const show = () => {
      box.innerHTML = `<div style="margin:0 2px 8px">${key === 'wall' ? 'WALL' : 'FLOOR'}</div>`
      const row = document.createElement('div')
      row.style.cssText = 'display:grid;grid-template-columns:repeat(4,36px);gap:8px'
      all.forEach(c => {
        const b = document.createElement('button')
        const on = c.toLowerCase() === state[key].toLowerCase()
        b.style.cssText = `width:36px;height:36px;border-radius:8px;cursor:pointer;background:${c};border:${on ? '3px solid #3a7bd5' : '1px solid #ccc'}`
        b.addEventListener('click', () => { setColor(key, c); show() })
        row.appendChild(b)
      })
      box.appendChild(row)
    }
    show()
    box.style.display = 'block'
    const r = box.getBoundingClientRect()
    box.style.left = Math.max(8, Math.min(x + 12, innerWidth - r.width - 8)) + 'px'
    box.style.top = Math.max(8, Math.min(y + 12, innerHeight - r.height - 8)) + 'px'
  }
  // 光線がスイッチに当たっていれば（手前に見えている壁・家具がなければ）押したスイッチ
  const panelHit = ray => {
    if (!panel.visible) return null
    const h = ray.intersectObjects(panel.userData.keys, false)[0]
    if (!h) return null
    const f = ray.intersectObjects([...solids, ...kagu.children], true).find(q => q.object.visible && q.object.isMesh)
    if (f && f.distance < h.distance - 0.01) return null
    return panel.userData.press(h.object)
  }
  const tap = (ray, e) => {
    const p = panelHit(ray)
    if (!p) return false
    if (p.key === 'wall' || p.key === 'floor') setTimeout(() => openBox(p.key, e.clientX, e.clientY))   // 閉じる処理（pointerdown）のあとで開く
    else if (p.key === 'tidy') { state.tidy = !state.tidy; updateShowroomKagu(kagu, shell, state.tidy); sync() }
    else { state[p.key] = Math.max(0, Math.min(4, state[p.key] + p.dir)); applyLight() }
    return true
  }
  sync()

  const doorX = DOOR.x * SCALE, doorZ = O * SCALE
  // カメラが出入口の壁より外（入った直後の後ろからの視点など）にいるあいだは、その壁と出入口・スイッチパネルを描かない
  //   壁は出入口の穴があるので、カメラと sabちゃんを結ぶ線が穴を抜けると main.js の「間に入った壁を隠す」では隠れない
  const frontWall = solids.find(o => o.userData.wall === 'front')
  let frontHidden = false
  scene.onBeforeRender = (renderer, sc, camera) => {
    const out = camera.position.z > doorZ
    if (out) { frontWall.visible = false; frontHidden = true }
    else if (frontHidden) { frontWall.visible = true; frontHidden = false }   // 自分で隠したときだけ戻す（ほかは main.js が戻す）
    exitDoor.visible = panel.visible = !out
  }
  return {
    tap,
    hoverable: ray => !!panelHit(ray),
    onExit: closeBox,
    scene,
    solids,
    floorAt: () => 0,
    resolve: (pos, r, h) => resolveIn(boxes, pos, r, h),
    // 入ったときの位置と向き（出入口の内側、奥向き）
    spawn: { x: doorX, z: doorZ - SPAWN_IN - 0.6, fwd: new THREE.Vector3(0, 0, -1) },
    exitDoor,
    atExit: (p) => Math.abs(p.x - doorX) < DOOR.w * SCALE / 2 + 0.3 && doorZ - p.z < EXIT_DIST,
  }
}
