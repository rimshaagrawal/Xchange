export const ENVIRONMENTS = ['sunny', 'snow', 'rain', 'thunderstorm', 'fog', 'cloudy', 'clear-night'] as const;
export type Environment = typeof ENVIRONMENTS[number];
export const ENVIRONMENT_LABELS: Record<Environment, string> = {
  sunny: 'Sunny', snow: 'Snow', rain: 'Rain', thunderstorm: 'Thunderstorm',
  fog: 'Fog', cloudy: 'Cloudy', 'clear-night': 'Clear night',
};
export function mapWeather(code: number | undefined, isDay: boolean | undefined): Environment | null {
  if (code === undefined || !Number.isFinite(code)) return null;
  if ([95, 96, 99].includes(code)) return 'thunderstorm';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain';
  if ([45, 48].includes(code)) return 'fog';
  if ([2, 3].includes(code)) return 'cloudy';
  if ([0, 1].includes(code)) return isDay === false ? 'clear-night' : 'sunny';
  return null;
}
export function resolveEnvironment(weather: WeatherReading): Environment | null {
  const base = mapWeather(weather.code, weather.isDay);
  // US AQI 151–200 is unhealthy. Haze is a visual effect, not a fog diagnosis.
  return weather.aqi !== undefined && weather.aqi >= 151 && (base === 'sunny' || base === 'cloudy' || base === 'clear-night')
    ? 'fog' : base;
}
export function weatherDescription(code: number): string {
  const labels: Record<number, string> = {
    0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
    45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle',
    56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
    66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
    77: 'Snow grains', 80: 'Light rain showers', 81: 'Rain showers', 82: 'Heavy rain showers',
    85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail',
  };
  return labels[code] || 'Unknown conditions';
}
export function aqiLabel(aqi: number): string {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Unhealthy for sensitive groups';
  if (aqi <= 200) return 'Unhealthy';
  if (aqi <= 300) return 'Very unhealthy';
  return 'Hazardous';
}
export type WorldLocation = { city: string; region?: string; country?: string; latitude: number; longitude: number };
export type WeatherReading = { temperature: number; code: number; isDay: boolean; aqi?: number; updatedAt: string };
export type CityResult = { name: string; admin1?: string; country?: string; latitude: number; longitude: number };
async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/world/' + path, { signal });
  if (!response.ok) throw new Error(response.status === 503 ? 'Weather provider is not configured.' : 'Weather service is temporarily unavailable.');
  return response.json() as Promise<T>;
}
export async function searchCities(name: string, signal?: AbortSignal): Promise<WorldLocation[]> {
  const data = await request<{ results?: CityResult[] }>('search?' + new URLSearchParams({ name }), signal);
  return (data.results || []).filter((x) => Number.isFinite(x.latitude) && Number.isFinite(x.longitude))
    .map((x) => ({ city: x.name, region: x.admin1, country: x.country, latitude: x.latitude, longitude: x.longitude }));
}
export async function readWeather(location: WorldLocation, signal?: AbortSignal): Promise<WeatherReading> {
  const query = new URLSearchParams({ latitude: String(location.latitude), longitude: String(location.longitude) });
  const forecast = await request<{ current?: { temperature_2m: number; weather_code: number; is_day: number } }>('forecast?' + query, signal);
  const current = forecast.current;
  if (!current || !Number.isFinite(current.temperature_2m) || !Number.isFinite(current.weather_code) || ![0, 1].includes(current.is_day))
    throw new Error('Current weather is unavailable.');
  let aqi: number | undefined;
  try {
    const air = await request<{ current?: { us_aqi?: number } }>('air?' + query, signal);
    if (typeof air.current?.us_aqi === 'number' && air.current.us_aqi >= 0) aqi = air.current.us_aqi;
  } catch { /* Air quality is optional. */ }
  return { temperature: current.temperature_2m, code: current.weather_code, isDay: current.is_day === 1, aqi, updatedAt: new Date().toISOString() };
}
