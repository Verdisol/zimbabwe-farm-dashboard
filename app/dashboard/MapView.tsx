'use client'

import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { getSavedLocation, districts, District } from './locationData'

// Fix for default Leaflet marker icons in Next.js
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Helper to fly the map when coordinates change
function MapFlyTo({ center, zoom }: { center: [number, number], zoom: number }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 1.5 })
  }, [center, zoom, map])
  return null
}

export default function MapView() {
  const [location, setLocation] = useState<District>(districts[0])
  const [center, setCenter] = useState<[number, number]>([-19.015, 29.155])
  const [zoom, setZoom] = useState(6)

  useEffect(() => {
    // 1. Set initial location
    const saved = getSavedLocation()
    if (saved) {
      setLocation(saved)
      setCenter([saved.lat, saved.lng])
      setZoom(8) // Zoom in to the district
    } else {
      // Default to Harare if nothing selected
      const harare = districts.find(d => d.name === 'Harare') || districts[0]
      setLocation(harare)
      setCenter([harare.lat, harare.lng])
    }

    // 2. Listen for changes from the LocationPicker
    const updateMap = () => {
      const updated = getSavedLocation()
      if (updated) {
        setLocation(updated)
        setCenter([updated.lat, updated.lng])
        setZoom(8) // Zoom in to the new district
      }
    }

    window.addEventListener('locationChanged', updateMap)
    window.addEventListener('storage', updateMap)
    return () => {
      window.removeEventListener('locationChanged', updateMap)
      window.removeEventListener('storage', updateMap)
    }
  }, [])

  return (
    <div
      style={{
        background: 'white',
        borderRadius: '16px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
        overflow: 'hidden',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#1f2937', margin: 0 }}>
          🗺️ Farm Locations Map
        </h2>
        <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 0 0' }}>
          Currently showing: {location.name} ({location.lat.toFixed(3)}, {location.lng.toFixed(3)})
        </p>
      </div>

      <div style={{ flex: 1, position: 'relative', zIndex: 0 }}>
        <MapContainer
          center={center}
          zoom={zoom}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={true}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution="&copy; OpenStreetMap contributors"
          />
          
          <Marker position={[location.lat, location.lng]}>
            <Popup>
              <strong>{location.name}</strong><br/>
              {location.province} Province<br/>
              {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
            </Popup>
          </Marker>

          <MapFlyTo center={center} zoom={zoom} />
        </MapContainer>
      </div>
    </div>
  )
}
