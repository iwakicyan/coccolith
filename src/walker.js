import * as THREE from 'three'
import { tangent } from './util.js'

// ============================================================
//  星の陸を歩き回る生き物の、共通の歩き方（bluedog・baibai・カニ・カブトムシ）
//    歩くあいだは少しずつ曲がる（wander）。probe (m) 先の地面を測り、海なら向きを変え、陸なら進む（stepForward）
//  歩く・止まるの切り替え、速さ、脚の動きは生き物ごとのファイルで決める
//  歩く 1 匹 = { dir: 足元の向き（星の中心から。長さ 1）, fwd: 正面, ground: 足元の高さ（星の中心から m）, matrix: 置く行列, … }
// ============================================================

const _right = new THREE.Vector3(), _axis = new THREE.Vector3(), _next = new THREE.Vector3()

// 陸のランダムな所。pick(dir) で候補の向きを dir に入れる（false を返したらその候補は使わない）。返り値 { dir, ground, fwd: ランダムな正面 }
export function findLand({ getGround, isWater, pick = dir => dir.randomDirection() }) {
  const dir = new THREE.Vector3()
  let ground
  for (let n = 0; n < 200; n++) {
    if (pick(dir) === false) continue
    ground = getGround(dir)
    if (!isWater(ground)) break
  }
  return { dir, ground, fwd: new THREE.Vector3().randomDirection() }
}

// at: { dir, ground, fwd }（findLand の返り値など）/ extra: 生き物ごとに足すもの
export function createWalker({ dir, ground, fwd }, extra) {
  return { matrix: new THREE.Matrix4(), dir, fwd: tangent(fwd, dir), ground, ground0: ground, ground1: null, travel: 0, turn: 0, turnTarget: 0, ...extra }
}

// 少しずつ曲がる。turnMax: 曲がる速さの上限 (rad/s) / turnChange: 曲がる速さが変わる時間のめやす (s)
export function wander(w, dt, turnMax, turnChange) {
  if (Math.random() < dt / turnChange) w.turnTarget = (Math.random() * 2 - 1) * turnMax
  w.turn += (w.turnTarget - w.turn) * Math.min(1, dt * 2)
  w.fwd.applyAxisAngle(w.dir, w.turn * dt)
}

// 前へ dist (m) 進む。probe: 先の地面を測る間隔 (m)
export function stepForward(w, dist, { probe, radius, getGround, isWater }) {
  _axis.crossVectors(w.dir, w.fwd).normalize()
  // probe 先の地面を測る。海なら進まずに後ろ寄りへ向きを変える
  if (w.ground1 === null) {
    const ahead = getGround(_next.copy(w.dir).applyAxisAngle(_axis, probe / radius))
    if (isWater(ahead)) { w.fwd.applyAxisAngle(w.dir, Math.PI * (0.6 + Math.random() * 0.8)); return }
    w.ground1 = ahead
  }
  // 高さは測った 2 地点のあいだをならす
  w.dir.applyAxisAngle(_axis, dist / radius).normalize()
  w.travel += dist
  if (w.travel >= probe) { w.ground = w.ground0 = w.ground1; w.ground1 = null; w.travel = 0 }
  else w.ground = w.ground0 + (w.ground1 - w.ground0) * (w.travel / probe)
}

// 正面を足元に接する向きへ直し、置く行列を作る: local Y = 上、local Z = 前、原点 = 足元
export function placeWalker(w) {
  tangent(w.fwd, w.dir)
  w.matrix.makeBasis(_right.crossVectors(w.dir, w.fwd), w.dir, w.fwd).setPosition(_next.copy(w.dir).multiplyScalar(w.ground))
}
