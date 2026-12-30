import { useEffect, useRef } from 'react'
import { computeTopologyLayout } from './topologyLayout.js'

const STATES = [
  { key: 'phi0Z', symbol: '|0⟩', basis: 'Z', det: 0 },
  { key: 'phi1Z', symbol: '|1⟩', basis: 'Z', det: 1 },
  { key: 'phi0X', symbol: '|+⟩', basis: 'X', det: 0 },
  { key: 'phi1X', symbol: '|−⟩', basis: 'X', det: 1 },
]

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

export default function QuantumCanvasStage({
  eavConnected,
  simSpeed,
  simulation,
  onTelemetryTick,
}) {
  const canvasRef = useRef(null)
  const propsRef = useRef({ eavConnected, simSpeed, simulation, onTelemetryTick })

  useEffect(() => {
    propsRef.current = { eavConnected, simSpeed, simulation, onTelemetryTick }
  }, [eavConnected, simSpeed, simulation, onTelemetryTick])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    const bgStars = Array.from({ length: 150 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.2 + 0.3,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.025,
    }))

    const state = {
      photons: [],
      classicalPackets: [],
      nextId: 1,
      lastSpawn: 0,
      lastClassical: 0,
      lastUiPush: 0,
      deadTimeUntil: 0,
      eveBlend: propsRef.current.eavConnected ? 1 : 0,
      eveFlash: null,
      alicePulse: null,
      bobEvent: null,
      det0Clicks: 0,
      det1Clicks: 0,
      droppedClicks: 0,
      afterPulses: 0,
      interceptCount: 0,
      laserScale: 1,
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    let rafId
    let lastNow = performance.now()

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000)
      lastNow = now

      const {
        eavConnected: eavOn,
        simSpeed: speedMul,
        simulation: sim,
        onTelemetryTick: pushUi,
      } = propsRef.current

      const activeClass = sim?.predicted_class ?? 'normal'
      const eveTargetInChannel = eavOn || activeClass === 'gamma'

      // Smoothly move Eve in-between Alice and Bob
      const targetBlend = eveTargetInChannel ? 1 : 0
      state.eveBlend += (targetBlend - state.eveBlend) * Math.min(1, dt * 5.5)

      state.laserScale =
        activeClass === 'lambda_'
          ? 0.52 + 0.88 * (0.5 + 0.5 * Math.sin(now * 0.0038) * Math.cos(now * 0.0017))
          : 1.0

      // Deliberate, slow photon emission & movement so every photon is readable
      const spawnInterval = Math.max(480, 1450 / Math.max(1, speedMul * 0.45))
      if (now - state.lastSpawn > spawnInterval) {
        state.lastSpawn = now
        const st = STATES[Math.floor(Math.random() * STATES.length)]
        const intensity = Math.random() < 0.65 ? 'signal' : 'decoy'

        let stateError = false
        if (activeClass === 'delta1' && st.basis === 'Z') stateError = true
        if (activeClass === 'delta3' && st.basis === 'X') stateError = true
        if (activeClass === 'theta1' && st.key === 'phi0X') stateError = true
        if (activeClass === 'theta2' && st.key === 'phi1X') stateError = true

        const eveGuessBasis = Math.random() < 0.5 ? 'Z' : 'X'
        const eveInterceptProb = activeClass === 'gamma' ? 0.65 : eavOn ? 0.45 : 0
        const actuallyIntercepted = eveTargetInChannel && Math.random() < eveInterceptProb
        const eveWrongBasis = actuallyIntercepted && eveGuessBasis !== st.basis

        state.photons.push({
          id: state.nextId++,
          progress: 0,
          speed: 0.08 + speedMul * 0.018,
          intensity,
          state: st,
          stateError,
          actuallyIntercepted,
          eveWrongBasis,
          eveProcessed: false,
          laserScale: state.laserScale,
        })

        state.alicePulse = {
          symbol: st.symbol,
          intensity,
          stateError,
          at: now,
        }
      }

      // Classical telemetry packets
      const classicalInterval = Math.max(950, 2300 / Math.max(1, speedMul * 0.4))
      if (now - state.lastClassical > classicalInterval) {
        state.lastClassical = now
        state.classicalPackets.push({
          id: state.nextId++,
          from: 'bob',
          progress: 0,
          speed: 0.12 + speedMul * 0.022,
          label: '83-Feat',
        })
        state.classicalPackets.push({
          id: state.nextId++,
          from: 'alice',
          progress: 0,
          speed: 0.12 + speedMul * 0.022,
          label: 'Basis',
        })
      }

      // Advance photons
      const nextPhotons = []
      for (const p of state.photons) {
        p.progress += p.speed * dt

        if (eveTargetInChannel && !p.eveProcessed && p.progress >= 0.49) {
          p.eveProcessed = true
          if (p.actuallyIntercepted) {
            state.interceptCount += 1
            state.eveFlash = { wrong: p.eveWrongBasis, at: now }
          }
        }

        if (p.progress >= 1.0) {
          const det = p.state.det
          let eventType = 'ok'

          if (activeClass === 'tau_dt') {
            if (now < state.deadTimeUntil && p.intensity === 'signal') {
              eventType = 'dead_drop'
              state.droppedClicks += 1
            } else {
              if (p.intensity === 'signal') {
                state.deadTimeUntil = now + Math.max(550, 1250 - speedMul * 55)
              }
              if (det === 0) state.det0Clicks += 1
              else state.det1Clicks += 1
            }
          } else if (activeClass === 'Delta_eta' && det === 1 && Math.random() < 0.62) {
            eventType = 'eta_drop'
            state.droppedClicks += 1
          } else if (activeClass === 'Pap') {
            if (det === 0) state.det0Clicks += 1
            else state.det1Clicks += 1
            if (Math.random() < 0.48) {
              eventType = 'afterpulse'
              state.afterPulses += 1
            }
          } else {
            if (det === 0) state.det0Clicks += 1
            else state.det1Clicks += 1
            if (p.eveWrongBasis || p.stateError) eventType = 'error_click'
          }

          state.bobEvent = { det, type: eventType, symbol: p.state.symbol, at: now }
        } else {
          nextPhotons.push(p)
        }
      }
      state.photons = nextPhotons
      state.classicalPackets = state.classicalPackets.filter((c) => {
        c.progress += c.speed * dt
        return c.progress < 1.0
      })

      // Push throttled live node telemetry (~8 Hz) to crisp HTML node cards
      if (pushUi && now - state.lastUiPush > 120) {
        state.lastUiPush = now
        pushUi({
          eveBlend: state.eveBlend,
          laserScale: state.laserScale,
          det0Clicks: state.det0Clicks,
          det1Clicks: state.det1Clicks,
          droppedClicks: state.droppedClicks,
          afterPulses: state.afterPulses,
          interceptCount: state.interceptCount,
          deadTimeActive: activeClass === 'tau_dt' && now < state.deadTimeUntil,
          alicePulse: state.alicePulse && now - state.alicePulse.at < 700 ? state.alicePulse : null,
          eveFlash: state.eveFlash && now - state.eveFlash.at < 650 ? state.eveFlash : null,
          bobEvent: state.bobEvent && now - state.bobEvent.at < 750 ? state.bobEvent : null,
        })
      }

      // ================= DRAW BACKGROUND, LINKS & PACKETS =================
      const w = window.innerWidth
      const h = window.innerHeight
      const tSec = now * 0.001
      const L = computeTopologyLayout(w, h, state.eveBlend)

      ctx.fillStyle = '#03060f'
      ctx.fillRect(0, 0, w, h)

      const bgGrad = ctx.createRadialGradient(L.cx, L.trunkY + 40, 20, L.cx, L.trunkY + 40, Math.max(w, h) * 0.72)
      bgGrad.addColorStop(0, 'rgba(18, 32, 66, 0.42)')
      bgGrad.addColorStop(0.55, 'rgba(7, 14, 32, 0.16)')
      bgGrad.addColorStop(1, 'rgba(3, 6, 15, 0)')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, w, h)

      for (const s of bgStars) {
        const a = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(tSec * s.speed * 40 + s.phase))
        ctx.fillStyle = `rgba(226, 232, 240, ${a.toFixed(2)})`
        ctx.beginPath()
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Crisp 1px engineering grid aligned to half-pixels
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)'
      ctx.lineWidth = 1
      for (let gx = 0; gx <= w; gx += 48) {
        ctx.beginPath()
        ctx.moveTo(gx + 0.5, 0)
        ctx.lineTo(gx + 0.5, h)
        ctx.stroke()
      }
      for (let gy = 0; gy <= h; gy += 48) {
        ctx.beginPath()
        ctx.moveTo(0, gy + 0.5)
        ctx.lineTo(w, gy + 0.5)
        ctx.stroke()
      }

      const fy = L.trunkY

      // ---- QUANTUM FIBER TRUNK ----
      if (state.eveBlend < 0.35) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)'
        ctx.lineWidth = 9
        ctx.beginPath()
        ctx.moveTo(L.fiberLeftX, fy)
        ctx.lineTo(L.fiberRightX, fy)
        ctx.stroke()

        ctx.strokeStyle = '#38bdf8'
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(L.fiberLeftX, fy)
        ctx.lineTo(L.fiberRightX, fy)
        ctx.stroke()

        // Dashed standby stubs from Eve
        ctx.save()
        ctx.setLineDash([4, 4])
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(L.eve.cx - 46, L.eve.top + L.eve.h)
        ctx.lineTo(L.eve.cx - 46, fy - 6)
        ctx.moveTo(L.eve.cx + 46, L.eve.top + L.eve.h)
        ctx.lineTo(L.eve.cx + 46, fy - 6)
        ctx.stroke()
        ctx.restore()

        ctx.fillStyle = '#94a3b8'
        ctx.font = "600 10.5px 'JetBrains Mono', monospace"
        ctx.textAlign = 'center'
        ctx.fillText('1550nm QUANTUM FIBER — DIRECT LINK', L.cx, fy - 16)
      } else {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)'
        ctx.lineWidth = 9
        ctx.beginPath()
        ctx.moveTo(L.fiberLeftX, fy)
        ctx.lineTo(L.eveInX, fy)
        ctx.stroke()

        ctx.strokeStyle = '#38bdf8'
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(L.fiberLeftX, fy)
        ctx.lineTo(L.eveInX, fy)
        ctx.stroke()

        ctx.strokeStyle = 'rgba(244, 63, 94, 0.24)'
        ctx.lineWidth = 9
        ctx.beginPath()
        ctx.moveTo(L.eveOutX, fy)
        ctx.lineTo(L.fiberRightX, fy)
        ctx.stroke()

        ctx.strokeStyle = '#fb7185'
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(L.eveOutX, fy)
        ctx.lineTo(L.fiberRightX, fy)
        ctx.stroke()

        for (const jx of [L.eveInX, L.eveOutX]) {
          ctx.fillStyle = '#f43f5e'
          ctx.shadowColor = '#f43f5e'
          ctx.shadowBlur = 10
          ctx.beginPath()
          ctx.arc(jx, fy, 4.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.shadowBlur = 0
        }

        ctx.font = "600 10px 'JetBrains Mono', monospace"
        ctx.textAlign = 'center'
        ctx.fillStyle = '#7dd3fc'
        ctx.fillText('OPT-IN', Math.round((L.fiberLeftX + L.eveInX) / 2), fy - 15)
        ctx.fillStyle = '#fda4af'
        ctx.fillText('OPT-RESEND', Math.round((L.eveOutX + L.fiberRightX) / 2), fy - 15)
      }

      // ---- CLASSICAL SIFTING & TELEMETRY LINKS ----
      const aStart = { x: L.alice.cx, y: L.alice.top + L.alice.h }
      const bStart = { x: L.bob.cx, y: L.bob.top + L.bob.h }
      const mlLeft = { x: L.ml.left, y: L.ml.cy }
      const mlRight = { x: L.ml.left + L.ml.w, y: L.ml.cy }
      const aCtrl = { x: L.alice.cx, y: L.ml.cy }
      const bCtrl = { x: L.bob.cx, y: L.ml.cy }

      ctx.save()
      ctx.setLineDash([6, 5])
      ctx.lineWidth = 1.6

      ctx.strokeStyle = 'rgba(129, 140, 248, 0.5)'
      ctx.beginPath()
      ctx.moveTo(aStart.x, aStart.y)
      ctx.quadraticCurveTo(aCtrl.x, aCtrl.y, mlLeft.x, mlLeft.y)
      ctx.stroke()

      ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)'
      ctx.beginPath()
      ctx.moveTo(bStart.x, bStart.y)
      ctx.quadraticCurveTo(bCtrl.x, bCtrl.y, mlRight.x, mlRight.y)
      ctx.stroke()
      ctx.restore()

      // Classical packet animations
      for (const cp of state.classicalPackets) {
        const t = cp.progress
        const mt = 1 - t
        const p0 = cp.from === 'bob' ? bStart : aStart
        const p1 = cp.from === 'bob' ? bCtrl : aCtrl
        const p2 = cp.from === 'bob' ? mlRight : mlLeft
        const x = Math.round(mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x)
        const y = Math.round(mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y)
        const col = cp.from === 'bob' ? '#10b981' : '#818cf8'

        ctx.fillStyle = '#080e1d'
        ctx.strokeStyle = col
        ctx.lineWidth = 1.3
        roundRect(ctx, x - 24, y - 10, 48, 20, 5)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = col
        ctx.font = "600 9.5px 'JetBrains Mono', monospace"
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(cp.label, x, y + 0.5)
      }

      // ---- PHOTON ROUTING ----
      for (const p of state.photons) {
        const px = Math.round(L.fiberLeftX + (L.fiberRightX - L.fiberLeftX) * p.progress)
        let py = fy
        if (p.stateError && (activeClass === 'theta1' || activeClass === 'theta2')) {
          py = Math.round(fy + Math.sin(p.progress * Math.PI * 6) * 8)
        }

        const afterEve = p.progress >= 0.49
        const baseR = p.intensity === 'signal' ? 6.2 : 4.2
        const r = activeClass === 'lambda_' ? Math.max(2.5, Math.min(10.5, baseR * p.laserScale)) : baseR

        let col = p.intensity === 'signal' ? '#22d3ee' : '#818cf8'
        let halo = null
        if (afterEve && p.eveWrongBasis) {
          col = '#f43f5e'
          halo = '#fda4af'
        } else if (p.stateError) {
          col = '#f59e0b'
          halo = '#fb7185'
        }

        if (halo) {
          ctx.save()
          ctx.setLineDash([2.5, 2.5])
          ctx.strokeStyle = halo
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.arc(px, py, r + 4.5, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        }

        ctx.save()
        ctx.fillStyle = col
        ctx.shadowColor = col
        ctx.shadowBlur = afterEve && p.eveWrongBasis ? 12 : 8
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()

        ctx.fillStyle = col
        ctx.font = "600 10.5px 'JetBrains Mono', monospace"
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.fillText(
          `${p.state.symbol}${p.stateError && (activeClass === 'theta1' || activeClass === 'theta2') ? ' Δθ' : p.stateError ? '!' : ''}`,
          px,
          py - r - 5
        )
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      id="quantumCanvas"
      className="block w-screen h-screen cursor-default touch-none"
    />
  )
}
