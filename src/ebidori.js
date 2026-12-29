import * as THREE from 'three'
import { rand } from './util.js'
import { createEbidoriInstances, EBIDORI_HEIGHT, EBIDORI_RING } from '../my-3d-parts/parts/ebidori.js'

// ============================================================
//  えびどり（my-3d-parts/parts/ebidori.js の浮き輪の鳥）を海に浮かべて、ゆっくり流す
//  出る場所: 水深が MIN_DEPTH 以上の海。spawnDir があればそこから SPAWN_DIST の範囲、なければ星じゅうのランダムな所。向きはランダム
//  波紋: 1 匹ずつ RIPPLE_GAP ごとに（拍子はばらばら）、isVisible(point) が true なら onRipple(point) を呼ぶ（point は海面の上の、えびどりの真下の点）
//  全部をまとめて描く（createEbidoriInstances。InstancedMesh 2 つで、何匹でも描画 2 回）
//  浮き方: 浮き輪の管の真ん中を海面の高さにそろえ、上下にゆらゆら・少し傾く（1 体ずつ揺れの拍子をずらす）
//  流れ方: 前（くちばしの向き）へ SPEED で進み、向きは少しずつふらふら変える。前が浅瀬（水深 MIN_DEPTH 未満）なら向きを変えて止まる
//  海面の高さは毎フレーム getSeaLevel で測る（潮で動くので。海面には BVH があるので軽い）。前の浅瀬は SHALLOW_CHECK ごとに見る（数が多いので）
// ============================================================

const SPAWN_DIST = [20, 80]     // スポーン地点から出る場所までの距離 (m)
const MIN_DEPTH  = 0.8          // 浮いていられる水深の下限 (m)
const SPEED      = 0.6          // 流れる速さ (m/s)
const WANDER     = 0.15         // 向きのふらつき (rad/s)
const TURN_AWAY  = 0.6          // 前が浅瀬のときに向きを変える速さ (rad/s)
const LOOK_AHEAD = 1.5          // 浅瀬を見る先の距離（高さに対して）
const SHALLOW_CHECK = 0.25      // 前の浅瀬を見る間隔 (s)
const BOB        = 0.04         // 上下の揺れ（高さに対して）
const BOB_PERIOD = 3.2          // 上下の揺れの周期 (s)
const TILT       = 0.06         // 傾きの揺れ (rad)
const RIPPLE_GAP = 60          // 波紋を出す間隔 (s)

const _axis = new THREE.Vector3()
const _side = new THREE.Vector3()
const _ahead = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1)

// dir（星の中心からの向き）から、接する向き v へ dist (m) 進んだ向き
function move(dir, v, dist, radius, out = new THREE.Vector3()) {
  _axis.crossVectors(dir, v).normalize()
  return out.copy(dir).applyAxisAngle(_axis, dist / radius).normalize()
}
const tangent = (v, dir) => v.addScaledVector(dir, -v.dot(dir)).normalize()

// count: 数 / height: 高さ (m) / radius: 星の半径 (m) / spawnDir: 出る場所の真ん中（星の中心からの向き）。null なら星じゅうのランダムな所
// getGround(dir): その向きの地面の高さ（星の中心から m）/ getSeaLevel(dir): その向きの海面の高さ（星の中心から m）
// onRipple(point): 波紋を出す（null なら出さない）/ isVisible(point): その点が見えているか（見えていなければその回は出さない）
export function createEbidoriFloaters({ scene, count = 3, height = 1.5, radius, spawnDir = null, getGround, getSeaLevel, onRipple = null, isVisible = () => true }) {
  const k = height / EBIDORI_HEIGHT                 // モデル単位 → m
  const sink = EBIDORI_RING.TUBE * k               // 浮き輪の底から管の真ん中まで (m)
  const depth = dir => getSeaLevel(dir) - getGround(dir)
  const floaters = []

  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3()
    let ok = false
    for (let n = 0; n < 200 && !ok; n++) {
      if (!spawnDir) {
        dir.randomDirection()
        ok = depth(dir) >= MIN_DEPTH
        continue
      }
      _side.randomDirection().addScaledVector(spawnDir, -_side.dot(spawnDir)).normalize()
      _axis.crossVectors(spawnDir, _side).normalize()
      const [r0, r1] = SPAWN_DIST
      const dist = Math.sqrt(r0 * r0 + Math.random() * (r1 * r1 - r0 * r0))
      dir.copy(spawnDir).applyAxisAngle(_axis, dist / radius).normalize()
      ok = depth(dir) >= MIN_DEPTH
    }
    if (!ok) continue
    floaters.push({ dir, fwd: tangent(new THREE.Vector3().randomDirection(), dir),
      turn: rand([-1, 1]) * WANDER, seed: Math.random() * 10,
      check: Math.random() * SHALLOW_CHECK, blocked: false, ripple: 1 + Math.random() * (RIPPLE_GAP - 1) })   // 最初の 1 秒は出さない（作った直後の update(0) で出さないように）
  }

  const inst = createEbidoriInstances(floaters.length, { height })
  inst.group.name = 'えびどり'
  scene.add(inst.group)
  const _o = new THREE.Object3D()

  let time = 0
  function update(dt) {
    time += dt
    for (let i = 0; i < floaters.length; i++) {
      const f = floaters[i]
      // 向きをふらふら変える（曲がる速さをゆっくり入れ替える）
      f.turn += (Math.random() * 2 - 1) * WANDER * dt
      f.turn = Math.max(-WANDER, Math.min(WANDER, f.turn))
      f.fwd.applyAxisAngle(f.dir, f.turn * dt)
      // 前が浅瀬なら向きを変えて止まる。深ければ進む
      f.check -= dt
      if (f.check <= 0) {
        f.check += SHALLOW_CHECK
        move(f.dir, f.fwd, LOOK_AHEAD * height, radius, _ahead)
        f.blocked = depth(_ahead) < MIN_DEPTH
      }
      if (f.blocked) f.fwd.applyAxisAngle(f.dir, TURN_AWAY * dt * (f.turn >= 0 ? 1 : -1))
      else move(f.dir, f.fwd, SPEED * dt, radius, f.dir)
      tangent(f.fwd, f.dir)

      // 置く：浮き輪の管の真ん中を海面に。上下にゆらゆら・少し傾く
      const s = time * 2 * Math.PI / BOB_PERIOD + f.seed
      const lift = BOB * height * Math.sin(s)
      _o.setRotationFromMatrix(_m.makeBasis(_side.crossVectors(f.dir, f.fwd), f.dir, f.fwd))
      _o.quaternion.multiply(_q.setFromAxisAngle(X, TILT * Math.sin(s * 0.7 + 1)))
      _o.quaternion.multiply(_q.setFromAxisAngle(Z, TILT * Math.sin(s * 0.9 + 2)))
      const sea = getSeaLevel(f.dir)
      _o.position.copy(f.dir).multiplyScalar(sea - sink + lift)
      _o.updateMatrix()
      inst.set(i, _o.matrix)

      // 波紋：RIPPLE_GAP ごとに、見えていれば出す
      if (onRipple && (f.ripple -= dt) <= 0) {
        f.ripple += RIPPLE_GAP
        const p = _ahead.copy(f.dir).multiplyScalar(sea)
        if (isVisible(p)) onRipple(p.clone())
      }
    }
    inst.commit()
  }

  update(0)
  return { update, floaters, group: inst.group }
}
