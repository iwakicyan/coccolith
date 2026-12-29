import * as THREE from 'three'

// ============================================================
//  地平線の向こう（星の裏）に隠れたものをカメラの描画から外す
//  three.js は画面の外のものは描かないが、画面の中で星の陰に隠れたものは描いてしまう
//  （俯瞰では画面の三角形の 6 割ほどが星の裏）。毎フレーム、ものの外接球がまるごと星の陰に入っていたら描かない
//  隠すときはレイヤー 0 から外してレイヤー HIDDEN_LAYER だけにする。カメラはレイヤー 0 しか描かないので見えなくなる
//  影を描く光のカメラには HIDDEN_LAYER も入れておく（地平線のすぐ向こうのものの影が手前に落ちることがあるので、影はそのまま）
//  レイキャスターもレイヤー 0 しか見ないので、地面を測る地形メッシュ（exclude）は隠さない
// ============================================================

export const HIDDEN_LAYER = 31

const _sphere = new THREE.Sphere()

// 外接球がまるごと星の陰に入っているかを調べる（1 つずつ描かない判定は instanceCull.js でも使う）
// radius: 星を隠すものとみなす球の半径 (m) / setCamera(camera): フレームのはじめに 1 回 / isBehind(sphere): 世界での外接球が隠れているか
export function createHorizonTest(radius) {
  const cam = new THREE.Vector3(), toO = new THREE.Vector3(), v = new THREE.Vector3()
  let inside = false, tangent = 0, sinC = 0, cosC = 0
  function setCamera(camera) {
    camera.getWorldPosition(cam)
    const d = cam.length()
    // カメラが星の中にいたら何も隠さない
    inside = d <= radius
    if (inside) return
    // 星が見える円錐の半分の角度 C の sin・cos。毎フレーム数百個を見るので、角度（acos・asin）は出さずに sin・cos のまま比べる
    tangent = Math.sqrt(d * d - radius * radius)   // カメラから星の縁（地平線）までの距離
    sinC = radius / d; cosC = tangent / d
    toO.copy(cam).negate().divideScalar(d)
  }
  function isBehind(sphere) {
    if (inside) return false
    v.subVectors(sphere.center, cam)
    const dist = v.length()
    // 球がまるごと「星が見える円錐の中」で「地平線より遠い」なら、星の表面より奥にあって見えない
    //   円錐の中: 中心の向きの角度 a ＋ 球の見かけの半径 asin(q) < C（q = 半径 / 距離）
    //   → q < sin C のとき、cos a > cos(C − asin q) = cos C·√(1−q²) ＋ sin C·q と同じ
    if (sphere.radius >= dist || dist - sphere.radius <= tangent) return false
    const q = sphere.radius / dist
    return q < sinC && v.dot(toO) / dist > cosC * Math.sqrt(1 - q * q) + sinC * q
  }
  return { setCamera, isBehind, get inside() { return inside } }
}

// scene: 見るシーン / radius: 星のいちばん低い表面より少し小さい半径 (m)。この球を隠すものとみなす
// exclude: 隠さないもの（Set）
export function createHorizonCull({ scene, radius, exclude = new Set() }) {
  const hidden = new Set()
  const horizon = createHorizonTest(radius)

  function hide(o, on) {
    if (on === hidden.has(o)) return
    if (on) { o.layers.disable(0); o.layers.enable(HIDDEN_LAYER); hidden.add(o) }
    else    { o.layers.enable(0); o.layers.disable(HIDDEN_LAYER); hidden.delete(o) }
  }

  function update(camera) {
    horizon.setCamera(camera)
    if (horizon.inside) { for (const o of [...hidden]) hide(o, false); return }

    scene.traverse(o => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || o.frustumCulled === false || exclude.has(o)) return
      const bs = o.isInstancedMesh ? (o.boundingSphere ?? (o.computeBoundingSphere(), o.boundingSphere))
        : (o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere))
      _sphere.copy(bs).applyMatrix4(o.matrixWorld)
      hide(o, horizon.isBehind(_sphere))
    })
    // シーンから外れたものは元のレイヤーに戻して忘れる
    for (const o of hidden) if (!o.parent) hide(o, false)
  }

  return { update }
}
