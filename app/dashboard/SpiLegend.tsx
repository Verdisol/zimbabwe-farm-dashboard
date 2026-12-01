'use client'

import type { CSSProperties } from 'react'
import { SPI_CLASSES } from './spiScale'

export default function SpiLegend({
  scaleMonths = 3,
  reference = '1991–2020',
  validFor,
  style,
}: {
  scaleMonths?: number
  reference?: string
  validFor?: string
  style?: CSSProperties
}) {
  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.94)',
        borderRadius: '12px',
        padding: '10px 12px',
        boxShadow: '0 2px 10px rgba(0,0,0,0.30)',
        fontSize: '12px',
        color: '#0f172a',
        minWidth: '150px',
        lineHeight: 1.35,
        ...style,
      }}
    >
      <div style={{ fontWeight: 800, fontSize: '13px' }}>SPI</div>
      <div>{scaleMonths}-month</div>
      <div style={{ fontSize: '11px', color: '#475569' }}>Reference {reference}</div>
      {validFor && <div style={{ fontSize: '11px', color: '#475569' }}>{validFor}</div>}
      <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        {SPI_CLASSES.map((c) => (
          <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '16px',
                height: '12px',
                background: c.color,
                border: '1px solid rgba(0,0,0,0.25)',
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span>{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
