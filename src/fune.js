import * as THREE from 'three'
import { createFuneInstances, FUNE_HEIGHT } from '../my-3d-parts/landmark/fune.js'

// ============================================================
//  折り紙のボート（my-3d-parts/landmark/fune.js）を海に浮かべて、舳先の向きへ流す
//  出る場所: 星じゅうのランダムな、水深が MIN_DEPTH 以上の海。向きはランダム
//  全部をまとめて描く（createFuneInstances。InstancedMesh 1 つで、何個でも描画 1 回）。影は落とさない
//  浮き方: 船体の底を海面から DRAFT（船体の縁までの高さに対して）だけ沈め、上下にゆらゆら・少し傾く（1 艘ずつ拍子をずらす）
//  流れ方: 舳先（ボートのローカル +Z）の向きへ SPEED で進み、向きは少しずつふらふら変える。前が浅瀬（水深 MIN_DEPTH 未満）なら向きを変えて止まる
//  海面の高さは毎フレーム getSeaLevel で測る（潮で動くので）。前の浅瀬は SHALLOW_CHECK ごとに見る
// ============================================================

const MIN_DEPTH  = 1.5          // 浮いていられる水深の下限 (m)
const DRAFT      = 0.3          // 沈める深さ（船体の高さ＝底から縁までに対して）
const HULL_H     = 0.62         // 船体の高さ（モデル単位。fune.js の FUNE_LAYOUT の縁 0.6 × 1.032）
const SPEED      = 0.5          // 流れる速さ (m/s)
const WANDER     = 0.08         // 向きのふらつき (rad/s)
const TURN_AWAY  = 0.4          // 前が浅瀬のときに向きを変える速さ (rad/s)
const LOOK_AHEAD = 1.2          // 浅瀬を見る先の距離（高さに対して）
const SHALLOW_CHECK = 0.25      // 前の浅瀬を見る間隔 (s)
const BOB        = 0.03         // 上下の揺れ（ボートの高さに対して）
const BOB_PERIOD = 3.6          // 上下の揺れの周期 (s)
const TILT       = 0.07         // 傾きの揺れ (rad)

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

// count: 数 / height: 高さ（底からマストのてっぺんまで, m）/ radius: 星の半径 (m)
// getGround(dir)・getSeaLevel(dir): その向きの地面・海面の高さ（星の中心から m）
export function createFuneFloaters({ scene, count = 20, height = 4, radius, getGround, getSeaLevel }) {
  const k = height / FUNE_HEIGHT                   // モデル単位 → m
  const sink = DRAFT * HULL_H * k
  const depth = dir => getSeaLevel(dir) - getGround(dir)
  const boats = []
  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3()
    let ok = false
    for (let n = 0; n < 200 && !ok; n++) {
      dir.randomDirection()
      ok = depth(dir) >= MIN_DEPTH
    }
    if (!ok) continue
    boats.push({ dir, fwd: tangent(new THREE.Vector3().randomDirection(), dir),
      turn: (Math.random() * 2 - 1) * WANDER, seed: Math.random() * 10,
      check: Math.random() * SHALLOW_CHECK, blocked: false })
  }

  const inst = createFuneInstances(boats.length, { height })
  scene.add(inst.mesh)
  const _o = new THREE.Object3D()

  let time = 0
  function update(dt) {
    time += dt
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i]
      // 向きをふらふら変える（曲がる速さをゆっくり入れ替える）
      b.turn += (Math.random() * 2 - 1) * WANDER * dt
      b.turn = Math.max(-WANDER, Math.min(WANDER, b.turn))
      b.fwd.applyAxisAngle(b.dir, b.turn * dt)
      // 前が浅瀬なら向きを変えて止まる。深ければ舳先の向きへ進む
      b.check -= dt
      if (b.check <= 0) {
        b.check += SHALLOW_CHECK
        move(b.dir, b.fwd, LOOK_AHEAD * height, radius, _ahead)
        b.blocked = depth(_ahead) < MIN_DEPTH
      }
      if (b.blocked) b.fwd.applyAxisAngle(b.dir, TURN_AWAY * dt * (b.turn >= 0 ? 1 : -1))
      else move(b.dir, b.fwd, SPEED * dt, radius, b.dir)
      tangent(b.fwd, b.dir)

      // 置く：舳先（ローカル +Z）を fwd に。上下にゆらゆら・少し傾く
      const s = time * 2 * Math.PI / BOB_PERIOD + b.seed
      _o.setRotationFromMatrix(_m.makeBasis(_side.crossVectors(b.dir, b.fwd), b.dir, b.fwd))
      _o.quaternion.multiply(_q.setFromAxisAngle(X, TILT * Math.sin(s * 0.7 + 1)))
      _o.quaternion.multiply(_q.setFromAxisAngle(Z, TILT * Math.sin(s * 0.9 + 2)))
      _o.position.copy(b.dir).multiplyScalar(getSeaLevel(b.dir) - sink + BOB * height * Math.sin(s))
      _o.updateMatrix()
      inst.set(i, _o.matrix)
    }
    inst.commit()
  }

  update(0)
  return { update, boats }
}
