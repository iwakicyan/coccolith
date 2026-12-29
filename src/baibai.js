import { rand } from './util.js'
import { createBaibaiInstances, BAIBAI_HEIGHT } from '../my-3d-parts/parts/baibai.js'
import { createBlobShadows } from './blobShadow.js'
import { findLand, createWalker, wander, stepForward, placeWalker } from './walker.js'

// ============================================================
//  baibai（my-3d-parts/parts/baibai.js）を星の陸に出して、ゆっくり歩き回らせる
//  歩き方は walker.js（bluedog・カニ・カブトムシと共通）：歩く・立ち止まるを交互にくり返し、歩くあいだは少しずつ曲がる。PROBE_STEP 先の地面を測り、海なら向きを変える
//  歩いているあいだは脚・体・頭・しっぽを動かし（baibaiPose）、立ち止まるときはなめらかに元の形へ戻す
//  全員をまとめて描く（createBaibaiInstances。何匹でも描画 8 回）。色違いは variantOf(i) で選ぶ（white / pink）
//  影は太陽の影を使わず、体の真下の地面にダークグレーの楕円の板を置く（blobShadow.js。全員ぶんを 1 回で描く）
// ============================================================

const TURN_MAX    = 0.7         // 曲がる速さの上限 (rad/s)
const TURN_CHANGE = 1.5         // 曲がる速さが変わる時間のめやす (s)
const WALK_TIME   = [4, 9]      // 歩く時間 (s)
const STOP_TIME   = [2, 6]      // 立ち止まる時間 (s)
const PROBE_STEP  = 0.5         // 先の地面を測る間隔 (m)
const AMP_RATE    = 2           // 歩き出し・立ち止まりで動きの大きさが変わる速さ（1 秒あたり）
const STEP_RATE   = 2.4         // モーションの時間を進める速さ（歩く速さ ÷ 高さ に掛ける。高さ 1m・0.35m/s で 1 秒に約 0.84 秒ぶん → 1 歩約 1.5 秒）

// 影の板：楕円（モデル単位。前 = +z）。胴と頭の下を覆う
const SHADOW_RX = 0.95, SHADOW_RZ = 1.25, SHADOW_CZ = -0.6, SHADOW_N = 12

// count: 数 / height: 高さ (m) / speed: 歩く速さ (m/s) / radius: 星の半径 (m)
// getGround(dir): その向きの地面の高さ（星の中心から m）/ waterLevel: これより低い地面は海
// variantOf(i): i 匹目の色違いの名前（BAIBAI_VARIANTS のキー）
export function createBaibaiWalkers({ scene, count = 1, height = 1, speed = 0.35, radius, getGround, waterLevel, variantOf = () => 'white' }) {
  const land = { probe: PROBE_STEP, radius, getGround, isWater: g => g < waterLevel }
  const walkers = []

  const k = height / BAIBAI_HEIGHT
  const pts = []
  for (let n = 0; n < SHADOW_N; n++) { const a = n / SHADOW_N * Math.PI * 2; pts.push([Math.sin(a) * SHADOW_RX * k, (Math.cos(a) * SHADOW_RZ + SHADOW_CZ) * k]) }
  const shadows = createBlobShadows({ scene, count, name: 'baibai の影', pts })

  const inst = createBaibaiInstances(count, { height })
  inst.group.name = 'baibai'
  scene.add(inst.group)

  for (let i = 0; i < count; i++) {
    inst.setVariant(i, variantOf(i))
    walkers.push(createWalker(findLand(land), { walking: false, timer: rand(STOP_TIME), animT: 0, amp: 0 }))
  }

  function update(dt) {
    for (let i = 0; i < walkers.length; i++) {
      const d = walkers[i]
      d.timer -= dt
      if (d.timer <= 0) {
        d.walking = !d.walking
        d.timer = rand(d.walking ? WALK_TIME : STOP_TIME)
      }
      if (d.walking) {
        wander(d, dt, TURN_MAX, TURN_CHANGE)
        stepForward(d, speed * dt * d.amp, land)   // 歩き出し・立ち止まりは動きの大きさに合わせてゆっくり
      }

      // 動きの大きさ：歩いているあいだは 1 へ、止まったら 0 へ寄せる
      const target = d.walking ? 1 : 0
      d.amp += Math.sign(target - d.amp) * Math.min(Math.abs(target - d.amp), dt * AMP_RATE)
      if (d.amp > 0) d.animT += dt * speed * STEP_RATE / height
      else d.animT = 0

      placeWalker(d)
      inst.set(i, d.matrix, d.animT, d.amp)
      shadows.set(i, d.dir, d.fwd, d.ground)
    }
    shadows.commit()
    inst.commit()
  }

  return { update, walkers, group: inst.group }
}
