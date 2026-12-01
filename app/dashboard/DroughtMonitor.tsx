'use client'

import { useEffect, useState } from 'react'
import { getSavedLocation, District, districts } from './locationData'
import { getZoneFromLocation, getNaturalRegion } from './cropData'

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

export default function DroughtMonitor() {
  const [location, setLocation] = useState<District>(districts[0])
  const [terrain, setTerrain] = useState<any>(null)
  const [outlook, setOutlook] = useState<any>(null)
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

    // Fetch Outlook
    fetch(`https://seasonal-api.open-meteo.com/v1/seasonal?latitude=${location.lat}&longitude=${location.lng}&daily=precipitation_sum&forecast_days=183&timezone=Africa/Harare`)
      .then(r => r.json())
      .then(data => {
        const times = data.daily?.time ?? []
        const rains = data.daily?.precipitation_sum ?? []
        if (times.length === 0) return
        
        const monthTotals = new Map<string, number>()
        times.forEach((t, i) => {
          const key = t.slice(0, 7)
          monthTotals.set(key, (monthTotals.get(key) || 0) + (rains[i] || 0))
        })
        
        const monthly = Array.from(monthTotals.entries()).map(([month, rainMm]) => ({ month, rainMm }))
        const avgMonthly = monthly.reduce((s, m) => s + m.rainMm, 0) / (monthly.length || 1)
        
        let status = 'Normal'
        let color = '#16803c'
        if (avgMonthly < 30) { status = 'Below Normal'; color = '#dc2626' }
        if (avgMonthly > 90) { status = 'Above Normal'; color = '#22c55e' }
        
        setOutlook({ status, color, anomaly: avgMonthly, monthly })
      })
      .finally(() => setLoading(false))
  }, [location])

  if (loading) return <div style={cardStyle}><p>Loading detailed monitor...</p></div>

  const zoneKey = getZoneFromLocation(location.name)
  const region = getNaturalRegion(zoneKey)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      
      {/* Terrain Card */}
      {terrain && (
        <div style={{ ...cardStyle, borderLeft: '6px solid #8b5cf6', background: 'rgba(139,92,246,0.08)' }}>
          <h3 style={{ fontSize: '15px', color: '#4c1d95', margin: 0, fontWeight: 700 }}>Terrain & Elevation for {location.name}</h3>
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

      {/* Outlook Card */}
      {outlook && (
        <div style={{ ...cardStyle, borderLeft: `6px solid ${outlook.color}`, background: outlook.status === 'Below Normal' ? 'rgba(220,38,38,0.10)' : 'rgba(255,255,255,0.20)' }}>
          <h3 style={{ fontSize: '15px', color: '#0f3d20', margin: 0, fontWeight: 700 }}>Seasonal Climate Outlook — Next 6 Months</h3>
          <p style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>ECMWF SEAS5 via Open-Meteo Seasonal API</p>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '14px', padding: '14px', background: 'rgba(255,255,255,0.35)', borderRadius: '12px' }}>
            <span style={{ fontSize: '36px' }}>{outlook.status === 'Below Normal' ? '⚠️' : outlook.status === 'Above Normal' ? '🌧️' : '✅'}</span>
            <div>
              <p style={{ fontSize: '20px', fontWeight: 800, color: outlook.color, margin: 0 }}>{outlook.status}</p>
              <p style={{ fontSize: '12px', color: '#334155', margin: '4px 0 0 0' }}>Seasonal rainfall outlook for {location.name}</p>
            </div>
          </div>

          <div style={{ marginTop: '12px', background: 'rgba(255,248,225,0.75)', padding: '12px', borderRadius: '10px' }}>
            <p style={{ fontSize: '11px', color: '#7a4a1f', margin: 0, fontWeight: 600, textTransform: 'uppercase' }}>Forecast precipitation average</p>
            <p style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: '4px 0 0 0' }}>{outlook.anomaly.toFixed(1)} mm/month</p>
          </div>

          <div style={{ marginTop: '14px' }}>
            <p style={{ fontSize: '11px', color: '#0f3d20', margin: '0 0 8px 0', fontWeight: 700, textTransform: 'uppercase' }}>Month-by-month projection</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: '8px' }}>
              {outlook.monthly.slice(0, 6).map((m: any) => {
                const monthName = new Date(m.month + '-01').toLocaleDateString('en', { month: 'short', year: '2-digit' })
                const isDry = m.rainMm < 40
                return (
                  <div key={m.month} style={{ background: isDry ? 'rgba(220,38,38,0.10)' : 'rgba(255,255,255,0.35)', padding: '10px', borderRadius: '10px', textAlign: 'center', border: isDry ? '1px solid rgba(220,38,38,0.35)' : '1px solid rgba(0,255,136,0.20)' }}>
                    <div style={{ fontSize: '11px', color: '#334155', fontWeight: 600 }}>{monthName}</div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: isDry ? '#dc2626' : '#0f172a', marginTop: '4px' }}>{m.rainMm.toFixed(0)}</div>
                    <div style={{ fontSize: '10px', color: '#475569' }}>mm</div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
      
    </div>
  )
}
