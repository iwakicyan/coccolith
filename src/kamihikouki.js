import * as THREE from 'three'
import { rand } from './util.js'
import { createKamihikoukiInstances, KAMIHIKOUKI_COLORS } from '../my-3d-parts/parts/kamihikouki.js'

// ============================================================
//  紙ヒコーキ（my-3d-parts/parts/kamihikouki.js）を星じゅうの空に飛ばす
//  色ごとに perColor 機ずつ。開くたびに星じゅうのランダムな所・向き・高さから飛び始める
//  飛び方：
//    前へ SPEED (m/s) で進み、曲がる速さを少しずつ変えながらゆるく曲がる（曲がる側へ翼を傾ける）
//    標高（海面 seaLevel からの高さ）は機ごとに BASE の範囲で決めた高さを真ん中に、SWING (m) の幅を周期 SWING_PERIOD (s) でゆったり上がり下がりする（上がるときは機首を上げる）
//    地面は測らない。いちばん低くても標高 60m で、いちばん高い山（山C の頂上。海面から 23m）と、その上のバベルの塔の屋上（57m ほど）より上だけを飛ぶ
//  全部まとめて描く（kamihikouki.js の createKamihikoukiInstances。色ごとに描画 1 回）
// ============================================================

const SPEED       = [2, 3]        // 進む速さ (m/s)。機ごとにこの範囲
const TURN_MAX    = 0.12          // 曲がる速さの上限 (rad/s)
const TURN_CHANGE = 6             // 曲がる速さが変わる時間のめやす (s)
const BANK        = 2.5           // 曲がる速さ (rad/s) に対する翼の傾き (rad) の割合
const BANK_MAX    = 0.5           // 翼の傾きの上限 (rad)
const BASE        = [65, 195]     // 上がり下がりの真ん中の標高 (m)。機ごとにこの範囲（下の端 - SWING/2 = 60m が、バベルの塔の屋上（57m ほど）より上になるように）
const SWING       = 10            // 上がり下がりの幅 (m)
const SWING_PERIOD = [40, 80]     // 上がって下がる 1 回の時間 (s)。機ごとにこの範囲
const SWAY        = 0.06          // ふらふら揺れる翼の傾き (rad)

const _right = new THREE.Vector3(), _axis = new THREE.Vector3(), _p = new THREE.Vector3()
const _R = new THREE.Matrix4(), _A = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ')

// perColor: 色ごとの数 / length: 全長 (m) / seaLevel: 海面（星の中心から m）
export function createKamihikoukiFlyers({ scene, perColor = 20, length = 3, seaLevel }) {
  const colors = KAMIHIKOUKI_COLORS.flatMap((_, ci) => Array(perColor).fill(ci))
  const inst = createKamihikoukiInstances(colors, { length })
  scene.add(inst.group)

  const planes = colors.map((_, i) => {
    const dir = new THREE.Vector3().randomDirection()
    const fwd = new THREE.Vector3().randomDirection()
    fwd.addScaledVector(dir, -fwd.dot(dir)).normalize()
    const p = { dir, fwd, speed: rand(SPEED), turn: 0, turnTarget: 0,
      base: seaLevel + rand(BASE), altPh: Math.random() * Math.PI * 2, altW: 2 * Math.PI / rand(SWING_PERIOD),
      swayPh: Math.random() * Math.PI * 2, r: 0, matrix: new THREE.Matrix4() }
    p.r = p.base + SWING / 2 * Math.sin(p.altPh)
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
      // 標高：真ん中の高さから ±SWING/2 をゆったり上がり下がり（vy は上がる速さ）
      p.altPh += p.altW * dt
      p.r = p.base + SWING / 2 * Math.sin(p.altPh)
      const vy = SWING / 2 * p.altW * Math.cos(p.altPh)
      // 向き：上 = dir、前 = fwd。機首を上下（上がる速さの分）、曲がる側へ翼を傾け、少しふらふら
      p.swayPh += dt * 0.7
      const pitch = Math.atan2(vy, p.speed)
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
