import * as THREE from 'three'
import { createHorizonTest } from './horizonCull.js'

// ============================================================
//  まとめて描く群れ（InstancedMesh）のうち、見えない 1 匹ずつを描かない
//  群れは星じゅうに散らばるので、メッシュ全体の外接球では画面の外・星の裏の判定ができず、全員をいつも描いていた
//  毎フレーム、1 つずつ外接球で「画面の外」「星の裏」を調べ、見えるものだけを配列の前に詰めて、その数だけ描く・GPU へ送る
//  影を落とすもの（castShadow）は対象にしない（画面の外にいても影だけ見えることがあるので）
//
//  群れの update が毎フレーム全員の行列を書き直したあとに呼ぶこと（詰めると並びが変わるので、一部だけ書き直す群れには使えない）
//  群れのグループは scene の直下に、動かさずに置いてあること（行列がそのまま世界での位置）
//  インスタンスの色は、作ったときの色を覚えておいて並びに合わせる（あとから色を変える群れには使えない）
// ============================================================

const _viewProj = new THREE.Matrix4()
const _frustum = new THREE.Frustum()
const _sphere = new THREE.Sphere()

// groups: 群れのグループ / radius: 星を隠すものとみなす球の半径 (m。horizonCull.js と同じ)
export function createInstanceCull({ groups, radius }) {
  const horizon = createHorizonTest(radius)
  const swarms = groups.flatMap(g => g.children).filter(m => m.isInstancedMesh && !m.castShadow).map(mesh => {
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
    return {
      mesh, total: mesh.count,
      colors: mesh.instanceColor?.array.slice() ?? null,   // もとの並びの色
      order: Int32Array.from({ length: mesh.count }, (_, i) => i),   // 今、前から何番目に誰の色が入っているか
    }
  })

  // allAround: true なら画面の外のものも残す（鏡にはカメラの後ろのものも映る）
  function update(camera, allAround = false) {
    horizon.setCamera(camera)
    _frustum.setFromProjectionMatrix(_viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const { mesh, total, colors, order } of swarms) {
      const attr = mesh.instanceMatrix, a = attr.array, bs = mesh.geometry.boundingSphere, c = bs.center
      let n = 0, recolor = false
      for (let i = 0; i < total; i++) {
        const o = i * 16
        _sphere.center.set(
          a[o] * c.x + a[o + 4] * c.y + a[o + 8] * c.z + a[o + 12],
          a[o + 1] * c.x + a[o + 5] * c.y + a[o + 9] * c.z + a[o + 13],
          a[o + 2] * c.x + a[o + 6] * c.y + a[o + 10] * c.z + a[o + 14])
        _sphere.radius = bs.radius * Math.sqrt(Math.max(
          a[o] ** 2 + a[o + 1] ** 2 + a[o + 2] ** 2,
          a[o + 4] ** 2 + a[o + 5] ** 2 + a[o + 6] ** 2,
          a[o + 8] ** 2 + a[o + 9] ** 2 + a[o + 10] ** 2))
        if (!allAround && !_frustum.intersectsSphere(_sphere)) continue
        if (horizon.isBehind(_sphere)) continue
        if (n !== i) a.copyWithin(n * 16, o, o + 16)   // 前へ詰める（n < i なので、まだ見ていないものは壊さない）
        if (colors && order[n] !== i) {
          order[n] = i
          for (let k = 0; k < 3; k++) mesh.instanceColor.array[n * 3 + k] = colors[i * 3 + k]
          recolor = true
        }
        n++
      }
      mesh.count = n
      mesh.visible = n > 0
      attr.clearUpdateRanges()
      if (n > 0) attr.addUpdateRange(0, n * 16)   // 見えるぶんだけ送る
      if (recolor) mesh.instanceColor.needsUpdate = true
    }
  }

  return { update }
}
