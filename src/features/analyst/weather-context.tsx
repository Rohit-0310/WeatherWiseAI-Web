import {
  CalendarDays, ChartNoAxesColumn, Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain,
  CloudSun, Droplets, Leaf, MapPin, Moon, Snowflake, Sun, Thermometer, Wind, type LucideIcon,
} from 'lucide-react';
import { useWeeklyForecast } from '@/features/weather/hooks/use-forecast';
import { formatWindSpeed } from '@/shared/utils/formatters';
import { getAqiDetails } from '@/shared/utils/air-quality';
import type { CurrentWeather } from '@/shared/types/weather';
import type { Location } from '@/shared/types/location';
import type { Preferences, UnitSystem } from '@/shared/stores/app.store';
import s from './analyst.module.css';

function ConditionIcon({ code, night = false }: { code?: string; night?: boolean }) {
  const icons: Record<string, LucideIcon> = {
    Clear: night ? Moon : Sun, MostlyClear: night ? CloudMoon : CloudSun,
    PartlyCloudy: night ? CloudMoon : CloudSun, Fog: CloudFog, Snow: Snowflake,
    Drizzle: CloudRain, Rain: CloudRain, HeavyRain: CloudRain, Thunderstorm: CloudLightning,
  };
  const Icon = icons[code ?? ''] ?? Cloud;
  return <Icon aria-hidden="true" data-code={code} strokeWidth={1.65} />;
}

function temperature(value: number | undefined, units: UnitSystem) {
  return Number.isFinite(value) ? Math.round(value!) + (units === 'Metric' ? '°C' : '°F') : '—';
}

function localDate(timezone: string | undefined, locale: string, options?: Intl.DateTimeFormatOptions) {
  if (!timezone) return '';
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: timezone }).format(new Date());
  } catch {
    return '';
  }
}

interface Metric { label: string; icon: LucideIcon; value: string }
export function weatherMetrics(weather: CurrentWeather | null | undefined, units: UnitSystem, prefs: Preferences) {
  if (!weather) return [];
  const metrics: Metric[] = [];
  if (Number.isFinite(weather.temperature)) metrics.push({ label: 'Temperature', icon: Thermometer, value: temperature(weather.temperature, units) });
  if (Number.isFinite(weather.feelsLike)) metrics.push({ label: 'Feels like', icon: Thermometer, value: temperature(weather.feelsLike, units) });
  if (Number.isFinite(weather.windSpeed)) metrics.push({ label: 'Wind', icon: Wind, value: formatWindSpeed(weather.windSpeed, units, prefs) });
  if (Number.isFinite(weather.humidity)) metrics.push({ label: 'Humidity', icon: Droplets, value: weather.humidity + '%' });
  if (Number.isFinite(weather.uvIndex)) metrics.push({ label: 'UV index', icon: Sun, value: String(weather.uvIndex) });
  if (Number.isFinite(weather.aqi)) metrics.push({ label: 'European AQI', icon: Leaf, value: weather.aqi + ' · ' + getAqiDetails(weather.aqi).label });
  return metrics;
}

function Metrics({ metrics, ribbon = false }: { metrics: Metric[]; ribbon?: boolean }) {
  return <dl className={ribbon ? s.ribbon : s.metrics}>{metrics.map(({ label, icon: Icon, value }) =>
    <div key={label}><dt><Icon size={16} aria-hidden="true" />{label}</dt><dd>{value}</dd></div>)}</dl>;
}

export function WeatherBanner({ location, weather, units, metrics, loading, retry }: {
  location: Location | null; weather?: CurrentWeather | null; units: UnitSystem; metrics: Metric[];
  loading: boolean; retry: () => void;
}) {
  const code = weather?.condition?.code;
  return <section className={s.banner} aria-label="Current weather" data-code={code} data-night={weather?.isDay === 0}>
    <div className={s.bannerContent}>
      <div className={s.place}><MapPin size={17} aria-hidden="true" />{[location?.name, location?.country].filter(Boolean).join(', ') || 'Select a city'}</div>
      {weather && <p className={s.date}>{localDate(location?.timezone, 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
      {weather ? <div className={s.reading}><ConditionIcon code={code} night={weather.isDay === 0} /><div>
        <strong>{temperature(weather.temperature, units)}</strong><p>{weather.condition?.description}</p>
      </div></div> : <p role="status">{!location ? 'Search for a location to see its weather.' : loading ? 'Loading current weather…' :
        <>Current weather is unavailable. <button className={s.link} onClick={retry}>Retry weather</button></>}</p>}
    </div>
    {metrics.length > 0 && <Metrics ribbon metrics={metrics.filter(m => m.label !== 'Temperature')} />}
  </section>;
}

export function QuickContext({ metrics }: { metrics: Metric[] }) {
  return <section className={s.card}><h2><ChartNoAxesColumn />Quick Context</h2>
    {metrics.length ? <Metrics metrics={metrics.filter(m => m.label !== 'Feels like')} /> : <p>Waiting for weather data.</p>}
  </section>;
}

export function WeatherAtGlance({ timezone, units }: { timezone?: string; units: UnitSystem }) {
  const { data, isLoading, isError, refetch } = useWeeklyForecast();
  const today = localDate(data?.timezone || timezone, 'sv-SE');
  const days = (data?.days ?? []).filter(day => /^\d{4}-\d{2}-\d{2}/.test(day.date) && day.date.slice(0, 10) >= today).slice(0, 3);
  return <section className={s.card}><h2><CalendarDays />Weather at a Glance</h2>
    {days.length ? <ul className={s.forecast}>{days.map(day => {
      const date = day.date.slice(0, 10);
      const delta = (Date.parse(date) - Date.parse(today)) / 86400000;
      const label = delta === 0 ? 'Today' : delta === 1 ? 'Tomorrow' :
        new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(new Date(date));
      return <li key={date}><time dateTime={date}>{label}</time><span title={day.condition?.description}><ConditionIcon code={day.condition?.code} /><span className="sr-only">{day.condition?.description}</span></span>
        <small><b aria-label={'High ' + temperature(day.maxTemperature, units)}>{temperature(day.maxTemperature, units)}</b> / <span aria-label={'Low ' + temperature(day.minTemperature, units)}>{temperature(day.minTemperature, units)}</span></small></li>;
    })}</ul> : <p>{isLoading ? 'Loading forecast…' : 'No forecast available.'} {isError && <button className={s.link} onClick={() => refetch()}>Retry forecast</button>}</p>}
  </section>;
}
