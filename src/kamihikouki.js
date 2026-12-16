import * as THREE from 'three'
import { rand } from './util.js'
import { createKamihikoukiInstances, KAMIHIKOUKI_COLORS } from '../my-3d-parts/parts/kamihikouki.js'

// ============================================================
//  紙ヒコーキ（my-3d-parts/parts/kamihikouki.js）を星じゅうの空に飛ばす
//  色ごとに perColor 機ずつ。開くたびに星じゅうのランダムな所・向き・高さから飛び始める
//  飛び方：
//    前へ SPEED (m/s) で進み、曲がる速さを少しずつ変えながらゆるく曲がる（曲がる側へ翼を傾ける）
//    標高（海面 seaLevel からの高さ）は ALT の範囲を、機ごとの周期 ALT_PERIOD (s) でゆったり上がり下がりする（上がるときは機首を上げる）
//    ただし地面から CLEAR (m) より下には下りない（陸の上は地面 + CLEAR まで持ち上げる。地面は機ごとに GROUND_EVERY 秒ごとに、真下と GROUND_AHEAD 先を測る）
//    高さは目当ての高さへばねのように追いかける（上がり下がりの速さがなめらかに変わる。地面の段で瞬間移動したり、機首の角度がガクガクしたりしない）
//  全部まとめて描く（kamihikouki.js の createKamihikoukiInstances。色ごとに描画 1 回）
// ============================================================

const SPEED       = [2, 3]        // 進む速さ (m/s)。機ごとにこの範囲
const TURN_MAX    = 0.12          // 曲がる速さの上限 (rad/s)
const TURN_CHANGE = 6             // 曲がる速さが変わる時間のめやす (s)
const BANK        = 2.5           // 曲がる速さ (rad/s) に対する翼の傾き (rad) の割合
const BANK_MAX    = 0.5           // 翼の傾きの上限 (rad)
const ALT         = [4, 200]      // 標高の範囲 (m)
const ALT_PERIOD  = [450, 900]    // 上がって下がる 1 回の時間 (s)。機ごとにこの範囲（進む速さに比べて上がり下がりが急になりすぎないように）
const CLEAR       = 4             // 地面からこれより下には下りない (m)
const GROUND_EVERY = 1            // 地面を測る間隔 (s)
const GROUND_AHEAD = [20, 40]     // 真下のほかに地面を測る所（進む向きにこれだけ先, m）
const FOLLOW      = 0.6           // 目当ての高さを追いかける速さ（ばねの固有角振動数 rad/s。大きいほど早く追いつく）
const CLIMB_MAX   = 5             // 上がり下がりの速さの上限 (m/s)
const PITCH_MAX   = 0.45          // 機首の上げ下げの上限 (rad)
const SWAY        = 0.06          // ふらふら揺れる翼の傾き (rad)

const _right = new THREE.Vector3(), _axis = new THREE.Vector3(), _p = new THREE.Vector3(), _ahead = new THREE.Vector3()
const _R = new THREE.Matrix4(), _A = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ')

// perColor: 色ごとの数 / length: 全長 (m) / radius: 星の半径 (m) / seaLevel: 海面（星の中心から m）
// getGround(dir): その向きの地面の高さ（星の中心から m）
export function createKamihikoukiFlyers({ scene, perColor = 20, length = 3, seaLevel, radius, getGround }) {
  const colors = KAMIHIKOUKI_COLORS.flatMap((_, ci) => Array(perColor).fill(ci))
  const inst = createKamihikoukiInstances(colors, { length })
  scene.add(inst.group)

  const altMid = (ALT[0] + ALT[1]) / 2, altAmp = (ALT[1] - ALT[0]) / 2
  const planes = colors.map((_, i) => {
    const dir = new THREE.Vector3().randomDirection()
    const fwd = new THREE.Vector3().randomDirection()
    fwd.addScaledVector(dir, -fwd.dot(dir)).normalize()
    const p = { dir, fwd, speed: rand(SPEED), turn: 0, turnTarget: 0,
      altPh: Math.random() * Math.PI * 2, altW: 2 * Math.PI / rand(ALT_PERIOD),
      floor: 0, groundT: Math.random() * GROUND_EVERY, swayPh: Math.random() * Math.PI * 2, r: 0, vy: 0, matrix: new THREE.Matrix4() }
    p.floor = Math.max(seaLevel, getGround(dir)) + CLEAR
    p.r = Math.max(seaLevel + altMid + altAmp * Math.sin(p.altPh), p.floor)
    return p
  })

  function update(dt) {
    if (dt <= 0) return
    dt = Math.min(dt, 0.1)   // 長く止まっていたあとに飛びすぎない
    for (let i = 0; i < planes.length; i++) {
      const p = planes[i]
      // 曲がる
      if (Math.random() < dt / TURN_CHANGE) p.turnTarget = (Math.random() * 2 - 1) * TURN_MAX
      p.turn += (p.turnTarget - p.turn) * Math.min(1, dt * 0.5)
      p.fwd.applyAxisAngle(p.dir, p.turn * dt)
      // 前へ進む
      _axis.crossVectors(p.dir, p.fwd).normalize()
      p.dir.applyAxisAngle(_axis, p.speed * dt / p.r).normalize()
      p.fwd.addScaledVector(p.dir, -p.fwd.dot(p.dir)).normalize()
      // 地面を少し先で測る（機ごとに GROUND_EVERY 秒ごと）
      p.groundT -= dt
      if (p.groundT <= 0) {
        p.groundT += GROUND_EVERY
        let g = Math.max(seaLevel, getGround(p.dir))
        for (const d of GROUND_AHEAD) g = Math.max(g, getGround(_ahead.copy(p.dir).applyAxisAngle(_axis, d / p.r)))
        p.floor = g + CLEAR
      }
      // 標高：ゆったり上がり下がりし、地面 + CLEAR より下には下りない
      p.altPh += p.altW * dt
      const want = Math.max(seaLevel + altMid + altAmp * Math.sin(p.altPh), p.floor)
      p.vy += (FOLLOW * FOLLOW * (want - p.r) - 2 * FOLLOW * p.vy) * dt   // 目当ての高さへばねで（行き過ぎないちょうどの減衰）
      p.vy = THREE.MathUtils.clamp(p.vy, -CLIMB_MAX, CLIMB_MAX)
      p.r += p.vy * dt
      // 向き：上 = dir、前 = fwd。機首を上下（上がる速さの分）、曲がる側へ翼を傾け、少しふらふら
      p.swayPh += dt * 0.7
      const pitch = THREE.MathUtils.clamp(Math.atan2(p.vy, p.speed), -PITCH_MAX, PITCH_MAX)
      const bank = THREE.MathUtils.clamp(p.turn * BANK, -BANK_MAX, BANK_MAX) + SWAY * Math.sin(p.swayPh)
      _R.makeBasis(_right.crossVectors(p.dir, p.fwd), p.dir, p.fwd)
      _e.set(-pitch, 0, -bank)
      p.matrix.multiplyMatrices(_R, _A.makeRotationFromQuaternion(_q.setFromEuler(_e)))
      p.matrix.setPosition(_p.copy(p.dir).multiplyScalar(p.r))
      inst.set(i, p.matrix)
    }
    inst.commit()
  }
  return { update, planes }
}
