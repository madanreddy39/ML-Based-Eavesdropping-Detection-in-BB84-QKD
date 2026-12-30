/**
 * Deterministic pixel-rounded topology layout for a 100%-zoom standard browser.
 * Keeps the quantum network compact (~1/3 footprint) in the center-left stage,
 * leaving the top-center for the heading, bottom-left for the half-size legend,
 * and the right column for [Alert Message] above [User Dashboard].
 */
export function computeTopologyLayout(vw, vh, eveBlend = 0) {
  const rightReserved = vw >= 900 ? 360 : 20
  const stageLeft = 24
  const stageRight = Math.max(660, vw - rightReserved)
  const stageW = stageRight - stageLeft
  const cx = Math.round(stageLeft + stageW * 0.5)

  const topReserved = 82
  const stageH = Math.max(420, vh - topReserved - 24)
  const trunkY = Math.round(topReserved + stageH * 0.34)

  const spreadX = Math.round(Math.min(275, Math.max(205, stageW * 0.3)))

  const alice = {
    w: 196,
    h: 144,
    cx: cx - spreadX,
    cy: trunkY,
  }
  alice.left = Math.round(alice.cx - alice.w / 2)
  alice.top = Math.round(alice.cy - alice.h / 2)

  const bob = {
    w: 196,
    h: 144,
    cx: cx + spreadX,
    cy: trunkY,
  }
  bob.left = Math.round(bob.cx - bob.w / 2)
  bob.top = Math.round(bob.cy - bob.h / 2)

  const eveStandbyY = trunkY - 122
  const eveCy = Math.round(eveStandbyY + (trunkY - eveStandbyY) * eveBlend)
  const eve = {
    w: 178,
    h: 92,
    cx,
    cy: eveCy,
  }
  eve.left = Math.round(eve.cx - eve.w / 2)
  eve.top = Math.round(eve.cy - eve.h / 2)

  const mlY = Math.round(trunkY + Math.min(188, stageH * 0.4))
  const ml = {
    w: 262,
    h: 140,
    cx,
    cy: mlY,
  }
  ml.left = Math.round(ml.cx - ml.w / 2)
  ml.top = Math.round(ml.cy - ml.h / 2)

  return {
    cx,
    trunkY,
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
