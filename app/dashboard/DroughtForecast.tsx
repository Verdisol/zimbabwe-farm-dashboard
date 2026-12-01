'use client'

import { useEffect, useState } from 'react'
import { getSavedLocation } from './locationData'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'

export default function DroughtForecast() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loc = getSavedLocation()
    const district = loc ? loc.name : 'Harare'

    fetch(`${API_URL}/api/drought/${encodeURIComponent(district)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`)
        return res.json()
      })
      .then((data) => {
        setData(data)
        setLoading(false)
      })
      .catch((err) => {
        console.error("API Error:", err) // Prints to the browser console
        setError(`Could not load AI forecast: ${err.message}`)
        setLoading(false)
      })
  }, [])

  if (loading) {
    return (
      <div style={{ background: 'rgba(255,255,255,0.2)', padding: '20px', borderRadius: '16px', marginBottom: '16px' }}>
        <p style={{ color: '#334155', margin: 0 }}>🧠 AI is analyzing El Niño and rainfall patterns...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div style={{ background: 'rgba(220,38,38,0.1)', padding: '20px', borderRadius: '16px', marginBottom: '16px', color: '#7f1d1d' }}>
        <p style={{ margin: 0 }}>⚠️ {error}</p>
      </div>
    )
  }

  if (!data) return null

  const isElNino = data.enso.phase === 'el_nino'
  const isLaNina = data.enso.phase === 'la_nina'
  
  const ensoColor = isElNino ? '#dc2626' : isLaNina ? '#0ea5e9' : '#22c55e'
  const ensoLabel = isElNino ? 'El Niño (Hot & Dry)' : isLaNina ? 'La Niña (Wet)' : 'Neutral Conditions'

  return (
    <div style={{ background: 'rgba(255,255,255,0.25)', backdropFilter: 'blur(10px)', borderRadius: '16px', padding: '20px', marginBottom: '16px', border: '1px solid rgba(0,255,136,0.3)' }}>
      
      {/* ENSO Banner */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', background: `${ensoColor}20`, padding: '12px 16px', borderRadius: '12px', border: `1px solid ${ensoColor}` }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '16px', color: ensoColor }}>🌊 ENSO Status: {ensoLabel}</h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#334155' }}>ONI Index: {data.enso.oni}</p>
        </div>
        <div style={{ fontSize: '32px' }}>{isElNino ? '🔥' : isLaNina ? '🌧️' : '🌤️'}</div>
      </div>

      {/* 3-Month Forecast */}
      <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#0f3d20' }}>🔮 AI 3-Month Drought Forecast</h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '16px' }}>
        {data.forecast.map((f: any, i: number) => (
          <div key={i} style={{ background: 'rgba(255,255,255,0.5)', padding: '12px', borderRadius: '10px', textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>Month {f.lead_months}</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: f.p_drought > 0.5 ? '#dc2626' : '#16803c', margin: '4px 0' }}>
              {Math.round(f.p_drought * 100)}%
            </div>
            <div style={{ fontSize: '10px', color: '#64748b' }}>Drought Chance</div>
          </div>
        ))}
      </div>

      {/* Drought Window & Advice */}
      <div style={{ background: 'rgba(0,255,136,0.1)', padding: '12px', borderRadius: '10px' }}>
        <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', color: '#0f3d20' }}>📋 Advisory</h4>
        {data.advice.map((a: any, i: number) => (
          <p key={i} style={{ margin: '4px 0', fontSize: '13px', color: '#1f2937' }}>• {a.text_en}</p>
        ))}
      </div>
    </div>
  )
}
