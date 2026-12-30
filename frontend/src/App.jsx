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
  const [autoStream, setAutoStream] = useState(false)

  const [backendOk, setBackendOk] = useState(true)
  const [testSummary, setTestSummary] = useState(null)
  const [simulation, setSimulation] = useState(null)
  const [liveMetrics, setLiveMetrics] = useState(null)
  const [history, setHistory] = useState([])
  const [isSimulating, setIsSimulating] = useState(false)
  const [error, setError] = useState('')

  const reqSeq = useRef(0)

  const appendHistory = (data) => {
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
  }

  const triggerSimulation = useCallback(async (nextEav, nextNoise, nextFault) => {
    const id = ++reqSeq.current
    setIsSimulating(true)
    setError('')

    try {
      const data = await runSimulation({
        eav: nextEav,
        noise: nextNoise,
        faultClass: nextFault,
      })
      if (id === reqSeq.current) {
        setSimulation(data)
        setBackendOk(true)
        appendHistory(data)
      }
    } catch (err) {
      if (id === reqSeq.current) {
        setError(err.message)
        setBackendOk(false)
      }
    } finally {
      if (id === reqSeq.current) {
        setIsSimulating(false)
      }
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.allSettled([
      getHealth(),
      getTestSummary(),
      runSimulation({ eav: false, noise: false, faultClass: null }),
    ]).then(([healthRes, summaryRes, simRes]) => {
      if (!active) return
      setBackendOk(healthRes.status === 'fulfilled' && healthRes.value?.status === 'ok')
      if (summaryRes.status === 'fulfilled') setTestSummary(summaryRes.value)
      if (simRes.status === 'fulfilled') {
        setSimulation(simRes.value)
        appendHistory(simRes.value)
      } else {
        setError(simRes.reason?.message ?? 'Unable to connect to ML API')
      }
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!autoStream) return undefined
    const timer = window.setInterval(() => {
      triggerSimulation(eav, noise, faultClass)
    }, 4500)
    return () => window.clearInterval(timer)
  }, [autoStream, eav, noise, faultClass, triggerSimulation])

  const handleToggleEav = (nextEav) => {
    setEav(nextEav)
    triggerSimulation(nextEav, noise, faultClass)
  }

  const handleToggleNoise = (nextNoise) => {
    setNoise(nextNoise)
    triggerSimulation(eav, nextNoise, faultClass)
  }

  const handleChangeFaultClass = (nextFault) => {
    setFaultClass(nextFault)
    triggerSimulation(eav, noise, nextFault)
  }

  const activeClass = simulation?.predicted_class ?? 'normal'
  const meta = getFaultMeta(activeClass)

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#03060f]">
      {/* Background grid, fiber links & slow photon/packet routing */}
      <QuantumCanvasStage
        eavConnected={eav}
        simSpeed={simSpeed}
        simulation={simulation}
        onTelemetryTick={setLiveMetrics}
      />

      {/* Crisp, blur-free HTML Network Nodes (Alice, Eve, Bob, ML App) */}
      <NetworkNodeCards
        eavConnected={eav}
        simulation={simulation}
        liveMetrics={liveMetrics}
      />

      {/* Centered Top Heading (flex-centered without subpixel transform blur) */}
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
          <span className="inline-block w-2.5 h-0.5 bg-emerald-400 flex-shrink-0" />
          <span>83-Feature Telemetry</span>
        </div>
        <div className="mt-1 pt-1 border-t border-white/10 text-[10px] leading-snug text-slate-300">
          <span className="text-sky-300 font-semibold font-mono-tech">{activeClass}: </span>
          {meta.affectedNode}
        </div>
      </div>

      {/* Right Column: Live Message DIRECTLY ABOVE User Dashboard */}
      <div className="fixed bottom-4 right-4 z-20 w-[320px] sm:w-[340px] max-h-[calc(100vh-2rem)] flex flex-col gap-2.5">
        {(error || simulation) && (
          error ? (
            <div className="glass-panel-subtle border-rose-400/75 rounded-xl px-4 py-2 text-center">
              <div className="text-rose-400 font-bold text-xs uppercase tracking-wider">
                ML API Disconnected
              </div>
              <div className="text-[11px] text-slate-200 font-mono-tech mt-0.5 truncate">
                {error}
              </div>
            </div>
          ) : (
            <div
              className={`glass-panel-subtle rounded-xl px-4 py-2 text-center ${
                simulation.is_threat
                  ? 'threat-pulse-banner border-rose-400/75'
                  : simulation.is_anomalous
                    ? 'border-amber-400/65'
                    : 'border-emerald-400/55'
              }`}
            >
              <div
                className={`font-bold text-xs tracking-wider uppercase ${
                  simulation.is_threat
                    ? 'text-rose-400'
                    : simulation.is_anomalous
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                }`}
              >
                {simulation.is_threat
                  ? `⚠ THREAT: ${meta.title} (${activeClass})`
                  : simulation.is_anomalous
                    ? `⚡ FAULT: ${meta.title} (${activeClass})`
                    : `✓ CHANNEL NOMINAL (${activeClass})`}
              </div>
              <div className="text-[10.5px] text-slate-200 font-mono-tech mt-0.5">
                {meta.affectedNode} &bull; {meta.badgeText}
              </div>
            </div>
          )
        )}

        <UserDashboardGlass
          eav={eav}
          noise={noise}
          faultClass={faultClass}
          noiseClasses={testSummary?.noise_classes}
          simSpeed={simSpeed}
          autoStream={autoStream}
          isSimulating={isSimulating}
          simulation={simulation}
          testSummary={testSummary}
          history={history}
          onToggleEav={handleToggleEav}
          onToggleNoise={handleToggleNoise}
          onChangeFaultClass={handleChangeFaultClass}
          onChangeSpeed={setSimSpeed}
          onRunNext={() => triggerSimulation(eav, noise, faultClass)}
          onToggleAutoStream={() => setAutoStream((v) => !v)}
        />
      </div>
    </div>
  )
}
