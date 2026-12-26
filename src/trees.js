import * as THREE from 'three'
import Alea from 'alea'
import { createTree1 } from '../my-3d-parts/parts/tree1.js'
import { mergeStatic } from '../my-3d-parts/parts/mergeStatic.js'
import { R_C, LAND_LIFT } from './constants.js'
import { dirOf } from './util.js'

// ============================================================
//  木をまとめて植える
//  TREE_PLANTINGS に 1 行書くと、その種類の木を count 本、緑の地面（道・山・島[GF]・海ではないところ）のあいているところにばらまく
//    kind: 木の種類（TREE_KINDS のキー）/ count: 本数 / seed: 乱数の種（同じ種なら毎回同じ所に生える）
//    scale: [最小, 最大] 大きさの倍率（木１は 1 倍で高さ 3.2m ほど）/ gap: 木どうしをこれ (m) 以上離す
//    area: { lat, lon, r } を付けると、その真ん中から r (m) の円の中だけに植える（省略時は星じゅう）
//  count の代わりに at: [{ lat, lon }, ...] を書くと、その場所に 1 本ずつ植える（緑の地面か・じゃまものがないかは見ない。大きさと向きは seed で決まる）
//    ばらまく木は at の木を避けず、at の木はまわりの木の数え方にも入れない（at を足しても、ばらまく木の場所は変わらない）
//  植えたあと、まわり LONELY_R (m) にほかの木が 1 本もない木は抜く（count より少なくなる）
//  そのあと、じゃまになるばらまいた木を TREE_MOVES で 1 本ずつ別の場所へ移す（ほかの木の場所は変わらない）
//
//  緑の地面かどうかは地形メッシュの頂点の色で見る（coccolith.js の地表は緯度・経度に 64 分割した球で、頂点ごとに陸・道・山・島・海の色を塗っている）
//    木の根もとと、梢の縁より 1m 外の 6 か所が、どれも「4 隅の頂点がみな緑（LAND_COLOR / LAND_COLOR_N）のマス」に入っていれば緑の地面とする
//    道や海岸・山すそと色が混じるマスは避けるので、道の縁からは少し離れる
//  建物などのあいている所かは、植える前に obstacles の中のメッシュの外接球から、梢の半径 + 1m 離れているかで見る（InstancedMesh はインスタンスごと）
//    草地・地面に貼ったドット絵（userData.groundCover）と、星を覆う大きなもの（半径 200m より大きい）、地面から 15m より上に浮いているものは見ない
//  ほかに avoid で渡した点のまわりも避ける（外接球では測れないもの：まとめて 1 つにした土手・動く gondola の通り道・光の粒のヤナギ）
//    avoid: [{ dirs: 点（単位ベクトル）の配列, r: 点から木の梢の縁までにあける長さ (m) }]
//
//  描く回数を減らすため、緯度・経度 60° ごとの区画で木をまとめて 1 メッシュにする（色は頂点の色に焼き込む。mergeStatic）。区画ごとなので星の裏の区画は描かない（horizonCull.js）
//  影と光はランドマークと同じ：太陽の側（x > 0）の区画だけ影を落とし、影は受けない。区画は昼の側と夜の側で分ける。夜の側の区画は太陽の光を受けない（userData.noSun → main.js の ignoreSun）
// ============================================================

export const TREE_KINDS = {
  tree1: { create: createTree1, canopy: 1.6 },   // canopy: 1 倍のときの梢の半径 (m)
}

export const TREE_PLANTINGS = [
  { kind: 'tree1', count: 150, seed: 'tree1', scale: [1.6, 2.4], gap: 10 },
  { kind: 'tree1', seed: 'tree1-at', scale: [1.6, 2.4], at: [
    { lat: 29, lon: 161 }, { lat: 85, lon: -26.8 }, { lat: 85.2, lon: -8.2 }, { lat: 78, lon: 7.8 },
    { lat: 58, lon: -53.5 }, { lat: 8.2, lon: -127.2 },
    { lat: 82.3, lon: -84 }, { lat: 83.5, lon: -81.3 }, { lat: 82, lon: -108 }, { lat: 82, lon: -147 },
    { lat: 67, lon: -170 }, { lat: 67.5, lon: -167 },
    { lat: 67.5, lon: 172.2 }, { lat: 68.5, lon: 174.6 }, { lat: 66.6, lon: 173.7 }, { lat: 66.7, lon: 166 },
    { lat: 65, lon: 164.3 }, { lat: 67.8, lon: 116 },
    { lat: 64.3, lon: -156.4 }, { lat: 62, lon: -160.5 }, { lat: 62, lon: -153.3 }, { lat: 61.3, lon: -152 },
    { lat: 56, lon: -63.6 }, { lat: 57.3, lon: -62 },
    { lat: 51.3, lon: 15.2 }, { lat: 51.4, lon: 13 }, { lat: 52.5, lon: 12.5 },
    { lat: 44, lon: -6.2 }, { lat: 45.3, lon: -7 }, { lat: 38.7, lon: -9.3 },
    { lat: -70, lon: 50 }, { lat: -72, lon: 47.5 }, { lat: -75.4, lon: 44.5 },
    { lat: -71, lon: -112.3 }, { lat: -70.4, lon: -110 }, { lat: 46, lon: -77.8 },
    { lat: -47.4, lon: -80.5 }, { lat: -50.4, lon: -77 },
    { lat: -63, lon: -96 }, { lat: -65, lon: -93 }, { lat: -66, lon: -95.2 }, { lat: -66.6, lon: -80 }, { lat: -65, lon: -78 },
    { lat: 30.5, lon: 162.3 }, { lat: 24.7, lon: 160 }, { lat: 40, lon: 168 }, { lat: 38, lon: 168 },
    { lat: 73, lon: -8 }, { lat: 72, lon: -9 }, { lat: 72, lon: -5 }, { lat: 68.4, lon: -12 }, { lat: 67, lon: -15 },
    { lat: 85, lon: 141 }, { lat: 85, lon: 153 }, { lat: 82, lon: 171.7 }, { lat: 84.6, lon: 34 }, { lat: 79, lon: -93 },
    { lat: 48.8, lon: -50.5 }, { lat: 48.4, lon: -52.4 }, { lat: 50, lon: -51.4 },
    { lat: -59.3, lon: -151 }, { lat: -68, lon: 162 }, { lat: -67.7, lon: 158 }, { lat: -78, lon: 154.6 }, { lat: -20, lon: -48 },
    { lat: 11, lon: -169 }, { lat: 14.6, lon: -172.3 }, { lat: 12.4, lon: -171.7 }, { lat: 12, lon: -178 },
    { lat: 83, lon: -137 }, { lat: 82.8, lon: -94 },
    { lat: -60, lon: -11 }, { lat: -60, lon: -8.4 }, { lat: -66.7, lon: -9.5 }, { lat: -69.3, lon: 8.6 }, { lat: -62, lon: 18.5 }, { lat: -70.8, lon: 45.7 },
    { lat: -13.5, lon: 108 }, { lat: -13.7, lon: 109.4 }, { lat: -11.5, lon: 107.4 }, { lat: -6.3, lon: 112.3 }, { lat: -3.5, lon: 116.2 },
    { lat: -3.7, lon: 120.8 }, { lat: -10.7, lon: 114.8 }, { lat: -10.3, lon: 141 }, { lat: -11.3, lon: 141.5 }, { lat: -9.8, lon: 153 },
    { lat: -62.2, lon: 4.0 }, { lat: -27, lon: 45.5 }, { lat: -29.6, lon: 45.4 }, { lat: -24, lon: 28.2 },
    { lat: -3.4, lon: 18.7 }, { lat: -3.7, lon: 7.1 }, { lat: -3.6, lon: -21.6 }, { lat: -4.6, lon: -22.6 },
    { lat: -69, lon: -162.4 }, { lat: -49.4, lon: 151.3 }, { lat: -48, lon: 151.7 }, { lat: -44.7, lon: 156.7 },
    { lat: -45, lon: 155.2 }, { lat: -47.3, lon: 145 }, { lat: -48, lon: 147 }, { lat: -10.6, lon: 165.7 },
    { lat: 42.2, lon: 91 }, { lat: 44, lon: 85 }, { lat: 44.4, lon: 81 }, { lat: 38.4, lon: 80.4 }, { lat: 43.7, lon: 82.6 },   // 岩のドームのまわり
  ] },
]

// ばらまいた木のうち、じゃまになる木を 1 本ずつ別の場所へ移す（植え終わってから移すので、ほかの木の場所は変わらない）
//   from のいちばん近く（MOVE_PICK_R (m) 以内）のばらまいた木を to へ移す。大きさと向きはそのまま、根もとは to の地面に合わせる
//   from にばらまいた木がなければ何もしない（TREE_PLANTINGS を変えて木の場所が変わったときは、from を測り直す）
export const TREE_MOVES = [
  { from: { lat: -38.24, lon: 67.10 }, to: { lat: -35, lon: 67.4 } },   // ライト light01（lat -38.196・lon 66.984）に重なっていた木
]
const MOVE_PICK_R = 5

const CHUNK_DEG = 60          // まとめる区画の大きさ（緯度・経度 °）
const CLEAR = 1               // 梢の縁から建物・緑でないところまであける (m)
const SINK = 0.15             // 根もとを地面に沈める量（1 倍のとき。倍率を掛ける）(m)
const TRIES_PER_TREE = 80     // 1 本あたり場所を引き直す回数の上限
const LONELY_R = 30           // 植えたあと、まわり LONELY_R (m) にほかの木が 1 本もない木は抜く（ポツンと 1 本だけ立たないように）

// plantTrees({ scene, obstacles, surface, landColors, avoid })
//   obstacles: 避けるものの Object3D の配列（動くもの・開くたびに場所が変わるものは入れない。入れると開くたびに生える所が変わる）
//   surface: coccolith.js の地表メッシュ（64 分割の SphereGeometry を押し出したもの）/ landColors: 緑の頂点の色（THREE.Color の配列）
//   シーンに木を足して、植えた本数を返す。シーンにほかのものを置き終わってから呼ぶ
export function plantTrees({ scene, obstacles: obstacleRoots, surface, landColors, avoid = [], plantings = TREE_PLANTINGS, moves = TREE_MOVES }) {
  const green = greenGround(surface, landColors)
  const obstacles = collectObstacles(obstacleRoots)
  const planted = []   // ばらまいた木 { dir, gap, scale, tree }
  const placedAt = []  // at で植えた木 { dir, tree }
  const chunks = new Map()

  for (const p of plantings) {
    const kind = TREE_KINDS[p.kind]
    const rng = Alea(p.seed)
    const areaDir = p.area && dirOf(p.area.lat, p.area.lon)
    const areaCos = p.area && Math.cos(p.area.r / (R_C + LAND_LIFT))
    const makeTree = (dir, ground, scale, yaw) => {
      const tree = kind.create()
      tree.traverse(o => { if (o.isMesh) toVertexColor(o) })
      tree.position.copy(dir).multiplyScalar(ground - SINK * scale)
      tree.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw))
      tree.scale.setScalar(scale)
      return tree
    }
    if (p.at) {
      for (const { lat, lon } of p.at) {
        const dir = dirOf(lat, lon)
        const scale = p.scale[0] + rng() * (p.scale[1] - p.scale[0])
        placedAt.push({ dir, tree: makeTree(dir, green.heightAt(dir, true) ?? R_C + LAND_LIFT, scale, rng() * Math.PI * 2) })
      }
      continue
    }
    let n = 0
    for (let t = 0; n < p.count && t < p.count * TRIES_PER_TREE; t++) {
      const dir = p.area ? randomDirInCap(rng, areaDir, areaCos) : randomDir(rng)
      const scale = p.scale[0] + rng() * (p.scale[1] - p.scale[0])
      const yaw = rng() * Math.PI * 2
      const reach = kind.canopy * scale + CLEAR
      if (planted.some(o => o.dir.angleTo(dir) * R_C < Math.max(o.gap, p.gap))) continue
      const ground = green.heightAt(dir)
      if (ground === null || !aroundIs(dir, reach, d => green.heightAt(d) !== null)) continue
      const base = dir.clone().multiplyScalar(ground - SINK * scale)   // 根もと
      if (obstacles.some(o => base.distanceTo(o.center) < o.radius + reach)) continue
      if (avoid.some(({ dirs, r }) => { const cosMax = Math.cos((r + reach) / R_C); return dirs.some(d => d.dot(dir) > cosMax) })) continue

      planted.push({ dir, gap: p.gap, scale, tree: makeTree(dir, ground, scale, yaw) })
      n++
    }
  }

  // まわりに木のない木を抜く。抜いた木はほかのどの木からも LONELY_R より遠いので、抜いてもほかの木のまわりの本数は変わらない（1 回で済む）
  const cosLonely = Math.cos(LONELY_R / R_C)
  const kept = planted.filter(a => planted.some(b => b !== a && a.dir.dot(b.dir) >= cosLonely))
  // じゃまになる木を移す（TREE_MOVES）
  for (const { from, to } of moves) {
    const f = dirOf(from.lat, from.lon)
    const near = kept.reduce((b, o) => (!b || o.dir.angleTo(f) < b.dir.angleTo(f) ? o : b), null)
    if (!near || near.dir.angleTo(f) * R_C > MOVE_PICK_R) continue
    const dir = dirOf(to.lat, to.lon)
    const ground = green.heightAt(dir, true) ?? R_C + LAND_LIFT
    const turn = new THREE.Quaternion().setFromUnitVectors(near.dir, dir)   // 向き（地面に対する回り）はそのまま、立つ向きだけ to の地面に合わせる
    near.tree.quaternion.premultiply(turn)
    near.tree.position.copy(dir).multiplyScalar(ground - SINK * near.scale)
    near.dir = dir
  }
  for (const { dir, tree } of [...kept, ...placedAt]) chunkOf(chunks, dir).push(tree)

  for (const trees of chunks.values()) {
    // 区画の根もとを木の真ん中の地面に立て、木をその下へ移す（ワールドでの位置はそのまま）
    const mid = trees.reduce((s, t) => s.add(t.position), new THREE.Vector3()).normalize()
    const root = new THREE.Group()
    root.position.copy(mid).multiplyScalar(R_C + LAND_LIFT)
    root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mid)
    scene.add(root)
    root.updateMatrixWorld(true)
    const cast = root.position.x > 0
    for (const t of trees) {
      root.attach(t)
      t.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = false } })
    }
    if (!cast) root.userData.noSun = true
    mergeStatic(root)
  }
  return kept.length + placedAt.length
}

// 区画ごとに木を 1 つのメッシュにまとめるため、部品の色を頂点の色に焼き込んで、どの部品も同じマテリアル（TREE_MAT）にする
//   平らな陰影（flatShading）の代わりに、面ごとの法線をジオメトリに入れる（インデックスを外して法線を測り直す）
//   これで地面と同じ「頂点の色の Lambert」になり、シェーダーも増えない
const TREE_MAT = new THREE.MeshLambertMaterial({ vertexColors: true })
function toVertexColor(mesh) {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
  g.computeVertexNormals()
  const { r, g: gr, b } = mesh.material.color
  const col = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < col.length; i += 3) { col[i] = r; col[i + 1] = gr; col[i + 2] = b }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  mesh.geometry = g
  mesh.material = TREE_MAT
}

// 緑の地面の高さを測る。緑でなければ null（anyColor が true なら色によらず測る）
//   地表は SphereGeometry(R_C, 64, 64) の頂点を外へ押し出しただけなので、向きからマスがすぐ分かる（レイキャストで全部の三角形を見なくてよい）
function greenGround(surface, landColors) {
  const geo = surface.geometry
  const { widthSegments: W, heightSegments: H } = geo.parameters
  const pos = geo.attributes.position, col = geo.attributes.color
  const c = new THREE.Color()
  const isGreen = new Uint8Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    c.fromBufferAttribute(col, i)
    // 頂点の色は Float32 で入っているので、少しの差は同じ色とみなす
    isGreen[i] = landColors.some(l => Math.abs(l.r - c.r) + Math.abs(l.g - c.g) + Math.abs(l.b - c.b) < 1e-4) ? 1 : 0
  }
  surface.updateMatrixWorld(true)
  const toLocal = surface.matrixWorld.clone().invert()
  const ray = new THREE.Ray(), hit = new THREE.Vector3()
  const a = new THREE.Vector3(), b = new THREE.Vector3(), cc = new THREE.Vector3(), d = new THREE.Vector3()
  const local = new THREE.Vector3()

  function heightAt(dir, anyColor = false) {
    local.copy(dir).transformDirection(toLocal)
    // SphereGeometry の頂点 (ix, iy): x = -cos(2πu)·sin(πv), y = cos(πv), z = sin(2πu)·sin(πv)（u = ix/W, v = iy/H）
    let u = Math.atan2(local.z, -local.x) / (Math.PI * 2)
    if (u < 0) u += 1
    const v = Math.acos(THREE.MathUtils.clamp(local.y, -1, 1)) / Math.PI
    const ix = Math.min(W - 1, Math.floor(u * W)), iy = Math.min(H - 1, Math.floor(v * H))
    const ia = iy * (W + 1) + ix, ib = (iy + 1) * (W + 1) + ix, ic = ib + 1, id = ia + 1
    if (!anyColor && !(isGreen[ia] && isGreen[ib] && isGreen[ic] && isGreen[id])) return null
    a.fromBufferAttribute(pos, ia); b.fromBufferAttribute(pos, ib)
    cc.fromBufferAttribute(pos, ic); d.fromBufferAttribute(pos, id)
    ray.origin.copy(local).multiplyScalar(R_C * 2)
    ray.direction.copy(local).negate()
    // 三角形の分け方は SphereGeometry と同じ（(iy, ix+1)・(iy, ix)・(iy+1, ix+1) と (iy, ix)・(iy+1, ix)・(iy+1, ix+1)）
    const p = ray.intersectTriangle(d, a, cc, false, hit) ?? ray.intersectTriangle(a, b, cc, false, hit)
    return p ? p.length() : null
  }
  return { heightAt }
}

// roots の中のメッシュの外接球（ワールド座標）を集める
function collectObstacles(roots) {
  const out = []
  const s = new THREE.Sphere(), m = new THREE.Matrix4()
  const add = () => {
    if (s.radius > 200) return                                    // 星を覆う大きなもの（地表・海・空）
    if (s.center.length() - s.radius > R_C + LAND_LIFT + 15) return   // 高く浮いているもの（雲など）
    out.push({ center: s.center.clone(), radius: s.radius })
  }
  for (const root of roots) root.updateMatrixWorld(true)
  for (const root of roots) root.traverse(o => {
    if (!o.isMesh || o.userData.groundCover) return
    const g = o.geometry
    if (!g.boundingSphere) g.computeBoundingSphere()
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m)
        s.copy(g.boundingSphere).applyMatrix4(m.premultiply(o.matrixWorld)); add()
      }
    } else {
      s.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); add()
    }
  })
  return out
}

// dir のまわり、地表に沿って dist (m) 離れた 6 か所が、どれも ok か
const _t = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Vector3()
function aroundIs(dir, dist, ok) {
  _t.set(0, 1, 0).cross(dir)
  if (_t.lengthSq() < 1e-6) _t.set(1, 0, 0).cross(dir)
  _t.normalize(); _u.crossVectors(dir, _t)
  const ang = dist / R_C
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3
    _q.copy(dir).multiplyScalar(Math.cos(ang))
      .addScaledVector(_t, Math.sin(ang) * Math.cos(a)).addScaledVector(_u, Math.sin(ang) * Math.sin(a))
    if (!ok(_q.clone().normalize())) return false
  }
  return true
}

function randomDir(rng) {
  const y = rng() * 2 - 1, th = rng() * Math.PI * 2, r = Math.sqrt(1 - y * y)
  return new THREE.Vector3(r * Math.cos(th), y, r * Math.sin(th))
}

// 向き c のまわり、cos が cosR 以上の円の中でまんべんなく
function randomDirInCap(rng, c, cosR) {
  const y = 1 - rng() * (1 - cosR), th = rng() * Math.PI * 2, r = Math.sqrt(1 - y * y)
  const t = new THREE.Vector3(0, 1, 0).cross(c)
  if (t.lengthSq() < 1e-6) t.set(1, 0, 0).cross(c)
  t.normalize()
  const u = new THREE.Vector3().crossVectors(c, t)
  return c.clone().multiplyScalar(y).addScaledVector(t, r * Math.cos(th)).addScaledVector(u, r * Math.sin(th)).normalize()
}

// 向きの緯度・経度から区画を選ぶ
function chunkOf(chunks, dir) {
  const lat = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) * 180 / Math.PI
  const lon = Math.atan2(dir.z, dir.x) * 180 / Math.PI
  // 昼と夜の境目（x = 0）をまたぐ区画は、昼の側と夜の側で分ける（区画の真ん中だけで決めると、昼の側の木まで太陽の光を受けなくなって暗くなる）
  const key = `${Math.floor(lat / CHUNK_DEG)},${Math.floor(lon / CHUNK_DEG)},${dir.x > 0}`
  if (!chunks.has(key)) chunks.set(key, [])
  return chunks.get(key)
}
