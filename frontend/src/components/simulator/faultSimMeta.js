export const FAULT_SIM_META = {
  normal: {
    id: 'normal',
    title: 'Clean Quantum Channel',
    category: 'normal',
    affectedNode: 'All Nodes Nominal',
    badgeText: 'NOMINAL',
    color: '#10b981',
    accentBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    description:
      'Alice emits orthogonal Z and X states at calibrated signal/decoy intensities. Photons reach Bob cleanly with minimal background dark counts.',
    errorBehavior: 'Matched-basis photons click cleanly on Det0/Det1; QBER Z & X stay near baseline (~1%).',
  },
  gamma: {
    id: 'gamma',
    title: 'Intercept-Resend Attack (Eve)',
    category: 'threat',
    affectedNode: 'In-Line Optical Tap (Eve)',
    badgeText: 'SECURITY THREAT',
    color: '#f43f5e',
    accentBg: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
    description:
      'Eve intercepts photons mid-fiber, measures each in a randomly guessed Z/X basis, and resends a fresh photon. Wrong-basis guesses corrupt the state.',
    errorBehavior: 'Eve flashes on wrong-basis guesses and resends red corrupted photons; Z-QBER and X-QBER rise equally.',
  },
  delta1: {
    id: 'delta1',
    title: 'Z-Basis State-Prep Error',
    category: 'fault',
    affectedNode: 'Alice Z-Intensity Modulator',
    badgeText: 'DEVICE FAULT',
    color: '#f59e0b',
    accentBg: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    description:
      'Alice’s Z-basis modulator has imperfect extinction, leaving |0⟩ and |1⟩ non-orthogonal (< 180°). X-basis states remain unaffected.',
    errorBehavior: 'Z-basis photons (φ0Z, φ1Z) travel with state-overlap distortion; Z-QBER spikes asymmetrically while X-QBER stays flat.',
  },
  delta3: {
    id: 'delta3',
    title: 'X-Basis State-Prep Error',
    category: 'fault',
    affectedNode: 'Alice X-Intensity Modulator',
    badgeText: 'DEVICE FAULT',
    color: '#f59e0b',
    accentBg: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    description:
      'Imperfect extinction on Alice’s X-basis modulator path causes |+⟩ and |−⟩ states to overlap, while Z-basis states stay clean.',
    errorBehavior: 'X-basis photons (φ0X, φ1X) carry overlap distortion; X-QBER rises symmetrically while Z-QBER stays flat.',
  },
  theta1: {
    id: 'theta1',
    title: 'Phase Drift on φ0X',
    category: 'fault',
    affectedNode: 'Alice Phase Modulator (φ0X)',
    badgeText: 'DEVICE FAULT',
    color: '#fb923c',
    accentBg: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    description:
      'Phase modulator voltage drift rotates only the X-basis 0 state (φ0X / |+⟩) by Δθ away from its target phase.',
    errorBehavior: 'Only φ0X photons wobble with phase offset Δθ and mis-click at Bob; φ1X and Z states remain clean.',
  },
  theta2: {
    id: 'theta2',
    title: 'Phase Drift on φ1X',
    category: 'fault',
    affectedNode: 'Alice Phase Modulator (φ1X)',
    badgeText: 'DEVICE FAULT',
    color: '#fb923c',
    accentBg: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    description:
      'Phase modulator voltage drift rotates only the X-basis 1 state (φ1X / |−⟩) by Δθ, leaving φ0X clean.',
    errorBehavior: 'Only φ1X photons wobble with phase offset Δθ and trigger errors at Bob; φ0X and Z states remain clean.',
  },
  lambda_: {
    id: 'lambda_',
    title: 'Laser Intensity Fluctuation',
    category: 'fault',
    affectedNode: 'Alice WCS Laser Source',
    badgeText: 'DEVICE FAULT',
    color: '#eab308',
    accentBg: 'bg-yellow-500/20 text-yellow-300 border-yellow-400/40',
    description:
      'Alice’s laser power drifts pulse-to-pulse, shifting signal (μ₁) and decoy (μ₂) photon intensities together without altering polarization.',
    errorBehavior: 'Photon pulse sizes oscillate wildly along the fiber; Signal/Decoy ratios shift while QBER stays low.',
  },
  Pap: {
    id: 'Pap',
    title: 'Detector After-Pulsing',
    category: 'fault',
    affectedNode: 'Bob Single-Photon Detectors',
    badgeText: 'DEVICE FAULT',
    color: '#d946ef',
    accentBg: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40',
    description:
      'Trapped charges inside Bob’s avalanche photodiodes spontaneously re-fire a phantom "echo" click moments after a genuine photon click.',
    errorBehavior: 'Photons arrive cleanly, then Bob’s detectors emit delayed magenta echo after-pulses piling extra clicks onto common outcomes.',
  },
  tau_dt: {
    id: 'tau_dt',
    title: 'Detector Dead Time',
    category: 'fault',
    affectedNode: 'Bob Detector Recovery Window',
    badgeText: 'DEVICE FAULT',
    color: '#38bdf8',
    accentBg: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    description:
      'After firing, Bob’s detector enters a blind recovery period (τ_dt). High-rate bright signal pulses arriving during dead time are missed.',
    errorBehavior: 'Bob’s detector locks in a blind recovery window after clicks, causing bright signal photons to bounce/drop.',
  },
  Delta_eta: {
    id: 'Delta_eta',
    title: 'Detector Efficiency Mismatch',
    category: 'fault',
    affectedNode: 'Bob Det0 vs Det1 Sensitivity',
    badgeText: 'DEVICE FAULT',
    color: '#a855f7',
    accentBg: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
    description:
      'Bob’s Det1 is less efficient than Det0 (η₁ < η₀), causing a systematic detection shortfall on Det1 outcomes across both bases.',
    errorBehavior: 'Photons routed to Det0 click normally while Det1 drops/attenuates incoming photons, skewing Det0/Det1 ratio.',
  },
}

export function getFaultMeta(className) {
  return FAULT_SIM_META[className] ?? FAULT_SIM_META.normal
}
