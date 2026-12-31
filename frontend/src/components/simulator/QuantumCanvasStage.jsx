import { useEffect, useRef } from 'react'
import { computeTopologyLayout } from './topologyLayout.js'

const TOTAL_SESSION_PHOTONS = 10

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
  phase,
  replayClass,
  sessionData,
  sessionRunId,
  onPhaseComplete,
  onTelemetryTick,
}) {
  const canvasRef = useRef(null)
  const propsRef = useRef({
    eavConnected,
    simSpeed,
    phase,
    replayClass,
    sessionData,
    sessionRunId,
    onPhaseComplete,
    onTelemetryTick,
  })

  useEffect(() => {
    propsRef.current = {
      eavConnected,
      simSpeed,
      phase,
      replayClass,
      sessionData,
      sessionRunId,
      onPhaseComplete,
      onTelemetryTick,
    }
  }, [eavConnected, simSpeed, phase, replayClass, sessionData, sessionRunId, onPhaseComplete, onTelemetryTick])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    const bgStars = Array.from({ length: 140 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.2 + 0.3,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.025,
    }))

    const state = {
      photons: [],
      classicalPackets: [],
      mlPackets: [],
      echoRings: [],
      dropSparks: [],
      nextId: 1,
      lastSpawn: 0,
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
      photonsSent: 0,
      photonsReceived: 0,
      siftedCount: 0,
      classicalStageIdx: 0,
      classicalTimer: 0,
      classicalStepLabel: '',
      mlSpawned: false,
      mlArrivedAt: 0,
      lastRunId: -1,
      lastPhase: 'idle',
      lastReplayClass: null,
      phaseCompletedSent: null,
    }

    const resetSessionCounters = () => {
      state.photons = []
      state.classicalPackets = []
      state.mlPackets = []
      state.echoRings = []
      state.dropSparks = []
      state.lastSpawn = 0
      state.deadTimeUntil = 0
      state.eveFlash = null
      state.alicePulse = null
      state.bobEvent = null
      state.det0Clicks = 0
      state.det1Clicks = 0
      state.droppedClicks = 0
      state.afterPulses = 0
      state.interceptCount = 0
      state.laserScale = 1
      state.photonsSent = 0
      state.photonsReceived = 0
      state.siftedCount = 0
      state.classicalStageIdx = 0
      state.classicalTimer = 0
      state.classicalStepLabel = ''
      state.mlSpawned = false
      state.mlArrivedAt = 0
      state.phaseCompletedSent = null
    }

    const pushSnapshot = (now, activeClass) => {
      const pushUi = propsRef.current.onTelemetryTick
      if (!pushUi) return
      pushUi({
        laserScale: state.laserScale,
        det0Clicks: state.det0Clicks,
        det1Clicks: state.det1Clicks,
        droppedClicks: state.droppedClicks,
        afterPulses: state.afterPulses,
        interceptCount: state.interceptCount,
        photonsSent: state.photonsSent,
        photonsReceived: state.photonsReceived,
        photonsTotal: TOTAL_SESSION_PHOTONS,
        siftedCount: state.siftedCount,
        classicalStepLabel: state.classicalStepLabel,
        deadTimeActive: activeClass === 'tau_dt' && now < state.deadTimeUntil,
        alicePulse: state.alicePulse && now - state.alicePulse.at < 750 ? state.alicePulse : null,
        eveFlash: state.eveFlash && now - state.eveFlash.at < 700 ? state.eveFlash : null,
        bobEvent: state.bobEvent && now - state.bobEvent.at < 750 ? state.bobEvent : null,
      })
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
        phase: curPhase,
        replayClass: curReplayClass,
        sessionData: sim,
        sessionRunId: runId,
        onPhaseComplete: finishPhase,
      } = propsRef.current

      const isReplay = curPhase === 'replay'
      const activeClass = isReplay
        ? (curReplayClass ?? sim?.predicted_class ?? 'normal')
        : 'normal'

      if (runId !== state.lastRunId) {
        state.lastRunId = runId
        resetSessionCounters()
        state.lastPhase = curPhase
        state.lastReplayClass = curReplayClass
        pushSnapshot(now, activeClass)
      } else if (curPhase !== state.lastPhase || (curPhase === 'replay' && curReplayClass !== state.lastReplayClass)) {
        state.lastPhase = curPhase
        state.lastReplayClass = curReplayClass
        state.phaseCompletedSent = null
        if (curPhase === 'idle') {
          resetSessionCounters()
        } else if (curPhase === 'replay') {
          state.photons = []
          state.classicalPackets = []
          state.mlPackets = []
          state.echoRings = []
          state.dropSparks = []
          state.lastSpawn = 0
          state.deadTimeUntil = 0
          state.eveFlash = null
          state.bobEvent = null
          state.det0Clicks = 0
          state.det1Clicks = 0
          state.droppedClicks = 0
          state.afterPulses = 0
          state.interceptCount = 0
          state.photonsSent = 0
          state.photonsReceived = 0
        } else if (curPhase === 'classical') {
          state.classicalStageIdx = 0
          state.classicalTimer = 0
          state.classicalStepLabel = 'Comparing Bases'
        } else if (curPhase === 'classifying') {
          state.mlSpawned = false
          state.mlArrivedAt = 0
        } else if (curPhase === 'complete') {
          state.photons = []
          state.classicalPackets = []
          state.mlPackets = []
          state.echoRings = []
          state.dropSparks = []
          state.classicalStepLabel = ''
        }
        pushSnapshot(now, activeClass)
      }

      const showEveInline = isReplay ? activeClass === 'gamma' : eavOn

      const targetBlend = showEveInline ? 1 : 0
      state.eveBlend += (targetBlend - state.eveBlend) * Math.min(1, dt * 6.0)

      const isPhotonPhase = curPhase === 'quantum' || isReplay
      state.laserScale =
        isReplay && activeClass === 'lambda_'
          ? 0.52 + 0.88 * (0.5 + 0.5 * Math.sin(now * 0.0042) * Math.cos(now * 0.0019))
          : 1.0

      const speedScale = 0.65 + speedMul * 0.25

      // ---- PHASE 1 (clean 10-photon trace) OR FINITE 10-PHOTON FAULT REPLAY ----
      if (isPhotonPhase) {
        const canSpawn = state.photonsSent < TOTAL_SESSION_PHOTONS
        const spawnInterval = isReplay ? Math.max(540, 1250 / speedScale) : Math.max(320, 950 / speedScale)

        if (canSpawn && now - state.lastSpawn > spawnInterval) {
          state.lastSpawn = now
          let st
          if (isReplay && activeClass === 'theta1') {
            st = Math.random() < 0.6 ? STATES[2] : STATES[Math.floor(Math.random() * STATES.length)]
          } else if (isReplay && activeClass === 'theta2') {
            st = Math.random() < 0.6 ? STATES[3] : STATES[Math.floor(Math.random() * STATES.length)]
          } else if (isReplay && activeClass === 'delta1') {
            st = Math.random() < 0.6 ? STATES[Math.floor(Math.random() * 2)] : STATES[Math.floor(Math.random() * 4)]
          } else if (isReplay && activeClass === 'delta3') {
            st = Math.random() < 0.6 ? STATES[2 + Math.floor(Math.random() * 2)] : STATES[Math.floor(Math.random() * 4)]
          } else if (isReplay && activeClass === 'Delta_eta') {
            st = Math.random() < 0.6 ? (Math.random() < 0.5 ? STATES[1] : STATES[3]) : STATES[Math.floor(Math.random() * 4)]
          } else {
            st = STATES[Math.floor(Math.random() * STATES.length)]
          }

          const bobBasis = Math.random() < 0.55 ? st.basis : st.basis === 'Z' ? 'X' : 'Z'
          const intensity =
            isReplay && activeClass === 'tau_dt'
              ? Math.random() < 0.8 ? 'signal' : 'decoy'
              : Math.random() < 0.65 ? 'signal' : 'decoy'

          // Only apply class-specific photon errors during post-ML Replay!
          let stateError = false
          if (isReplay && activeClass === 'delta1' && st.basis === 'Z') stateError = true
          if (isReplay && activeClass === 'delta3' && st.basis === 'X') stateError = true
          if (isReplay && activeClass === 'theta1' && st.key === 'phi0X') stateError = true
          if (isReplay && activeClass === 'theta2' && st.key === 'phi1X') stateError = true

          // During Replay of 'gamma', Eve intercepts every photon so match & collapse are clearly visible
          const eveGuessBasis = Math.random() < 0.5 ? 'Z' : 'X'
          const actuallyIntercepted = isReplay && activeClass === 'gamma'
          const eveWrongBasis = actuallyIntercepted && eveGuessBasis !== st.basis
          const resentState = eveWrongBasis
            ? (eveGuessBasis === 'Z'
                ? (Math.random() < 0.5 ? STATES[0] : STATES[1])
                : (Math.random() < 0.5 ? STATES[2] : STATES[3]))
            : st

          state.photonsSent += 1
          state.photons.push({
            id: state.nextId++,
            progress: 0,
            speed: (isReplay ? 0.12 : 0.14) * speedScale,
            intensity,
            state: st,
            resentState,
            eveGuessBasis,
            bobBasis,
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

        const nextPhotons = []
        for (const p of state.photons) {
          p.progress += p.speed * dt

          if (isReplay && activeClass === 'gamma' && !p.eveProcessed && p.progress >= 0.49) {
            p.eveProcessed = true
            state.interceptCount += 1
            state.eveFlash = {
              wrong: p.eveWrongBasis,
              sentBasis: p.state.basis,
              guessBasis: p.eveGuessBasis,
              at: now,
            }
            if (p.eveWrongBasis) {
              state.dropSparks.push({ xOffset: 0, at: now, isEve: true, label: `Eve ${p.eveGuessBasis}≠${p.state.basis}!` })
            }
          }

          if (p.progress >= 1.0) {
            state.photonsReceived += 1
            const det = p.state.det
            let eventType = 'ok'
            let detected = true

            if (isReplay && activeClass === 'tau_dt') {
              if (now < state.deadTimeUntil && p.intensity === 'signal') {
                eventType = 'dead_drop'
                state.droppedClicks += 1
                state.dropSparks.push({ det, at: now, label: 'MISSED (τ_dt)' })
                detected = false
              } else {
                if (p.intensity === 'signal') {
                  state.deadTimeUntil = now + Math.max(600, 1300 / speedScale)
                }
                if (det === 0) state.det0Clicks += 1
                else state.det1Clicks += 1
              }
            } else if (isReplay && activeClass === 'Delta_eta' && det === 1 && Math.random() < 0.65) {
              eventType = 'eta_drop'
              state.droppedClicks += 1
              state.dropSparks.push({ det: 1, at: now, label: 'LOST (η₁ LOW)' })
              detected = false
            } else if (isReplay && activeClass === 'Pap') {
              if (det === 0) state.det0Clicks += 1
              else state.det1Clicks += 1
              if (Math.random() < 0.65) {
                eventType = 'afterpulse'
                state.afterPulses += 1
                state.echoRings.push({ det, at: now })
              }
            } else {
              if (det === 0) state.det0Clicks += 1
              else state.det1Clicks += 1
              if (p.eveWrongBasis || p.stateError) eventType = 'error_click'
            }

            if (!isReplay && detected && p.bobBasis === p.state.basis) {
              state.siftedCount += 1
            }

            state.bobEvent = { det, type: eventType, symbol: p.state.symbol, at: now }
          } else {
            nextPhotons.push(p)
          }
        }
        state.photons = nextPhotons

        if (
          state.photonsSent >= TOTAL_SESSION_PHOTONS &&
          state.photons.length === 0 &&
          state.phaseCompletedSent !== curPhase
        ) {
          state.phaseCompletedSent = curPhase
          pushSnapshot(now, activeClass)
          finishPhase?.(curPhase, {
            sentCount: TOTAL_SESSION_PHOTONS,
            siftedCount: state.siftedCount,
          })
        }
      }

      // ---- PHASE 2: CLASSICAL CHANNEL ----
      if (curPhase === 'classical') {
        const sequence = [
          { from: 'bob', label: 'Bases (Z/X)', step: 'Bob sends measured bases', color: '#38bdf8' },
          { from: 'alice', label: 'Basis Match', step: 'Alice compares & replies', color: '#818cf8' },
          { from: 'bob', label: 'Sifted Key', step: 'Sifting matched-basis bits', color: '#10b981' },
          { from: 'alice', label: 'QBER Check', step: 'Calculating session QBER', color: '#fbbf24' },
        ]
        const stepInterval = Math.max(0.45, 0.95 / speedScale)
        state.classicalTimer += dt

        if (
          state.classicalStageIdx < sequence.length &&
          state.classicalTimer >= state.classicalStageIdx * stepInterval
        ) {
          const item = sequence[state.classicalStageIdx]
          state.classicalStageIdx += 1
          state.classicalStepLabel = item.step
          state.classicalPackets.push({
            id: state.nextId++,
            from: item.from,
            label: item.label,
            color: item.color,
            progress: 0,
            speed: 0.42 * speedScale,
          })
        }

        state.classicalPackets = state.classicalPackets.filter((c) => {
          c.progress += c.speed * dt
          return c.progress < 1.0
        })

        if (
          state.classicalStageIdx >= sequence.length &&
          state.classicalPackets.length === 0 &&
          state.phaseCompletedSent !== 'classical'
        ) {
          state.phaseCompletedSent = 'classical'
          pushSnapshot(now, activeClass)
          finishPhase?.('classical')
        }
      }

      // ---- PHASE 3: BOB → ML APPLICATION (83-Feature Vector) ----
      if (curPhase === 'classifying') {
        if (!state.mlSpawned) {
          state.mlSpawned = true
          state.mlPackets.push({
            id: state.nextId++,
            title: '83-Feature Vector',
            subtitle: 'QBER • Sifted • Gains',
            color: '#10b981',
            progress: 0,
            speed: 0.34 * speedScale,
          })
        }

        state.mlPackets = state.mlPackets.filter((p) => {
          p.progress += p.speed * dt
          return p.progress < 1.0
        })

        if (state.mlPackets.length === 0) {
          if (state.mlArrivedAt === 0) {
            state.mlArrivedAt = now
          } else if (
            now - state.mlArrivedAt >= Math.max(500, 950 / speedScale) &&
            state.phaseCompletedSent !== 'classifying'
          ) {
            state.phaseCompletedSent = 'classifying'
            pushSnapshot(now, activeClass)
            finishPhase?.('classifying')
          }
        }
      }

      state.echoRings = state.echoRings.filter((e) => now - e.at < 950)
      state.dropSparks = state.dropSparks.filter((d) => now - d.at < 950)

      if (now - state.lastUiPush > 120) {
        state.lastUiPush = now
        pushSnapshot(now, activeClass)
      }

      // ================= RENDER BACKGROUND, CHANNELS & PACKETS =================
      const w = window.innerWidth
      const h = window.innerHeight
      const tSec = now * 0.001
      const L = computeTopologyLayout(w, h, state.eveBlend)

      ctx.fillStyle = '#03060f'
      ctx.fillRect(0, 0, w, h)

      const bgGrad = ctx.createRadialGradient(L.cx, L.trunkY + 30, 20, L.cx, L.trunkY + 30, Math.max(w, h) * 0.72)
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

      const qy = L.quantumY
      const cy = L.classicalY
      const qActive = isPhotonPhase
      const cActive = curPhase === 'classical'
      const mActive = curPhase === 'classifying'

      // ---- 1. UPPER QUANTUM FIBER TRUNK ----
      if (state.eveBlend < 0.35) {
        ctx.strokeStyle = qActive ? 'rgba(56, 189, 248, 0.28)' : 'rgba(56, 189, 248, 0.12)'
        ctx.lineWidth = qActive ? 10 : 7
        ctx.beginPath()
        ctx.moveTo(L.fiberLeftX, qy)
        ctx.lineTo(L.fiberRightX, qy)
        ctx.stroke()

        ctx.strokeStyle = qActive ? '#38bdf8' : 'rgba(56, 189, 248, 0.55)'
        ctx.lineWidth = qActive ? 2.4 : 1.8
        ctx.beginPath()
        ctx.moveTo(L.fiberLeftX, qy)
        ctx.lineTo(L.fiberRightX, qy)
        ctx.stroke()

        ctx.save()
        ctx.setLineDash([4, 4])
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(L.eve.cx - 46, L.eve.top + L.eve.h)
        ctx.lineTo(L.eve.cx - 46, qy - 6)
        ctx.moveTo(L.eve.cx + 46, L.eve.top + L.eve.h)
        ctx.lineTo(L.eve.cx + 46, qy - 6)
        ctx.stroke()
        ctx.restore()

        ctx.fillStyle = qActive ? '#7dd3fc' : '#94a3b8'
        ctx.font = "600 10px 'JetBrains Mono', monospace"
        ctx.textAlign = 'center'
        ctx.fillText('QUANTUM CHANNEL (1550nm FIBER)', L.cx, qy - 14)
      } else {
        ctx.strokeStyle = qActive ? 'rgba(56, 189, 248, 0.28)' : 'rgba(56, 189, 248, 0.14)'
        ctx.lineWidth = qActive ? 10 : 7
        ctx.beginPath()
        ctx.moveTo(L.fiberLeftX, qy)
        ctx.lineTo(L.eveInX, qy)
        ctx.stroke()

        ctx.strokeStyle = qActive ? '#38bdf8' : 'rgba(56, 189, 248, 0.65)'
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(L.fiberLeftX, qy)
        ctx.lineTo(L.eveInX, qy)
        ctx.stroke()

        ctx.strokeStyle = qActive ? 'rgba(244, 63, 94, 0.3)' : 'rgba(244, 63, 94, 0.14)'
        ctx.lineWidth = qActive ? 10 : 7
        ctx.beginPath()
        ctx.moveTo(L.eveOutX, qy)
        ctx.lineTo(L.fiberRightX, qy)
        ctx.stroke()

        ctx.strokeStyle = qActive ? '#fb7185' : 'rgba(251, 113, 133, 0.7)'
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(L.eveOutX, qy)
        ctx.lineTo(L.fiberRightX, qy)
        ctx.stroke()

        for (const jx of [L.eveInX, L.eveOutX]) {
          ctx.fillStyle = '#f43f5e'
          ctx.shadowColor = '#f43f5e'
          ctx.shadowBlur = 10
          ctx.beginPath()
          ctx.arc(jx, qy, 4.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.shadowBlur = 0
        }

        ctx.font = "600 9.5px 'JetBrains Mono', monospace"
        ctx.textAlign = 'center'
        ctx.fillStyle = '#7dd3fc'
        ctx.fillText('OPT-IN', Math.round((L.fiberLeftX + L.eveInX) / 2), qy - 13)
        ctx.fillStyle = '#fda4af'
        ctx.fillText('OPT-RESEND', Math.round((L.eveOutX + L.fiberRightX) / 2), qy - 13)
      }

      // ---- 2. LOWER CLASSICAL CHANNEL ----
      ctx.save()
      ctx.strokeStyle = cActive ? 'rgba(16, 185, 129, 0.25)' : 'rgba(148, 163, 184, 0.1)'
      ctx.lineWidth = cActive ? 9 : 6
      ctx.beginPath()
      ctx.moveTo(L.fiberLeftX, cy)
      ctx.lineTo(L.fiberRightX, cy)
      ctx.stroke()

      ctx.setLineDash([7, 5])
      ctx.strokeStyle = cActive ? '#34d399' : 'rgba(148, 163, 184, 0.55)'
      ctx.lineWidth = cActive ? 2.2 : 1.7
      ctx.beginPath()
      ctx.moveTo(L.fiberLeftX, cy)
      ctx.lineTo(L.fiberRightX, cy)
      ctx.stroke()
      ctx.restore()

      ctx.fillStyle = cActive ? '#34d399' : '#64748b'
      ctx.beginPath()
      ctx.arc(L.fiberLeftX, cy, 3.8, 0, Math.PI * 2)
      ctx.arc(L.fiberRightX, cy, 3.8, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = cActive ? '#6ee7b7' : '#cbd5e1'
      ctx.font = "600 10px 'JetBrains Mono', monospace"
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillText('CLASSICAL CHANNEL — Compare Bases • Sifted Key • QBER', L.cx, cy + 11)

      // ---- 3. RECEIVER (BOB) → ML APPLICATION LINK ----
      const bBot = { x: L.bob.cx, y: L.bob.top + L.bob.h }
      const mlTop = { x: L.ml.cx, y: L.ml.top }

      ctx.save()
      ctx.setLineDash([6, 5])
      ctx.lineWidth = mActive ? 2.6 : 1.7
      ctx.strokeStyle = mActive ? '#34d399' : 'rgba(16, 185, 129, 0.48)'
      ctx.beginPath()
      ctx.moveTo(bBot.x, bBot.y)
      ctx.lineTo(mlTop.x, mlTop.y)
      ctx.stroke()
      ctx.restore()

      ctx.fillStyle = mActive ? '#34d399' : '#10b981'
      ctx.beginPath()
      ctx.arc(bBot.x, bBot.y, 4, 0, Math.PI * 2)
      ctx.arc(mlTop.x, mlTop.y, 4, 0, Math.PI * 2)
      ctx.fill()

      const midMlX = Math.round((bBot.x + mlTop.x) / 2)
      const midMlY = Math.round((bBot.y + mlTop.y) / 2)
      if (!mActive) {
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#6ee7b7'
        ctx.font = "600 9.5px 'JetBrains Mono', monospace"
        ctx.fillText('83-Feature Vector', midMlX - 12, midMlY - 6)
        ctx.fillStyle = '#94a3b8'
        ctx.font = "500 9px 'JetBrains Mono', monospace"
        ctx.fillText('(QBER, sifted key, gains, ratios)', midMlX - 12, midMlY + 7)
      }

      // ---- DRAW ON-CANVAS FAULT CALLOUT TAG DURING REPLAY ----
      if (curPhase === 'replay') {
        const callouts = {
          normal: { x: L.cx, y: qy - 38, text: 'CLEAN ROUTE: Matched bases → Det0/Det1 nominal', col: '#34d399' },
          gamma: { x: L.cx, y: qy + 52, text: 'EVE TAP: Wrong basis guess collapses & corrupts resent photon!', col: '#fb7185' },
          delta1: { x: L.alice.cx, y: L.alice.top - 18, text: 'δ₁: Z-basis |0⟩/|1⟩ overlap (<180°) • X stays clean', col: '#fbbf24' },
          delta3: { x: L.alice.cx, y: L.alice.top - 18, text: 'δ₃: X-basis |+⟩/|−⟩ overlap (<180°) • Z stays clean', col: '#fbbf24' },
          theta1: { x: L.alice.cx, y: L.alice.top - 18, text: 'θ₁: Only φ0X (|+⟩) drifts by Δθ along fiber', col: '#fb923c' },
          theta2: { x: L.alice.cx, y: L.alice.top - 18, text: 'θ₂: Only φ1X (|−⟩) drifts by Δθ along fiber', col: '#fb923c' },
          lambda_: { x: L.alice.cx, y: L.alice.top - 18, text: 'λ: Signal & decoy power oscillate together (QBER flat)', col: '#fde047' },
          Pap: { x: L.bob.cx, y: L.bob.top - 18, text: 'Pap: Real click triggers delayed echo after-pulse!', col: '#f0abfc' },
          tau_dt: { x: L.bob.cx, y: L.bob.top - 18, text: 'τ_dt: Blind recovery window drops bright signal photons!', col: '#fda4af' },
          Delta_eta: { x: L.bob.cx, y: L.bob.top - 18, text: 'Δη: Det1 efficiency lower than Det0 → drops photons', col: '#d8b4fe' },
        }
        const tag = callouts[activeClass] ?? callouts.normal
        ctx.font = "600 10px 'JetBrains Mono', monospace"
        const tw = ctx.measureText(tag.text).width + 20
        const tx = Math.max(16, Math.min(w - tw - 16, Math.round(tag.x - tw / 2)))
        const ty = Math.max(76, Math.round(tag.y - 12))
        ctx.fillStyle = 'rgba(7, 12, 26, 0.92)'
        ctx.strokeStyle = tag.col
        ctx.lineWidth = 1.4
        roundRect(ctx, tx, ty, tw, 24, 6)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = tag.col
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(tag.text, tx + tw / 2, ty + 12.5)
      }

      // ---- DRAW ECHO RINGS (Pap) & DROP SPARKS (tau_dt / Delta_eta) AT BOB PORT ----
      for (const ring of state.echoRings) {
        const age = (now - ring.at) / 950
        ctx.strokeStyle = `rgba(232, 121, 249, ${(1 - age) * 0.95})`
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.arc(L.fiberRightX, qy, 8 + age * 28, 0, Math.PI * 2)
        ctx.stroke()
        if (age < 0.85) {
          ctx.fillStyle = `rgba(240, 171, 252, ${(1 - age).toFixed(2)})`
          ctx.font = "700 9.5px 'JetBrains Mono', monospace"
          ctx.textAlign = 'center'
          ctx.fillText('+ECHO', L.fiberRightX - 18, qy - 18 - age * 14)
        }
      }
      for (const sp of state.dropSparks) {
        const age = (now - sp.at) / 950
        ctx.fillStyle = `rgba(251, 113, 133, ${(1 - age).toFixed(2)})`
        ctx.font = "700 9.5px 'JetBrains Mono', monospace"
        ctx.textAlign = 'center'
        if (sp.isEve) {
          ctx.fillText(`✕ ${sp.label}`, L.cx, qy - 46 - age * 14)
        } else {
          ctx.fillText(`✕ ${sp.label}`, L.fiberRightX - 28, qy + 18 + age * 16)
        }
      }

      // ---- DRAW QUANTUM PHOTONS ----
      for (const p of state.photons) {
        const px = Math.round(L.fiberLeftX + (L.fiberRightX - L.fiberLeftX) * p.progress)
        let py = qy
        if (p.stateError && (activeClass === 'theta1' || activeClass === 'theta2')) {
          py = Math.round(qy + Math.sin(p.progress * Math.PI * 6) * 8)
        }

        const afterEve = p.progress >= 0.49
        // During normal pre-ML communication, keep ALL photons uniform color, size, and neutral label.
        // Signal/decoy differentiation, basis tags, and error colors appear only in post-ML fault replay.
        const baseR = isReplay ? (p.intensity === 'signal' ? 6.4 : 4.3) : 5.5
        const r = isReplay && activeClass === 'lambda_' ? Math.max(2.5, Math.min(10.8, baseR * p.laserScale)) : baseR

        let col = isReplay ? (p.intensity === 'signal' ? '#22d3ee' : '#818cf8') : '#22d3ee'
        let halo = null
        let label = isReplay ? `${p.state.symbol} (${p.state.basis})` : p.state.symbol

        if (isReplay && afterEve && p.eveWrongBasis) {
          col = '#f43f5e'
          halo = '#fda4af'
          label = `${p.state.symbol}→${p.resentState.symbol}!`
        } else if (isReplay && p.stateError) {
          col = '#f59e0b'
          halo = '#fb7185'
          label = activeClass === 'theta1' || activeClass === 'theta2'
            ? `${p.state.symbol} Δθ`
            : `${p.state.symbol}!`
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
        ctx.shadowBlur = isReplay && afterEve && p.eveWrongBasis ? 12 : 8
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()

        ctx.fillStyle = col
        ctx.font = "600 10px 'JetBrains Mono', monospace"
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.fillText(label, px, py - r - 4)
      }

      // ---- DRAW CLASSICAL CHANNEL PACKETS ----
      for (const cp of state.classicalPackets) {
        const startX = cp.from === 'alice' ? L.fiberLeftX : L.fiberRightX
        const endX = cp.from === 'alice' ? L.fiberRightX : L.fiberLeftX
        const px = Math.round(startX + (endX - startX) * cp.progress)
        const py = cy
        const arrow = cp.from === 'alice' ? '→' : '←'

        ctx.fillStyle = '#071120'
        ctx.strokeStyle = cp.color
        ctx.lineWidth = 1.5
        roundRect(ctx, px - 46, py - 11, 92, 22, 6)
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = cp.color
        ctx.font = "600 9.5px 'JetBrains Mono', monospace"
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(cp.from === 'alice' ? `${cp.label} ${arrow}` : `${arrow} ${cp.label}`, px, py + 0.5)
      }

      // ---- DRAW 83-FEATURE PACKET (Bob → ML App) ----
      for (const mp of state.mlPackets) {
        const x = Math.round(bBot.x + (mlTop.x - bBot.x) * mp.progress)
        const y = Math.round(bBot.y + (mlTop.y - bBot.y) * mp.progress)

        ctx.fillStyle = '#06151c'
        ctx.strokeStyle = mp.color
        ctx.lineWidth = 1.6
        roundRect(ctx, x - 76, y - 18, 152, 36, 8)
        ctx.fill()
        ctx.stroke()

        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#6ee7b7'
        ctx.font = "700 9.5px 'JetBrains Mono', monospace"
        ctx.fillText(`↓ ${mp.title}`, x, y - 6)
        ctx.fillStyle = '#cbd5e1'
        ctx.font = "500 8.5px 'JetBrains Mono', monospace"
        ctx.fillText(mp.subtitle, x, y + 8)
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
