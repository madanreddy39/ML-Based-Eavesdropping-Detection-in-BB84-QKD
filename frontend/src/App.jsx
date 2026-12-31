import { useCallback, useEffect, useRef, useState } from 'react'
import { getHealth, getTestSummary, runSimulation } from './api/api.js'
import NetworkNodeCards from './components/simulator/NetworkNodeCards.jsx'
import QuantumCanvasStage from './components/simulator/QuantumCanvasStage.jsx'
import UserDashboardGlass from './components/simulator/UserDashboardGlass.jsx'
import { getFaultMeta } from './components/simulator/faultSimMeta.js'

export default function App() {
  const [eav, setEav] = useState(false)
  const [noise, setNoise] = useState(false)
  const [faultClass, setFaultClass] = useState('random')
  const [simSpeed, setSimSpeed] = useState(2)

  // Single-session state machine: 'idle' | 'quantum' | 'classical' | 'classifying' | 'complete' | 'replay'
  const [phase, setPhase] = useState('idle')
  const [replayClass, setReplayClass] = useState(null)
  const [sessionRunId, setSessionRunId] = useState(0)
  const [isFetching, setIsFetching] = useState(false)

  const [backendOk, setBackendOk] = useState(true)
  const [testSummary, setTestSummary] = useState(null)
  const [sessionData, setSessionData] = useState(null)
  const [liveMetrics, setLiveMetrics] = useState(null)
  const [history, setHistory] = useState([])
  const [error, setError] = useState('')

  const reqSeq = useRef(0)
  const sessionDataRef = useRef(null)

  useEffect(() => {
    sessionDataRef.current = sessionData
  }, [sessionData])

  const appendHistory = useCallback((data) => {
    const t = data.telemetry ?? {}
    setHistory((prev) => {
      const next = [
        ...prev,
        {
          session: data.session_number ?? prev.length + 1,
          zQberPct: (t.qber_zbasis_combined ?? 0) * 100,
          xQberPct: (t.qber_xbasis_combined ?? 0) * 100,
          gammaPct: (data.gamma_probability ?? 0) * 100,
        },
      ]
      return next.length > 40 ? next.slice(next.length - 40) : next
    })
  }, [])

  // Initial mount: verify backend & test pool counts only (no communication yet).
  useEffect(() => {
    let active = true
    Promise.allSettled([getHealth(), getTestSummary()]).then(([healthRes, summaryRes]) => {
      if (!active) return
      setBackendOk(healthRes.status === 'fulfilled' && healthRes.value?.status === 'ok')
      if (summaryRes.status === 'fulfilled') {
        setTestSummary(summaryRes.value)
      }
    })
    return () => {
      active = false
    }
  }, [])

  const isBusy = isFetching || phase === 'quantum' || phase === 'classical' || phase === 'classifying'

  const handleStartSession = useCallback(async () => {
    if (isBusy) return
    const id = ++reqSeq.current
    setReplayClass(null)
    setIsFetching(true)
    setError('')

    try {
      const data = await runSimulation({
        eav,
        noise,
        faultClass,
      })
      if (id !== reqSeq.current) return
      setSessionData(data)
      setBackendOk(true)
      setSessionRunId((prev) => prev + 1)
      setPhase('quantum')
    } catch (err) {
      if (id !== reqSeq.current) return
      setError(err.message)
      setBackendOk(false)
      setPhase('idle')
    } finally {
      if (id === reqSeq.current) {
        setIsFetching(false)
      }
    }
  }, [eav, noise, faultClass, isBusy])

  const handleReset = useCallback(() => {
    reqSeq.current += 1
    setReplayClass(null)
    setIsFetching(false)
    setError('')
    setSessionData(null)
    setLiveMetrics(null)
    setPhase('idle')
    setSessionRunId((prev) => prev + 1)
  }, [])

  const handleStartReplay = useCallback((cls) => {
    setReplayClass(cls)
    setPhase('replay')
  }, [])

  const handleStopReplay = useCallback(() => {
    setPhase('complete')
  }, [])

  const handlePhaseComplete = useCallback(
    (completedPhase) => {
      if (completedPhase === 'quantum') {
        setPhase('classical')
      } else if (completedPhase === 'classical') {
        setPhase('classifying')
      } else if (completedPhase === 'classifying') {
        setPhase('complete')
        if (sessionDataRef.current) {
          appendHistory(sessionDataRef.current)
        }
      } else if (completedPhase === 'replay') {
        setPhase('complete')
      }
    },
    [appendHistory]
  )

  const isReplay = phase === 'replay'
  const showResult = (phase === 'complete' || isReplay) && sessionData != null
  const activeClass = isReplay
    ? (replayClass ?? sessionData?.predicted_class ?? 'normal')
    : (showResult ? sessionData.predicted_class : 'normal')
  const meta = getFaultMeta(activeClass)

  // Right-column status banner above User Dashboard
  let bannerBorder = 'border-slate-500/45'
  let bannerTitleClass = 'text-slate-200'
  let bannerTitle = 'STANDBY — NO COMMUNICATION'
  let bannerSubtitle = 'Select options below and click Start Communication'

  if (error) {
    bannerBorder = 'border-rose-400/75'
    bannerTitleClass = 'text-rose-400'
    bannerTitle = 'ML API DISCONNECTED'
    bannerSubtitle = error
  } else if (phase === 'quantum') {
    bannerBorder = 'border-cyan-400/70'
    bannerTitleClass = 'text-cyan-300'
    bannerTitle = `PHASE 1/3 — QUANTUM TRACE (${liveMetrics?.photonsSent ?? 0}/${liveMetrics?.photonsTotal ?? 10})`
    bannerSubtitle = eav ? 'Sample photon route: Alice → Eve → Bob' : 'Sample photon route: Alice → Bob'
  } else if (phase === 'classical') {
    bannerBorder = 'border-emerald-400/70'
    bannerTitleClass = 'text-emerald-300'
    bannerTitle = 'PHASE 2/3 — CLASSICAL SIFTING'
    bannerSubtitle = liveMetrics?.classicalStepLabel || 'Comparing bases, sifted key & QBER'
  } else if (phase === 'classifying') {
    bannerBorder = 'border-indigo-400/75'
    bannerTitleClass = 'text-indigo-300'
    bannerTitle = 'PHASE 3/3 — ML CLASSIFICATION'
    bannerSubtitle = 'Bob sends 83 features (QBER, sifted key, gains)'
  } else if (isReplay) {
    bannerBorder = meta.category === 'threat'
      ? 'threat-pulse-banner border-rose-400/75'
      : meta.category === 'fault'
        ? 'border-amber-400/70'
        : 'border-emerald-400/60'
    bannerTitleClass = meta.category === 'threat'
      ? 'text-rose-400'
      : meta.category === 'fault'
        ? 'text-amber-300'
        : 'text-emerald-400'
    bannerTitle = `REPLAYING ${activeClass} (${liveMetrics?.photonsSent ?? 0}/${liveMetrics?.photonsTotal ?? 10})`
    bannerSubtitle = meta.errorBehavior
  } else if (showResult) {
    bannerBorder = sessionData.is_threat
      ? 'threat-pulse-banner border-rose-400/75'
      : sessionData.is_anomalous
        ? 'border-amber-400/65'
        : 'border-emerald-400/55'
    bannerTitleClass = sessionData.is_threat
      ? 'text-rose-400'
      : sessionData.is_anomalous
        ? 'text-amber-300'
        : 'text-emerald-400'
    bannerTitle = sessionData.is_threat
      ? `⚠ THREAT: ${meta.title} (${activeClass})`
      : sessionData.is_anomalous
        ? `⚡ FAULT: ${meta.title} (${activeClass})`
        : `✓ CHANNEL NOMINAL (${activeClass})`
    bannerSubtitle = `Stopped • Click Sim ${activeClass} or vary options`
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#03060f]">
      {/* Background grid, Quantum Fiber, Classical Channel, Bob→ML link & in-window fault replay */}
      <QuantumCanvasStage
        eavConnected={eav}
        simSpeed={simSpeed}
        phase={phase}
        replayClass={replayClass}
        sessionData={sessionData}
        sessionRunId={sessionRunId}
        onPhaseComplete={handlePhaseComplete}
        onTelemetryTick={setLiveMetrics}
      />

      {/* Crisp, blur-free HTML Network Nodes */}
      <NetworkNodeCards
        eavConnected={eav}
        phase={phase}
        replayClass={replayClass}
        sessionData={sessionData}
        liveMetrics={liveMetrics}
        onStartReplay={handleStartReplay}
        onStopReplay={handleStopReplay}
      />

      {/* Centered Top Heading */}
      <header className="fixed top-3 inset-x-0 z-20 flex justify-center pointer-events-none px-4">
        <div className="glass-panel-subtle rounded-xl px-5 py-2 text-center pointer-events-auto">
          <div className="flex items-center justify-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                backendOk ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]' : 'bg-rose-500 shadow-[0_0_8px_#f43f5e]'
              }`}
            />
            <h1 className="text-sm font-bold tracking-wide text-cyan-100 uppercase">
              Quantum Network Packet Tracer
            </h1>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Decoy-State BB84 Simulation &bull; Local Logistic Regression ML API
          </p>
        </div>
      </header>

      {/* Bottom-Left Compact Optical Legend & Fault Statement (~half size of User Dashboard) */}
      <div className="fixed bottom-4 left-4 z-20 hidden md:flex flex-col gap-1 glass-panel-subtle rounded-xl px-3 py-2.5 text-[10.5px] text-slate-200 pointer-events-none w-[205px]">
        <div className="text-[9.5px] font-mono-tech uppercase tracking-wider text-sky-300 font-semibold border-b border-white/10 pb-1">
          Optical Legend &amp; Fault
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 flex-shrink-0" />
          <span>Signal Photon (μ₁=0.5)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-400 flex-shrink-0" />
          <span>Decoy Photon (μ₂=0.1)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-rose-500 flex-shrink-0" />
          <span>Corrupted Photon</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-2.5 h-0.5 border-t border-dashed border-emerald-400 flex-shrink-0" />
          <span>Classical (Bases / QBER)</span>
        </div>
        <div className="mt-1 pt-1 border-t border-white/10 text-[10px] leading-snug text-slate-300">
          {showResult ? (
            <>
              <span className="text-sky-300 font-semibold font-mono-tech">{activeClass}: </span>
              {meta.affectedNode}
            </>
          ) : (
            <span className="text-slate-400">
              {phase === 'idle' ? 'No active session' : `Phase: ${phase}`}
            </span>
          )}
        </div>
      </div>

      {/* Right Column: Live Status / Result Message DIRECTLY ABOVE User Dashboard */}
      <div className="fixed bottom-4 right-4 z-20 w-[320px] sm:w-[340px] max-h-[calc(100vh-2rem)] flex flex-col gap-2.5">
        <div className={`glass-panel-subtle rounded-xl px-4 py-2 text-center ${bannerBorder}`}>
          <div className={`font-bold text-xs tracking-wider uppercase ${bannerTitleClass}`}>
            {bannerTitle}
          </div>
          <div className="text-[10.5px] text-slate-200 font-mono-tech mt-0.5 truncate">
            {bannerSubtitle}
          </div>
        </div>

        <UserDashboardGlass
          eav={eav}
          noise={noise}
          faultClass={faultClass}
          noiseClasses={testSummary?.noise_classes}
          simSpeed={simSpeed}
          phase={phase}
          simulation={sessionData}
          testSummary={testSummary}
          history={history}
          isBusy={isBusy}
          onToggleEav={setEav}
          onToggleNoise={setNoise}
          onChangeFaultClass={setFaultClass}
          onChangeSpeed={setSimSpeed}
          onStartSession={handleStartSession}
          onReset={handleReset}
          onStartReplay={handleStartReplay}
          onStopReplay={handleStopReplay}
        />
      </div>
    </div>
  )
}
