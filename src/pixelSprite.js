import * as THREE from 'three'
import { rand } from './util.js'
import { createBlobShadows, polygonShadow } from './blobShadow.js'
import { createFloatNotes } from './floatNotes.js'

// ============================================================
//  8 方向スプライト — ドット絵 1 枚の板を立て、見る角度で絵を差し替える（昔の 3D ゲームのキャラクターの出し方）
//  絵のデータ（pixelArt/sprites/sinkichi.js の形。8sprite の txt からは scripts/import-sprite.mjs で書き出せる）:
//    { count, cx, drawnSide, poses: { <ポーズ名>: { fps, views: { front, frontSide, side, backSide, back, top } } } }
//    斜め前・斜め後ろ（frontSide / backSide）のない絵は 4 方向にして、見る角度を 90° ごとに区切る（pixelArt/sprites/satoukuma.js の形）
//    真横（side）のない絵は 6 方向にして、見る角度を 60° ごとに区切る（斜め前から斜め後ろへ直に切り替える。pixelArt/sprites/abi.js の形）
//    count: 何匹出すか（main.js が使う）
//    scale: 大きさの倍率（ドット 1 つの大きさにかける。なければ 1。main.js が使う）
//    views の各方向はコマの配列。コマ = { palette, width, height, grid }（ドット絵エディタの書き出しそのまま）
//    flipped(コマ) で左右反転したコマにできる（1 枚の絵を 2 コマ目に使い回すとき）
//    cx: 物体の中心の列（左から）。幅の違う絵もこの列でそろえる
//    drawnSide: 斜め前・真横・斜め後ろの絵が物体のどちら側から見た絵か（'left' / 'right'）
//    fps: コマ送りの速さ（コマが 1 枚なら要らない）
//    sink: 側面の絵の高さ（いちばん上のドットから足元まで）のこの割合だけ地面に埋める（なければ埋めない。main.js が使う）
//    bob: 歩くあいだ、側面の絵の高さのこの割合だけ浮き沈みする（なければしない）
//    anywhere: true なら陸でも海でも出て、海に入っても向きを変えない（海底を歩く）
//    poses に swim があれば、陸に出て、海に入っても向きを変えずに海面を泳ぐ（海の上では swim のポーズ。止まっていても水をかく）
//    swimSink: 泳ぐとき、側面の絵の高さのこの割合だけ海面より下に沈める（なければ 0.35）
//    sea: true なら海にだけ出て、陸に上がらない（前が浅瀬なら向きを変える）。いつも海面から swimSink だけ沈めて浮かべ、ポーズは walk のまま
//         缶はもらわない（陸の sabちゃんについていけないので）。天面の板は海面のすぐ上に置く
//    nearSea: sea のとき、count のうちこの数をスポーン地点から 20〜80m の海に出す（見た目の確認用。なければ 0）
//    topEnds: 正面・背面から見ているとき、天面に切り替える見下ろす角度（度。[入る, 戻る]）。なければ側面と同じ TOP_ENTER・TOP_LEAVE
//             寝そべった形のように、正面・背面の絵が見下ろすと早めに不自然になる絵に使う。正面・背面はカメラの向きが前後からそれぞれ 22.5° 以内（8 方向）
//    day: true なら星の x プラス側（昼側。kani.js と同じ）にだけ出て、昼側から出そうになったら（向きの x が DAY_X より小さい）x プラスのほうへ向きを変える
//    migrate: 集まる先の名前（'gojunoto' など）。時刻によってそこへ集まって散らばる（createPixelSpriteWalkers に渡す migrations。migration.js）
//    near: true なら見た目の確認用にスポーン地点の近くに出す
//    home / homeRadius: 出る場所の名前（createPixelSpriteWalkers に渡す homes）とその半径 (m)。その内側に出て、外へ出そうになったら中へ向きを変える
//    bgm / bgmRadius: sabちゃんがキャラからこの距離 (m) 以内にいるあいだ、bgm の名前の曲を流す（main.js が使う。sfx.js の setMusic・MUSIC_TRACKS）
//    notes: ♪ の絵（コマ）。あれば頭のあたりから ♪ をふわふわ飛ばす（floatNotes.js。大きさはドットの大きさを絵と同じにする）
//    notesScale: ♪ の大きさにかける倍率（なければ 1。scale で大きくした絵の ♪ をほかのキャラの ♪ の大きさに戻すときなど）
//    idleAnim: true なら立ち止まっているあいだも walk のコマを回す（sit は使わない）
//    shadow: { w, l, dz, sides } があれば足元に擬似的な影（ダークグレーの多角形の板。blobShadow.js）を置く。幅・前後の長さ・前へずらす量 (m)・角の数（なければ 8）
//  側面: 板は縦軸まわりだけ回って常にカメラの方を向く。オブジェクトの前の向きとカメラのいる方向の角度を 45°（4 方向なら 90°）ごとに区切って絵を選ぶ
//        反対側の 3 方向（4 方向なら真横）は描いた側の絵を左右反転して使う
//        側面の絵でいちばん下にあるドットの行を地面に合わせる
//  天面: カメラが TOP_ENTER より高い角度から見下ろしたら、立てた板を隠して地面と平行な板に top の絵を出す（オブジェクトの向きと一緒に回る）
//        top は前が画像の上、物体の右が画像の右
//  絵はすべて 1 枚のテクスチャに並べ、板の UV を差し替えて切り替える
//  空を飛ぶもの（pixelArt/flyers/airplane.js の形。views に bottom があるもの）:
//    側面の絵を見る高さで 3 段に分ける: 見上げる（below〜）・水平（front など）・見下ろす（above〜）。どの段も 8 方向
//    側面の板はカメラを追わず、選んだ絵の角度（45° ごとの向きと、段ごとの傾き BAND_TILT）に向けたままにする
//    （カメラを動かしても絵が一緒に回って見えないよう、絵が変わるまで機体と一緒に止まっている）。真下から見上げたら bottom の絵（前が画像の上、見上げたまま見える向き）を地面と平行な板に出す
//    絵はマスの上下左右のまん中にそろえ、物体の中心を板のまん中にする（cx は使わない）
//  板の法線はどちらも「上」に向け、向きを変えても明るさが変わらず、その場所の地面と同じように太陽で照らされるようにする
// ============================================================

const VIEWS = ['front', 'frontSide', 'side', 'backSide', 'back', 'top']
const isSideView = view => /side$/i.test(view)   // 斜め前・真横・斜め後ろ（段つきの belowSide なども）
// 空を飛ぶものの段（-1: 見上げる / 0: 水平 / 1: 見下ろす）→ 絵の名前
const BANDS = { [-1]: 'below', 0: '', 1: 'above' }
const bandView = (band, view) => BANDS[band] ? BANDS[band] + view[0].toUpperCase() + view.slice(1) : view
// 角度の区切りの余裕（カメラが区切りの中心から半分の角度よりこれだけ余計に離れたら隣の絵へ。境目でちらつかないようにする）
const SECTOR_MARGIN = THREE.MathUtils.degToRad(4)
const TOP_ENTER = THREE.MathUtils.degToRad(60)   // 見下ろす角度がこれを超えたら天面に
const TOP_LEAVE = THREE.MathUtils.degToRad(55)   // 天面からこれより下がったら側面に戻す
const FLY_FLAT_ENTER = THREE.MathUtils.degToRad(45)   // 空を飛ぶもの: 見上げる・見下ろす角度がこれを超えたら真下・天面の絵に（歩くものより広く）
const FLY_FLAT_LEAVE = THREE.MathUtils.degToRad(40)   // 真下・天面からこれより浅くなったら側面に戻す
const BAND_ENTER = THREE.MathUtils.degToRad(22)  // 空を飛ぶもの: 見上げる・見下ろす角度がこれを超えたら下方・上からの絵に
const BAND_LEAVE = THREE.MathUtils.degToRad(16)  // これより水平に近づいたら水平の絵に戻す
const BAND_TILT  = THREE.MathUtils.degToRad(33)  // 下方・上からの絵の板を傾ける角度（その段 22°〜45° のまん中あたり）
const SELF_LIGHT = 0.4   // 日の当たらないところでも絵が見えるよう、絵の色をこの割合だけ自分で光らせる
// 側面の向き番号（カメラが前から左回りに 45°（4 方向なら 90°）ずつ。負は右側）→ 使う絵と、物体の左側から見ているか
const SECTOR_VIEW_8 = {
  0: ['front', false], [-1]: ['frontSide', false], [-2]: ['side', false], [-3]: ['backSide', false],
  1: ['frontSide', true], 2: ['side', true], 3: ['backSide', true], 4: ['back', false], [-4]: ['back', false],
}
// 真横のない 6 方向（60° ずつ。斜め前から斜め後ろへ直に切り替える）
const SECTOR_VIEW_6 = {
  0: ['front', false], [-1]: ['frontSide', false], [-2]: ['backSide', false],
  1: ['frontSide', true], 2: ['backSide', true], 3: ['back', false], [-3]: ['back', false],
}
const SECTOR_VIEW_4 = {
  0: ['front', false], [-1]: ['side', false], 1: ['side', true], 2: ['back', false], [-2]: ['back', false],
}

export const flipped = frame => ({ ...frame, flip: !frame.flip })

// 絵 1 組ぶんのテクスチャとマテリアル（同じ絵のスプライトはこれを共有する）
function buildSheet(art) {
  const { drawnSide, poses } = art
  const flying = Object.values(poses).every(p => p.views.bottom)
  const eight = Object.values(poses).every(p => p.views.frontSide)
  const dirs = !eight ? 4 : Object.values(poses).every(p => p.views.side) ? 8 : 6   // 真横がなければ 6 方向
  const views = flying ? Object.keys(Object.values(poses)[0].views) : dirs === 8 ? VIEWS : dirs === 6 ? VIEWS.filter(v => v !== 'side') : ['front', 'side', 'back', 'top']
  const cxOf = f => flying ? Math.floor(f.width / 2) : art.cx
  // 同じ絵（grid）は 1 回だけ描く
  const grids = new Map()
  for (const pose of Object.values(poses)) for (const view of views) for (const f of pose.views[view]) grids.set(f.grid, f)
  const frames = [...grids.values()]
  // マスの大きさ: 中心 cx を左右の真ん中にして、どの絵もはみ出さない幅
  const cw = 2 * Math.max(...frames.map(f => Math.max(cxOf(f), f.width - cxOf(f))))
  const ch = Math.max(...frames.map(f => f.height))
  // 足元: 側面の絵でいちばん下にあるドットの行（空を飛ぶものは使わない）。head: いちばん上にあるドットの行
  let foot = 0, head = ch
  if (!flying) for (const pose of Object.values(poses)) for (const view of views) {
    if (view === 'top') continue
    for (const f of pose.views[view]) f.grid.forEach((row, y) => {
      if (!row.some(n => f.palette[n])) return
      foot = Math.max(foot, y)
      head = Math.min(head, y)
    })
  }

  // 絵と絵の間は 1 px 空けて、隣の絵のドットがにじまないようにする
  const cols = Math.ceil(Math.sqrt(frames.length))
  const cv = document.createElement('canvas')
  cv.width = cols * (cw + 1)
  cv.height = Math.ceil(frames.length / cols) * (ch + 1)
  const ctx = cv.getContext('2d')
  const cellOf = new Map()
  frames.forEach((f, i) => {
    const ox = (i % cols) * (cw + 1), oy = Math.floor(i / cols) * (ch + 1)
    const dx = ox + cw / 2 - cxOf(f)
    const dy = oy + (flying ? Math.floor((ch - f.height) / 2) : 0)
    f.grid.forEach((row, y) => row.forEach((n, x) => {
      if (!f.palette[n]) return
      ctx.fillStyle = f.palette[n]
      ctx.fillRect(dx + x, dy + y, 1, 1)
    }))
    // UV（テクスチャは上下反転して貼られるので v は下から）
    cellOf.set(f.grid, { u0: ox / cv.width, u1: (ox + cw) / cv.width, v0: 1 - (oy + ch) / cv.height, v1: 1 - oy / cv.height })
  })
  // ポーズ → 方向 → コマごとの { cell, mirror }。描いた側と反対の側面は、あとで見る側に合わせてもう一度反転する
  const looks = {}
  for (const [name, pose] of Object.entries(poses)) {
    looks[name] = { fps: pose.fps ?? 0, views: {} }
    for (const view of views) looks[name].views[view] = pose.views[view].map(f => ({
      cell: cellOf.get(f.grid), mirror: !!f.flip !== (drawnSide === 'left' && isSideView(view)),
    }))
  }

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = tex.minFilter = THREE.NearestFilter
  tex.generateMipmaps = false
  const mat = new THREE.MeshLambertMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: SELF_LIGHT, alphaTest: 0.5, side: THREE.DoubleSide,
  })
  return {
    mat, looks, flying, aspect: cw / ch,
    topEnds: art.topEnds ? art.topEnds.map(d => THREE.MathUtils.degToRad(d)) : null, footFrac: flying ? 0.5 : (ch - 1 - foot) / ch, cellHeight: ch,
    bodyFrac: flying ? 1 : (foot - head + 1) / ch,
    sectorAngle: 2 * Math.PI / dirs, sectorView: dirs === 8 ? SECTOR_VIEW_8 : dirs === 6 ? SECTOR_VIEW_6 : SECTOR_VIEW_4,
  }
}

// 板の UV を絵 cell に合わせる（mirror: 左右反転）。PlaneGeometry の頂点は 左上・右上・左下・右下 の順
function setCell(geo, cell, mirror) {
  const a = mirror ? cell.u1 : cell.u0, b = mirror ? cell.u0 : cell.u1
  const uv = geo.attributes.uv
  uv.setXY(0, a, cell.v1); uv.setXY(1, b, cell.v1)
  uv.setXY(2, a, cell.v0); uv.setXY(3, b, cell.v0)
  uv.needsUpdate = true
}

function upNormals(geo, up) {
  const n = geo.attributes.normal
  for (let i = 0; i < n.count; i++) n.setXYZ(i, ...up)
}

const _cam = new THREE.Vector3()

// sheet: buildSheet の戻り値 / height: 絵 1 マスの高さ (m) / topLift: 天面の板を置く高さ (m)
function createSprite(sheet, height, topLift) {
  const group = new THREE.Group()   // 原点 = 足元（空を飛ぶものは物体の中心）、local Y = 上、local Z = オブジェクトの前
  const w = height * sheet.aspect

  const sideGeo = new THREE.PlaneGeometry(w, height).translate(0, height * (0.5 - sheet.footFrac), 0)
  upNormals(sideGeo, [0, 1, 0])
  const sideMesh = new THREE.Mesh(sideGeo, sheet.mat)
  sideMesh.rotation.order = 'YXZ'   // 左右に回してから上下に傾ける
  group.add(sideMesh)

  // 天面: 絵の上 → 前（+Z）、絵の右 → オブジェクトの右（-X）、法線 → 上（+Y）
  const topGeo = new THREE.PlaneGeometry(w, height)
  upNormals(topGeo, [0, 0, 1])
  const topMesh = new THREE.Mesh(topGeo, sheet.mat)
  topMesh.setRotationFromMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)))
  topMesh.position.y = topLift
  topMesh.visible = false
  group.add(topMesh)

  // 真下（空を飛ぶものだけ）: 絵の上 → 前（+Z）、絵の右 → オブジェクトの左（+X。下から見上げるので左右が天面と逆）、法線 → 下（-Y）
  let bottomGeo = null, bottomMesh = null
  if (sheet.flying) {
    bottomGeo = new THREE.PlaneGeometry(w, height)
    upNormals(bottomGeo, [0, 0, -1])
    bottomMesh = new THREE.Mesh(bottomGeo, sheet.mat)
    bottomMesh.setRotationFromMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)))
    bottomMesh.visible = false
    group.add(bottomMesh)
  }

  const back = Math.round(Math.PI / sheet.sectorAngle)   // 真後ろの向き番号
  const hold = sheet.sectorAngle / 2 + SECTOR_MARGIN
  let sector = null, flat = null, band = 0, shown = ''

  // group の位置・向きを決めたあとに呼ぶ。pose: ポーズ名 / step: 何コマ目か（コマ数で回る）
  function face(camera, pose, step) {
    group.updateMatrixWorld()
    group.worldToLocal(camera.getWorldPosition(_cam))
    const yaw  = Math.atan2(_cam.x, _cam.z)   // 0 = 前から、正 = オブジェクトの左側（+X）から
    const elev = Math.atan2(_cam.y - topLift, Math.hypot(_cam.x, _cam.z))

    // 天面・真下の板に出すか（flat: 'top' / 'bottom' / null）
    //   topEnds があれば、正面・背面から見ているときは別の角度で（前後からの向きは yaw そのもので見る）
    const ends = sheet.topEnds && (Math.abs(yaw) < sheet.sectorAngle / 2 || Math.abs(yaw) > Math.PI - sheet.sectorAngle / 2)
    const [enter, leave] = sheet.flying ? [FLY_FLAT_ENTER, FLY_FLAT_LEAVE] : ends ? sheet.topEnds : [TOP_ENTER, TOP_LEAVE]
    const up   = elev > (flat === 'top' ? leave : enter)
    const down = sheet.flying && elev < -(flat === 'bottom' ? leave : enter)
    flat = up ? 'top' : down ? 'bottom' : null
    topMesh.visible = flat === 'top'
    if (bottomMesh) bottomMesh.visible = flat === 'bottom'
    sideMesh.visible = !flat

    if (!flat) {
      // 空を飛ぶものは見る高さで段を選ぶ
      if (sheet.flying && (band === 0 || band * elev < BAND_LEAVE)) band = elev > BAND_ENTER ? 1 : elev < -BAND_ENTER ? -1 : 0
      let d = Math.abs(yaw - (sector ?? 0) * sheet.sectorAngle)
      if (d > Math.PI) d = 2 * Math.PI - d
      if (sector === null || d > hold) {
        let s = Math.round(yaw / sheet.sectorAngle)
        if (s === -back) s = back
        sector = s
      }
      // 歩くものは板を常にカメラへ向ける。空を飛ぶものは選んだ絵の向き・段の傾きに止めておく
      if (sheet.flying) sideMesh.rotation.set(-band * BAND_TILT, sector * sheet.sectorAngle, 0)
      else sideMesh.rotation.set(0, yaw, 0)
    }

    const [view, fromLeft] = flat ? [flat, false] : sheet.sectorView[sector]
    const frames = sheet.looks[pose].views[sheet.flying && !flat ? bandView(band, view) : view]
    const i = step % frames.length
    const key = `${pose}/${view}/${band}/${fromLeft}/${i}`
    if (key === shown) return
    shown = key
    setCell(flat === 'top' ? topGeo : flat === 'bottom' ? bottomGeo : sideGeo, frames[i].cell, frames[i].mirror !== fromLeft)
  }

  return { group, face }
}

// ------------------------------------------------------------
//  地面をうろうろするスプライト（歩き方は lightHeads.js と同じ。ときどき立ち止まる）
//  歩いている間は絵の walk のポーズをコマ送りし、立ち止まったら sit のポーズにする（sit がなければ walk の 1 コマ目で止まる）
//  陸のランダムな地点に出て、行き先を決めずに歩きまわる（海に当たったら向きを変える）
// ------------------------------------------------------------
const TURN_MAX    = 1.0   // 曲がる速さの上限 (rad/s)
const TURN_CHANGE = 1.0   // 曲がる速さが変わる時間のめやす (s)
const WALK_TIME   = [3, 7]   // 歩く時間 (s)
const STOP_TIME   = [2, 6]   // 立ち止まる時間 (s)
// 地面を測る間隔 (m)。毎フレーム測ると重いので、この距離だけ先を 1 回測り、そこまでの高さは前に測った高さとのあいだをならす
// 海もこの距離だけ先で見つけて向きを変える
const PROBE_STEP  = 0.5
const BOB_HZ      = 0.8   // 浮き沈みの速さ（1 秒に何回）
const NEAR_DIST   = [4, 10]   // near の絵をスポーン地点から離す距離 (m)
const NEAR_SPREAD = THREE.MathUtils.degToRad(60)   // near の絵をスポーンの正面から左右にこの角度までの範囲に出す
const SEA_DEPTH   = 0.8   // sea の絵: 水深がこれより深い所に出す (m)
const SEA_TURN_DEPTH = 0.5   // sea の絵: 前の水深がこれより浅ければ向きを変える (m)
const SEA_NEAR    = [20, 80]   // nearSea の絵をスポーン地点から離す距離 (m)
const DAY_X       = 0.15   // day の絵: 向き（星の中心から。長さ 1）の x がこれより大きい所にいる（kani.js と同じ）
const PLUS_X      = new THREE.Vector3(1, 0, 0)

const _right = new THREE.Vector3()
const _axis  = new THREE.Vector3()
const _next  = new THREE.Vector3()
const _m     = new THREE.Matrix4()
const _to    = new THREE.Vector3()
const _head  = new THREE.Vector3()
// sabちゃんが缶を持っていると、WATCH_DIST (m) 以内のキャラは立ち止まって sabちゃんの方を向き続ける
// 缶をもらったキャラは、sabちゃんから FOLLOW_DIST (m) より離れたら sabちゃんの方へ歩き、FOLLOW_DIST の所で止まる（それより近ければその場で sabちゃんの方を向く）
// sabちゃんが止まっているあいだは、FOLLOW_DIST の内側をふつうに歩き回る
export const WATCH_DIST = 10
const WATCH_TURN  = Math.PI * 1.5   // 向きを変える速さ (rad/s)
const FOLLOW_DIST = 5
const FOLLOW_GAIN = 2               // FOLLOW_DIST より離れた分 × これ (m/s) で近づく（followSpeed まで）
const FOLLOW_ROAM_EDGE  = 1          // sabちゃんが止まっているとき、FOLLOW_DIST のこれだけ手前から内側へ向きを変える (m)
const FOLLOW_ROAM_SLACK = 1         // 歩き回っていて FOLLOW_DIST からこれよりはみ出したら、sabちゃんの方へ戻る (m)
// fwd を dir まわりに回して to（接平面の向き）へ、1 フレームに最大 maxAng だけ寄せる
function turnToward(dir, fwd, to, maxAng) {
  const ang = Math.atan2(_axis.crossVectors(fwd, to).dot(dir), fwd.dot(to))
  fwd.applyAxisAngle(dir, Math.max(-maxAng, Math.min(maxAng, ang)))
}
// dir から target（どちらも単位ベクトル）への接平面の向きを out に入れる
function tangentTo(dir, target, out) {
  return out.copy(target).addScaledVector(dir, -target.dot(dir)).normalize()
}

// art: 絵のデータ / count: 数 / dot: ドット 1 つの大きさ (m) / speed: 歩く速さ (m/s) / radius: 惑星の半径 (m)
// getGround(dir): 単位ベクトル dir の地点の地面の高さ（惑星中心から m） / waterLevel: 地面がこれより低ければ海 (m)
// getSeaLevel(dir): dir の地点の海面の高さ（惑星中心から m。潮でずれる。泳ぐ絵だけが使う。なければ waterLevel）
// spawn: { dir, fwd } スポーン地点とその正面（絵が near のとき、この近くに出す）
// migrations: 集まる先の名前 → 時刻で集まって散らばる動き（migration.js の createMigration）。絵の migrate の名前のものを使う
// carrier: 上に乗れる動く台（gondola・gondeer。main.js の rideCarrier）。measure が足元の台の回った分（delta）を on に入れるので、乗っている子はその分だけ一緒に運び、
//          台の近く（near）では足元の高さを毎フレーム測り直す（台が下に来たら乗り、去ったら下りる）
export function createPixelSpriteWalkers({ scene, art, count, dot, speed, radius, getGround, waterLevel, getSeaLevel = () => waterLevel, spawn, migrations = {}, homes = {}, carrier = null, followSpeed = speed }) {
  const home = art.home ? homes[art.home] ?? null : null
  const homeR = art.homeRadius ?? 40
  const mig = art.migrate ? migrations[art.migrate] ?? null : null
  const sheet = buildSheet(art)
  const height = sheet.cellHeight * dot
  const body = sheet.bodyFrac * height   // 側面の絵のいちばん上のドットから足元までの高さ (m)
  const sink = (art.sink ?? 0) * body
  const bob = (art.bob ?? 0) * body
  const isWater = g => !art.anywhere && g < waterLevel
  const sea = !!art.sea   // 海にだけ出て浮かぶ
  const deep = (dir, g, depth) => getSeaLevel(dir) - g > depth
  const day = !!art.day   // 昼側にだけいる
  const swims = !!sheet.looks.swim   // 海に入って泳ぐ
  const swimSink = (art.swimSink ?? 0.35) * body
  const restPose = sheet.looks.sit ? 'sit' : 'walk'
  const walkers = []
  // 足元の影（絵に shadow があるときだけ。全員ぶんを 1 回で描く）
  const sc = art.scale ?? 1
  const shadows = art.shadow && count > 0
    ? createBlobShadows({ scene, count, name: '影', pts: polygonShadow(art.shadow.w * sc, art.shadow.l * sc, (art.shadow.dz ?? 0) * sc, art.shadow.sides ?? 8) })
    : null

  for (let i = 0; i < count; i++) {
    // 天面の板は地面から出ている部分のまん中あたりの高さに置く
    const sprite = createSprite(sheet, height, sea ? swimSink + 0.05 * body : sink ? sink + (body - sink) * 0.5 : height * 0.5)
    const dir = new THREE.Vector3()
    let ground
    if (sea) {
      // 水深 SEA_DEPTH より深い海に当たるまで引き直す。はじめの nearSea 匹はスポーン地点から SEA_NEAR の距離で探す
      const near = i < (art.nearSea ?? 0) && spawn
      for (let n = 0; n < 500; n++) {
        if (near && n < 300) {
          _next.randomDirection()
          _axis.crossVectors(spawn.dir, _next).normalize()
          dir.copy(spawn.dir).applyAxisAngle(_axis, rand(SEA_NEAR) / radius).normalize()
        } else dir.randomDirection()
        ground = getGround(dir)
        if (deep(dir, ground, SEA_DEPTH) && (!day || dir.x > DAY_X + 0.1)) break
      }
    } else if (home) {
      // home から homeR の内側（面積が一様になるよう半径は √ で引く）。海なら引き直す
      for (let n = 0; n < 200; n++) {
        _next.randomDirection()
        _axis.crossVectors(home, _next).normalize()
        dir.copy(home).applyAxisAngle(_axis, homeR * Math.sqrt(Math.random()) / radius).normalize()
        ground = getGround(dir)
        if (!isWater(ground)) break
      }
    } else if (art.near && spawn) {
      // スポーン地点の正面寄りに、NEAR_DIST 離して出す
      const a = (Math.random() * 2 - 1) * NEAR_SPREAD
      const toward = _next.copy(spawn.fwd).applyAxisAngle(spawn.dir, a)
      _axis.crossVectors(spawn.dir, toward).normalize()
      dir.copy(spawn.dir).applyAxisAngle(_axis, rand(NEAR_DIST) / radius).normalize()
      ground = getGround(dir)
    } else {
      // 陸に当たるまで引き直す（anywhere なら最初の地点のまま）
      for (let n = 0; n < 200; n++) {
        dir.randomDirection()
        ground = getGround(dir)
        if (!isWater(ground)) break
      }
      // 開いた時刻に合わせて集まる先へ寄せる。寄せた先が海なら（海を歩けない絵は）引き直す。だめなら寄せずに陸のまま
      if (mig) {
        for (let n = 0; n < 50; n++) {
          _next.copy(dir)
          mig.placeSpawn(_next)
          const g = getGround(_next)
          if (!isWater(g)) { dir.copy(_next); ground = g; break }
          do { dir.randomDirection(); ground = getGround(dir) } while (isWater(ground))
        }
      }
    }
    const fwd = new THREE.Vector3().randomDirection()
    fwd.addScaledVector(dir, -fwd.dot(dir)).normalize()
    scene.add(sprite.group)
    // ground0: 前に測った地点の高さ / ground1: PROBE_STEP 先の高さ（null ならまだ測っていない） / travel: ground0 の地点から歩いた距離 (m)
    // bobPhase: 浮き沈みの位相（0 で沈みきり。立ち止まったら 1 回ぶん浮き沈みし終えたところで止める）
    const notes = art.notes ? createFloatNotes({ scene, frame: art.notes, size: art.notes.height * dot * (art.notesScale ?? 1) }) : null
    walkers.push({ sprite, notes, dir, fwd, ground, ground0: ground, ground1: null, travel: 0, turn: 0, turnTarget: 0, walking: false, timer: rand(STOP_TIME), step: 0, anim: Math.random() * 3, paddle: 0, bobPhase: 0, onCarrier: null, follow: null })
  }

  // sab: { dir, fwd, kan, still }（sabちゃんの足元の向き・前の向き・缶を持っているか・止まっているか）。なければ見ない
  function update(dt, camera, sab = null) {
    const da = speed / radius * dt
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i]
      if (w.onCarrier) { w.dir.applyQuaternion(w.onCarrier).normalize(); w.fwd.applyQuaternion(w.onCarrier) }   // 乗っている台と一緒に動く
      let roam = false   // ついてくるキャラが、止まっている sabちゃんのまわりを歩き回るか
      if (w.follow && sab) {
        // ついていく: sabちゃんから FOLLOW_DIST より離れていたら、sabちゃんの方へ離れた分だけ歩く（離れているほど速く）
        //   sabちゃんが止まっているときは FOLLOW_DIST の内側を歩き回る（はみ出しが FOLLOW_ROAM_SLACK を超えたら戻る）
        const over = radius * w.dir.angleTo(sab.dir) - FOLLOW_DIST
        if (over > 0 && (!sab.still || over > FOLLOW_ROAM_SLACK)) {
          turnToward(w.dir, w.fwd, tangentTo(w.dir, sab.dir, _to), Math.PI)   // ほぼすぐ向きを変える
          const step = Math.min(over, Math.min(followSpeed, over * FOLLOW_GAIN) * dt)
          w.dir.applyAxisAngle(_axis.crossVectors(w.dir, w.fwd).normalize(), step / radius).normalize()
          w.walking = true
          w.step += dt * sheet.looks.walk.fps
          w.roaming = false
        } else if (sab.still) {
          roam = true
          if (!w.roaming) {   // 歩き回りはじめ: いったん立ち止まるところから
            w.roaming = true
            w.walking = false
            w.step = 0
            w.timer = rand(STOP_TIME)
          }
          w.timer -= dt
        } else {
          w.walking = false
          w.step = 0
          w.roaming = false
          turnToward(w.dir, w.fwd, tangentTo(w.dir, sab.dir, _to), WATCH_TURN * dt)
        }
        if (!roam) {
          w.fwd.addScaledVector(w.dir, -w.fwd.dot(w.dir)).normalize()
          w.ground = w.ground0 = getGround(w.dir)   // 速く動くので毎フレーム測る
          w.ground1 = null
          w.travel = 0
          w.timer = rand(STOP_TIME)   // ついていくのをやめたら、立ち止まるところから歩き回る
        }
      } else if (sab?.kan && radius * w.dir.angleTo(sab.dir) < WATCH_DIST) {
        // 缶を持った sabちゃんが近い: 立ち止まって sabちゃんの方を向き続ける
        w.walking = false
        w.step = 0
        w.timer = Math.max(w.timer, STOP_TIME[0])
        turnToward(w.dir, w.fwd, tangentTo(w.dir, sab.dir, _to), WATCH_TURN * dt)
        w.fwd.addScaledVector(w.dir, -w.fwd.dot(w.dir)).normalize()
      } else w.timer -= dt
      if (w.timer <= 0) {
        w.walking = !w.walking
        w.timer = rand(w.walking ? WALK_TIME : STOP_TIME)
        w.step = 0
      }
      if (w.walking && (!w.follow || roam)) {
        w.step += dt * sheet.looks.walk.fps
        if (Math.random() < dt / TURN_CHANGE) w.turnTarget = (Math.random() * 2 - 1) * TURN_MAX
        w.turn += (w.turnTarget - w.turn) * Math.min(1, dt * 2)
        w.fwd.applyAxisAngle(w.dir, w.turn * dt)
        if (roam) {
          // 歩き回る範囲の縁（FOLLOW_DIST の FOLLOW_ROAM_EDGE 手前）より外では sabちゃんの方へ向きを変える
          if (radius * w.dir.angleTo(sab.dir) > FOLLOW_DIST - FOLLOW_ROAM_EDGE) turnToward(w.dir, w.fwd, tangentTo(w.dir, sab.dir, _to), WATCH_TURN * dt)
        } else if (home) {
          // home から homeR より外では home の方へ向きを変える
          if (radius * w.dir.angleTo(home) > homeR) turnToward(w.dir, w.fwd, tangentTo(w.dir, home, _to), WATCH_TURN * dt)
        } else if (mig) mig.steer(w.dir, w.fwd, dt)   // 時間帯によって集まる先へ寄せる・離す
        if (day && w.dir.x < DAY_X) turnToward(w.dir, w.fwd, tangentTo(w.dir, PLUS_X, _to), WATCH_TURN * dt)   // 夜側へ出そうなら昼側へ

        // PROBE_STEP 先の地面を測る。海なら進まずに後ろ寄りへ向きを変える（次のフレームで向きを変えた先を測り直す）
        _axis.crossVectors(w.dir, w.fwd).normalize()
        if (w.ground1 === null) {
          const ahead = getGround(_next.copy(w.dir).applyAxisAngle(_axis, PROBE_STEP / radius))
          if (sea ? !deep(_next, ahead, SEA_TURN_DEPTH) : !swims && isWater(ahead)) w.fwd.applyAxisAngle(w.dir, Math.PI * (0.6 + Math.random() * 0.8))
          else w.ground1 = ahead
        }
        // 前へ進み、高さは測った 2 地点のあいだをならす。測った地点まで来たら次を測る
        if (w.ground1 !== null) {
          w.dir.applyAxisAngle(_axis, da).normalize()
          w.travel += speed * dt
          if (w.travel >= PROBE_STEP) {
            w.ground = w.ground0 = w.ground1
            w.ground1 = null
            w.travel = 0
          } else {
            w.ground = w.ground0 + (w.ground1 - w.ground0) * (w.travel / PROBE_STEP)
          }
        }
        w.fwd.addScaledVector(w.dir, -w.fwd.dot(w.dir)).normalize()
      }
      // 動く台の近くでは、足元を毎フレーム測り直す（次に進むときは先の地面も測り直す）
      if (carrier && !sea && !w.follow && carrier.near(w.dir)) {
        w.ground = w.ground0 = carrier.measure(w.dir)
        w.onCarrier = carrier.on
        w.ground1 = null
        w.travel = 0
        w.fwd.addScaledVector(w.dir, -w.fwd.dot(w.dir)).normalize()
      } else w.onCarrier = null

      // 浮き沈み: 沈みきった高さ（埋めた高さ）から bob だけ浮き上がって戻る
      let lift = 0
      if (bob && (w.walking || w.bobPhase > 0)) {
        w.bobPhase += dt * BOB_HZ * 2 * Math.PI
        if (w.bobPhase >= 2 * Math.PI) w.bobPhase = w.walking ? w.bobPhase % (2 * Math.PI) : 0
        lift = bob * 0.5 * (1 - Math.cos(w.bobPhase))
      }

      // 泳ぐ: 海面より低い所では海面から swimSink だけ沈めて浮かべる（浅瀬では地面に足がつく）
      let base = w.ground - sink, wet = false
      if (sea) base = getSeaLevel(w.dir) - swimSink
      else if (swims) {
        const sea = getSeaLevel(w.dir)
        wet = w.ground < sea
        base = Math.max(base, sea - swimSink)
        if (wet) w.paddle += dt * sheet.looks.swim.fps
      }

      // 置く: local Y = 上、local Z = 前、原点 = 足元
      const g = w.sprite.group
      g.setRotationFromMatrix(_m.makeBasis(_right.crossVectors(w.dir, w.fwd), w.dir, w.fwd))
      g.position.copy(w.dir).multiplyScalar(base + lift)
      if (wet) w.sprite.face(camera, 'swim', Math.floor(w.paddle))
      else if (art.idleAnim) {
        w.anim += dt * sheet.looks.walk.fps   // 歩いていても止まっていても同じ速さでコマを回す
        w.sprite.face(camera, 'walk', Math.floor(w.anim))
      } else w.sprite.face(camera, w.walking ? 'walk' : restPose, Math.floor(w.step))
      if (shadows) shadows.set(i, w.dir, w.fwd, Math.max(w.ground, base))
      if (w.notes) w.notes.update(dt, _head.copy(w.dir).multiplyScalar(base + lift + body), w.dir, camera)   // 頭のあたりから ♪
    }
    if (shadows) shadows.commit()
  }

  // dir（単位ベクトル）から maxDist (m) 以内で、まだついてきていないいちばん近いキャラ（なければ null）
  function nearest(dir, maxDist) {
    if (sea) return null
    let best = null, bestD = maxDist
    for (const w of walkers) {
      if (w.follow) continue
      const d = radius * w.dir.angleTo(dir)
      if (d <= bestD) { best = w; bestD = d }
    }
    return best ? { walker: best, dist: bestD } : null
  }
  // raycaster の当たる、dir から maxDist (m) 以内のまだついてきていないキャラ（いちばん手前。なければ null）
  function hit(raycaster, dir, maxDist) {
    if (sea) return null
    let best = null, bestD = Infinity
    for (const w of walkers) {
      if (w.follow || radius * w.dir.angleTo(dir) > maxDist) continue
      const h = raycaster.intersectObject(w.sprite.group, true)[0]
      if (h && h.distance < bestD) { best = w; bestD = h.distance }
    }
    return best
  }
  // ついてこさせる
  function follow(w) {
    w.follow = true
  }

  // dir（単位ベクトル）からいちばん近いキャラまでの距離 (m)。ついてきているキャラも含める（いなければ Infinity）
  function distTo(dir) {
    let d = Infinity
    for (const w of walkers) d = Math.min(d, radius * w.dir.angleTo(dir))
    return d
  }

  return { update, nearest, hit, follow, distTo }
}

// ------------------------------------------------------------
//  空を飛びまわるスプライト（飛行機など。絵は pixelArt/flyers/ の形）
//  惑星の中心から altitude の高さを、曲がらずにまっすぐ飛ぶ（出たときの向きの大円に沿って星をぐるぐる回る）
//  絵のポーズは fly
// ------------------------------------------------------------
// art: 絵のデータ / count: 数 / dot: ドット 1 つの大きさ (m) / speed: 飛ぶ速さ (m/s) / altitude: 惑星中心からの高さ (m)
export function createPixelSpriteFlyers({ scene, art, count, dot, speed, altitude }) {
  const sheet = buildSheet(art)
  const height = sheet.cellHeight * dot
  const flyers = []

  for (let i = 0; i < count; i++) {
    const sprite = createSprite(sheet, height, 0)
    const dir = new THREE.Vector3().randomDirection()
    const axis = new THREE.Vector3().randomDirection().cross(dir).normalize()   // 飛ぶ大円の軸（ずっと変えない）
    scene.add(sprite.group)
    flyers.push({ sprite, dir, axis, fwd: new THREE.Vector3() })
  }

  function update(dt, camera) {
    const da = speed / altitude * dt
    for (const f of flyers) {
      // 大円の軸のまわりに回って前へ進む。前 = 軸 × 上
      f.dir.applyAxisAngle(f.axis, da).normalize()
      f.fwd.crossVectors(f.axis, f.dir).normalize()

      // 置く: local Y = 上、local Z = 前、原点 = 物体の中心
      const g = f.sprite.group
      g.setRotationFromMatrix(_m.makeBasis(_right.crossVectors(f.dir, f.fwd), f.dir, f.fwd))
      g.position.copy(f.dir).multiplyScalar(altitude)
      f.sprite.face(camera, 'fly', 0)
    }
  }

  return { update }
}
