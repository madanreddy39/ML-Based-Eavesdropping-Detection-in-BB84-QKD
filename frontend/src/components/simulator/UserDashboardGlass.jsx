import { useState } from 'react'
import TelemetrySparkChart from './TelemetrySparkChart.jsx'

function formatCompact(n) {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`
  return String(Math.round(n))
}

export default function UserDashboardGlass({
  eav,
  noise,
  faultClass,
  noiseClasses,
  simSpeed,
  phase,
  simulation,
  testSummary,
  history,
  isBusy,
  onToggleEav,
  onToggleNoise,
  onChangeFaultClass,
  onChangeSpeed,
  onStartSession,
  onReset,
  onStartReplay,
  onStopReplay,
}) {
  const [chartHidden, setChartHidden] = useState(false)

  const modeLabel =
    eav && noise
      ? 'EAV + NOISE'
      : eav
        ? 'EAV'
        : noise
          ? 'NOISE'
          : 'NORMAL'

  const statusBadgeClass =
    eav && noise
      ? 'bg-fuchsia-900/65 text-fuchsia-200 border-fuchsia-400/50'
      : eav
        ? 'bg-rose-900/65 text-rose-200 border-rose-400/50'
        : noise
          ? 'bg-amber-900/65 text-amber-200 border-amber-400/50'
          : 'bg-emerald-900/65 text-emerald-300 border-emerald-400/50'

  const isReplay = phase === 'replay'
  const showResult = (phase === 'complete' || isReplay) && simulation != null
  const showClassicalMetrics = (phase === 'classical' || phase === 'classifying' || phase === 'complete' || isReplay) && simulation != null

  const telemetry = simulation?.telemetry ?? {}
  const zQber =
    showClassicalMetrics && Number.isFinite(telemetry.qber_zbasis_combined)
      ? `${(telemetry.qber_zbasis_combined * 100).toFixed(2)}%`
      : '—'
  const xQber =
    showClassicalMetrics && Number.isFinite(telemetry.qber_xbasis_combined)
      ? `${(telemetry.qber_xbasis_combined * 100).toFixed(2)}%`
      : '—'
  const realTotalClicks =
    (telemetry.total_clicks_signal_intensity ?? 0) + (telemetry.total_clicks_decoy_intensity ?? 0)
  const realClicksDisplay =
    showClassicalMetrics && realTotalClicks > 0
      ? `${formatCompact(realTotalClicks)} clicks`
      : '—'

  const bucketCount =
    eav && noise
      ? testSummary?.buckets?.['eav+noise']
      : eav
        ? testSummary?.buckets?.eav
        : noise
          ? testSummary?.buckets?.noise
          : testSummary?.buckets?.normal

  const startBtnLabel = isBusy
    ? phase === 'quantum'
      ? 'Sending Photons...'
      : phase === 'classical'
        ? 'Sifting Bases...'
        : 'Classifying...'
    : phase === 'complete'
      ? 'Start Next Session'
      : 'Start Communication'

  return (
    <aside
      aria-label="User Dashboard"
      className="w-full glass-panel rounded-2xl p-4 flex flex-col gap-3"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/20 pb-2">
        <div>
          <p className="text-[10px] font-mono-tech uppercase tracking-[0.14em] text-cyan-300">
            Quantum Link Control
          </p>
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">
            User Dashboard
          </h2>
        </div>
        <span className={`text-[11px] font-mono-tech px-2.5 py-0.5 rounded-full border ${statusBadgeClass}`}>
          {modeLabel}
        </span>
      </div>

      {/* Channel Toggles (Eav & Noise) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
            Session Options
          </span>
          <span className="text-[11px] font-mono-tech text-cyan-300">
            {bucketCount ?? '—'} TEST ROWS
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={eav}
            disabled={isBusy}
            onClick={() => onToggleEav(!eav)}
            className={`sensor-pill text-xs font-semibold py-2 px-3 rounded-xl border text-left flex items-center justify-between cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
              eav ? 'active-eav' : 'inactive'
            }`}
          >
            <span>Eav: {eav ? 'ON' : 'OFF'}</span>
            <span className={`w-2.5 h-2.5 rounded-full ${eav ? 'bg-rose-400 shadow-[0_0_8px_#fb7185]' : 'bg-slate-400/70'}`} />
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={noise}
            disabled={isBusy}
            onClick={() => onToggleNoise(!noise)}
            className={`sensor-pill text-xs font-semibold py-2 px-3 rounded-xl border text-left flex items-center justify-between cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
              noise ? 'active-noise' : 'inactive'
            }`}
          >
            <span>Noise: {noise ? 'ON' : 'OFF'}</span>
            <span className={`w-2.5 h-2.5 rounded-full ${noise ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]' : 'bg-slate-400/70'}`} />
          </button>
        </div>

        {noise && (
          <div className="mt-2">
            <label htmlFor="faultPoolSelect" className="block text-[10px] uppercase tracking-wider text-slate-300 mb-1">
              Noise Test Pool
            </label>
            <select
              id="faultPoolSelect"
              value={faultClass}
              disabled={isBusy}
              onChange={(e) => onChangeFaultClass(e.target.value)}
              className="w-full bg-slate-950/70 border border-amber-400/40 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 font-mono-tech focus:outline-none focus:border-amber-400 disabled:opacity-55"
            >
              <option value="random">Random Noise (All 8 Classes)</option>
              {(noiseClasses ?? []).map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Speed + Start / Reset Buttons */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">Simulation Speed</span>
          <span className="font-mono-tech text-sky-300 font-semibold">{simSpeed}x</span>
        </div>
        <input
          type="range"
          min="1"
          max="10"
          value={simSpeed}
          onChange={(e) => onChangeSpeed(parseInt(e.target.value, 10))}
          className="w-full"
        />

        <div className="grid grid-cols-[1fr_auto] gap-2 mt-0.5">
          <button
            type="button"
            onClick={onStartSession}
            disabled={isBusy}
            className="bg-gradient-to-r from-cyan-500/90 to-blue-600/90 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-xs py-2 px-3 rounded-xl shadow-lg shadow-cyan-500/20 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {startBtnLabel}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="border font-semibold text-xs py-2 px-3 rounded-xl transition cursor-pointer bg-white/10 hover:bg-white/15 border-white/20 text-slate-100"
          >
            {isBusy ? 'Stop' : 'Reset'}
          </button>
        </div>
      </div>

      {/* Session Telemetry Readout */}
      <div className="bg-slate-950/55 border border-white/15 rounded-xl p-2.5 flex flex-col gap-1 font-mono-tech text-[11px]">
        <div className="flex justify-between items-center">
          <span className="text-slate-400">REAL DATA CLICKS:</span>
          <span className="text-emerald-300 font-semibold">{realClicksDisplay}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-slate-400">Z / X QBER:</span>
          <span className="text-cyan-300">{zQber} / {xQber}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-slate-400">TEST INPUT:</span>
          <span className="text-white font-semibold">
            {showResult ? simulation.true_label : '—'}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-slate-400">ML OUTPUT:</span>
          <span
            className={
              showResult
                ? simulation.is_threat
                  ? 'text-rose-300 font-semibold'
                  : simulation.is_anomalous
                    ? 'text-amber-300 font-semibold'
                    : 'text-emerald-300 font-semibold'
                : 'text-slate-400 font-semibold'
            }
          >
            {showResult
              ? `${simulation.predicted_class} (${(simulation.confidence * 100).toFixed(1)}%)`
              : '—'}
          </span>
        </div>
        {showResult && (
          <div className="mt-1.5 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => (isReplay ? onStopReplay() : onStartReplay(simulation.predicted_class))}
              className={`w-full rounded-lg border px-2 py-1.5 text-[10.5px] font-semibold transition cursor-pointer ${
                isReplay
                  ? 'border-rose-400/60 bg-rose-500/25 text-rose-100'
                  : 'border-cyan-400/50 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100'
              }`}
            >
              {isReplay
                ? `■ Stop ${simulation.predicted_class} Replay`
                : `▶ Simulate Classified Class (${simulation.predicted_class})`}
            </button>
            <p className="text-[9.5px] leading-tight text-slate-400 font-sans">
              Canvas animates a 10-photon trace; ML scores the real 83-feature test session (N≈10⁸–10¹⁰ pulses).
            </p>
          </div>
        )}
      </div>

      {/* Live Telemetry Spark Chart */}
      <div className="bg-slate-950/55 border border-white/15 rounded-xl p-2.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="uppercase tracking-wider text-sky-300 font-semibold">
            QBER &amp; Threat History
          </span>
          <button
            type="button"
            onClick={() => setChartHidden((v) => !v)}
            className="text-sky-300 hover:text-sky-200 font-mono-tech text-[10px] cursor-pointer"
          >
            {chartHidden ? 'Show' : 'Hide'}
          </button>
        </div>

        <div className="flex items-center gap-3 text-[10px] font-mono-tech text-slate-300">
          <span className="flex items-center gap-1 text-cyan-300">
            <span className="inline-block w-2.5 h-0.5 bg-cyan-400" />Z-QBER
          </span>
          <span className="flex items-center gap-1 text-amber-300">
            <span className="inline-block w-2.5 h-0.5 border-t-2 border-dashed border-amber-400" />X-QBER
          </span>
          <span className="flex items-center gap-1 text-rose-300">
            <span className="inline-block w-2.5 h-0.5 bg-rose-500" />γ-Prob
          </span>
        </div>

        {!chartHidden && (
          <div className="relative w-full h-[92px] rounded-lg overflow-hidden border border-white/10">
            <TelemetrySparkChart history={history} />
          </div>
        )}
      </div>
    </aside>
  )
}
