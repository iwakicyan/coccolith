import * as THREE from 'three'
import { rand } from './util.js'
import { createChouSwarm, CHOU_FLAP } from '../my-3d-parts/parts/chou.js'

// ============================================================
//  蝶々（my-3d-parts/parts/chou.js。平らな五角形 6 枚）を星じゅうの低い所に飛ばす
//  開くたびに星じゅうのランダムな所・向きから飛び始める（kamihikouki.js と同じ作り）
//  飛び方：
//    前へ SPEED (m/s) で進み、曲がる速さを TURN_CHANGE 秒ごとくらいに変えて、ひらひら向きを変える
//    標高（海面 seaLevel からの高さ）は匹ごとに ALT の範囲で決めた高さを真ん中に、ALT_SWING (m) の幅を ALT_PERIOD (s) でゆったり上がり下がり
//    そのうえ羽ばたきに合わせて BOB (m) だけ上下にはずむ（羽を打ち下ろすと上がる）
//    地面は測らない（平らな陸は海面から 3m。山や建物には埋まる）
//  花壇の組（GARDEN）は花壇の上から離れずに飛ぶ
//  全部まとめて描く（描画 4 回）
// ============================================================

export const CHOU_FLIGHT = {
  PER_COLOR: 20,             // 色ごとの匹の数
  WIDTH: 1.2,                // 羽を広げた幅 (m)
  SPEED: [0.6, 1.3],         // 進む速さ (m/s)。匹ごとにこの範囲
  TURN_MAX: 1.2,             // 曲がる速さの上限 (rad/s)
  TURN_CHANGE: 1.5,          // 曲がる速さが変わる時間のめやす (s)
  ALT: [5, 7],               // 上がり下がりの真ん中の標高 (m)。匹ごとにこの範囲（陸の上 2〜4m）
  ALT_SWING: 1.5,            // 上がり下がりの幅 (m)
  ALT_PERIOD: [5, 10],       // 上がって下がる 1 回の時間 (s)。匹ごとにこの範囲
  BOB: 0.12,                 // 羽ばたきに合わせてはずむ幅 (m)
  RATE: [0.85, 1.15],        // 羽ばたきの速さの倍率（匹ごと。CHOU_FLAP.RATE に掛ける）
  COLORS: ['#000000', '#f4f1e6', '#f2d65c', '#8fc4e8', '#f0a8c0'],   // 色（色ごとに PER_COLOR 匹）
  // 花壇の組：花壇（gardens）ごとに、その上から離れずにいつも飛んでいる匹（上の数とは別）
  //   ふだんはほかと同じにひらひら飛び、花壇の真ん中から radius (m) より外へ出ると真ん中のほうへ曲がって戻る
  GARDEN: {
    COLORS: ['#f2d65c', '#f4f1e6'],   // 花壇ごとの匹の色（この数だけ飛ぶ）
    ALT: [3.5, 5],                    // 上がり下がりの真ん中の、地面からの高さ (m)。花は 2.2m・柵は 3.3m ほど
  },
}

const _axis = new THREE.Vector3(), _right = new THREE.Vector3(), _p = new THREE.Vector3(), _M = new THREE.Matrix4(), _toC = new THREE.Vector3()

// seaLevel: 海面（星の中心から m）
// gardens: 花壇の組を飛ばす所 [{ dir: 真ん中の向き（単位ベクトル）, ground: 地面（星の中心から m）, radius: 離れない範囲 (m) }]
export function createChouFlyers({ scene, seaLevel, gardens = [], perColor = CHOU_FLIGHT.PER_COLOR, width = CHOU_FLIGHT.WIDTH }) {
  const C = CHOU_FLIGHT, G = C.GARDEN
  const colors = C.COLORS.flatMap(c => Array(perColor).fill(c))
  const homes = colors.map(() => null)   // 匹ごとの花壇（花壇の組だけ）
  for (const g of gardens) for (const c of G.COLORS) { colors.push(c); homes.push(g) }
  const swarm = createChouSwarm(colors, { width })
  swarm.group.name = '蝶々'
  scene.add(swarm.group)

  const flyers = colors.map((_, i) => {
    const home = homes[i]
    const dir = home   // 花壇の組は花壇の真ん中から radius の内側のどこかから
      ? home.dir.clone().applyAxisAngle(new THREE.Vector3().randomDirection().cross(home.dir).normalize(), Math.random() * home.radius / home.ground)
      : new THREE.Vector3().randomDirection()
    const fwd = new THREE.Vector3().randomDirection()
    fwd.addScaledVector(dir, -fwd.dot(dir)).normalize()
    return { dir, fwd, home, speed: rand(C.SPEED), turn: 0, turnTarget: 0,
      base: home ? home.ground + rand(G.ALT) : seaLevel + rand(C.ALT), altPh: Math.random() * Math.PI * 2, altW: 2 * Math.PI / rand(C.ALT_PERIOD),
      rate: rand(C.RATE), t: Math.random() * 10 }
  })

  function update(dt) {
    if (dt <= 0) return
    dt = Math.min(dt, 0.1)   // 長く止まっていたあとに飛びすぎない
    flyers.forEach((f, i) => {
      // ひらひら曲がる
      if (Math.random() < dt / C.TURN_CHANGE) f.turnTarget = (Math.random() * 2 - 1) * C.TURN_MAX
      // 花壇の組：花壇の範囲より外へ出たら、真ん中のほうへ曲がる
      if (f.home && f.dir.angleTo(f.home.dir) * f.home.ground > f.home.radius) {
        _toC.copy(f.home.dir).addScaledVector(f.dir, -f.home.dir.dot(f.dir)).normalize()
        const ang = Math.atan2(_axis.crossVectors(f.fwd, _toC).dot(f.dir), f.fwd.dot(_toC))
        f.turnTarget = THREE.MathUtils.clamp(ang * 2, -C.TURN_MAX, C.TURN_MAX)
      }
      f.turn += (f.turnTarget - f.turn) * Math.min(1, dt * 2)
      f.fwd.applyAxisAngle(f.dir, f.turn * dt)
      // 前へ進む
      f.altPh += f.altW * dt
      f.t += dt * f.rate
      const r = f.base + C.ALT_SWING / 2 * Math.sin(f.altPh) - C.BOB * Math.sin(2 * Math.PI * CHOU_FLAP.RATE * f.t)
      _axis.crossVectors(f.dir, f.fwd).normalize()
      f.dir.applyAxisAngle(_axis, f.speed * dt / r).normalize()
      f.fwd.addScaledVector(f.dir, -f.fwd.dot(f.dir)).normalize()
      // 向き：上 = dir、前 = fwd
      _M.makeBasis(_right.crossVectors(f.dir, f.fwd), f.dir, f.fwd).setPosition(_p.copy(f.dir).multiplyScalar(r))
      swarm.set(i, _M, f.t, 1)
    })
    swarm.commit()
  }
  update(0.001)
  return { group: swarm.group, update, flyers }
}
