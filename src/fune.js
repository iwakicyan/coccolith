import * as THREE from 'three'
import { createFuneInstances, FUNE_HEIGHT } from '../my-3d-parts/landmark/fune.js'

// ============================================================
//  折り紙のボート（my-3d-parts/landmark/fune.js）を海に浮かべて、舳先の向きへ流す。sabちゃんが乗って進められる
//  出る場所: 星じゅうのランダムな、水深が MIN_DEPTH 以上の海。count 艘は流れている状態で、shoreCount 艘は岸に着いた状態（水深 MIN_DEPTH〜+SHORE_BAND の浅い所）で出る
//  全部をまとめて描く（createFuneInstances。InstancedMesh 1 つで、何個でも描画 1 回）。影は落とさない
//  浮き方: 船体の底を海面から DRAFT（船体の縁までの高さに対して）だけ沈め、上下にゆらゆら・少し傾く（1 艘ずつ拍子をずらす）
//  流れ方: 舳先（ボートのローカル +Z）の向きへ SPEED で進み、向きは少しずつふらふら変える
//    前が浅瀬（水深 MIN_DEPTH 未満）なら岸に着いたとして MOOR_TIME のあいだ止まり、いちばん深い向きへ舳先を向けてまた流れ出す
//  乗る: sabちゃんが（乗っていないボートの）真ん中から BOARD_DIST 以内に来たら乗り込み、sabちゃんの位置・向きがそのままボートの位置・向きになる
//    進む速さは main.js が RIDE_SPEED_K 倍にする。sabちゃんの足元はボートの底（floorHeight）
//  降りる: 乗ったまま浅瀬（水深 MIN_DEPTH 未満）へ進むと、ボートはその手前に残り（岸に着いたのと同じく止まる）、sabちゃんはそのまま歩いて出る
//    降りたボートには、いちど REARM_DIST より離れるまで乗り込まない（降りた所ですぐ乗り直さないように）
//    ワープ（JUMP・施設の出入りなど）で 1 フレームに TELEPORT_DIST より動いたら、ボートはその場に残って降りたことにする
//  海面の高さは毎フレーム getSeaLevel で測る（潮で動くので）。前の浅瀬は SHALLOW_CHECK ごとに見る
//  波紋: 1 艘ずつ RIPPLE_GAP ごとに（拍子はばらばら）、isVisible(point) が true なら onRipple(point) を呼ぶ（point は海面の上の、ボートの真下の点）
// ============================================================

const MIN_DEPTH  = 1.5          // 浮いていられる水深の下限 (m)
const SHORE_BAND = 1.0          // 岸に着いた状態で出る所の水深の幅 (m)。MIN_DEPTH 〜 MIN_DEPTH + これ
const DRAFT      = 0.3          // 沈める深さ（船体の高さ＝底から縁までに対して）
const HULL_H     = 0.62         // 船体の高さ（モデル単位。fune.js の FUNE_LAYOUT の縁 0.6 × 1.032）
const SPEED      = 0.5          // 流れる速さ (m/s)
const WANDER     = 0.08         // 向きのふらつき (rad/s)
const LOOK_AHEAD = 1.2          // 浅瀬を見る先の距離（高さに対して）
const SHALLOW_CHECK = 0.25      // 前の浅瀬を見る間隔 (s)
const MOOR_TIME  = [60, 180]    // 岸に着いて止まっている時間 (s)
const BOB        = 0.03         // 上下の揺れ（ボートの高さに対して）
const BOB_PERIOD = 3.6          // 上下の揺れの周期 (s)
const TILT       = 0.07         // 傾きの揺れ (rad)
const RIDE_TILT  = 0.3          // 乗っている間の傾きの揺れ（TILT に対する倍率。小さくして酔わないように）
export const RIDE_SPEED_K = 0.4 // 乗っている間の進む速さ（sabちゃんの歩く速さに対する倍率）
const BOARD_DIST = 2.5          // 乗り込む距離 (m)。ボートの真ん中から
const REARM_DIST = 6            // 降りたボートに、また乗り込めるようになる距離 (m)
const TELEPORT_DIST = 20        // 乗っている間に 1 フレームでこれより動いたら、ワープとみなして降りる (m)
const RIPPLE_GAP = 4            // 波紋を出す間隔 (s)
const GLOW       = 0.1          // 自発光の強さ（面の色に対して）

const _axis = new THREE.Vector3()
const _side = new THREE.Vector3()
const _ahead = new THREE.Vector3()
const _v = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1)

// dir（星の中心からの向き）から、接する向き v へ dist (m) 進んだ向き
function move(dir, v, dist, radius, out = new THREE.Vector3()) {
  _axis.crossVectors(dir, v).normalize()
  return out.copy(dir).applyAxisAngle(_axis, dist / radius).normalize()
}
const tangent = (v, dir) => v.addScaledVector(dir, -v.dot(dir)).normalize()

// count: 流れている状態で出る数 / shoreCount: 岸に着いた状態で出る数 / height: 高さ（底からマストのてっぺんまで, m）/ radius: 星の半径 (m)
// getGround(dir)・getSeaLevel(dir): その向きの地面・海面の高さ（星の中心から m）
// onRipple(point): 波紋を出す（null なら出さない）/ isVisible(point): その点が見えているか（見えていなければその回は出さない）
export function createFuneFloaters({ scene, count = 20, shoreCount = 4, height = 4, radius, getGround, getSeaLevel, onRipple = null, isVisible = () => true }) {
  const k = height / FUNE_HEIGHT                   // モデル単位 → m
  const sink = DRAFT * HULL_H * k
  const depth = dir => getSeaLevel(dir) - getGround(dir)
  const randMoor = () => MOOR_TIME[0] + Math.random() * (MOOR_TIME[1] - MOOR_TIME[0])
  // dir から見ていちばん深い向き（8 方向を LOOK_AHEAD 先で比べる）を fwd に入れる
  function faceDeepest(dir, fwd) {
    tangent(_side.set(0, 1, 0).add(X), dir)
    let best = -Infinity
    for (let a = 0; a < 8; a++) {
      const v = _v.copy(_side).applyAxisAngle(dir, a * Math.PI / 4)
      const d = depth(move(dir, v, LOOK_AHEAD * height, radius, _ahead))
      if (d > best) { best = d; fwd.copy(v) }
    }
    return tangent(fwd, dir)
  }

  const boats = []
  for (let i = 0; i < count + shoreCount; i++) {
    const shore = i < shoreCount
    const dir = new THREE.Vector3()
    let ok = false
    for (let n = 0; n < (shore ? 2000 : 200) && !ok; n++) {
      dir.randomDirection()
      const d = depth(dir)
      ok = d >= MIN_DEPTH && (!shore || d < MIN_DEPTH + SHORE_BAND)
    }
    if (!ok) continue
    const fwd = shore ? faceDeepest(dir, new THREE.Vector3()) : tangent(new THREE.Vector3().randomDirection(), dir)
    boats.push({ dir, fwd, turn: (Math.random() * 2 - 1) * WANDER, seed: Math.random() * 10,
      check: Math.random() * SHALLOW_CHECK, moor: shore ? randMoor() : 0, armed: true,
      ripple: 1 + Math.random() * (RIPPLE_GAP - 1) })   // 最初の 1 秒は出さない（作った直後の update(0) で出さないように）
  }

  const inst = createFuneInstances(boats.length, { height })
  // それぞれの面を自分の色（頂点の色）で GLOW だけ自発光させる
  inst.mesh.material.emissive.setScalar(GLOW)
  inst.mesh.material.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor;')
  }
  scene.add(inst.mesh)
  const _o = new THREE.Object3D()

  let riding = null   // 乗っているボート

  function leave(b) {
    riding = null
    b.armed = false
    b.moor = randMoor()
    b.turn = 0
  }

  // sab: { dir, fwd } sabちゃんの位置と向き（乗っている間は書き換えることがある）/ canBoard: 乗り込める場面か（屋外で、俯瞰でもワープ中でもない）
  function update(dt, sab = null, canBoard = false) {
    time += dt
    // 乗っている：sabちゃんの位置・向きをボートへ。浅瀬へ出たら・ワープしたら降りる
    if (riding) {
      const b = riding
      if (!sab || !canBoard || sab.dir.angleTo(b.dir) * radius > TELEPORT_DIST) leave(b)
      else if (depth(sab.dir) < MIN_DEPTH) leave(b)   // ボートは前のフレームの所（まだ深い所）に残る
      else { b.dir.copy(sab.dir); tangent(b.fwd.copy(sab.fwd), b.dir) }
    }
    // 乗っていない：近くの乗り込めるボートに乗る。離れたボートはまた乗り込めるようにする
    if (!riding && sab && canBoard) {
      for (const b of boats) {
        const dist = sab.dir.angleTo(b.dir) * radius
        if (!b.armed) { if (dist > REARM_DIST) b.armed = true; continue }
        if (dist < BOARD_DIST) {
          riding = b
          sab.dir.copy(b.dir)   // ボートの真ん中へ。向きは sabちゃんの向きのまま（ボートがそちらを向く）
          tangent(b.fwd.copy(sab.fwd), b.dir)
          break
        }
      }
    }

    for (let i = 0; i < boats.length; i++) {
      const b = boats[i]
      if (b !== riding) {
        if (b.moor > 0) {
          // 岸に着いて止まっている。時間が来たら深い向きへ舳先を向けて流れ出す
          if ((b.moor -= dt) <= 0) { faceDeepest(b.dir, b.fwd); b.check = 0 }
        } else {
          // 向きをふらふら変える（曲がる速さをゆっくり入れ替える）
          b.turn += (Math.random() * 2 - 1) * WANDER * dt
          b.turn = Math.max(-WANDER, Math.min(WANDER, b.turn))
          b.fwd.applyAxisAngle(b.dir, b.turn * dt)
          // 前が浅瀬なら岸に着いたとして止まる。深ければ舳先の向きへ進む
          let blocked = false
          b.check -= dt
          if (b.check <= 0) {
            b.check += SHALLOW_CHECK
            blocked = depth(move(b.dir, b.fwd, LOOK_AHEAD * height, radius, _ahead)) < MIN_DEPTH
          }
          if (blocked) b.moor = randMoor()
          else move(b.dir, b.fwd, SPEED * dt, radius, b.dir)
          tangent(b.fwd, b.dir)
        }
      }

      // 置く：舳先（ローカル +Z）を fwd に。上下にゆらゆら・少し傾く
      const s = time * 2 * Math.PI / BOB_PERIOD + b.seed
      const tilt = TILT * (b === riding ? RIDE_TILT : 1)
      _o.setRotationFromMatrix(_m.makeBasis(_side.crossVectors(b.dir, b.fwd), b.dir, b.fwd))
      _o.quaternion.multiply(_q.setFromAxisAngle(X, tilt * Math.sin(s * 0.7 + 1)))
      _o.quaternion.multiply(_q.setFromAxisAngle(Z, tilt * Math.sin(s * 0.9 + 2)))
      _o.position.copy(b.dir).multiplyScalar(floorOf(b, s))

      // 波紋：RIPPLE_GAP ごとに、見えていれば出す
      if (onRipple && (b.ripple -= dt) <= 0) {
        b.ripple += RIPPLE_GAP
        const p = _ahead.copy(b.dir).multiplyScalar(getSeaLevel(b.dir))
        if (isVisible(p)) onRipple(p.clone())
      }
      _o.updateMatrix()
      inst.set(i, _o.matrix)
    }
    inst.commit()
  }

  // ボートの底の高さ（星の中心から m。揺れの分も入れる）
  const floorOf = (b, s) => getSeaLevel(b.dir) - sink + BOB * height * Math.sin(s)
  let time = 0

  update(0)
  return {
    update, boats,
    get riding() { return riding },
    // 乗っているボートの底の高さ（星の中心から m）。乗っていなければ null
    floorHeight: () => riding ? floorOf(riding, time * 2 * Math.PI / BOB_PERIOD + riding.seed) : null,
  }
}
