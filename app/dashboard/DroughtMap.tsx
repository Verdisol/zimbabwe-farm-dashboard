'use client'

import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet'
import { useEffect, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import { toast } from 'sonner'
import { getSavedLocation } from './locationData'
import SpiLegend from './SpiLegend'
import { spiColor } from './spiScale'

function MapFlyTo({ center, zoom }: { center: [number, number], zoom: number }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 1.5 })
  }, [center, zoom, map])
  return null
}

export default function DroughtMap({ onSelect }: { onSelect: (data: any) => void }) {
  const [geoData, setGeoData] = useState<any>(null)
  const [mapCenter, setMapCenter] = useState<[number, number]>([-19.015, 29.155])
  const [mapZoom, setMapZoom] = useState(6)

  useEffect(() => {
    fetch('/data/ZIM_Drought_Master_Final.geojson')
      .then((res) => res.json())
      .then((data) => setGeoData(data))
      .catch(() => toast.error('Failed to load map data.'))

    const updateMap = () => {
      const loc = getSavedLocation()
      if (loc) {
        setMapCenter([loc.lat, loc.lng])
        setMapZoom(8)
      }
    }

    updateMap()
    window.addEventListener('locationChanged', updateMap)
    window.addEventListener('storage', updateMap)
    return () => {
      window.removeEventListener('locationChanged', updateMap)
      window.removeEventListener('storage', updateMap)
    }
  }, [])

  const handleDistrictClick = (feature: any) => {
    const props = feature.properties
    // We pass the whole properties object to the parent for the indices panel
    onSelect({
      name: props.ADM2_NAME || props.ADM1_NAME || 'Unknown',
      score: props.Drought_Score || 0,
      indices: props,
    })
  }

  const geoStyle = (feature: any) => {
    // 🛑 USE SPI PROXY FOR THE COLOR
    const spiValue = feature.properties?.SPI_proxy ?? 0
    return {
      fillColor: spiColor(spiValue),
      fillOpacity: 0.8,
      color: '#475569', // Darker border for the map
      weight: 1,
    }
  }

  const onEachFeature = (feature: any, layer: any) => {
    const props = feature.properties
    const name = props?.ADM2_NAME || 'District'
    const spi = props?.SPI_proxy?.toFixed(2) ?? 'N/A'
    
    layer.bindTooltip(
      `${name} (SPI: ${spi})`,
      { sticky: true }
    )
    layer.on({ click: () => handleDistrictClick(feature) })
  }

  if (!geoData) {
    return (
      <div style={{ height: '500px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.4)', borderRadius: '16px', color: '#334155' }}>
        Loading satellite drought data...
      </div>
    )
  }

  return (
    <div style={{ position: 'relative', height: '500px', width: '100%', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 0 15px rgba(0,255,136,0.25)', border: '1px solid rgba(0,255,136,0.30)', zIndex: 0 }}>
      <MapContainer center={mapCenter} zoom={mapZoom} style={{ height: '100%', width: '100%' }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
        <GeoJSON data={geoData} style={geoStyle} onEachFeature={onEachFeature} />
        <MapFlyTo center={mapCenter} zoom={mapZoom} />
      </MapContainer>

      {/* 🛑 THE NEW ACADEMIC SPI LEGEND */}
      <div style={{ position: 'absolute', left: '16px', bottom: '16px', zIndex: 1000 }}>
        <SpiLegend scaleMonths={3} reference="1991–2020" validFor="Current Season" />
      </div>
    </div>
  )
}
