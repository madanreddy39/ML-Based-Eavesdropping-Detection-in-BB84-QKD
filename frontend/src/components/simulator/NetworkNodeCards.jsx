import { useEffect, useState } from 'react'
import { computeTopologyLayout } from './topologyLayout.js'

function fmtPct(v) {
  return Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : '0.0%'
}

function fmtNum(v, d = 2) {
  return Number.isFinite(v) ? v.toFixed(d) : '0.00'
}

export default function NetworkNodeCards({ eavConnected, simulation, liveMetrics }) {
  const [viewport, setViewport] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }))

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const activeClass = simulation?.predicted_class ?? 'normal'
  const telemetry = simulation?.telemetry ?? {}
  const eveInChannel = eavConnected || activeClass === 'gamma'
  const L = computeTopologyLayout(viewport.w, viewport.h, eveInChannel ? 1 : 0)

  const aliceFault = ['delta1', 'delta3', 'theta1', 'theta2', 'lambda_'].includes(activeClass)
  const bobFault = ['Pap', 'tau_dt', 'Delta_eta'].includes(activeClass)

  const topProbs = Object.entries(simulation?.class_probabilities ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      {/* NODE 1: ALICE-TX01 (Sender) */}
      <div
        style={{ left: L.alice.left, top: L.alice.top, width: L.alice.w, height: L.alice.h }}
        className={`fixed node-card rounded-xl border overflow-hidden flex flex-col ${
          aliceFault ? 'border-amber-400/80' : 'border-cyan-400/50'
        }`}
      >
        <div
          className={`flex items-center gap-2 px-3 py-1.5 border-b border-white/10 ${
            aliceFault ? 'bg-amber-500/15' : 'bg-sky-500/15'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              aliceFault ? 'bg-amber-400 shadow-[0_0_6px_#f59e0b]' : 'bg-emerald-400 shadow-[0_0_6px_#10b981]'
            }`}
          />
          <span className="font-mono-tech text-[11px] font-bold text-white tracking-tight">
            ALICE-TX01 (Sender)
          </span>
        </div>

        <div className="p-2.5 flex-1 flex flex-col justify-between font-mono-tech text-[10.5px] leading-tight text-slate-300">
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">LASER:</span>
              <span className={activeClass === 'lambda_' ? 'text-yellow-300 font-semibold' : 'text-slate-100'}>
                {activeClass === 'lambda_' ? 'DRIFTING (λ)' : 'WCS μ₁/μ₂'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">IM MOD:</span>
              <span className={activeClass === 'delta1' || activeClass === 'delta3' ? 'text-amber-300 font-semibold' : 'text-slate-100'}>
                {activeClass === 'delta1' ? 'Z-LEAK (δ₁)' : activeClass === 'delta3' ? 'X-LEAK (δ₃)' : 'NOMINAL'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">PM MOD:</span>
              <span className={activeClass === 'theta1' || activeClass === 'theta2' ? 'text-orange-300 font-semibold' : 'text-slate-100'}>
                {activeClass === 'theta1' ? 'φ0X Δθ' : activeClass === 'theta2' ? 'φ1X Δθ' : 'LOCKED'}
              </span>
            </div>
          </div>

          <div className="rounded-md border border-white/10 bg-slate-950/75 px-2 py-1 text-[10px]">
            {activeClass === 'lambda_' ? (
              <div className="flex items-center gap-2">
                <span className="text-yellow-300">PWR</span>
                <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-yellow-400 rounded-full"
                    style={{ width: `${Math.max(15, Math.min(100, (liveMetrics?.laserScale ?? 1) * 55))}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-center">
                <span className="text-slate-400">PULSE:</span>
                <span className="text-cyan-300 font-semibold">
                  {liveMetrics?.alicePulse
                    ? `${liveMetrics.alicePulse.symbol} (${liveMetrics.alicePulse.intensity})`
                    : 'READY'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* NODE 2: EVE-TAP01 (Eavesdropper) */}
      <div
        style={{ left: L.eve.left, top: L.eve.top, width: L.eve.w, height: L.eve.h }}
        className={`fixed node-card rounded-xl border overflow-hidden flex flex-col transition-[top] duration-500 ease-out ${
          eveInChannel ? 'border-rose-500/85' : 'border-slate-500/45 border-dashed'
        }`}
      >
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 border-b border-white/10 ${
            eveInChannel ? 'bg-rose-500/20' : 'bg-slate-800/50'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              eveInChannel ? 'bg-rose-500 shadow-[0_0_6px_#f43f5e]' : 'bg-slate-500'
            }`}
          />
          <span className="font-mono-tech text-[10.5px] font-bold text-white truncate">
            EVE-TAP01
          </span>
        </div>

        <div className="px-2.5 py-1.5 flex-1 flex flex-col justify-between font-mono-tech text-[10px]">
          <div className="flex justify-between">
            <span className="text-slate-400">STATE:</span>
            <span className={eveInChannel ? 'text-rose-300 font-semibold' : 'text-slate-400'}>
              {eveInChannel ? 'IN-BETWEEN' : 'STANDBY'}
            </span>
          </div>
          <div
            className={`rounded px-1.5 py-1 text-center text-[9.5px] font-semibold border ${
              liveMetrics?.eveFlash?.wrong
                ? 'bg-rose-500/30 border-rose-400/60 text-rose-100'
                : eveInChannel
                  ? 'bg-slate-950/75 border-rose-500/35 text-rose-200'
                  : 'bg-slate-950/55 border-white/10 text-slate-400'
            }`}
          >
            {eveInChannel
              ? liveMetrics?.eveFlash?.wrong
                ? 'WRONG BASIS → ERR'
                : `INTERCEPTS: ${liveMetrics?.interceptCount ?? 0}`
              : 'Eav OFF (Bypassed)'}
          </div>
        </div>
      </div>

      {/* NODE 3: BOB-RX01 (Receiver) */}
      <div
        style={{ left: L.bob.left, top: L.bob.top, width: L.bob.w, height: L.bob.h }}
        className={`fixed node-card rounded-xl border overflow-hidden flex flex-col ${
          bobFault ? 'border-fuchsia-400/80' : 'border-emerald-400/50'
        }`}
      >
        <div
          className={`flex items-center gap-2 px-3 py-1.5 border-b border-white/10 ${
            bobFault ? 'bg-fuchsia-500/15' : 'bg-emerald-500/15'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              bobFault ? 'bg-fuchsia-400 shadow-[0_0_6px_#e879f9]' : 'bg-emerald-400 shadow-[0_0_6px_#10b981]'
            }`}
          />
          <span className="font-mono-tech text-[11px] font-bold text-white tracking-tight">
            BOB-RX01 (Receiver)
          </span>
        </div>

        <div className="p-2.5 flex-1 flex flex-col justify-between font-mono-tech text-[10px]">
          <div className="space-y-1.5">
            <div>
              <div className="flex justify-between text-slate-300 mb-0.5">
                <span>Det0 (η₀)</span>
                <span>{liveMetrics?.det0Clicks ?? 0}</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: activeClass === 'Delta_eta' ? '92%' : '76%' }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-0.5">
                <span className={activeClass === 'Delta_eta' ? 'text-purple-300 font-semibold' : ''}>
                  Det1 (η₁)
                </span>
                <span>{liveMetrics?.det1Clicks ?? 0}</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${activeClass === 'Delta_eta' ? 'bg-purple-500' : 'bg-sky-400'}`}
                  style={{ width: activeClass === 'Delta_eta' ? '30%' : '74%' }}
                />
              </div>
            </div>
          </div>

          <div
            className={`rounded-md border px-2 py-1 text-[10px] ${
              liveMetrics?.deadTimeActive
                ? 'bg-rose-500/25 border-rose-400/70 text-rose-200'
                : 'bg-slate-950/75 border-white/10 text-slate-200'
            }`}
          >
            {activeClass === 'tau_dt'
              ? liveMetrics?.deadTimeActive
                ? 'DEAD TIME BLIND (τ_dt)'
                : `Missed Sig: ${liveMetrics?.droppedClicks ?? 0}`
              : activeClass === 'Pap'
                ? `Echo Clicks: ${liveMetrics?.afterPulses ?? 0}`
                : activeClass === 'Delta_eta'
                  ? `Det0/Det1: ${fmtNum(telemetry.detector0_detector1_ratio_signal)}x`
                  : `Z:${fmtPct(telemetry.qber_zbasis_combined)} | X:${fmtPct(telemetry.qber_xbasis_combined)}`}
          </div>
        </div>
      </div>

      {/* NODE 4: ML APPLICATION */}
      <div
        style={{ left: L.ml.left, top: L.ml.top, width: L.ml.w, height: L.ml.h }}
        className={`fixed node-card rounded-xl border overflow-hidden flex flex-col ${
          simulation?.is_threat
            ? 'border-rose-500/80'
            : simulation?.is_anomalous
              ? 'border-amber-400/80'
              : 'border-emerald-400/70'
        }`}
      >
        <div
          className={`flex items-center justify-between px-3 py-1.5 border-b border-white/10 ${
            simulation?.is_threat
              ? 'bg-rose-500/20'
              : simulation?.is_anomalous
                ? 'bg-amber-500/15'
                : 'bg-emerald-500/15'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                simulation?.is_threat
                  ? 'bg-rose-500'
                  : simulation?.is_anomalous
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
            />
            <span className="font-mono-tech text-[11px] font-bold text-white">
              ML APPLICATION (LogReg)
            </span>
          </div>
          <span className="font-mono-tech text-[10px] text-cyan-300">
            {fmtPct(simulation?.confidence ?? 0)}
          </span>
        </div>

        <div className="p-2.5 flex-1 flex flex-col justify-between font-mono-tech text-[10px]">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">
              IN: <strong className="text-slate-100">{simulation?.true_label ?? '—'}</strong>
            </span>
            <span className="text-slate-400">
              OUT:{' '}
              <strong
                className={
                  simulation?.is_threat
                    ? 'text-rose-300'
                    : simulation?.is_anomalous
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                }
              >
                {activeClass}
              </strong>
            </span>
          </div>

          <div className="space-y-1.5">
            {topProbs.map(([cls, prob]) => {
              const barColor =
                cls === 'gamma' ? 'bg-rose-500' : cls === 'normal' ? 'bg-emerald-400' : 'bg-amber-400'
              return (
                <div key={cls} className="flex items-center gap-2">
                  <span className="w-16 truncate text-slate-300">{cls}</span>
                  <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.max(3, Math.round(prob * 100))}%` }}
                    />
                  </div>
                  <span className="w-10 text-right text-slate-400">{fmtPct(prob)}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
