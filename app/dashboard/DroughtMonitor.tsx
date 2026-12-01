'use client'

import { useEffect, useState } from 'react'
import { getSavedLocation, District, districts } from './locationData'

const cardStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.20)',
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
  borderRadius: '16px',
  padding: '20px',
  border: '1px solid rgba(0,255,136,0.20)',
  boxShadow: '0 0 15px rgba(0,255,136,0.18)',
  marginBottom: '16px'
}

export default function DroughtMonitor({ aiForecast }: { aiForecast?: any }) {
  const [location, setLocation] = useState<District>(districts[0])
  const [terrain, setTerrain] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const saved = getSavedLocation()
    if (saved) setLocation(saved)
    const onLocationChange = () => {
      const updated = getSavedLocation()
      if (updated) setLocation(updated)
    }
    window.addEventListener('locationChanged', onLocationChange)
    window.addEventListener('storage', onLocationChange)
    return () => {
      window.removeEventListener('locationChanged', onLocationChange)
      window.removeEventListener('storage', onLocationChange)
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    // Fetch Terrain (Elevation)
    fetch(`https://api.open-meteo.com/v1/elevation?latitude=${location.lat}&longitude=${location.lng}`)
      .then(r => r.json())
      .then(data => {
        const elev = data.elevation?.[0] ?? null
        if (elev !== null) {
          let zone = 'Unknown'
          if (elev < 900) zone = 'Lowveld'
          else if (elev < 1200) zone = 'Middleveld'
          else if (elev < 2000) zone = 'Highveld'
          else zone = 'Eastern Highlands'
          
          let slopeClass = 'Gentle (0–2%)'
          let advice = 'Terrain is very flat. Excellent for mechanised farming, irrigation, and all crop types.'
          if (zone === 'Middleveld') { slopeClass = 'Flat to Moderate (2–5%)'; advice = 'Gentle slopes. Suitable for most crops. Consider contour ploughing on sloping portions.'; }
          if (zone === 'Highveld') { slopeClass = 'Moderate (5–10%)'; advice = 'Moderate slopes. Contour ploughing and conservation agriculture recommended.'; }
          if (zone === 'Eastern Highlands') { slopeClass = 'Steep (>10%)'; advice = 'Steep terrain. Best for forestry, tea, and orchards. Row cropping is risky.'; }
          
          setTerrain({ elevation: elev, reliefZone: zone, slopeClass, advice })
        }
      })
      .finally(() => setLoading(false))
  }, [location])

  if (loading) return <div style={cardStyle}><p>Loading detailed monitor...</p></div>

  const isElNino = aiForecast?.enso?.phase === 'el_nino'
  const isLaNina = aiForecast?.enso?.phase === 'la_nina'
  const ensoColor = isElNino ? '#dc2626' : isLaNina ? '#0ea5e9' : '#22c55e'
  const ensoLabel = isElNino ? 'El Niño (Hot & Dry)' : isLaNina ? 'La Niña (Wet)' : 'Neutral Conditions'
  
  const maxDroughtProb = aiForecast?.forecast ? Math.max(...aiForecast.forecast.map((f: any) => f.p_drought)) : 0
  const isDroughtScenario = maxDroughtProb > 0.5

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      
      {/* Terrain Card */}
      {terrain && (
        <div style={{ ...cardStyle, borderLeft: '6px solid #8b5cf6', background: 'rgba(139,92,246,0.08)' }}>
          <h3 style={{ fontSize: '15px', color: '#4c1d95', margin: 0, fontWeight: 700 }}>⛰️ Terrain & Elevation for {location.name}</h3>
          <p style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>Copernicus DEM GLO-90 via Open-Meteo</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', marginTop: '14px' }}>
            <div style={{ background: 'rgba(255,255,255,0.35)', padding: '12px', borderRadius: '10px', textAlign: 'center' }}>
              <p style={{ fontSize: '11px', color: '#4c1d95', margin: 0, fontWeight: 600, textTransform: 'uppercase' }}>Elevation</p>
              <p style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', margin: '4px 0 0 0' }}>{terrain.elevation.toFixed(0)} m</p>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.35)', padding: '12px', borderRadius: '10px', textAlign: 'center' }}>
              <p style={{ fontSize: '11px', color: '#4c1d95', margin: 0, fontWeight: 600, textTransform: 'uppercase' }}>Relief Zone</p>
              <p style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: '4px 0 0 0' }}>{terrain.reliefZone}</p>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.35)', padding: '12px', borderRadius: '10px', textAlign: 'center' }}>
              <p style={{ fontSize: '11px', color: '#4c1d95', margin: 0, fontWeight: 600, textTransform: 'uppercase' }}>Slope Class</p>
              <p style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', margin: '4px 0 0 0' }}>{terrain.slopeClass}</p>
            </div>
          </div>
          <div style={{ marginTop: '12px', background: 'rgba(139,92,246,0.10)', border: '1px solid rgba(139,92,246,0.30)', padding: '12px', borderRadius: '10px' }}>
            <p style={{ fontSize: '12px', color: '#1f2937', margin: 0, lineHeight: 1.6 }}><strong>Terrain advice:</strong> {terrain.advice}</p>
          </div>
        </div>
      )}

      {/* 🛑 AI BACKEND OUTLOOK (Replaces Open-Meteo) */}
      {aiForecast && (
        <div style={{ ...cardStyle, borderLeft: `6px solid ${ensoColor}`, background: isDroughtScenario ? 'rgba(220,38,38,0.05)' : 'rgba(255,255,255,0.20)' }}>
          <h3 style={{ fontSize: '15px', color: '#0f3d20', margin: 0, fontWeight: 700 }}>Seasonal Climate Outlook (AI Backend)</h3>
          <p style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>Powered by Python Random Forest & NOAA ONI Data</p>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '14px', padding: '14px', background: 'rgba(255,255,255,0.35)', borderRadius: '12px' }}>
            <span style={{ fontSize: '36px' }}>{isElNino ? '🔥' : isLaNina ? '🌧️' : '🌤️'}</span>
            <div>
              <p style={{ fontSize: '20px', fontWeight: 800, color: ensoColor, margin: 0 }}>ENSO Status: {ensoLabel}</p>
              <p style={{ fontSize: '12px', color: '#334155', margin: '4px 0 0 0' }}>ONI Index: {aiForecast.enso.oni}</p>
            </div>
          </div>

          <div style={{ marginTop: '14px' }}>
            <p style={{ fontSize: '11px', color: '#0f3d20', margin: '0 0 8px 0', fontWeight: 700, textTransform: 'uppercase' }}>AI Month-by-Month Drought Projection</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: '8px' }}>
              {aiForecast.forecast.map((f: any, i: number) => {
                const isDry = f.p_drought > 0.5
                return (
                  <div key={i} style={{ background: isDry ? 'rgba(220,38,38,0.10)' : 'rgba(255,255,255,0.35)', padding: '10px', borderRadius: '10px', textAlign: 'center', border: isDry ? '1px solid rgba(220,38,38,0.35)' : '1px solid rgba(0,255,136,0.20)' }}>
                    <div style={{ fontSize: '11px', color: '#334155', fontWeight: 600 }}>Month {f.lead_months}</div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: isDry ? '#dc2626' : '#0f172a', marginTop: '4px' }}>{Math.round(f.p_drought * 100)}%</div>
                    <div style={{ fontSize: '10px', color: '#475569' }}>Drought Chance</div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* 🛑 AI DRIVEN PLANTING STRATEGY */}
      <div style={{ ...cardStyle, borderLeft: '6px solid #f59e0b', background: isDroughtScenario ? 'rgba(220,38,38,0.05)' : 'rgba(245,158,11,0.05)' }}>
        <h3 style={{ fontSize: '15px', color: '#78350f', margin: 0, fontWeight: 700 }}>🌱 Planting Strategy for {location.name}</h3>
        <p style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>Based on the AI seasonal forecast</p>

        <div style={{ marginTop: '14px', background: 'rgba(255,255,255,0.45)', border: '1px solid rgba(245,158,11,0.35)', padding: '14px', borderRadius: '12px' }}>
          <p style={{ fontSize: '14px', fontWeight: 800, color: isDroughtScenario ? '#dc2626' : '#78350f', margin: 0 }}>
            {isDroughtScenario ? 'El Niño/Drought Year — Plant early varieties' : 'Good rainfall year — Full season available'}
          </p>
        </div>

        <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ background: 'rgba(255,248,225,0.75)', padding: '12px', borderRadius: '10px' }}>
            <p style={{ fontSize: '11px', color: '#7a4a1f', margin: 0, fontWeight: 700, textTransform: 'uppercase' }}>📅 Planting window</p>
            <p style={{ fontSize: '13px', color: '#1f2937', margin: '6px 0 0 0', lineHeight: 1.6 }}>
              {isDroughtScenario ? 'Plant with the first effective rains. Prepare basins (15x15x15cm) to capture moisture.' : 'Plant with the first effective rains in December. Prepare basins for optimal water retention.'}
            </p>
          </div>
          <div style={{ background: isDroughtScenario ? 'rgba(14,165,233,0.12)' : 'rgba(0,255,136,0.08)', border: isDroughtScenario ? '1px solid rgba(14,165,233,0.40)' : '1px solid rgba(0,255,136,0.30)', padding: '12px', borderRadius: '10px' }}>
            <p style={{ fontSize: '11px', color: isDroughtScenario ? '#0c4a6e' : '#0f3d20', margin: 0, fontWeight: 700, textTransform: 'uppercase' }}>💧 Bridging irrigation</p>
            <p style={{ fontSize: '13px', color: '#1f2937', margin: '6px 0 0 0', lineHeight: 1.6 }}>
              {isDroughtScenario ? 'High risk of dry spells. Apply supplementary irrigation (20-25mm every 5-7 days) to protect flowering.' : 'Normal rainfall expected. Monitor 10-day forecasts.'}
            </p>
          </div>
          <div style={{ background: 'rgba(0,255,136,0.08)', padding: '12px', borderRadius: '10px', border: '1px solid rgba(0,255,136,0.30)' }}>
            <p style={{ fontSize: '11px', color: '#0f3d20', margin: 0, fontWeight: 700, textTransform: 'uppercase' }}>🌾 Variety advice</p>
            <p style={{ fontSize: '13px', color: '#1f2937', margin: '6px 0 0 0', lineHeight: 1.6 }}>
              {isDroughtScenario ? 'Short season available. Choose early varieties: SC 449 (90 days) or SC 419 (120 days).' : 'Full season available (~150 days). Choose medium varieties: SC 633 (140 days).'}
            </p>
          </div>
        </div>
      </div>
      
    </div>
  )
}
