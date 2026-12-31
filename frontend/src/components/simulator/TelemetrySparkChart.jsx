import { useEffect, useRef } from 'react'

export default function TelemetrySparkChart({ history }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const rect = canvas.getBoundingClientRect()
    const w = Math.max(10, Math.round(rect.width || 300))
    const h = Math.max(10, Math.round(rect.height || 110))
    const targetW = Math.round(w * dpr)
    const targetH = Math.round(h * dpr)
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    ctx.fillStyle = '#060b18'
    ctx.fillRect(0, 0, w, h)

    const padL = 34
    const padR = 8
    const padT = 8
    const padB = 16
    const plotW = Math.max(10, w - padL - padR)
    const plotH = Math.max(10, h - padT - padB)

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)'
    ctx.lineWidth = 1
    for (let i = 0; i <= 3; i++) {
      const y = padT + (plotH * i) / 3
      ctx.beginPath()
      ctx.moveTo(padL, y)
      ctx.lineTo(w - padR, y)
      ctx.stroke()
    }

    if (!history || history.length < 2) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.65)'
      ctx.font = "10px 'JetBrains Mono', monospace"
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(
        history?.length === 1
          ? 'Run 1 more session to plot trend'
          : 'Start a session to record QBER',
        padL + plotW / 2,
        padT + plotH / 2
      )
      return
    }

    let yMax = 10
    for (const pt of history) {
      yMax = Math.max(yMax, pt.zQberPct, pt.xQberPct, pt.gammaPct)
    }
    yMax = Math.min(100, Math.ceil(yMax * 1.15))

    const mapX = (i) => padL + (i / (history.length - 1)) * plotW
    const mapY = (val) => padT + plotH - (Math.min(val, yMax) / yMax) * plotH

    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)'
    ctx.font = "9px 'JetBrains Mono', monospace"
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    for (let i = 0; i <= 3; i++) {
      const val = yMax * (1 - i / 3)
      ctx.fillText(`${val.toFixed(0)}%`, padL - 4, padT + (plotH * i) / 3)
    }

    ctx.textBaseline = 'bottom'
    ctx.textAlign = 'left'
    ctx.fillText(`#${history[0].session}`, padL, h - 2)
    ctx.textAlign = 'right'
    ctx.fillText(`#${history[history.length - 1].session}`, w - padR, h - 2)

    // Z-QBER (Cyan solid)
    ctx.strokeStyle = '#22d3ee'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    history.forEach((pt, i) => {
      const x = mapX(i)
      const y = mapY(pt.zQberPct)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()

    // X-QBER (Amber dashed)
    ctx.save()
    ctx.strokeStyle = '#fbbf24'
    ctx.lineWidth = 1.6
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    history.forEach((pt, i) => {
      const x = mapX(i)
      const y = mapY(pt.xQberPct)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
    ctx.restore()

    // Gamma Probability (Rose solid)
    ctx.strokeStyle = '#f43f5e'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    history.forEach((pt, i) => {
      const x = mapX(i)
      const y = mapY(pt.gammaPct)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
  }, [history])

  return <canvas ref={canvasRef} className="w-full h-full block" />
}
