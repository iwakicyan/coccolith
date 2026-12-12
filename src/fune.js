import * as THREE from 'three'
import { createFuneInstances, FUNE_HEIGHT } from '../my-3d-parts/landmark/fune.js'

// ============================================================
//  折り紙のボート（my-3d-parts/landmark/fune.js）を海に浮かべる
//  出る場所: 星じゅうのランダムな、水深が MIN_DEPTH 以上の海。向きはランダム（その場に浮かぶだけで、流れない）
//  全部をまとめて描く（createFuneInstances。InstancedMesh 1 つで、何個でも描画 1 回）。影は落とさない
//  浮き方: 船体の底を海面から DRAFT（船体の縁までの高さに対して）だけ沈め、上下にゆらゆら・少し傾く・向きもゆっくり振れる（1 艘ずつ拍子をずらす）
//  海面の高さは毎フレーム getSeaLevel で測る（潮で動くので）
// ============================================================

const MIN_DEPTH  = 1.5          // 浮かべる水深の下限 (m)
const DRAFT      = 0.3          // 沈める深さ（船体の高さ＝底から縁までに対して）
const HULL_H     = 0.62         // 船体の高さ（モデル単位。fune.js の FUNE_LAYOUT の縁 0.6 × 1.032）
const BOB        = 0.03         // 上下の揺れ（ボートの高さに対して）
const BOB_PERIOD = 3.6          // 上下の揺れの周期 (s)
const TILT       = 0.07         // 傾きの揺れ (rad)
const YAW        = 0.25         // 向きの振れ (rad)
const YAW_PERIOD = 23           // 向きの振れの周期 (s)

const _side = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)

// count: 数 / height: 高さ（底からマストのてっぺんまで, m）/ getGround(dir)・getSeaLevel(dir): その向きの地面・海面の高さ（星の中心から m）
export function createFuneFloaters({ scene, count = 20, height = 3, getGround, getSeaLevel }) {
  const k = height / FUNE_HEIGHT                   // モデル単位 → m
  const sink = DRAFT * HULL_H * k
  const boats = []
  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3()
    let ok = false
    for (let n = 0; n < 200 && !ok; n++) {
      dir.randomDirection()
      ok = getSeaLevel(dir) - getGround(dir) >= MIN_DEPTH
    }
    if (!ok) continue
    const fwd = new THREE.Vector3().randomDirection()
    fwd.addScaledVector(dir, -fwd.dot(dir)).normalize()
    boats.push({ dir, fwd, seed: Math.random() * 10 })
  }

  const inst = createFuneInstances(boats.length, { height })
  scene.add(inst.mesh)
  const _o = new THREE.Object3D()

  let time = 0
  function update(dt) {
    time += dt
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i]
      const s = time * 2 * Math.PI / BOB_PERIOD + b.seed
      _o.setRotationFromMatrix(_m.makeBasis(_side.crossVectors(b.dir, b.fwd), b.dir, b.fwd))
      _o.quaternion.multiply(_q.setFromAxisAngle(Y, YAW * Math.sin(time * 2 * Math.PI / YAW_PERIOD + b.seed * 3)))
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
