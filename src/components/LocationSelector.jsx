import React, { useState } from 'react';
import { DEPOT_LIST } from '../data/depots';

export default function LocationSelector({ onSelect, onRetryGeolocation, onUseIP }) {
  const [query, setQuery] = useState('');

  const suggestions = DEPOT_LIST.filter(d => d.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }}>
      <div style={{ width: '100%', maxWidth: 480, background: 'var(--surface-1)', padding: 20, borderRadius: 12, boxShadow: '0 8px 40px rgba(0,0,0,0.4)' }}>
        <h3 style={{ marginTop: 0 }}>Allow location or choose a place</h3>
        <p style={{ marginTop: 0, marginBottom: 12, color: 'var(--text-muted)' }}>We need your location to show nearby depots. Choose one:</p>

        <div style={{ marginBottom: 10 }}>
          <button onClick={onRetryGeolocation} style={{ marginRight: 8, padding: '8px 12px' }}>Use device location</button>
          <button onClick={onUseIP} style={{ padding: '8px 12px' }}>Use approximate IP location</button>
        </div>

        <div style={{ marginBottom: 8 }}>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search city or depot" style={{ width: '100%', padding: '8px' }} />
        </div>

        <div style={{ display: 'grid', gap: 8 }}>
          {suggestions.map(s => (
            <button key={s.id} onClick={() => onSelect({ lat: s.lat, lng: s.lng }, s.name)} style={{ textAlign: 'left', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700 }}>{s.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.city || 'Depot'}</div>
            </button>
          ))}
        </div>

        <div style={{ marginTop: 12, textAlign: 'right' }}>
          <button onClick={() => onSelect(null, null)} style={{ padding: '8px 12px' }}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
