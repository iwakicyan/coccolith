import * as THREE from 'three'
import { t, onLangChange } from './i18n.js'   // index.html の文言を先に今の言語へ
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh'
import { createHorizonCull, HIDDEN_LAYER } from './horizonCull.js'
import { createInstanceCull } from './instanceCull.js'
import { shotMode, startInOverview, applyStartPose, startWithLight, shotFrameRendered } from './shot.js'   // 画像の読み込み待ちのため先に読む
import { vJoy, initJoysticks } from './joystick.js'
import { createCompass, createVethIndicator } from './hud.js'
import { initFullscreenButton } from './fullscreen.js'
import { initSettings, showSettingsFor, handleInvert, invSign, moveSpeed, walkK, walkBump, isAndante, outdoorView, avatar, saveAvatar } from './settings.js'
import { createSorenAvatar } from './sorenAvatar.js'
import { initHelp } from './help.js'
import { takeGyroDelta } from './gyro.js'
import { initVisitCounter } from './visitCounter.js'
import { isFlowerCutOpen } from './flowerCut.js'
import { isPixelSceneOpen, openPixelScene } from './pixelScene.js'
import { TREEHOUSE_PIXEL_LAYERS, TREEHOUSE_PIXEL_TEXT } from './pixelArt/treehouse.js'
import { createCoccolith, R_OCEAN, OCEAN_COLOR_A, OCEAN_COLOR_B, GOJUNOTO_AT, CAKESTAND_AT, TREEHOUSE_AT, ROUTES, DOME, dirOf, LAND_COLOR, LAND_COLOR_N, SHOWROOM_NAMES } from './coccolith.js'
import { createMigration } from './migration.js'
import { createVeth } from './veth.js'
import { createCloud1, createFlatCloud } from './cloud1.js'
import { createSnowCloud } from './snowCloud.js'
import { createConfettiCloud } from './confettiCloud.js'
import { createFpConfetti } from './fpConfetti.js'
import { mergeStatic } from '../my-3d-parts/parts/mergeStatic.js'
import { R_C, LAND_LIFT, ORBIT, SPARKLE_AT } from './constants.js'
import { createGondolaRide, createGondolaTourRide, gondolaTrackDirs, tourTrackDirs, GONDOLA_REACH } from './gondola.js'
import { createGondeerRide, gondeerLatPath } from './gondeer.js'
import { createKummo } from '../my-3d-parts/parts/kummo.jsx'
import { createGummo } from '../my-3d-parts/parts/gummo.jsx'
import { createHitsujigumo } from '../my-3d-parts/parts/hitsujigumo.js'
import { createSabchan } from '../my-3d-parts/parts/sabchan.jsx'
import { setDoorGlow, addGroundGlow } from './doorGlow.js'
import { updateLedBoards } from './ledBoard.js'
import { updateWallSprites } from './wallSprite.js'
import { createCoinIntro } from './coinIntro.js'
import { createCoinDrop, INSERT_TIME as COIN_INSERT_TIME } from './coinDrop.js'
import { whenNightEnvReady } from './nightEnv.js'
import { toLambert, ignoreSun, shareEmissiveVColor } from './lambert.js'
import { createLightHeads } from './lightHeads.js'
import { createPixelSpriteWalkers, createPixelSpriteFlyers, WATCH_DIST as SPRITE_WATCH_DIST } from './pixelSprite.js'
import { createBluedogWalkers } from './bluedog.js'
import { createBaibaiWalkers } from './baibai.js'
import { createSneakerWalkers } from './sneaker.js'
import { createAwadamaFloaters } from './awadama.js'
import { createEbidoriFloaters } from './ebidori.js'
import { createFuneFloaters, RIDE_SPEED_K } from './fune.js'
import { createCoin } from './coin.js'
import { createWaterRipples } from './waterRipple.js'
import { addOceanWaves } from './oceanWaves.js'
import { createSwipeWalk } from './swipeWalk.js'
import { createMoveGuide } from './moveGuide.js'
import * as sfx from './sfx.js'
import { createSparkleFountain } from './sparkleFountain.js'
import { createDaibaShots } from './daibaShots.js'
import { createKurage, createKurageWander } from './kurage.js'
import { createYanagi } from './yanagi.js'
import { plantTrees } from './trees.js'
import { createKaniWalkers } from './kani.js'
import { createKabutomushiWalkers } from './kabutomushi.js'
import { createCritterVoices } from './critterVoice.js'
import { rand } from './util.js'
import { createKamihikoukiFlyers, KAMIHIKOUKI_BANDS } from './kamihikouki.js'
import { createTsue } from '../my-3d-parts/parts/tsue.js'
import { createEda } from '../my-3d-parts/parts/eda.js'
import { createHokkyoku } from '../my-3d-parts/landmark/hokkyoku.js'
import { createBigSphere } from './bigSphere.js'
import { createBirdFlock } from './birdFlight.js'
import { createMicroraptorTour } from './microraptorFlight.js'
import { createAominoumiushiTour } from './aominoumiushiFlight.js'
import { createChouFlyers } from './chouFlight.js'
import { createIta, ITA_FACE, ITA_WIDTH } from '../my-3d-parts/parts/ita.js'
import { KAN } from '../my-3d-parts/parts/kan.js'
import { rasenFloor, RASEN } from '../my-3d-parts/landmark/rasen.js'
import { PLANK_POST_INSET } from './rasenPair.js'
import { addBoardNotes, openBoardNotes, isBoardNotesOpen, noteCoinTarget } from './boardNotes.js'
import { SHOWROOM_STYLES } from '../my-3d-parts/landmark/showroom.js'
import { createWanderRocks } from './wanderRocks.js'

// ============================================================
//  LMF — Layout Master File
//  単位: 1 unit = 1m
// ============================================================

// --- レンダラー ---------------------------------------------
const canvas = document.getElementById('c')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
// 描く解像度の上限: スマホ・タブレット（指で触る端末）は 1.25、それ以外は 1.5。撮影時は画面の解像度どおりに描く
const MAX_PIXEL_RATIO = matchMedia('(pointer: coarse)').matches ? 1.25 : 1.5
renderer.setPixelRatio(shotMode ? window.devicePixelRatio : Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type    = THREE.PCFSoftShadowMap

// --- シーン -------------------------------------------------
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x00000a)
scene.fog = new THREE.Fog(0x000510, 99999, 100000)  // 初期は無効

// --- カメラ -------------------------------------------------
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 50000)

// --- 光源 ---------------------------------------------------
// 太陽: 真横 (+X方向) 固定
// 影は sabちゃんのまわり（太陽から見て ±SHADOW_HALF の範囲）だけ描く。惑星全体を覆うと、裏側の草や柵まで毎フレーム影の描画に回って重い
// 太陽の向きに沿った奥行きは惑星全体のままなので、遠くの塔の長い影も範囲に落ちる分は出る。俯瞰中は惑星全体に広げる
const SHADOW_MAP  = 1024
const SHADOW_HALF = 120   // (m)
const SHADOW_HALF_OVERVIEW = 420
const SUN_INT = 3.0, AMBIENT_INT = 1.0   // 昼側の空が青空のときは POLAR_SKY_BRIGHT 倍（updatePolarSky()）
const sun = new THREE.DirectionalLight(0xfff5e0, SUN_INT)
sun.position.set(20000, 0, 0)
sun.castShadow = true
sun.shadow.mapSize.width  = SHADOW_MAP
sun.shadow.mapSize.height = SHADOW_MAP
sun.shadow.camera.near   = 19600
sun.shadow.camera.far    = 20400
sun.shadow.intensity     = 0.2
sun.shadow.camera.layers.enable(HIDDEN_LAYER)   // 地平線の向こうでカメラから隠したもの（horizonCull.js）も影は落とす
scene.add(sun, sun.target)

// 影の範囲を中心 (y, z)（太陽は +X なので、太陽から見た横・縦は y と z）に合わせる
// 動くたびに影の縁がちらつかないよう、中心をシャドウマップの 1 ドット単位にそろえる
function updateSunShadow(cy, cz, half) {
  const cam = sun.shadow.camera
  if (cam.right !== half) {
    cam.left = cam.bottom = -half
    cam.right = cam.top = half
    cam.updateProjectionMatrix()
  }
  const texel = 2 * half / SHADOW_MAP
  cy = Math.round(cy / texel) * texel
  cz = Math.round(cz / texel) * texel
  sun.position.set(20000, cy, cz)
  sun.target.position.set(0, cy, cz)
}
const ambient = new THREE.AmbientLight(0x334455, AMBIENT_INT)
scene.add(ambient)


// --- 天体 ---------------------------------------------------
const { group: coccolith, terrainMeshes, surface: terrainSurface, doteSpots, oceanMesh, colliders, lamps, roofBulbs, coinSlot, flowerStand, jihankis, rasenPair, benchSeats, benchMeshes } = createCoccolith({ renderer })
terrainMeshes.forEach(m => m.receiveShadow = true)
// 地形に当たり判定の索引（BVH。three-mesh-bvh）をつけ、地面を測るレイキャストで三角形を総当たりしないようにする
// （1 回 0.4ms → 0.008ms。索引を作るのは起動時に 6ms ほど）
for (const m of terrainMeshes) {
  m.geometry.boundsTree = new MeshBVH(m.geometry)
  m.raycast = acceleratedRaycast
}
oceanMesh.receiveShadow = true
// 海面にも同じ索引をつける（水中かどうか・波紋・泡玉・コインの投げ込みで海面の高さを測るレイ。毎フレーム測るので総当たりだと重い）
oceanMesh.geometry.boundsTree = new MeshBVH(oceanMesh.geometry)
oceanMesh.raycast = acceleratedRaycast
const oceanWaves = addOceanWaves(oceanMesh.material)   // 海面にゆっくり流れるさざなみの帯（oceanWaves.js）
scene.add(coccolith)
const treeObstacles = [coccolith]   // 木を植えるときに避ける、動かないもの（trees.js。動くものや開くたびに場所の変わるものは入れない）
const baseTerrainMeshes = terrainMeshes.slice()   // 乗りもの（あとで terrainMeshes に足す）を含まない地形だけ（ゆっくり進む岩が乗りものに乗らないように）

const VETH_ORBIT_PERIOD = 2 * 3600            // 2時間（秒）
const TIDE_SHIFT = 1.5                        // 潮汐: 海面球を veth の方向へずらす量 (m)。veth 側が満潮、反対側が干潮
// 公転面は赤道から約 11° 傾ける。傾けた group の中で veth を自分の Y 軸まわりに回すので、軌道は惑星を中心にした大円になり、
// veth の自転軸（＝リングの面）も公転軸と同じ向きのまま動かない
const vethOrbitGroup = new THREE.Group()
vethOrbitGroup.rotation.z = -Math.atan(0.2)
scene.add(vethOrbitGroup)

const veth = createVeth()
veth.position.set(ORBIT, 0, 0)
vethOrbitGroup.add(veth)

// --- sabちゃん --------------------------------------------------
// 1 unit = 0.1m スケール系のモデルを coccolith (1 unit = 1m) に合わせる
// 足先 local y = -5.72 → SAB_SCALE 倍してグループ原点から下げ、地表に接地
const SAB_SCALE       = 0.144  // 身長 ≈ 8.35unit（頭頂 2.63 〜 足先 -5.72）× 0.144 ≈ 1.2m
const SAB_HOVER       = 0.8    // 屋外で足先を地面から浮かせる高さ (m)。さらに ±0.2m ゆっくり上下する
const SAB_FOOT_OFFSET = 5.72 * SAB_SCALE   // 足先→グループ原点（頭部中心）距離

const sabchan = createSabchan(scene)
sabchan.group.scale.setScalar(SAB_SCALE)
// sabchan.group の子のうち Group 型 = headGroup（耳・パッド含む）
const _sabHeadGroup = sabchan.group.children.find(c => c.isGroup) ?? null

// --- sabちゃんライト ----------------------------------------------
// 後頭部の light_icon をクリック（または L キー）でサーチライト ON/OFF
// アイコンは OFF 時に発光し、ON 時は消灯（グレー表示）
// アイコンは小さく押しにくいので、頭部全体（3人称カメラからは後頭部が見える）を判定対象にする
// headGroup 内の座標は sabちゃんモデル単位（モデル内の scale 1.54 は SAB_SCALE で上書きされる）
const SAB_UNIT        = SAB_SCALE                   // モデル1unit → m
const SAB_LIGHT_COLOR = 0xcfe6ff                    // 青白
const SAB_LIGHT_INT   = 180                         // ON 時の強さ
const SAB_LIGHT_INDOOR = 0.1                        // 室内ではライトの強さ・光の筋をこの倍率に
const SAB_LIGHT_ANGLE = 0.6                         // 照射半角 (rad)
const SAB_LIGHT_TILT  = 0.14                        // 前方やや下向き (rad)
const SAB_ICON_GLOW   = 0x66c8d8                    // OFF 時のアイコン発光色
const SAB_ICON_GRAY   = 0.55                        // ON 時のグレーマークの明るさ（輝度に掛ける）
const SAB_BEAM_LEN    = 13                          // 光の筋の長さ (m)

// 点灯中は消灯したグレーのマークにする（グレー版は元画像からキャンバスで生成）
const lightIconTex     = new THREE.Texture()
const lightIconGrayTex = new THREE.Texture()
for (const t of [lightIconTex, lightIconGrayTex]) t.colorSpace = THREE.SRGBColorSpace
new THREE.ImageLoader().load(`${import.meta.env.BASE_URL}ui/light_icon.png`, img => {
  lightIconTex.image = img
  lightIconTex.needsUpdate = true
  const cv = document.createElement('canvas')
  cv.width = img.width; cv.height = img.height
  const ctx = cv.getContext('2d')
  ctx.drawImage(img, 0, 0)
  const data = ctx.getImageData(0, 0, cv.width, cv.height)
  const px = data.data
  for (let i = 0; i < px.length; i += 4) {
    const g = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) * SAB_ICON_GRAY
    px[i] = px[i + 1] = px[i + 2] = g
  }
  ctx.putImageData(data, 0, 0)
  lightIconGrayTex.image = cv
  lightIconGrayTex.needsUpdate = true
})
const lightIconMat = new THREE.MeshLambertMaterial({
  map: lightIconTex, emissiveMap: lightIconTex, emissive: SAB_ICON_GLOW,
  transparent: true, alphaTest: 0.1,
})
const lightIcon = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), lightIconMat)
lightIcon.position.set(0, 0.25, -2.45)   // 後頭部表面（head 半径 z ≈ 2.31）のすぐ外
lightIcon.rotation.y = Math.PI          // 後ろ向き
_sabHeadGroup?.add(lightIcon)

// --- ライト light01 の光 -----------------------------------------
// sabちゃんから LAMP_REACH 以内でいちばん近い 1 本だけ点ける（頭が光り、周りを照らす）。どれも遠ければ全部消灯
// 光源は 1 つだけ置き、点けるライトの頭へ付け替える（ライトそれぞれに光源を置くと、すべての面で毎回その数だけ計算して重い）
// 強さ・減衰は sabちゃんのライトと同じ。光源は常に置いたまま intensity で点け消しする（シェーダの再コンパイルを避ける）
const LAMP_REACH = 50   // これより近いライトだけ点ける (m)
const LAMP_DIST  = 50   // 光の届く距離 (m)
const LAMP_GLOW  = 1.0  // 点いているライトの頭の発光の強さ
// 屋根の豆電球（coccolith.js の roofBulbs）も同じ光源を使う：sabちゃんから BULB_REACH 以内の豆電球は光り、
//   ライトと豆電球のうちいちばん近いものへ光源を付け替える（豆電球のときは暖色・弱め・近くだけ照らす。色・強さ・距離の切り替えはシェーダを作り直さない）
const BULB_REACH = 20        // これより近い豆電球を点ける (m)
const BULB_GLOW  = 1.0       // 点いている豆電球の発光の強さ
const BULB_LIGHT_COLOR = 0xff8a4c
const BULB_LIGHT_INT   = 60
const BULB_LIGHT_DIST  = 15
const lampLight = new THREE.PointLight(SAB_LIGHT_COLOR, 0, LAMP_DIST, 1.2)
coccolith.add(lampLight)
let litLamp = null
const litBulbs = new Set()
function updateLampLight(sabPos) {
  let best = null, bestD = LAMP_REACH * LAMP_REACH
  for (const lamp of lamps) {
    const d = lamp.pos.distanceToSquared(sabPos)
    if (d < bestD) { bestD = d; best = lamp }
  }
  for (const bulb of roofBulbs) {
    const d = bulb.pos.distanceToSquared(sabPos)
    const on = d < BULB_REACH * BULB_REACH
    if (on !== litBulbs.has(bulb)) {
      bulb.glow.emissiveIntensity = on ? BULB_GLOW : 0
      if (on) litBulbs.add(bulb); else litBulbs.delete(bulb)
    }
    if (on && d < bestD) { bestD = d; best = bulb }
  }
  if (best === litLamp) return
  const isBulb = roofBulbs.includes(best)
  if (litLamp?.glow && !roofBulbs.includes(litLamp)) litLamp.glow.emissiveIntensity = 0
  if (best?.glow && !isBulb) best.glow.emissiveIntensity = LAMP_GLOW
  if (best) lampLight.position.copy(best.pos)
  lampLight.color.set(isBulb ? BULB_LIGHT_COLOR : SAB_LIGHT_COLOR)
  lampLight.distance = isBulb ? BULB_LIGHT_DIST : LAMP_DIST
  lampLight.intensity = best ? (isBulb ? BULB_LIGHT_INT : SAB_LIGHT_INT) : 0
  litLamp = best
}

// センサー位置から前方へ照らす。シェーダ再コンパイルを避けるため常に存在させ intensity で切替
const sabLight = new THREE.SpotLight(SAB_LIGHT_COLOR, 0, 100, SAB_LIGHT_ANGLE, 0.6, 1.2)
sabLight.position.set(0, 0.3, 2.4)
sabLight.target.position.set(0, 0.3 - Math.sin(SAB_LIGHT_TILT) * 40, 2.4 + Math.cos(SAB_LIGHT_TILT) * 40)
_sabHeadGroup?.add(sabLight, sabLight.target)

// 光の筋: 先端→奥でフェードする加算合成コーン
const beamH = SAB_BEAM_LEN / SAB_UNIT
const beamGeo = new THREE.ConeGeometry(Math.tan(SAB_LIGHT_ANGLE) * beamH, beamH, 32, 8, true)
beamGeo.translate(0, -beamH / 2, 0)     // 先端を原点へ
{
  const pos = beamGeo.attributes.position
  const col = new Float32Array(pos.count * 3)
  const c = new THREE.Color(SAB_LIGHT_COLOR)
  for (let i = 0; i < pos.count; i++) {
    const f = Math.pow(1 - (-pos.getY(i) / beamH), 2)
    col.set([c.r * f, c.g * f, c.b * f], i * 3)
  }
  beamGeo.setAttribute('color', new THREE.BufferAttribute(col, 3))
}
beamGeo.rotateX(-Math.PI / 2)           // 開き方向を +Z（前方）へ
const sabBeam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
  vertexColors: true, transparent: true, opacity: 0.22,
  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
}))
sabBeam.position.copy(sabLight.position)
sabBeam.rotation.x = SAB_LIGHT_TILT
sabBeam.visible = false
_sabHeadGroup?.add(sabBeam)

const SAB_BEAM_OPACITY = sabBeam.material.opacity

// --- アバター（クローゼットを選ぶと入れ替わる。settings.js の avatar）---------------
// sabchan.group は位置・向きの親としてどのアバターでも使い、見た目だけを入れ替える（カメラ・当たり判定・ライトの光は同じ）
// Soren（sorenAvatar.js）は選んだときに初めて読み込む（クローゼットの暗転の間。読み込み終わるまで真っ暗のまま）
const _sabMeshes = []   // sabちゃんの見た目（光の筋は別に点け消しする）
sabchan.group.traverse(o => { if ((o.isMesh || o.isLine) && o !== sabBeam) _sabMeshes.push(o) })
let soren = null         // 読み込んだ Soren
let sorenOn = false      // いま Soren で見せているか
let sorenLoading = null
const held = { flower: null, kan: null }   // 持っているもの。それぞれ { obj, dispose }（hold・placeHeld）。主観で開くと起動の途中で showAvatar が読むので、ここで宣言する
// 選んだアバターに切り替える（クローゼットと、起動のとき）。用意できたら解決する
async function setAvatar() {
  if (avatar.id === 'soren' && !soren) {
    try {
      soren = await (sorenLoading ??= createSorenAvatar({ parent: sabchan.group, parentScale: SAB_SCALE })
        .then(async a => {
          await renderer.compileAsync(a.group, camera, interior ? interior.def.scene : scene).catch(() => {})   // 出した瞬間に止まらないように
          return a
        }))
    } catch (err) {
      console.error('Soren を読み込めませんでした', err)
      sorenLoading = null
      avatar.id = 'sab'
      saveAvatar()
    }
  }
  const on = avatar.id === 'soren' && !!soren
  if (on === sorenOn) return
  sorenOn = on
  soren.reset()
  for (const kind in held) if (held[kind]) placeHeld(kind)
  showAvatar()
}
// 今のアバターと持ちものだけを見せる（主観で体を隠しているときはどれも隠す）
function showAvatar() {
  for (const m of _sabMeshes) m.visible = !sabHidden && !sorenOn
  if (soren) for (const m of soren.meshes) m.visible = !sabHidden && sorenOn
  for (const kind in held) held[kind]?.obj.traverse(o => { if (o.isMesh || o.isLine) o.visible = !sabHidden })   // 缶は updateHeldInView で見せる
  sabBeam.visible = sabLightOn && !sabHidden
}
let sabLightOn = false
// 今の sabちゃんのライト：光の出る位置・向き（ワールド）と照らす半角。前のフレームで描いたときの位置
const _slPos = new THREE.Vector3(), _slDir = new THREE.Vector3()
function sabLightRay() {
  sabLight.getWorldPosition(_slPos)
  sabLight.target.getWorldPosition(_slDir).sub(_slPos).normalize()
  return { pos: _slPos, dir: _slDir, angle: SAB_LIGHT_ANGLE }
}
// ライトの強さと光の筋の濃さを ON/OFF・屋内外に合わせる
function applySabLightLevel() {
  const k = interior ? SAB_LIGHT_INDOOR : 1
  sabLight.intensity = sabLightOn ? SAB_LIGHT_INT * k : 0
  sabBeam.material.opacity = SAB_BEAM_OPACITY * k
}
function toggleSabLight() {
  sabLightOn = !sabLightOn
  applySabLightLevel()
  sabBeam.visible    = sabLightOn && !sabHidden   // 主観中は目の前に筋が出るので隠す
  lightIconMat.map         = sabLightOn ? lightIconGrayTex : lightIconTex
  lightIconMat.emissiveMap = lightIconMat.map
  lightIconMat.emissive.set(sabLightOn ? 0x000000 : SAB_ICON_GLOW)
}

const _pointer = new THREE.Vector2()
// 画面のその位置（ポインターイベント e）からカメラの奥へ向かうレイを ray に入れる
function rayFromPointer(e, ray) {
  _pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1)
  ray.setFromCamera(_pointer, camera)
  return ray
}
const _iconRay = new THREE.Raycaster()
function hitLightIcon(e) {
  if (!_sabHeadGroup || sabHidden) return false   // 主観中は sabちゃんが見えないので押せない
  rayFromPointer(e, _iconRay)
  if (sorenOn) return soren.hitHead(_iconRay.ray)
  return _iconRay.intersectObject(_sabHeadGroup, true).some(h => h.object !== sabBeam)
}
// 光っているドアのタップ → 出入り、sabちゃんの頭のタップ → ライト
function hitDoor(e) {
  const door = activeDoorMesh()
  if (!door) return false
  rayFromPointer(e, _iconRay)
  return _iconRay.intersectObject(door, true).length > 0
}
// 光っている「光るだけのもの」のタップ（onTap を持つもの。イーゼルのキャンバス → 花の切り抜き、ツリーハウスの扉 → ドット絵のページ）
function hitGlowSpot(e) {
  const g = nearGlowSpot()
  if (!g?.onTap) return null
  rayFromPointer(e, _iconRay)
  return _iconRay.intersectObject(g.hitMesh ?? g.mesh, false).length > 0 ? g : null   // hitMesh: 光るものと別にタップの当たりがあればそれ
}
// 光っているコイン箱・自販機の本体のタップ → 1 枚入れる（Enter と同じ。コインを持っていなければ何もしない）
function hitCoinSpot(e) {
  const g = nearGlowSpot()
  if (!(g?.coinbox || g?.jihanki || g?.factory)) return null
  rayFromPointer(e, _iconRay)
  return _iconRay.intersectObject(g.owner, true).length > 0 ? g : null
}
function dropCoinAt(g) {
  if (g.factory) return coinDrop.dropInto(factoryTarget)
  return g.coinbox ? coinDrop.dropOne() : coinDrop.dropInto(jihankiTargets[jihankis.indexOf(g.jihanki)])
}
// 光っているものを使う（タップでも Enter でも同じ）
function openGlowSpot(g) {
  g.onTap()
  for (const k in keys) keys[k] = false   // 別のページを開くので押しっぱなしのキーを離す
}
let tapUsed = false   // 今の押し下げでドア・光るもの・ライトを使ったか（使ったらズームの切り替えはしない）
canvas.addEventListener('pointerdown', e => {
  // 画面の左右 1/3 のタッチは、地面をつかんで進むスワイプかもしれないので、ここでは何もしない（離したときに動いていなければ handleTap。swipeWalk）
  if (swipeWalk.down(e)) { tapUsed = true; return }
  handleTap(e)
})
function handleTap(e) {
  let g
  tapUsed = true
  if (hitDoor(e)) useDoor()
  else if (interior?.def.tap?.(rayFromPointer(e, _iconRay), e)) { /* 室内のもの（モデルルームのスイッチパネル） */ }
  else if ((g = hitGlowSpot(e))) openGlowSpot(g)
  else if ((g = hitCoinSpot(e)) && dropCoinAt(g)) { /* コインを入れた */ }
  else if (giveKanByTap(e)) { /* 缶をあげた */ }
  else if (hitLightIcon(e)) toggleSabLight()
  else if ((g = hitAwadama(e))) { awadamas.pop(g); sfx.bubblePop() }
  else if (throwCoinToWater(e)) { /* 水面にコインを投げ込んだ */ }
  else tapUsed = false
}
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') canvas.style.cursor = hitDoor(e) || interior?.def.hoverable?.(rayFromPointer(e, _iconRay)) || (coinCount > 0 && hitCoinSpot(e)) || hitLightIcon(e) || hitAwadama(e) || hitWater(e) ? 'pointer' : ''
})

// --- 3人称カメラ定数 -------------------------------------------
const CAM_DIST       = 8     // sabちゃんからの距離 (m)
const CAM_BASE_ANGLE = 0.35  // 水平面からの基本仰角 (rad)
const CAM_SAB_SCREEN_Y = -0.5   // sabちゃんを置く画面上の高さ（NDC: -1=下端, 0=中央）→ 下から1/4
// 注視点にsabちゃんを置いたまま、カメラをこの角度だけ見上げると sabちゃんが CAM_SAB_SCREEN_Y に来る
const CAM_LIFT = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * -CAM_SAB_SCREEN_Y)

// --- 雲 -------------------------------------------------------
// 惑星中心から (0, CLOUD_H, 0) に配置し、傾いた軸で周回
// rotateOnWorldAxis で子の向きも一緒に回転 → 常に惑星面法線が上を向く
const CLOUD_H = R_C + LAND_LIFT + 15
const cloudOrbitAxis = new THREE.Vector3(0.3, 1, 0.1).normalize()

const cloudGroup = new THREE.Group()
const cloud = mergeStatic(createCloud1())   // 玉は動かないので 1 メッシュにまとめる（描画・影とも 24 回 → 1 回）
cloud.scale.setScalar(6)
cloud.position.set(0, CLOUD_H, 0)
cloudGroup.add(cloud)
cloudGroup.rotateOnWorldAxis(cloudOrbitAxis, Math.random() * Math.PI * 2)
scene.add(cloudGroup)

// --- 平たい流れ雲 × 6 ----------------------------------------
const FLAT_CLOUD_H = R_C + LAND_LIFT + 10
const flatCloudDefs = [
  { axis: new THREE.Vector3( 0.5,  1, -0.3).normalize(), speed: 0.000625 },
  { axis: new THREE.Vector3(-0.4,  1,  0.2).normalize(), speed: 0.000700 },
  { axis: new THREE.Vector3( 0.2,  1,  0.6).normalize(), speed: 0.000550 },
  { axis: new THREE.Vector3(-0.3,  1, -0.5).normalize(), speed: 0.000750 },
  { axis: new THREE.Vector3( 0.7,  1,  0.1).normalize(), speed: 0.000650 },
  { axis: new THREE.Vector3(-0.6,  1, -0.2).normalize(), speed: 0.000600 },
]
const flatCloudGroups = flatCloudDefs.map(({ axis, speed }, i) => {
  const grp = new THREE.Group()
  const fc = mergeStatic(createFlatCloud(i + 10))   // 玉 4 つを 1 メッシュに
  fc.scale.set(15, 5, 15)
  fc.position.set(0, FLAT_CLOUD_H, 0)
  grp.add(fc)
  grp.rotateOnWorldAxis(axis, Math.random() * Math.PI * 2)
  scene.add(grp)
  return { grp, axis, speed }
})

// --- 青灰色の平たい雲 × 3（Y軸下方スタート）---------------------
const darkFlatCloudDefs = [
  { axis: new THREE.Vector3( 0.4,  1,  0.5).normalize(), speed: 0.000580 },
  { axis: new THREE.Vector3(-0.5,  1, -0.3).normalize(), speed: 0.000640 },
  { axis: new THREE.Vector3( 0.2,  1, -0.6).normalize(), speed: 0.000700 },
]
darkFlatCloudDefs.forEach(({ axis, speed }, i) => {
  const grp = new THREE.Group()
  const fc = mergeStatic(createFlatCloud(20 + i, 0x9AA7BB))
  fc.scale.set(15, 5, 15)
  fc.position.set(0, -FLAT_CLOUD_H, 0)
  grp.add(fc)
  grp.rotateOnWorldAxis(axis, Math.random() * Math.PI * 2)
  scene.add(grp)
  flatCloudGroups.push({ grp, axis, speed })
})

// --- 雪雲 × 1（ランダムな軌道。下から白い雪の粒が降る）---------------
const snowCloud = createSnowCloud({ scene })
flatCloudGroups.push(snowCloud)
// --- 紙吹雪の雲 × 1（雪雲と同じ形。別のランダムな軌道で、紙ヒコーキと同じ 3 色の紙吹雪が降る）---
const confettiCloud = createConfettiCloud({ scene })
flatCloudGroups.push(confettiCloud)
// 紙吹雪（スポーン地点の工場の裏に 100 コインを入れたあと、屋外（俯瞰でない）で sabちゃんのまわり半径 80m に降る。fpConfetti.js）
const fpConfetti = createFpConfetti({ scene })

// --- 雲生き物 (kummo × 3, gummo × 3, 羊雲 × 3) -------------------------
// 羊雲（kummo の亜種。my-3d-parts/parts/hitsujigumo.js）は全長 HITSUJIGUMO_LENGTH (m) で、陸地のいちばん上から HITSUJIGUMO_ALT (m) の高さを飛ぶ
// 軌道: 球面上のランダム軸を周回、平雲と同高度・平雲の半分の速さ
// 向き: local +X → 進行方向 (接線 = axis × 惑星法線)
//        local +Y → 惑星外向き (法線)
const CREATURE_H = FLAT_CLOUD_H
const CREATURE_SCALE = 6                                   // kummo・gummo の大きさ（モデル単位 → m）
const HITSUJIGUMO_LENGTH = 60, HITSUJIGUMO_ALT = 70, HITSUJIGUMO_SPEED = 0.5   // SPEED：kummo・gummo に対する速さ

// 色・種類などが同じマテリアルを 1 つにそろえる（パーツごとに作ったマテリアルを mergeStatic でまとめられるように）
function shareMaterials(root) {
  const byKey = new Map()
  root.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material)) return
    const m = o.material
    const key = [m.type, m.color?.getHex(), m.emissive?.getHex(), m.shininess, m.flatShading, m.transparent, m.opacity, m.side, m.vertexColors, m.map?.uuid].join('|')
    if (!byKey.has(key)) byKey.set(key, m)
    o.material = byKey.get(key)
  })
  return root
}

function randomSphereVec() {
  const u = Math.random() * 2 - 1
  const t = Math.random() * Math.PI * 2
  const s = Math.sqrt(1 - u * u)
  return new THREE.Vector3(s * Math.cos(t), u, s * Math.sin(t))
}

const creatures = [
  ...[createKummo, createKummo, createKummo, createGummo, createGummo, createGummo].map(factory => ({ factory, h: CREATURE_H, scale: CREATURE_SCALE })),
  ...[createHitsujigumo, createHitsujigumo, createHitsujigumo].map(factory => ({ factory, h: R_C + LAND_LIFT + HITSUJIGUMO_ALT, length: HITSUJIGUMO_LENGTH, pace: HITSUJIGUMO_SPEED })),
].map(({ factory, h, scale, length, pace = 1 }) => {
  const axis  = randomSphereVec()
  const speed = (0.000575 + Math.random() * 0.000175) / 2 * pace   // 平雲の半分の速さ（羊雲はさらに pace 倍）
  const angle = Math.random() * Math.PI * 2           // 惑星上ランダム初期位置
  const mesh  = mergeStatic(shareMaterials(factory()))   // 動くのは全体だけなので、同じ見た目のパーツを 1 メッシュにまとめる
  // length があれば、前後（z）の長さがその m になる倍率にする
  mesh.scale.setScalar(length ? length / new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).z : scale)
  scene.add(mesh)
  return { axis, angle, speed, mesh, h }
})

// --- レイキャスター -----------------------------------------
const raycaster = new THREE.Raycaster()
raycaster.firstHitOnly = true   // 索引つきのメッシュは、いちばん手前の 1 点だけ探す（地面を測るのも俯瞰のクリックも hits[0] しか使わない）

// 地表追従: 惑星外側から中心方向にレイを飛ばし、
// 最初のヒット点（= 最も外側の地表面）の惑星中心からの距離 +1m にカメラを置く。
// 中心→外向きだと FrontSide マテリアルのバックフェイスカリングに当たるため外→内方向で飛ばす。
const _groundOrigin = new THREE.Vector3()
const _groundRayDir = new THREE.Vector3()
const _groundHits   = []
function getGroundHeight(dir, meshes = terrainMeshes) {
  _groundOrigin.copy(dir).multiplyScalar((R_C + LAND_LIFT) * 1.5)
  raycaster.set(_groundOrigin, _groundRayDir.copy(dir).negate())
  _groundHits.length = 0
  raycaster.intersectObjects(meshes, false, _groundHits)
  if (_groundHits.length === 0) { _groundHitObj = null; return R_C + 1 }
  _groundHitObj = _groundHits[0].object
  return _groundHits[0].point.length() + 1
}
let _groundHitObj = null   // getGroundHeight がいちばん最後に当たったメッシュ（gondola・gondeer に乗っているかを見る用。測った直後にだけ読む）
// 地面そのものの高さ（星の中心から m。getGroundHeight は地面 +1m を返す）。meshes を渡せばそのメッシュだけで測る
const groundAt = (dir, meshes) => getGroundHeight(dir, meshes) - 1

// --- ベンチ（coccolith.js の benchSeats・benchMeshes）: 上に乗れて、乗っている間はベンチの真ん中へ少し吸い付く ---
// 乗る高さはベンチのメッシュ（InstancedMesh）を上から測る。近くにベンチがあるときだけ測る
// 吸い付き：ベンチの真ん中から BENCH_SNAP_DIST 以内で動かしていなければ、位置を真ん中へ寄せる（SS-hall の額縁の前と同じ。動かしている間はその操作を優先）。向きはそのまま
//   ベンチの外から寄せられたときも、上に乗ればその高さになる
//   吸い付いている間は、sabちゃんを BENCH_SIT_DROP だけ低くする（座ったように。BENCH_SIT_TAU でなめらかに下げ・戻す）
const BENCH_SNAP_RATE = 8      // 寄せる速さ（1/s。大きいほど早く吸い付く）
const BENCH_SNAP_DIST = 2      // この距離 (m) 以内で吸い付く（ベンチの真ん中から）
const BENCH_SIT_DROP  = 0.7    // 低くする量 (m)。ふだんは地面から SAB_HOVER（0.8m）浮いている
const BENCH_SIT_FLOAT = 0.1    // 吸い付いている間のゆっくり上下する幅 (±m)。ふだんは ±0.2m
const BENCH_SIT_TAU   = 0.25   // (s)
let benchSit = 0   // 低くしている割合（0〜1）
const _benches = benchSeats.map(seat => {
  seat.updateWorldMatrix(true, false)
  const mat = seat.matrixWorld.clone()
  const dir = new THREE.Vector3().setFromMatrixPosition(mat).normalize()   // 真ん中の向き（星の中心から）
  const front = new THREE.Vector3(0, 0, 1).transformDirection(mat)          // 正面
  front.addScaledVector(dir, -front.dot(dir)).normalize()
  const depth = seat.userData.half.d * new THREE.Vector3().setFromMatrixScale(mat).z   // 奥行きの半分 (m)
  return { inv: mat.clone().invert(), dir, front, depth, half: seat.userData.half }
})
const _benchNear = Math.cos(10 / (R_C + LAND_LIFT))   // ベンチから 10m 以内だけ測る
const _benchP = new THREE.Vector3()
let benchOn = null   // 乗っているベンチ（_benches の 1 つ）
// dir の向きにあるベンチの上面の、星の中心からの距離。無ければ null（benchOn を決める）
function benchGround(dir) {
  let near = null
  for (const B of _benches) {
    if (dir.dot(B.dir) < _benchNear) continue
    _benchP.copy(dir).multiplyScalar(R_C + LAND_LIFT).applyMatrix4(B.inv)
    if (Math.abs(_benchP.x) <= B.half.w && Math.abs(_benchP.z) <= B.half.d) { near = B; break }
  }
  benchOn = null
  if (!near) return null
  _groundOrigin.copy(dir).multiplyScalar((R_C + LAND_LIFT) * 1.5)
  raycaster.set(_groundOrigin, _groundRayDir.copy(dir).negate())
  _groundHits.length = 0
  raycaster.intersectObjects(benchMeshes, false, _groundHits)
  if (_groundHits.length === 0) return null
  benchOn = near
  return _groundHits[0].point.length()
}
// 座るときに Soren へ渡すベンチ（height: 地面から座面 top までの高さ (m)。地面はベンチごとに 1 回だけ測る）
function benchSeat(top) {
  benchOn.ground ??= groundAt(benchOn.dir)
  benchOn.height = top - benchOn.ground
  return benchOn
}
const _benchSnapCos = Math.cos(BENCH_SNAP_DIST / (R_C + LAND_LIFT))
// スポーン地点（北極点。hokkyoku の前の 6 角形の台の真ん中）にも、ベンチと同じように吸い付く（低くはならない）
//   台の上（真ん中から SPAWN_SNAP_DIST 以内）で動かしていなければ、真ん中へ BENCH_SNAP_RATE の速さで寄せる
const SPAWN_SNAP_DIST = 3   // (m)。台の半径は約 3.45m（hokkyoku.js の PAD_R 2.3 × HOKKYOKU_SCALE 1.5）
const _spawnSnapDir = new THREE.Vector3(0, 1, 0)
const _spawnSnapCos = Math.cos(SPAWN_SNAP_DIST / (R_C + LAND_LIFT))
// 近くのベンチの真ん中（とスポーン地点）へ寄せ、ベンチの上で吸い付いている間は低くする
function benchSnap(dt, moving) {
  if (!moving) {
    let best = null, bestDot = _benchSnapCos
    for (const B of _benches) { const d = pDir.dot(B.dir); if (d >= bestDot) { best = B; bestDot = d } }
    if (best) pDir.lerp(best.dir, 1 - Math.exp(-BENCH_SNAP_RATE * dt)).normalize()
    else if (pDir.dot(_spawnSnapDir) >= _spawnSnapCos) pDir.lerp(_spawnSnapDir, 1 - Math.exp(-BENCH_SNAP_RATE * dt)).normalize()
  }
  const sitting = benchOn && !moving
  benchSit += ((sitting ? 1 : 0) - benchSit) * (1 - Math.exp(-dt / BENCH_SIT_TAU))
}

// 段差（橋のステップなど）で地面の高さが急に変わったときは、その差を少しずつ埋めて滑らかに乗り上げる。
// 移動距離に対して STEP_SLOPE 倍より大きく高さが跳ねたら段差とみなし、跳ねた分を groundOffset に入れて STEP_TAU 秒で 0 へ戻す。
// 普通の坂では offset は 0 のままなので遅れは出ない。STEP_MAX より大きい跳び（ワープなど）はそのまま反映する
const STEP_SLOPE = 1.5
const STEP_MAX   = 5      // (m)
const STEP_TAU   = 0.15   // (s)
let groundRawPrev = null, groundOffset = 0
const _groundPrevDir = new THREE.Vector3()

function getSmoothGroundHeight(dir, dt) {
  // 前のフレームから動いていなければ（1mm 未満）測り直さず、前の高さを使う
  const still = groundRawPrev !== null && _groundPrevDir.angleTo(dir) * groundRawPrev < 0.001
  let rawH = still ? groundRawPrev : getGroundHeight(dir)
  if (!still) {
    rideUnder = rideOfMesh.get(_groundHitObj) ?? null
    // 螺旋階段と板：前の足の高さから登れる面があり、地面より高いときはその上に立つ
    const top = groundRawPrev !== null ? rasenPairGround(dir, groundRawPrev - 1, rawH - 1) : null
    if (top !== null) { rawH = top + 1; rideUnder = null }
    // ベンチ：上面が地面より高ければその上に立つ（benchOn を決める）
    const bench = benchGround(dir)
    if (bench !== null && bench + 1 > rawH) { rawH = bench + 1; rideUnder = null }
    else benchOn = null
  }
  if (groundRawPrev !== null) {
    const jump  = rawH - groundRawPrev
    const moved = _groundPrevDir.angleTo(dir) * rawH
    if (Math.abs(jump) > STEP_MAX) groundOffset = 0
    else if (Math.abs(jump) > Math.max(moved * STEP_SLOPE, 0.05)) groundOffset -= jump
  }
  groundOffset *= Math.exp(-dt / STEP_TAU)
  groundRawPrev = rawH
  _groundPrevDir.copy(dir)
  return rawH + groundOffset
}

// --- 上に乗れる動く台（rides）: gondola・gondeer ---
// どちらも地面の高さを軌道に沿って測ってから（測った高さは scripts/bake.mjs で書き出しておき、起動時は読むだけ。bake.js）、自分を地形のレイキャスト対象に加える（先に加えると自分の上を測ってしまう）
//   gondola: A・B の停留所のあいだの細い楕円を、停泊せずに回り続ける（gondola.js）
//     2・3 台目は GONDOLA_TOURS の地点を結んだ道を GONDOLA_TOUR_SPEED で往復する（端で 80 秒かけて 180° 振り返る。createGondolaTourRide）
//   gondeer: GONDEER_SPEED (m/s) で道に沿って動く（gondeer.js）。体の高さの 70% を地面に埋める
//     1 体目は緯度 58° の円を東へ周遊、2・3 体目は dots の敷かれた Route1・Route2 を往復する（端で 2 分かけて 180° 振り返る）
const SPEED     = 20      // sabちゃんの移動速度 (m/s)
const gondola = createGondolaRide({ scene, radius: R_C + LAND_LIFT, getGround: groundAt, waterLevel: R_OCEAN + TIDE_SHIFT })
const GONDEER_SPEED = 8   // gondeer の速さ (m/s)。sabちゃんの速さ（SPEED）とは別
const gondeerOpts = { scene, radius: R_C + LAND_LIFT, getGround: groundAt, waterLevel: R_OCEAN + TIDE_SHIFT, speed: GONDEER_SPEED }
const routeOf = name => ROUTES.find(r => r.name === name).waypoints
const gondeers = [
  createGondeerRide({ ...gondeerOpts, path: gondeerLatPath(58), loop: true, bakeKey: 'gondeerLat58' }),
  createGondeerRide({ ...gondeerOpts, path: routeOf('Route1'), bakeKey: 'gondeerRoute1' }),
  createGondeerRide({ ...gondeerOpts, path: routeOf('Route2'), bakeKey: 'gondeerRoute2' }),
]
const GONDOLA_TOURS = [
  [
    { lat: -9.4, lon: 28.0 }, { lat: -9.4, lon: 74.0 }, { lat: 20.0, lon: 79.0 }, { lat: 35.4, lon: 68.0 },
    { lat: 35.4, lon: 51.4 }, { lat: 29.0, lon: 19.3 }, { lat: 30.0, lon: 3.6 },
  ],
  [
    { lat: 9.3, lon: 179.0 }, { lat: 9.3, lon: 168.0 }, { lat: 36.0, lon: 179.0 }, { lat: 17.6, lon: -166.6 },
    { lat: 17.6, lon: -155.5 }, { lat: -33.7, lon: -155.5 }, { lat: -45.7, lon: -172.0 },
  ],
]
const GONDOLA_TOUR_SPEED = GONDEER_SPEED * 0.8   // 道を往復する gondola の速さ (m/s)。gondeer より少しゆっくり
const gondolaTours = GONDOLA_TOURS.map((path, i) => createGondolaTourRide({ ...gondeerOpts, speed: GONDOLA_TOUR_SPEED, path, bakeKey: `gondolaTour${i + 1}` }))
const rides = [gondola, ...gondolaTours, ...gondeers]
const rideOfMesh = new Map()   // 上を歩けるメッシュ → その台
for (const ride of rides) {
  for (const m of ride.walkable) {
    m.geometry.boundsTree = new MeshBVH(m.geometry)
    m.raycast = acceleratedRaycast
    m.receiveShadow = true
    rideOfMesh.set(m, ride)
  }
  terrainMeshes.push(...ride.walkable)
}
// --- 螺旋階段 rasen ×2 を登り、踊り場どうしを渡す板を歩く（src/rasenPair.js） ---
// 螺旋は上下に重なり、板は地面の上を覆うので、上から地面を測るレイ（getGroundHeight）では測れない。terrainMeshes には入れず、
// 今の足の高さから「登れるいちばん高い面」を測って地面と比べる（段は rasenFloor（my-3d-parts/landmark/rasen.js）、板は plank.floor）
// 地面から RASEN_RAIL_H より高いところにいるあいだは、踏み板の外の縁・板の左右の縁から落ちないように内側へ押し戻す（手すりの代わり）
// 前後に進んで向きを回していないときは、向きを螺旋・板に沿わせ、芯からの距離・板の中心線からの距離を変えずに進む
const RASEN_UP     = 2.0    // 一度に上がれる段差 (m)。1 周（約 7.3m）よりずっと小さく
                            //   地面から横や斜めに踏み込んでも、sabちゃんの背の高さ（浮かせる分を入れて約 2m）までの段には乗る（低い段を通り抜けないように）
const RASEN_SPEED_K = 1 / 1.5   // 段の上の移動速度（地面の速さに対する倍率）。移動速度の設定 1.5 倍で、地面の 1 倍の速さになる
const RASEN_RAIL_H = 1.0    // この高さ (m) より上では縁から落ちない
const RASEN_STEER_TAU  = 0.12   // 前後に進むとき、向きを螺旋・板の向きへ寄せる速さ (s)
const RASEN_STEER_SNAP = 0.9    // 向きの差がこれ（cos）より小さければ、ぴったり合わせる
const _rasenNear = Math.cos(50 / (R_C + LAND_LIFT))   // 階段から 50m 以内だけ測る
const _rasens = rasenPair.stairs.map(stair => {
  stair.updateWorldMatrix(true, false)
  const mat = stair.matrixWorld.clone()
  return { mat, inv: mat.clone().invert(), dir: new THREE.Vector3().setFromMatrixPosition(mat).normalize() }
})
const _plank = rasenPair.plank
const _rasenP = new THREE.Vector3(), _rasenT = new THREE.Vector3()
let rasenOn = null, plankOn = false, rasenRail = false   // 乗っている階段（_rasens の 1 つ）/ 板の上か / 縁から落ちない高さか
// dir の向きで、星の中心から feetR (m) の足の高さから登れる段 S の上面の、星の中心からの距離。無ければ null
function rasenGround(S, dir, feetR) {
  if (dir.dot(S.dir) < _rasenNear) return null
  _rasenP.copy(dir).multiplyScalar(feetR).applyMatrix4(S.inv)
  const f = rasenFloor(_rasenP.x, _rasenP.z, _rasenP.y, RASEN_UP)
  if (f === null) return null
  _rasenP.y = f
  return _rasenP.applyMatrix4(S.mat).length()
}
// 階段と板のうち、足の高さ feetR から登れるいちばん高い面（地面 groundR より高いときだけ）。rasenOn・plankOn・rasenRail を決める
function rasenPairGround(dir, feetR, groundR) {
  let best = groundR, src = null
  for (const S of _rasens) { const f = rasenGround(S, dir, feetR); if (f !== null && f > best) { best = f; src = S } }
  const f = _plank.floor(dir, feetR, RASEN_UP)
  if (f !== null && f > best) { best = f; src = _plank }
  rasenOn = src !== _plank ? src : null
  plankOn = src === _plank
  rasenRail = src !== null && best - groundR > RASEN_RAIL_H
  return src ? best : null
}
// 向き pFwd を target（上り・下り / 行き・帰りのうち近い方）へ寄せる
function steerTo(target, dt) {
  target.addScaledVector(pDir, -target.dot(pDir)).normalize()
  if (target.dot(pFwd) < 0) target.negate()
  if (target.dot(pFwd) > RASEN_STEER_SNAP) pFwd.copy(target)
  else pFwd.lerp(target, 1 - Math.exp(-dt / RASEN_STEER_TAU)).normalize()
}
// 前後に進んでいて回していないとき：段の上では螺旋に沿う向き（踏み板の縁と直角）、板の上では板に沿う向きにする
//   進んだあと rasenHold で芯からの距離・板の中心線からの距離を戻す（まっすぐ進むと外へずれていくので）
let _holdR = 0, _holdSide = 0, _holdOn = null
// 段の上をまっすぐ上り下りしているあいだは、視点（カメラの向き）と sabちゃんの見た目の向きを RASEN_CAM_YAW だけ芯柱の側へ回す（RASEN_CAM_TAU でなめらかに。進む向きは螺旋に沿ったまま）
const RASEN_CAM_YAW = THREE.MathUtils.degToRad(36)
const RASEN_CAM_TAU = 0.5   // (s)
let rasenCamYaw = 0, _rasenCoreSide = 0   // 今の回す角度 / 芯柱が左（+1）か右（-1）か（段の上でなければ 0）
const _rasenCore = new THREE.Vector3(), _rasenLeft = new THREE.Vector3(), _camFwd = new THREE.Vector3()
function rasenSteer(dt) {
  _holdOn = rasenOn ?? (plankOn ? _plank : null)
  _rasenCoreSide = 0
  if (rasenOn) {
    _rasenP.copy(pDir).multiplyScalar(groundRawPrev - 1).applyMatrix4(rasenOn.inv)
    _holdR = Math.hypot(_rasenP.x, _rasenP.z)
    const a = Math.atan2(-_rasenP.z, _rasenP.x)
    _rasenCore.set(-_rasenP.x, 0, -_rasenP.z).transformDirection(rasenOn.mat)   // 芯柱の向き
    steerTo(_rasenT.set(-Math.sin(a), 0, -Math.cos(a)).transformDirection(rasenOn.mat), dt)   // 上りの向き（角度が増える向き）
    _rasenCoreSide = Math.sign(_rasenCore.dot(_rasenLeft.crossVectors(pDir, pFwd)))
  } else if (plankOn) {
    _holdSide = _plank.side(pDir)
    steerTo(_plank.along(pDir, _rasenT), dt)
  }
  return _holdOn !== null
}
function rasenHold() {
  if (_holdOn === _plank) { _plank.setSide(pDir, _holdSide); return }
  _rasenP.copy(pDir).multiplyScalar(groundRawPrev - 1).applyMatrix4(_holdOn.inv)
  const r = Math.hypot(_rasenP.x, _rasenP.z)
  if (r < 1e-6) return
  _rasenP.x *= _holdR / r; _rasenP.z *= _holdR / r
  pDir.copy(_rasenP.applyMatrix4(_holdOn.mat)).normalize()
}
// 高いところにいるとき、踏み板の外の縁・板の左右の縁（体の半径と余白を引いた内側）より外へ出たら戻す
function rasenKeepInside() {
  if (!rasenRail) return
  const pad = COLLIDER_MARGIN + SAB_BODY_R
  if (plankOn) { _plank.keepOn(pDir, pad + PLANK_POST_INSET); return }   // 板の上では欄干の内側まで
  _rasenP.copy(pDir).multiplyScalar(groundRawPrev - 1).applyMatrix4(rasenOn.inv)
  const max = RASEN.R - pad
  const r = Math.hypot(_rasenP.x, _rasenP.z)
  if (r <= max) return
  _rasenP.x *= max / r; _rasenP.z *= max / r
  pDir.copy(_rasenP.applyMatrix4(rasenOn.mat)).normalize()
}

let rideUnder = null   // sabちゃんの足元の台（getSmoothGroundHeight で測ったとき。台の上でなければ null）
// 歩く生き物（pixelSprite.js）を台に乗せて運ぶための窓口
//   near(dir): どれかの台の近くか / measure(dir): 地面の高さを測り、足元の台が回った分（delta）を on に入れる（台の上でなければ null）
const _rideUp = new THREE.Vector3()
const rideCarrier = {
  on: null,
  near: dir => rides.some(r => dir.angleTo(_rideUp.copy(r.root.position).normalize()) * R_C < r.reach),
  measure(dir) { const g = groundAt(dir); this.on = rideOfMesh.get(_groundHitObj)?.delta ?? null; return g },
}

// 板（my-3d-parts/parts/ita.js）: lat 53.7・lon -150 のまわり 30m 四方に 5 枚と、ほかの 3 か所に 1 枚ずつ、横幅 ITA_W (m) の板を地面に刺す
//   sabちゃんは板を通り抜けられない（colliders に足す。footprint は createIta が入れる板の外形の箱）。当たり判定を作る前に置く
//   板ごとにだれでも書き込める（boardNotes.js）。表に新しい書き込みを字で出し、近づくと地面に刺さるところ（接地ライン）がコイン箱のように光ってタップ（Enter）で書き込みのページを開く
//   ITA_SPOTS は at（lat・lon）から東へ e (m)・北へ n (m)、向き yaw（度。0 で正面が北）、傾き tilt（度。前後へ）
//   板の番号は ITA_SPOTS の順に 1〜。書き込みは板の番号ごとに残るので、並びを変えたり途中に足したりしない（足すのは後ろへ。counter/worker.js の NOTE_BOARDS も合わせる）
//   地面に ITA_SINK だけ埋める。太陽の当たる側（x > 0）にあれば影を落とす。影は受けない（杖と同じ）
{
  const FIELD = { lat: 53.7, lon: -150 }   // 5 枚を刺す 30m 四方の真ん中
  const ITA_SPOTS = [
    { at: FIELD, e: -11, n:   8, yaw:  20, tilt:  4 },
    { at: FIELD, e:   3, n:  12, yaw: -35, tilt: -6 },
    { at: FIELD, e:  12, n:  -2, yaw:  75, tilt:  3 },
    { at: FIELD, e:  -4, n:  -6, yaw: 160, tilt: -4 },
    { at: FIELD, e: -13, n: -12, yaw: -100, tilt: 7 },
    { at: { lat: 25.7, lon:   61   }, e: 0, n: 0, yaw: 195, tilt:  3 },
    { at: { lat: 18.7, lon:  113.7 }, e: 0, n: 0, yaw: -30, tilt: -4 },
    { at: { lat: 12,   lon: -130   }, e: 0, n: 0, yaw:  50, tilt:  5 },
  ]
  const ITA_W = 6, ITA_SINK = 0.8
  const ITA_PAPER_ABOVE = 0.4   // 紙の下の端の地面からの高さの下限 (m)。傾きや地面のでこぼこでも埋まらないように
  const RL = R_C + LAND_LIFT
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion()
  ITA_SPOTS.forEach(({ at, e, n, yaw, tilt }, i) => {
    const c = dirOf(at.lat, at.lon)
    const north = new THREE.Vector3(0, 1, 0).addScaledVector(c, -c.y).normalize()
    const east = new THREE.Vector3().crossVectors(c, north).normalize()
    const dir = c.clone().addScaledVector(east, e / RL).addScaledVector(north, n / RL).normalize()
    const fwd = north.clone().applyAxisAngle(c, -yaw * Math.PI / 180)
    fwd.addScaledVector(dir, -fwd.dot(dir)).normalize()
    const side = new THREE.Vector3().crossVectors(dir, fwd).normalize()   // +x
    const ita = createIta({ width: ITA_W })
    ita.name = `板 ${i + 1}`
    ita.quaternion.setFromRotationMatrix(_m.makeBasis(side, dir, fwd))
    ita.quaternion.multiply(_q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt * Math.PI / 180))
    ita.position.copy(dir).multiplyScalar(groundAt(dir) - ITA_SINK)
    ita.traverse(o => { if (o.isMesh) { o.castShadow = !o.userData.outline && ita.position.x > 0; o.receiveShadow = false } })
    scene.add(ita)
    colliders.push(ita)
    treeObstacles.push(ita)
    const board = i + 1, mesh = ita.getObjectByName('板')
    addBoardNotes(ita, board, { minY: (ITA_SINK + ITA_PAPER_ABOVE) * ITA_WIDTH / ITA_W })   // 紙は地面から ITA_PAPER_ABOVE (m) より上に貼る
    // 接地ライン：地面の高さ（板の下の辺から ITA_SINK）で板を切った四角。その高さの板の左右の端はスケッチの画素で x = 150〜1105（ita.js の OUTLINE_PTS）
    //   傾き（tilt）と地面のでこぼこは見ない（光の帯の高さ band で埋める）
    const s = ITA_W / ITA_WIDTH, PX = 0.004   // s: m／モデル単位、PX: スケッチの画素 → モデル単位（ita.js の S）
    addGroundGlow(mesh, { y: ITA_SINK / s, pad: 0.1 / s, band: 0.12 / s, width: (1105 - 150) * PX, depth: 36 * PX, x: ((150 + 1105) / 2 - 630) * PX })
    const center = new THREE.Vector3(0, (ITA_FACE.y0 + ITA_FACE.y1) / 2, 0)   // 板の真ん中（ita のローカル）
    ita.userData.glowSpot = { mesh, local: center, reach: ITA_W / 2 + 2.5, onTap: () => openBoardNotes(board) }
  })
}

// スポーン地点の建物（my-3d-parts/landmark/hokkyoku.js。作業台 workspace/hokkyoku.html）: 前の 6 角形の台の真ん中を北極点に置く
//   建物の正面（+z）をスポーンしたときの前（pFwd の最初の向き = +x。経度 -180° の道の向き）へ向けるので、sabちゃんは台の上から建物の外を向いて始まる
//   HOKKYOKU_SCALE 倍（モデルは全長 13・高さ約 5.8 → 全長 約 13×HOKKYOKU_SCALE m）。地面に HOKKYOKU_SINK (m) めり込ませる
//   当たり判定：輪と 6 角形の台の上は歩けて、それ以外（左右の壁と梁・奥の真ん中の箱）には入れない
//     建物ひとつの矩形だと台の上の sabちゃんが外へ押し出されるので、HOKKYOKU_BLOCKS の矩形ごとに見えない当たり判定（footprint を持つ Object3D）を置いて colliders に足す
//     矩形は建物のモデル単位（hokkyoku.js の原点から見た x・z の範囲）。6 角柱（窓）は頭より上なので入れない
//   梁と輪のライトの光の流れ・煙突の煙は毎フレーム hokkyoku.userData.update(秒) で動かす。影は落とさず受けない（北極は夜の側）
let hokkyoku
{
  const HOKKYOKU_SCALE = 1.5, HOKKYOKU_SINK = 0.2
  const up = new THREE.Vector3(0, 1, 0)
  const wrapper = new THREE.Group()
  wrapper.name = 'hokkyoku'
  hokkyoku = createHokkyoku()
  hokkyoku.position.copy(hokkyoku.userData.spawn).negate()   // 前の 6 角形の台の真ん中を wrapper の原点（北極点）へ
  wrapper.add(hokkyoku)
  wrapper.scale.setScalar(HOKKYOKU_SCALE)
  wrapper.rotation.y = Math.PI / 2   // +z（正面）→ +x
  wrapper.position.copy(up).multiplyScalar(groundAt(up) - HOKKYOKU_SINK)
  hokkyoku.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false } })
  scene.add(wrapper)
  const HOKKYOKU_BLOCKS = [
    { x: [-3.06, -1.99], z: [-5, 2.08] },   // 左の壁と梁
    { x: [1.99, 3.06], z: [-5, 2.08] },     // 右の壁と梁
    { x: [-2.16, 2.16], z: [-4.54, -2.04] }, // 真ん中の箱（煙突もこの上）
  ]
  for (const { x, z } of HOKKYOKU_BLOCKS) {
    const c = new THREE.Object3D()
    c.position.set((x[0] + x[1]) / 2, 0, (z[0] + z[1]) / 2)
    c.userData.footprint = { halfW: (x[1] - x[0]) / 2, halfD: (z[1] - z[0]) / 2 }
    hokkyoku.add(c)
    colliders.push(c)
  }
}

// --- 建物の当たり判定 ---------------------------------------
// 建物ローカルの XZ 矩形（footprint）＋余白の内側に sabちゃんの中心が入ったら、
// 一番浅い辺の外へ押し戻す。建物は静的なので逆行列は起動時に一度だけ計算する
// footprint に radius があれば矩形ではなく円（ローカル XZ の原点が中心）にして、中心から外へ押し戻す（丸い台座など）
// footprint に poly（ローカル XZ の [x, z] の並び）があれば多角形にして、いちばん近い辺から余白の外へ押し戻す（岩のドームなど。radius より先に見る）
// 矩形は建物の上下へ無限に伸びた柱なので、そのままだと星の中心を抜けた反対側にも判定が出る。建物と同じ半球にいるときだけ見る
const COLLIDER_MARGIN = 0.5   // 壁からの余白 (m)
const SAB_BODY_R      = 4.3 * SAB_SCALE   // sabちゃんの耳端までの半径 (m)
const _colliderData = colliders.map(obj => {
  obj.updateWorldMatrix(true, false)
  const { halfW, halfD, radius, poly } = obj.userData.footprint
  // 判定は建物ローカル座標で行うので、拡大した建物では余白 (m) をスケールで割る（X と Z で倍率が違う建物もある）
  const scale = obj.getWorldScale(new THREE.Vector3())
  const pad = COLLIDER_MARGIN + SAB_BODY_R
  return {
    mat: obj.matrixWorld.clone(), inv: obj.matrixWorld.clone().invert(), hx: halfW + pad / scale.x, hz: halfD + pad / scale.z,
    r: radius && !poly ? radius + pad / scale.x : 0,   // 円の判定の半径（ローカル。円は X と Z の倍率が同じ建物だけ）
    poly: poly || null, polyPad: pad / scale.x,       // 多角形の判定（ローカル。X と Z の倍率が同じ建物だけ）と余白
    dir: new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld).normalize(),   // 建物のある方向（星の中心から）
    // 判定に使う高さ（星の中心から）: 建物の原点の高さ。山の上の建物（バベルの塔）でも、sabちゃんの立つ高さで壁の位置を測れるように
    //   陸地の高さ（R_C + LAND_LIFT）で測ると、山の上では判定の円がその高さの差のぶん外へ広がってしまう
    rad: new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld).length(),
  }
})
const _colP = new THREE.Vector3()

// _colP（建物ローカル）が多角形の中か、辺から pad より近ければ、いちばん近い辺の点から pad 外へ動かす。動かしたら true
function pushOutOfPoly(poly, pad) {
  const px = _colP.x, pz = _colP.z
  let inside = false, best = Infinity, qx = 0, qz = 0, ex = 0, ez = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i]
    if ((az > pz) !== (bz > pz) && px < ax + (pz - az) * (bx - ax) / (bz - az)) inside = !inside
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0
    const cx = ax + dx * t, cz = az + dz * t, d2 = (px - cx) ** 2 + (pz - cz) ** 2
    if (d2 < best) { best = d2; qx = cx; qz = cz; ex = dx; ez = dz }
  }
  const d = Math.sqrt(best)
  if (!inside && d >= pad) return false
  // 外へ向かう向き：外にいるときは近い点から自分へ、中にいるときは自分から近い点へ（ちょうど辺の上なら辺に直角）
  let nx = inside ? qx - px : px - qx, nz = inside ? qz - pz : pz - qz
  let nl = Math.hypot(nx, nz)
  if (nl < 1e-6) { nx = ez; nz = -ex; nl = Math.hypot(nx, nz) || 1; if ((qx * nx + qz * nz) < 0) { nx = -nx; nz = -nz } }
  _colP.x = qx + nx / nl * pad; _colP.z = qz + nz / nl * pad
  return true
}

function resolveColliders() {
  for (const c of _colliderData) {
    if (pDir.dot(c.dir) <= 0) continue   // 星の反対側の建物
    _colP.copy(pDir).multiplyScalar(c.rad).applyMatrix4(c.inv)
    if (c.poly) {
      if (pushOutOfPoly(c.poly, c.polyPad)) pDir.copy(_colP.applyMatrix4(c.mat)).normalize()
      continue
    }
    if (c.r) {
      const d = Math.hypot(_colP.x, _colP.z)
      if (d >= c.r) continue
      if (d < 1e-6) _colP.x = c.r
      else { _colP.x *= c.r / d; _colP.z *= c.r / d }
      pDir.copy(_colP.applyMatrix4(c.mat)).normalize()
      continue
    }
    const dx = c.hx - Math.abs(_colP.x)
    const dz = c.hz - Math.abs(_colP.z)
    if (dx <= 0 || dz <= 0) continue
    if (dx < dz) _colP.x = Math.sign(_colP.x || 1) * c.hx
    else         _colP.z = Math.sign(_colP.z || 1) * c.hz
    pDir.copy(_colP.applyMatrix4(c.mat)).normalize()
  }
}

// --- 建物の出入り（ドア → 室内シーン） ------------------------
// ドアに近づくと輪郭が光り、タップ（または Enter）で暗転して室内シーンに切り替え。
// 室内は建物ごとのモジュールを初回だけ読み込む
const INTERIORS = {
  tofu: () => import('./interiors/tofu.js').then(m => m.createTofuInterior()),
  sshall: () => import('./interiors/sshall.js').then(m => m.createSShallInterior()),
  babel: () => import('./interiors/babel.js').then(m => m.createBabelInterior()),
  tou: () => import('./interiors/tou.js').then(m => m.createTouInterior()),
  dome: () => import('./interiors/dome.js').then(m => m.createDomeInterior()),   // 岩のドームの洞窟（ドアは auto：近づくと自動で入る）
  // モデルルーム 10 棟（door の id は showroom-<スタイル>。src/interiors/showroom.js がスタイルの部屋を作る）
  ...Object.fromEntries(SHOWROOM_STYLES.map(st => [`showroom-${st.id}`, () => import('./interiors/showroom.js').then(m => m.createShowroomInterior(st.id))])),
}
// 室内の明るさ（建物ごとのモジュールで決めた光の強さに掛ける）。明るい壁の上でも HUD の白い字が読めるよう少し落とす
// 絵・窓の外（MeshBasicMaterial）は光を受けないので、明るさはそのまま
const INTERIOR_BRIGHTNESS = 0.8
async function loadInterior(id) {
  const def = await INTERIORS[id]()
  def.scene.traverse(o => { if (o.isLight) o.intensity *= INTERIOR_BRIGHTNESS })
  return def
}
const DOOR_REACH       = 3.5   // ドアからこの距離 (m) 以内で輪郭が光り、出入りできる
const DOOR_EXIT_DIST   = 8.5   // 外に出たときのドアからの距離 (m)
const INTERIOR_SPEED   = 2     // 室内の移動速度 (m/s)
const INTERIOR_CAM_DIST = 6    // 室内のカメラ距離 (m)
const INTERIOR_BODY_R  = 0.6   // 室内の当たり判定半径 (m)（狭い扉を通れるよう耳より少し小さめ）
const INTERIOR_LIFT    = 0.5   // 室内で sabちゃんを床から浮かせる高さ (m)（床にめり込んで見えないように）
const INTERIOR_SIT_DROP = INTERIOR_LIFT - (SAB_HOVER - BENCH_SIT_DROP)   // 室内のベンチに座ったとき低くする量（座面からの浮きが屋外と同じ 0.1m になるように）
const SAB_HEIGHT       = 8.35 * SAB_SCALE
const FP_EYE_H         = 1.5   // 主観モードの目の高さ (m)（屋外は地面から）
// 主観モードで、移動速度がアンダンテのときに歩いている間、足取り（0.6 秒ごと）に合わせて、FP_BOB_TIME 秒かけてなめらかに目の高さを下げて戻す（settings.js の walkBump。いちばん下がるのは減速のいちばん遅い時）。幅は目の高さの FP_BOB（3% で 0.045m）
//   歩き出し・止まりで急に動かないよう、歩いている度合いを FP_BOB_TAU 秒でなめらかにする。屋外・室内とも
const FP_BOB     = 0.03
const FP_BOB_TAU = 0.15   // (s)
const FP_BOB_TIME = 0.4   // (s)
let fpBobK = 0
function fpBob(moveIn, dt) {
  fpBobK += ((isAndante() ? Math.min(1, moveIn) : 0) - fpBobK) * (1 - Math.exp(-dt / FP_BOB_TAU))
  return -FP_EYE_H * FP_BOB * fpBobK * walkBump(performance.now() / 1000, FP_BOB_TIME)
}
const FP_PITCH_MAX     = 1.2   // 主観モードの見上げ・見下ろし上限 (rad)
const GYRO_STILL       = 0.05  // ジャイロの回る速さがこれ (rad/s) 以下なら止まっているとみなす（手ぶれで絵への吸い付きが外れないように）

// 外のドア（colliders のうち userData.door、またはいくつもあるときは userData.doors を持つもの）。位置は球面上の方向で持つ
// reach: このドアだけ出入りできる距離を変えるとき (m)。なければ DOOR_REACH
// name: 同じ建物にドアがいくつもあるときの名前（室内の出口の名前と同じ。その出口から出ると、このドアの前に出る）
// auto: タップしなくても、近づいたら自動で入る（岩のドームのくぼみ）
// zone: 近づく距離（reach）の代わりに、この四角（owner のローカル XZ の { minX, maxX, minZ, maxZ }）に入ったら出入りできる
const _doors = colliders.flatMap(o => (o.userData.doors ?? (o.userData.door ? [o.userData.door] : []))
  .map(d => ({ ...d, owner: o }))).map(d => {
  const { id, name, mesh, local, outward, owner, reach, auto, zone } = d
  const pos = local.clone().applyMatrix4(owner.matrixWorld)
  const out = outward.clone().transformDirection(owner.matrixWorld)
  // 出たときはカメラ（後方 8m）が建物に埋まらない距離まで離して立たせる
  return {
    id, name, mesh, reach, auto, dir: pos.clone().normalize(), spawnDir: pos.clone().addScaledVector(out, DOOR_EXIT_DIST).normalize(), out,
    zone, inv: zone ? owner.matrixWorld.clone().invert() : null, rad: pos.length(),   // zone を見るときの、owner のローカルへ戻す行列と高さ（星の中心から）
  }
})
// 近づくとドアのように輪郭が光るだけのもの（入れない。colliders のうち userData.glowSpot = { mesh, local, reach } を持つもの）
const _glowSpots = colliders.filter(o => o.userData.glowSpot).map(o => {
  o.updateWorldMatrix(true, false)
  return { ...o.userData.glowSpot, owner: o, dir: o.userData.glowSpot.local.clone().applyMatrix4(o.matrixWorld).normalize() }   // owner: glowSpot を持つもの（コイン箱・自販機の本体のタップの当たり）
})
const _interiorCache = {}
let interior = null          // 室内にいる間 { def, door }
let transitioning = false
let firstPerson = false      // 室内の主観モード（sabちゃんを隠して目線カメラ）。屋外の主観は設定の outdoorView.fp
let fpPitch = 0
let outFpPitch = 0           // 屋外の主観モードの視点ピッチ (rad)
let sabHidden = false        // 主観中で sabちゃんの体を隠しているか
const iPos = new THREE.Vector3()
const iFwd = new THREE.Vector3(0, 0, 1)
const _iUp = new THREE.Vector3(0, 1, 0)

const fadeEl  = document.getElementById('fade')
const fadeTo  = (v) => new Promise(r => { fadeEl.style.opacity = v; setTimeout(r, 350) })

// ローディング表示（index.html の #loading。ドット絵のパラパラ漫画）
// ページを開いたときは HTML の時点で出ていて、最初のフレームを描いたら薄くして消す。建物に入るときは showLoading で出し直す
// loadingHold のあいだは描いても消さない（建物の中の絵を描けるようになるまで、外の絵を描いているので）
const loadingEl = document.getElementById('loading')
let loadingShown = true
let loadingHold = false
let firstFrameMarked = false
function showLoading() {
  loadingShown = true
  loadingEl.classList.remove('done')
  const frames = loadingEl.querySelector('.ld-frames')   // コマ送りを 1 コマ目からやり直す
  frames.style.animation = 'none'
  void frames.offsetWidth
  frames.style.animation = ''
}
function hideLoading() {
  loadingShown = false
  loadingEl.classList.add('done')
  if (!firstFrameMarked) {
    firstFrameMarked = true
    performance.mark('first-frame')   // 描き始めるまでの時間を測るとき用（performance.getEntriesByName('first-frame')）
    moveGuide.arm()   // 移動方法の案内を出す（どこかを触るまで。moveGuide.js）
  }
}

const _zoneP = new THREE.Vector3()
function nearDoor() {
  for (const d of _doors) {
    if (d.zone) {   // 四角の範囲（ドアと同じ半球にいるときだけ）
      if (pDir.dot(d.dir) <= 0) continue
      _zoneP.copy(pDir).multiplyScalar(d.rad).applyMatrix4(d.inv)
      const { minX, maxX, minZ, maxZ } = d.zone
      if (_zoneP.x >= minX && _zoneP.x <= maxX && _zoneP.z >= minZ && _zoneP.z <= maxZ) return d
      continue
    }
    if (R_C * pDir.angleTo(d.dir) < (d.reach ?? DOOR_REACH)) return d   // reach: ドアごとの距離（奥まったドア）
  }
  return null
}

// 俯瞰ボタンのアイコン: 屋外は 俯瞰⇄sabちゃん、室内は 主観⇄後ろからの視点 の切り替え
// obeye = 外から見る目（俯瞰へ）、subeye = sabちゃんの目（主観へ）、insab = sabちゃん入りの視点へ
function updateTabBtn() {
  setOvZoom(false)   // 視点が変わったらズームは解く（枠の出し入れもここで）
  showSettingsFor({ overview: !interior && overviewMode, interior: !!interior })   // 操作設定は今の場面の視点だけ出す
  updateSabHidden()
  const tabBtn = document.getElementById('tab-btn')
  if (!tabBtn) return
  const toSubjective = interior ? !firstPerson : overviewMode
  tabBtn.classList.toggle('overview', toSubjective)
  tabBtn.classList.toggle('insab', !!interior && firstPerson)
  updateTabBtnLabel()
}
// 俯瞰ボタンの読み上げ名（言語が変わったときにも呼ぶ）
function updateTabBtnLabel() {
  const tabBtn = document.getElementById('tab-btn')
  tabBtn?.setAttribute('aria-label', t(interior
    ? (firstPerson ? 'tabInBack' : 'tabInFp')
    : (overviewMode ? 'tabBackToFp' : 'tabOverview')))
}

// 主観モード中は sabちゃんの体を隠す（ライトの光源は頭に付いたまま照らし続ける）
// 室内は firstPerson、屋外は設定の outdoorView.fp（俯瞰中は見せる）。視点が変わるたびに updateTabBtn から呼ばれる
function updateSabHidden() {
  const hide = interior ? firstPerson : outdoorView.fp && !overviewMode
  if (hide === sabHidden) return
  sabHidden = hide
  outFpPitch = 0
  document.getElementById('fp-frame')?.classList.toggle('show', hide)   // 主観のときだけ上下に黒へ溶けるフレームを出す
  showAvatar()
}
function setFirstPerson(on) {
  firstPerson = on
  fpPitch = 0
  if (on) showOccluders()
  updateTabBtn()
}

async function enterInterior(door) {
  transitioning = true
  loadingHold = true
  showLoading()
  await fadeTo(1)
  try {
    const def = _interiorCache[door.id] ??= await loadInterior(door.id)
    // 中のシェーダーを先にまとめて非同期でコンパイルする（最初の描画で同期でコンパイルすると、そのあいだローディングのコマ送りも止まる）
    def.scene.add(sabchan.group)
    await renderer.compileAsync(def.scene, camera).catch(() => {})
    overviewMode = false   // JUMP で俯瞰中から来たとき
    const spawn = def.spawnFor?.(door.name) ?? def.spawn   // 入り口がいくつもある建物は、入ったドアの内側
    iPos.set(spawn.x, 0, spawn.z)
    iFwd.copy(spawn.fwd)
    pitch = 0
    interior = { def, door }
    applySabLightLevel()
    updateTabBtn()
    updateJumpList()
  } finally {
    loadingHold = false   // 次に描いた（中の）フレームでローディングを消す
    await fadeTo(0)
    transitioning = false
  }
}

// exitName: くぐった室内の出口の名前（atExit が名前を返す建物）。その名前の外のドアの前に出る。なければ入ったドアの前
async function exitInterior(exitName) {
  transitioning = true
  await fadeTo(1)
  const door = (typeof exitName === 'string' && _doors.find(d => d.id === interior.door.id && d.name === exitName)) || interior.door
  picFocus = picMove = null
  updatePicArrows(null)
  showOccluders()
  scene.add(sabchan.group)
  interior.def.onExit?.()
  interior = null
  applySabLightLevel()
  setFirstPerson(false)
  updateJumpList()
  // ドアの外側に、ドアから離れる向きで立たせる
  pDir.copy(door.spawnDir)
  pFwd.copy(door.out).addScaledVector(pDir, -door.out.dot(pDir)).normalize()
  pitch = 0
  await fadeTo(0)
  transitioning = false
}

function useDoor() {
  if (transitioning || overviewMode) return
  if (interior) { const ex = interior.def.atExit(iPos); if (ex) exitInterior(ex) }
  else { const d = nearDoor(); if (d) enterInterior(d) }
}

// --- JUMP: HUD 右上の一覧から施設内へワープ -------------------
// 行き先は外のドアの id。施設が増えたらここに足す
// 一覧の一番下はいつも CREDIT（ツリーハウスの扉と同じドット絵のページ＝作者表記を開く）。項目は addJumpItem で CREDIT の上に足す
// 室内にいる間は、一番上に EXIT（外へ。出口まで歩かなくても出られる）を出し、今いる施設の行は隠す（updateJumpList）
// label は室内にいる間の HUD の施設名にも使う
const JUMP_SPOTS = [
  { id: 'tofu', label: 'TOFU-HOUSE' },
  { id: 'sshall', label: 'SS-HALL' },
  { id: 'babel', label: 'BABEL' },
  { id: 'tou', label: 'TOU' },
]
const jumpEl     = document.getElementById('jump')
const jumpBtn    = document.getElementById('jump-btn')
const jumpListEl = document.getElementById('jump-list')
function setJumpOpen(open) {
  jumpEl.classList.toggle('open', open)
  jumpBtn.setAttribute('aria-expanded', open)
}
function createJumpButton(label, onClick) {
  const item = document.createElement('button')
  item.textContent = label
  item.addEventListener('click', () => {
    setJumpOpen(false)
    onClick()
  })
  return item
}
const jumpCreditBtn = createJumpButton('CREDIT', () => openPixelScene(TREEHOUSE_PIXEL_LAYERS, { text: TREEHOUSE_PIXEL_TEXT }))
jumpListEl.append(jumpCreditBtn)
function addJumpItem(label, onClick) {
  jumpListEl.insertBefore(createJumpButton(label, onClick), jumpCreditBtn)
}
const jumpSpotBtns = {}   // 施設 id → 一覧の行
for (const { id, label } of JUMP_SPOTS) {
  const door = _doors.find(d => d.id === id)
  if (!door) continue
  addJumpItem(label, () => { if (!transitioning) enterInterior(door) })
  jumpSpotBtns[id] = jumpCreditBtn.previousSibling
}
const jumpExitBtn = createJumpButton('EXIT', () => { if (interior && !transitioning) exitInterior() })
jumpListEl.prepend(jumpExitBtn)
// 室内に入った・出たときに呼ぶ
function updateJumpList() {
  jumpExitBtn.hidden = !interior
  for (const id in jumpSpotBtns) jumpSpotBtns[id].hidden = interior?.door.id === id
}
updateJumpList()
// モデルルームは表札に合わせて「fitting room イ」〜「fitting room ヌ」
const SHOWROOM_LABELS = Object.fromEntries(SHOWROOM_STYLES.map((st, i) => [`showroom-${st.id}`, `fitting room ${SHOWROOM_NAMES[i]}`]))
const facilityName = id => JUMP_SPOTS.find(s => s.id === id)?.label ?? SHOWROOM_LABELS[id] ?? id.toUpperCase()
jumpBtn.addEventListener('click', () => setJumpOpen(!jumpEl.classList.contains('open')))
document.addEventListener('pointerdown', e => { if (!jumpEl.contains(e.target)) setJumpOpen(false) })

// 今くぐれるドアの扉メッシュ（なければ null）
function activeDoorMesh() {
  if (transitioning || overviewMode) return null
  if (interior) {
    const ex = interior.def.atExit(iPos)   // 出口がいくつもある建物は出口の名前を返す（exitDoors にその名前の扉）
    return ex ? (interior.def.exitDoors?.[ex] ?? interior.def.exitDoor) : null
  }
  return nearDoor()?.mesh ?? null
}

// 屋外で近くにある「光るだけのもの」（なければ null）。onTap があれば光っている間タップできる
// 届くものがいくつかあるとき（コイン箱と花の台など）は、いちばん近いものにする。enabled が false のものは光らない
function nearGlowSpot() {
  if (transitioning || overviewMode || interior) return null
  let best = null, bestD = Infinity
  for (const g of _glowSpots) {
    if (g.enabled && !g.enabled()) continue
    const d = R_C * pDir.angleTo(g.dir)
    if (d < g.reach && d < bestD) { best = g; bestD = d }
  }
  return best
}
const nearGlowSpotMesh = () => nearGlowSpot()?.mesh ?? null

// くぐれるドアと、近くの光るだけのものの輪郭を光らせる
let _glowingDoor = null
function updateDoorGlow(now) {
  const door = activeDoorMesh() ?? nearGlowSpotMesh()
  if (_glowingDoor && _glowingDoor !== door) setDoorGlow(_glowingDoor, false)
  if (door) setDoorGlow(door, true, now / 1000)
  _glowingDoor = door
}

// --- プレイヤー状態 -----------------------------------------
// pDir: 足元から頭方向（球面上の法線）
// pFwd: 進行方向
let pDir  = new THREE.Vector3(0, 1, 0)
let pFwd  = new THREE.Vector3(1, 0, 0)
let pitch = 0                          // 視点ピッチ (rad)
// pitch をクランプする範囲を camAngle が実際に動く範囲と一致させる
// → デッドゾーン（押しても画面が動かない区間）をなくす
const PITCH_MAX =  Math.PI * 0.45 - CAM_BASE_ANGLE   //  ≈ +1.064 rad
const PITCH_MIN = 0.05            - CAM_BASE_ANGLE   //  ≈ -0.300 rad
// 視線がちょうど水平になる pitch（≈ -0.059 rad）。撮影モードのランダムなピッチはこれより見上げ側から選ぶ
// 注視点（sabちゃんの胴体）を見る俯角 = CAM_LIFT になる camAngle を解く。PITCH_MIN では視線は約 14° 上を向く
const PITCH_LEVEL = CAM_LIFT - Math.asin(SAB_FOOT_OFFSET * 0.4 * Math.cos(CAM_LIFT) / CAM_DIST) - CAM_BASE_ANGLE

// --- 俯瞰モード ---------------------------------------------
let overviewMode = false
const OVERVIEW_DIST = (R_C + LAND_LIFT) * 2.5  // 惑星全体が収まる距離

// 俯瞰カメラの水平回転・垂直回転（ラジアン）
let ovYaw   = 0
let ovPitch = Math.PI * 0.25   // 初期は斜め上から
let ovEnterYaw = 0, ovEnterPitch = 0   // 俯瞰に入ったときの値（回さずに戻ったら立ち位置を変えない）

// ズーム（1 段階）: 俯瞰と屋外の主観で、画面の真ん中に [ ] の枠を出し、枠の中をタップすると枠の大きさまで寄る。もう一度タップで元に戻る
// 枠は画面の縦横それぞれ 1/OV_ZOOM の大きさ（index.html の #ov-frame と合わせる）
const OV_ZOOM = 2.5
const OV_ZOOM_SPD = 8      // 寄る・離れる速さ（大きいほど速い）
let ovZoomOn = false
const ovFrameEl = document.getElementById('ov-frame')
const zoomable = () => !interior && (overviewMode || outdoorView.fp)   // ズームできる視点か
function setOvZoom(on) {
  ovZoomOn = on
  ovFrameEl.classList.toggle('show', zoomable() && !on)
  document.body.classList.toggle('zoomed', on)   // ズーム中は HUD を隠す（index.html）
}
{
  // タップ（ほとんど動かさずに短く押して離す）だけを拾う。ドラッグやジョイスティックでは反応しない
  let downX = 0, downY = 0, downT = 0
  canvas.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; downT = performance.now() })
  canvas.addEventListener('pointerup', e => {
    if (!zoomable() || transitioning || tapUsed || viewCut) return
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10 || performance.now() - downT > 400) return
    if (ovZoomOn) { setOvZoom(false); return }
    const r = ovFrameEl.getBoundingClientRect()
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) setOvZoom(true)
  })
}

// --- 視点切り替えのカット ----------------------------------
// 切り替えの前に 0.5 秒だけ、主観→俯瞰はカメラがシュッと真上へ上がり、俯瞰→主観は画面の真ん中へ 1.5 倍に寄る。最後の 0.2 秒で黒へ溶け、終わったところで切り替えて 0.1 秒で黒から明るくする
const VIEW_CUT_TIME = 0.5
const VIEW_CUT_RISE = 60     // 上がる距離 (m)
const VIEW_CUT_ZOOM = 1.5    // 寄る倍率（今の倍率に掛ける）
const VIEW_CUT_FADE = 0.2    // 切り替わる直前に黒へ溶ける時間 (s)
const VIEW_CUT_FADE_OUT = 0.1   // 切り替えたあと黒から明るくなる時間 (s)
let viewCut = null           // { toOverview, t, z0 }

// --- 地面をつかんで進むスワイプ（swipeWalk.js） ---------------------
// スマホで画面の左右 1/3 を上から下へなでると前へ進む（下から上なら下がる）。外で後ろからの視点のときだけ
// 左右 1/3 のタップは、離したときに動いていなければふつうのタップ（handleTap）にする
const swipeWalk = createSwipeWalk({
  canvas, camera,
  enabled: () => !interior && !overviewMode && !outdoorView.fp && !transitioning && !viewCut,
  getFrame: () => ({ fwd: pFwd, groundR: groundAt(pDir) }),
  getTopY: () => document.getElementById('jump-btn').getBoundingClientRect().bottom,
  onTap: e => handleTap(e),
  maxGlide: () => SPEED * moveSpeed.k * 1.5,
  holdSpeed: () => SPEED * moveSpeed.k,   // ふつうに歩く速さ
})
// 移動方法の案内（moveGuide.js）: スマホでページを開いたとき、どこかを触るまで出す
const moveGuide = createMoveGuide({ swipeUsable: () => !interior && !overviewMode && !outdoorView.fp })
let viewFadeOutT = null      // 切り替えてからの時間 (s)。黒から明るくなっている間だけ数える
const viewCutEase = () => { const k = Math.min(viewCut.t / VIEW_CUT_TIME, 1); return k * k }   // だんだん速く

// 俯瞰 ⇄ 屋外の視点の切り替え（Tab。カットが終わったところで呼ぶ）
function toggleOverview() {
  overviewMode = !overviewMode
  updateTabBtn()

  if (overviewMode) {
    lookDownOnSab()
  } else if (ovYaw !== ovEnterYaw || ovPitch !== ovEnterPitch) {
    // 🔴 が指していた地表点（カメラ→原点方向のレイ）を新しい立ち位置にする
    const rayDir = camera.position.clone().negate().normalize()
    raycaster.set(camera.position.clone(), rayDir)
    const hits = raycaster.intersectObjects(terrainMeshes, false)
    if (hits.length > 0) {
      pDir = hits[0].point.clone().normalize()
      // pFwd を新しい pDir に直交する成分に投影して更新
      pFwd.addScaledVector(pDir, -pFwd.dot(pDir))
      if (pFwd.lengthSq() < 1e-6) {
        // pFwd と pDir がほぼ平行な場合は別軸から作り直す
        const alt = Math.abs(pDir.x) < 0.9
          ? new THREE.Vector3(1, 0, 0)
          : new THREE.Vector3(0, 1, 0)
        pFwd = alt.addScaledVector(pDir, -alt.dot(pDir))
      }
      pFwd.normalize()
      pitch = 0
    }
  }
}

// --- 入力 ---------------------------------------------------
const keys = {}

window.addEventListener('keydown', e => {
  if (isFlowerCutOpen() || isPixelSceneOpen() || isBoardNotesOpen()) return   // 花の切り抜き・ドット絵・板の書き込みのページを開いている間はゲームの操作をしない
  if (e.code === 'Enter' && !e.repeat) {
    if (viewCut || viewFadeOutT !== null) { e.preventDefault(); return }   // 視点切り替えのカット中（明るくなりきるまで）は出入りしない
    // くぐれるドアがあれば出入り、なければ近くで光っているものを使う（キャンバス・ツリーハウスの扉は開く、コイン箱は 1 枚入れる）
    const g = activeDoorMesh() ? null : nearGlowSpot()
    if (g?.onTap) openGlowSpot(g)
    else if (g?.coinbox || g?.jihanki || g?.factory) dropCoinAt(g)
    else if (!activeDoorMesh() && giveKanNearest()) { /* 缶をあげた */ }
    else useDoor()
    e.preventDefault()
    return
  }
  if (e.code === 'Tab' && (interior || transitioning)) {
    if (interior && !transitioning) setFirstPerson(!firstPerson)
    e.preventDefault()
    return
  }
  if (e.code === 'Tab') {
    // すぐには切り替えず、0.5 秒のカット（主観→俯瞰はカメラがシュッと上へ、俯瞰→主観は真ん中へ寄る）を挟む
    if (!viewCut) {
      viewCut = { toOverview: !overviewMode, t: 0, z0: camera.zoom }
      viewFadeOutT = null
      ovFrameEl.classList.remove('show')
      fadeEl.style.transition = 'none'   // 暗転（#fade）はカット中だけ毎フレーム直接濃くする
    }
    e.preventDefault()
    return
  }
  if (e.code === 'KeyL' && !e.repeat) { if (sorenOn) soren.toggleLie(); else toggleSabLight() }   // Soren のときは寝そべる・起きる（ライトは頭のタップで）
  if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && interior && firstPerson) {
    if (!e.repeat) stepPicture(e.code === 'ArrowLeft' ? -1 : 1)
    e.preventDefault()
    return
  }
  keys[e.code] = true
  e.preventDefault()
})
window.addEventListener('keyup', e => { keys[e.code] = false })

initJoysticks()

// --- HUD ----------------------------------------------------
initFullscreenButton(document.getElementById('fs-btn'))
sfx.initSoundButton(document.getElementById('sound-btn'))
initHelp(document.getElementById('help-btn'), document.getElementById('help'))
initSettings(document.getElementById('settings-btn'), document.getElementById('settings'), {
  onOutdoorView: updateTabBtn,
  indoorFp: () => firstPerson,
  onIndoorView: fp => { if (interior && !transitioning) setFirstPerson(fp) },   // 俯瞰ボタン（Tab）と同じ切り替え
})
onLangChange(updateTabBtnLabel)
updateTabBtn()   // 前回の設定が屋外の主観なら、始めから sabちゃんを隠す
// 訪問者数（開発サーバー・撮影モードでは数えない）
initVisitCounter(document.getElementById('visit-count'), document.getElementById('visit-num'), { countable: !import.meta.env.DEV && !shotMode })
const compassEl = document.getElementById('compass')
const { drawCompass }       = createCompass(compassEl)
const { drawVethIndicator } = createVethIndicator(document.getElementById('veth-ind'))
const areaEl   = document.getElementById('area-code')
const latlonEl = document.getElementById('latlon')

// --- 起動演出: コイン ---------------------------------------
// 開いた直後、sabちゃんの周り半径5mにコインが散らばり、吸い寄せられて消える
// 保有コイン数: HUD の lat/lon の右に表示し、拾うたびに数字が跳ねる
const coinBoxEl = document.getElementById('coin-box')
const _hudDir = new THREE.Vector3()
const coinNumEl = document.getElementById('coin-num')
// 持っている枚数は localStorage に残し、次に開いたときもそこから数える（撮影モードでは読まず、残さない）
const COIN_KEY = 'coccolith.coins'
let coinCount = 0
if (!shotMode) {
  try { coinCount = Math.max(0, Math.floor(Number(localStorage.getItem(COIN_KEY)) || 0)) } catch { /* 読めなければ 0 から */ }
}
coinNumEl.textContent = coinCount
function setCoinCount(n) {
  coinCount = n
  coinNumEl.textContent = coinCount
  if (!shotMode) try { localStorage.setItem(COIN_KEY, String(coinCount)) } catch { /* 残せなくても今回は数える */ }
  coinNumEl.classList.add('bump')
  setTimeout(() => coinNumEl.classList.remove('bump'), 120)
}
const collectCoin = () => { setCoinCount(coinCount + 1); sfx.coinToSlot() }   // 拾ったときも投入口と同じチャリンッ
// URL で立ち位置の指定があればそこから始める（撮影モードではランダムな地点）
scene.updateMatrixWorld(true)   // 地表レイキャスト用に初回描画前のワールド行列を確定
// 地面が満潮の海面より低ければ海中。撮影モードではそういう地点を避ける
const isUnderwater = dir => groundAt(dir) < R_OCEAN + TIDE_SHIFT
{
  const p = applyStartPose(pDir, pFwd, PITCH_MIN, PITCH_MAX, PITCH_LEVEL, isUnderwater)
  if (p !== null) pitch = p
  if (startWithLight(pDir)) toggleSabLight()
}
const coinIntro = createCoinIntro({ scene, renderer, getGround: groundAt, onCollect: collectCoin })
coinIntro.start(pDir, pFwd)
// スポーン地点（北極）の正面、経度 -180° の線上に lat 86〜64 で 7 枚を等間隔に並べる
{
  const LINE_LAT0 = 86, LINE_LAT1 = 64, LINE_LON = -180, LINE_COUNT = 7
  coinIntro.placeLine(Array.from({ length: LINE_COUNT }, (_, i) => {
    const lat = LINE_LAT0 + (LINE_LAT1 - LINE_LAT0) * i / (LINE_COUNT - 1)
    const phi = (90 - lat) * Math.PI / 180, theta = (LINE_LON + 180) * Math.PI / 180
    return new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
  }))
}
// 自販機（coccolith.js の jihankis）：投入口にコインを入れると、コインが回り終えたところで暗転し、真っ暗の間に取り出し口へ缶を 1 本出す
//   缶が出ている自販機は光らず、もう入れられない（ページを開き直すと戻る）
const jihankiTargets = jihankis.map(j => ({
  objects: () => [...j.userData.slotMeshes, j.userData.bodyHit],   // 投入口でなくても本体のどこかに当たれば入れられる（コインは投入口へ入る）
  enabled: () => !j.userData.kanOut && !transitioning && !overviewMode && !interior,
  accepts: () => true,
  slot: j.userData.slot,
  drop: () => {
    setCoinCount(coinCount - 1)
    j.userData.kanOut = true
    sfx.coinToSlot()
    setTimeout(() => fadeCut(() => { j.userData.dispenseKan(); sfx.kanDrop() }), COIN_INSERT_TIME * 1000)
  },
}))
for (const g of _glowSpots) if (g.jihanki) g.enabled = () => !g.jihanki.userData.kanOut
// 取り出し口に出た缶：光っている缶を選ぶ（タップ・Enter）と sabちゃんが持つ。缶を取ると、その自販機にまたコインを入れられる
//   取れる範囲は、コインを入れられる範囲（自販機の前の真ん中から 5m。coccolith.js の glowSpot）と同じにする
for (const j of jihankis) {
  const hit = j.userData.trayHit
  const coinSpot = _glowSpots.find(g => g.jihanki === j)
  _glowSpots.push({
    mesh: hit, hitMesh: j.userData.bodyHit,   // 光るのは取り出し口、タップの当たりは本体全体（缶に当てなくてよい）
    dir: coinSpot.dir, reach: coinSpot.reach,
    enabled: () => j.userData.hasKan(),
    onTap: () => {
      const k = j.userData.takeKan()
      if (!k) return
      j.userData.kanOut = false
      holdKan(k)
      sfx.kanTake()
    },
  })
}

// スポーン地点の工場（hokkyoku）の裏の投入口：近づくと口が点滅し、FACTORY_PRICE 枚まとめて入れられる（タップ・Enter・HUD のコインのドラッグ）
//   入れるとコインが回り終えたところで暗転し、真っ暗の間に煙突の煙を緑・青・オレンジにして、屋外（俯瞰でない）で紙吹雪が降るようにする
//   開き直すと元に戻る（入れる前の白い煙・紙吹雪なし）。入れたあとは口は光らない
//   持っている枚数が足りないときも口は点滅するが、入れられない
const FACTORY_PRICE = 100
const FACTORY_REACH = 4   // 裏の面の 3m 外の点から、この距離 (m) まで近づくと点滅する
let factoryParty = false, factoryPaying = false
const factoryBack = hokkyoku.userData.back
hokkyoku.updateWorldMatrix(true, false)
_glowSpots.push({
  mesh: factoryBack.slotMesh, owner: factoryBack.box, factory: true, reach: FACTORY_REACH,
  dir: factoryBack.backPoint.clone().applyMatrix4(hokkyoku.matrixWorld).normalize(),
  enabled: () => !factoryParty && !factoryPaying,
})
const factoryTarget = {
  objects: () => [factoryBack.sign],
  enabled: () => !factoryParty && !factoryPaying && coinCount >= FACTORY_PRICE && !transitioning && !overviewMode && !interior,
  accepts: () => true,
  slot: factoryBack.slotAnchor,
  drop: () => {
    factoryPaying = true
    setCoinCount(coinCount - FACTORY_PRICE)
    sfx.coinToSlot()
    setTimeout(() => fadeCut(() => setFactoryParty()), COIN_INSERT_TIME * 1000)
  },
}
function setFactoryParty() {
  factoryParty = true
  factoryPaying = false
  hokkyoku.userData.setSmokeColorful(true)
}

// HUD のコイン数をつかんでコイン箱・自販機の投入口か板の紙へドラッグすると、1 枚入れられる（coinDrop.js）
const coinDrop = createCoinDrop({
  boxEl: coinBoxEl, scene, camera, renderer, slot: coinSlot,
  getCount: () => coinCount,
  onDrop: () => { setCoinCount(coinCount - 1); sfx.coinToSlot(); coinboxUsed = true; setTimeout(() => fadeCut(() => flowerStand.place()), COIN_INSERT_TIME * 1000) },
  enabled: () => !coinboxUsed && !transitioning && !overviewMode && !interior,
  // 板の紙にも入れられる（入れるとその書き込みの順位が 1 つ上がる。boardNotes.js）
  targets: [noteCoinTarget({
    enabled: () => !transitioning && !overviewMode && !interior,
    spend: () => setCoinCount(coinCount - 1),
    refund: () => setCoinCount(coinCount + 1),
  }), ...jihankiTargets, factoryTarget],
})
// コイン箱は 1 枚入れたらおしまい（光らず、もう入れられない。ページを開き直すと戻る）
let coinboxUsed = false
_glowSpots.find(g => g.coinbox).enabled = () => !coinboxUsed

// --- クローゼット（coccolith.js）でアバターを入れ替える ---------------------
// 光っているクローゼットを選ぶ（タップ・Enter）と、扉が開き（CLOSET_DOOR_TIME 秒）、開ききったところで暗転する。
// 真っ暗の間に sabちゃん ⇄ Soren を入れ替え（選んだものは保存して次も使う）、扉を閉じてから明るくする。入れ替えている間は光らない
const CLOSET_DOOR_TIME = 0.9   // 扉が開ききるまで (s)。closet.js の DOOR_TIME と同じ
const closets = _glowSpots.filter(g => g.closet).map(g => g.closet)   // 毎フレーム扉を動かす（animate）
// 鏡の映り込み：近づくと CLOSET_MIRROR_FAR〜CLOSET_MIRROR_NEAR (m) の間で水色の板から鏡へだんだん映る（明転）。遠いときは映り込みを描かない（軽くする）
//   距離はクローゼットの正面の真ん中から（光る範囲と同じ測り方）。濃さのいちばん上は closet.js の CLOSET_REFLECT
const CLOSET_MIRROR_FAR = 10, CLOSET_MIRROR_NEAR = 3
const closetMirrors = _glowSpots.filter(g => g.closet?.userData.mirror).map(g => {
  const mirror = g.closet.userData.mirror, uK = mirror.material.uniforms.reflectK
  return { mirror, uK, full: uK.value, dir: g.dir }
})
// 映り込み用のシェーダー（precompileClosetMirror）は、CLOSET_MIRROR_PREPARE (m) まで近づいたら裏で作り始める。できるまでは水色の板のまま、できたら CLOSET_MIRROR_FADE 秒で映り始める
const CLOSET_MIRROR_PREPARE = 80, CLOSET_MIRROR_FADE = 0.5
let mirrorState = 'none', mirrorFade = 0   // 'none' → 'preparing' → 'ready'
function updateClosetMirrors(dt) {
  if (mirrorState === 'ready') mirrorFade = Math.min(1, mirrorFade + dt / CLOSET_MIRROR_FADE)
  for (const m of closetMirrors) {
    const d = R_C * pDir.angleTo(m.dir)
    if (mirrorState === 'none' && !interior && !overviewMode && d < CLOSET_MIRROR_PREPARE) {
      mirrorState = 'preparing'
      precompileClosetMirror().then(() => { mirrorState = 'ready' })
    }
    const k = interior ? 0 : mirrorFade * THREE.MathUtils.clamp((CLOSET_MIRROR_FAR - d) / (CLOSET_MIRROR_FAR - CLOSET_MIRROR_NEAR), 0, 1)
    m.mirror.visible = k > 0
    m.uK.value = m.full * k * k * (3 - 2 * k)   // なめらかに
  }
}
for (const g of _glowSpots) {
  if (!g.closet) continue
  let busy = false
  g.enabled = () => !busy
  g.onTap = () => {
    busy = true
    const u = g.closet.userData
    u.setOpen(0, 0)
    u.toggle()   // 両方の扉を開ける
    setTimeout(() => fadeCut(async () => {
      avatar.id = avatar.id === 'soren' ? 'sab' : 'soren'
      saveAvatar()
      await setAvatar()
      u.setOpen(0, 0)   // 閉じた扉に戻す（toggle で決めた行き先もそろえる）
      busy = false
    }), CLOSET_DOOR_TIME * 1000)
  }
}

// --- 階段の前の台の花 ------------------------------------------
// コイン箱にコインを入れると、コインが回り終えたところで暗転し（fadeCut）、真っ暗の間に台の上へ花壇の花を 1 本置く（coccolith.js の createFlowerStand）。花のある台は接地ラインが光る
// 光っている台を選ぶ（タップ・Enter）と、sabちゃんが台の上の花を持つ（前に持っていた花は捨てる）

// 暗転（FADE_HALF 秒で真っ暗にし、FADE_HALF 秒で明るくする）。真っ暗になったところで fn を呼ぶ（花を置く・缶を出す・アバターを入れ替える）
// fn が Promise を返したら、終わるまで真っ暗のままにする（はじめての Soren の読み込み）
// 暗転が重なったときは、あとのものは前のものが明けてから始める
const FADE_HALF = 0.3
let fadeCutChain = Promise.resolve()
function fadeCut(fn) {
  fadeCutChain = fadeCutChain.then(() => new Promise(done => {
    transitioning = true
    const half = FADE_HALF * 1000
    fadeEl.style.transition = `opacity ${half}ms`
    fadeEl.style.opacity = 1
    setTimeout(async () => {
      try { await fn() } catch (err) { console.error(err) }
      fadeEl.style.opacity = 0
      setTimeout(() => {
        fadeEl.style.transition = ''
        transitioning = false
        done()
      }, half)
    }, half)
  }))
}
// sabちゃんが持つもの。花と缶を 1 つずつ一緒に持てる（花は右、缶は左）。同じ種類を新しく持つと前のものは捨てる
// 位置は sabちゃんのローカル（+z が前、+y が上、単位は sabchan.group の拡大前。前が +z なので、後ろから見て右が -x・左が +x）
function hold(kind, obj, dispose) {
  const prev = held[kind]
  if (prev) { prev.obj.removeFromParent(); prev.dispose() }
  held[kind] = { obj, dispose }
  placeHeld(kind)
  obj.traverse(o => { if (o.isMesh) o.visible = !sabHidden })   // 主観で体を隠しているときは一緒に隠す（缶は updateHeldInView で見せる）
}
// 持つ位置と向き（size: 大きさ (m。モデルの 1 単位あたり)）。sabちゃんは体のローカル、Soren は手から測って (m)
//   花: 台の上と同じ大きさ。sabちゃんは襟（半径 3.75）の前の右に根元を付け、少し外へ傾ける
//   缶: 自販機の取り出し口から取ったもの。sabちゃんは襟の輪の左寄りのやや上に立てる（後ろからの視点でも少し見える）。位置は底面の真ん中
const KAN_HEIGHT = 0.36   // 持っている缶の高さ (m。自販機の大きさによらない)
const HOLD = {
  flower: { size: () => flowerStand.size,      sab: { pos: [-1.3, -4.4, 3.5], rot: [0.2, 0, 0.2] },  soren: { hand: '右', pos: [0, -0.06, 0.03], rot: [0.25, 0, 0.15] } },
  kan:    { size: () => KAN_HEIGHT / KAN.H,    sab: { pos: [4.4, -1.4, 1.6], rot: [0.1, 0, -0.2] },  soren: { hand: '左', pos: [0.05, -0.15, 0.13], rot: [0.05, 0, -0.1] } },
}
// 今のアバターの持つ所へ付ける
function placeHeld(kind) {
  const h = HOLD[kind], k = held[kind].obj, p = sorenOn ? h.soren : h.sab
  const parent = sorenOn ? soren.hands[p.hand] : sabchan.group
  const unit = sorenOn ? soren.scale : SAB_SCALE   // 付ける先の 1 単位が何 m か
  parent.add(k)
  k.scale.setScalar(h.size() / unit)
  k.position.fromArray(p.pos)
  if (sorenOn) k.position.divideScalar(unit)
  k.rotation.fromArray(p.rot)
  k.userData.holdPose = { position: k.position.clone(), quaternion: k.quaternion.clone(), scale: k.scale.clone() }
  k.userData.worldScale = h.size()
  k.userData.inView = false
}
flowerStand.onTake = () => {
  const f = flowerStand.take()
  if (!f) return
  hold('flower', f, () => f.children[1].geometry.dispose())
  sfx.kanTake()   // 缶を取ったときと同じコトッ
}
const holdKan = k => hold('kan', k, () => k.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (!o.material.map) o.material.dispose() } }))

// 主観で sabちゃんの体を隠しているときは、持っている缶だけ見せて、画面の左下に見切れるように置く（毎フレーム、描く直前にカメラから置き直す）
// KAN_VIEW: カメラからの距離 (m) と、缶の真ん中の位置（画面の半幅・半高さに対する割合。左下が -）、向き
const KAN_VIEW = { depth: 0.7, x: -0.78, y: -0.95, rot: [0.15, 0.35, 0.25] }
const _kvOff = new THREE.Matrix4(), _kvInv = new THREE.Matrix4(), _kvPos = new THREE.Vector3(), _kvQ = new THREE.Quaternion(), _kvS = new THREE.Vector3(), _kvE = new THREE.Euler(), _kvUp = new THREE.Vector3()
function updateHeldInView() {
  if (!held.kan) return
  const k = held.kan.obj
  if (!sabHidden) {
    if (k.userData.inView) {   // 後ろからの視点に戻ったら、手で持つ位置へ
      const p = k.userData.holdPose
      k.position.copy(p.position); k.quaternion.copy(p.quaternion); k.scale.copy(p.scale)
      k.userData.inView = false
    }
    return
  }
  if (!k.userData.inView) { k.traverse(o => { if (o.isMesh) o.visible = true }); k.userData.inView = true }
  camera.updateMatrixWorld()
  // ズームは見ない（ズームしたら画面の外へ出てよい。真ん中へ寄せない）
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * KAN_VIEW.depth, halfW = halfH * camera.aspect
  const ws = k.userData.worldScale
  _kvQ.setFromEuler(_kvE.fromArray(KAN_VIEW.rot))
  _kvUp.set(0, 1, 0).applyQuaternion(_kvQ)
  // 缶の原点は底面の真ん中なので、真ん中が狙った所に来るよう缶の軸に沿って半分下げる
  _kvPos.set(KAN_VIEW.x * halfW, KAN_VIEW.y * halfH, -KAN_VIEW.depth).addScaledVector(_kvUp, -KAN.H * ws / 2)
  _kvOff.compose(_kvPos, _kvQ, _kvS.setScalar(ws))
  k.parent.updateWorldMatrix(true, false)
  _kvInv.copy(k.parent.matrixWorld).invert().multiply(camera.matrixWorld).multiply(_kvOff)
  _kvInv.decompose(k.position, k.quaternion, k.scale)
}

// 正規化済み球面法線から緯度経度（度）を返す。lon は -180〜180
function latLonOf(dir) {
  const lat = Math.asin(Math.max(-1, Math.min(1, dir.y))) * 180 / Math.PI
  let theta = Math.atan2(dir.z, dir.x)
  if (theta < 0) theta += Math.PI * 2
  return { lat, lon: theta * 180 / Math.PI - 180 }
}

// 緯度経度からグリッドエリアコードを返す
// 緯度帯 A〜J（南→北）、経度帯 1〜10（西→東）
function getAreaCode(lat, lon) {
  const latIdx = Math.min(9, Math.floor((lat + 90) / 18))
  const lonIdx = Math.min(9, Math.floor((lon + 180) / 36))
  return String.fromCharCode(0x41 + latIdx) + (lonIdx + 1)
}

// --- リサイズ ------------------------------------------------
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight)
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
})

// --- メインループ --------------------------------------------
const TURN_SPD  = 1.5     // 旋回速度 (rad/s)
const PITCH_SPD = 1.2     // ピッチ速度 (rad/s)
const OV_SPD    = 1.2     // 俯瞰回転速度 (rad/s)
const OV_PITCH_MIN = -Math.PI * 0.49  // 南半球まで回せるよう負値に
const OV_PITCH_MAX =  Math.PI * 0.49
// 俯瞰に入るとき、sabちゃんの真上から見下ろす（HUD の座標が切り替えの前後で変わらないように）
function lookDownOnSab() {
  ovYaw   = Math.atan2(pDir.x, pDir.z)
  ovPitch = Math.max(OV_PITCH_MIN, Math.min(OV_PITCH_MAX, Math.asin(pDir.y)))
  ovEnterYaw = ovYaw
  ovEnterPitch = ovPitch
}
// URL の view=overview で俯瞰から始める
if (startInOverview) {
  overviewMode = true
  lookDownOnSab()
  updateTabBtn()
}
// ハンドル入力の立ち上がり: 入力開始時は start 倍から、time 秒かけて max 倍（トップスピード）へ
const JOY_RAMP_YAW   = { start: 0.15, time: 0.7, max: 0.6 }
const JOY_RAMP_PITCH = { start: 0.1,  time: 1.0, max: 0.4 }   // 上下は横より重く: 動き出しをゆっくり、最高速は横の約半分（0.48 rad/s。横は 0.9 rad/s）
const TARGET_FPS = 30
const FRAME_MS   = 1000 / TARGET_FPS
let prev = performance.now()
let joyYawHeld = 0, joyPitchHeld = 0  // ハンドル入力の継続時間 (s)

function joyRamp(ramp, held) {
  const t = Math.min(held / ramp.time, 1)
  return ramp.max * (ramp.start + (1 - ramp.start) * t * t * (3 - 2 * t))  // smoothstep
}

// 雲生き物アニメーション用一時変数（GC 抑制）
const _crQuat     = new THREE.Quaternion()
const _vethWorldPos = new THREE.Vector3()
const _spinQuat   = new THREE.Quaternion()
const _spinAxis   = new THREE.Vector3(0, 1, 0)

// 霧エフェクト用カラー定数
const _fogColorNormal = new THREE.Color(0x000510)
const _fogColorPolar  = new THREE.Color(0x9CB8E9)   // x+ 側（昼側）の空。毎フレーム updatePolarSky() で決め直す
// 昼側の空の色は #c7c3d6 ⇄ 青空 をゆっくり行き来する。青空は地平線 #61b0ed → 真上 #4689e0 のグラデーション（polarSky）。片方からもう片方へ移るのにかける時間は、毎回 2〜6 時間のあいだでランダム
//   今の時刻から決めるので、だれがいつ開いても同じ色になる（区切りの長さは区切りの番号から作る乱数で決める）
//   区切りの中では両端がゆっくりのカーブ（cos）で移り、区切りごとに向きが入れ替わる
//   96 時間に 1 回（POLAR_SKY_EPOCH から 96 時間ごとの時刻をまたいだ区切りの行き先）は、行き先を #b7a7c4 に差しかえる。そのあとはいつもの行き来に戻る
const POLAR_SKY_BRIGHT = 1.2   // 空が青空のとき、太陽と環境光をこの倍に（ほかの色のときは 1 倍、あいだは色に合わせて）
const _polarSkyA = { base: new THREE.Color(0xc7c3d6), top: new THREE.Color(0xc7c3d6), bright: 1 }
const _polarSkyB = { base: new THREE.Color(0x61b0ed), top: new THREE.Color(0x4689e0), bright: POLAR_SKY_BRIGHT }   // base は地平線（霧の色もこれ）、top は真上
const _polarSkyC = { base: new THREE.Color(0xb7a7c4), top: new THREE.Color(0xb7a7c4), bright: 1 }   // 96 時間に 1 回
const _fogColorPolarTop = new THREE.Color()       // 昼側の空の真上の色（_fogColorPolar の真上版）
const POLAR_SKY_EPOCH = Date.UTC(2026, 11, 1)   // 区切りを数えはじめる時刻
const POLAR_SKY_MIN_H = 2, POLAR_SKY_MAX_H = 6
const POLAR_SKY_C_EVERY = 96 * 3600000
function _setPolarSky(from, to, e) {   // from から to へ e（0〜1）だけ移った色・明るさにする
  _fogColorPolar.copy(from.base).lerp(to.base, e)
  _fogColorPolarTop.copy(from.top).lerp(to.top, e)
  const k = from.bright + (to.bright - from.bright) * e
  sun.intensity = SUN_INT * k
  ambient.intensity = AMBIENT_INT * k
}
function _polarSkyLen(k) {   // k 番目の区切りの長さ（ミリ秒）
  let h = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h = (h ^ (h >>> 16)) >>> 0
  return (POLAR_SKY_MIN_H + (POLAR_SKY_MAX_H - POLAR_SKY_MIN_H) * (h / 4294967296)) * 3600000
}
// j 番目の区切りの始まり（時刻 t1、ひとつ前の区切りの始まり t0）の色。0 番目は #c7c3d6
function _polarSkyAt(j, t0, t1) {
  if (j > 0 && Math.floor((t0 - POLAR_SKY_EPOCH) / POLAR_SKY_C_EVERY) !== Math.floor((t1 - POLAR_SKY_EPOCH) / POLAR_SKY_C_EVERY)) return _polarSkyC
  return j % 2 ? _polarSkyB : _polarSkyA
}
let _polarSkyK = 0, _polarSkyStart = POLAR_SKY_EPOCH, _polarSkyPrev = POLAR_SKY_EPOCH
// 確かめる用: URL に ?sky=a で #c7c3d6、?sky=b で青空、?sky=c で #b7a7c4、?sky=0〜1 で #c7c3d6 と青空のあいだの色に固定する（時刻では動かさない）
const _polarSkyFix = (() => {
  const s = new URLSearchParams(location.search).get('sky')
  if (s === 'a') return 0
  if (s === 'b') return 1
  if (s === 'c') return 'c'
  const v = parseFloat(s)
  return Number.isFinite(v) ? THREE.MathUtils.clamp(v, 0, 1) : null
})()
function updatePolarSky(now = Date.now()) {
  if (_polarSkyFix === 'c') { _setPolarSky(_polarSkyC, _polarSkyC, 0); return }
  if (_polarSkyFix !== null) { _setPolarSky(_polarSkyA, _polarSkyB, _polarSkyFix); return }
  while (now >= _polarSkyStart + _polarSkyLen(_polarSkyK)) { _polarSkyPrev = _polarSkyStart; _polarSkyStart += _polarSkyLen(_polarSkyK); _polarSkyK++ }
  const len = _polarSkyLen(_polarSkyK)
  const t = Math.max(0, (now - _polarSkyStart) / len)
  const e = (1 - Math.cos(Math.PI * t)) / 2
  const from = _polarSkyAt(_polarSkyK, _polarSkyPrev, _polarSkyStart)
  const to = _polarSkyAt(_polarSkyK + 1, _polarSkyStart, _polarSkyStart + len)
  _setPolarSky(from, to, e)
}
const _bgColorNormal  = new THREE.Color(0x00000a)
const _fogColorEdge   = new THREE.Color(0x453168)  // 0〜70m
const _fogColorMid    = new THREE.Color(0xca8789)  // 70〜100m
const _activeFogColor = new THREE.Color()
const _FOG_RAMP1 = Math.sin(70  / R_C)  // 70m 境界
const _FOG_RAMP2 = Math.sin(100 / R_C)  // 100m 境界
const _crPos  = new THREE.Vector3()
const _crUp   = new THREE.Vector3()
const _crFwd  = new THREE.Vector3()
const _crZ    = new THREE.Vector3()
const _crMat  = new THREE.Matrix4()
// 毎フレームの計算用（new すると GC でスマホがときどき止まる）
const _rotM       = new THREE.Matrix4()
const _sabRight   = new THREE.Vector3()
const _sabPos     = new THREE.Vector3()
const _lookTarget = new THREE.Vector3()
const _ovRayDir   = new THREE.Vector3()
const _ovN        = new THREE.Vector3()
const _ovF        = new THREE.Vector3()
const _ovR        = new THREE.Vector3()
const _hudCamPos  = new THREE.Vector3()
const _hudUp      = new THREE.Vector3()   // 俯瞰中のコンパス用: 画面の上方向
const _hudFwd     = new THREE.Vector3()   // 俯瞰中のコンパス用: 視線方向
let hudReady = false

// sabちゃんの頭の揺れ・鼻とセンサーの明滅（屋外・室内共通）
function animateSabParts(now) {
  const t = now / 1000
  if (_sabHeadGroup) {
    _sabHeadGroup.rotation.z = Math.sin(t * 0.51) * 0.06
    _sabHeadGroup.rotation.x = Math.sin(t * 0.37) * 0.12
  }
  const pulse = 1.0 + Math.sin(t * 2.8) * 0.35
  if (sabchan.nose)   sabchan.nose.scale.setScalar(pulse)
  if (sabchan.sensor) sabchan.sensor.scale.setScalar(pulse)
}

// --- 室内: 平らな床の上を移動、壁・段差は室内モジュールの判定に従う ---
const _iRight = new THREE.Vector3()
const _iSab   = new THREE.Vector3()
const _seatFront = new THREE.Vector3()
const _iCam   = new THREE.Vector3()
const _iLook  = new THREE.Vector3()
const _iDir   = new THREE.Vector3()
const _iTmp   = new THREE.Vector3()
const OCCLUDE_SAMPLES = [[0, 0], [-0.8, 0], [0.8, 0], [0, 0.9], [0, -0.4]]  // [右, 上] (m)
const _occluders = []   // カメラの視線を遮るため隠しているメッシュ
function showOccluders() {
  for (const m of _occluders) m.visible = true
  _occluders.length = 0
}
const _iRay   = new THREE.Raycaster()
const _iMat   = new THREE.Matrix4()

// 主観ビューで壁の絵の前（床のラインあたり）まで近づき、絵の方を向いていたら、向き・見上げ・左右の位置を絵の正面へ吸い付かせる
// 操作している間はその操作を優先する（回していれば向きは、動いていれば位置は寄せない）
// pictures: 室内の def.pictures（{ x, y, z = 絵の中心, n = 壁の外向きの法線 [x, z] }）
const PIC_SNAP_DIST   = 1.25   // 壁からこの距離 (m) 以内で吸い付く
const PIC_SNAP_SIDE   = 0.8    // 絵の中心から壁に沿ってこの距離 (m) 以内
const PIC_SNAP_FACING = 0.5    // 向きと壁の法線の内積がこれ以上（およそ 60° 以内）で絵の方を向いているとみなす
const PIC_SNAP_RATE   = 6      // 寄せる速さ（1/s。大きいほど早く吸い付く）
function snapToPicture(pictures, dt, turnIn, pitchIn, moving) {   // 吸い付いた絵を返す（なければ null）
  let best = null
  for (const p of pictures) {
    const dx = iPos.x - p.x, dz = iPos.z - p.z
    const dist = -(dx * p.n[0] + dz * p.n[1])   // 壁からの距離（部屋の内側が正）
    const side = -dx * p.n[1] + dz * p.n[0]     // 壁に沿った絵の中心からのずれ
    if (dist < 0 || dist > PIC_SNAP_DIST || Math.abs(side) > PIC_SNAP_SIDE) continue
    if (iFwd.x * p.n[0] + iFwd.z * p.n[1] < PIC_SNAP_FACING) continue
    if (!best || dist < best.dist) best = { p, dist, side }
  }
  if (!best) return null
  const { p, dist, side } = best
  const k = 1 - Math.exp(-PIC_SNAP_RATE * dt)
  if (Math.abs(turnIn) <= 0.01) {
    iFwd.x += (p.n[0] - iFwd.x) * k
    iFwd.z += (p.n[1] - iFwd.z) * k
    iFwd.setY(0).normalize()
  }
  if (Math.abs(pitchIn) <= 0.01) fpPitch += (Math.atan2(p.y - FP_EYE_H, dist) - fpPitch) * k
  if (!moving) {
    iPos.x += p.n[1] * side * k
    iPos.z -= p.n[0] * side * k
  }
  return p
}

// 吸い付いている間は額縁の左右に ‹ › を出し、押すと（←→ キーでも）隣の絵の正面（床のラインの上）へ移る
// 並びは室内の def.pictures の順（部屋を右回りに一周）。同じ壁の隣へはすべるように動き、別の壁へは暗転して移る
const PIC_VIEW_DIST  = 1.0    // 移った先の壁からの距離 (m)
const PIC_MOVE_TIME  = 0.7    // 同じ壁の隣へすべる時間 (s)
const PIC_ARROW_GAP  = 0.12   // 額縁の端から矢印の中心までの距離 (m)
const PIC_ARROW_EDGE = 28     // 矢印を画面の端からこれ (px) より内側に収める
const picPrevBtn = document.getElementById('pic-prev')
const picNextBtn = document.getElementById('pic-next')
let picFocus = null   // 吸い付いている絵
let picMove  = null   // すべっている途中 { from, to, fromFwd, toFwd, fromPitch, toPitch, t }
const _picV = new THREE.Vector3()

function stepPicture(d) {
  const pics = interior?.def.pictures
  if (!pics || !picFocus || picMove || transitioning) return
  const p = pics[(pics.indexOf(picFocus) + d + pics.length) % pics.length]
  const to = new THREE.Vector3(p.x - p.n[0] * PIC_VIEW_DIST, 0, p.z - p.n[1] * PIC_VIEW_DIST)
  const toFwd = new THREE.Vector3(p.n[0], 0, p.n[1])
  const toPitch = Math.atan2(p.y - FP_EYE_H, PIC_VIEW_DIST)
  if (p.wall === picFocus.wall) {
    picMove = { from: iPos.clone(), to, fromFwd: iFwd.clone(), toFwd, fromPitch: fpPitch, toPitch, t: 0 }
    return
  }
  transitioning = true
  fadeTo(1).then(() => {
    if (interior && firstPerson) { iPos.copy(to); iFwd.copy(toFwd); fpPitch = toPitch }
    return fadeTo(0)
  }).finally(() => { transitioning = false })
}
picPrevBtn.addEventListener('click', () => stepPicture(-1))
picNextBtn.addEventListener('click', () => stepPicture(1))

function movePicture(dt) {
  const m = picMove
  m.t = Math.min(1, m.t + dt / PIC_MOVE_TIME)
  const e = m.t * m.t * (3 - 2 * m.t)
  iPos.lerpVectors(m.from, m.to, e)
  iFwd.lerpVectors(m.fromFwd, m.toFwd, e).normalize()
  fpPitch = m.fromPitch + (m.toPitch - m.fromPitch) * e
  if (m.t >= 1) picMove = null
}

// 額縁の左右の端のすぐ外を画面に写した位置に矢印を置く（camera を決めたあとに呼ぶ）
function updatePicArrows(p) {
  const show = !!p && !picMove && !transitioning
  picPrevBtn.hidden = picNextBtn.hidden = !show
  if (!show) return
  camera.updateMatrixWorld()
  const off = p.w / 2 + PIC_ARROW_GAP
  for (const [btn, s] of [[picPrevBtn, -1], [picNextBtn, 1]]) {
    _picV.set(p.x - p.n[1] * off * s - p.n[0] * 0.05, p.y, p.z + p.n[0] * off * s - p.n[1] * 0.05).project(camera)   // 右向き = (-n.z, n.x)
    const x = (_picV.x + 1) / 2 * innerWidth, y = (1 - _picV.y) / 2 * innerHeight
    btn.style.left = `${Math.max(PIC_ARROW_EDGE, Math.min(innerWidth - PIC_ARROW_EDGE, x))}px`
    btn.style.top = `${y}px`
  }
}

// gyroD: ジャイロの向きの変化（gyro.js の takeGyroDelta）。主観のときだけ視点に足す
function updateInterior(dt, now, joyYaw, joyPitch, gyroD) {
  const { def } = interior
  let turnIn = (keys['KeyQ'] ? 1 : 0) - (keys['KeyE'] ? 1 : 0) - joyYaw
  if (Math.abs(turnIn) > 0.01) iFwd.applyAxisAngle(_iUp, TURN_SPD * dt * Math.max(-1, Math.min(1, turnIn)))
  // ジャイロで見回している間は、絵への吸い付きでもそれを操作として扱う
  let gyroPitching = false
  if (firstPerson && !picMove) {
    iFwd.applyAxisAngle(_iUp, gyroD.yaw)
    fpPitch = Math.max(-FP_PITCH_MAX, Math.min(FP_PITCH_MAX, fpPitch + gyroD.pitch))
    if (Math.abs(gyroD.yaw)   > GYRO_STILL * dt) turnIn = 1
    gyroPitching = Math.abs(gyroD.pitch) > GYRO_STILL * dt
  }
  _iRight.crossVectors(iFwd, _iUp)   // 画面右
  // 広い室内（outdoorSpeed）は外と同じ速さ。アンダンテは屋外でも屋内でも同じ速さ（1.5 m/s）にするので、外の速さに掛ける
  const step = (def.outdoorSpeed || isAndante() ? SPEED : INTERIOR_SPEED) * walkK(performance.now() / 1000) * dt
  const fbIn = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0) - vJoy.ly
  const lrIn = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0) + vJoy.lx
  if (Math.abs(fbIn) > 0.01) iPos.addScaledVector(iFwd,   step * Math.max(-1, Math.min(1, fbIn)))
  if (Math.abs(lrIn) > 0.01) iPos.addScaledVector(_iRight, step * Math.max(-1, Math.min(1, lrIn)))
  const pitchIn = (keys['ArrowUp'] ? 1 : 0) - (keys['ArrowDown'] ? 1 : 0) - joyPitch
  if (!firstPerson) picMove = null
  if (picMove) movePicture(dt)   // 移っている間は操作より優先
  picFocus = firstPerson && def.pictures && !picMove ? snapToPicture(def.pictures, dt, turnIn, gyroPitching ? 1 : pitchIn, Math.abs(fbIn) > 0.01 || Math.abs(lrIn) > 0.01) : null
  // ベンチ（室内に seats があるとき）: 屋外と同じく、動かしていなければ真ん中へ吸い付き、乗っている間は低くする
  const iMoving = Math.abs(fbIn) > 0.01 || Math.abs(lrIn) > 0.01
  if (def.seats) {
    if (!iMoving) {
      let best = null, bestD = BENCH_SNAP_DIST
      for (const b of def.seats) { const d = Math.hypot(iPos.x - b.x, iPos.z - b.z); if (d < bestD) { best = b; bestD = d } }
      if (best) { const k = 1 - Math.exp(-BENCH_SNAP_RATE * dt); iPos.x += (best.x - iPos.x) * k; iPos.z += (best.z - iPos.z) * k }
    }
    const sitting = !iMoving && !!def.seatAt(iPos.x, iPos.z)
    benchSit += ((sitting ? 1 : 0) - benchSit) * (1 - Math.exp(-dt / BENCH_SIT_TAU))
  } else benchSit = 0
  const iSeat = !iMoving && def.seats ? def.seatAt(iPos.x, iPos.z) : null
  def.resolve(iPos, INTERIOR_BODY_R, SAB_HEIGHT)
  iPos.y = def.floorAt(iPos.x, iPos.z, iPos.y)
  // 室内ごとの毎フレームの処理（洞窟の地面の跡など）。ライトが点いていれば、その光の向き（前のフレームの位置）も渡す
  def.update?.(iPos, dt, sabLightOn ? sabLightRay() : null)
  if (def.autoExit && !transitioning) { const ex = def.atExit(iPos); if (ex) exitInterior(ex) }   // 出口まで来たら自動で外へ（洞窟）

  if (Math.abs(pitchIn) > 0.01) {
    const d = PITCH_SPD * dt * Math.max(-1, Math.min(1, pitchIn))
    if (firstPerson) fpPitch = Math.max(-FP_PITCH_MAX, Math.min(FP_PITCH_MAX, fpPitch + d))   // ↑ で見上げ
    else pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, pitch + d))
  }

  // sabちゃん配置（屋外と同じく local Y=上、local Z=前）
  _iMat.makeBasis(_iRight.crossVectors(_iUp, iFwd), _iUp, iFwd)
  sabchan.group.setRotationFromMatrix(_iMat)
  _iSab.copy(iPos).setY(iPos.y + SAB_FOOT_OFFSET + INTERIOR_LIFT - INTERIOR_SIT_DROP * benchSit)   // ベンチに吸い付いている間は低く
  sabchan.group.position.copy(_iSab).setY(_iSab.y + Math.sin(now * 0.00035) * 0.1 * (1 - 0.5 * benchSit))   // ベンチに吸い付いている間は上下を小さく
  animateSabParts(now)
  if (sorenOn) {
    _seatFront.set(0, 0, 0)
    if (iSeat) _seatFront.set(Math.sin(iSeat.rotY), 0, Math.cos(iSeat.rotY))
    soren.update(dt, {
      ground: iPos.y - sabchan.group.position.y, x: -lrIn, z: fbIn, speed: step / Math.max(dt, 1e-4),
      seat: iSeat ? { front: _seatFront, depth: iSeat.hd, height: iPos.y - def.floorAt(iSeat.x + _seatFront.x * 2, iSeat.z + _seatFront.z * 2, iPos.y) } : null, canLie: !picFocus && !picMove, fp: sabHidden,   // 主観で絵を見ている間は寝ない
    })
  }

  // 主観モード: sabちゃんの位置、床から FP_EYE_H の高さから前を見る
  if (firstPerson) {
    camera.position.copy(iPos).setY(iPos.y + FP_EYE_H + fpBob(Math.max(Math.abs(fbIn), Math.abs(lrIn)), dt))
    _iDir.copy(iFwd).multiplyScalar(Math.cos(fpPitch)).addScaledVector(_iUp, Math.sin(fpPitch)).add(camera.position)
    camera.up.copy(_iUp)
    camera.lookAt(_iDir)
    if (sorenOn) soren.lieView(camera)
    updatePicArrows(picFocus)
    return
  }
  updatePicArrows(null)

  // 3人称カメラ（屋外と同じ角度）。カメラと sabちゃんの間にある壁・天井・床はそのフレームだけ隠す
  const camAngle = Math.max(0.05, Math.min(Math.PI * 0.45, CAM_BASE_ANGLE + pitch))
  _iLook.copy(_iSab).addScaledVector(_iUp, -SAB_FOOT_OFFSET * 0.4)
  _iCam.copy(iFwd).multiplyScalar(-Math.cos(camAngle)).addScaledVector(_iUp, Math.sin(camAngle))
  camera.position.copy(_iLook).addScaledVector(_iCam, INTERIOR_CAM_DIST)
  // sabちゃんの中心と上下左右の端からカメラへ視線を飛ばし、当たったものを隠す
  showOccluders()
  _iRight.crossVectors(iFwd, _iUp)
  for (const [r, u] of OCCLUDE_SAMPLES) {
    _iDir.copy(_iLook).addScaledVector(_iRight, r).addScaledVector(_iUp, u)
    _iRay.set(_iDir, _iTmp.copy(camera.position).sub(_iDir).normalize())
    _iRay.far = camera.position.distanceTo(_iDir)
    for (const h of _iRay.intersectObjects(def.solids, false)) {
      if (!h.object.visible) continue
      h.object.visible = false
      _occluders.push(h.object)
    }
  }
  camera.up.copy(_iUp)
  camera.lookAt(_iLook)
  camera.rotateX(CAM_LIFT)
}

// ウロウロするライトの頭（光らない。lightHeads.js）。sabちゃんの 0.1 倍の速さで陸を歩き回る
const lightHeads = createLightHeads({
  scene, speed: SPEED * 0.1, radius: R_C,
  getGround: groundAt,
  waterLevel: R_OCEAN + TIDE_SHIFT,
})

// ドット絵スプライト（pixelSprite.js）: pixelArt/sprites/ の絵を全部読み込み、開くたびに陸のランダムな地点に count 匹ずつ出す
// 絵を足すときは scripts/import-sprite.mjs で書き出してこのフォルダに置くだけでよい
// ドットの大きさはどの絵も同じ（しんきちの 36 px が 1.6m）。絵に scale があればその倍にする
const SPRITE_DOT = 1.6 / 36
// マイグレーション: 絵の migrate に書いた名前の場所へ、時刻によって集まって散らばる（migration.js）
//  gojunoto:  0 時に五重塔へ（21 時から集まり、1 時から散らばる）。基壇（半分の幅 約 13m）から 18m より近づかない
//  cakestand: 15 時にケーキスタンドへ（12 時から集まり、16 時から散らばる）。台座（半径 約 11m）から 14m より近づかない
const migrations = {
  gojunoto:  createMigration({ target: dirOf(GOJUNOTO_AT.lat, GOJUNOTO_AT.lon), radius: R_C, at: 0, avoid: 18 }),
  cakestand: createMigration({ target: dirOf(CAKESTAND_AT.lat, CAKESTAND_AT.lon), radius: R_C, at: 15, avoid: 14 }),
}
// 出る場所: 絵の home に書いた名前の場所のまわり（homeRadius の内側）に出て、そこから離れない
const homes = {
  treehouse: dirOf(TREEHOUSE_AT.lat, TREEHOUSE_AT.lon),
  spawn: new THREE.Vector3(0, 1, 0),   // スポーン地点（北極）
}
const spriteArts = Object.values(import.meta.glob('./pixelArt/sprites/*.js', { eager: true, import: 'default' }))
const spriteWalkers = spriteArts
  .map(art => createPixelSpriteWalkers({
    scene, art, count: art.count, dot: SPRITE_DOT * (art.scale ?? 1), speed: SPEED * 0.05, radius: R_C,
    getGround: groundAt,
    waterLevel: R_OCEAN + TIDE_SHIFT, spawn: { dir: pDir, fwd: pFwd }, migrations, homes, carrier: rideCarrier,
    getSeaLevel: dir => R_OCEAN + dir.dot(oceanMesh.position),   // 海面球は潮で oceanMesh.position だけずれている
    followSpeed: SPEED * 1.15,   // ついてくるときは sabちゃんより少し速く走れる
  }))
// 絵に bgm（曲の名前）と bgmRadius があるキャラ（Abi・Rifta）の近く（その距離の内側）にいるあいだ、その曲を流す（sfx.js の setMusic。室内・俯瞰中は止める）
//   キャラから BGM_FULL (m)（絵に bgmFull があればその距離）以内はいちばん大きく、そこから bgmRadius に向かってだんだん小さくなり、bgmRadius で聞こえなくなる
const BGM_FULL = 15
const bgmWalkers = spriteWalkers.map((w, i) => [w, spriteArts[i].bgm, spriteArts[i].bgmRadius, spriteArts[i].bgmFull ?? BGM_FULL]).filter(([, name, r]) => name && r)
const bgmNames = [...new Set(bgmWalkers.map(([, name]) => name))]
function bgmLevel(name) {
  let level = 0
  for (const [w, n, r, full] of bgmWalkers) {
    if (n !== name) continue
    const k = THREE.MathUtils.clamp((r - w.distTo(pDir)) / (r - full), 0, 1)
    level = Math.max(level, k * k * (3 - 2 * k))   // なめらかに
  }
  return level
}
// 曲は重ねない: 聞こえる範囲に入った順に並べ、いちばんあとに入った曲だけを流す（先に流れていた曲は消す。あとの曲の範囲を出たら、まだ範囲にいれば戻る）
// 毎フレーム呼ぶので、配列や Map は作り直さずに使い回す
const bgmOrder = []   // 聞こえる範囲にいる曲の名前（入った順）
const bgmLevels = new Map()
function updateMusic(on) {
  for (const name of bgmNames) bgmLevels.set(name, on ? bgmLevel(name) : 0)
  for (let i = bgmOrder.length - 1; i >= 0; i--) if (!(bgmLevels.get(bgmOrder[i]) > 0)) bgmOrder.splice(i, 1)
  for (const name of bgmNames) if (bgmLevels.get(name) > 0 && !bgmOrder.includes(name)) bgmOrder.push(name)
  const playing = bgmOrder.at(-1)
  for (const name of bgmNames) sfx.setMusic(name, name === playing ? bgmLevels.get(name) : 0)
}
// 缶を持った sabちゃんが近づくと、ドット絵のキャラは立ち止まって sabちゃんの方を向く（10m 以内。pixelSprite.js）
// こちらを向いている距離（WATCH_DIST）なら、Enter（いちばん近いキャラ）かキャラをタップで缶をあげられる。もらったキャラは sabちゃんから 5m より離れないようについてくる（ページを開き直すと戻る）
const GIVE_DIST = SPRITE_WATCH_DIST
const sabForSprites = { dir: pDir, fwd: pFwd, kan: false, still: false }
// sabちゃんが止まっているか: SAB_STILL_SPEED (m/s) より遅い状態が SAB_STILL_TIME (s) 続いたら止まっているとみなす
const SAB_STILL_SPEED = 0.5, SAB_STILL_TIME = 0.3
const _sabPrevDir = new THREE.Vector3().copy(pDir)
let sabStillT = 0
// 螺旋階段の上に渡した板の上では、風の音をこの倍にする（高い所なので強く）
const PLANK_WIND = 1.3
// 環境音（sfx.js の setAmbience）: 風はいつも、波は sabちゃんのまわりに海があるほど大きく。室内では風を小さくして波は消す。俯瞰中とカメラが水中にあるときは両方プツッと消す（水中では動いている間のフォーンもこもらせる）
//   海の近さは AMB_SAMPLE_T 秒おきに、sabちゃんの足元と、まわり 8 方向 × AMB_SAMPLE_D (m) の地点が海かどうかで測る（近い海ほど大きい）
const AMB_SAMPLE_T = 0.25
const AMB_SAMPLE_D = [1, 2]
const AMB_WAVE_FAR = 2.5  // この距離の海は 0 として数える (m)。2m より遠い海は聞こえない
let ambT = 0, ambWave = 0
const _ambCam = new THREE.Vector3()
const _ambSide = new THREE.Vector3(), _ambAxis = new THREE.Vector3(), _ambDir = new THREE.Vector3(), _ambRight = new THREE.Vector3()
const isSeaAt = dir => R_OCEAN + dir.dot(oceanMesh.position) > groundAt(dir)
function measureWaveNear() {
  let near = isSeaAt(pDir) ? 1 : 0
  _ambRight.crossVectors(pDir, pFwd).normalize()
  for (const d of AMB_SAMPLE_D) {
    const c = 1 - d / AMB_WAVE_FAR
    if (c <= near) break   // これより遠い所では今より大きくならない
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2
      _ambSide.copy(pFwd).multiplyScalar(Math.cos(a)).addScaledVector(_ambRight, Math.sin(a))
      _ambAxis.crossVectors(pDir, _ambSide).normalize()
      _ambDir.copy(pDir).applyAxisAngle(_ambAxis, d / R_C)
      if (isSeaAt(_ambDir)) { near = c; break }
    }
  }
  return near
}
let sabMoveIn = 0   // 屋外で前後・左右に動かしている強さ（0〜1。俯瞰中は 0）。後ろからの視点のときだけ「フォン…フォン…」と鳴らす（sfx.js）
function giveKan(group, walker) {
  if (!held.kan) return false
  group.follow(walker)
  held.kan.obj.removeFromParent()
  held.kan.dispose()
  held.kan = null
  sfx.kanGive()
  return true
}
// Enter: GIVE_DIST 以内のいちばん近いキャラに缶をあげる。あげたら true
function giveKanNearest() {
  if (!held.kan || transitioning || overviewMode || interior) return false
  let best = null
  for (const group of spriteWalkers) {
    const n = group.nearest(pDir, GIVE_DIST)
    if (n && (!best || n.dist < best.dist)) best = { group, ...n }
  }
  return best ? giveKan(best.group, best.walker) : false
}
// タップ: 当たったキャラが GIVE_DIST 以内なら缶をあげる。あげたら true
function giveKanByTap(e) {
  if (!held.kan || transitioning || overviewMode || interior) return false
  rayFromPointer(e, _iconRay)
  for (const group of spriteWalkers) {
    const w = group.hit(_iconRay, pDir, GIVE_DIST)
    if (w) return giveKan(group, w)
  }
  return false
}

// bluedog（my-3d-parts/parts/bluedog.js の 3D モデル。bluedog.js）: 高さ 1m、開くたびに陸のランダムな地点に 12 匹出して歩き回らせる
const bluedogs = createBluedogWalkers({
  scene, count: 12, height: 1, speed: 0.8, radius: R_C,
  getGround: groundAt,
  waterLevel: R_OCEAN + TIDE_SHIFT, spawn: { dir: pDir, fwd: pFwd },
})

// baibai（my-3d-parts/parts/baibai.js の 3D モデル。baibai.js）: 高さ 1.2m、開くたびに陸のランダムな地点に白 10 匹・ピンク 10 匹を出して、ゆっくり歩き回らせる
const baibais = createBaibaiWalkers({
  scene, count: 20, height: 1.2, speed: 0.35, radius: R_C,
  getGround: groundAt,
  waterLevel: R_OCEAN + TIDE_SHIFT,
  variantOf: i => i % 2 ? 'pink' : 'white',
})

// ゆっくり進む岩（wanderRocks.js）: 星のランダムな場所に 50 個置き、それぞれ大円に沿って 1〜2cm/s で進める。場所は端末の時計で決める
// 地面は乗りものを含まない地形（baseTerrainMeshes）で測る。建物（colliders）は囲む円のふちに沿って回り込む
const wanderRocks = createWanderRocks({
  scene, count: 50, obstacles: colliders,
  getGround: dir => groundAt(dir, baseTerrainMeshes),
})

// スニーカーの小鳥（my-3d-parts/parts/sneaker.js の 3D モデル。sneaker.js）: 高さ 1m、開くたびに陸のランダムな地点に 6 組（一足ずつ）出して、右足・左足の順に交互に飛ばす
// そのうち 3 組は靴の赤い部分（はき口と甲）をブルーにする
const SNEAKER_BLUE = 0x3e5f9a
const sneakers = createSneakerWalkers({
  scene, count: 6, height: 1, radius: R_C,
  colorsOf: i => i < 3 ? { upper: SNEAKER_BLUE } : null,
  getGround: groundAt,
  waterLevel: R_OCEAN + TIDE_SHIFT,
})

// その向きの海面の実際の高さ（星の中心から m）。海面球は 48×24 の多面体なので、面の真ん中では R_OCEAN より最大 0.8m ほど低い
// 潮で oceanMesh.position だけずれているので、外から中心へレイを飛ばして当たった点で測る
const _seaOrigin = new THREE.Vector3(), _seaRayDir = new THREE.Vector3(), _seaHits = []
function seaSurfaceHeight(dir) {
  _seaOrigin.copy(dir).multiplyScalar(R_OCEAN * 1.5)
  raycaster.set(_seaOrigin, _seaRayDir.copy(dir).negate())
  _seaHits.length = 0
  oceanMesh.raycast(raycaster, _seaHits)
  if (_seaHits.length === 0) return R_OCEAN + dir.dot(oceanMesh.position)
  _seaHits.sort((a, b) => a.distance - b.distance)
  return _seaHits[0].point.length()
}

// 泡玉（my-3d-parts/parts/awadama.js の 3D モデル。awadama.js）: 高さ 1m・からだは海面と同じ色・陰影なし、sabちゃんから 100m 以内の海に 8 つまで、プカッと浮かんでしばらく揺れたらパッと消える
const awadamas = createAwadamaFloaters({
  scene, count: 8, height: 1, radius: R_C,
  getGround: groundAt,
  getSeaLevel: seaSurfaceHeight,
  shade: false,   // 光を受けず陰影がつかない（色そのまま）
  colors: { 'からだ': new THREE.Color(OCEAN_COLOR_A).lerp(new THREE.Color(OCEAN_COLOR_B), 0.5).getHex() },   // からだは海面の 2 色の帯の真ん中の色
  makeCoin: r => createCoin({ renderer, radius: r }),   // コインをくわえた泡玉のコイン（半径はモデル単位のまま。泡玉ごと縮む）
})

// えびどり（my-3d-parts/parts/ebidori.js の浮き輪の鳥。ebidori.js）: 高さ 2.5m、星じゅうのランダムな海に 26 匹浮かべて、泳がせる
const EBIDORI_RIPPLE_FAR = 120   // (m)
const _ebFrustum = new THREE.Frustum(), _ebPM = new THREE.Matrix4()
// 波紋を出してよい点か（カメラの視界の中・EBIDORI_RIPPLE_FAR 以内。えびどりと折り紙のボートで使う）
const isRippleVisible = p => {
  if (transitioning || overviewMode || interior || viewCut) return false
  if (p.distanceTo(camera.position) > EBIDORI_RIPPLE_FAR) return false
  _ebFrustum.setFromProjectionMatrix(_ebPM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  return _ebFrustum.containsPoint(p)
}
const ebidoris = createEbidoriFloaters({
  scene, count: 26, height: 2.5, radius: R_C,
  getGround: groundAt,
  getSeaLevel: seaSurfaceHeight,
  // 1 匹ずつ 1 分に 1 回、見えていれば（カメラの視界の中・EBIDORI_RIPPLE_FAR 以内）えびどりのまわりに波紋を広げる（浮き輪より大きく）
  onRipple: p => waterRipples.spawn(p, { rings: 1, rEnd: 4.5, life: 2.4, opacity: 0.5 }),
  isVisible: isRippleVisible,
})

// 折り紙のボート（my-3d-parts/landmark/fune.js。fune.js）: 高さ（底からマストのてっぺんまで）4m、星じゅうのランダムな海に 20 艘浮かべて、舳先の向きへ流す
//   ほかに 4 艘、岸に着いた状態で出る（合わせて 24 艘）。1 艘ずつ 4 秒に 1 回、見えていればボートのまわりに波紋を広げる（えびどりより大きく）
//   sabちゃんが近づくと乗り込み、ふだんの操作でボートごと進む（速さは RIDE_SPEED_K 倍）。浅瀬へ進むと降りる
const funes = createFuneFloaters({
  scene, count: 20, shoreCount: 4, height: 4, radius: R_C, getGround: groundAt, getSeaLevel: seaSurfaceHeight,
  onRipple: p => waterRipples.spawn(p, { rings: 1, rEnd: 7, life: 2.8, opacity: 0.5 }),
  isVisible: isRippleVisible,
})

// ボートのそばの水の音（sfx.js の chapu）: いちばん近いボートから CHAPU_NEAR (m) 以内（乗っている間も）にいるあいだ、CHAPU_GAP (s) おきにチャプ、、チャプ、、と鳴らす。近いほど大きい。俯瞰中は鳴らさない
const CHAPU_NEAR = 8
const CHAPU_GAP = [0.9, 1.7]
let chapuT = 0
function updateFuneChapu(dt) {
  let d = Infinity
  for (const b of funes.boats) d = Math.min(d, b.dir.angleTo(pDir) * R_C)
  if (funes.riding) d = 0
  if (overviewMode || d >= CHAPU_NEAR) { chapuT = 0; return }   // 離れたら、次に近づいたときはすぐ鳴らす
  if ((chapuT -= dt) > 0) return
  chapuT = rand(CHAPU_GAP)
  sfx.chapu(0.35 + 0.65 * (1 - d / CHAPU_NEAR))
}
const sabForFune = { dir: pDir, fwd: pFwd }
const FUNE_STEP_TAU = 0.3   // (s)
let funeWasRiding = false, funeGroundPrev = null, funeStepOffset = 0

// --- 水面にコインを投げ込む ----------------------------------
// コインを持っているとき、近くの水面（カメラから WATER_REACH 以内・水深 WATER_MIN_DEPTH 以上）は手のカーソルになり、
// 押すとコインが 1 枚減って、そこに水色の波紋（waterRipple.js）が 3 つ広がり、WATER_SUMMON_DELAY 秒後に泡玉が 1 つ浮かんでくる（10 種類からランダム。コインをくわえたのと氷はレアで 5% ずつ。awadama.js の summon）
const WATER_REACH = 40          // (m)
const WATER_MIN_DEPTH = 0.6     // (m) 浅瀬では泡玉が浮かべないので投げ込めない
const WATER_SUMMON_DELAY = 2    // (s)
const waterRipples = createWaterRipples({ scene })
const _waterRay = new THREE.Raycaster()
const _waterHits = []
// 指の下の水面の点（ワールド座標）。投げ込めないときは null
function hitWater(e) {
  if (coinCount <= 0 || transitioning || overviewMode || interior || viewCut) return null
  rayFromPointer(e, _waterRay)
  _waterRay.far = WATER_REACH
  _waterHits.length = 0
  oceanMesh.raycast(_waterRay, _waterHits)
  if (_waterHits.length === 0) return null
  _waterHits.sort((a, b) => a.distance - b.distance)
  const hit = _waterHits[0]
  // 手前に陸があれば水面ではない
  _waterRay.far = hit.distance
  if (_waterRay.intersectObjects(terrainMeshes, false).length > 0) return null
  const dir = _waterHit.copy(hit.point).normalize()
  if (hit.point.length() - groundAt(dir) < WATER_MIN_DEPTH) return null
  return hit.point
}
const _waterHit = new THREE.Vector3()

// 勝手に出るさざなみの波紋: カメラの前のほう（左右 ±80°）、sabちゃんから AMB_RIPPLE_NEAR〜FAR m の海に、ときどき薄い輪を 1〜2 つ広げる
// 魚が跳ねた・風が当たったくらいの気配。浅瀬（水深 AMB_RIPPLE_MIN_DEPTH 未満）には出さない。陸ばかりで見つからなければその回は出さない
const AMB_RIPPLE_GAP = [3, 7]          // 次が出るまで (s)
const AMB_RIPPLE_NEAR = 10, AMB_RIPPLE_FAR = 38   // (m)
const AMB_RIPPLE_MIN_DEPTH = 0.3     // (m)
let ambRippleT = 4                   // 起動してすぐは出さない
const _arFwd = new THREE.Vector3(), _arSide = new THREE.Vector3(), _arDir = new THREE.Vector3()
function updateAmbientRipples(dt) {
  if ((ambRippleT -= dt) > 0) return
  ambRippleT = AMB_RIPPLE_GAP[0] + Math.random() * (AMB_RIPPLE_GAP[1] - AMB_RIPPLE_GAP[0])
  if (transitioning || overviewMode || viewCut) return
  // カメラの向きを地面に沿う向きにならす
  camera.getWorldDirection(_arFwd).addScaledVector(pDir, -_arFwd.dot(pDir))
  if (_arFwd.lengthSq() < 1e-6) return
  _arFwd.normalize()
  _arSide.crossVectors(pDir, _arFwd)
  for (let tries = 0; tries < 4; tries++) {
    const ang = (Math.random() * 2 - 1) * THREE.MathUtils.degToRad(80)
    const dist = AMB_RIPPLE_NEAR + Math.random() * (AMB_RIPPLE_FAR - AMB_RIPPLE_NEAR)
    const a = dist / R_OCEAN
    // pDir から、その向きへ dist m 進んだ点（大円に沿って）
    _arDir.copy(_arFwd).multiplyScalar(Math.cos(ang)).addScaledVector(_arSide, Math.sin(ang))
      .multiplyScalar(Math.sin(a)).addScaledVector(pDir, Math.cos(a)).normalize()
    const sea = seaSurfaceHeight(_arDir)
    if (sea - groundAt(_arDir) < AMB_RIPPLE_MIN_DEPTH) continue
    waterRipples.spawn(_arDir.clone().multiplyScalar(sea), {
      rings: Math.random() < 0.4 ? 2 : 1,
      rEnd: 1.4 + Math.random() * 1.6,
      life: 2.0 + Math.random() * 0.8,
      opacity: 0.28,
    })
    return
  }
}
// 指の下の泡玉（タッチすると消える）。カメラから WATER_REACH 以内のものだけ
function hitAwadama(e) {
  if (transitioning || overviewMode || interior || viewCut) return null
  rayFromPointer(e, _waterRay)
  _waterRay.far = WATER_REACH
  return awadamas.hit(_waterRay)
}
function throwCoinToWater(e) {
  const p = hitWater(e)
  if (!p) return false
  const point = p.clone()
  setCoinCount(coinCount - 1)
  waterRipples.spawn(point)
  sfx.coinToWater()
  setTimeout(() => { awadamas.summon(point.clone().normalize(), pDir); if (!interior) sfx.bubbleRise() }, WATER_SUMMON_DELAY * 1000)
  if (e.pointerType === 'mouse') canvas.style.cursor = coinCount > 0 ? 'pointer' : ''
  return true
}

// 光の粒の立ちのぼり（sparkleFountain.js）: SPARKLE_AT の各地点を中心に半径 50m ほど（縁はノイズでギザギザ）の地中 6m（海なら海面の下）から、丸いぽわぽわした光の粒が立ちのぼる
//   場所と縁の形は constants.js の SPARKLE_AT（地面の EF のドット絵も同じ範囲に貼る。coccolith.js）
const sparkleFountains = SPARKLE_AT.map(({ lat, lon, edgeSeed }) => {
  const dir = dirOf(lat, lon)
  return createSparkleFountain({ scene, dir, ground: Math.max(groundAt(dir), R_OCEAN), edgeSeed })
})
// 台場の光の玉（daibaShots.js）: 台場の筒から青とオレンジの光の玉が尾を引いて飛び出し、高さ 100m で星を 1 周してアーチに戻る
const daibaShots = createDaibaShots({ parent: coccolith, daiba: coccolith.getObjectByName('daiba'), rOcean: R_OCEAN })
// 台場の上を歩く（coccolith.js で地表と同じレイキャスト対象にしてある）。ボートで近づくと土台の斜面で浅くなり、降りて上陸できる
//   台場の上では、一度に DAIBA_STEP_UP より高い所へは上がれない（六角柱の壁や筒に歩いて入ると、その上に乗ってしまうので手前で止める）
//   階段の 1 段は約 1.1m、いちばん上の段から六角柱の上の面へは約 1.3m なので、階段からは上まで登れる
const DAIBA_STEP_UP = 2.0   // (m)
const _daibaObj = coccolith.getObjectByName('daiba')
_daibaObj.updateWorldMatrix(true, false)
const _daibaMeshes = new Set(_daibaObj.children)
const _daibaDir = new THREE.Vector3().setFromMatrixPosition(_daibaObj.matrixWorld).normalize()
const _daibaNear = Math.cos(60 / R_C)   // 台場から 60m 以内だけ見る
const _daibaPrev = new THREE.Vector3()  // 動く前の sabちゃんの向き
function daibaStepGuard() {
  if (pDir.dot(_daibaDir) < _daibaNear) return
  const hNew = getGroundHeight(pDir)
  if (!_daibaMeshes.has(_groundHitObj)) return
  if (hNew - getGroundHeight(_daibaPrev) > DAIBA_STEP_UP) pDir.copy(_daibaPrev)
}
// 光の粒のクラゲ（kurage.js）: 光の粒の立ちのぼりの 2 か所の宙に、光でできたクラゲがふわふわ漂い、2 か所のあいだをゆっくり行ったり来たりする
const kurage = createKurage({
  scene, from: dirOf(SPARKLE_AT[0].lat, SPARKLE_AT[0].lon), to: dirOf(SPARKLE_AT[1].lat, SPARKLE_AT[1].lon),
  groundAt: dir => Math.max(groundAt(dir), R_OCEAN),
})
// うろうろするクラゲ（kurage.js）: 星のあちこちのランダムな所で、地面から 2m の低い所をうろうろする
//   花壇の花を持った sabちゃんが近づくと、1 匹ついてくる
//   地面は毎フレーム少しずつ測り直す
const kurageWander = createKurageWander({
  scene, count: 20,
  groundAt: dir => Math.max(groundAt(dir), R_OCEAN),
})

// カニ（my-3d-parts/parts/kani.js の 3D モデル。kani.js）: 高さ 0.8m、開くたびに星の x プラス側（昼側）の陸のランダムな地点に 20 匹出して縦歩きでうろうろさせる
//   sabちゃんが 8m まで近づいたカニは止まってそちらを向き、はさみを上げてチョキチョキする
const kanis = createKaniWalkers({
  scene, count: 20, height: 0.8, radius: R_C,
  getGround: groundAt,
  waterLevel: R_OCEAN + TIDE_SHIFT,
})

// 折り紙のカブトムシ（my-3d-parts/parts/kabutomushi.js の 3D モデル。kabutomushi.js）: 高さ 0.6m、開くたびに星じゅうの陸のランダムな地点に 36 匹（青・オレンジ・緑を 12 匹ずつ）放して、6 本脚で歩き回らせる
//   それとは別に、forest1 の森 3 つ（coccolith.js のランドマーク #02〜#04）の真ん中から KABUTOMUSHI_FOREST_R (m) の円の中に 10 匹ずつ放す（そこから歩き出し、森の外へも出ていく）
const KABUTOMUSHI_FOREST_R = 40
const kabutomushis = createKabutomushiWalkers({
  scene, count: 36, height: 0.6, radius: R_C,
  getGround: groundAt,
  waterLevel: R_OCEAN + TIDE_SHIFT,
  areas: [{ lat: 45, lon: -20 }, { lat: 54.6, lon: -36.6 }, { lat: 62.5, lon: 5 }]
    .map(({ lat, lon }) => ({ dir: dirOf(lat, lon), r: KABUTOMUSHI_FOREST_R, count: 10 })),
})

// カニ・カブトムシの鳴き声（critterVoice.js・sfx.js）: 1 匹ずつ 5 分くらいに 1 回勝手に鳴き（近くにいれば聞こえる）、sabちゃんが 5m の内側に入ったら 1 回鳴く
const kaniVoices = createCritterVoices(kanis.crabs, sfx.kaniCall)
const kabutomushiVoices = createCritterVoices(kabutomushis.bugs, sfx.kabutoCall)
// スニーカーの小鳥も 1 羽ずつ同じように鳴く（黒い小鳥と白い小鳥で声が違う）
const sneakerVoices = createCritterVoices(sneakers.pairs.flatMap(p => p.feet), sfx.sneakerCall)
// bluedog も同じように鳴く（ワンワンッ）
const bluedogVoices = createCritterVoices(bluedogs.dogs, sfx.bluedogCall)
// えびどりも同じように鳴く（フワフワッ）。海に浮いていて ground を持たないので、距離は星の半径で測る。海の上で見通しがいいので EBIDORI_HEAR (m) まで聞こえ、離れたときの下がり方もゆるやか（falloff 1）
const EBIDORI_HEAR = 50
const ebidoriVoices = createCritterVoices(ebidoris.floaters, sfx.ebidoriCall, { hear: EBIDORI_HEAR, falloff: 1, distOf: (f, sabDir) => f.dir.angleTo(sabDir) * R_C })

// 紙ヒコーキ（my-3d-parts/parts/kamihikouki.js の 3D モデル。kamihikouki.js）: 全長 3m、青・オレンジ・緑を高い帯に 40 機ずつ・低い帯に 20 機ずつ星じゅうの空に飛ばす（2〜3 m/s）
//   機ごとに決めた標高を真ん中に、ゆったり上がり下がりしながら、ゆるく曲がって飛ぶ（地面は測らない）
//     高い帯：標高 65〜195m・幅 10m（いちばん高い山より上だけを飛ぶ）/ 低い帯：標高 6〜9m・幅 2m（地面の近く。山や建物には埋まる）
const kamihikoukis = createKamihikoukiFlyers({
  scene, length: 3, seaLevel: R_OCEAN,
  bands: [{ ...KAMIHIKOUKI_BANDS.high, perColor: 40 }, { ...KAMIHIKOUKI_BANDS.low, perColor: 20 }],
})

// 蝶々（my-3d-parts/parts/chou.js の平らな五角形 6 枚。chouFlight.js）: 幅 1.2m を 5 色 20 匹ずつ（黒・白・黄・水色・ピンク）、星じゅうの低い所（標高 5〜7m・陸の上 2〜4m）をひらひら飛ばす
//   花壇（柵 saku_1 の囲い。lat=-5.6, lon=100.0、約42m × 31m）の上には、いつも 2 匹（CHOU_FLIGHT.GARDEN）が真ん中から CHOU_GARDEN_R (m) の内側を飛んでいる
//   数・速さ・高さ・色は chouFlight.js の CHOU_FLIGHT、羽ばたきは chou.js の CHOU_FLAP
const CHOU_GARDEN_R = 12
const _chouGardenDir = dirOf(-5.6, 100.0)
const chous = createChouFlyers({ scene, seaLevel: R_OCEAN, gardens: [{ dir: _chouGardenDir, ground: groundAt(_chouGardenDir), radius: CHOU_GARDEN_R }] })

// 光の粒のヤナギ（yanagi.js）: クラゲの触手と同じ作りの、光の粒のヤナギ。sabちゃんが通るとすだれがよける
//   YANAGI_ROWS の列ごとに、点を順に大円で結んだ線の上へ、始点から YANAGI_GAP (m) ごとに植える
//   海（地面が海面 + YANAGI_SHORE より低い所）には植えない。木の形は読み込むたびにランダム
const YANAGI_ROWS = [
  [{ lat: 44, lon: -116 }, { lat: 29, lon: -116 }, { lat: 23, lon: -131 }],
  [{ lat: 40, lon: 114 }, { lat: 46, lon: 120 }, { lat: 54, lon: 137 }, { lat: 54, lon: 159 }, { lat: 38, lon: 159 }],
  [{ lat: 30, lon: -95 }, { lat: 44, lon: -95 }],
  [{ lat: -29, lon: 114 }, { lat: -39, lon: 96 }],
  [{ lat: 73, lon: 11 }, { lat: 63, lon: 71 }],
  [{ lat: -16, lon: 6 }, { lat: -36, lon: 6 }, { lat: -56, lon: 25 }, { lat: -60, lon: 25 }, { lat: -60, lon: 42 }],
]
const YANAGI_GAP = 20, YANAGI_SHORE = 0.5
const yanagis = []
const yanagiDirs = []   // ヤナギを植えた所（木を植えるときに避ける。trees.js）
for (const row of YANAGI_ROWS) {
  let next = 0, start = 0   // 次に植える所・この区間の始まり（列の始点から線に沿って m）
  for (let i = 0; i + 1 < row.length; i++) {
    const A = dirOf(row[i].lat, row[i].lon), B = dirOf(row[i + 1].lat, row[i + 1].lon)
    const arc = A.angleTo(B), len = arc * R_C
    const end = start + len + (i + 2 === row.length ? 0.01 : -0.01)   // 終点にはぴったり植わるように
    for (; next <= end; next += YANAGI_GAP) {
      const s = (next - start) / len
      const dir = A.clone().multiplyScalar(Math.sin((1 - s) * arc)).addScaledVector(B, Math.sin(s * arc)).normalize()
      const ground = groundAt(dir)
      if (ground >= R_OCEAN + YANAGI_SHORE) {
        yanagis.push(createYanagi({ scene, dir, ground, windAxis: cloudOrbitAxis }))   // 雲の流れていく向きになびく
        yanagiDirs.push(dir)
      }
    }
    start += len
  }
}
const _yanFeet = new THREE.Vector3(), _yanTop = new THREE.Vector3()

// 杖（my-3d-parts/parts/tsue.js）: TSUE_LINES の線ごとに、始点から TSUE_GAP (m) ごとに植える
//   線は 2 点を結ぶ大円。along: 'lat' の線は大円でなく、緯度の円に沿って経度を進める（両端の緯度は同じにする）
//   flip: true の線は杖を上の軸まわりに 180° 回して、葉を逆の側へ向ける
// 高さ TSUE_H (m)。地面に TSUE_SINK だけ埋め、正面（+z）を線の進む向きへそろえる。動かないので 1 本 1 メッシュ
// 太陽の当たる側（x > 0）にあれば影を落とす。影は受けない（ランドマークと同じ）
// tsueTops: 杖のてっぺんの位置（列ごと）。アオミノウミウシがとまる（aominoumiushiFlight.js）
const tsueTops = []
{
  const TSUE_LINES = [
    { from: { lat: 50, lon: -166 }, to: { lat: 30, lon: -139 } },
    { from: { lat: 61, lon:  162 }, to: { lat: 61, lon:  100 }, along: 'lat' },
    { from: { lat: -32, lon: -136 }, to: { lat: -51, lon: -147 }, flip: true },
    { from: { lat: -7.6, lon: 174 }, to: { lat: -7.6, lon: 141 }, along: 'lat', flip: true },
  ]
  const TSUE_GAP = 40, TSUE_H = 9, TSUE_SINK = 0.3
  const RL = R_C + LAND_LIFT   // 間隔は陸の高さで測る
  const _m = new THREE.Matrix4(), _side = new THREE.Vector3()
  const plant = (dir, fwd, name, flip) => {
    const tsue = createTsue({ height: TSUE_H })
    tsue.name = name
    fwd.addScaledVector(dir, -fwd.dot(dir)).normalize()   // 線の進む向き（地面に接する）
    if (flip) fwd.negate()
    _side.crossVectors(dir, fwd).normalize()             // +x
    tsue.quaternion.setFromRotationMatrix(_m.makeBasis(_side, dir, fwd))
    tsue.position.copy(dir).multiplyScalar(groundAt(dir) - TSUE_SINK)
    tsue.traverse(o => { if (o.isMesh) { o.castShadow = tsue.position.x > 0; o.receiveShadow = false } })
    scene.add(tsue)
    treeObstacles.push(tsue)
    tsueTops[tsueTops.length - 1].push(tsue.position.clone().addScaledVector(dir, TSUE_H))
  }
  let n = 0
  for (const { from, to, along, flip } of TSUE_LINES) {
    tsueTops.push([])
    if (along === 'lat') {
      const dLon = to.lon - from.lon, sign = Math.sign(dLon)
      const step = TSUE_GAP / (RL * Math.cos(from.lat * Math.PI / 180)) * 180 / Math.PI   // 40m ぶんの経度（度）
      for (let i = 0; i * step <= Math.abs(dLon); i++) {
        const lon = from.lon + sign * i * step
        const dir = dirOf(from.lat, lon)
        plant(dir, dirOf(from.lat, lon + sign * 0.01).sub(dir), `杖 ${++n}`, flip)
      }
    } else {
      const a = dirOf(from.lat, from.lon), b = dirOf(to.lat, to.lon)
      const axis = new THREE.Vector3().crossVectors(a, b).normalize()
      const total = a.angleTo(b)
      for (let i = 0; i * TSUE_GAP / RL <= total; i++) {
        const dir = a.clone().applyAxisAngle(axis, i * TSUE_GAP / RL)
        plant(dir, new THREE.Vector3().crossVectors(axis, dir), `杖 ${++n}`, flip)
      }
    }
  }
}

// 枝（my-3d-parts/parts/eda.js）: 北極の上空に、地面と平行に寝かせて浮かべる
//   作業台の +z（正面）を下（地面）へ向ける。EDA_SCALE 倍（モデルの主枝の長さ 5 → 約 5×EDA_SCALE m）、地面から EDA_ALT (m) の高さ
//   EDA_SPIN は上の軸まわりの向き（度）。動かないので 1 メッシュ。影は落とさない
let edaBranch
{
  const EDA_SCALE = 24, EDA_ALT = 400, EDA_SPIN = 0
  const up = new THREE.Vector3(0, 1, 0)
  const eda = createEda({ scale: EDA_SCALE })
  eda.name = 'eda'
  eda.rotation.set(Math.PI / 2, THREE.MathUtils.degToRad(EDA_SPIN), 0, 'YXZ')   // +z → -y（下）
  eda.position.copy(up).multiplyScalar(groundAt(up) + EDA_ALT)
  eda.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false } })
  scene.add(eda)
  edaBranch = eda
}

// 枝にとまる鳥（birdFlight.js）: 鳥が枝の主枝にしばらくとまり、coccolith を大円に沿って一周して、またとまる
//   群れごとに大きさ・色・とまり場所の組（eda.js の PERCH_TS）を決める。群れごとにまとめて描く（描画 3 回ずつ）
const BIRD_BLUE = '#5a7e9c', BIRD_PINK = '#a87485'
const birdFlocks = [
  createBirdFlock({ scene, eda: edaBranch, count: 36, length: 5, set: 0, seed: 1 }),   // 白い鳥（とまり場所の組 0 は 36 か所）
  createBirdFlock({ scene, eda: edaBranch, count: 24, length: 3, set: 1, seed: 2,      // 青い鳥（頭・翼・尾羽）。とまり場所の組 1 は 24 か所
    colors: { '頭': BIRD_BLUE, '翼': BIRD_BLUE, '尾羽': BIRD_BLUE } }),
  createBirdFlock({ scene, eda: edaBranch, count: 32, length: 3, set: 2, seed: 3,      // ピンクの鳥（頭・翼・尾羽）。脇枝・先の二股にとまる（とまり場所の組 2 は 32 か所）
    colors: { '頭': BIRD_PINK, '翼': BIRD_PINK, '尾羽': BIRD_PINK } }),
]

// 螺旋階段の板にとまるミクロラプトル（microraptorFlight.js）: 毎時 0〜5 分は板の真ん中にとまり、残りの 55 分は星を広く飛び回って戻る。高さ 8m
const microraptor = createMicroraptorTour({ plank: rasenPair.plank })
// アオミノウミウシ（aominoumiushiFlight.js）: 50 分ごとに 10 分は休み、40 分は 1 匹ずつ別の道で星を周遊して戻る。幅 2m・40 匹まとめて描く（描画 5 回）
//   螺旋階段の板の欄干の柱の玉に 20 匹（高く飛ぶ）、地上のライトの頭に 12 匹・昼の側の道沿いの杖のてっぺんに 8 匹（とまる所の高さ＋2m の低い所を飛ぶ。地面は測らない）
const aominoumiushi = createAominoumiushiTour({ plank: rasenPair.plank, lamps, tsues: tsueTops })
// アオミノウミウシの鳴き声（critterVoice.js・sfx.js の aomiCall）: カニたちと同じく 5 分くらいに 1 回・5m の内側に入ったら 1 回。空を飛ぶので AOMI_HEAR (m) まで聞こえる。距離は sabちゃんとのまっすぐな距離
const AOMI_HEAR = 50
const _aomiPos = new THREE.Vector3()
//   近づいたら鳴く判定は、空の上にいてまっすぐな距離では届かないので、真下の地面に沿った距離が AOMI_NEAR (m) 以内で鳴く
const AOMI_NEAR = 10
const _aomiWorld = b => _aomiPos.copy(b.pos).applyMatrix4(aominoumiushi.group.matrixWorld)
const aomiVoices = createCritterVoices(aominoumiushi.birds, sfx.aomiCall, {
  hear: AOMI_HEAR,
  near: AOMI_NEAR,
  falloff: 1,   // 遠くでも聞こえるよう、離れたときの下がり方をゆるやかに
  distOf: b => _aomiWorld(b).distanceTo(sabchan.group.position),
  nearDistOf: (b, sabDir) => _aomiWorld(b).angleTo(sabDir) * R_C,
})

// 空を飛ぶドット絵スプライト（pixelSprite.js）: pixelArt/flyers/ の絵を全部読み込み、雲より上を count 機ずつ飛ばす
// 絵を足すときは scripts/import-sprite.mjs で書き出す（名前に 真下・下方・水平・上から があれば flyers/ に入る）
const FLYER_H = R_C + LAND_LIFT + 80   // 飛ぶ高さ（惑星中心から m。陸から 80m、雲生き物より 70m 上）
const spriteFlyers = Object.values(import.meta.glob('./pixelArt/flyers/*.js', { eager: true, import: 'default' }))
  .map(art => createPixelSpriteFlyers({
    scene, art, count: art.count, dot: SPRITE_DOT * (art.scale ?? 1), speed: SPEED * 0.6, altitude: FLYER_H,
  }))

// 地球儀のような大きな球（bigSphere.js）: 星の表面をらせんを描いて南極と北極の間を行き来しながら、45° 傾けた軸で自転する
//   sphere: 経度 0 から出て、北へ進むとき経度が増える向きに 4 周するらせん
//   sphere2: 逆回り（経度が減る向き）のらせん。1 周（南極 → 北極 → 南極）の半分ずらす（sphere が南極にいるとき北極にいる）。外側は黒ではなく #ffeabd。速さは 0.8m/s（sphere は 1m/s）
//   sphere3: 半径 100m のワイヤーフレーム（線は #204691・不透明度 0.5）。sphere と同じらせんを 0.6m/s で進む。下 60% を埋め（中心は地面より下）、自転しない（極の軸は真上）。中に入っても霧・空は変えない
//   sky: カメラが球の中にいるときの空（背景）の色。霧はかけない
const sphere3 = createBigSphere({ scene, name: 'sphere3', lon: 0, turns: 4, phase: 0, speed: 0.6, radius: 100, wireframe: true, opacity: 0.5, color: '#204691', bury: 0.6, tilt: 0, spin: 0 })
// sphere3 の中にカメラがいる間は、世界をぜんぶワイヤーフレームで描く（線の引き方を変えるだけでシェーダーは増えない）
//   切り替えるときにシーンのマテリアルを集め直す（あとから出てくるもの（泡玉など）も入る）。もともとワイヤーフレームのものは触らない
let worldWireframe = false
const _wireMats = new Set()
function setWorldWireframe(on) {
  if (on === worldWireframe) return
  worldWireframe = on
  if (on) {
    scene.traverse(o => {
      if (!o.isMesh || o === polarSky) return   // 昼側の空は線にしない
      for (const m of [o.material].flat()) if (m && 'wireframe' in m && !m.wireframe) { m.wireframe = true; _wireMats.add(m) }
    })
  } else {
    for (const m of _wireMats) m.wireframe = false
    _wireMats.clear()
  }
}
// sphere4: 線が #592538（不透明度 0.5）のワイヤーフレームの球。大きさ（半径 100m）・埋める量（60%）は sphere3 と同じ、自転は sphere と同じ（45° 傾き・10 分で 1 回転）
//   sphere2 と同じ向きの逆回りのらせんを、経度 90 から出て 1 周の 4 分の 1 ずらし、0.9m/s で進む
//   中にカメラがいる間は、画面（3D の絵の canvas）に CSS の sepia フィルターをかけて景色をセピア色にする（シェーダーは増えない。HUD やボタンにはかからない）
//   画質も落とす：描く解像度を SPHERE4_PIXEL_RATIO（CSS の 1 ピクセルあたり）にして、canvas を引き伸ばすときにぼかさず四角いドットのまま拡大する
const sphere4 = createBigSphere({ scene, name: 'sphere4', lon: 90, turns: -4, phase: 0.25, speed: 0.9, radius: 100, wireframe: true, opacity: 0.5, color: '#592538', bury: 0.6 })
const SPHERE4_PIXEL_RATIO = 0.25   // 4×4 ピクセルで 1 ドット
let sepiaOn = false, normalPixelRatio = 1
function setSepia(on) {
  if (on === sepiaOn) return
  sepiaOn = on
  canvas.style.filter = on ? 'sepia(1)' : ''
  canvas.style.imageRendering = on ? 'pixelated' : ''
  if (on) normalPixelRatio = renderer.getPixelRatio()
  renderer.setPixelRatio(on ? SPHERE4_PIXEL_RATIO : normalPixelRatio)
}
const bigSpheres = [
  { ...createBigSphere({ scene, name: 'sphere',  lon: 0, turns: 4,  phase: 0 }), sky: _bgColorNormal },
  { ...createBigSphere({ scene, name: 'sphere2', lon: 0, turns: -4, phase: 0.5, color: '#ffeabd', speed: 0.8 }), sky: new THREE.Color(0x6b7be3) },
]

// 多角形ドーム（coccolith.js の DOME）の中の空: ドームの内側と同じ、上 DOME.TOP → 下 DOME.BOTTOM のグラデーション
//   カメラを中心にした大きな球の裏面に頂点の色で塗り、ほかのものより先に（奥行きを見ずに）描いて、空の代わりにする
//   色はドームの中心から見た高さの角度で決める（ドームの面の高さ y = R・sin(仰角) を、ドームと同じ式で色にする）。地平線より下は BOTTOM
//   ドームの内側の面は外してあるので、中からは外の景色が見え、その向こうがこの空になる
//   マテリアルは外したドームの内側と同じ組み合わせ（MeshBasicMaterial・頂点の色・裏面）なので、シェーダーは増えない
const domeUp = dirOf(DOME.lat, DOME.lon)
const domeCenter = domeUp.clone().multiplyScalar(R_C + LAND_LIFT - DOME.SINK)
const domeSky = (() => {
  const geo = new THREE.SphereGeometry(1, 24, 16)
  const pos = geo.attributes.position
  const col = new Float32Array(pos.count * 3)
  const top = new THREE.Color(DOME.TOP), bottom = new THREE.Color(DOME.BOTTOM), c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((DOME.R - DOME.R * Math.max(0, pos.getY(i))) / (DOME.R - DOME.SINK), 0, 1)
    c.copy(top).lerp(bottom, t).toArray(col, i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthTest: false, depthWrite: false }))
  m.name = 'domeSky'
  m.scale.setScalar(1000)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), domeUp)
  m.renderOrder = -1000
  m.frustumCulled = false
  m.visible = true   // 起動時のまとめてのコンパイル（compileAsync は見えるものだけ）に入れる。最初のフレームで中にいなければ隠す
  scene.add(m)
  return m
})()
// 昼側の空のグラデーション: 地平線（いつもの背景の色）→ 真上（背景の色に、真上の色 ÷ 地平線の色 を色ごとにかけたもの）
//   かけ算にしているので、太陽から離れて背景が暗くなっていても、地平線と真上の明るさの比は青空そのままで、同じくらいはっきり見える
//   カメラを中心に、真上を星の外向きにした球の裏面に頂点の色で塗る。色が変わったときだけ塗り直す
//   いつものカメラでは地平線の上 20° くらいまでしか空が映らないので、地平線の上 POLAR_SKY_TOP_DEG で真上の色に届かせる（地平線の近くほど早く変わる）
//   マテリアルは domeSky と同じ組み合わせなのでシェーダーは増えない。霧のかからない近さ（半径 100m・霧は 250m から）に置き、奥行きを見ずにいちばん先に描く
const POLAR_SKY_TOP_DEG = 30   // 地平線の上この角度で真上の色になる
const polarSky = (() => {
  const geo = new THREE.SphereGeometry(1, 24, 48)   // 縦に細かく（3.75° ごと）して、地平線の近くの変わり目をなめらかに
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3))
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthTest: false, depthWrite: false }))
  m.name = 'polarSky'
  const pos = geo.attributes.position
  m.userData.t = Float32Array.from({ length: pos.count }, (_, i) => {   // 頂点ごとの真上の色の割合
    const t = Math.min(1, Math.asin(Math.max(0, pos.getY(i))) / THREE.MathUtils.degToRad(POLAR_SKY_TOP_DEG))
    return 1 - (1 - t) * (1 - t)
  })
  m.scale.setScalar(100)
  m.renderOrder = -1000
  m.frustumCulled = false
  m.visible = false
  scene.add(m)
  return m
})()
const _psBottom = new THREE.Color(), _psTop = new THREE.Color(), _psC = new THREE.Color(), _psUp = new THREE.Vector3(0, 1, 0), _psDir = new THREE.Vector3()
function updatePolarSkyMesh(bottom, w) {
  polarSky.position.copy(camera.position)
  polarSky.quaternion.setFromUnitVectors(_psUp, _psDir.copy(camera.position).normalize())
  // 真上 = 地平線 × lerp(1, 真上の色 ÷ 地平線の色, w)（色ごと）
  const r = (top, base) => 1 + (top / Math.max(base, 1e-4) - 1) * w
  _psC.setRGB(bottom.r * r(_fogColorPolarTop.r, _fogColorPolar.r), bottom.g * r(_fogColorPolarTop.g, _fogColorPolar.g), bottom.b * r(_fogColorPolarTop.b, _fogColorPolar.b))
  if (_psBottom.equals(bottom) && _psTop.equals(_psC)) return
  _psBottom.copy(bottom); _psTop.copy(_psC)
  const ts = polarSky.userData.t, col = polarSky.geometry.attributes.color
  for (let i = 0; i < ts.length; i++) _psC.copy(_psBottom).lerp(_psTop, ts[i]).toArray(col.array, i * 3)
  col.needsUpdate = true
}

// 霧を消して空を変える場所（カメラが中にいるとき）。sky は空の色、skyMesh は空の代わりに描くメッシュ
const skyZones = [
  ...bigSpheres,
  { contains: p => p.distanceTo(domeCenter) < DOME.R, sky: new THREE.Color(DOME.BOTTOM), skyMesh: domeSky },
]

// 木（trees.js の TREE_PLANTINGS）: 緑の地面の、道でも建物の足もとでもないところにまとめて植える。ほかのものを置き終わってから植える
//   TREE_AVOID_GAP (m) あけて避けるもの（外接球では測れないので場所を渡す）
//     土手（裾の角まで）・gondola の通り道（楕円と、GONDOLA_TOURS の道。体のいちばん遠い縁まで）・ヤナギ（垂れた枝の先まで YANAGI_REACH）
const TREE_AVOID_GAP = 5, YANAGI_REACH = 6
plantTrees({
  scene, obstacles: treeObstacles, surface: terrainSurface, landColors: [new THREE.Color(LAND_COLOR), new THREE.Color(LAND_COLOR_N)],
  avoid: [
    ...doteSpots.map(({ dir, r }) => ({ dirs: [dir], r: r + TREE_AVOID_GAP })),
    { dirs: [gondolaTrackDirs(R_C + LAND_LIFT), ...GONDOLA_TOURS.map(p => tourTrackDirs(p, R_C + LAND_LIFT, 2))].flat(), r: GONDOLA_REACH + TREE_AVOID_GAP },
    { dirs: yanagiDirs, r: YANAGI_REACH + TREE_AVOID_GAP },
  ],
})

// 自分の影を受けない：影を落とすものは、影を受けない（自分の体に自分の影が落ちると、細かい形の上でジャギジャギの影になる）
//   ここまでにシーンに置いたもの全部に効かせる。地表・海など星ほどの大きさのもの（外接球の半径が 200m より大きい）は影を受けたままにする
//   このあとで足すもの（建物の中・あとから作るもの）は、作るところで castShadow なら receiveShadow = false にする
{
  const s = new THREE.Sphere()
  scene.updateMatrixWorld(true)
  scene.traverse(o => {
    if (!o.isMesh || !o.castShadow || !o.receiveShadow) return
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
    if (s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld).radius > 200) return
    o.receiveShadow = false
  })
}

// 地平線の向こう（星の裏）に隠れたものを描かない（horizonCull.js）。星はいちばん低い海底（356m）より少し小さい球とみなす
// 地形メッシュは地面を測るレイキャストに使うので隠さない
const horizonCull = createHorizonCull({ scene, radius: R_C - 4, exclude: new Set(terrainMeshes) })
// まとめて描く生き物の群れも、画面の外・星の裏の 1 匹ずつを描かない（instanceCull.js）
const instanceCull = createInstanceCull({
  radius: R_C - 4,
  groups: [bluedogs, baibais, sneakers, ebidoris, kanis, kabutomushis, ...birdFlocks].map(s => s.group),
})

function animate() {
  requestAnimationFrame(animate)
  const now = performance.now()
  // rAF の間隔は少しゆらぐので、ぴったり FRAME_MS で比べると 60Hz の画面で 1 フレーム余計に待つことがあり（33ms と 50ms が混ざる）カクつく。少し手前で通す
  if (now - prev < FRAME_MS - 4) return
  const dt  = Math.min((now - prev) / 1000, 0.05)
  prev = now
  fpConfetti.points.visible = false   // 屋外（俯瞰でない）のときだけ、下のカメラのところで見せる
  const k30 = dt * TARGET_FPS   // 30fps のときの 1 フレームぶんを 1 とした進み（下の速さは 30fps で 1 フレームあたりの値）

  for (const c of closets) c.userData.update(dt)   // クローゼットの扉
  updateClosetMirrors(dt)   // クローゼットの鏡の映り込み（近づくと明転）

  // veth 自転 + 公転（2時間で1周）
  veth.rotation.y += 0.003 * k30
  vethOrbitGroup.rotateY((Math.PI * 2 / VETH_ORBIT_PERIOD) * dt)
  for (const bs of bigSpheres) bs.update()
  sphere3.update()
  setWorldWireframe(sphere3.contains(camera.position))
  sphere4.update()
  setSepia(sphere4.contains(camera.position))

  // 海面球: veth方向へ TIDE_SHIFT ずらす（潮汐効果）
  veth.getWorldPosition(_vethWorldPos)
  oceanMesh.position.copy(_vethWorldPos).normalize().multiplyScalar(TIDE_SHIFT)

  // 雲: 地表上を周回
  cloudGroup.rotateOnWorldAxis(cloudOrbitAxis, 0.00075 * k30)
  for (const { grp, axis, speed } of flatCloudGroups) {
    grp.rotateOnWorldAxis(axis, speed * k30)
  }

  // 雲生き物: 軌道更新 + 向き更新（local +X → 進行方向）
  for (const c of creatures) {
    c.angle += c.speed * k30
    _crQuat.setFromAxisAngle(c.axis, c.angle)
    _crPos.set(0, c.h, 0).applyQuaternion(_crQuat)
    c.mesh.position.copy(_crPos)
    _crUp.copy(_crPos).normalize()
    _crFwd.crossVectors(c.axis, _crUp).normalize()  // 接線 = 進行方向
    _crZ.crossVectors(_crUp, _crFwd)                // 右手系: Y×Z=X → crUp×crFwd
    _crMat.makeBasis(_crZ, _crUp, _crFwd)           // +X=横, +Y=惑星法線, +Z=進行方向
    c.mesh.setRotationFromMatrix(_crMat)
  }

  lightHeads.update(dt, now)

  // gondola・gondeer を動かす。前のフレームからの回転（惑星中心まわり。ride.delta）で、乗っている sabちゃんを一緒に運ぶ（通常モードのところで当てる）
  for (const ride of rides) ride.update()

  // ハンドル入力（入力し始めはゆっくり）
  joyYawHeld   = Math.abs(vJoy.rx) > 0.05 ? joyYawHeld   + dt : 0
  joyPitchHeld = Math.abs(vJoy.ry) > 0.05 ? joyPitchHeld + dt : 0
  const joyYaw   = vJoy.rx * joyRamp(JOY_RAMP_YAW,   joyYawHeld)
  const joyPitch = vJoy.ry * joyRamp(JOY_RAMP_PITCH, joyPitchHeld)

  // ジャイロの向きの変化（主観のときだけ使う。使わないときも読み捨てて溜めない）
  const gyroD = takeGyroDelta()

  // 視点切り替えのカットが終わったら切り替える（倍率は切り替え先の 1 倍から）
  if (viewCut) {
    viewCut.t += dt
    if (viewCut.t >= VIEW_CUT_TIME) {
      viewCut = null
      toggleOverview()
      camera.zoom = 1
      camera.updateProjectionMatrix()
      fadeEl.style.opacity = 1   // 切り替えたフレームは真っ黒のまま。ここから VIEW_CUT_FADE_OUT 秒で明るくする
      viewFadeOutT = 0
    } else {
      // 切り替える直前のフレーム（あと dt で終わる）でちょうど真っ黒になるように
      fadeEl.style.opacity = Math.min(1, Math.max(0, (viewCut.t - (VIEW_CUT_TIME - VIEW_CUT_FADE)) / Math.max(0.01, VIEW_CUT_FADE - dt)))
    }
  } else if (viewFadeOutT !== null) {
    viewFadeOutT += dt
    if (viewFadeOutT >= VIEW_CUT_FADE_OUT) {
      viewFadeOutT = null
      fadeEl.style.opacity = 0
      requestAnimationFrame(() => { fadeEl.style.transition = '' })   // ドアの暗転用の transition は次のフレームで戻す
    } else {
      fadeEl.style.opacity = 1 - viewFadeOutT / VIEW_CUT_FADE_OUT
    }
  }

  // ズーム: 俯瞰・屋外の主観では目標の倍率へなめらかに寄せ、それ以外ではすぐ 1 倍に戻す
  // 俯瞰→主観のカット中は、カットを始めたときの倍率から真ん中へ寄る
  if (viewCut && !viewCut.toOverview) {
    camera.zoom = viewCut.z0 * (1 + (VIEW_CUT_ZOOM - 1) * viewCutEase())
    camera.updateProjectionMatrix()
  } else {
    const zt = zoomable() && ovZoomOn ? OV_ZOOM : 1
    if (camera.zoom !== zt) {
      const z = zoomable() ? camera.zoom + (zt - camera.zoom) * (1 - Math.exp(-OV_ZOOM_SPD * dt)) : zt
      camera.zoom = Math.abs(z - zt) < 0.002 ? zt : z
      camera.updateProjectionMatrix()
    }
  }

  // 視点ごとのハンドルの反転設定（HUD の歯車。settings.js）
  if (interior) {
    const inv = firstPerson ? handleInvert.fp : handleInvert.inBack
    updateInterior(dt, now, joyYaw * invSign(inv.x), joyPitch * invSign(inv.y), gyroD)
  } else if (overviewMode) {
    // --- 俯瞰モード: A/D/Q/E で水平回転、↑↓ で仰俯角 ---
    // ハンドルの横方向は A/D キーと逆向きに回す（上下はキーと同じ向き）
    const ovInv = handleInvert.overview
    const ovTurnIn  = (keys['KeyA'] || keys['KeyQ'] ? 1 : 0) - (keys['KeyD'] || keys['KeyE'] ? 1 : 0) + joyYaw * invSign(ovInv.x)
    const ovPitchIn = (keys['ArrowUp'] ? 1 : 0) - (keys['ArrowDown'] ? 1 : 0) - joyPitch * invSign(ovInv.y)
    const ovSpd = OV_SPD / camera.zoom   // 寄っているときは画面の動きが速く見えないよう、回す速さを倍率で割る
    if (Math.abs(ovTurnIn)  > 0.01) ovYaw   += ovSpd * dt * Math.max(-1, Math.min(1, ovTurnIn))
    if (Math.abs(ovPitchIn) > 0.01) ovPitch  = Math.max(OV_PITCH_MIN, Math.min(OV_PITCH_MAX, ovPitch + ovSpd * dt * Math.max(-1, Math.min(1, ovPitchIn))))

    const cx = OVERVIEW_DIST * Math.cos(ovPitch) * Math.sin(ovYaw)
    const cy = OVERVIEW_DIST * Math.sin(ovPitch)
    const cz = OVERVIEW_DIST * Math.cos(ovPitch) * Math.cos(ovYaw)
    camera.position.set(cx, cy, cz)
    camera.up.set(0, 1, 0)
    camera.lookAt(0, 0, 0)

    // カメラ→惑星中心レイの地表ヒット点に sabちゃんを配置
    raycaster.set(camera.position, _ovRayDir.copy(camera.position).negate().normalize())
    _groundHits.length = 0
    raycaster.intersectObjects(terrainMeshes, false, _groundHits)
    if (_groundHits.length > 0) {
      const hp = _groundHits[0].point
      const hn = _ovN.copy(hp).normalize()
      const sf = _ovF.copy(pFwd).addScaledVector(hn, -pFwd.dot(hn))
      if (sf.lengthSq() < 1e-6) sf.set(1, 0, 0).addScaledVector(hn, -hn.x)
      sf.normalize()
      sabchan.group.setRotationFromMatrix(_rotM.makeBasis(_ovR.crossVectors(hn, sf), hn, sf))
      sabchan.group.position.copy(hn).multiplyScalar(hp.length() + SAB_FOOT_OFFSET)
      if (sorenOn) soren.update(dt, { ground: -SAB_FOOT_OFFSET })
    }
  } else {
    // --- 通常モード: sabちゃん追従3人称 ---
    _daibaPrev.copy(pDir)
    if (rideUnder) { pDir.applyQuaternion(rideUnder.delta).normalize(); pFwd.applyQuaternion(rideUnder.delta).normalize() }
    const da = (SPEED * walkK(now / 1000) / R_C) * dt * (rasenOn ? RASEN_SPEED_K : 1) * (funes.riding ? RIDE_SPEED_K : 1)   // 螺旋階段の段の上・ボートに乗っている間はゆっくり

    const backInv = outdoorView.fp ? handleInvert.outFp : handleInvert.back
    const turnIn = (keys['KeyQ'] ? 1 : 0) - (keys['KeyE'] ? 1 : 0) - joyYaw * invSign(backInv.x)
    const zSpd = 1 / camera.zoom   // 主観で寄っているときは回す速さを倍率で割る（後ろからは常に 1 倍）
    if (Math.abs(turnIn) > 0.01) { pFwd.applyAxisAngle(pDir, TURN_SPD * zSpd * dt * Math.max(-1, Math.min(1, turnIn))); pFwd.normalize() }
    const swTurn = swipeWalk.takeTurn(dt)   // 地面をつかむスワイプを斜めになでたときに曲がる（swipeWalk.js）
    if (swTurn !== 0) { pFwd.applyAxisAngle(pDir, swTurn); pFwd.normalize() }
    if (outdoorView.fp) {
      pFwd.applyAxisAngle(pDir, gyroD.yaw)
      outFpPitch = Math.max(-FP_PITCH_MAX, Math.min(FP_PITCH_MAX, outFpPitch + gyroD.pitch))
    }

    const fbIn = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0) - vJoy.ly
    const rasenSteered = Math.abs(fbIn) > 0.01 && Math.abs(turnIn) <= 0.01 && rasenSteer(dt)   // 螺旋階段・板の上では向きを螺旋・板に沿わせる
    const camYawTarget = rasenSteered ? RASEN_CAM_YAW * _rasenCoreSide : 0   // 段の上をまっすぐ上り下りしているあいだは視点を芯柱の側へ
    rasenCamYaw += (camYawTarget - rasenCamYaw) * (1 - Math.exp(-dt / RASEN_CAM_TAU))
    const axisWS = _sabRight.crossVectors(pDir, pFwd)
    if (Math.abs(fbIn) > 0.01) { pDir.applyAxisAngle(axisWS, da * Math.max(-1, Math.min(1, fbIn))); pDir.normalize() }
    const lrIn = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0) + vJoy.lx
    sabMoveIn = Math.min(1, Math.max(Math.abs(fbIn), Math.abs(lrIn)))
    if (Math.abs(lrIn) > 0.01) { pDir.applyAxisAngle(pFwd,   da * Math.max(-1, Math.min(1, lrIn))); pDir.normalize() }
    else if (rasenSteered) rasenHold()   // 左右に動かしていなければ、芯からの距離・板の中心線からの距離を変えずに進む
    // 地面をつかんで進むスワイプ（swipeWalk.js）。指を動かした分そのまま進むので、螺旋階段でもゆっくりにしない
    const swAdv = swipeWalk.take(dt)
    if (swAdv !== 0) {
      pDir.applyAxisAngle(axisWS, swAdv / R_C); pDir.normalize()
      if (dt > 0) sabMoveIn = Math.max(sabMoveIn, Math.min(1, Math.abs(swAdv) / (SPEED * moveSpeed.k * dt)))
    }

    benchSnap(dt, Math.abs(fbIn) > 0.01 || Math.abs(lrIn) > 0.01 || swAdv !== 0)   // ベンチの上では真ん中へ少し吸い付き、低くなる
    resolveColliders()
    daibaStepGuard()   // 台場の上で高すぎる段差へは上がらない
    { const d = nearDoor(); if (d?.auto && !transitioning) enterInterior(d) }   // 近づいたら自動で入るドア
    rasenKeepInside()
    for (const ride of rides) ride.collide?.(pDir, COLLIDER_MARGIN + SAB_BODY_R)   // gondeer のティアラ（橋の手すりと同じ余白）

    pFwd.addScaledVector(pDir, -pFwd.dot(pDir))
    pFwd.normalize()

    // ↑↓ / 右ジョイスティック Y でカメラ仰角を操作
    // 後ろからは、ハンドルを上に倒すとカメラが下がって見上げる（↑キーとは逆向き）。主観は室内と同じく上に倒すと見上げる
    if (outdoorView.fp) {
      const pitchIn = (keys['ArrowUp'] ? 1 : 0) - (keys['ArrowDown'] ? 1 : 0) - joyPitch * invSign(backInv.y)
      if (Math.abs(pitchIn) > 0.01) outFpPitch = Math.max(-FP_PITCH_MAX, Math.min(FP_PITCH_MAX, outFpPitch + PITCH_SPD * zSpd * dt * Math.max(-1, Math.min(1, pitchIn))))
    } else {
      const pitchIn = (keys['ArrowUp'] ? 1 : 0) - (keys['ArrowDown'] ? 1 : 0) + joyPitch * invSign(backInv.y)
      if (Math.abs(pitchIn) > 0.01) pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, pitch + PITCH_SPD * dt * Math.max(-1, Math.min(1, pitchIn))))
    }

    // --- sabちゃん配置 ---
    // 見た目の向きとカメラの向き（ふだんは進む向き pFwd。螺旋階段を上り下りしているあいだは芯柱の側へ rasenCamYaw 回す）
    _camFwd.copy(pFwd).applyAxisAngle(pDir, rasenCamYaw)
    // local Y → pDir (惑星法線=上)、local Z → _camFwd (前)
    sabchan.group.setRotationFromMatrix(_rotM.makeBasis(_sabRight.crossVectors(pDir, _camFwd), pDir, _camFwd))
    // 2分に1回、1秒かけてy軸360°スピン
    const spinPhase = (now / 1000) % 120
    if (spinPhase < 1.0 && !sorenOn) {   // Soren は回らない
      _spinQuat.setFromAxisAngle(_spinAxis, spinPhase * Math.PI * 2)
      sabchan.group.quaternion.multiply(_spinQuat)
    }

    let groundH = getSmoothGroundHeight(pDir, dt)
    // ボートに乗っている間は、ボートの底に立つ。乗り降りした瞬間の高さの差は FUNE_STEP_TAU 秒でなめらかに埋める
    const funeRiding = !!funes.riding
    if (funeRiding) groundH = funes.floorHeight() + 1
    if (funeRiding !== funeWasRiding && funeGroundPrev !== null) funeStepOffset += funeGroundPrev - groundH
    funeStepOffset *= Math.exp(-dt / FUNE_STEP_TAU)
    groundH += funeStepOffset
    funeWasRiding = funeRiding; funeGroundPrev = groundH
    // groundH は地面 +1m（getGroundHeight）なので、1m 引いて SAB_HOVER だけ浮かせる
    const sabPos  = _sabPos.copy(pDir).multiplyScalar(groundH - 1 + SAB_HOVER + SAB_FOOT_OFFSET - BENCH_SIT_DROP * benchSit)   // ベンチに吸い付いている間は低く
    const floatOffset = Math.sin(now * 0.00035) * (0.2 + (BENCH_SIT_FLOAT - 0.2) * benchSit)   // ベンチに吸い付いている間は小さく
    sabchan.group.position.copy(sabPos).addScaledVector(pDir, floatOffset)
    updateLampLight(sabPos)

    animateSabParts(now)
    if (sorenOn) {
      // 動いている向きと速さは操作から（ボートを漕いでいる間は立ったまま）
      const step = funeRiding || dt <= 0 ? 0 : da * R_C / dt
      const vx = -THREE.MathUtils.clamp(lrIn, -1, 1) * step, vz = THREE.MathUtils.clamp(fbIn, -1, 1) * step + (step ? swAdv / dt : 0)
      soren.update(dt, {
        ground: groundH - 1 - sabchan.group.position.length(), x: vx, z: vz, speed: 1, turn: -rasenCamYaw,
        seat: benchOn && sabMoveIn === 0 ? benchSeat(groundH - 1) : null,
        canLie: !funeRiding && !rideUnder && !rasenOn && !plankOn, fp: sabHidden,
      })
    }

    if (outdoorView.fp) {
      // --- 主観カメラ: 足元の地面から FP_EYE_H の高さから前を見る ---
      camera.position.copy(pDir).multiplyScalar(groundH + FP_EYE_H + fpBob(sabMoveIn, dt))
      _lookTarget.copy(_camFwd).multiplyScalar(Math.cos(outFpPitch)).addScaledVector(pDir, Math.sin(outFpPitch)).add(camera.position)
      camera.up.copy(pDir)
      camera.lookAt(_lookTarget)
      if (sorenOn) soren.lieView(camera)
    } else {
      // --- 3人称カメラ ---
      // pitch を仰角オフセットとして使用（上限・下限クランプ）
      const camAngle = Math.max(0.05, Math.min(Math.PI * 0.45, CAM_BASE_ANGLE + pitch))
      camera.position.copy(sabPos)
        .addScaledVector(_camFwd, -CAM_DIST * Math.cos(camAngle))
        .addScaledVector(pDir, CAM_DIST * Math.sin(camAngle))
      camera.up.copy(pDir)
      // 胴体あたり（頭部中心から足方向へ少し）を注視
      camera.lookAt(_lookTarget.copy(sabPos).addScaledVector(pDir, -SAB_FOOT_OFFSET * 0.4))
      camera.rotateX(CAM_LIFT)   // 見上げて sabちゃんを画面下寄りに
    }
    fpConfetti.update(now / 1000, camera, renderer, pDir, groundH, factoryParty)
  }

  // 主観→俯瞰のカット中は、いつもの位置からカメラを真上（惑星の外向き）へ上げる。向きはそのまま
  if (viewCut?.toOverview) camera.position.addScaledVector(pDir, VIEW_CUT_RISE * viewCutEase())

  // 影の範囲を sabちゃんのまわりへ（俯瞰中は惑星全体、室内は太陽がないので動かさない）
  if (overviewMode) updateSunShadow(0, 0, SHADOW_HALF_OVERVIEW)
  else if (!interior) updateSunShadow(sabchan.group.position.y, sabchan.group.position.z, SHADOW_HALF)

  // --- 北極霧（y軸頂点から20m以内で発生、35mまでフェード）---
  const polarT = overviewMode ? 0 : Math.max(0, pDir.x)
  // 3色グラデーション: #522E8E(0m) → #ca8789(70m) → 昼側の空（100m〜。#c7c3d6 ⇄ 青空 を行き来する）
  updatePolarSky()
  const polarU = polarT <= _FOG_RAMP1 ? 0 : Math.min(1, (polarT - _FOG_RAMP1) / (_FOG_RAMP2 - _FOG_RAMP1))   // 霧の色に昼側の空が混ざる割合
  if (polarT <= 0) {
    _activeFogColor.copy(_fogColorEdge)
  } else if (polarT <= _FOG_RAMP1) {
    _activeFogColor.copy(_fogColorEdge).lerp(_fogColorMid, polarT / _FOG_RAMP1)
  } else {
    _activeFogColor.copy(_fogColorMid).lerp(_fogColorPolar, polarU)
  }
  // カメラが大きな球（bigSphere.js）・ドームの中にいるときは霧をかけず、空をその場所の色（sky・skyMesh）にする
  const inSphere = skyZones.find(z => z.contains(camera.position))
  for (const z of skyZones) if (z.skyMesh) z.skyMesh.visible = z === inSphere
  if (inSphere?.skyMesh) inSphere.skyMesh.position.copy(camera.position)
  const fogT = inSphere ? 0 : polarT
  scene.fog.near = THREE.MathUtils.lerp(99999, 250, fogT)
  scene.fog.far  = THREE.MathUtils.lerp(100000, 700, fogT)
  scene.fog.color.copy(_fogColorNormal).lerp(_activeFogColor, fogT)
  if (inSphere) scene.background.copy(inSphere.sky)
  else scene.background.copy(_bgColorNormal).lerp(_activeFogColor, polarT)
  const polarSkyW = inSphere ? 0 : polarU   // 霧の色が昼側の空になっている割合（70〜100m で 0 → 1）
  polarSky.visible = polarSkyW > 0
  if (polarSky.visible) updatePolarSkyMesh(scene.background, polarSkyW)

  // --- HUD ---
  const hudCamPos = overviewMode
    ? _hudCamPos.copy(camera.position)
    : _hudCamPos.copy(pDir).multiplyScalar(R_C + 1)
  // 俯瞰中は sabちゃんではなくカメラの向き（画面の上・奥）でコンパスと veth の矢印を描く
  let hudUp = pDir, hudFwd = pFwd
  if (overviewMode) {
    camera.updateMatrixWorld()
    hudUp  = _hudUp.setFromMatrixColumn(camera.matrixWorld, 1)
    hudFwd = _hudFwd.setFromMatrixColumn(camera.matrixWorld, 2).negate()
  }
  // コンパスは「地面の法線」と「向いている方向」で方角を出す。俯瞰中は画面の真ん中の地点で、画面の上を向いている方向
  // 室内は方角がないので隠す
  if (compassEl.hidden !== !!interior) compassEl.hidden = !!interior   // 変わったときだけ書く
  if (!interior) {
    if (overviewMode) drawCompass(_hudDir.copy(camera.position).normalize(), hudUp)
    else drawCompass(pDir, pFwd)
  }
  drawVethIndicator(hudCamPos, hudUp, hudFwd, _vethWorldPos)
  {
    // 俯瞰中は画面の中心（カメラの真下 = 俯瞰を抜けたときに立つ地点）の座標を出す
    // 文字は変わったときだけ書き換える（毎フレーム書くとページのレイアウトをやり直す）
    const { lat, lon } = latLonOf(overviewMode ? _hudDir.copy(camera.position).normalize() : pDir)
    // 室内にいる間は、エリアコードと緯度経度の代わりに施設名を出す
    const area   = interior ? facilityName(interior.door.id) : getAreaCode(lat, lon)
    const latlon = interior ? '' : `  |  lat: ${lat.toFixed(1)}°  lon: ${lon.toFixed(1)}°`
    if (areaEl.textContent !== area) areaEl.textContent = area
    if (latlonEl.textContent !== latlon) latlonEl.textContent = latlon
    if (!hudReady) { coinBoxEl.classList.add('ready'); hudReady = true }
  }

  sfx.setMoving(!interior && !overviewMode && !outdoorView.fp && !transitioning && !viewCut && !sorenOn ? sabMoveIn : 0)   // 浮いて進む音なので、歩く Soren では鳴らさない
  sabMoveIn = 0
  if (!interior && (ambT -= dt) <= 0) { ambT = AMB_SAMPLE_T; ambWave = measureWaveNear() }
  // 水中かは毎フレーム見る（潜った瞬間に音を切り替える）。海面は星の中心から R_OCEAN + TIDE_SHIFT より高くならないので、それより上なら測らない
  const camR = camera.position.length()
  const ambWater = !interior && !overviewMode && camR < R_OCEAN + TIDE_SHIFT && camR < seaSurfaceHeight(_ambCam.copy(camera.position).normalize())
  sfx.setAmbience(interior ? { wind: 0.25, wave: 0 } : { wind: plankOn ? PLANK_WIND : 1, wave: ambWave, water: ambWater, silent: overviewMode })
  updateMusic(!interior && !overviewMode)
  coinIntro.update(dt, sabchan.group.position)
  coinDrop.update(dt)
  updateDoorGlow(now)
  if (!interior) {
    camera.updateMatrixWorld()
    updateLedBoards(now / 1000, camera)
    updateWallSprites(now / 1000, camera)
    for (const k in migrations) migrations[k].tick(dt)
    sabStillT = R_C * pDir.angleTo(_sabPrevDir) < SAB_STILL_SPEED * dt ? sabStillT + dt : 0
    _sabPrevDir.copy(pDir)
    sabForSprites.dir = pDir; sabForSprites.fwd = pFwd; sabForSprites.kan = !!held.kan; sabForSprites.still = sabStillT > SAB_STILL_TIME
    for (const w of spriteWalkers) w.update(dt, camera, sabForSprites)
    bluedogs.update(dt)
    baibais.update(dt)
    sneakers.update(dt)
    wanderRocks.update(Date.now())
    awadamas.update(dt, pDir)
    ebidoris.update(dt)
    sabForFune.dir = pDir; sabForFune.fwd = pFwd
    funes.update(dt, sabForFune, !overviewMode && !transitioning)   // 近づいたら乗り込む・乗っている間は sabちゃんの位置・向きがボートの位置・向き
    updateFuneChapu(dt)
    updateAmbientRipples(dt)
    waterRipples.update(dt)
    oceanWaves.update(now / 1000)
    for (const f of birdFlocks) f.update(dt)
    microraptor.update()
    aominoumiushi.update()
    for (const f of sparkleFountains) f.update(now / 1000, camera, renderer)
    daibaShots.update(now / 1000, camera, renderer)
    snowCloud.update(now / 1000, camera, renderer)
    confettiCloud.update(now / 1000, camera, renderer)
    hokkyoku.userData.update(now / 1000)
    kurage.update(now / 1000, camera, renderer)
    kurageWander.update(now / 1000, camera, renderer, { dir: pDir, flower: !!held.flower })
    kanis.update(dt, pDir)
    kabutomushis.update(dt)
    kaniVoices.update(dt, pDir, !overviewMode)
    kabutomushiVoices.update(dt, pDir, !overviewMode)
    sneakerVoices.update(dt, pDir, !overviewMode)
    bluedogVoices.update(dt, pDir, !overviewMode)
    ebidoriVoices.update(dt, pDir, !overviewMode)
    aomiVoices.update(dt, pDir, !overviewMode)
    kamihikoukis.update(dt)
    chous.update(dt)
    _yanFeet.copy(sabchan.group.position).addScaledVector(pDir, -SAB_FOOT_OFFSET)
    _yanTop.copy(sabchan.group.position).addScaledVector(pDir, 2.63 * SAB_SCALE)   // 頭のてっぺん
    for (const y of yanagis) y.update(now / 1000, dt, camera, renderer, _yanFeet, _yanTop)
    for (const f of spriteFlyers) f.update(dt, camera)
    horizonCull.update(camera)
    instanceCull.update(camera, closetMirrors.some(m => m.mirror.visible))   // 鏡が出ているあいだは、画面の外のものも映るので残す
  }
  updateHeldInView()
  renderer.render(interior ? interior.def.scene : scene, camera)
  shotFrameRendered()
  if (loadingShown && !loadingHold) hideLoading()
}

// 照り返しの目立たない Phong / Standard を Lambert にそろえ、初回に作るシェーダーの数を減らす（lambert.js）
// 金属（看板のフレーム・コイン箱・コイン）は映り込みがあるので残す。sabちゃんの目まわりの照り返しも残す
const _sabShine = new Set()
sabchan.group.traverse(o => { if (o.material?.isMeshPhongMaterial) _sabShine.add(o.material) })
const _toLambert = toLambert(scene, m => m.metalness >= 0.5 || _sabShine.has(m))
for (const lamp of lamps) lamp.glow = _toLambert.get(lamp.glow) ?? lamp.glow   // ライトの頭の発光は updateLampLight で点け消しする
for (const bulb of roofBulbs) bulb.glow = _toLambert.get(bulb.glow) ?? bulb.glow   // 屋根の豆電球も同じ
scene.traverse(o => { if (o.userData.noSun) ignoreSun(o) })   // 夜の側の森は太陽の光を受けない（lambert.js）
shareEmissiveVColor(scene)   // 「頂点の色で光らせる」パッチを書き方の違いによらず 1 つのシェーダーにする（lambert.js）

// 最初の描画で 30 近いシェーダーを 1 本ずつ同期でコンパイルすると、初回訪問のスマホでは数秒固まる
// 先にまとめて非同期でコンパイルさせ（KHR_parallel_shader_compile があれば GPU 側で並列に進む）、そろってから描き始める
// 金属の映り込みの夜景が届いてからにする（あとから届くと、そのマテリアルのシェーダーを作り直して止まる）。回線が遅いときは待ちすぎない
const ENV_WAIT_MAX = 1500   // (ms)
Promise.race([whenNightEnvReady(), new Promise(r => setTimeout(r, ENV_WAIT_MAX))])
  .then(() => setAvatar())   // 前に選んだアバター（Soren なら読み込んでから描き始める）
  .then(() => renderer.compileAsync(scene, camera))
  .catch(() => {})
  .finally(() => animate())

// クローゼットの鏡（Reflector）は映り込みを別の絵（レンダーターゲット）に描く。絵へ描くときは出力の色空間が画面と違うので、
// 景色のマテリアルが全部それ用のシェーダーを別に要る。鏡が初めて映った瞬間にそれを一斉に作ると固まるので、
// クローゼットに近づいたら（updateClosetMirrors）、鏡の絵を描き先にした状態で裏でまとめてコンパイルしておく（compile の同期の部分だけ描き先を切り替える）
// できあがりを待つ Promise を返す。途中でマテリアルが片付けられると compileAsync が終わらないことがあるので、MIRROR_COMPILE_MAX で打ち切る
const MIRROR_COMPILE_MAX = 4000   // (ms)
function precompileClosetMirror() {
  const mirror = closetMirrors[0].mirror
  const prev = renderer.getRenderTarget()
  const shown = mirror.visible
  mirror.visible = false   // 鏡自身は映り込みに描かない（Reflector も描くときは隠す）
  renderer.setRenderTarget(mirror.getRenderTarget())
  const compiled = renderer.compileAsync(scene, camera).catch(() => {})
  renderer.setRenderTarget(prev)
  mirror.visible = shown
  return Promise.race([compiled, new Promise(r => setTimeout(r, MIRROR_COMPILE_MAX))])
}
