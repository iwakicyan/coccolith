import * as THREE from 'three'
import { dirOf } from './util.js'
import { createWallSprite } from './wallSprite.js'
import NEUSAGI from './pixelArt/neusagi.js'
import { createNoise3D } from 'simplex-noise'
import Alea from 'alea'
import { bakeBits } from './bake.js'
import { R_C, LAND_LIFT, SPARKLE_AT } from './constants.js'
import { createTORCH } from '../my-3d-parts/landmark/TORCH.js'
import { createChairTree } from '../my-3d-parts/landmark/chairtree.js'
import { createTou } from '../my-3d-parts/landmark/tou.js'
import { createTreehouse } from '../my-3d-parts/landmark/treehouse.js'
import { createKanban } from '../my-3d-parts/landmark/kanban.js'
import { createSaku1, createSaku1Corner, SAKU1 } from '../my-3d-parts/landmark/saku_1.js'
import { createKaidanPalace } from '../my-3d-parts/landmark/kaidan_palace.js'
import { createEasel } from '../my-3d-parts/landmark/easel.js'
import { createBridge01 } from '../my-3d-parts/landmark/bridge01.js'
import { createCoinbox } from '../my-3d-parts/landmark/coinbox.js'
import { createSShall } from '../my-3d-parts/landmark/sshall.js'
import { createDote } from '../my-3d-parts/landmark/dote.js'
import { createShowroomExterior, showroomDoorPoints, SHOWROOM, SHOWROOM_STYLES } from '../my-3d-parts/landmark/showroom.js'
import { createLight01, createLight01Pole } from '../my-3d-parts/landmark/light01.js'
import { createHoisun, createHoason } from '../my-3d-parts/landmark/hoisun.js'
import { createGojunoto } from '../my-3d-parts/landmark/gojunoto.js'
import { createCakestand } from '../my-3d-parts/landmark/cakestand.js'
import { createBabel } from '../my-3d-parts/landmark/babel.js'
import { RASEN } from '../my-3d-parts/landmark/rasen.js'
import { createRasenPair } from './rasenPair.js'
import { createJihanki } from '../my-3d-parts/landmark/jihanki.js'
import { createBenchInstances, BENCH_BOUNDS } from '../my-3d-parts/landmark/bench.js'
import { createYane, YANE_BEAM_ANGLE, YANE_POST_BOTTOM } from '../my-3d-parts/landmark/yane.js'
import { createMujin } from '../my-3d-parts/landmark/mujin.js'
import { createDome, DENT_DOOR_Z, DENT_HALF_W, DENT_BACK, DENT_ENTER_Z } from '../my-3d-parts/landmark/dome.js'
import { createDaiba, DAIBA } from '../my-3d-parts/landmark/daiba.js'
import { createCloset } from '../my-3d-parts/parts/closet.js'
import { mergeStatic } from '../my-3d-parts/parts/mergeStatic.js'
import { addDoorGlow, addGroundGlow, addArchDoorGlow, addShapeDoorGlow } from './doorGlow.js'
import { openPixelScene } from './pixelScene.js'
import { TREEHOUSE_PIXEL_LAYERS, TREEHOUSE_PIXEL_TEXT } from './pixelArt/treehouse.js'
import { createFlowerGeometry, openFlowerCut } from './flowerCut.js'
import { addLedBoard } from './ledBoard.js'
import { createPixelGround } from './pixelGround.js'
import { SHITABA_TILES } from './pixelArt/ground/shitaba.js'
import { EF_TILES } from './pixelArt/ground/ef.js'
import { KSBN_TILES } from './pixelArt/ground/ksbn.js'
import { KBW_TILES } from './pixelArt/ground/kbw.js'
import { sparkleAreaContainsFn } from './sparkleFountain.js'
import { applyNightEnv } from './nightEnv.js'
import { createForest1 } from '../my-3d-parts/parts/forest1.jsx'
import { createFrame64 } from '../my-3d-parts/parts/Frame_6-4.jsx'
import { createFrameM, createFrameL } from '../my-3d-parts/parts/Frame.jsx'
import { createMateris1 } from '../my-3d-parts/parts/Materis1.jsx'
import { createGrassTuftGeometry, createGrassMaterial } from '../my-3d-parts/parts/2dgrass.js'
import { createGrass2TuftGeometry, createGrass2Material } from '../my-3d-parts/parts/2dgrass2.js'
import { createEB_v87 } from '../my-3d-parts/parts/EB_v87.jsx'

// ============================================================
//  coccolith — 惑星メッシュ
// ============================================================

export const LAND_COLOR      = 0x3d6b30
export const LAND_COLOR_N    = 0x337367 // y軸+側（北半球）陸地色
const ISLAND_GF_COLOR = 0x90876D // 島[GF] (lat 0-36°N, lon 72-108°E)
const SEA_COLOR       = 0x1a4a52 // 海底色
const MOUNTAIN_COLOR  = 0x9D9899 // 山頂（hillLift最大値）
export const R_OCEAN = 364      // 海面球の半径 (m)
const SEA_FLOOR_DROP = 2        // 海底を R_C からさらに下げる量 (m)  → 海底半径 356m、海の深さ 8m
export const OCEAN_COLOR_A = 0x629ec1
export const OCEAN_COLOR_B = 0x5782B8

// ---- 道路 -------------------------------------------------------
const ROAD_HALF_WIDTH = 17.5   // 道幅35m の半分 (m)

// 複数の道を座標リストで定義する。各 waypoints は {lat, lon} の配列。
// dotLat: [最小, 最大] を付けると、道沿いの dots をその緯度の範囲だけに出す（省略時は道全体）
export const ROUTES = [
  {
    name: 'Route1',
    color: 0x6D7058,
    waypoints: [
      { lat:  8.4, lon: -133.0 },
      { lat: 16.0, lon: -143.0 },
      { lat: 27.0, lon: -143.0 },
      { lat: 51.0, lon:  178.0 },
      { lat: 44.0, lon:  165.4 },
      { lat: 21.0, lon:  156.0 },
      { lat:  4.7, lon:  156.0 },
      { lat:  4.7, lon: -171.8 },
      { lat: -4.5, lon: -171.8 },
      { lat: -4.5, lon:  122.7 },
      { lat:-25.8, lon:  122.7 },
      { lat:-46.6, lon:   93.0 },
      { lat:-58.0, lon:   93.0 },
      { lat:-64.2, lon:  127.0 },
      { lat:-64.4, lon:  155.5 },
      { lat:-54.4, lon:  177.5 },
      { lat:-48.6, lon: -169.9 },
      { lat:-48.6, lon: -149.3 },
      { lat:-29.0, lon: -140.0 },
      { lat:-14.0, lon: -133.0 },
    ],
  },
  {
    name: 'Route2',
    color: 0x7A8E8E,
    waypoints: [
      { lat: 23.5, lon:  57.0 },
      { lat:  4.0, lon:  18.0 },
      { lat:  4.0, lon:  -1.0 },
      { lat: 33.5, lon:  -1.0 },
      { lat: 46.0, lon:  25.0 },
      { lat: 49.4, lon:  51.4 },
      { lat: 40.0, lon: 107.7 },
      { lat: 20.3, lon: 117.0 },
    ],
  },
  {
    name: 'Route3',   // スポーン地点（北極）から lon -180 に沿ってまっすぐ南へ
    color: 0x6D7058,
    dotLat: [54, 66],   // 道沿いの dots はこの緯度の範囲だけ（スポーン地点のまわりは暗いので出さない）
    waypoints: [
      { lat: 90.0, lon: -180.0 },
      { lat: 54.0, lon: -180.0 },
    ],
  },
]

// ノイズ閾値: 正規分布に近い simplex noise で陸地 ~60% になる値
// simplex-noise の出力範囲は [-1, 1]。
// 面積比は閾値を下げると陸地が増える。経験的に -0.08 付近で ~60%。
const LAND_THRESHOLD = -0.08

// 単位ベクトル (px,py,pz) から大円弧セグメント {ax,ay,az,bx,by,bz,gnx,gny,gnz} への
// 球面距離 (m) を返す。セグメント外なら端点への距離を返す。
function arcDistToSeg(px, py, pz, { ax, ay, az, bx, by, bz, gnx, gny, gnz }) {
  const sinXt = px*gnx + py*gny + pz*gnz
  const dXt   = Math.abs(Math.asin(Math.max(-1, Math.min(1, sinXt)))) * R_C
  // 大円上の最近点（垂線の足）
  const fpx = px - sinXt*gnx, fpy = py - sinXt*gny, fpz = pz - sinXt*gnz
  const flen = Math.sqrt(fpx*fpx + fpy*fpy + fpz*fpz)
  if (flen < 1e-10) {
    const dA = R_C * Math.acos(Math.max(-1, Math.min(1, px*ax + py*ay + pz*az)))
    const dB = R_C * Math.acos(Math.max(-1, Math.min(1, px*bx + py*by + pz*bz)))
    return Math.min(dA, dB)
  }
  const fux = fpx/flen, fuy = fpy/flen, fuz = fpz/flen
  // 垂線の足が弧 A→B の内側にあるか確認
  const afN = (ay*fuz - az*fuy)*gnx + (az*fux - ax*fuz)*gny + (ax*fuy - ay*fux)*gnz
  const fbN = (fuy*bz - fuz*by)*gnx + (fuz*bx - fux*bz)*gny + (fux*by - fuy*bx)*gnz
  if (afN >= 0 && fbN >= 0) return dXt
  const dA = R_C * Math.acos(Math.max(-1, Math.min(1, px*ax + py*ay + pz*az)))
  const dB = R_C * Math.acos(Math.max(-1, Math.min(1, px*bx + py*by + pz*bz)))
  return Math.min(dA, dB)
}

// 五重塔の位置（うれー・さめれー・ゆでれーが夜に集まる先にも使う。migration.js）
export const GOJUNOTO_AT = { lat: 10.0, lon: -45.0 }
// ケーキスタンドの位置（いぬやつたちが昼に集まる先にも使う。migration.js）
export const CAKESTAND_AT = { lat: -62.0, lon: -131.0 }
// ツリーハウスの位置（Rifta がこのまわりを歩く。main.js の homes）
export const TREEHOUSE_AT = { lat: 53.0, lon: -171.0 }
// 多角形ドーム（ランドマーク #08）の場所・大きさ・色。中に入ったときの空のグラデーション（main.js）にも使う
//   R: 半径 (m) / SINK: 沈める深さ (m)。中心は陸地の高さ（R_C + LAND_LIFT）から SINK 下
//   TOP → BOTTOM: 頂上から地面の高さまでのグラデーション
export const DOME = { lat: -45.0, lon: 150.0, R: 50, SINK: 15, TOP: 0x6657BA, BOTTOM: 0xBA6057 }

// 緯度経度（度）→ 球面上の単位ベクトル（util.js。main.js などはここから読む）
export { dirOf }

// 陸地判定のノイズ（LAND_THRESHOLD 以上が陸）。地形・岩・草地で同じ式を使う
// オクターブ重ね: 低周波で大陸形状、高周波で細かい起伏
function landNoise(noise3D, nx, ny, nz) {
  return noise3D(nx * 1.8, ny * 1.8, nz * 1.8) * 0.7
       + noise3D(nx * 4.2, ny * 4.2, nz * 4.2) * 0.2
       + noise3D(nx * 9.0, ny * 9.0, nz * 9.0) * 0.1
}

// --- 山: 中心から 1段=HILL_STEP m 幅の同心円ごとに steps[i] m 持ち上げる ---
const HILL_STEP = 35
const HILLS = [
  { lat: -13.4, lon: -137.4, steps: [20, 6] },       // 山A
  { lat: -10.5, lon: -171.0, steps: [9, 6] },        // 山B
  { lat: -53.0, lon:  -44.8, steps: [20, 20, 10] },  // 山C
  { lat:  67.9, lon: -123.2, steps: [12, 6] },       // 山D
  { lat:  62.0, lon: -101.4, steps: [16, 8, 6] },    // 山E
  { lat: -12.2, lon:  -32.7, steps: [16, 8] },       // 山F
  { lat: -28.2, lon:  -40.6, steps: [10] },          // 山G
].map(h => ({ ...h, dir: dirOf(h.lat, h.lon) }))

// 単位ベクトル (nx,ny,nz) の地点の山の持ち上げ量 (m)。山が重なるところは高い方
function hillLiftAt(nx, ny, nz) {
  let lift = 0
  for (const { dir, steps } of HILLS) {
    const arc = R_C * Math.acos(Math.max(-1, Math.min(1, nx * dir.x + ny * dir.y + nz * dir.z)))
    lift = Math.max(lift, steps[Math.floor(arc / HILL_STEP)] ?? 0)
  }
  return lift
}

// placeOnSurface で置いた wrapper の中で、ローカル +Z を北（緯度+方向）へ向ける Y 回転の角度
function northAngle(wrapper) {
  const n = wrapper.position.clone().normalize()
  const north = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y)
    .applyQuaternion(wrapper.quaternion.clone().invert())
  return Math.atan2(north.x, north.z)
}

// placeOnSurface で置いた wrapper の中で、ローカル +Z を (lat, lon) の地点へ向ける Y 回転の角度
// 新しく置くランドマークの影の設定。placeOnSurface の後に呼ぶ
// 影を受けない（太陽の影が平らな面にギザギザに出るので）。影を落とすのは、太陽（+X）の当たる側（wrapper が x > 0）に置いたときだけ
function landmarkShadow(object, wrapper) {
  const cast = wrapper.position.x > 0
  object.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = false } })
}

function headingTo(wrapper, lat, lon) {
  const p = new THREE.Object3D()
  placeOnSurface(new THREE.Group(), p, lat, lon, wrapper.position.length())
  const to = p.position.sub(wrapper.position).applyQuaternion(wrapper.quaternion.clone().invert())
  return Math.atan2(to.x, to.z)
}

// { group, terrainMeshes } を返す
// terrainMeshes: レイキャスト対象メッシュ（山などを追加する時はここに push する）
// renderer: 金属の映り込み用 envMap を作るのに使う（省略時は映り込みなし）
// モデルルーム 10 棟の表札（SHOWROOM_STYLES と同じ順）。室内にいる間の HUD の施設名にも使う（main.js の facilityName）
export const SHOWROOM_NAMES = ['イ', 'ロ', 'ハ', 'ニ', 'ホ', 'ヘ', 'ト', 'チ', 'リ', 'ヌ']

export function createCoccolith({ renderer = null } = {}) {
  const group = new THREE.Group()
  const terrainMeshes = []
  const doteSpots = []   // 土手 { dir: 真ん中の向き, r: 真ん中から裾の角までの長さ (m) }（まとめて 1 つのメッシュにするので、木を植えるとき（trees.js）に場所を渡す）
  const colliders = []   // sabちゃんが侵入できない建物（userData.footprint を持つ Object3D）
  const jihankis = []    // 自販機（my-3d-parts/landmark/jihanki.js。コインを入れると取り出し口に缶が出る → main.js）
  const roofBulbs = []   // 屋根の豆電球 { pos: 電球の中心（group のローカル座標）, glow: 電球の発光マテリアル }。main.js が近づいたら点ける
  const lamps = []       // ライト { pos: 光の位置（group のローカル座標）, glow: 頭の発光マテリアル, top: 頭のてっぺん（group のローカル座標）}。main.js が近いものだけ点ける

  const noise3D = createNoise3D(Alea('coccolith'))

  // --- 地表メッシュ -------------------------------------------
  const TERRAIN_SEGS = 64
  const geo = new THREE.SphereGeometry(R_C, TERRAIN_SEGS, TERRAIN_SEGS)
  const pos = geo.attributes.position

  // 道路セグメントを事前計算 (大円法線 gnx,gny,gnz + ルート色 付き)
  const roadSegs = []
  for (const route of ROUTES) {
    const rgb = new THREE.Color(route.color)
    for (let si = 0; si < route.waypoints.length - 1; si++) {
      const wA = route.waypoints[si], wB = route.waypoints[si + 1]
      const phiA = (90 - wA.lat) * Math.PI / 180, thetaA = (wA.lon + 180) * Math.PI / 180
      const phiB = (90 - wB.lat) * Math.PI / 180, thetaB = (wB.lon + 180) * Math.PI / 180
      const ax = Math.sin(phiA)*Math.cos(thetaA), ay = Math.cos(phiA), az = Math.sin(phiA)*Math.sin(thetaA)
      const bx = Math.sin(phiB)*Math.cos(thetaB), by = Math.cos(phiB), bz = Math.sin(phiB)*Math.sin(thetaB)
      const cx = ay*bz - az*by, cy = az*bx - ax*bz, cz = ax*by - ay*bx
      const clen = Math.sqrt(cx*cx + cy*cy + cz*cz)
      if (clen < 1e-10) continue
      roadSegs.push({ ax, ay, az, bx, by, bz, gnx: cx/clen, gny: cy/clen, gnz: cz/clen, r: rgb.r, g: rgb.g, b: rgb.b })
    }
  }

  // 頂点ごとにノイズを評価して押し出し & 頂点カラーを設定
  const colors = new Float32Array(pos.count * 3)
  const landRGB      = new THREE.Color(LAND_COLOR)
  const landNRGB     = new THREE.Color(LAND_COLOR_N)
  const islandGFRGB  = new THREE.Color(ISLAND_GF_COLOR)
  const seaRGB       = new THREE.Color(SEA_COLOR)
  const mountainRGB  = new THREE.Color(MOUNTAIN_COLOR)
  const _tmpC        = new THREE.Color()

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const nx = x / R_C, ny = y / R_C, nz = z / R_C

    const n = landNoise(noise3D, nx, ny, nz)

    // 赤道面(y=0)から±5m 以内は川として強制的に海扱い
    const isRiver = Math.abs(y) < 6
    // 北極・南極から半径5m（10×10相当）は強制的に陸地
    const dNorth = Math.sqrt(x*x + (y-R_C)*(y-R_C) + z*z)
    const dSouth = Math.sqrt(x*x + (y+R_C)*(y+R_C) + z*z)
    const isPole = dNorth < 50 || dSouth < 50
    const hillLift = hillLiftAt(nx, ny, nz)

    const isLand = (n >= LAND_THRESHOLD && !isRiver) || isPole || hillLift > 0
    const lift   = isLand ? LAND_LIFT : -SEA_FLOOR_DROP
    const len    = Math.sqrt(x * x + y * y + z * z)
    const scale  = (R_C + lift + hillLift) / len

    pos.setXYZ(i, x * scale, y * scale, z * scale)

    const lat = Math.asin(Math.max(-1, Math.min(1, ny))) * 180 / Math.PI
    let lonTheta = Math.atan2(nz, nx)
    if (lonTheta < 0) lonTheta += Math.PI * 2
    const lon = lonTheta * 180 / Math.PI - 180
    const inIslandGF = isLand && lat >= 0 && lat <= 36 && lon >= 72 && lon <= 108

    const baseC = inIslandGF ? islandGFRGB : isLand ? (y > 0 ? landNRGB : landRGB) : seaRGB
    const c = hillLift > 0 ? _tmpC.lerpColors(baseC, mountainRGB, hillLift / 20) : baseC
    colors[i * 3]     = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b

    // 道路オーバーレイ: 陸地かつ道中心線から ROAD_HALF_WIDTH 以内なら道色に上書き
    if (isLand) {
      for (const seg of roadSegs) {
        if (arcDistToSeg(nx, ny, nz, seg) < ROAD_HALF_WIDTH) {
          colors[i * 3]     = seg.r
          colors[i * 3 + 1] = seg.g
          colors[i * 3 + 2] = seg.b
          break
        }
      }
    }
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true })
  const surface = new THREE.Mesh(geo, mat)
  group.add(surface)
  terrainMeshes.push(surface)

  // --- 海面球 -------------------------------------------------
  const oceanGeo = new THREE.SphereGeometry(R_OCEAN, 48, 24)
  const oceanOPos = oceanGeo.attributes.position
  const oceanColArr = new Float32Array(oceanOPos.count * 3)
  const oceanCA = new THREE.Color(OCEAN_COLOR_A)
  const oceanCB = new THREE.Color(OCEAN_COLOR_B)
  for (let i = 0; i < oceanOPos.count; i++) {
    const c = (Math.floor(i / 49) % 2 === 0) ? oceanCA : oceanCB
    oceanColArr[i * 3]     = c.r
    oceanColArr[i * 3 + 1] = c.g
    oceanColArr[i * 3 + 2] = c.b
  }
  oceanGeo.setAttribute('color', new THREE.Float32BufferAttribute(oceanColArr, 3))
  const oceanMat  = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat)
  group.add(oceanMesh)

  // --- 緯度経度グリッド ----------------------------------------
  group.add(createLatLonGrid())

  // --- 島[GF] 岩散布 ------------------------------------------
  group.add(createIslandGFRocks(noise3D))

  // --- 道路マーカー (10m間隔 Points) ---------------------------
  group.add(createRoutePoints(ROUTES))

  // --- ランドマーク #01: TORCH (-X軸頂点, lat=0 lon=0) -------
  // scale=115/16でy高さ115m。TI先端がwrapper原点より-12.4m下なので
  // radius=364で地表367mから約15m埋まる位置になる。
  const torchWrapper = new THREE.Group()
  torchWrapper.add(createTORCH())
  torchWrapper.scale.setScalar(115 / 16)
  placeOnSurface(group, torchWrapper, 0, 0, 364)

  // --- ランドマーク #02〜#04: forest1 ×3 -----------------------
  // 大きく置くと端の木の下で地面が下がって根もとが浮くので、幹（細柱）を下へ 1m 伸ばす
  // 3 つとも夜の側で、惑星の反対側の太陽が下から当たって梢の裏が明るくなるので、太陽の光は受けない（userData.noSun → main.js）
  const FOREST1_SCALE = 6.4
  const forest1Opts = { trunkExtend: 1 / FOREST1_SCALE }

  // --- ランドマーク #02: forest1 (lat=45.0, lon=-20.0) --------
  const forest1Wrapper = new THREE.Group()
  forest1Wrapper.add(createForest1(forest1Opts))
  forest1Wrapper.scale.setScalar(FOREST1_SCALE)
  forest1Wrapper.userData.noSun = true
  placeOnSurface(group, forest1Wrapper, 45.0, -20.0, R_C + LAND_LIFT)

  // --- ランドマーク #03: forest1 (lat=54.6, lon=-36.6) --------
  const forest1Wrapper2 = new THREE.Group()
  const forest1b = createForest1(forest1Opts)
  forest1b.rotation.y = Math.PI
  forest1Wrapper2.add(forest1b)
  forest1Wrapper2.scale.setScalar(FOREST1_SCALE)
  forest1Wrapper2.userData.noSun = true
  placeOnSurface(group, forest1Wrapper2, 54.6, -36.6, R_C + LAND_LIFT - 0.5)

  // --- ランドマーク #04: forest1 (lat=62.5, lon=5.0) ----------
  const forest1Wrapper3 = new THREE.Group()
  const forest1c = createForest1(forest1Opts)
  forest1c.rotation.y = Math.PI / 2
  forest1Wrapper3.add(forest1c)
  forest1Wrapper3.scale.setScalar(FOREST1_SCALE)
  forest1Wrapper3.userData.noSun = true
  placeOnSurface(group, forest1Wrapper3, 62.5, 5.0, R_C + LAND_LIFT)

  // --- ランドマーク #05: Frame_6-4 (lat=8.6, lon=7.0) ----------
  const frame64Wrapper = new THREE.Group()
  frame64Wrapper.add(createFrame64())
  frame64Wrapper.scale.setScalar(3)
  placeOnSurface(group, frame64Wrapper, 8.6, 7.0, R_C + LAND_LIFT)

  // --- ランドマーク #06: Frame 中×4 + 大×4 (中心 lat=8.0 lon=-8.0) -----
  // 中(M): 十字方向 ±4° (≈25m), 大(L): 斜め方向 ±7° (≈44m)
  const FRAME_GROUP_CENTER = { lat: 8.0, lon: -8.0 }
  const frameMLConfigs = [
    // 中 (M) — 十字
    { create: createFrameM, lat: FRAME_GROUP_CENTER.lat + 2, lon: FRAME_GROUP_CENTER.lon       },
    { create: createFrameM, lat: FRAME_GROUP_CENTER.lat - 2, lon: FRAME_GROUP_CENTER.lon       },
    { create: createFrameM, lat: FRAME_GROUP_CENTER.lat,     lon: FRAME_GROUP_CENTER.lon + 2   },
    { create: createFrameM, lat: FRAME_GROUP_CENTER.lat,     lon: FRAME_GROUP_CENTER.lon - 2   },
    // 大 (L) — 斜め
    { create: createFrameL, lat: FRAME_GROUP_CENTER.lat + 3.5, lon: FRAME_GROUP_CENTER.lon + 3.5 },
    { create: createFrameL, lat: FRAME_GROUP_CENTER.lat + 3.5, lon: FRAME_GROUP_CENTER.lon - 3.5 },
    { create: createFrameL, lat: FRAME_GROUP_CENTER.lat - 3.5, lon: FRAME_GROUP_CENTER.lon + 3.5 },
    { create: createFrameL, lat: FRAME_GROUP_CENTER.lat - 3.5, lon: FRAME_GROUP_CENTER.lon - 3.5 },
  ]
  for (const { create, lat, lon } of frameMLConfigs) {
    const w = new THREE.Group()
    w.add(create())
    w.scale.setScalar(3)
    placeOnSurface(group, w, lat, lon, R_C + LAND_LIFT)
  }

  // --- ランドマーク #07: Frame_6-4 × 2 + FrameM × 1 -----------
  ;[
    { lat:  -6.4, lon: -4.8 },
    { lat:  16.8, lon: -4.4 },
  ].forEach(({ lat, lon }) => {
    const w = new THREE.Group()
    w.add(createFrame64())
    w.scale.setScalar(3)
    placeOnSurface(group, w, lat, lon, R_C + LAND_LIFT)
  })

  const frameMW = new THREE.Group()
  frameMW.add(createFrameM())
  frameMW.scale.setScalar(3)
  placeOnSurface(group, frameMW, 10.6, 4.0, R_C + LAND_LIFT)

  // --- ランドマーク #08: 多角形ドーム (lat=-45.0, lon=150.0) -----
  // 直径100m の半球。少ない頂点（10×4）でもスムースシェーディングで丸く見せる
  // 15m 沈めて置く（半径50m分の球面の丸みで縁が約3.5m 浮く分も含めて埋める）
  // 色は頂点カラーで上 #6657BA → 下 #BA6057 のグラデーション（地上に見えている範囲で変化させる）
  // 内側の面はない（透明）。中に入ると、空がこのグラデーションになる（main.js）
  const DOME_R    = DOME.R
  const DOME_SINK = DOME.SINK
  const domeGeo = new THREE.SphereGeometry(DOME_R, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2)
  {
    const top = new THREE.Color(DOME.TOP), bottom = new THREE.Color(DOME.BOTTOM), c = new THREE.Color()
    const pos = domeGeo.attributes.position
    const col = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const t = Math.min(1, (DOME_R - pos.getY(i)) / (DOME_R - DOME_SINK))  // 頂上0 → 地面の高さ1
      c.copy(top).lerp(bottom, t).toArray(col, i * 3)
    }
    domeGeo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  }
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshLambertMaterial({ vertexColors: true }))
  dome.castShadow = false   // 地面に大きな影を落とさない
  dome.receiveShadow = true
  placeOnSurface(group, dome, DOME.lat, DOME.lon, R_C + LAND_LIFT - DOME_SINK)

  // --- ランドマーク #09: 豆腐ハウス（ドーム中央, lat=-45.0, lon=150.0） -----
  // 白い天面＋薄紫の壁の直方体。正面（玄関ホール側）を北（緯度+方向）に向ける
  const tofuWrapper = new THREE.Group()
  const tofu = createTofuHouse()
  tofuWrapper.add(tofu)
  placeOnSurface(group, tofuWrapper, -45.0, 150.0, R_C + LAND_LIFT - 0.3)
  tofu.rotation.y = northAngle(tofuWrapper)
  colliders.push(tofu)

  // --- ランドマーク: Materis1（1 つ。シード materis-1b） ---------------------
  // 球面上の一様なランダムな場所に置く（海の中も含む）。場所はシード文字列で決まるので、いつ開いても同じ
  // gondeer の通る道（Route1・Route2・緯度 58° の円。main.js）から MATERIS_CLEAR (m) 以内に出たら、同じ乱数で引き直す（ぶつからないように）
  // 置く高さは地形と同じ式で、陸なら陸地の高さ、海なら海底の高さ（どちらも山の分を足す）＋ 5m

  const MATERIS_SEEDS = ['materis-1b']
  const MATERIS_CLEAR = 40
  const gondeerWayPts = []   // gondeer の道を細かく分けた点（単位ベクトル）
  for (const name of ['Route1', 'Route2']) {
    const ws = ROUTES.find(r => r.name === name).waypoints.map(p => dirOf(p.lat, p.lon))
    for (let i = 0; i < ws.length - 1; i++) for (let k = 0; k <= 200; k++) gondeerWayPts.push(ws[i].clone().lerp(ws[i + 1], k / 200).normalize())
  }
  for (let k = 0; k < 720; k++) gondeerWayPts.push(dirOf(58, k / 2 - 180))
  const nearGondeerWay = d => gondeerWayPts.some(p => p.angleTo(d) * (R_C + LAND_LIFT) < MATERIS_CLEAR)
  for (const seed of MATERIS_SEEDS) {
    const rng = Alea(seed)
    let lat, lon, d
    do {
      lat = Math.asin(2 * rng() - 1) * 180 / Math.PI
      lon = rng() * 360 - 180
      d = dirOf(lat, lon)
    } while (nearGondeerWay(d))
    const w = new THREE.Group()
    w.add(createMateris1())
    const hill = hillLiftAt(d.x, d.y, d.z)
    const isPole = Math.abs(lat) > 90 - 50 / R_C * 180 / Math.PI
    const isLand = (landNoise(noise3D, d.x, d.y, d.z) >= LAND_THRESHOLD && Math.abs(d.y * R_C) >= 6) || isPole || hill > 0
    placeOnSurface(group, w, lat, lon, R_C + (isLand ? LAND_LIFT : -SEA_FLOOR_DROP) + hill + 5.0)
  }

  // --- ランドマーク: 五重塔 gojunoto (lat=10.0, lon=-45.0) ------------
  // 高さ 60m（原点から先端まで）になる倍率（元は約 12m。基壇は原点より下へも沈めてある）。地面に 2m めり込ませる。どの面も同じ形なので、面を北（緯度+方向）へそろえるだけ
  // 影は受けない。夜の側（x < 0）なので影も落とさない（landmarkShadow）
  // 草地の中に建つので、基壇の下敷きになる草は生やさない（草地より先に置いて、基壇の大きさを草地へ渡す）
  const gojunotoWrapper = new THREE.Group()
  const gojunoto = createGojunoto()
  gojunotoWrapper.add(gojunoto)
  gojunotoWrapper.scale.setScalar(60 / gojunoto.userData.height)
  const GOJUNOTO_SINK = 2.0   // 地面にめり込ませる量 (m)
  placeOnSurface(group, gojunotoWrapper, GOJUNOTO_AT.lat, GOJUNOTO_AT.lon, R_C + LAND_LIFT - GOJUNOTO_SINK)
  gojunoto.rotation.y = northAngle(gojunotoWrapper)
  landmarkShadow(gojunoto, gojunotoWrapper)
  colliders.push(gojunoto)
  mergeStatic(gojunoto)
  // 草を抜く範囲（基壇の矩形に 1m の余白。面を北へそろえてあるので、東西 = halfW・南北 = halfD）
  const gojunotoHole = {
    ...GOJUNOTO_AT,
    halfW: gojunoto.userData.footprint.halfW * gojunotoWrapper.scale.x + 1,
    halfD: gojunoto.userData.footprint.halfD * gojunotoWrapper.scale.x + 1,
  }

  // --- ランドマーク: ケーキスタンド cakestand (lat=-62.0, lon=-131.0) ------------
  // 高さ 50m になる倍率（元は約 5.4m）。台座を地面に 0.5m めり込ませる。どの向きも同じ形なので、向きは北へそろえるだけ
  // 当たり判定は台座だけ（皿は頭上なので下をくぐれる）。影は受けない。昼の側（x > 0）なので影は落とす（landmarkShadow）
  // 草地（2dgrass2）の中に建つので、台座の下敷きになる草は生やさない
  const cakestandWrapper = new THREE.Group()
  const cakestand = createCakestand()
  cakestandWrapper.add(cakestand)
  cakestandWrapper.scale.setScalar(50 / cakestand.userData.height)
  const CAKESTAND_SINK = 0.5   // 地面にめり込ませる量 (m)
  placeOnSurface(group, cakestandWrapper, CAKESTAND_AT.lat, CAKESTAND_AT.lon, R_C + LAND_LIFT - CAKESTAND_SINK)
  cakestand.rotation.y = northAngle(cakestandWrapper)
  landmarkShadow(cakestand, cakestandWrapper)
  colliders.push(cakestand)
  mergeStatic(cakestand)
  const cakestandHole = {
    ...CAKESTAND_AT,
    halfW: cakestand.userData.footprint.halfW * cakestandWrapper.scale.x + 1,
    halfD: cakestand.userData.footprint.halfD * cakestandWrapper.scale.x + 1,
  }

  // --- ランドマーク: バベルの塔 babel（山C のてっぺん。lat=-53.0, lon=-44.8） ------------
  // ブリューゲルのバベルの塔をうんと簡略化した、らせんのスロープが巻き上がる塔（部品の実寸は土台の半径 71m・4 段（いちばん下は平らな土台）・屋上 40m。それを BABEL_SCALE 倍して置く）
  // 山C の頂上は半径 70m・高さ +20m の平らで、塔の縁はそこから少しはみ出す。土台の壁は地面の下へ 20m 伸ばしてあるので、全体を 2m めり込ませる
  // 土台の東西南北の入り口（黒い板。中は src/interiors/babel.js）は、地面に接する所に付ける。星の丸みと山の段で縁の地面は真ん中より低いので、地表にレイを飛ばして測った高さを渡す
  // 当たり判定は土台の円。夜の側（x < 0）なので影は落とさない（landmarkShadow）
  const BABEL_AT = { lat: -53.0, lon: -44.8 }
  const BABEL_SINK = 2.0
  const BABEL_SCALE = 0.9   // 部品の実寸に掛ける倍率（土台の半径 約 64m・屋上 36m）
  const babelWrapper = new THREE.Group()
  babelWrapper.scale.setScalar(BABEL_SCALE)
  placeOnSurface(group, babelWrapper, BABEL_AT.lat, BABEL_AT.lon, R_C + LAND_LIFT + hillLiftAt(...dirOf(BABEL_AT.lat, BABEL_AT.lon).toArray()) - BABEL_SINK)
  const babelRot = northAngle(babelWrapper)
  const babelRay = new THREE.Raycaster()
  const babelUp = new THREE.Vector3(0, 1, 0).applyQuaternion(babelWrapper.quaternion)
  surface.updateMatrixWorld()
  const babel = createBabel({
    // 塔のローカルの (x, z) → group の中の位置 → その真上から地表へレイ → 地面の点の、塔のローカルの高さ（倍率で割って部品の寸法へ戻す）
    groundY: (x, z) => {
      const p = new THREE.Vector3(x, 0, z).multiplyScalar(BABEL_SCALE).applyAxisAngle(new THREE.Vector3(0, 1, 0), babelRot)
        .applyQuaternion(babelWrapper.quaternion).add(babelWrapper.position)
      const d = p.normalize()
      babelRay.set(d.clone().multiplyScalar(R_C * 2), d.clone().negate())
      const hit = babelRay.intersectObject(surface)[0]
      return hit ? hit.point.sub(babelWrapper.position).dot(babelUp) / BABEL_SCALE : 0
    },
  })
  babelWrapper.add(babel)
  babel.rotation.y = babelRot
  landmarkShadow(babel, babelWrapper)
  colliders.push(babel)
  // 入り口 4 つ: 近づくと輪郭が光り、タップで室内へ（main.js の _doors、室内は src/interiors/babel.js）。土台の当たり判定（babel）に付ける
  //   name は方角。中の同じ方角の出口から出ると、その入り口の前に出る
  {
    const lift = babel.userData.doorLift
    babel.userData.doors = babel.userData.entrances.map(({ name, mesh, pos, normal, shape }) => {
      // 光: 入り口より 0.12m 大きい同じ形を、壁と入り口の板の間に置く（縁だけ見える）。輪郭線は板の少し手前
      addShapeDoorGlow(mesh, { haloGeo: shape(0.12, lift * 0.5).geo, outline: shape(0, lift + 0.02).loop })
      return { id: 'babel', name, mesh, local: pos.clone(), outward: normal.clone() }
    })
    const doorMeshes = babel.userData.doors.map(d => d.mesh)
    mergeStatic(babel, { keep: o => doorMeshes.includes(o) })   // 入り口（光る輪郭付き）以外をマテリアルごとにまとめる
  }

  // --- ランドマーク: 螺旋階段 rasen ×2 (lat=50.0, lon=-70.0 と lat=24.0, lon=-110.0) と、踊り場どうしを渡す板 ------------
  // 実寸（高さ 80m・踏み板の外半径 8m・1 段 約 0.3m）。地面に 0.3m めり込ませる
  // 2 本とも踊り場の終わりの縁（切れ目）を板と直角にそろえて、板（踏み板と同じ幅・約 315m）を渡す（src/rasenPair.js）
  //   板は踊り場の高さのまま、2 本を結ぶ大円に沿って曲げる（星の丸みに沿うので、歩くと水平でまっすぐ）
  // sabちゃんが踏み板を登り、板を渡れる（main.js。螺旋は上下に重なり、板は地面の上を覆うので、どちらも terrainMeshes には入れない）
  // 当たり判定は芯柱と柱 3 本（userData.colliders）
  // 1 本目は夜の側（x < 0）で、惑星の反対側の太陽が下から当たって踏み板の裏が明るくなるので、太陽の光は受けない（userData.noSun → main.js の ignoreSun）
  //   2 本目は昼の側（x > 0）なので影を落とす。板は昼と夜の境をまたぐので、法線をぜんぶ星の外向きにしてある（地面と同じ当たり方）
  //   2 本目は草地の中に建つので、下敷きになる草は生やさない
  const RASEN_SINK = 0.3   // 地面にめり込ませる量 (m)
  const RASEN_AT = [{ lat: 50.0, lon: -70.0 }, { lat: 24.0, lon: -110.0 }]
  const rasenPair = createRasenPair(group, RASEN_AT[0], RASEN_AT[1], R_C + LAND_LIFT - RASEN_SINK, placeOnSurface)
  rasenPair.stairs.forEach((stair, i) => {
    const wrapper = rasenPair.wrappers[i]
    landmarkShadow(stair, wrapper)
    if (wrapper.position.x < 0) wrapper.userData.noSun = true
    colliders.push(...stair.userData.colliders)
    mergeStatic(stair)
  })
  rasenPair.plank.mesh.castShadow = true
  const rasenHole = { ...RASEN_AT[1], halfW: RASEN.R + 2, halfD: RASEN.R + 2 }

  // --- 草地フィールド ---
  const GRASS_AREAS = [
    [{lat:11.2,lon:-43.2},{lat:11.0,lon:-46.8},{lat:6.9,lon:-46.8},{lat:6.9,lon:-43.2}],
    [{lat:50,lon:-100},{lat:50,lon:-114.6},{lat:30,lon:-114.6},{lat:22.7,lon:-132},{lat:12,lon:-125},{lat:26.5,lon:-100}],
    [{lat:66,lon:-145},{lat:56,lon:-176.5},{lat:42,lon:-145},{lat:53.6,lon:-128.4}],
    [{lat:59.9,lon:157.6},{lat:59.9,lon:80.2},{lat:44.4,lon:117.3}],
  ]
  for (const [n, poly] of GRASS_AREAS.entries()) group.add(createGrassField(poly, noise3D, GRASS_KIND_1, [gojunotoHole, rasenHole], `grass${n + 1}`))

  // --- 下葉: forest1 ×3 のあたりの草地は、立てた草の代わりにドット絵を地面に貼る（pixelGround.js） ---
  //   範囲は前の草地と同じポリゴンを 5m 内側へ寄せたところ（草地の境目のぼかしの真ん中くらい）
  const SHITABA_AREA = [{lat:73.3,lon:7.2},{lat:42.4,lon:-33.8},{lat:42.4,lon:-16.6},{lat:56.3,lon:62.4}]
  //   立てた草も、ほかの草地の 3 割の密度でこの草地全体（下葉の上と、lon 25 より先）に残す
  group.add(createGrassField(SHITABA_AREA, noise3D, { ...GRASS_KIND_1, density: GRASS_KIND_1.density * 0.3 }, [], 'grassShitaba'))
  //   草地の外にある森（lat 54.6・lon -36.6。コンパスでいちばん東）の下にも、森の中心から半径 r (m) の円で足す（草地の範囲とつながる）
  //   lon 25 より lon の大きい側（コンパスでは西）は森が無いので貼らない
  const SHITABA_LON_MAX = 25
  const SHITABA_SHRINK_DEG = (5 / R_C) * (180 / Math.PI)
  const SHITABA_CIRCLES = [{ lat: 54.6, lon: -36.6, r: 70 }]
    .map(c => ({ dir: dirOf(c.lat, c.lon), cosR: Math.cos(c.r / (R_C + LAND_LIFT)) }))
  const shitabaContains = (lat, lon) => lon <= SHITABA_LON_MAX && ((_polyContains(lat, lon, SHITABA_AREA) &&
    SHITABA_AREA.every((a, i) => { const b = SHITABA_AREA[(i + 1) % SHITABA_AREA.length]
      return _distToSeg(lat, lon, a.lat, a.lon, b.lat, b.lon) >= SHITABA_SHRINK_DEG })) ||
    SHITABA_CIRCLES.some(c => dirOf(lat, lon).dot(c.dir) >= c.cosR))
  group.add(createPixelGround({
    terrainGeo: geo, segs: TERRAIN_SEGS, tiles: SHITABA_TILES, name: 'shitaba', bakeKey: 'shitaba',
    center: { lat: 54, lon: -5 }, contains: shitabaContains,
  }))

  // --- EF: 光の粒の立ちのぼり（constants.js の SPARKLE_AT）の 2 か所の地面に、ドット絵の EF（9 枚＋カケ 6 枚）を貼る（pixelGround.js） ---
  //   範囲は光の粒が湧くところと同じ大きさ（半径 50m ほど）で、縁のギザギザだけ光の粒より細かく強くする
  //   2 か所とも山（山A・山F）の上なので、段の坂にも地形に沿わせて貼る。折れ目に潜らないよう 1m ごとに分け、地面から 0.15m 浮かせる
  //   tile: 1 枚の大きさ (m) / opacity: 不透明度（下の山の地面が透けて見える）
  //   edgeAmp: 縁のギザギザの強さ（光の粒は 0.3）/ edgeFreq: ギザギザの細かさ（光の粒は 2.2）
  //   holes: 穴（pixelGround.js の holes。small は乱数で開ける小さい穴の数、at は場所を決めた穴）
  //   昼の側（山A）は俯瞰で見ると目立つので、1 枚を大きく、薄く、縁を強くギザギザにする
  const EF_AREAS = [
    { at: SPARKLE_AT[0], tile: 8, opacity: 0.6, edgeAmp: 0.7, edgeFreq: 4,     // 昼の側（lat -11・lon -136、山A）
      holes: { small: 10, seed: 'ef-hole-day', at: [{ lat: -6.5, lon: -140 }] } },
    { at: SPARKLE_AT[1], tile: 6, opacity: 0.8, edgeAmp: 0.55, edgeFreq: 4,    // 夜の側（lat -11・lon -31、山F）
      holes: { small: 16, seed: 'ef-hole-night' } },
  ]
  for (const [n, { at: { lat, lon, edgeSeed }, tile, opacity, edgeAmp, edgeFreq, holes }] of EF_AREAS.entries()) {
    const inArea = sparkleAreaContainsFn(dirOf(lat, lon), R_C + LAND_LIFT, { edgeSeed, edgeAmp, edgeFreq })
    group.add(createPixelGround({
      terrainGeo: geo, segs: TERRAIN_SEGS, center: { lat, lon },
      contains: (la, lo) => inArea(dirOf(la, lo)),
      tiles: EF_TILES, name: 'ef', tile, sub: tile, lift: 0.15, flatOnly: false, opacity, holes, bakeKey: `ef${n + 1}`,
    }))
  }

  const FIELD01_AREAS = [
    [{lat:-60,lon:30},{lat:-37,lon:62},{lat:-43,lon:82},{lat:-60,lon:82}],
    [{lat:-21.7,lon:23.4},{lat:-37.7,lon:15},{lat:-20.5,lon:10.6}],
    [{lat:-44,lon:-134},{lat:-67,lon:-114},{lat:-67,lon:-151.6}],
  ]
  for (const [n, poly] of FIELD01_AREAS.entries()) group.add(createGrassField(poly, noise3D, GRASS_KIND_2, [cakestandHole], `field01-${n + 1}`))

  // --- ksbn / kbw: 緑の陸地の広く空いているところと草地に、ドット絵の ksbn・kbw（どちらも 9 枚＋カケ 6 枚）を穴だらけにまばらに貼る（pixelGround.js） ---
  //   KSBN_AT: 貼る場所の真ん中。道・山・島[GF]・建物を避けて、半径 60m の円がほぼ空き地に収まるところを選んだ
  //     前の 12 か所は草の生えていないところ、後ろの 8 か所は草地（grass2・field01-1・field01-3・grass4・grass3）の中
  //     その次の 2 か所は掲示板の板が 5 枚刺さっている草地（grass3。板の広場の真ん中 lat 53.7・lon -150）で、ksbn（広場の上）と kbw（その南東）を隣り合わせにする
  //     その次の 2 か所は草の生えていないところ（lat -76・lon 129 と lat 11・lon -174）
  //     最後の 1 か所は下葉の草地のうち、下葉のドット絵を貼っていない lon 25 より先（草だけ 3 割の密度で生えている）
  //     下葉の草地のうち、下葉のドット絵を貼っているところ（lon 25 まで）は選ばない
  //   1 か所おきに ksbn と kbw（ksbn の青を白と黒にした版）にする（偶数番目が ksbn）
  //   範囲は EF と同じギザギザの縁の円（真ん中から 50m の ±60%）。そのうち、下葉のドット絵（まわり 6m も）・道（縁から 3m）・島[GF]・KSBN_AVOID にかかるところは貼らない
  //   隣の場所と範囲が重なるところは、真ん中が近い方だけに貼る（どちらからも KSBN_SPLIT (m) 以上近い側だけ。重ねて貼るとちらつくので、境目は少しあける）
  //   平らな陸地だけに貼る（山・海岸の坂には貼らない）
  //   holes: 穴（pixelGround.js の holes）。かたまりがパターンに見えないよう、小さい穴（1〜2 マス）だけを縁にもかかるように（gap: 0）開けてまばらにする
  //     smallRate: マス 1 つあたりの小さい穴の数。0.24 でマスはだいたい 6 割残る（0.5 くらいで半分。1 マス幅のところはできないので、それより増やしてもほとんど減らない）
  //   opacity: 不透明度（下の地面が透けて見える）
  const KSBN_AT = [
    { lat: -70.5, lon:  76.1 }, { lat: -10.5, lon:  16.8 }, { lat: -12.0, lon: -69.6 }, { lat: -60.0, lon: -93.0 },
    { lat: -12.0, lon: -103.3 }, { lat: -39.0, lon:  16.9 }, { lat: -25.5, lon:  49.3 }, { lat:  12.0, lon:  60.8 },
    { lat:  33.0, lon: -13.7 }, { lat: -18.0, lon: 149.6 }, { lat:  58.5, lon: 153.0 }, { lat:  61.5, lon:  74.6 },
    { lat: -42.0, lon:  77.0 }, { lat:  37.0, lon: -104.9 }, { lat:  18.0, lon: -128.5 }, { lat: -45.0, lon: -133.3 },
    { lat:  50.0, lon: 115.0 }, { lat: -55.0, lon:  50.0 }, { lat:  53.7, lon: -150.0 }, { lat:  47.0, lon: -140.0 },
    { lat: -76.0, lon: 129.0 }, { lat:  11.0, lon: -174.0 }, { lat:  61.0, lon:  41.0 },
  ]
  //   KSBN_AVOID: 貼らない円（建物の足もと）。r (m)
  const KSBN_AVOID = [{ ...TREEHOUSE_AT, r: 30 }, { lat: 55.0, lon: -169.3, r: 8 }]   // ツリーハウス・その横の自販機
    .map(a => ({ dir: dirOf(a.lat, a.lon), r: a.r }))
  const KSBN_SPLIT = 5
  const KSBN_EDGE = { edgeAmp: 0.6, edgeFreq: 3 }
  const KSBN_HOLES = { big: 0, smallRate: 0.24, gap: 0 }
  const KSBN_OPACITY = 0.8
  const KSBN_ROAD_CLEAR = ROAD_HALF_WIDTH + 3
  //   下葉のドット絵を貼っているところ（草地の多角形のうち lon 25 まで）と、そのまわり 1 マス（6m）には貼らない。マス目がずれているので、重ならないよう 1 マスあける
  const SHITABA_NEAR_DEG = (6 / R_C) * (180 / Math.PI)
  const nearShitaba = (lat, lon) => {
    const dLon = SHITABA_NEAR_DEG / Math.max(0.1, Math.cos(lat * Math.PI / 180))
    return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => shitabaContains(lat + a * SHITABA_NEAR_DEG, lon + b * dLon))
  }
  const ksbnFree = (lat, lon) => {
    if (lat >= 0 && lat <= 36 && lon >= 72 && lon <= 108) return false   // 島[GF]（緑ではない）
    if (nearShitaba(lat, lon)) return false                              // 下葉と重ねない
    const d = dirOf(lat, lon)
    if (KSBN_AVOID.some(a => d.angleTo(a.dir) * (R_C + LAND_LIFT) < a.r)) return false
    return roadSegs.every(s => arcDistToSeg(d.x, d.y, d.z, s) >= KSBN_ROAD_CLEAR)
  }
  const ksbnDirs = KSBN_AT.map(({ lat, lon }) => dirOf(lat, lon))
  const ksbnNearest = (d, n) => {   // d がほかのどの場所の真ん中よりも、場所 n の真ん中に KSBN_SPLIT 以上近いか
    const own = d.angleTo(ksbnDirs[n]) * (R_C + LAND_LIFT)
    return ksbnDirs.every((o, k) => k === n || own + KSBN_SPLIT <= d.angleTo(o) * (R_C + LAND_LIFT))
  }
  for (const [n, { lat, lon }] of KSBN_AT.entries()) {
    const inArea = sparkleAreaContainsFn(dirOf(lat, lon), R_C + LAND_LIFT, { edgeSeed: 101 + n, ...KSBN_EDGE })
    const kbw = n % 2 === 1
    group.add(createPixelGround({
      terrainGeo: geo, segs: TERRAIN_SEGS, center: { lat, lon },
      contains: (la, lo) => { const d = dirOf(la, lo); return inArea(d) && ksbnNearest(d, n) && ksbnFree(la, lo) },
      tiles: kbw ? KBW_TILES : KSBN_TILES, name: kbw ? 'kbw' : 'ksbn', opacity: KSBN_OPACITY,
      holes: { ...KSBN_HOLES, seed: `ksbn-hole-${n + 1}` }, bakeKey: `ksbn${n + 1}`,
    }))
  }

  // --- ランドマーク: ChairTree (lat=65, lon=-180) ---------------
  const chairTreeWrapper = new THREE.Group()
  const chairTree = createChairTree()
  chairTree.rotation.y = Math.PI / 2
  chairTreeWrapper.add(chairTree)
  chairTreeWrapper.scale.setScalar(6)
  placeOnSurface(group, chairTreeWrapper, 65, -180, R_C + LAND_LIFT)

  // --- ランドマーク: 塔 tou (lat=-8.4, lon=113.8) -----------------
  // 2倍で幅18m × 高さ25.2m。扉のある角（ローカル +X+Z 方向）を北（緯度+方向）から 90° 回した向きにする
  const touWrapper = new THREE.Group()
  const tou = createTou()
  touWrapper.add(tou)
  touWrapper.scale.setScalar(2)
  placeOnSurface(group, touWrapper, -8.4, 113.8, R_C + LAND_LIFT - 0.8)
  tou.rotation.y = northAngle(touWrapper) - Math.PI / 4 + Math.PI / 2
  colliders.push(tou)
  // 扉: 近づくと輪郭が光り、タップで室内へ（main.js の _doors、室内は src/interiors/tou.js）
  //   両開きの 2 枚（扉の色の板）をひとつの見えない板で覆い、その輪郭を光らせる
  {
    const leaves = tou.children.filter(o => o.isMesh && o.material.color?.getHex() === 0x6b5a50)
    const { width, height, depth } = leaves[0].geometry.parameters
    const gap = leaves[0].position.distanceTo(leaves[1].position) - width   // 2 枚の間のすき間
    const door = new THREE.Mesh(new THREE.BoxGeometry(width * 2 + gap, height, depth), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    door.position.addVectors(leaves[0].position, leaves[1].position).multiplyScalar(0.5)
    door.rotation.y = leaves[0].rotation.y
    tou.add(door)
    addDoorGlow(door)
    const out = new THREE.Vector3(1, 0, 1).normalize()   // 扉は +x+z の角の斜めの面
    // 扉は角の切り欠きの奥にあり、当たり判定（四角）の角からは 4.3m ほど離れるので、出入りできる距離を広げる
    tou.userData.door = { id: 'tou', mesh: door, local: new THREE.Vector3(door.position.x, 0, door.position.z), outward: out, reach: 5 }
    mergeStatic(tou, { keep: o => o === door })   // 動かない部品をマテリアルごとにまとめて描画の回数を減らす（扉の光る輪郭は残す）
  }

  // --- ランドマーク: ツリーハウス (lat=53.0, lon=-171.0) -----------
  // 2倍で高さ約22m。当たり判定は幹のまわりだけ（部屋は頭上なので下をくぐれる）
  const treehouseWrapper = new THREE.Group()
  const treehouse = createTreehouse()
  treehouse.rotation.y = Math.PI   // 正面（扉・はしご側）の向きを 180° 回す
  // 逆光で暗く見えるので、それぞれの面を自分の色で少しだけ自発光させる
  treehouse.traverse(o => {
    if (o.material?.emissive) { o.material.emissive.copy(o.material.color); o.material.emissiveIntensity = 0.1 }
  })
  treehouseWrapper.add(treehouse)
  treehouseWrapper.scale.setScalar(2)
  placeOnSurface(group, treehouseWrapper, TREEHOUSE_AT.lat, TREEHOUSE_AT.lon, R_C + LAND_LIFT - 0.3)
  colliders.push(treehouse)
  // 近づくと扉の輪郭が光り、タップでドット絵のページを開く（main.js の _glowSpots、pixelScene.js）。扉は頭上なので、地面に落とした位置から測る
  {
    const door = treehouse.userData.doorPanel
    addDoorGlow(door)
    const local = door.getWorldPosition(new THREE.Vector3()).applyMatrix4(treehouse.matrixWorld.clone().invert())
    treehouse.userData.glowSpot = { mesh: door, local, reach: 5 }   // local: treehouse のローカル座標
    treehouse.userData.glowSpot.onTap = () => openPixelScene(TREEHOUSE_PIXEL_LAYERS, { text: TREEHOUSE_PIXEL_TEXT })
    mergeStatic(treehouse, { keep: o => o === door })   // 扉（光る輪郭付き）以外をマテリアルごとにまとめる
  }

  // --- ランドマーク: 看板 kanban (lat=83.0, lon=-160.0) ------------
  // 16.7倍で高さ約20m、横幅だけさらに 1.5 倍（約15m）。地面に 2m めり込ませる。表（黒板・ローカル +Z）を北（緯度+方向）へ向ける
  const kanbanWrapper = new THREE.Group()
  const kanban = createKanban()
  kanban.scale.x = 1.5   // 横幅（ローカル X）だけ広げる。弓なりは Z 方向なので形は崩れない
  kanbanWrapper.add(kanban)
  kanbanWrapper.scale.setScalar(16.7)
  placeOnSurface(group, kanbanWrapper, 83.0, -160.0, R_C + LAND_LIFT - 2.0)
  kanban.rotation.y = northAngle(kanbanWrapper)
  colliders.push(kanban)
  {
    // フレーム（黒板以外の板）をメタリックにする。映り込みは看板まわりの夜景（nightEnv.js）
    const frame = kanban.children.find(o => o.isMesh && o !== kanban.userData.board)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xc2c6dc, metalness: 1, roughness: 0.15, envMapIntensity: 2.0 })
    frame.material = frameMat
    applyNightEnv(renderer, frameMat)
  }
  {
    // 黒板に更新履歴を電光掲示板風に出す（__CHANGELOG__ はビルド時に git log から作る。vite.config.js）
    const board = kanban.userData.board
    board.geometry.computeBoundingBox()
    const size = board.geometry.boundingBox.getSize(new THREE.Vector3())
    addLedBoard(board, size.x * kanban.scale.x / size.y, __CHANGELOG__)   // 横に広げたぶん列を増やし、ドットを丸いままにする
    addKanbanLabel(kanban, board)
  }

  // --- ランドマーク: 柵 saku_1 (lat=-5.6, lon=100.0) ----------------
  let sakuFlowerStems   // 囲いの中の花の茎（InstancedMesh）。イーゼルのところで茎の先に花を咲かせる
  let sakuFlowerHeads   // その茎の先の花（InstancedMesh。イーゼルのところで作る）
  let flowerStand       // 階段の前の台に花を 1 本置く・取る窓口（main.js）
  // 3.6倍で高さ約4m（地面に 0.7m めり込ませる）。上から見て左がコの字に凹んだ囲い（約42m × 31m）を、直線と角のピースで組む
  // 図の上（ローカル -Z）を北（緯度+方向）へ向ける。囲いの中には入れない（外側の凹みには入れる）
  {
    const SAKU_RADIUS = R_C + LAND_LIFT - 0.7
    const sakuWrapper = new THREE.Group()
    const sakuField = createSakuField()
    sakuWrapper.add(sakuField)
    sakuWrapper.scale.setScalar(3.6)
    placeOnSurface(group, sakuWrapper, -5.6, 100.0, SAKU_RADIUS)
    const n0 = sakuWrapper.position.clone().normalize()
    sakuField.rotation.y = northAngle(sakuWrapper) + Math.PI

    // 囲いが広く、平らなままだと端が球面から浮く（端で約0.6m）ので、ピースごとに根元を球面へ下ろして法線に合わせて傾ける
    sakuWrapper.updateMatrix()
    sakuField.updateMatrix()
    const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3()
    const sakuPieces = new THREE.Group()   // ピースはまとめて 1 つのメッシュ・線にする
    group.add(sakuPieces)
    for (const piece of sakuField.children.filter(o => !o.userData.footprint)) {
      piece.updateMatrix()
      _m.multiplyMatrices(sakuWrapper.matrix, sakuField.matrix).multiply(piece.matrix).decompose(_p, _q, _s)
      const n = _p.clone().normalize()
      piece.position.copy(n).multiplyScalar(piece.userData.onGround ? R_C + LAND_LIFT - 0.05 : SAKU_RADIUS)
      piece.quaternion.setFromUnitVectors(n0, n).multiply(_q)
      piece.scale.copy(_s)
      sakuPieces.add(piece)   // 球面に直接置く（sakuField には当たり判定の矩形だけ残る）
    }
    const platform = sakuField.userData.platform
    mergeStatic(sakuPieces, { keep: o => o === platform })   // 台は光る接地ラインと上の花を付けるので残す
    colliders.push(...sakuField.children)
    flowerStand = createFlowerStand(platform, sakuField.userData.platformCol, () => [sakuFlowerStems, sakuFlowerHeads])
    group.add(createSakuGrass(sakuWrapper, sakuField, { ...GRASS_KIND_1, density: 2 / 3 * 0.5 }))   // 草地の半分の量
    sakuFlowerStems = createSakuGrass(sakuWrapper, sakuField, FLOWER_STEM_KIND)
    group.add(sakuFlowerStems)
  }

  // --- ランドマーク: 階段の館 kaidan_palace (lat=5.8, lon=-128.0) ------------
  // 6倍で高さ18m × 幅21.6m × 奥行き28.2m。地面に 1m めり込ませる（大きいので角が地面から浮かないように）
  // 正面（低い段・扉のある側、ローカル +Z）を北（緯度+方向）へ向けてから、Y 軸で -45° 回す
  const kaidanWrapper = new THREE.Group()
  const kaidan = createKaidanPalace()
  kaidanWrapper.add(kaidan)
  kaidanWrapper.scale.setScalar(6)
  placeOnSurface(group, kaidanWrapper, 5.8, -128.0, R_C + LAND_LIFT - 1.0)
  kaidan.rotation.y = northAngle(kaidanWrapper) - Math.PI / 4
  colliders.push(kaidan)
  mergeStatic(kaidan)

  // --- ランドマーク: イーゼル easel (lat=-6.6, lon=104.0) ------------
  // 柵の囲い（花壇）の前に置く。2.35倍で高さ約4m、地面に 0.5m めり込ませる。正面（キャンバス・ローカル +Z）を花壇の中心と反対へ向ける
  // 近づくとドアのようにキャンバスの輪郭が光る（入れない。main.js の _glowSpots）
  const easelWrapper = new THREE.Group()
  const easel = createEasel()
  easelWrapper.add(easel)
  easelWrapper.scale.setScalar(2.35)
  placeOnSurface(group, easelWrapper, -6.6, 104.0, R_C + LAND_LIFT - 0.5)
  easel.rotation.y = headingTo(easelWrapper, -5.6, 100.0) + Math.PI   // 花壇の中心の反対
  {
    const canvas = easel.userData.canvas
    addDoorGlow(canvas)
    easel.userData.glowSpot = { mesh: canvas, local: canvas.position.clone(), reach: 4.5 }   // local: easel のローカル座標

    // 花壇の茎の先に、キャンバスの絵を切り抜いた花を咲かせる（茎と同じインスタンスの行列を使う）
    // キャンバスをタップすると画像切り抜きページを開き、ok で花の形を作り直す（flowerCut.js）
    const tex = canvas.material[4].map   // キャンバスの正面（+Z）の絵
    const flowers = new THREE.InstancedMesh(
      createFlowerGeometry(FLOWER_STEM_TIP),
      new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, roughness: 0.9, side: THREE.DoubleSide }),
      sakuFlowerStems.count,
    )
    // 茎の先端を中心に、花ごとに向き（0〜180°）と前後の傾き（俯き 5°〜仰向き 20°）をランダムにする
    {
      const rng = Alea('flower-head')
      const tip = new THREE.Vector3(...FLOWER_STEM_TIP)
      const stemM = new THREE.Matrix4(), turn = new THREE.Matrix4(), m = new THREE.Matrix4()
      const toTip = new THREE.Matrix4().makeTranslation(tip), fromTip = new THREE.Matrix4().makeTranslation(tip.clone().negate())
      const euler = new THREE.Euler(0, 0, 0, 'YXZ')
      for (let i = 0; i < flowers.count; i++) {
        sakuFlowerStems.getMatrixAt(i, stemM)
        euler.set(-THREE.MathUtils.degToRad(-5 + 25 * rng()), rng() * Math.PI, 0)   // x: 負で仰向き（面が上を向く）
        turn.makeRotationFromEuler(euler)
        m.multiplyMatrices(stemM, toTip).multiply(turn).multiply(fromTip)
        flowers.setMatrixAt(i, m)
      }
      flowers.instanceMatrix.needsUpdate = true
    }
    flowers.frustumCulled = false
    flowers.castShadow = true
    group.add(flowers)
    sakuFlowerHeads = flowers
    easel.userData.glowSpot.onTap = () => openFlowerCut(tex.image.src, () => {
      flowers.geometry.dispose()
      flowers.geometry = createFlowerGeometry(FLOWER_STEM_TIP)
    })
  }
  colliders.push(easel)
  mergeStatic(easel, { keep: o => o === easel.userData.canvas })   // キャンバス（光る輪郭・花の絵）以外をまとめる

  // --- ランドマーク: コイン箱 coinbox (lat=-6.0, lon=100.314) ------------
  // 柵の囲い（花壇）の凹みに置く（柵にめり込まないよう lon=100.0 から東へ 2m ずらす）。2.35倍で高さ約2.5m
  // 正面（投入口のある側・ローカル +Z）を東（経度+方向）へ向ける
  const coinboxWrapper = new THREE.Group()
  const coinbox = createCoinbox()
  coinboxWrapper.add(coinbox)
  coinboxWrapper.scale.setScalar(2.35)
  const COINBOX_SINK = 0.1   // 地面にめり込ませる量 (m)
  const COINBOX_LON = 100.0 + THREE.MathUtils.radToDeg(2 / ((R_C + LAND_LIFT) * Math.cos(THREE.MathUtils.degToRad(6.0))))   // 東へ 2m
  placeOnSurface(group, coinboxWrapper, -6.0, COINBOX_LON, R_C + LAND_LIFT - COINBOX_SINK)
  coinbox.rotation.y = headingTo(coinboxWrapper, -6.0, COINBOX_LON + 1)
  {
    // 金色の部分（箱と投入口の円盤）をメタリックにする。映り込みはコイン・看板と同じ夜景（nightEnv.js）
    const goldMat = coinbox.children[1].material   // children[1] = 金の箱（円盤も同じマテリアルを使う）
    const metalMat = new THREE.MeshStandardMaterial({ color: goldMat.color, metalness: 0.9, roughness: 0.06, envMapIntensity: 2.0 })
    coinbox.traverse(o => { if (o.isMesh && o.material === goldMat) o.material = metalMat })
    applyNightEnv(renderer, metalMat)
  }
  {
    // 近づくと、台が地面に入るところ（接地ライン）がドアのように光る（入れない。main.js の _glowSpots）
    const base = coinbox.children[0]   // children[0] = 茶色の台（BoxGeometry、中心が台の真ん中）
    const s = coinboxWrapper.scale.x
    addGroundGlow(base, { y: -base.geometry.parameters.height / 2 + COINBOX_SINK / s, pad: 0.1 / s, band: 0.12 / s })
    coinbox.userData.glowSpot = { mesh: base, local: new THREE.Vector3(), reach: 4.5, coinbox: true }   // local: coinbox のローカル座標。coinbox: Enter でコインを 1 枚入れる（main.js）
  }
  colliders.push(coinbox)
  // 台（光る接地ライン）と投入口（コインの演出で使う）以外をまとめる
  mergeStatic(coinbox, { keep: o => o === coinbox.userData.glowSpot.mesh || o === coinbox.userData.slot })

  // --- 自販機（my-3d-parts/landmark/jihanki.js）: 高さ 3m で 3 か所に置く ------------
  //   向き face: 正面（ローカル +Z）を向ける方角。ユーザーの言う「東」は lon が減る向き（コンパスの E とは逆）なので、
  //   東 = [0, -1]・北東 = [1, -1]（[lat の増える向き, lon の増える向き] を地面の上の m で）
  const JIHANKI_H = 3, JIHANKI_SINK = 0.1   // 高さ (m)・地面にめり込ませる量 (m)
  const JIHANKI_GLOW = 0.1   // 自発光（色に対する割合。部品の標準は 0.45。窓の缶・投入口も合わせる）
  const JIHANKI_PART_GLOW = 0.45
  // 頂点の色を使う白の Lambert（自発光も頂点の色 × JIHANKI_GLOW）。3 台で共有する
  const jihankiMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color(JIHANKI_GLOW, JIHANKI_GLOW, JIHANKI_GLOW) })
  jihankiMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor;')
  }
  // keep のもの（とその中）を除いて、絵のない Lambert のパーツの色を頂点の色へ移し jihankiMat にする。残るマテリアルは自発光を JIHANKI_GLOW にそろえる
  const jihankiFlatColors = (root, keep) => {
    const rest = new Set()
    const visit = o => {
      if (o !== root && keep(o)) { o.traverse(c => { if (c.isMesh) rest.add(c.material) }); return }
      const m = o.material
      if (o.isMesh && m?.isMeshLambertMaterial && !m.map && !m.transparent && m.visible) {
        const g = o.geometry.clone(), n = g.attributes.position.count, col = new Float32Array(n * 3)
        for (let i = 0; i < n; i++) { col[i * 3] = m.color.r; col[i * 3 + 1] = m.color.g; col[i * 3 + 2] = m.color.b }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3))
        o.geometry = g; o.material = jihankiMat
      } else if (o.isMesh) rest.add(m)
      for (const c of o.children) visit(c)
    }
    visit(root)
    for (const m of rest) if (m?.isMeshLambertMaterial && m.emissive) m.emissive.multiplyScalar(JIHANKI_GLOW / JIHANKI_PART_GLOW)
  }
  const JIHANKI_SPOTS = [
    { lat: 25.2, lon:  -86.7, face: [0, -1] },   // 東向き
    { lat: 65.0, lon:  118.0, face: [0, -1] },   // 東向き
    { lat: 55.0, lon: -169.3, face: [1, -1] },   // 北東向き
  ]
  for (const { lat, lon, face: [fn, fe] } of JIHANKI_SPOTS) {
    const wrapper = new THREE.Group()
    const jihanki = createJihanki()
    wrapper.add(jihanki)
    wrapper.scale.setScalar(JIHANKI_H / 1.8)   // 部品は高さ 1.8m
    placeOnSurface(group, wrapper, lat, lon, R_C + LAND_LIFT - JIHANKI_SINK)
    const dDeg = THREE.MathUtils.radToDeg(1 / (R_C + LAND_LIFT))   // 1m ぶんの角度
    jihanki.rotation.y = headingTo(wrapper, lat + fn * dDeg, lon + fe * dDeg / Math.cos(THREE.MathUtils.degToRad(lat)))
    landmarkShadow(jihanki, wrapper)
    // 近づくと本体の接地ラインが光り、コインを入れられる（main.js。投入口へのドラッグ・タップ・Enter）
    const { base, baseSize, slot, slotMeshes, tray } = jihanki.userData
    const s = wrapper.scale.x
    addGroundGlow(base, { y: JIHANKI_SINK / s, pad: 0.1 / s, band: 0.12 / s, width: baseSize.w, depth: baseSize.d })
    jihanki.userData.glowSpot = { mesh: base, local: new THREE.Vector3(0, 0, baseSize.d / 2), reach: 5, jihanki }
    // 取り出し口に缶が出ているときは、缶の下（取り出し口の底）が光り、選ぶと sabちゃんが持つ（main.js）
    const { trayHit, trayKanSize: ks } = jihanki.userData
    addGroundGlow(trayHit, { y: -trayHit.position.y + 0.005, pad: 0.03, band: 0.03, width: ks.length, depth: ks.diameter })
    // 本体と同じ大きさの見えない箱（コインを入れる・缶を取るときの当たり。投入口や缶に当てなくても本体のどこかに当たればよい。main.js）
    const bodyHit = new THREE.Mesh(new THREE.BoxGeometry(baseSize.w, 1.8, baseSize.d), new THREE.MeshBasicMaterial({ visible: false }))
    bodyHit.name = '本体の当たり'
    bodyHit.position.y = 0.9
    jihanki.add(bodyHit)
    jihanki.userData.bodyHit = bodyHit
    colliders.push(jihanki)
    jihankis.push(jihanki)
    // 投入口のメッシュ（コインの当たり）・投入口の面・取り出し口の置き場（缶の当たりを含む）・光る所はまとめない
    // それ以外の色だけのパーツは、色を頂点の色に移して 1 つのマテリアルにそろえ、影を落とすもの・落とさないもので 1 メッシュずつにまとめる
    const keepSet = new Set([...slotMeshes, slot, tray, base, bodyHit])
    jihankiFlatColors(jihanki, o => keepSet.has(o))
    mergeStatic(jihanki, { keep: o => keepSet.has(o) })
  }

  // --- ベンチ（my-3d-parts/landmark/bench.js）---------------------------
  // 横幅 BENCH_W (m)（高さはその約 0.35 倍）。地面に BENCH_SINK (m) めり込ませる
  //   向き face: 正面（ローカル +Z）を向ける方角。[lat の増える向き, lon の増える向き]。ここでの東は lon が減る向き（コンパスの E とは逆）
  //   sink があればその場所だけ BENCH_SINK の代わりにその量 (m) 沈める
  //   roof: true の所は、ベンチの上に屋根（my-3d-parts/landmark/yane.js）をかける（1 つだけで置いてあるベンチ。lat 54.6・lon -170.6 は除く）
  const BENCH_W = 3.5, BENCH_SINK = 1.0
  const BENCH_SPOTS = [
    { lat: 41.619, lon: 167.423, face: [0, -1], roof: true },   // 東向き（lat 42.4・lon 167 から西（lon が増える向き）へ 2m・南へ 5m）
    { lat: 23.0, lon: -131.6, face: [1, 0], roof: true },      // 北向き
    { lat: 40.4, lon: -168.3, face: [0, 1], roof: true },      // 西向き（lon が増える向き）
    { lat: 13.0, lon: -170.0, face: [-1, 0], roof: true },     // 南向き
    // lat -58・lon -150 から北へ 3 つ並べる。西向き（lon が増える向き）。間を 1m あける（中心どうしはベンチの横幅 BENCH_W + 1m）
    ...Array.from({ length: 3 }, (_, i) => ({
      lat: -58.0 + i * THREE.MathUtils.radToDeg((BENCH_W + 1) / (R_C + LAND_LIFT)),
      lon: -150.0,
      face: [0, 1],
    })),
    { lat: -3.7, lon: 117.6, face: [-1, 0], roof: true },      // 南向き
    { lat: 40.0, lon: 24.3, face: [1, 0], roof: true },        // 北向き
    { lat: 16.0, lon: -44.7, face: [0, 1], roof: true },       // 西向き（lon が増える向き）
    { lat: -3.7, lon: 23.0, face: [-1, 0], roof: true },       // 南向き
    { lat: -42.6, lon: 12.5, face: [0, -1], roof: true },      // 東向き（lon が減る向き）
    { lat: 63.5, lon: 67.0, face: [1, 0], roof: true },        // 北向き
    { lat: 54.595, lon: -170.558, face: [0, -1] }, // 東向き（lon が減る向き）（lat 56・lon -170 から東（lon が減る向き）へ 2m・南へ 9m）
    { lat: 42.7, lon: -5.7, face: [0, -1], roof: true },       // 東向き（lon が減る向き）
    { lat: 42.7, lon: -116.0, face: [0, 1], roof: true },      // 西向き（lon が増える向き）
    { lat: -10.0, lon: 164.0, face: [1, 0], roof: true },      // 北向き
    { lat: 58.0, lon: -57.0, face: [-1, 0], roof: true },      // 南向き
    { lat: 49.0, lon: 17.5, face: [0, 1], roof: true },        // 西向き（lon が増える向き）
    // lat -4.4・lon -52 から東（lon が減る向き）へ 6 つ並べる。南向き。間を 1m あける（中心どうしはベンチの横幅 BENCH_W + 1m）
    ...Array.from({ length: 6 }, (_, i) => ({
      lat: -4.4,
      lon: -52.0 - i * THREE.MathUtils.radToDeg((BENCH_W + 1) / (R_C + LAND_LIFT)) / Math.cos(THREE.MathUtils.degToRad(-4.4)),
      face: [-1, 0],
    })),
    // lat 27.5・lon 67 から東（lon が減る向き）へ 2 つ並べる。南向き。間は上と同じ 1m
    ...Array.from({ length: 2 }, (_, i) => ({
      lat: 27.5,
      lon: 67.0 - i * THREE.MathUtils.radToDeg((BENCH_W + 1) / (R_C + LAND_LIFT)) / Math.cos(THREE.MathUtils.degToRad(27.5)),
      face: [-1, 0],
    })),
    // lat -35・lon 70 から東（lon が減る向き）へ 3 つ並べる。北向き。間は 1m
    ...Array.from({ length: 3 }, (_, i) => ({
      lat: -35.0,
      lon: 70.0 - i * THREE.MathUtils.radToDeg((BENCH_W + 1) / (R_C + LAND_LIFT)) / Math.cos(THREE.MathUtils.degToRad(-35.0)),
      face: [1, 0],
    })),
    // lat 85.3・lon -60 から lon が増える向き（西）へ 3 つ並べる。北向き。間は 1m（北極の近くなので lon は 1 つで約 8.6° 進む）
    ...Array.from({ length: 3 }, (_, i) => ({
      lat: 85.3,
      lon: -60.0 + i * THREE.MathUtils.radToDeg((BENCH_W + 1) / (R_C + LAND_LIFT)) / Math.cos(THREE.MathUtils.degToRad(85.3)),
      face: [1, 0],
    })),
    // lat -50・lon 147.4 から lon が増える向き（西）へ 2 つ並べる。北向き。間は 1m
    ...Array.from({ length: 2 }, (_, i) => ({
      lat: -50.0,
      lon: 147.4 + i * THREE.MathUtils.radToDeg((BENCH_W + 1) / (R_C + LAND_LIFT)) / Math.cos(THREE.MathUtils.degToRad(-50.0)),
      face: [1, 0],
    })),
    // lat -63・lon 3.5 から南へ 2 つ並べる。東向き（lon が減る向き）。間は 1m
    ...Array.from({ length: 2 }, (_, i) => ({
      lat: -63.0 - i * THREE.MathUtils.radToDeg((BENCH_W + 1) / (R_C + LAND_LIFT)),
      lon: 3.5,
      face: [0, -1],
    })),
    // lat -32・lon 46 から北へ 3 つ並べる。西向き（lon が増える向き）。間は 1m
    ...Array.from({ length: 3 }, (_, i) => ({
      lat: -32.0 + i * THREE.MathUtils.radToDeg((BENCH_W + 1) / (R_C + LAND_LIFT)),
      lon: 46.0,
      face: [0, 1],
    })),
  ]
  // まとめて描く（createBenchInstances）。影を落とす側（landmarkShadow と同じ、太陽の当たる x > 0）と落とさない側で 1 つずつ（描画 2 回）
  //   上に乗れる（当たり判定は置かない）。乗る高さは main.js がベンチのメッシュ（benchMeshes）を測り、真ん中へ吸い付かせる
  //   benchSeats: 場所ごとに、ベンチと同じ置き場所・向き・倍率の空の Object3D（原点=ベンチの底面の真ん中・ローカル +Z が正面）
  const benchHits = [], benchSeats = [], benchMeshes = []
  // 屋根の色の番号：昼の側（x > 0、つまり |lon| > 90）を先に 0, 1, …、夜の側はその続き（夜の側を足したときに昼の側の色を変えないため）
  const isDaySpot = lon => Math.cos(THREE.MathUtils.degToRad(lon)) < 0
  const dayRoofs = BENCH_SPOTS.filter(b => b.roof && isDaySpot(b.lon)).length
  let dayRoofNo = 0, nightRoofNo = 0
  const ROOF_SCALE = 1.5   // 屋根の倍率（部品は板 5.5×3m → 8.25×4.5m）
  // 屋根の豆電球（屋根の座標。ROOF_SCALE 倍になる）。暖色。消えているときは白っぽいガラスの色
  const ROOF_BULB_R = 0.14, ROOF_CORD = 0.15
  const roofBulbGeo = new THREE.SphereGeometry(ROOF_BULB_R, 10, 8).scale(1, 1.25, 1)
  const roofBulbMat = new THREE.MeshLambertMaterial({ color: 0xfff1dc, emissive: 0xff7a30, emissiveIntensity: 0 })
  const roofCordMat = new THREE.MeshLambertMaterial({ color: 0x3a3028 })
  // ランプシェード：焦げ茶の、上がすぼまった四角錐の台（横から見ると台形・真下から見ると正方形）。上下は開いている（内側も見えるよう両面）
  //   ROOF_SHADE_TOP・ROOF_SHADE_BOTTOM は上と下の正方形の辺の半分。CylinderGeometry の 4 分割は角までの半径なので √2 倍して渡す
  const ROOF_SHADE_H = 0.22, ROOF_SHADE_TOP = 0.08, ROOF_SHADE_BOTTOM = 0.26
  const roofShadeGeo = new THREE.CylinderGeometry(ROOF_SHADE_TOP * Math.SQRT2, ROOF_SHADE_BOTTOM * Math.SQRT2, ROOF_SHADE_H, 4, 1, true)
  const roofShadeMat = new THREE.MeshLambertMaterial({ color: 0x4a2c1a, side: THREE.DoubleSide, flatShading: true })
  const ROOF_SINK = 1.0    // 支柱が地面に埋まる長さ (m)。部品のままだと 1.5 倍で約 1.64m 埋まるので、その分だけ屋根を持ち上げる
  for (const { lat, lon, face: [fn, fe], sink = BENCH_SINK, roof = false } of BENCH_SPOTS) {
    const wrapper = new THREE.Group()
    const hit = new THREE.Object3D(); hit.name = 'ベンチの座る所'
    hit.userData.half = { w: BENCH_BOUNDS.w / 2, d: BENCH_BOUNDS.d / 2 }   // ローカル XZ の半分の大きさ（ベンチの外形）
    wrapper.add(hit)
    wrapper.scale.setScalar(BENCH_W / BENCH_BOUNDS.w)
    placeOnSurface(group, wrapper, lat, lon, R_C + LAND_LIFT - sink)
    const dDeg = THREE.MathUtils.radToDeg(1 / (R_C + LAND_LIFT))   // 1m ぶんの角度
    hit.rotation.y = headingTo(wrapper, lat + fn * dDeg, lon + fe * dDeg / Math.cos(THREE.MathUtils.degToRad(lat)))
    wrapper.updateMatrix(); hit.updateMatrix()
    benchSeats.push(hit)
    benchHits.push({ m: new THREE.Matrix4().multiplyMatrices(wrapper.matrix, hit.matrix), cast: wrapper.position.x > 0 })
    if (roof) {
      // 屋根：ベンチの真ん中の真上に、梁がベンチの長い辺（ローカル X）と平行になるように置く。支柱の下が地面に ROOF_SINK だけ埋まる高さに置く
      //   ROOF_SCALE 倍にする（支柱はベンチの真ん中から長い辺の向きに ±2.66 × ROOF_SCALE m）
      //   板の色は屋根ごとに違うパステルカラー（色相を黄金比ずつずらす。彩度・明るさは randomPastel と同じくらい）
      //   当たり判定はない（ベンチと同じ。支柱は細いので通り抜ける）
      const roofWrapper = new THREE.Group()
      const roofNo = isDaySpot(lon) ? dayRoofNo++ : dayRoofs + nightRoofNo++
      const hue = (0.55 + roofNo * 0.618034) % 1
      const yane = createYane({ boardColor: '#' + new THREE.Color().setHSL(hue, 0.7, 0.79, THREE.SRGBColorSpace).getHexString() })
      roofWrapper.add(yane)
      placeOnSurface(group, roofWrapper, lat, lon, R_C + LAND_LIFT + (-YANE_POST_BOTTOM * ROOF_SCALE - ROOF_SINK))
      yane.rotation.y = hit.rotation.y - YANE_BEAM_ANGLE
      yane.scale.setScalar(ROOF_SCALE)
      landmarkShadow(yane, roofWrapper)
      // 豆電球：夜の側の屋根だけ。屋根の真ん中、梁の下面（屋根の座標で高さ 2.326）から短いコードで下げる。ふだんは消えていて、近づくと main.js が光らせる
      if (!isDaySpot(lon)) {
        const cord = new THREE.Mesh(new THREE.BoxGeometry(0.015, ROOF_CORD, 0.015), roofCordMat)
        cord.position.y = 2.326 - ROOF_CORD / 2
        const bulbMat = roofBulbMat.clone()   // 1 つずつ点け消しできるよう屋根ごとに複製する
        const bulb = new THREE.Mesh(roofBulbGeo, bulbMat)
        bulb.position.y = 2.326 - ROOF_CORD - ROOF_BULB_R * 0.8
        // シェードは上の端を電球のてっぺん（縦に 1.25 倍した球）より少し上にし、電球の上半分を覆う（コードは上の穴を通る）
        const shade = new THREE.Mesh(roofShadeGeo, roofShadeMat)
        shade.position.y = bulb.position.y + ROOF_BULB_R * 1.25 + 0.01 - ROOF_SHADE_H / 2
        shade.rotation.y = YANE_BEAM_ANGLE + Math.PI / 4   // 4 分割の角は軸の上にあるので 45° 回し、四角の辺を梁（＝ベンチの長い辺）にそろえる
        yane.add(cord, bulb, shade)
        roofWrapper.updateMatrixWorld(true)
        roofBulbs.push({ pos: bulb.getWorldPosition(new THREE.Vector3()), glow: bulbMat })   // group はまだ動かしていないので、ワールド＝group のローカル
      }
    }
  }
  for (const cast of [true, false]) {
    const list = benchHits.filter(b => b.cast === cast)
    if (!list.length) continue
    const inst = createBenchInstances(list.length, { castShadow: cast })
    list.forEach((b, i) => inst.set(i, b.m))   // m は group の中での置き場所（wrapper も group の直下）
    inst.commit()
    group.add(inst.mesh)
    benchMeshes.push(inst.mesh)
  }

  // --- 無人販売所（my-3d-parts/landmark/mujin.js）: 10 か所に置く ------------
  // 自販機の 1.5 倍の倍率（部品の 1.8m → 4.5m）で高さ約 5m。地面に 1m めり込ませる（0.1m・0.6m では浮いて見えた）
  //   向き face: 正面（棚のある側・ローカル +Z）を向ける方角。ユーザーの言う「東」は lon が減る向き（コンパスの E とは逆）なので、
  //   [lat の増える向き, lon の増える向き] で 北 = [1, 0]・南 = [-1, 0]・東 = [0, -1]・西 = [0, 1]・北東 = [1, -1]・北西 = [1, 1]
  const MUJIN_SINK = 1.0
  // ねうさぎ（pixelArt/neusagi.js、44×40 マス）を貼る位置。単位は販売所の部品のまま（1 = 1m、置くときに 2.5 倍）
  //   奥の黒い背板は高さ 0.64〜1.82・手前の面が z = -0.185。絵の高さ 1.09（幅 1.2）で、下端を棚の上あたりに置き、背板から 0.01 浮かせる
  const NEUSAGI_H = 1.09, NEUSAGI_BOTTOM = 0.70, NEUSAGI_Z = -0.175
  const MUJIN_SPOTS = [
    { lat:  13.4, lon: -144.8, face: [1, 1] },    // 北西向き
    { lat:  50.0, lon:   21.0, face: [-1, 0], neusagi: true },   // 南向き。奥の壁にねうさぎのドット絵
    { lat: -68.0, lon:  153.5, face: [1, 0] },    // 北向き
    { lat: -72.0, lon: -115.0, face: [1, -1] },   // 北東向き
    { lat:  18.0, lon:  -46.0, face: [-1, 0] },   // 南向き
    { lat: -44.0, lon:  155.6, face: [1, 0] },    // 北向き
    { lat:  10.0, lon: -179.0, face: [0, 1] },    // 西向き（lon が増える向き）
    { lat:  -4.0, lon:   21.0, face: [-1, 0] },   // 南向き
    { lat: -68.4, lon:    8.6, face: [0, -1] },   // 東向き（lon が減る向き）
    { lat: -12.6, lon:  107.7, face: [0, 1] },    // 西向き（lon が増える向き）
  ]
  // 全部の台をまとめて描く：パーツの色を頂点の色へ移して 1 つのマテリアルにそろえ、輪郭線も 1 つのマテリアルにして、
  // 全部の台を mujins の中で mergeStatic する → 影を落とす台・落とさない台の本体 2 メッシュ＋輪郭線 1 本（描画 3 回）
  const mujins = new THREE.Group()
  mujins.name = '無人販売所（まとめ）'
  group.add(mujins)
  const mujinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })   // 部品のマテリアルと同じ（色だけ頂点へ）
  const mujinLineMat = new THREE.LineBasicMaterial({ color: 0x4a4f5e })   // 部品の輪郭線と同じ色
  const mujinColorGeo = new Map()   // 元のジオメトリ＋色 → 頂点の色をつけたジオメトリ（同じ形・同じ色のパーツで使い回す）
  const neusagiAnchors = []   // ねうさぎを貼る位置（中身のない Object3D は mergeStatic で残るので、まとめたあとに絵を足す）
  for (const { lat, lon, face: [fn, fe], neusagi } of MUJIN_SPOTS) {
    const wrapper = new THREE.Group()
    const mujin = createMujin()
    wrapper.add(mujin)
    wrapper.scale.setScalar(4.5 / 1.8)
    placeOnSurface(mujins, wrapper, lat, lon, R_C + LAND_LIFT - MUJIN_SINK)
    const dDeg = THREE.MathUtils.radToDeg(1 / (R_C + LAND_LIFT))   // 1m ぶんの角度
    mujin.rotation.y = headingTo(wrapper, lat + fn * dDeg, lon + fe * dDeg / Math.cos(THREE.MathUtils.degToRad(lat)))
    landmarkShadow(mujin, wrapper)
    mujin.traverse(o => {
      if (o.isLineSegments) { o.material = mujinLineMat; return }
      if (!o.isMesh) return
      const c = o.material.color, key = o.geometry.uuid + c.getHexString()
      if (!mujinColorGeo.has(key)) {
        const g = o.geometry.clone(), n = g.attributes.position.count, col = new Float32Array(n * 3)
        for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3))
        mujinColorGeo.set(key, g)
      }
      o.geometry = mujinColorGeo.get(key)
      o.material = mujinMat
    })
    // 当たり判定：メッシュはまとめて外れるので、footprint だけ持つ空の Object3D を台の原点に残す（mergeStatic は残す）
    const hit = new THREE.Object3D()
    hit.name = '無人販売所の当たり'
    hit.userData.footprint = mujin.userData.footprint
    mujin.add(hit)
    colliders.push(hit)
    if (neusagi) {
      const anchor = new THREE.Object3D()
      anchor.name = 'ねうさぎの位置'
      anchor.position.set(0, NEUSAGI_BOTTOM, NEUSAGI_Z)
      mujin.add(anchor)
      neusagiAnchors.push(anchor)
    }
  }
  mergeStatic(mujins)
  for (const anchor of neusagiAnchors) anchor.add(createWallSprite(NEUSAGI, NEUSAGI_H))

  // --- ランドマーク: SShall (lat=27.0, lon=161.875) ------------
  // lon=161.0 から lon が増える側へ 5m ずらした（緯度 27° で 1° ≒ 5.7m）
  // 2倍で高さ約15m（塔の円錐屋根の先）。原点は塔の中心。正面（扉のある側・ローカル +Z）を西（経度-方向）へ向ける
  // 倍率を変えるときは室内（src/interiors/sshall.js の SCALE）も合わせる
  // 当たり判定は棟2つと塔の矩形3つ（userData.colliders）
  const sshallWrapper = new THREE.Group()
  const sshall = createSShall()
  sshallWrapper.add(sshall)
  sshallWrapper.scale.setScalar(2)
  const SSHALL_SINK = 1.0   // 地面にめり込ませる量 (m)
  placeOnSurface(group, sshallWrapper, 27.0, 161.875, R_C + LAND_LIFT - SSHALL_SINK)
  sshall.rotation.y = headingTo(sshallWrapper, 27.0, 160.875)   // 向きはずらす前と同じ（同じだけずらした所を向く）
  colliders.push(...sshall.userData.colliders)
  // 扉: 近づくと輪郭が光り、タップで室内へ（main.js の _doors、室内は src/interiors/sshall.js）。正面の棟の当たり判定に付ける
  {
    const door = sshall.userData.doorPanel
    const { w, h, t, curveSegments } = sshall.userData.doorSize
    addArchDoorGlow(door, { width: w, height: h, depth: t, curveSegments })
    const front = sshall.userData.colliders[0]   // [0] = 正面の棟
    sshallWrapper.updateMatrixWorld(true)
    const local = door.getWorldPosition(new THREE.Vector3()).applyMatrix4(front.matrixWorld.clone().invert())
    front.userData.door = { id: 'sshall', mesh: door, local, outward: new THREE.Vector3(0, 0, 1) }   // local / outward: 正面の棟の当たり判定のローカル座標
    mergeStatic(sshall, { keep: o => o === door })   // 扉（光る輪郭付き）以外をマテリアルごとにまとめる
  }

  // --- ランドマーク: hoason (lat=24.0, lon=-86.0) ------------
  // 2.5倍で高さ約8.6m（台形の屋根の上面）・幅約9.5m（すべり台を含めて約16.8m）。原点は左右の中央・正面から 4.5m 奥の地面
  // 正面（顔のある側・ローカル +Z）を西（経度-方向）へ向ける。当たり判定は建物と左右のすべり台の矩形3つ（userData.colliders）
  // 影は受けない。夜の側（x < 0）なので影も落とさない（landmarkShadow）
  const hoasonWrapper = new THREE.Group()
  const hoason = createHoason()
  hoasonWrapper.add(hoason)
  hoasonWrapper.scale.setScalar(2.5)
  const HOASON_SINK = 0.3   // 地面にめり込ませる量 (m)
  placeOnSurface(group, hoasonWrapper, 24.0, -86.0, R_C + LAND_LIFT - HOASON_SINK)
  hoason.rotation.y = headingTo(hoasonWrapper, 24.0, -87.0)
  landmarkShadow(hoason, hoasonWrapper)
  colliders.push(...hoason.userData.colliders)

  // --- ランドマーク: hoisun (lat=66.0, lon=120.0) ------------
  // hoason と同じ形の白い色違い。2.5倍（寸法は hoason と同じ）。正面（顔のある側・ローカル +Z）を西（経度-方向）へ向ける
  const hoisunWrapper = new THREE.Group()
  const hoisun = createHoisun()
  hoisunWrapper.add(hoisun)
  hoisunWrapper.scale.setScalar(2.5)
  const HOISUN_SINK = 0.3   // 地面にめり込ませる量 (m)
  placeOnSurface(group, hoisunWrapper, 66.0, 120.0, R_C + LAND_LIFT - HOISUN_SINK)
  hoisun.rotation.y = headingTo(hoisunWrapper, 66.0, 119.0)
  landmarkShadow(hoisun, hoisunWrapper)   // 影は受けない。昼の側（x > 0）なので影は落とす
  colliders.push(...hoisun.userData.colliders)

  // --- ランドマーク: 岩のドーム (lat=41.0, lon=88.0 から東へ 12m・南へ 4m) ------------
  // 正面（くぼみのある側・ローカル +Z）を西へ向ける。ユーザーの言う「西」は lon が増える向き（コンパスの W とは逆）
  // 部品（1 = 1m、幅約 12m・高さ約 6.7m）の DOME_SCALE 倍。底のふちは部品の中で 0.52m（3 倍で 1.56m）沈めてある
  //   3 倍で幅約 36m になり、星の丸みで端の地面は中心より約 0.4m 下がるが、沈めてある分で浮かない
  {
    const DOME_SCALE = 3
    const wrapper = new THREE.Group()
    const dome = createDome()
    dome.scale.setScalar(DOME_SCALE)   // 当たり判定（footprint の円）も一緒に DOME_SCALE 倍になる（main.js が拡大を掛ける）
    wrapper.add(dome)
    // lat 41・lon 88 から東（lon が減る向き）へ 12m・南へ 4m ずらす
    const dDeg = THREE.MathUtils.radToDeg(1 / (R_C + LAND_LIFT))   // 1m ぶんの角度
    const lat = 41.0 - 4 * dDeg, lon = 88.0 - 12 * dDeg / Math.cos(THREE.MathUtils.degToRad(41.0))
    placeOnSurface(group, wrapper, lat, lon, R_C + LAND_LIFT + hillLiftAt(...dirOf(lat, lon).toArray()))
    dome.rotation.y = headingTo(wrapper, lat, lon + dDeg / Math.cos(THREE.MathUtils.degToRad(lat)))   // 西（lon+）へ向ける
    landmarkShadow(dome, wrapper)
    // くぼみの中へ入るドア（当たり判定の多角形の切り込みの中）。近づくと自動で暗転して洞窟の中へ（main.js の auto、室内は src/interiors/dome.js）
    //   光る扉はない（mesh: null）。入る範囲 zone は切り込みの幅いっぱいの四角（切り込みに 2〜3m 入った所から奥。ドームのローカル座標）
    dome.userData.door = {
      id: 'dome', mesh: null, local: new THREE.Vector3(0, 0, DENT_DOOR_Z), outward: new THREE.Vector3(0, 0, 1), auto: true,
      zone: { minX: -DENT_HALF_W, maxX: DENT_HALF_W, minZ: DENT_BACK - 1, maxZ: DENT_ENTER_Z },
    }
    colliders.push(dome)
  }

  // --- ランドマーク: 台場 daiba (lat=-25.0, lon=-180.0) ------------
  // 海の上の人工島。正面（筒の向き・ローカル +Z）を南へ向ける
  // 部品（1 = 1m、幅約 13.7m・前後約 16.8m）の DAIBA_SCALE 倍。土台の上の面は満潮の海面（R_OCEAN + 潮 1.5m）のぎりぎり上（DAIBA_ABOVE）
  //   底（部品の y≈-4.43）は海底（半径 356m）より下へ届くので浮いて見えない
  {
    const DAIBA_SCALE = 2.64, TIDE = 1.5, DAIBA_ABOVE = 0.05   // 大きさの倍率・潮でずれる海面の高さ（main.js の TIDE_SHIFT と同じ）・満潮の海面から土台の上の面まで (m)
    const wrapper = new THREE.Group()
    const daiba = createDaiba()
    daiba.scale.setScalar(DAIBA_SCALE)
    wrapper.add(daiba)
    placeOnSurface(group, wrapper, -25.0, -180.0, R_OCEAN + TIDE + DAIBA_ABOVE - DAIBA.TOP * DAIBA_SCALE)
    daiba.rotation.y = northAngle(wrapper) + Math.PI   // 南へ向ける
    landmarkShadow(daiba, wrapper)
    // 上を歩ける（ボートで近づくと土台の斜面で浅くなって降りられる）。地表と同じレイキャスト対象にする
    //   一度に上がれる段差は main.js で決める（六角柱の壁や筒に歩いて入っても上に乗らないように）
    terrainMeshes.push(...daiba.children)
  }

  // --- ランドマーク: クローゼット (lat=61.0 から北へ 1.5m, lon=-180.0) ------------
  // 正面（扉のある側・ローカル +Z）を北へ向け、ローカル Z 軸まわりに 10° 傾けて 0.3m 地面に沈める
  // 右の扉は鏡（Reflector。画面に入っているあいだまわりをもう 1 回描く）
  // 近づくと自販機と同じように地面との接地ラインが光り、タップすると扉が開いて暗転し、sabちゃん ⇄ Soren が入れ替わる（main.js）
  {
    const CLOSET_H = 3.8, CLOSET_SINK = 0.3, CLOSET_TILT = 10   // 高さ (m)・地面にめり込ませる量 (m)・Z 軸まわりの傾き (°)
    const wrapper = new THREE.Group()
    const closet = createCloset({ height: CLOSET_H })
    wrapper.add(closet)
    const lat = 61.0 + THREE.MathUtils.radToDeg(1.5 / (R_C + LAND_LIFT))   // 北（緯度+方向）へ 1.5m ずらす
    placeOnSurface(group, wrapper, lat, -180.0, R_C + LAND_LIFT - CLOSET_SINK)
    const heading = northAngle(wrapper), tilt = THREE.MathUtils.degToRad(CLOSET_TILT)
    closet.rotation.set(0, heading, tilt)   // XYZ 順：先に Z で傾けてから向きを回す
    landmarkShadow(closet, wrapper)
    // 当たり判定は footprint だけ持つ空の Object3D（closet の userData.doors は扉の開け閉め用で、
    // main.js の「中に入れる扉」の userData.doors と名前がぶつかるので、closet 自身は colliders に入れない）
    const hit = new THREE.Object3D()
    hit.name = 'クローゼットの当たり'
    hit.userData.footprint = closet.userData.footprint
    closet.add(hit)
    colliders.push(hit)
    // 接地ラインの光：傾けると箱と地面の境目は箱に対して斜めになるので、向きだけ合わせて傾けない入れ物に付け、
    // 地面の高さ（wrapper の y = CLOSET_SINK）で傾いた本体を切った幅にする。本体の底は幅 6.2・奥行き 3（モデル単位。closet.js の W・D）
    const k = closet.scale.x, a = 6.2 / 2 * k, d = 3 * k
    const sin = Math.sin(tilt), cos = Math.cos(tilt)
    const xR = a * cos - (CLOSET_SINK - a * sin) / cos * sin   // 右の側面が地面に入る x
    const xL = -a * cos - (CLOSET_SINK + a * sin) / cos * sin  // 左の側面が地面に入る x
    const glowHost = new THREE.Object3D()
    glowHost.name = 'クローゼットの接地の光'
    glowHost.rotation.y = heading
    wrapper.add(glowHost)
    addGroundGlow(glowHost, { y: CLOSET_SINK, pad: 0.1, band: 0.12, width: xR - xL, depth: d, x: (xL + xR) / 2 })
    // タップの当たり：本体を包む見えない箱（描かないが、レイキャストには当たる）。選ぶとアバターが入れ替わる（main.js）
    const bodyHit = new THREE.Mesh(new THREE.BoxGeometry(6.2, 10.65, 3.2).translate(0, 10.65 / 2, 0.1), new THREE.MeshBasicMaterial({ visible: false }))
    bodyHit.name = 'クローゼットのタップの当たり'
    closet.add(bodyHit)
    hit.userData.glowSpot = { mesh: glowHost, hitMesh: bodyHit, closet, local: new THREE.Vector3(0, 0, 3 / 2), reach: 5 }   // 正面の真ん中から 5m（local は hit のモデル単位）
  }

  // --- ランドマーク: 橋 bridge01 ×2 ------------
  // 3倍で地面から6m出る、全長約44m。歩く向き（ローカル +Z）を北（緯度+方向）へ向ける
  // 本体とステップは地表と同じレイキャスト対象にして、上を歩いて越えられるようにする（本体の当たり判定の矩形は付けず、両側の柱の列だけ手すりとして当たり判定にする）
  // 川をまたぐので、ステップの下端を水面より下にする。円柱・円錐は軸（円錐の先端の高さ）より下の半分を削る（軸は水面より下）
  // tiltNorth: 北側の岸の方へ傾ける角度（上を北へ倒す = 北の端が下がる）、sink: 地面にめり込ませる量 (m)
  const placeBridge = (lat, lon, { tiltNorth = 0, sink = 0 } = {}) => {
    const BRIDGE_SCALE = 3
    const waterDepth = (R_C + LAND_LIFT - R_OCEAN) / BRIDGE_SCALE   // 陸の高さから水面まで（橋のローカル単位）
    const wrapper = new THREE.Group()
    const bridge = createBridge01({ stepSink: waterDepth + 0.3 })
    wrapper.add(bridge)
    wrapper.scale.setScalar(BRIDGE_SCALE)
    placeOnSurface(group, wrapper, lat, lon, R_C + LAND_LIFT - sink)
    bridge.rotation.order = 'YXZ'   // 橋のローカル X 軸まわりに傾けてから向きを回す
    bridge.rotation.y = northAngle(wrapper)
    bridge.rotation.x = THREE.MathUtils.degToRad(tiltNorth)
    terrainMeshes.push(...bridge.userData.walkable)
    colliders.push(...bridge.userData.rails)   // 両側の柱の列を手すりにして、橋の横から落ちないようにする
  }
  placeBridge(0.0, -134.0, { tiltNorth: 5 })   // 北側の岸の方へ 5° 傾ける
  placeBridge(0.0, 124.0, { sink: 2 })          // 地面に 2m めり込ませる
  placeBridge(0.0, 16.7, { sink: 2 })           // lon 124 と同じく地面に 2m めり込ませる

  // --- ランドマーク: モデルルーム showroom ×10（lat=15.4, lon=150.0 のあたりに、南北に 5 棟 × 2 列）------------
  //   外は外形の箱・黒い出入口・表札だけ（my-3d-parts/landmark/showroom.js の createShowroomExterior）。出入口に近づくと輪郭が光り、
  //   タップで室内へ（main.js の _doors、室内は src/interiors/showroom.js が 10 スタイルの部屋を作る。door の id は showroom-<スタイル>）
  //   2 列は東西に並べる。lon の増える側の列が イ〜ホ（出入口＝ローカル +Z を lon の増える向きへ、2.5 棟ぶん北へずらす）、
  //   減る側の列が ヘ〜ヌ（出入口を 2 列のあいだへ、1 棟ぶん北へずらす）。どちらも南の端から北へ順に（折り返さない）。表札は外から見て出入口の右わき
  //   実寸（天井 2.8m）を SHOWROOM_SCALE 倍。倍率を変えるときは室内（src/interiors/showroom.js の SCALE）も合わせる
  {
    const SHOWROOM_SCALE = 2
    const SR_LAT = 15.4, SR_LON = 150.0
    const SR_STEP = 16    // 同じ列の隣どうしの中心の間隔 (m)
    const SR_ROW = 13     // 真ん中の通りから列の中心までの距離 (m)
    const SR_SINK = 0.5   // 地面に埋める深さ (m)
    const SR_NAMES = SHOWROOM_NAMES
    const R_S = R_C + LAND_LIFT
    const showrooms = new THREE.Group()
    showrooms.name = 'モデルルーム（まとめ）'
    group.add(showrooms)
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xf1efe9 })   // 10 棟で 1 つ（まとめて描く）
    const dDeg = THREE.MathUtils.radToDeg(1 / R_S)   // 1m ぶんの緯度
    const cosLat = Math.cos(THREE.MathUtils.degToRad(SR_LAT))
    const doors = []
    SHOWROOM_STYLES.forEach((st, i) => {
      const row = Math.floor(i / 5), k = i % 5
      const side = row === 0 ? 1 : -1   // 1 = lon の増える側の列
      const lat = SR_LAT + (k - 2 + (row === 0 ? 2.5 : 1)) * SR_STEP * dDeg   // lon の増える側の列は 2.5 棟ぶん、減る側の列は 1 棟ぶん北
      const lon = SR_LON + side * SR_ROW * dDeg / cosLat
      const wrapper = new THREE.Group()
      wrapper.scale.setScalar(SHOWROOM_SCALE)
      const house = createShowroomExterior({ name: SR_NAMES[i], curtain: st.wall })   // 出入口のカーテンは部屋の壁と同じ色
      house.name = `モデルルーム ${SR_NAMES[i]}（${st.name}）`
      house.children[0].material = bodyMat
      wrapper.add(house)
      placeOnSurface(showrooms, wrapper, lat, lon, R_S - SR_SINK)
      house.rotation.y = headingTo(wrapper, lat, row === 0 ? lon + 1 : SR_LON)   // lon の増える側の列は lon の増える向き、減る側の列は真ん中の通りへ
      landmarkShadow(house, wrapper)
      // 出入口：光る輪郭は同じ形を 0.06 広げて出入口の板の後ろに、輪郭線は少し手前に
      const door = house.userData.door
      const halo = new THREE.ShapeGeometry(new THREE.Shape(showroomDoorPoints(0.06)))
      halo.translate(0, 0, -0.005)
      const outline = showroomDoorPoints(0).map(p => new THREE.Vector3(p.x, p.y, 0.005))
      outline.push(outline[0].clone())
      addShapeDoorGlow(door, { haloGeo: halo, outline })
      doors.push(door)
      // 当たり判定：外形の箱（footprint）。出入口は箱の +Z の面
      const hit = new THREE.Object3D()
      hit.name = 'モデルルームの当たり'
      hit.userData.footprint = house.userData.footprint
      hit.userData.door = { id: `showroom-${st.id}`, mesh: door, local: new THREE.Vector3(SHOWROOM.DOOR.x, 0, house.userData.footprint.halfD), outward: new THREE.Vector3(0, 0, 1) }
      house.add(hit)
      colliders.push(hit)
    })
    mergeStatic(showrooms, { keep: o => doors.includes(o) })   // 箱をまとめる（出入口と表札は残す）
  }

  // --- ランドマーク: 土手 dote 40坪（lat=-4.5, lon=-15.0 から南へ縦に3つといちばん北の東に1つ、lat=13.5, lon=-8.6 から北へ縦に8つ、lat=-25.0, lon=113.0 から北へ縦に4つ、lat=-24.0, lon=118.0 から北へ縦に3つ）、20坪（lat=21.0, lon=-5.0 から北へ縦に8つ、lat=-12.0, lon=0.0 から北へ2列 × 東へ4列）、一辺20m（lat=33.0, lon=-166.0）、一辺30m（lat=5.0, lon=-167.0）、一辺20m（lat=-5.0, lon=-104.0 と lat=-11.0, lon=-98.0） ------------
  // 実寸（天面の真ん中を結ぶ四角形の一辺約11.5m・高さ1.2m）。辺を南北・東西にそろえ、裾（y=0）どうしの間隔は DOTE_GAP
  // 上を歩いて越えられるよう地表と同じレイキャスト対象にする（当たり判定の矩形は付けない）
  {
    const DOTE_GAP = 2   // 隣の土手との裾どうしの間隔 (m)（指定があった列は別）
    const R_G = R_C + LAND_LIFT
    // 土手は全部 doteGroup に置き、最後に色ごとに 1 つのメッシュ（と輪郭線 1 つ）へまとめる
    // マテリアルは土手ごとに作られるので、同じ色どうしで共有させてからまとめる
    const doteGroup = new THREE.Group()
    group.add(doteGroup)
    const doteMats = new Map()
    // 基準の土手の中心から east, north (m) ずらした所に置く
    const placeDote = (dote, lat0, lon0, east = 0, north = 0) => {
      const lat = lat0 + THREE.MathUtils.radToDeg(north / R_G)
      const lon = lon0 + THREE.MathUtils.radToDeg(east / (R_G * Math.cos(THREE.MathUtils.degToRad(lat))))
      placeOnSurface(doteGroup, dote, lat, lon, R_G)
      dote.rotateY(northAngle(dote))
      const { halfW, halfD } = dote.userData.footprint
      doteSpots.push({ dir: dirOf(lat, lon), r: Math.hypot(halfW, halfD) })
      const mesh = dote.children[0]   // children[0] = 土手のメッシュ
      const hex = mesh.material.color.getHex()
      if (!doteMats.has(hex)) doteMats.set(hex, mesh.material)
      mesh.material = doteMats.get(hex)
    }
    const [c0, s1, s2, e1] = [0, 0, 0, 0].map(() => createDote({ tsubo: 40 }))
    const step = 2 * c0.userData.footprint.halfW + DOTE_GAP   // 隣どうしの中心の間隔（halfW = 裾 y=0 の半分）
    placeDote(c0, -4.5, -15.0)
    placeDote(s1, -4.5, -15.0, 0, -step)
    placeDote(s2, -4.5, -15.0, 0, -2 * step)
    placeDote(e1, -4.5, -15.0, step, 0)
    // lat=13.5, lon=-8.6 から北へ縦に8つ
    for (let k = 0; k < 8; k++) placeDote(createDote({ tsubo: 40 }), 13.5, -8.6, 0, k * step)
    // lat=-25.0, lon=113.0 から北へ縦に4つ。西がすぐ海なので、東（内陸側）へ 4m ずらす
    for (let k = 0; k < 4; k++) placeDote(createDote({ tsubo: 40 }), -25.0, 113.0, 4, k * step)
    // lat=-24.0, lon=118.0 から北へ縦に3つ
    for (let k = 0; k < 3; k++) placeDote(createDote({ tsubo: 40 }), -24.0, 118.0, 0, k * step)
    // 一辺20m（天面の真ん中を結ぶ四角形）を lat=33.0, lon=-166.0 に1つ
    placeDote(createDote({ size: 20 }), 33.0, -166.0)
    // 一辺30m を lat=5.0, lon=-167.0 に1つ
    placeDote(createDote({ size: 30 }), 5.0, -167.0)
    // 一辺20m を lat=-5.0, lon=-104.0 に1つ
    placeDote(createDote({ size: 20 }), -5.0, -104.0)
    // 一辺20m を lat=-11.0, lon=-98.0 に1つ
    placeDote(createDote({ size: 20 }), -11.0, -98.0)
    // 20坪を lat=21.0, lon=-5.0 から北へ縦に8つ
    {
      const d20 = [...Array(8)].map(() => createDote({ tsubo: 20 }))
      const step20 = 2 * d20[0].userData.footprint.halfW + DOTE_GAP
      d20.forEach((d, k) => placeDote(d, 21.0, -5.0, 0, k * step20))
      // 20坪を lat=-12.0, lon=0.0 を南西の角にして、北へ2列 × 東へ4列
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 4; col++) placeDote(createDote({ tsubo: 20 }), -12.0, 0.0, col * step20, row * step20)
      }
    }
    mergeStatic(doteGroup)
    terrainMeshes.push(...doteGroup.children.filter(o => o.isMesh))   // 上を歩いて越えられるよう地表と同じレイキャスト対象にする
  }

  // --- ランドマーク: ライト light01 ---------------------------------
  // 1.5倍で高さ約6.3m（棒4.65m）。ラインに沿って等間隔に並べる
  // 満潮で水に入る所（地面が海面+潮+1m の 366.5m より低い所）は、ラインに沿って近くの陸へずらしてある
  // 地面の高さは地表メッシュへのレイキャストで求める（海岸の斜面にも足元を合わせる）。頭の正面を北へ向ける
  // 頭の中心の位置と発光マテリアルを lamps に入れる（main.js が sabちゃんから 50m 以内でいちばん近い 1 本だけ点ける）
  // 頭の発光マテリアルは全ライトで共有なので、1 本ずつ点け消しできるようライトごとに複製する
  {
    const LIGHT01_SPOTS = [
      // lat=-5, lon=-50 → lat=-5, lon=-65 → lat=-19, lon=-86 に 7 本・約41m 間隔（始点だけ 4m 先の陸へずらす）
      { lat:  -5.007, lon: -50.643 },
      { lat:  -5.042, lon: -56.650 },
      { lat:  -5.017, lon: -63.301 },
      { lat:  -7.894, lon: -69.019 },
      { lat: -11.717, lon: -74.511 },
      { lat: -15.432, lon: -80.155 },
      { lat: -19.000, lon: -86.000 },
      // lat=-40, lon=91 → lat=-35, lon=54 → lat=-21, lon=54 に 8 本・約39m 間隔（全長 272m を 7 等分して両端にも置く）
      { lat: -40.000, lon:  91.000 },
      { lat: -39.954, lon:  82.877 },
      { lat: -39.346, lon:  74.831 },
      { lat: -38.196, lon:  66.984 },
      { lat: -36.542, lon:  59.432 },
      { lat: -33.446, lon:  54.000 },
      { lat: -27.223, lon:  54.000 },
      { lat: -21.000, lon:  54.000 },
      // lat=51, lon=24 → lat=52, lon=87 に 7 本・約41m 間隔（大円で全長 243m を 6 等分して両端にも置く）。終点の先にも同じ大円の上へ 1 本足す
      { lat:  51.000, lon:  24.000 },
      { lat:  53.498, lon:  33.510 },
      { lat:  55.157, lon:  43.995 },
      { lat:  55.853, lon:  55.115 },
      { lat:  55.528, lon:  66.340 },
      { lat:  54.208, lon:  77.109 },
      { lat:  52.000, lon:  87.000 },
      { lat:  49.049, lon:  95.817 },
    ]
    const LIGHT01_SCALE = 1.5
    const LIGHT01_SINK = 0.1   // 斜面でも足元が浮かないよう地面にめり込ませる量 (m)
    const ray = new THREE.Raycaster()
    surface.updateMatrixWorld()
    // ライトは全部 lightGroup に置き、点け消しする頭以外（棒・リング・耳）を全ライトでまとめる
    const lightGroup = new THREE.Group()
    group.add(lightGroup)
    const lightGlows = []
    for (const { lat, lon } of LIGHT01_SPOTS) {
      const d = dirOf(lat, lon)
      ray.set(d.clone().multiplyScalar(R_C * 2), d.clone().negate())
      const ground = ray.intersectObject(surface)[0]?.point.length() ?? R_C + LAND_LIFT
      const light = createLight01()
      light.scale.setScalar(LIGHT01_SCALE)
      placeOnSurface(lightGroup, light, lat, lon, ground - LIGHT01_SINK)
      light.rotateY(northAngle(light))
      // 当たり判定はライトと同じ位置・向きの Object3D に持たせる（ライトの Group はまとめると空になって消えるので）
      const col = new THREE.Object3D()
      col.position.copy(light.position); col.quaternion.copy(light.quaternion); col.scale.copy(light.scale)
      col.userData.footprint = light.userData.footprint
      group.add(col)
      colliders.push(col)
      let glow = null
      light.traverse(o => {
        if (o.material?.emissive?.getHex()) { glow = o.material = o.material.clone(); glow.emissiveIntensity = 0; lightGlows.push(o) }
      })
      light.updateMatrix()
      // 頭のてっぺん：光の位置の真上から下へレイを飛ばして、ライトに当たった所（アオミノウミウシがとまる。aominoumiushiFlight.js）
      const pos = light.userData.lamp.clone().applyMatrix4(light.matrix)
      lightGroup.updateMatrixWorld(true)
      ray.set(pos.clone().addScaledVector(d, 20), d.clone().negate())
      const top = ray.intersectObject(light, true)[0]?.point.clone() ?? pos.clone()
      lamps.push({ pos, glow, top })
    }
    mergeStatic(lightGroup, { keep: o => lightGlows.includes(o) })
  }

  // --- ランドマーク: ライト light01 の棒だけ -------------------------
  // light01 と同じ 1.5 倍（高さ 4.65m）。ラインごとに始点→終点の大円を count 本で等分して並べる（両端にも置く）
  // 地面の高さは地表メッシュへのレイキャストで求める
  {
    const LIGHT01_POLE_LINES = [
      { from: { lat:  60, lon: 70 }, to: { lat: 72, lon: 5.5 }, count: 5 },    // 全長 169m・約42m 間隔
      { from: { lat: -60, lon: 25 }, to: { lat: -48, lon: 20 }, count: 3 },    // 全長 77m・約39m 間隔
      { from: { lat: -61, lon: -88 }, to: { lat: -47, lon: -76 }, count: 4 },  // 全長 98m・約33m 間隔
    ]
    const POLE_SCALE = 1.5
    const POLE_SINK = 0.1   // 斜面でも足元が浮かないよう地面にめり込ませる量 (m)
    const ray = new THREE.Raycaster()
    surface.updateMatrixWorld()
    const poleGroup = new THREE.Group()
    group.add(poleGroup)
    const spots = []
    for (const { from, to, count } of LIGHT01_POLE_LINES) {
      const a = dirOf(from.lat, from.lon), b = dirOf(to.lat, to.lon)
      const angle = a.angleTo(b)
      const axis = new THREE.Vector3().crossVectors(a, b).normalize()
      for (let i = 0; i < count; i++) spots.push(a.clone().applyAxisAngle(axis, angle * i / (count - 1)))
    }
    for (const d of spots) {
      ray.set(d.clone().multiplyScalar(R_C * 2), d.clone().negate())
      const ground = ray.intersectObject(surface)[0]?.point.length() ?? R_C + LAND_LIFT
      const pole = createLight01Pole()
      pole.scale.setScalar(POLE_SCALE)
      pole.position.copy(d).multiplyScalar(ground - POLE_SINK)
      pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)
      poleGroup.add(pole)
      pole.rotateY(northAngle(pole))
      // 当たり判定は棒と同じ位置・向きの Object3D に持たせる（棒の Group はまとめると空になって消えるので）
      const col = new THREE.Object3D()
      col.position.copy(pole.position); col.quaternion.copy(pole.quaternion); col.scale.copy(pole.scale)
      col.userData.footprint = pole.userData.footprint
      group.add(col)
      colliders.push(col)
    }
    mergeStatic(poleGroup)
  }

  // --- EB_v87 (lat=-72, lon=90) --------------------------------
  // local -Z が南極（coccolith -Y 頂点）方向、local +Y = 球面法線
  const _ebLat = -72 * Math.PI / 180
  const _ebTheta = (90 + 180) * Math.PI / 180
  const ebN = new THREE.Vector3(
    Math.cos(_ebLat) * Math.cos(_ebTheta),
    Math.sin(_ebLat),
    Math.cos(_ebLat) * Math.sin(_ebTheta)
  ).normalize()
  const ebFwd = new THREE.Vector3(0, 1, 0).addScaledVector(ebN, new THREE.Vector3(0, 1, 0).dot(ebN) * -1).normalize()
  const ebRight = new THREE.Vector3().crossVectors(ebN, ebFwd)
  const ebWrapper = new THREE.Group()
  ebWrapper.add(createEB_v87())
  ebWrapper.scale.setScalar(6)
  ebWrapper.position.copy(ebN.clone().multiplyScalar(R_C + LAND_LIFT + 15))
  ebWrapper.setRotationFromMatrix(new THREE.Matrix4().makeBasis(ebRight, ebN, ebFwd))
  group.add(ebWrapper)

  return { group, terrainMeshes, surface, doteSpots, oceanMesh, colliders, lamps, roofBulbs, coinSlot: coinbox.userData.slot, flowerStand, jihankis, rasenPair, benchSeats, benchMeshes }
}

// 島[GF] (lat 0-36°N, lon 72-108°E) に岩を InstancedMesh で散布
// 底面クランプなし・全軸ランダム回転。同じ形は 1 つにまとめて draw call = 形状数（2回）
// 豆腐ハウス: 幅15m × 奥行12m × 高さ6m。原点 = 底面中心、+Z 面が正面（玄関ホール側）
// 外扉は左側面（-X 面）の正面寄り（室内の図面では右の壁。図面を上から見ると、正面を上にしたとき右が -X になる）。室内は src/interiors/tofu.js
function createTofuHouse() {
  const W = 15, D = 12, H = 6
  const house = new THREE.Group()
  house.userData.footprint = { halfW: W / 2, halfD: D / 2 }  // 当たり判定用（ローカル XZ の矩形）

  const boxGeo = new THREE.BoxGeometry(W, H, D)
  boxGeo.translate(0, H / 2, 0)
  const wall = new THREE.MeshLambertMaterial({ color: 0xD9D2EE })
  const top  = new THREE.MeshLambertMaterial({ color: 0xFFFFFF })
  // BoxGeometry の面順: +X, -X, +Y, -Y, +Z, -Z
  const box = new THREE.Mesh(boxGeo, [wall, wall, top, wall, wall, wall])
  box.castShadow = true
  box.receiveShadow = true
  house.add(box)

  // 手描き風の白い輪郭線
  house.add(new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), new THREE.LineBasicMaterial({ color: 0xFFFFFF })))

  // 外扉（左側面、正面の角から 0.3〜1.9m）
  const DOOR_W = 1.6, DOOR_H = 2.6, doorZ = D / 2 - 1.1
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, DOOR_H, DOOR_W), new THREE.MeshLambertMaterial({ color: 0x74523F }))
  door.position.set(-W / 2 - 0.06, DOOR_H / 2, doorZ)
  house.add(door)
  addDoorGlow(door)
  house.userData.door = { id: 'tofu', mesh: door, local: new THREE.Vector3(-W / 2, 0, doorZ), outward: new THREE.Vector3(-1, 0, 0) }

  // ドアノブ（奥側）と蝶番×2（正面側）
  const metal = new THREE.MeshLambertMaterial({ color: 0x3A3040 })
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), metal)
  knob.position.set(-W / 2 - 0.15, DOOR_H * 0.48, doorZ - DOOR_W / 2 + 0.2)
  house.add(knob)
  const hingeGeo = new THREE.BoxGeometry(0.06, 0.22, 0.06)
  ;[0.75, 0.25].forEach((h) => {
    const hinge = new THREE.Mesh(hingeGeo, metal)
    hinge.position.set(-W / 2 - 0.12, DOOR_H * h, doorZ + DOOR_W / 2 + 0.03)
    house.add(hinge)
  })

  return house
}

function createIslandGFRocks(noise3D) {
  const rng   = Alea('islandGF-scatter')
  const dummy = new THREE.Object3D()
  const group = new THREE.Group()

  // 同じ形は 1 つの InstancedMesh にまとめ、色は 1 個ずつ setColorAt で塗る
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })
  const ico    = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),  mat, 40 + 25)
  const dodeca = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat, 35)
  let icoPlaced = 0, dodecaPlaced = 0

  // 散布の順番（乱数の使い方）は前と同じにして、岩の位置を変えない
  const configs = [
    { shape: 'ico',    color: 0x7a7872, count: 40 },
    { shape: 'dodeca', color: 0x8a8a8a, count: 35 },
    { shape: 'ico',    color: 0x969490, count: 25 },
  ]

  for (const { shape, color, count } of configs) {
    const iMesh = shape === 'ico' ? ico : dodeca
    const c = new THREE.Color(color)
    let placed = 0, tries = 0

    while (placed < count && tries < count * 200) {
      tries++
      const lat = 3  + rng() * 22   // 3°〜25°N
      const lon = 90 + rng() * 6    // 90°〜96°E 均一

      const { x: nx, y: ny, z: nz } = dirOf(lat, lon)

      // 地形と同じノイズ式で陸地判定
      if (landNoise(noise3D, nx, ny, nz) < LAND_THRESHOLD || Math.abs(ny) < 5 / R_C) continue

      // ノイズで分布を偏らせる（棄却サンプリング）。ノイズが 0.2 を超えたところにだけ置き、
      // 高いほど置きやすくして、島の中に 6 か所ほどのまばらなかたまりを作る
      // 周波数（15）を上げるとかたまりが細かく多くなり、しきい値（0.2）を上げるとかたまりが小さく密になる
      const cluster = Math.max(0, (noise3D(nx * 15, ny * 15, nz * 15) - 0.2) / 0.8)
      if (rng() > cluster) continue

      const s = 1 + rng() * 2        // 1〜3m
      dummy.position.set(nx, ny, nz).multiplyScalar(R_C + LAND_LIFT - s * 0.3)
      dummy.quaternion
        .setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz))
        .multiply(new THREE.Quaternion().setFromEuler(
          new THREE.Euler(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2)
        ))
      dummy.scale.setScalar(s)
      dummy.updateMatrix()
      const i = shape === 'ico' ? icoPlaced++ : dodecaPlaced++
      iMesh.setMatrixAt(i, dummy.matrix)
      iMesh.setColorAt(i, c)
      placed++
    }
  }

  ico.count = icoPlaced
  dodeca.count = dodecaPlaced
  for (const iMesh of [ico, dodeca]) {
    iMesh.instanceMatrix.needsUpdate = true
    iMesh.instanceColor.needsUpdate = true
    group.add(iMesh)
  }

  return group
}

// 緯度10分割・経度10分割のグリッドを LineSegments で生成
// 座標系: theta = (lon + 180) * PI/180, phi = (90 - lat) * PI/180
const GRID_R   = 367.5  // グリッド球半径 (m)
const GRID_SEGS = 96    // 1本の円を近似するセグメント数

function createLatLonGrid() {
  const verts = []

  // 緯度線: -72, -54, -36, -18, 0, 18, 36, 54, 72（極は点なので除外）
  for (let lat = -72; lat <= 72; lat += 18) {
    const phi = (90 - lat) * Math.PI / 180
    const ry  = GRID_R * Math.cos(phi)  // 輪の y 座標
    const rr  = GRID_R * Math.sin(phi)  // 輪の半径
    for (let i = 0; i < GRID_SEGS; i++) {
      const t0 = (i / GRID_SEGS) * Math.PI * 2
      const t1 = ((i + 1) / GRID_SEGS) * Math.PI * 2
      verts.push(rr * Math.cos(t0), ry, rr * Math.sin(t0))
      verts.push(rr * Math.cos(t1), ry, rr * Math.sin(t1))
    }
  }

  // 経度線: 10本（-180 から 36° 刻み）
  for (let lon = -180; lon < 180; lon += 36) {
    const theta = (lon + 180) * Math.PI / 180
    const cosT  = Math.cos(theta), sinT = Math.sin(theta)
    for (let i = 0; i < GRID_SEGS; i++) {
      const lat0 = -90 + (i / GRID_SEGS) * 180
      const lat1 = -90 + ((i + 1) / GRID_SEGS) * 180
      const phi0 = (90 - lat0) * Math.PI / 180
      const phi1 = (90 - lat1) * Math.PI / 180
      verts.push(
        GRID_R * Math.sin(phi0) * cosT, GRID_R * Math.cos(phi0), GRID_R * Math.sin(phi0) * sinT,
        GRID_R * Math.sin(phi1) * cosT, GRID_R * Math.cos(phi1), GRID_R * Math.sin(phi1) * sinT,
      )
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  const mat = new THREE.LineBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.4,
  })
  return new THREE.LineSegments(geo, mat)
}

// 柵 saku_1 の囲い。上から見て（ローカル X=右、Z=下）左側がコの字に凹んだ形
// 角はすべて L 字の角ピース（各辺1区間）、その間に直線ピース（2区間）を並べ、横板の端どうしは少しすき間を空ける
// 原点 = 囲いの外接矩形の中心・地面
function createSakuField() {
  const { SPAN, OVER, RAIL_T } = SAKU1
  const GAP = 0.15                              // ピースの横板の端どうしのすき間
  const ARM = RAIL_T / 2 + SPAN + OVER          // 角ピースの片側の横板の長さ（角の外の面から）
  const SL = 2 * SPAN + 2 * OVER                // 直線ピースの横板の長さ
  const edgeLen = nS => 2 * ARM + nS * SL + (nS + 1) * GAP - RAIL_T   // 角から角（杭の中心どうし）の長さ
  const W = edgeLen(3), X = edgeLen(1), A = edgeLen(0), H = 3 * A

  // 頂点（ぐるっと一周）と、各辺に並べる直線ピースの数。右の辺はすき間で長さを合わせる
  const P = [[0, 0], [W, 0], [W, H], [0, H], [0, 2 * A], [X, 2 * A], [X, A], [0, A]]
  const N_STRAIGHT = [3, 2, 3, 0, 1, 0, 1, 0]

  const field = new THREE.Group()
  field.name = '柵の囲い'
  const put = (obj, [x, z], [dx, dz]) => {      // ローカル +X を (dx,dz) へ向けて置く
    obj.position.set(x - W / 2, 0, z - H / 2)
    obj.rotation.y = Math.atan2(-dz, dx)
    field.add(obj)
  }
  const dirOf = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l] }

  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], prev = P[(i + P.length - 1) % P.length]
    const d = dirOf(p, q), L = Math.hypot(q[0] - p[0], q[1] - p[1]), nS = N_STRAIGHT[i]

    // 角ピース: +X が d、+Z が前の頂点の向きになる回転を選ぶ（逆回りなら +X を前の頂点の向きにする）
    const back = dirOf(p, prev)
    const zOfD = [-d[1], d[0]]                  // +X を d に向けたときの +Z の向き
    const near = (u, v) => Math.abs(u[0] - v[0]) + Math.abs(u[1] - v[1]) < 1e-6
    put(createSaku1Corner(), p, near(zOfD, back) ? d : back)

    // 直線ピース
    const gap = (L + RAIL_T - 2 * ARM - nS * SL) / (nS + 1)
    for (let k = 0; k < nS; k++) {
      const s = -RAIL_T / 2 + ARM + gap + k * (SL + gap) + OVER   // 始点の杭の位置（角からの距離）
      put(createSaku1({ spans: 2 }), [p[0] + d[0] * s, p[1] + d[1] * s], d)
    }
  })

  // 当たり判定: 囲いの中（凹みを除く）を矩形3つ（上の帯・右の塊・下の帯）で覆う。横板の厚みぶん外へ広げる
  const box = (x0, z0, x1, z1) => {
    const o = new THREE.Object3D()
    o.position.set((x0 + x1) / 2 - W / 2, 0, (z0 + z1) / 2 - H / 2)
    o.userData.footprint = { halfW: (x1 - x0 + RAIL_T) / 2, halfD: (z1 - z0 + RAIL_T) / 2 }
    field.add(o)
    field.userData.areas.push([x0 - W / 2, z0 - H / 2, x1 - W / 2, z1 - H / 2])
  }
  field.userData.areas = []   // 囲いの中の矩形（ローカル XZ の [x0, z0, x1, z1]。草を生やす範囲に使う）
  box(0, 0, W, A)
  box(X, A, W, 2 * A)
  box(0, 2 * A, W, H)

  // 階段: 囲いの内側、凹みの奥の柵に背面を付けて置く。幅・奥行きとも杭1区間（3.6倍で約4.3m）、6段で高さ約2.7m（3.6倍時）
  // 高い面を西（凹み側）に向け、東（囲いの奥）へ下る。色と輪郭線は柵と同じ
  {
    const SW = SPAN, SD = SPAN, SH = 0.75, STEPS = 6, X0 = X + RAIL_T / 2 + 0.01   // 幅（南北）・奥行き（東西）・高さ・段数・西の面（背面）の位置（凹みの柵の横板にほぼ接する）
    const t = SD / STEPS, h = SH / STEPS
    const shape = new THREE.Shape()   // 横から見た段の形（x = 東へ、y = 上へ）
    shape.moveTo(0, 0)
    shape.lineTo(SD, 0)
    for (let i = STEPS; i >= 1; i--) {
      shape.lineTo(i * t, (STEPS - i + 1) * h)
      shape.lineTo((i - 1) * t, (STEPS - i + 1) * h)
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: SW, bevelEnabled: false })
    geo.translate(0, 0, -SW / 2)
    const fenceMesh = field.children[0].getObjectByProperty('isMesh', true)
    const line = field.children[0].getObjectByProperty('isLineSegments', true)   // 柵の輪郭線（ピースの中でまとめてある）
    const stairs = new THREE.Mesh(geo, fenceMesh.material)
    stairs.name = '階段'
    stairs.castShadow = true
    stairs.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), line.material))
    stairs.position.set(X0 - W / 2, 0, 0)
    stairs.userData.onGround = true   // 柵のように地面へめり込ませない
    field.add(stairs)
    field.userData.stairsArea = [X0 - W / 2, -SW / 2, X0 + SD - W / 2, SW / 2]

    // 台: 囲いの外（凹み側）、階段の正面の柵に付けて置く。コイン箱の北どなり。高さ 2m・横幅（南北）約2.5m・奥行き（東西）約1.65m（3.6倍時）、色と輪郭線は階段と同じ
    const PW = 1.65 * 1.5 / 3.6, PD = 1.65 / 3.6, PH = 2 / 3.6   // 横幅（南北）・奥行き（東西）・高さ
    const PX = X - RAIL_T / 2 - 0.01 - PD / 2 - W / 2   // 東の面を凹みの柵の横板にほぼ付ける
    const pGeo = new THREE.BoxGeometry(PD, PH, PW)
    pGeo.translate(0, PH / 2, 0)
    const platform = new THREE.Mesh(pGeo, fenceMesh.material)
    platform.name = '階段の前の台'
    platform.castShadow = true
    platform.add(new THREE.LineSegments(new THREE.EdgesGeometry(pGeo), line.material))
    platform.position.set(PX, 0, 0)
    platform.userData.onGround = true
    field.add(platform)
    const pCol = new THREE.Object3D()   // 当たり判定（台の上には乗れない。ほかの建物と同じく押し戻す）
    pCol.position.set(PX, 0, 0)
    pCol.userData.footprint = { halfW: PD / 2, halfD: PW / 2 }
    field.add(pCol)
    field.userData.platform = platform      // 花を置く台（createFlowerStand）
    field.userData.platformCol = pCol
  }
  return field
}

// 階段の前の台に、花壇の花を 1 本（茎・葉・花ごと）置く・取る
//   place(): 花壇で今描いている花から 1 本選び、台の上の真ん中に横に寝かせて置く（置いてあれば取り替える）
//   take():  台の上の花を外して、立てた向き・元の大きさ（茎の長さ 1）に戻して返す（なければ null）。返した花は呼んだ側が好きな所へ付ける
//   size:    花の高さ (m)。台の上でも、sabちゃんが持つときもこの大きさ（花壇の 2.2m のままだと sabちゃん 1.2m には大きすぎる）
//   onTake:  花の置いてある台を選んだとき（タップ・Enter）に呼ばれる。main.js が入れる
// 花が置いてある間だけ、コイン箱と同じく台の接地ラインが光る（main.js の _glowSpots。enabled で切り替える）
// platform: 台のメッシュ（原点 = 底の真ん中、地面から 0.05m 下）、col: 台の当たり判定（sakuField の子）、source(): [茎, 花]（InstancedMesh）
const STAND_FLOWER_SIZE = 1.3
function createFlowerStand(platform, col, source) {
  const s = platform.scale.x
  const top = platform.geometry.parameters.height   // ジオメトリは底が原点になるよう持ち上げてある
  addGroundGlow(platform, { y: 0.05 / s, pad: 0.1 / s, band: 0.12 / s })
  let flower = null, holder = null   // holder: 花を寝かせて台の上に置くためのグループ
  const stand = {
    size: STAND_FLOWER_SIZE,
    onTake: null,
    get hasFlower() { return !!flower },
    place() {
      const [stems, heads] = source()
      const i = Math.floor(Math.random() * stems.count)
      const stemM = new THREE.Matrix4(), headM = new THREE.Matrix4()
      stems.getMatrixAt(i, stemM)
      heads.getMatrixAt(i, headM)
      // 茎から見た花の向き（花壇で咲いているのと同じ傾き・向き）
      const rel = stemM.clone().invert().multiply(headM)
      const f = new THREE.Group()
      f.name = '台の上の花'
      const stem = new THREE.Mesh(stems.geometry, stems.material)
      const head = new THREE.Mesh(heads.geometry.clone(), heads.material)   // 花の形は切り抜きで作り直されるので、今の形を写しておく
      rel.decompose(head.position, head.quaternion, head.scale)
      for (const m of [stem, head]) m.castShadow = true
      f.add(stem, head)

      // 茎を台の長い辺（南北 = ローカル Z）に沿わせて横に寝かせ、向き（花が北か南か）はランダム。
      // 葉や花が台にめり込まないよう、寝かせた形の一番下を台の上面に付け、真ん中を台の真ん中に合わせる
      stand.take()?.children[1].geometry.dispose()   // 前の花は捨てる
      const h = new THREE.Group()
      h.add(f)
      h.scale.setScalar(STAND_FLOWER_SIZE / s)
      h.rotation.set(-Math.PI / 2, Math.random() < 0.5 ? 0 : Math.PI, 0, 'YXZ')
      h.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(h, true)
      const c = box.getCenter(new THREE.Vector3())
      h.position.set(-c.x, top - box.min.y, -c.z)
      platform.add(h)
      flower = f
      holder = h
    },
    take() {
      const f = flower
      if (!f) return null
      platform.remove(holder)
      holder.remove(f)
      flower = holder = null
      return f
    },
  }
  col.userData.glowSpot = { mesh: platform, local: new THREE.Vector3(), reach: 4, enabled: () => !!flower, onTap: () => stand.onTake?.() }
  return stand
}

// 柵の囲いの中に草（kind）を生やす。囲いの矩形から柵の際と階段の下を除いた範囲に、ずらした格子で並べる
// 位置は sakuWrapper・sakuField のローカル XZ から球面へ下ろす（間隔・高さは createGrassField と同じ）
function createSakuGrass(sakuWrapper, sakuField, kind) {
  const STEP   = 1.6 / Math.sqrt(kind.density ?? 2 / 3) / sakuWrapper.scale.x   // 配置間隔（ローカル単位）
  const MARGIN = 0.15                                                           // 柵の際の余白（ローカル単位、3.6倍で約0.54m）
  const { areas, stairsArea: st } = sakuField.userData
  const inUnion = (x, z) => areas.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)
  // 柵の際の余白は外周からだけ取る（矩形どうしの境目には隙間を作らない）
  const inArea = (x, z) => [[0, 0], [MARGIN, 0], [-MARGIN, 0], [0, MARGIN], [0, -MARGIN], [MARGIN, MARGIN], [MARGIN, -MARGIN], [-MARGIN, MARGIN], [-MARGIN, -MARGIN]]
    .every(([dx, dz]) => inUnion(x + dx, z + dz))
  const onStairs = (x, z) => x > st[0] - MARGIN && x < st[2] + MARGIN && z > st[1] - MARGIN && z < st[3] + MARGIN

  const toPlanet = new THREE.Matrix4().multiplyMatrices(sakuWrapper.matrix, sakuField.matrix)
  const xs = areas.flatMap(a => [a[0], a[2]]), zs = areas.flatMap(a => [a[1], a[3]])
  const rng = Alea(kind.seed + '-saku')
  const points = []
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += STEP) {
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += STEP) {
      const px = x + (rng() - 0.5) * STEP, pz = z + (rng() - 0.5) * STEP   // 格子の列が見えないよう、間隔の±半分ずらす
      if (inArea(px, pz) && !onStairs(px, pz)) points.push(new THREE.Vector3(px, 0, pz).applyMatrix4(toPlanet))
    }
  }

  const mat = kind.material()
  if (kind.emissive !== undefined) mat.emissiveIntensity = kind.emissive
  const im = new THREE.InstancedMesh(kind.geometry(), mat, points.length)
  im.castShadow    = false   // 数が多く影の描画が重いので、草は影を落とさない
  im.receiveShadow = true
  im.userData.groundCover = true   // 木を植えるときにじゃまものとみなさない（trees.js）
  const up = new THREE.Vector3(0, 1, 0), quat = new THREE.Quaternion(), yRot = new THREE.Quaternion()
  const scaleV = new THREE.Vector3().setScalar(kind.scale), instMat = new THREE.Matrix4()
  const r = R_C + LAND_LIFT + kind.lift
  points.forEach((p, i) => {
    const n = p.clone().normalize()
    yRot.setFromAxisAngle(up, rng() * Math.PI * 2)
    quat.setFromUnitVectors(up, n).multiply(yRot)
    instMat.compose(n.multiplyScalar(r), quat, scaleV)
    im.setMatrixAt(i, instMat)
  })
  im.instanceMatrix.needsUpdate = true
  return im
}

// 球面上の指定緯度経度にオブジェクトを配置するユーティリティ
// lat, lon: 度数法 (-90~90, -180~180)
export function placeOnSurface(group, object, lat, lon, radius = R_C) {
  const phi   = (90 - lat)  * (Math.PI / 180)
  const theta = (lon + 180) * (Math.PI / 180)

  const x = radius * Math.sin(phi) * Math.cos(theta)
  const y = radius * Math.cos(phi)
  const z = radius * Math.sin(phi) * Math.sin(theta)

  object.position.set(x, y, z)

  // 球面法線方向に立たせる
  const normal = new THREE.Vector3(x, y, z).normalize()
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)

  group.add(object)
}

// 全ルートの大円弧上に INTERVAL m 間隔で Points を配置
function createRoutePoints(routes, interval = 10) {
  const positions = []

  for (const route of routes) {
    for (let si = 0; si < route.waypoints.length - 1; si++) {
      const wA = route.waypoints[si], wB = route.waypoints[si + 1]
      const phiA = (90 - wA.lat) * Math.PI / 180, thetaA = (wA.lon + 180) * Math.PI / 180
      const phiB = (90 - wB.lat) * Math.PI / 180, thetaB = (wB.lon + 180) * Math.PI / 180
      const ax = Math.sin(phiA)*Math.cos(thetaA), ay = Math.cos(phiA), az = Math.sin(phiA)*Math.sin(thetaA)
      const bx = Math.sin(phiB)*Math.cos(thetaB), by = Math.cos(phiB), bz = Math.sin(phiB)*Math.sin(thetaB)

      const dot   = Math.max(-1, Math.min(1, ax*bx + ay*by + az*bz))
      const angle = Math.acos(dot)
      const arcLen = R_C * angle
      if (arcLen < 1e-6) continue

      const sinA = Math.sin(angle)
      const count = Math.floor(arcLen / interval)
      for (let k = 0; k <= count; k++) {
        const t  = (k * interval) / arcLen
        if (t > 1) break
        const w1 = Math.sin((1 - t) * angle) / sinA
        const w2 = Math.sin(t * angle) / sinA
        if (route.dotLat) {
          const lat = Math.asin(Math.max(-1, Math.min(1, w1*ay + w2*by))) * 180 / Math.PI
          if (lat < route.dotLat[0] || lat > route.dotLat[1]) continue
        }
        const r  = R_C + LAND_LIFT + 1
        positions.push(
          (w1*ax + w2*bx) * r,
          (w1*ay + w2*by) * r,
          (w1*az + w2*bz) * r,
        )
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 1, sizeAttenuation: true })   // size: 点の大きさ (m 相当。遠いほど小さく見える)
  return new THREE.Points(geo, mat)
}

// lat/lon 矩形にローポリ草地を隙間なく敷き詰める（InstancedMesh）
// ポリゴン内の点判定（ray casting）
function _polyContains(lat, lon, poly) {
  let inside = false
  const np = poly.length
  for (let i = 0, j = np - 1; i < np; j = i++) {
    const ai = poly[i], aj = poly[j]
    if ((ai.lat > lat) !== (aj.lat > lat)) {
      const crossLon = aj.lon + (lat - aj.lat) / (ai.lat - aj.lat) * (ai.lon - aj.lon)
      if (lon < crossLon) inside = !inside
    }
  }
  return inside
}

// 点から線分までの距離 (度単位、lon方向にcosLat補正)
function _distToSeg(plat, plon, alat, alon, blat, blon) {
  const cosLat = Math.cos(plat * Math.PI / 180)
  const dx = (blon - alon) * cosLat, dy = blat - alat
  const px = (plon - alon) * cosLat, py = plat - alat
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-20) return Math.sqrt(px * px + py * py)
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq))
  return Math.sqrt((px - t * dx) ** 2 + (py - t * dy) ** 2)
}

// 草の種類（my-3d-parts の板ポリ草）。scale=2.5 → 地上の高さ約1.75m
//   lift: 地面からの高さ (m)。房ごとの埋め具合の違いをここで吸収する
//   seed: 境界ノイズ・位置ずらし・回転の乱数シード
//   density: 被覆率 (FOOTPRINT/間隔)²。省略時は 2/3
//   emissive: テクスチャ自身の発光の強さ（省略時はパーツの既定値）。暗い場所で浮いて見えるなら下げる
// 草地の草の密度（2dgrass・2dgrass2 で共通）。約 3.6m 間隔、13m² に 1 株くらい
//   これまで: 2dgrass は 2/3 × 2/3、2dgrass2 は 2/3 × 0.8 × 2/3 → 3 割間引いて × 0.7 → 2dgrass も × 0.8 して 2dgrass2 とそろえた（約 0.249）→ 0.2
const GRASS_DENSITY = 0.2
const GRASS_KIND_1 = {   // 2dgrass：細い葉の房（下部を大きく埋める形なので少し持ち上げる）
  geometry: createGrassTuftGeometry, material: createGrassMaterial,
  scale: 2.5, lift: 0.2, seed: 'grass', emissive: 0.1, density: GRASS_DENSITY,
}
const GRASS_KIND_2 = {   // 2dgrass2：手描きの幅広い葉の房（旧 field01 の場所）
  geometry: createGrass2TuftGeometry, material: createGrass2Material,
  scale: 2.5, lift: 0.0, seed: 'grass2', emissive: 0, density: GRASS_DENSITY,
}

const FLOWER_STEM_KIND = {   // 花の茎：途中で折れた茎（6頂点）に葉（4頂点）を2枚。テクスチャは 2dgrass と同じ（濃い緑の単色）
  geometry: createFlowerStemGeometry, material: createGrassMaterial,
  scale: 2.2, lift: 0.0, seed: 'flowerstem', emissive: 0.1, density: 0.2,
}

const FLOWER_STEM_TIP = [0.085, 1.0, 0]   // 花の茎の先端（ジオメトリの単位）。花はここに咲かせる

// 花の茎のジオメトリ（手描きラフの形）。原点 = 根元・地面、高さ 1（茎の先端）
// UV は全頂点を草のテクスチャの濃い緑（RGB 45,82,39）の塊の中の1点に向け、単色にする（NearestFilter なので混ざらない）
function createFlowerStemGeometry() {
  const DARK_GREEN_UV = [47.5 / 64, 1 - 27.5 / 64]      // 64x64 の画像のピクセル (47, 27)
  const HW = 0.012                                       // 茎の半分の幅
  const STEM = [[-0.005, -0.05], [0.115, 0.53], FLOWER_STEM_TIP.slice(0, 2)]   // 茎の中心線（根元・折れ目・先端）。根元は少し地面に埋める
  const LEAVES = [                                       // 葉（x, y, z）。最初の点が茎の付け根
    [[0.07, 0.34, 0], [0, 0.454, 0.06], [-0.216, 0.49, 0.12], [-0.08, 0.314, 0.06]],      // 左の葉
    [[0.09, 0.416, 0], [0.224, 0.554, -0.06], [0.406, 0.472, -0.15], [0.286, 0.34, -0.06]], // 右の葉
  ]
  const pos = [], uv = [], idx = []
  STEM.forEach(([x, y]) => {
    pos.push(x - HW, y, 0, x + HW, y, 0)
    uv.push(...DARK_GREEN_UV, ...DARK_GREEN_UV)
  })
  idx.push(0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4)
  LEAVES.forEach(leaf => {
    const base = pos.length / 3
    leaf.forEach(([x, y, z]) => { pos.push(x, y, z); uv.push(...DARK_GREEN_UV) })
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// ポリゴン境界をパーリンノイズでぼかして草地を配置（y軸ランダム回転・位置ランダムずらし）
// holes: 草を生やさない矩形 { lat, lon, halfW, halfD } の配列（中心の緯度経度と、東西・南北の半分の幅 m。建物の下敷きを除く）
// bakeKey: あれば、格子のどの点に草を置くか（陸か・海岸から離れているか・縁のギザギザ）を書き出しておいたもの（bake.js）から読む
function createGrassField(poly, noise3D, kind, holes = [], bakeKey = null) {
  const DEG            = Math.PI / 180
  const GRASS_SCALE    = kind.scale
  const FOOTPRINT      = 1.6                 // 配置間隔の基準 (m)
  const DENSITY        = kind.density ?? 2 / 3   // 被覆率: (FOOTPRINT/間隔)²
  const dlatDeg        = FOOTPRINT / (Math.sqrt(DENSITY) * R_C * DEG)
  const EDGE_WIDTH     = 6.0   // 境界フェード幅 (度 ≈ 37.5m)
  const NOISE_FREQ     = 25
  const NOISE_STRENGTH = 0.8
  const SHRINK_DEG     = (5 / R_C) * (180 / Math.PI)   // 境界を内側へ 5m 寄せる (度)

  const edgeNoise = createNoise3D(Alea(kind.seed + '-edge'))

  const latMin = Math.min(...poly.map(p => p.lat))
  const latMax = Math.max(...poly.map(p => p.lat))
  const lonMin = Math.min(...poly.map(p => p.lon))
  const lonMax = Math.max(...poly.map(p => p.lon))

  // 海岸バッファ: 候補点から20m以内に海があればスキップ
  // 20m = (20/R_C)*(180/π) ≈ 3.2° のアーク角
  const COAST_DEG = (20 / R_C) * (180 / Math.PI)
  const landN = (plat, plon) => {
    const d = dirOf(plat, plon)
    return landNoise(noise3D, d.x, d.y, d.z)
  }

  // 格子の点に草を置くか（ずらしと穴の前）
  const keep = (lat, lon) => {
    const dlon20  = COAST_DEG / Math.cos(lat * DEG)
    // ポリゴン境界からの符号付き距離（内側=正、外側=負）
    const np = poly.length
    let minDist = Infinity
    for (let i = 0; i < np; i++) {
      const a = poly[i], b = poly[(i + 1) % np]
      const d = _distToSeg(lat, lon, a.lat, a.lon, b.lat, b.lon)
      if (d < minDist) minDist = d
    }
    const inside      = _polyContains(lat, lon, poly)
    const edgeFactor  = ((inside ? 1 : -1) * minDist - SHRINK_DEG) / EDGE_WIDTH

    if (edgeFactor <= -NOISE_STRENGTH) return false

    const phi   = (90 - lat) * DEG
    const theta = (lon + 180) * DEG
    const nx    = Math.sin(phi) * Math.cos(theta)
    const ny    = Math.cos(phi)
    const nz    = Math.sin(phi) * Math.sin(theta)

    // 地形と同じノイズ式で陸地判定 — 海の点はスキップ
    if (landNoise(noise3D, nx, ny, nz) < LAND_THRESHOLD) return false

    // 4近傍20m以内に海があれば海岸バッファとしてスキップ
    if (landN(lat + COAST_DEG, lon        ) < LAND_THRESHOLD ||
        landN(lat - COAST_DEG, lon        ) < LAND_THRESHOLD ||
        landN(lat,             lon + dlon20) < LAND_THRESHOLD ||
        landN(lat,             lon - dlon20) < LAND_THRESHOLD) return false

    if (edgeFactor < NOISE_STRENGTH) {
      const nv = edgeNoise(nx * NOISE_FREQ, ny * NOISE_FREQ, nz * NOISE_FREQ)
      if (edgeFactor + nv * NOISE_STRENGTH <= 0) return false
    }
    return true
  }
  // グリッド位置を収集（境界外EDGE_WIDTH分まで走査）。どの点に置くかは書き出しておいたもの（bake.js）から読む
  const grid = []   // [lat, lon, dlonDeg, ...]
  for (let lat = latMin - EDGE_WIDTH; lat <= latMax + EDGE_WIDTH + 1e-9; lat += dlatDeg) {
    const dlonDeg = dlatDeg / Math.cos(lat * DEG)
    for (let lon = lonMin - EDGE_WIDTH; lon <= lonMax + EDGE_WIDTH + 1e-9; lon += dlonDeg) grid.push(lat, lon, dlonDeg)
  }
  const use = bakeBits(bakeKey && `grass:${bakeKey}`, grid.length / 3, k => keep(grid[3 * k], grid[3 * k + 1]))
  const posBuf = []
  const jitRng = Alea(kind.seed + '-jitter')   // 格子の列が見えないよう、間隔の±半分ずらす
  for (let k = 0; k < grid.length / 3; k++) {
    if (!use(k)) continue
    const lat = grid[3 * k], lon = grid[3 * k + 1], dlonDeg = grid[3 * k + 2]
    const plat = lat + (jitRng() - 0.5) * dlatDeg, plon = lon + (jitRng() - 0.5) * dlonDeg
    if (holes.some(h => Math.abs(plat - h.lat) * DEG * R_C < h.halfD &&
                        Math.abs(plon - h.lon) * DEG * R_C * Math.cos(h.lat * DEG) < h.halfW)) continue
    posBuf.push(plat, plon)
  }
  const count = posBuf.length / 2

  const mat = kind.material()
  if (kind.emissive !== undefined) mat.emissiveIntensity = kind.emissive
  const im = new THREE.InstancedMesh(kind.geometry(), mat, count)
  im.castShadow    = false   // 数が多く影の描画が重いので、草は影を落とさない
  im.receiveShadow = true
  im.userData.groundCover = true   // 木を植えるときにじゃまものとみなさない（trees.js）

  const up       = new THREE.Vector3(0, 1, 0)
  const yAxis    = new THREE.Vector3(0, 1, 0)
  const normal   = new THREE.Vector3()
  const pos3     = new THREE.Vector3()
  const quat     = new THREE.Quaternion()
  const yRot     = new THREE.Quaternion()
  const scaleV   = new THREE.Vector3(GRASS_SCALE, GRASS_SCALE, GRASS_SCALE)
  const instMat  = new THREE.Matrix4()
  const r        = R_C + LAND_LIFT + kind.lift
  const rotRng   = Alea(kind.seed + '-rot')

  for (let idx = 0; idx < count; idx++) {
    const lat   = posBuf[idx * 2]
    const lon   = posBuf[idx * 2 + 1]
    const phi   = (90 - lat) * DEG
    const theta = (lon + 180) * DEG

    pos3.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    )
    normal.copy(pos3).normalize()
    // ランダムy軸回転（シード固定で決定論的）
    yRot.setFromAxisAngle(yAxis, rotRng() * Math.PI * 2)
    quat.setFromUnitVectors(up, normal).multiply(yRot)
    instMat.compose(pos3, quat, scaleV)
    im.setMatrixAt(idx, instMat)
  }

  im.instanceMatrix.needsUpdate = true

  const group = new THREE.Group()
  group.add(im)
  return group
}


// 看板の黒板の下（脚の切り欠きまでの帯）の真ん中に「UPDATE/更新」を光る文字で貼る
// 帯は少し前へ傾いているので、看板の本体を正面から測って面の位置と傾きを合わせる（kanban のローカル座標）
const KANBAN_LABEL_TEXT   = 'UPDATE/更新'
const KANBAN_LABEL_COLOR  = '#b9b4ff'   // 青紫
const KANBAN_LABEL_GLOW   = '#7a6cff'
const KANBAN_LABEL_FILL   = 0.62        // 文字の高さ / 帯の高さ
function addKanbanLabel(kanban, board) {
  const body = kanban.children.find(o => o.isMesh && o !== board)
  board.geometry.computeBoundingBox()
  const yTop = board.geometry.boundingBox.min.y   // 黒板の下端
  // 本体の表を、帯の上下 2 か所で正面から測る（ジオメトリそのものに当てるので kanban の拡大・配置は関係ない）
  const probe = new THREE.Mesh(body.geometry)
  const ray = new THREE.Raycaster()
  const frontZ = (y) => {
    ray.set(new THREE.Vector3(0, y, 1), new THREE.Vector3(0, 0, -1))
    return ray.intersectObject(probe, false)[0]?.point.z
  }
  // 帯の下端（脚の間の切り欠きの天井）を探す: 中央で表が当たらなくなる高さ
  let yBottom = yTop
  while (yBottom > 0 && frontZ(yBottom - 0.002) !== undefined) yBottom -= 0.002
  const h = yTop - yBottom
  const y0 = yBottom + h * 0.2, y1 = yTop - h * 0.2
  const z0 = frontZ(y0), z1 = frontZ(y1)
  const tilt = Math.atan2(z1 - z0, y1 - y0)   // 上ほど前に出ている

  // 文字をキャンバスに描く（にじませた影で光って見せる）
  const PX = 96   // 文字の大きさ (px)
  const font = `bold ${PX}px "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif`
  const measure = document.createElement('canvas').getContext('2d')
  measure.font = font
  const pad = PX * 0.4
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(measure.measureText(KANBAN_LABEL_TEXT).width + pad * 2)
  canvas.height = Math.ceil(PX * 1.3 + pad * 2)
  const ctx = canvas.getContext('2d')
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = KANBAN_LABEL_COLOR
  ctx.shadowColor = KANBAN_LABEL_GLOW
  for (const blur of [PX * 0.35, PX * 0.15]) {   // 外側の広いにじみ → 内側の強いにじみ
    ctx.shadowBlur = blur
    ctx.fillText(KANBAN_LABEL_TEXT, canvas.width / 2, canvas.height / 2)
  }
  ctx.shadowBlur = 0
  ctx.fillText(KANBAN_LABEL_TEXT, canvas.width / 2, canvas.height / 2)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4

  // 文字の高さを帯に合わせ、kanban の横の拡大（scale.x）を打ち消して縦横比を保つ
  const textH = h * KANBAN_LABEL_FILL * canvas.height / (PX * 1.3)
  const textW = textH * canvas.width / canvas.height
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(textW / kanban.scale.x, textH),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false }),
  )
  const yc = (yBottom + yTop) / 2
  mesh.position.set(0, yc, z0 + (z1 - z0) * (yc - y0) / (y1 - y0) + 0.002)
  mesh.rotation.x = tilt   // 板の上 (+Y) を前 (+Z) へ倒す
  mesh.renderOrder = 1
  kanban.add(mesh)
}
