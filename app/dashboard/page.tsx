'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import Sidebar, { TabKey } from './Sidebar'
import TopBar from './TopBar'
import WeatherCard from './WeatherCard'
import ChartSection from './ChartSection'
import PredictionCard from './PredictionCard'
import Market from './Market'
import Subscription from './Subscription'
import Charts from './Charts'
import StatCards from './StatCards'
import CropAdvisor from './CropAdvisor'
import DroughtAlert from './DroughtAlert'
import DiseaseScanner from './DiseaseScanner'
import DroughtForecast from './DroughtForecast'
import { getSavedLocation } from './locationData'
import { learnItems, learnCategories, LearnCategory } from './learnData'
import { Language, getSavedLanguage, t } from './translations'
import { Toaster } from 'sonner'

const MapView = dynamic(() => import('./MapView'), { ssr: false })
const DroughtMap = dynamic(() => import('./DroughtMap'), { ssr: false })
const LocationPicker = dynamic(() => import('./LocationPicker'), { ssr: false })

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'

const cardStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.20)',
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
  borderRadius: '16px',
  padding: '20px',
  border: '1px solid rgba(0,255,136,0.20)',
  boxShadow: '0 0 15px rgba(0,255,136,0.18)',
  transition: 'all 0.3s ease',
}

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const [language, setLanguage] = useState<Language>('en')
  
  // GLOBAL AI STATE (Fetched once, passed everywhere)
  const [aiForecast, setAiForecast] = useState<any>(null)
  const [aiLoading, setAiLoading] = useState(true)
  const [aiError, setAiError] = useState('')

  useEffect(() => {
    setLanguage(getSavedLanguage())
    const onLanguageChange = () => setLanguage(getSavedLanguage())
    window.addEventListener('languageChanged', onLanguageChange)
    window.addEventListener('storage', onLanguageChange)

    // Fetch AI Forecast for the whole page
    const loc = getSavedLocation()
    const district = loc ? loc.name : 'Harare'

    fetch(`${API_URL}/api/drought/${encodeURIComponent(district)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`)
        return res.json()
      })
      .then((data) => {
        setAiForecast(data)
        setAiLoading(false)
      })
      .catch((err) => {
        console.error("API Error:", err)
        setAiError(`Could not load AI forecast: ${err.message}`)
        setAiLoading(false)
      })

    return () => {
      window.removeEventListener('languageChanged', onLanguageChange)
      window.removeEventListener('storage', onLanguageChange)
    }
  }, [])

  // Calculate if we need the red blinking alert
  const maxDroughtProb = aiForecast?.forecast ? Math.max(...aiForecast.forecast.map((f: any) => f.p_drought)) : 0
  const isSevereDrought = maxDroughtProb > 0.6

  return (
    <div
      className={isSevereDrought ? 'page-alert' : ''}
      style={{
        display: 'flex',
        height: '100vh',
        overflow: 'hidden',
        position: 'relative',
        backgroundImage: 'linear-gradient(rgba(255,255,255,0.60), rgba(255,255,255,0.60)), url(/background.webp)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      }}
    >
      <div style={{ flexShrink: 0, zIndex: 10 }}>
        <Sidebar activeTab={activeTab} onChangeTab={setActiveTab} />
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100vh', overflowY: 'auto', zIndex: 10 }}>
        <TopBar />

        <main style={{ padding: '24px', flex: 1 }}>
          <div id="export-area">
            {activeTab === 'overview' && <OverviewTab language={language} />}
            {activeTab === 'map' && <MapTab language={language} />}
            {activeTab === 'weather' && <WeatherTab language={language} />}
            {activeTab === 'drought' && (
              <DroughtTab 
                language={language} 
                aiForecast={aiForecast} 
                aiLoading={aiLoading} 
                aiError={aiError} 
              />
            )}
            {activeTab === 'diagnose' && <DiagnoseTab language={language} />}
            {activeTab === 'predictions' && <PredictionsTab language={language} />}
            {activeTab === 'charts' && <ChartsTab language={language} />}
            {activeTab === 'market' && <MarketTab language={language} />}
            {activeTab === 'learn' && <LearnTab language={language} />}
            {activeTab === 'help' && <HelpTab language={language} />}
            {activeTab === 'subscribe' && <SubscribeTab language={language} />}
          </div>
        </main>
      </div>

      <Toaster position="top-right" richColors />
    </div>
  )
}

function SectionHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div style={{ marginBottom: '20px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: 0, textShadow: '0 1px 4px rgba(255,255,255,0.8)' }}>{title}</h1>
      <p style={{ fontSize: '14px', color: '#334155', margin: '4px 0 0 0', textShadow: '0 1px 3px rgba(255,255,255,0.8)' }}>{subtitle}</p>
    </div>
  )
}

function GlowWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ borderRadius: '16px', border: '1px solid rgba(0,255,136,0.20)', boxShadow: '0 0 15px rgba(0,255,136,0.18)', transition: 'all 0.3s ease', overflow: 'hidden', height: '100%' }} onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 0 25px rgba(0,255,136,0.45)' }} onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 0 15px rgba(0,255,136,0.18)' }}>
      {children}
    </div>
  )
}

function OverviewTab({ language }: { language: Language }) {
  return (
    <>
      <SectionHeading title={t(language, 'tab_overview_title')} subtitle={t(language, 'tab_overview_sub')} />
      <LocationPicker />
      <StatCards />
      <div style={{ marginBottom: '16px' }}><GlowWrapper><WeatherCard /></GlowWrapper></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '16px' }}>
        <GlowWrapper><PredictionCard /></GlowWrapper>
        <GlowWrapper><ChartSection /></GlowWrapper>
      </div>
    </>
  )
}

function MapTab({ language }: { language: Language }) {
  return (
    <>
      <SectionHeading title={t(language, 'tab_map_title')} subtitle={t(language, 'tab_map_sub')} />
      <LocationPicker />
      <div style={{ height: 'calc(100vh - 340px)', minHeight: '520px' }}><GlowWrapper><MapView /></GlowWrapper></div>
    </>
  )
}

function WeatherTab({ language }: { language: Language }) {
  return (
    <>
      <SectionHeading title={t(language, 'tab_weather_title')} subtitle={t(language, 'tab_weather_sub')} />
      <LocationPicker />
      <GlowWrapper><WeatherCard /></GlowWrapper>
    </>
  )
}

function DroughtTab({ language, aiForecast, aiLoading, aiError }: { language: Language, aiForecast: any, aiLoading: boolean, aiError: string }) {
  const [selectedDistrict, setSelectedDistrict] = useState<any>(null)

  return (
    <>
      <SectionHeading title={t(language, 'tab_drought_title')} subtitle="AI Spatial drought monitoring using Random Forest and El Niño data" />
      
      {/* 1. AI Backend Forecast (Passed from parent) */}
      <DroughtForecast data={aiForecast} loading={aiLoading} error={aiError} />
      
      {/* 2. Alerts based on map selection */}
      <DroughtAlert district={selectedDistrict} onClose={() => setSelectedDistrict(null)} />

      {/* 3. Interactive Map */}
      <div style={{ marginBottom: '20px' }}><DroughtMap onSelect={setSelectedDistrict} /></div>

      {/* 4. Satellite Indices from Map Click */}
      {selectedDistrict && selectedDistrict.indices && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '20px', padding: '16px', background: 'rgba(255,255,255,0.30)', backdropFilter: 'blur(10px)', border: '1px solid rgba(0,255,136,0.25)', borderRadius: '16px', boxShadow: '0 0 15px rgba(0,255,136,0.18)' }}>
          <IndexTile label="Drought Score" value={`${selectedDistrict.score?.toFixed(0)}/100`} color={selectedDistrict.score >= 71 ? '#dc2626' : selectedDistrict.score >= 51 ? '#f59e0b' : '#16803c'} />
          <IndexTile label="NDVI" value={selectedDistrict.indices.NDVI?.toFixed(2) ?? '—'} color="#16803c" />
          <IndexTile label="SAVI" value={selectedDistrict.indices.SAVI?.toFixed(2) ?? '—'} color="#16803c" />
          <IndexTile label="LST (°C)" value={selectedDistrict.indices.LST_C?.toFixed(1) ?? '—'} color="#dc2626" />
          <IndexTile label="Soil Moisture" value={selectedDistrict.indices.Soil_Moisture?.toFixed(3) ?? '—'} color="#0ea5e9" />
          <IndexTile label="NDVI Anomaly" value={`${selectedDistrict.indices.NDVI_Anomaly_pct?.toFixed(1) ?? '—'}%`} color={(selectedDistrict.indices.NDVI_Anomaly_pct ?? 0) < 0 ? '#dc2626' : '#16803c'} />
        </div>
      )}

      {/* 5. Crop Advisor (Gets the AI Forecast to override recommendations) */}
      <CropAdvisor aiForecast={aiForecast} />
    </>
  )
}

function IndexTile({ label, value, color }: { label: string, value: string, color: string }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.55)', padding: '12px', borderRadius: '10px', textAlign: 'center' }}>
      <p style={{ fontSize: '10px', color: '#475569', margin: 0, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</p>
      <p style={{ fontSize: '18px', fontWeight: 800, color, margin: '4px 0 0 0' }}>{value}</p>
    </div>
  )
}

function DiagnoseTab({ language }: { language: Language }) {
  return (<><SectionHeading title="AI Disease Scanner" subtitle="Take a picture of a diseased leaf." /><DiseaseScanner /></>)
}

function PredictionsTab({ language }: { language: Language }) {
  return (<><SectionHeading title={t(language, 'tab_predictions_title')} subtitle={t(language, 'tab_predictions_sub')} /><div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '16px' }}><GlowWrapper><ChartSection /></GlowWrapper><GlowWrapper><PredictionCard /></GlowWrapper></div></>)
}

function ChartsTab({ language }: { language: Language }) {
  return (<><SectionHeading title={t(language, 'tab_charts_title')} subtitle={t(language, 'tab_charts_sub')} /><Charts /></>)
}

function MarketTab({ language }: { language: Language }) {
  return (<><SectionHeading title={t(language, 'tab_market_title')} subtitle={t(language, 'tab_market_sub')} /><Market /></>)
}

function LearnTab({ language }: { language: Language }) {
  const [category, setCategory] = useState<LearnCategory>('all')
  const filtered = category === 'all' ? learnItems : learnItems.filter((i) => i.category === category)
  return (
    <>
      <SectionHeading title={t(language, 'tab_learn_title')} subtitle={t(language, 'tab_learn_sub')} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
        {learnCategories.map((c) => {
          const isActive = category === c.key
          return (
            <button key={c.key} onClick={() => setCategory(c.key)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 16px', borderRadius: '999px', border: isActive ? '1px solid rgba(0,255,136,0.55)' : '1px solid rgba(255,255,255,0.4)', background: isActive ? 'rgba(0,255,136,0.20)' : 'rgba(255,255,255,0.35)', color: '#0f172a', fontSize: '13px', fontWeight: isActive ? 700 : 500, cursor: 'pointer', boxShadow: isActive ? '0 0 15px rgba(0,255,136,0.40)' : 'none', transition: 'all 0.25s ease', backdropFilter: 'blur(6px)' }} onMouseEnter={(e) => { if (!isActive) { e.currentTarget.style.boxShadow = '0 0 12px rgba(0,255,136,0.25)'; e.currentTarget.style.background = 'rgba(0,255,136,0.10)' } }} onMouseLeave={(e) => { if (!isActive) { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.background = 'rgba(255,255,255,0.35)' } }}>
              <span>{c.icon}</span>{c.label}
            </button>
          )
        })}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
        {filtered.map((item, i) => (
          <div key={i} style={{ ...cardStyle, borderLeft: '4px solid #16803c' }} onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 0 25px rgba(0,255,136,0.45)'; e.currentTarget.style.transform = 'translateY(-2px)' }} onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 0 15px rgba(0,255,136,0.18)'; e.currentTarget.style.transform = 'translateY(0)' }}>
            <div style={{ fontSize: '24px', marginBottom: '4px' }}>{item.icon}</div>
            <h3 style={{ fontSize: '17px', color: '#0f3d20', margin: 0, fontWeight: 700 }}>{item.title}</h3>
            <p style={{ fontSize: '14px', color: '#1f2937', lineHeight: 1.6, marginTop: '8px' }}>{item.body}</p>
            {item.action && <div style={{ marginTop: '14px', background: 'rgba(255, 248, 225, 0.75)', padding: '12px', borderRadius: '10px' }}><p style={{ fontSize: '13px', color: '#334155', margin: 0, fontWeight: 500 }}>Action: {item.action}</p></div>}
          </div>
        ))}
      </div>
    </>
  )
}

function HelpTab({ language }: { language: Language }) {
  return (<><SectionHeading title={t(language, 'tab_help_title')} subtitle={t(language, 'tab_help_sub')} /><div style={{ ...cardStyle, maxWidth: '640px' }}><h3 style={{ fontSize: '16px', color: '#0f172a', margin: 0, fontWeight: 700 }}>Need help with your farm?</h3><p style={{ fontSize: '14px', color: '#1f2937', lineHeight: 1.7, marginTop: '10px' }}>Our agriculture consultants can help you with:</p><ul style={{ color: '#1f2937', lineHeight: 1.9, marginTop: '8px', fontSize: '14px' }}><li>Pest and disease identification and treatment</li><li>Choosing the right crop variety for your district</li><li>Understanding the Random Forest yield predictions</li><li>Climate-smart farming practices</li></ul><a href="mailto:help@farmdashboard.co.zw" style={{ display: 'inline-block', marginTop: '16px', background: '#16803c', color: 'white', padding: '12px 20px', borderRadius: '10px', textDecoration: 'none', fontWeight: 600, fontSize: '14px', boxShadow: '0 0 15px rgba(0,255,136,0.35)' }}>Contact a Consultant</a></div></>)
}

function SubscribeTab({ language }: { language: Language }) {
  return (<><SectionHeading title={t(language, 'tab_subscribe_title')} subtitle={t(language, 'tab_subscribe_sub')} /><Subscription /></>)
}
