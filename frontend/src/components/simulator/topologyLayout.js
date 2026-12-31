/**
 * Deterministic pixel-rounded topology layout for a 100%-zoom standard browser.
 * Upper line: Quantum Fiber (Alice → [Eve] → Bob)
 * Middle line: Classical Channel (Alice ↔ Bob: Compare Bases • Sifted Key • QBER)
 * Bottom-right of stage (under Bob ONLY): ML APPLICATION (receives 83-feature vector from Bob)
 */
export function computeTopologyLayout(vw, vh, eveBlend = 0) {
  const rightReserved = vw >= 900 ? 360 : 20
  const stageLeft = 24
  const stageRight = Math.max(660, vw - rightReserved)
  const stageW = stageRight - stageLeft
  const cx = Math.round(stageLeft + stageW * 0.5)

  const topReserved = 78
  const stageH = Math.max(460, vh - topReserved - 20)
  const trunkY = Math.round(topReserved + stageH * 0.35)

  const spreadX = Math.round(Math.min(280, Math.max(210, stageW * 0.3)))

  const alice = {
    w: 202,
    h: 158,
    cx: cx - spreadX,
    cy: trunkY,
  }
  alice.left = Math.round(alice.cx - alice.w / 2)
  alice.top = Math.round(alice.cy - alice.h / 2)

  const bob = {
    w: 202,
    h: 158,
    cx: cx + spreadX,
    cy: trunkY,
  }
  bob.left = Math.round(bob.cx - bob.w / 2)
  bob.top = Math.round(bob.cy - bob.h / 2)

  const quantumY = Math.round(trunkY - 34)
  const classicalY = Math.round(trunkY + 54)

  const eveStandbyY = quantumY - 98
  const eveCy = Math.round(eveStandbyY + (quantumY - eveStandbyY) * eveBlend)
  const eve = {
    w: 178,
    h: 82,
    cx,
    cy: eveCy,
  }
  eve.left = Math.round(eve.cx - eve.w / 2)
  eve.top = Math.round(eve.cy - eve.h / 2)

  // ML Application sits directly beneath Bob (interacts ONLY with Receiver)
  const mlW = 274
  const mlH = 160
  const mlCx = Math.round(Math.min(bob.cx, stageRight - mlW / 2 - 8))
  const mlY = Math.round(bob.top + bob.h + Math.min(112, Math.max(88, stageH * 0.16)) + mlH / 2)
  const ml = {
    w: mlW,
    h: mlH,
    cx: mlCx,
    cy: mlY,
  }
  ml.left = Math.round(ml.cx - ml.w / 2)
  ml.top = Math.round(ml.cy - ml.h / 2)

  return {
    cx,
    trunkY,
    quantumY,
    classicalY,
    alice,
    eve,
    bob,
    ml,
    fiberLeftX: alice.left + alice.w,
    fiberRightX: bob.left,
    eveInX: eve.left,
    eveOutX: eve.left + eve.w,
  }
}
