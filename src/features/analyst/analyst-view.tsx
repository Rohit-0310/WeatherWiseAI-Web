'use client';

import { Compass, LoaderCircle, RefreshCw, Shirt, Sparkles } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAppStore } from '@/shared/stores/app.store';
import { useCurrentWeather } from '@/features/weather/hooks/use-weather';
import { WeatherBanner, QuickContext, WeatherAtGlance, weatherMetrics } from './weather-context';
import { RecommendationPanel, SummaryCard } from './recommendation-panel';
import { useInsight } from './use-insight';
import s from './analyst.module.css';

export function AnalystView() {
  const location = useAppStore(state => state.currentLocation);
  const units = useAppStore(state => state.units);
  return <AnalystSession key={JSON.stringify([location, units])} />;
}

function AnalystSession() {
  const { currentLocation, units, preferences } = useAppStore();
  const { data: weather, isLoading, refetch } = useCurrentWeather();
  const { result, busy, failed, generate } = useInsight(currentLocation?.name, weather, units);
  const metrics = weatherMetrics(weather, units, preferences);
  const restrictOutdoor = ['Thunderstorm', 'HeavyRain'].includes(weather?.condition?.code ?? '') || (weather?.aqi ?? 0) > 80;
  const ActionIcon = busy ? LoaderCircle : result || failed ? RefreshCw : Sparkles;
  return <article className={s.page}>
    <header className={s.header}><h1><Sparkles aria-hidden="true" />AI Weather Analyst</h1>
      <button className={s.action} disabled={!weather || !currentLocation || busy} onClick={generate}>
        <ActionIcon size={17} aria-hidden="true" />{busy ? 'Generating…' : failed ? 'Retry insight' : result ? 'Regenerate Insight' : 'Generate Insight'}
      </button>
    </header>
    <span role="status" className="sr-only">{busy ? 'Generating weather insights.' : result && !failed ? 'Weather insights ready.' : ''}</span>
    {failed && <p role="alert" className={s.error}>{failed} {result && 'Your previous insight is still available.'}</p>}
    <div className={s.grid}>
      <div className={s.primary}>
        <WeatherBanner location={currentLocation} weather={weather} metrics={metrics} units={units} loading={isLoading} retry={refetch} />
        <Tabs defaultValue="clothing" className={s.workspace}>
          <TabsList className={s.tabs} aria-label="Recommendation type" activateOnFocus>
            <TabsTrigger className={s.tab} value="clothing"><Shirt />Clothing Suggestion</TabsTrigger>
            <TabsTrigger className={s.tab} value="activity"><Compass />Activity Suggestion</TabsTrigger>
          </TabsList>
          {(['clothing', 'activity'] as const).map(kind => <TabsContent key={kind} value={kind}>
            <RecommendationPanel kind={kind} details={result?.details} text={result?.[kind]} generated={!!result} busy={busy} restrictOutdoor={restrictOutdoor} />
          </TabsContent>)}
        </Tabs>
      </div>
      <aside className={s.aside} aria-label="Weather context">
        <SummaryCard summary={result?.summary} generated={!!result} busy={busy} />
        <QuickContext metrics={metrics} />
        <WeatherAtGlance timezone={currentLocation?.timezone} units={units} />
      </aside>
    </div>
  </article>;
}
