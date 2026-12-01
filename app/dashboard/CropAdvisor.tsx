'use client'

import { useEffect, useState } from 'react'
import { getSavedLocation, District, districts } from './locationData'
import { crops, getCropAdvice, getZoneFromLocation, getNaturalRegion, CropRequirement } from './cropData'

const cardStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.20)',
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
  borderRadius: '16px',
  padding: '20px',
  border: '1px solid rgba(0,255,136,0.20)',
  boxShadow: '0 0 15px rgba(0,255,136,0.18)',
}

export default function CropAdvisor({ aiForecast }: { aiForecast?: any }) {
  const [location, setLocation] = useState<District>(districts[0])
  const [rainfall30d, setRainfall30d] = useState<number | null>(null)
  const [seasonalRainfall, setSeasonalRainfall] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [openCrop, setOpenCrop] = useState<string | null>(null)
  const [simulator, setSimulator] = useState<number | null>(null)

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
    setSimulator(null)
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lng}` +
        '&daily=precipitation_sum' +
        '&past_days=30&forecast_days=7' +
        '&timezone=Africa/Harare'
    )
      .then((r) => r.json())
      .then((data) => {
        const arr: number[] = data.daily?.precipitation_sum ?? []
        const past30 = arr.slice(0, 30)
        const total30 = past30.reduce((s, v) => s + (v || 0), 0)
        setRainfall30d(total30)
        setSeasonalRainfall(Math.round(total30 * 5))
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [location])

  const zone = getZoneFromLocation(location.name)
  const region = getNaturalRegion(zone)
  const effectiveRainfall = simulator ?? seasonalRainfall ?? 0

  let effectiveDroughtStatus = 'normal'
  if (effectiveRainfall < 250) effectiveDroughtStatus = 'drought'
  if (aiForecast?.forecast) {
    const maxProb = Math.max(...aiForecast.forecast.map((f: any) => f.p_drought))
    if (maxProb > 0.5) effectiveDroughtStatus = 'drought'
  }

  const recommended = getCropAdvice(effectiveRainfall, effectiveDroughtStatus, zone)
  const fallbackCrops: CropRequirement[] = recommended.length === 0 ? crops.filter((c) => c.droughtTolerance === 'very-high' || c.droughtTolerance === 'high').slice(0, 2) : []
  const displayedRecommended = recommended.length > 0 ? recommended : fallbackCrops
  const notRecommended = crops.filter((c) => !displayedRecommended.find((r) => r.name === c.name))

  if (loading) {
    return (
      <div style={cardStyle}>
        <p style={{ color: '#334155', margin: 0 }}>Analysing crop suitability for {location.name}...</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={cardStyle}>
        <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f3d20', margin: 0, textShadow: '0 1px 3px rgba(255,255,255,0.6)' }}>
          Crop Advisory for {location.name}
        </h2>
        <p style={{ fontSize: '13px', color: '#334155', marginTop: '6px' }}>
          Based on recent rainfall patterns, seasonal outlook, and agro-ecological zone {zone}
        </p>

        <div style={{ marginTop: '14px', background: 'rgba(0,255,136,0.10)', border: '1px solid rgba(0,255,136,0.35)', padding: '14px', borderRadius: '12px' }}>
          <p style={{ fontSize: '11px', color: '#0f3d20', margin: 0, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {region.name} · Zimbabwe Agro-Ecological Zone
          </p>
          <p style={{ fontSize: '13px', color: '#1f2937', margin: '6px 0 0 0', fontWeight: 600 }}>Annual rainfall: {region.rainfall}</p>
          <p style={{ fontSize: '12px', color: '#334155', margin: '4px 0 0 0', lineHeight: 1.6 }}><strong>Soils:</strong> {region.soils}</p>
          <p style={{ fontSize: '12px', color: '#334155', margin: '2px 0 0 0', lineHeight: 1.6 }}><strong>Main crops:</strong> {region.mainCrops}</p>
          <p style={{ fontSize: '12px', color: '#334155', margin: '2px 0 0 0', lineHeight: 1.6 }}>
            <strong>Climate resilience:</strong> <span style={{ color: region.resilience === 'High' ? '#16803c' : region.resilience === 'Medium' ? '#f59e0b' : '#dc2626', fontWeight: 700 }}>{region.resilience}</span>
          </p>
          <p style={{ fontSize: '12px', color: '#475569', margin: '8px 0 0 0', lineHeight: 1.6, fontStyle: 'italic' }}>{region.description}</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginTop: '14px' }}>
          <div style={{ background: 'rgba(255,248,225,0.75)', padding: '12px', borderRadius: '10px' }}>
            <p style={{ fontSize: '11px', color: '#7a4a1f', margin: 0, fontWeight: 600, textTransform: 'uppercase' }}>Rainfall (past 30 days)</p>
            <p style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '4px 0 0 0' }}>{rainfall30d?.toFixed(1)} mm</p>
          </div>
          <div style={{ background: 'rgba(255,248,225,0.75)', padding: '12px', borderRadius: '10px' }}>
            <p style={{ fontSize: '11px', color: '#7a4a1f', margin: 0, fontWeight: 600, textTransform: 'uppercase' }}>Est. seasonal rainfall</p>
            <p style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '4px 0 0 0' }}>{effectiveRainfall} mm</p>
          </div>
          <div style={{ background: 'rgba(255,248,225,0.75)', padding: '12px', borderRadius: '10px' }}>
            <p style={{ fontSize: '11px', color: '#7a4a1f', margin: 0, fontWeight: 600, textTransform: 'uppercase' }}>Growing window</p>
            <p style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '4px 0 0 0' }}>~150 days</p>
          </div>
        </div>

        <div style={{ marginTop: '16px', background: 'rgba(255,255,255,0.35)', padding: '14px', borderRadius: '10px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#0f3d20', marginBottom: '6px', textTransform: 'uppercase' }}>🔧 Simulate seasonal rainfall (for demonstration)</label>
          <input type="range" min="0" max="1200" step="10" value={effectiveRainfall} onChange={(e) => setSimulator(parseInt(e.target.value, 10))} style={{ width: '100%', accentColor: '#16803c' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#334155', marginTop: '4px', fontWeight: 600 }}>
            <span>0 mm</span>
            <span style={{ color: '#16803c', fontSize: '14px' }}>{effectiveRainfall} mm season</span>
            <span>1200 mm</span>
          </div>
        </div>

        {effectiveDroughtStatus === 'drought' && (
          <div style={{ marginTop: '14px', background: 'rgba(220,38,38,0.12)', border: '1px solid rgba(220,38,38,0.35)', padding: '12px', borderRadius: '10px', color: '#7f1d1d', fontSize: '13px', lineHeight: 1.6 }}>
            ⚠️ <strong>Drought conditions detected.</strong> Only drought-tolerant crops are shown below.
          </div>
        )}
      </div>

      <div style={cardStyle}>
        <h3 style={{ fontSize: '16px', color: '#0f3d20', margin: 0, fontWeight: 700 }}>✅ Recommended Crops ({displayedRecommended.length})</h3>
        <p style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>Click any crop to see matching varieties and step-by-step guidance</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginTop: '14px' }}>
          {displayedRecommended.map((crop) => (
            <div key={crop.name} style={{ background: 'rgba(255,255,255,0.25)', borderRadius: '12px', border: '1px solid rgba(0,255,136,0.25)', overflow: 'hidden' }}>
              <button onClick={() => setOpenCrop(openCrop === crop.name ? null : crop.name)} style={{ width: '100%', padding: '14px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f3d20' }}>{crop.name}</div>
                  <div style={{ fontSize: '11px', color: '#334155', marginTop: '4px' }}>Needs {crop.minRainfall}–{crop.maxRainfall} mm</div>
                  <div style={{ fontSize: '10px', marginTop: '6px', color: '#16803c', fontWeight: 700, textTransform: 'uppercase' }}>Drought tolerance: {crop.droughtTolerance}</div>
                </div>
                <span style={{ fontSize: '18px', color: '#16803c' }}>{openCrop === crop.name ? '−' : '+'}</span>
              </button>
              {openCrop === crop.name && (
                <div style={{ padding: '0 14px 14px', borderTop: '1px solid rgba(0,255,136,0.15)' }}>
                  <p style={{ fontSize: '12px', color: '#334155', lineHeight: 1.6, marginTop: '10px' }}>{crop.description}</p>
                  <h4 style={{ fontSize: '12px', color: '#0f3d20', margin: '12px 0 8px 0', fontWeight: 700 }}>Step-by-step growing guide</h4>
                  <ol style={{ fontSize: '12px', color: '#1f2937', lineHeight: 1.8, paddingLeft: '20px', margin: 0 }}>
                    {crop.plantingSteps.map((step, i) => <li key={i} style={{ marginBottom: '4px' }}>{step}</li>)}
                  </ol>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {notRecommended.length > 0 && (
        <div style={cardStyle}>
          <h3 style={{ fontSize: '16px', color: '#7f1d1d', margin: 0, fontWeight: 700 }}>⚠️ Not Recommended For This Location ({notRecommended.length})</h3>
          <p style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>These crops require more rainfall than the current scenario allows</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
            {notRecommended.map((c) => (
              <span key={c.name} style={{ background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.35)', color: '#7f1d1d', padding: '6px 14px', borderRadius: '999px', fontSize: '13px', fontWeight: 600 }}>
                {c.name} — needs {c.minRainfall}+ mm
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 🛑 THE BLINKING FOOTER TEXT */}
      <p className="blinking-advisory" style={{ fontSize: '12px', color: '#0f172a', textAlign: 'center', fontStyle: 'italic', marginTop: '20px', fontWeight: 600, letterSpacing: '0.3px' }}>
        Advisory based on Zimbabwe Natural Regions (NR I–V), FAO crop water requirements, ECMWF SEAS5 seasonal forecasts, Copernicus DEM terrain data, and variety maturity data from Seed Co, DR&SS and ICRISAT. Sources: Farmonaut (2026), AGRITEX Zimbabwe, MSD Zimbabwe.
      </p>
    </div>
  )
}
