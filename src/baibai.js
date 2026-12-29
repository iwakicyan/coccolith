import * as THREE from 'three'
import { rand } from './util.js'
import { createBaibaiInstances, BAIBAI_HEIGHT } from '../my-3d-parts/parts/baibai.js'
import { createBlobShadows } from './blobShadow.js'

// ============================================================
//  baibai（my-3d-parts/parts/baibai.js）を星の陸に出して、ゆっくり歩き回らせる
//  歩き方は bluedog（bluedog.js）と同じ：歩く・立ち止まるを交互にくり返し、歩くあいだは少しずつ曲がる。PROBE_STEP 先の地面を測り、海なら向きを変える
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

const _right = new THREE.Vector3()
const _axis  = new THREE.Vector3()
const _next  = new THREE.Vector3()

// count: 数 / height: 高さ (m) / speed: 歩く速さ (m/s) / radius: 星の半径 (m)
// getGround(dir): その向きの地面の高さ（星の中心から m）/ waterLevel: これより低い地面は海
// variantOf(i): i 匹目の色違いの名前（BAIBAI_VARIANTS のキー）
export function createBaibaiWalkers({ scene, count = 1, height = 1, speed = 0.35, radius, getGround, waterLevel, variantOf = () => 'white' }) {
  const isWater = g => g < waterLevel
  const walkers = []

  const k = height / BAIBAI_HEIGHT
  const pts = []
  for (let n = 0; n < SHADOW_N; n++) { const a = n / SHADOW_N * Math.PI * 2; pts.push([Math.sin(a) * SHADOW_RX * k, (Math.cos(a) * SHADOW_RZ + SHADOW_CZ) * k]) }
  const shadows = createBlobShadows({ scene, count, name: 'baibai の影', pts })

  const inst = createBaibaiInstances(count, { height })
  inst.group.name = 'baibai'
  scene.add(inst.group)

  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3()
    let ground
    for (let n = 0; n < 200; n++) {
      dir.randomDirection()
      ground = getGround(dir)
      if (!isWater(ground)) break
    }
    const fwd = new THREE.Vector3().randomDirection()
    fwd.addScaledVector(dir, -fwd.dot(dir)).normalize()
    inst.setVariant(i, variantOf(i))
    walkers.push({ matrix: new THREE.Matrix4(), dir, fwd, ground, ground0: ground, ground1: null, travel: 0, turn: 0, turnTarget: 0,
      walking: false, timer: rand(STOP_TIME), animT: 0, amp: 0 })
  }

  function update(dt) {
    const da = speed / radius * dt
    for (let i = 0; i < walkers.length; i++) {
      const d = walkers[i]
      d.timer -= dt
      if (d.timer <= 0) {
        d.walking = !d.walking
        d.timer = rand(d.walking ? WALK_TIME : STOP_TIME)
      }
      if (d.walking) {
        if (Math.random() < dt / TURN_CHANGE) d.turnTarget = (Math.random() * 2 - 1) * TURN_MAX
        d.turn += (d.turnTarget - d.turn) * Math.min(1, dt * 2)
        d.fwd.applyAxisAngle(d.dir, d.turn * dt)

        // PROBE_STEP 先の地面を測る。海なら進まずに後ろ寄りへ向きを変える
        _axis.crossVectors(d.dir, d.fwd).normalize()
        if (d.ground1 === null) {
          const ahead = getGround(_next.copy(d.dir).applyAxisAngle(_axis, PROBE_STEP / radius))
          if (isWater(ahead)) d.fwd.applyAxisAngle(d.dir, Math.PI * (0.6 + Math.random() * 0.8))
          else d.ground1 = ahead
        }
        // 前へ進む（歩き出し・立ち止まりは動きの大きさに合わせてゆっくり）。高さは測った 2 地点のあいだをならす
        if (d.ground1 !== null) {
          d.dir.applyAxisAngle(_axis, da * d.amp).normalize()
          d.travel += speed * dt * d.amp
          if (d.travel >= PROBE_STEP) {
            d.ground = d.ground0 = d.ground1
            d.ground1 = null
            d.travel = 0
          } else {
            d.ground = d.ground0 + (d.ground1 - d.ground0) * (d.travel / PROBE_STEP)
          }
        }
        d.fwd.addScaledVector(d.dir, -d.fwd.dot(d.dir)).normalize()
      }

      // 動きの大きさ：歩いているあいだは 1 へ、止まったら 0 へ寄せる
      const target = d.walking ? 1 : 0
      d.amp += Math.sign(target - d.amp) * Math.min(Math.abs(target - d.amp), dt * AMP_RATE)
      if (d.amp > 0) d.animT += dt * speed * STEP_RATE / height
      else d.animT = 0

      // 置く: local Y = 上、local Z = 前、原点 = 足元
      d.matrix.makeBasis(_right.crossVectors(d.dir, d.fwd), d.dir, d.fwd).setPosition(_next.copy(d.dir).multiplyScalar(d.ground))
      inst.set(i, d.matrix, d.animT, d.amp)
      shadows.set(i, d.dir, d.fwd, d.ground)
    }
    shadows.commit()
    inst.commit()
  }

  return { update, walkers, group: inst.group }
}
