import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LocateFixed, SlidersHorizontal, X } from 'lucide-react';
import { SoundToggle } from '@/audio/SoundContext';
import { useWorld } from './WorldContext';
import { PixelEnvironment } from './PixelEnvironment';
import { aqiLabel, ENVIRONMENTS, ENVIRONMENT_LABELS, resolveEnvironment, searchCities, weatherDescription, type Environment, type WorldLocation } from './weather';

export function WorldSettingsButton() {
  const { preferences: p, update, weather, loading, error, refresh, provider } = useWorld();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<WorldLocation[]>([]);
  const [message, setMessage] = useState('');
  const [searching, setSearching] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const searchController = useRef<AbortController>();
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !panel.current?.contains(e.target) && !button.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape);
    panel.current?.focus();
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  useEffect(() => () => searchController.current?.abort(), []);
  async function search(e: React.FormEvent) {
    e.preventDefault(); searchController.current?.abort();
    const controller = new AbortController(); searchController.current = controller;
    setSearching(true); setMessage(''); setResults([]);
    try {
      const cities = await searchCities(query.trim(), controller.signal);
      if (!controller.signal.aborted) { setResults(cities); if (!cities.length) setMessage('No cities found. Try another name.'); }
    } catch (cause) {
      if (!controller.signal.aborted) setMessage(cause instanceof Error ? cause.message : 'City search unavailable.');
    } finally { if (!controller.signal.aborted) setSearching(false); }
  }
  function locate() {
    if (!navigator.geolocation) { setMessage('Location is unavailable in this browser. Search for a city instead.'); return; }
    setMessage('Waiting for location permission…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      update({ location: { city: 'Current location', latitude: Number(coords.latitude.toFixed(2)), longitude: Number(coords.longitude.toFixed(2)) }, locationDismissed: false });
      setMessage('Approximate location saved.'); setResults([]);
    }, () => setMessage('Location permission was denied or unavailable. Search for a city instead.'),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }
  const preview = p.mode === 'custom' ? p.environment : weather ? resolveEnvironment(weather) : null;
  const rect = button.current?.getBoundingClientRect();
  const top = rect ? Math.min(rect.bottom + 8, Math.max(8, window.innerHeight - 160)) : 64;
  const right = rect ? Math.max(8, window.innerWidth - rect.right) : 12;
  return <>
    <button ref={button} type="button" className="world-settings-trigger" aria-label="World settings" title="World settings"
      aria-expanded={open} aria-controls={open ? 'world-settings-panel' : undefined} onClick={() => setOpen(!open)}>
      <SlidersHorizontal size={19} />
    </button>
    {open && createPortal(<div ref={panel} id="world-settings-panel" role="dialog" aria-label="World settings" tabIndex={-1}
      className="world-settings-panel" style={{ top, right, maxHeight: `calc(100dvh - ${top + 12}px)` }}>
      <div className="world-settings-heading"><strong>World settings</strong>
        <button type="button" aria-label="Close world settings" onClick={() => { setOpen(false); button.current?.focus(); }}><X size={18} /></button></div>
      <section><h3>Sound</h3><div className="world-setting-row"><span>Interface sounds</span><SoundToggle /></div></section>
      <section><h3>Weather</h3>
        <label className="world-setting-row"><span>Weather effects</span><input type="checkbox" checked={p.weatherEnabled} onChange={e => update({ weatherEnabled: e.target.checked })} /></label>
        <div className="world-segments" aria-label="Weather mode">{(['auto', 'custom'] as const).map(mode =>
          <button key={mode} type="button" aria-pressed={p.mode === mode} onClick={() => update({ mode })}>{mode === 'auto' ? 'Auto' : 'Custom'}</button>)}</div>
        {p.mode === 'custom' && <><label className="world-field">Environment
          <select value={p.environment} onChange={e => update({ environment: e.target.value as Environment })}>
            {ENVIRONMENTS.map(env => <option key={env} value={env}>{ENVIRONMENT_LABELS[env]}</option>)}
          </select></label><button type="button" className="world-link" onClick={() => update({ mode: 'auto' })}>Reset to Auto</button></>}
        {preview && <div className="world-preview"><PixelEnvironment environment={preview} preview animated={p.weatherEnabled} /><span>{p.mode === 'custom' ? 'Custom preview' : 'Live preview'} · {ENVIRONMENT_LABELS[preview]}</span></div>}
        <div className="world-weather-info" aria-live="polite">
          {weather && p.location ? <><strong>{p.location.city} · {Math.round(weather.temperature)}°C</strong>
            <span>{weatherDescription(weather.code)}{weather.aqi !== undefined ? ` · US AQI ${weather.aqi} (${aqiLabel(weather.aqi)})` : ''}</span>
            {p.mode === 'auto' && weather.aqi !== undefined && weather.aqi >= 151 && preview === 'fog' && ![45, 48].includes(weather.code) && <small>Visual haze reflects poor air quality.</small>}
            <small>Updated {new Date(weather.updatedAt).toLocaleString()}</small></> :
            <span>{loading ? 'Loading weather…' : !provider?.enabled ? 'Weather provider is not configured.' : 'Choose a city for live weather.'}</span>}
          {error && <span role="alert">{error}</span>}
        </div>
        {p.location && <div className="world-inline-actions"><button type="button" className="world-link" onClick={refresh}>Refresh</button>
          <button type="button" className="world-link" onClick={() => update({ location: undefined, locationDismissed: true })}>Remove location</button></div>}
        {provider?.enabled && <><p className="world-help">Location is optional. Your approximate coordinates are sent to the weather service to retrieve conditions.</p>
          <button type="button" className="world-link" onClick={locate}><LocateFixed size={14} /> Use my location</button>
          {provider.search && <form className="world-city-search" onSubmit={search}>
            <input aria-label="Search for a city" placeholder="Search city" value={query} minLength={2} maxLength={80} required onChange={e => setQuery(e.target.value)} />
            <button disabled={searching}>{searching ? 'Searching…' : 'Search'}</button>
          </form>}
          {results.map((city, i) => <button type="button" className="world-city-result" key={i} onClick={() => {
            update({ location: city, locationDismissed: false }); setResults([]); setMessage('City saved.'); setQuery('');
          }}>{[city.city, city.region, city.country].filter(Boolean).join(', ')}</button>)}
          <small className="world-attribution">Weather by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · Air quality: CAMS / Copernicus · Cities: GeoNames</small>
        </>}
        {message && <p className="world-help" role="status">{message}</p>}
      </section>
      <section><h3>Appearance</h3><div className="world-segments">{(['light', 'dark', 'system'] as const).map(theme =>
        <button type="button" key={theme} aria-pressed={p.theme === theme} onClick={() => update({ theme })}>{theme[0].toUpperCase() + theme.slice(1)}</button>)}</div></section>
    </div>, document.body)}
  </>;
}
