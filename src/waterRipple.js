import * as THREE from 'three'

// ============================================================
//  水面の波紋 — 明るい水色のローポリのトーラスが、少しずつ遅れて 3 つ水面に広がって消える。広がるほど輪の幅が太くなる
//  createWaterRipples({ scene })
//    spawn(point, opts): point（ワールド座標。水面の上の点）を中心に波紋を出す。水面は星の中心から point への向きに垂直
//      opts（省略可）: { rings, rEnd, life, opacity } で輪の数・広がりきった半径・寿命・濃さを変える（勝手に出るさざなみの波紋用）
//  update(dt) を毎フレーム呼ぶ
// ============================================================

const COLOR    = 0x9fefff   // 明るい水色
const RINGS    = 3          // 1 回に広がる輪の数
const GAP      = 0.3        // 輪どうしが出る間隔 (s)
const LIFE     = 1.6        // 1 つの輪が広がりきって消えるまで (s)
const R_START  = 0.15       // 出たときの半径 (m)
const R_END    = 2.4        // 広がりきったときの半径 (m)
const TUBE     = 0.06       // 元のトーラスの太さ (m)。高さ（水面に垂直な向き）はこのまま
const W_START  = 0.02       // 出たときの輪の幅（半分。m）
const W_GROW   = 0.12       // 半径が 1m 広がるごとに太る幅（半分。m）。R_END 2.4m で 0.29m
const LIFT     = 0.03       // 水面から浮かせる高さ (m)。水面とちらつかないように

// ローポリ（断面 3 角・周り 14 角）。半径 1 の輪の各頂点を、輪の芯の点 c（xy の単位円上）と芯からのずれ o に分けておき、
// 毎フレーム c×半径 + o の水面に沿う向き（xy）×（幅 / TUBE）で置き直す（輪ごとに形を持つ。頂点は 1 つ 45 個ほど）
const base = new THREE.TorusGeometry(1, TUBE, 3, 14)
const basePos = base.attributes.position
const N = basePos.count
const C = new Float32Array(N * 2), O = new Float32Array(N * 3)
for (let i = 0; i < N; i++) {
  const x = basePos.getX(i), y = basePos.getY(i), l = Math.hypot(x, y)
  C[i * 2] = x / l; C[i * 2 + 1] = y / l
  O[i * 3] = x - x / l; O[i * 3 + 1] = y - y / l; O[i * 3 + 2] = basePos.getZ(i)
}

function shape(geo, R, W) {
  const a = geo.attributes.position.array, k = W / TUBE
  for (let i = 0; i < N; i++) {
    a[i * 3]     = C[i * 2]     * R + O[i * 3]     * k
    a[i * 3 + 1] = C[i * 2 + 1] * R + O[i * 3 + 1] * k
    a[i * 3 + 2] = O[i * 3 + 2]
  }
  geo.attributes.position.needsUpdate = true
}

const easeOut = s => 1 - (1 - s) ** 2
const _z = new THREE.Vector3(0, 0, 1)

export function createWaterRipples({ scene }) {
  const rings = []   // { mesh, geo, mat, age, rEnd, life, opacity }（age が負の間はまだ出ていない）

  function spawn(point, { rings: n = RINGS, rEnd = R_END, life = LIFE, opacity = 0.65 } = {}) {
    const up = point.clone().normalize()
    const q = new THREE.Quaternion().setFromUnitVectors(_z, up)   // トーラスの軸（+Z）を水面の法線へ
    const pos = point.clone().addScaledVector(up, LIFT)
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0, depthWrite: false })
      const geo = base.clone()
      const mesh = new THREE.Mesh(geo, mat)
      mesh.name = '波紋'
      mesh.frustumCulled = false   // 形を毎フレーム変えるので、最初の大きさの包み球では判定できない
      mesh.position.copy(pos)
      mesh.quaternion.copy(q)
      mesh.visible = false
      scene.add(mesh)
      rings.push({ mesh, geo, mat, age: -i * GAP, rEnd, life, opacity })
    }
  }

  function update(dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]
      r.age += dt
      if (r.age < 0) continue
      const s = r.age / r.life
      if (s >= 1) {
        scene.remove(r.mesh)
        r.mat.dispose()
        r.geo.dispose()
        rings.splice(i, 1)
        continue
      }
      const R = R_START + (r.rEnd - R_START) * easeOut(s)
      shape(r.geo, R, W_START + (R - R_START) * W_GROW)
      r.mat.opacity = r.opacity * (1 - s)
      r.mesh.visible = true
    }
  }

  return { spawn, update }
}
