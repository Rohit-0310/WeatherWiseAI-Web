import { useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { WeatherService } from '@/features/weather/api/weather.service';
import type { UnitSystem } from '@/shared/stores/app.store';
import type { AiSummaryResponse, CurrentWeather } from '@/shared/types/weather';

export function useInsight(location: string | undefined, weather: CurrentWeather | null | undefined, units: UnitSystem) {
  const pending = useRef(false);
  const [result, setResult] = useState<AiSummaryResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function generate() {
    if (!location || !weather || pending.current) return;
    pending.current = true;
    setBusy(true);
    setFailed(null);
    try {
      const format = (value: number, suffix = '') => Number.isFinite(value) ? value + suffix : 'Unavailable';
      const response = await WeatherService.getAiSummary({
        feelsLike: Number.isFinite(weather.feelsLike) ? format(weather.feelsLike, units === 'Metric' ? ' °C' : ' °F') : undefined,
        aqi: weather.aqi != null && Number.isFinite(weather.aqi) ? weather.aqi : undefined,
        location, temperature: format(weather.temperature, units === 'Metric' ? ' °C' : ' °F'),
        condition: weather.condition?.description || 'Unavailable', humidity: format(weather.humidity, '%'),
        wind: format(weather.windSpeed, units === 'Metric' ? ' km/h' : ' mph'), uvIndex: format(weather.uvIndex),
      });
      setResult(response);
    } catch (error) {
      if (isAxiosError(error) && !error.response) {
        setFailed('Couldn’t reach the weather API. Check the connection and try again.');
      } else if (isAxiosError(error) && error.response?.data?.error?.code === 'INCOMPLETE_AI_RESPONSE') {
        setFailed('The AI returned an incomplete insight. Please try again.');
      } else {
        setFailed('Couldn’t generate this insight. Please try again.');
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { result, busy, failed, generate };
}
