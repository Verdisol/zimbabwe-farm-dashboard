'use client'

import { useEffect, useState, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { toast } from 'sonner'
import { districts, District, getSavedLocation, saveLocation, findNearestDistrict } from './locationData'

// Fix for default Leaflet marker icons in Next.js
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Helper component to fly the map when coordinates change
function MapFlyTo({ center, zoom }: { center: [number, number], zoom: number }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 1.5 })
  }, [center, zoom, map])
  return null
}

export default function LocationPicker() {
  const [selected, setSelected] = useState<District>(districts[0])
  const [mapLoaded, setMapLoaded] = useState(false)
  const [locating, setLocating] = useState(false)
  const mapRef = useRef<any>(null)
  const markerRef = useRef<any>(null)

  // Load saved location on mount
  useEffect(() => {
    const saved = getSavedLocation()
    if (saved) setSelected(saved)
  }, [])

  // Load Leaflet
  useEffect(() => {
    if (document.getElementById('leaflet-css-loc')) {
      setMapLoaded(true)
      return
    }

    const link = document.createElement('link')
    link.id = 'leaflet-css-loc'
    link.rel = 'stylesheet'
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
    document.head.appendChild(link)

    const script = document.createElement('script')
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.async = true
    script.onload = () => setMapLoaded(true)
    document.body.appendChild(script)
  }, [])

  // Set up map
  useEffect(() => {
    if (!mapLoaded) return
    const L = (window as any).L
    if (!L) return

    if (!mapRef.current) {
      mapRef.current = L.map('farm-map-picker', {
        center: [selected.lat, selected.lng],
        zoom: 8,
        scrollWheelZoom: false,
      })

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 18,
      }).addTo(mapRef.current)

      markerRef.current = L.marker([selected.lat, selected.lng], {
        draggable: true,
      }).addTo(mapRef.current)

      // When user drags the marker, find nearest district
      markerRef.current.on('dragend', (e: any) => {
        const { lat, lng } = e.target.getLatLng()
        const nearest = findNearestDistrict(lat, lng)
        setSelected(nearest)
        saveLocation(nearest)
      })

      // When user clicks the map, move marker there
      mapRef.current.on('click', (e: any) => {
        const { lat, lng } = e.latlng
        markerRef.current.setLatLng([lat, lng])
        const nearest = findNearestDistrict(lat, lng)
        setSelected(nearest)
        saveLocation(nearest)
      })
    } else {
      mapRef.current.setView([selected.lat, selected.lng], 8)
      markerRef.current.setLatLng([selected.lat, selected.lng])
    }
  }, [mapLoaded])

  // When dropdown changes, update map marker
  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      mapRef.current.setView([selected.lat, selected.lng], 8)
      markerRef.current.setLatLng([selected.lat, selected.lng])
    }
  }, [selected])

  const handleDropdownChange = (name: string) => {
    const district = districts.find((d) => d.name === name)
    if (district) {
      setSelected(district)
      saveLocation(district)
    }
  }

  // 🛑 GPS LOCATION LOGIC
  const handleGetGPS = () => {
    if (!navigator.geolocation) {
      toast.error('GPS is not supported by your browser.')
      return
    }

    setLocating(true)
    toast.info('Finding your location...', { description: 'Please allow GPS access if prompted.' })

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        // Snap to the nearest known district
        const nearest = findNearestDistrict(latitude, longitude)
        
        setSelected(nearest)
        saveLocation(nearest)
        setLocating(false)
        
        toast.success(`Location found: ${nearest.name}`, {
          description: `Coordinates: ${latitude.toFixed(3)}, ${longitude.toFixed(3)}`,
        })
      },
      (error) => {
        setLocating(false)
        toast.error('Could not get GPS location', {
          description: error.message || 'Please check your device settings.',
        })
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.20)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        borderRadius: '16px',
        border: '1px solid rgba(0,255,136,0.20)',
        boxShadow: '0 0 15px rgba(0,255,136,0.18)',
        padding: '18px',
        marginBottom: '16px',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)',
        gap: '16px',
        alignItems: 'stretch',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div>
          <h3 style={{ fontSize: '15px', color: '#0f172a', margin: 0, fontWeight: 700, textShadow: '0 1px 3px rgba(255,255,255,0.5)' }}>
            📍 My Location
          </h3>
          <p style={{ fontSize: '12px', color: '#334155', margin: '2px 0 0 0' }}>
            Pick a district, use GPS, or click the map
          </p>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#1f2937', marginBottom: '4px' }}>
            District
          </label>
          <select
            value={selected.name}
            onChange={(e) => handleDropdownChange(e.target.value)}
            style={{
              width: '100%',
              height: '42px',
              padding: '0 12px',
              border: '1px solid #d1d5db',
              borderRadius: '10px',
              fontSize: '14px',
              color: '#0f172a',
              background: 'rgba(255,255,255,0.92)',
              cursor: 'pointer',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          >
            {districts.map((d) => (
              <option key={`${d.name}-${d.province}`} value={d.name}>
                {d.name} — {d.province}
              </option>
            ))}
          </select>
        </div>

        {/* 🛑 GPS BUTTON */}
        <button
          onClick={handleGetGPS}
          disabled={locating}
          style={{
            width: '100%',
            height: '42px',
            background: locating ? '#94a3b8' : '#16803c',
            color: 'white',
            border: 'none',
            borderRadius: '10px',
            fontSize: '14px',
            fontWeight: 600,
            cursor: locating ? 'not-allowed' : 'pointer',
            boxShadow: '0 0 15px rgba(0,255,136,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px'
          }}
        >
          {locating ? '📡 Finding GPS...' : '📡 Use My GPS Location'}
        </button>

        <div
          style={{
            background: 'rgba(255,248,225,0.75)',
            borderRadius: '10px',
            padding: '10px 12px',
            fontSize: '12px',
            color: '#334155',
            lineHeight: 1.6,
          }}
        >
          <div><strong>{selected.name}</strong> · {selected.province}</div>
          <div>{selected.lat.toFixed(3)}, {selected.lng.toFixed(3)}</div>
        </div>

        <p style={{ fontSize: '11px', color: '#475569', margin: 0, fontStyle: 'italic' }}>
          Weather, rainfall, and drought alerts use this location.
        </p>
      </div>

      <div
        ref={mapRef}
        id="farm-map-picker"
        style={{
          minHeight: '280px',
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid rgba(0,255,136,0.25)',
        }}
      />
    </div>
  )
}
