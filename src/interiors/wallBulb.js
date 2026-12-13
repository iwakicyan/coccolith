import * as THREE from 'three'

// 壁の電球（BABEL・塔の中で使う）: 外の夜の側のベンチの屋根の豆電球と同じ形（短いコードで下げた電球と、四角いシェード）を scale 倍にして、
//   壁から腕（ブラケット）で部屋の内へ出して下げる。いつも白く点いている（発光だけ。光源は置かない）
//   寸法は屋根の豆電球の単位（scale 倍する前）
export const WALL_BULB = {
  scale: 3,
  r: 0.11, squash: 0.8, cord: 0.15, arm: 0.35,   // 電球の半径・縦の倍率（1 より小さいと縦につぶれる）・コードの長さ・腕の長さ
  drop: 0.04,    // 電球の下の端がシェードの下の端から出る量
  tilt: 20,      // シェードと電球を、コードの先を軸に壁の側へ傾ける角度（度）
  shade: { h: 0.22, top: 0.08, bottom: 0.26 },   // シェード（高さ・上と下の正方形の辺の半分）
  color: 0xffffff, glow: 0xffffff, glowIntensity: 1.0,   // 白く光る
  cordColor: 0x3a3028, shadeColor: 0x4a2c1a,
}

// 形と材質をひとつ作り、make(x, y, z, nx, nz) で電球を 1 つ作る（返すのは Group）
//   (x, y, z) = 壁の面の上の腕の付け根、(nx, nz) = 部屋の内向き。Group の +z が部屋の内側
export function wallBulbMaker(B = WALL_BULB) {
  const sh = B.shade
  const bulbGeo = new THREE.SphereGeometry(B.r, 10, 8).scale(1, B.squash, 1)
  const shadeGeo = new THREE.CylinderGeometry(sh.top * Math.SQRT2, sh.bottom * Math.SQRT2, sh.h, 4, 1, true)
  const armGeo = new THREE.BoxGeometry(0.03, 0.03, B.arm).translate(0, 0, B.arm / 2)
  const cordGeo = new THREE.BoxGeometry(0.015, B.cord, 0.015)
  const mBulb = new THREE.MeshLambertMaterial({ color: B.color, emissive: B.glow, emissiveIntensity: B.glowIntensity })
  const mCord = new THREE.MeshLambertMaterial({ color: B.cordColor })
  const mShade = new THREE.MeshLambertMaterial({ color: B.shadeColor, side: THREE.DoubleSide, flatShading: true })
  return (x, y, z, nx, nz) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = Math.atan2(nx, nz)
    g.scale.setScalar(B.scale)
    const arm = new THREE.Mesh(armGeo, mCord)
    const cord = new THREE.Mesh(cordGeo, mCord)
    cord.position.set(0, -B.cord / 2, B.arm)
    // シェードと電球はコードの先（lamp の原点）から下げ、まとめて壁の側（-z）へ tilt 度傾ける
    //   シェードの上の端はコードの先の少し上（コードは上の穴を通る）。四角の辺を壁にそろえる。電球はシェードの下の端から drop だけ出す
    const lamp = new THREE.Group()
    lamp.position.set(0, -B.cord, B.arm)
    lamp.rotation.x = THREE.MathUtils.degToRad(B.tilt)   // +x 回りに回すと、下の端が -z（壁）の側へ向く
    const shade = new THREE.Mesh(shadeGeo, mShade)
    shade.position.y = 0.07 - sh.h / 2
    shade.rotation.y = Math.PI / 4
    const bulb = new THREE.Mesh(bulbGeo, mBulb)
    bulb.position.y = 0.07 - sh.h - B.drop + B.r * B.squash
    lamp.add(shade, bulb)
    for (const m of [arm, cord, shade]) m.castShadow = true
    g.add(arm, cord, lamp)
    return g
  }
}
