import * as THREE from 'three'
import Alea from 'alea'
import { R_C } from './constants.js'

// ============================================================
//  星のあちこちを、とてもゆっくり進む岩
//
//  count 個の岩を星のランダムな場所に置き、それぞれ大円（星をまっすぐ 1 周する道）に沿って SPEED (m/s) で進める
//  場所は端末の時計（Date.now()）から決める（1970-01-01 0:00 UTC に出発したことにする）ので、
//  いつ開いても・だれが見ても同じ所にいて、何日もかけて星を回る（1cm/s なら 1 周およそ 2.6 日、2cm/s なら 1.3 日）
//  出発点・向き・速さ・形・大きさ・色はシード固定の乱数で決める
//  陸も海の底もそのまま進み、建物はすり抜ける。地面の高さは getGround で測り、島[GF] の岩と同じく大きさの 3 割だけ埋める
//  形・色・マテリアルは島[GF] の岩（coccolith.js の createIslandGFRocks）と同じにして、シェーダーを増やさない
//  同じ形はまとめて描く（二十面体・十二面体で描画 2 回）。星じゅうに散らばるので視錐台での間引きはしない
//  とても遅いので、毎フレームぜんぶは動かさず、BATCH 個ずつ順番に場所と高さを測り直す
//
//  createWanderRocks({ scene, count, getGround }) → { update(nowMs) }
//    getGround(dir): その向きの地面の高さ（星の中心から m）
// ============================================================

const SPEED = [0.01, 0.02]     // 進む速さ (m/s)。1〜2cm/s
const SIZE  = [1, 3]           // 大きさ (m)
const SINK  = 0.3              // 大きさに対して地面に埋める割合
const BATCH = 5                // 1 フレームで測り直す岩の数
const KINDS = [                // 形と色（島[GF] の岩と同じ 3 種類）
  { shape: 'ico',    color: 0x7a7872 },
  { shape: 'dodeca', color: 0x8a8a8a },
  { shape: 'ico',    color: 0x969490 },
]

const _dir = new THREE.Vector3()
const _up  = new THREE.Vector3(0, 1, 0)
const _q   = new THREE.Quaternion()
const _p   = new THREE.Vector3()
const _s   = new THREE.Vector3()
const _m   = new THREE.Matrix4()

export function createWanderRocks({ scene, count = 50, getGround }) {
  const rng = Alea('wander-rocks')
  const rocks = []
  for (let i = 0; i < count; i++) {
    const kind = KINDS[Math.floor(rng() * KINDS.length)]
    // 出発点は球面上で一様に（緯度を cos で引く）
    const start = new THREE.Vector3(0, rng() * 2 - 1, 0)
    const a = rng() * Math.PI * 2, r = Math.sqrt(1 - start.y * start.y)
    start.x = r * Math.cos(a); start.z = r * Math.sin(a)
    // 進む向き: 出発点に接するランダムな向き → 大円の回転軸
    const axis = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).cross(start).normalize()
    rocks.push({
      kind, start, axis,
      speed: SPEED[0] + rng() * (SPEED[1] - SPEED[0]),
      size:  SIZE[0]  + rng() * (SIZE[1]  - SIZE[0]),
      spin:  new THREE.Quaternion().setFromEuler(new THREE.Euler(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2)),
    })
  }

  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })
  const meshes = {
    ico:    new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),  mat, rocks.filter(k => k.kind.shape === 'ico').length),
    dodeca: new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat, rocks.filter(k => k.kind.shape === 'dodeca').length),
  }
  const used = { ico: 0, dodeca: 0 }
  for (const k of rocks) {
    k.mesh = meshes[k.kind.shape]
    k.index = used[k.kind.shape]++
    k.mesh.setColorAt(k.index, new THREE.Color(k.kind.color))
  }
  const group = new THREE.Group()
  group.name = 'ゆっくり進む岩'
  for (const m of Object.values(meshes)) {
    m.frustumCulled = false
    m.instanceColor.needsUpdate = true
    group.add(m)
  }
  scene.add(group)

  function place(k, nowMs) {
    const dist = k.speed * nowMs / 1000                     // 出発してからの道のり (m)
    _dir.copy(k.start).applyAxisAngle(k.axis, (dist / R_C) % (Math.PI * 2))
    const h = getGround(_dir) - k.size * SINK
    _q.setFromUnitVectors(_up, _dir).multiply(k.spin)
    _m.compose(_p.copy(_dir).multiplyScalar(h), _q, _s.set(k.size, k.size, k.size))
    k.mesh.setMatrixAt(k.index, _m)
    k.mesh.instanceMatrix.needsUpdate = true
  }

  // 最初はぜんぶ置く
  const now0 = Date.now()
  for (const k of rocks) place(k, now0)
  let next = 0

  return {
    group,
    update(nowMs = Date.now()) {
      for (let n = 0; n < Math.min(BATCH, rocks.length); n++) {
        place(rocks[next], nowMs)
        next = (next + 1) % rocks.length
      }
    },
  }
}
