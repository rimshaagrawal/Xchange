import { useWorld } from './WorldContext';
import { PixelEnvironment } from './PixelEnvironment';
import { resolveEnvironment } from './weather';
export function WorldLayer() {
  const { preferences, weather } = useWorld();
  const environment = preferences.mode === 'custom' ? preferences.environment :
    weather ? resolveEnvironment(weather) : null;
  return preferences.weatherEnabled && environment ? <PixelEnvironment environment={environment} /> : null;
}
