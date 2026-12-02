import { Compass, Shirt, Sparkles } from 'lucide-react';
import { presentRecommendation, type PanelKind, type RecommendationItem } from './recommendations';
import type { InsightDetails } from '@/shared/types/weather';
import s from './analyst.module.css';

function ItemVisual({ item, kind }: { item?: RecommendationItem; kind: PanelKind }) {
  const tile = item?.visual.tile;
  if (tile !== undefined) {
    return <span aria-hidden="true" className={s.product} style={{ backgroundPosition: (tile % 3) * 50 + '% ' + Math.floor(tile / 3) * 50 + '%' }} />;
  }
  const Icon = item?.visual.icon ?? (kind === 'clothing' ? Shirt : Compass);
  return <span className={s.glyph} aria-hidden="true"><Icon strokeWidth={1.35} /></span>;
}

export function RecommendationPanel({ kind, text, generated, busy, restrictOutdoor, details }: {
  kind: PanelKind; details?: InsightDetails | null; text?: string; generated: boolean; busy: boolean; restrictOutdoor: boolean;
}) {
  const { headline, body, items, notes, cautiousActivity } = presentRecommendation(kind, text, restrictOutdoor, details);
  const clothing = kind === 'clothing';
  const heading = clothing ? "Today's Clothing Recommendation" : "Today's Activity Recommendation";
  const HeroIcon = clothing ? Shirt : Compass;
  const category = items[0]?.visual.category;
  const scene = !clothing && !restrictOutdoor && ['Walking', 'Park visit', 'Cycling'].includes(category ?? '')
    ? 'park' : !clothing && category === 'Reading' ? 'reading' : undefined;
  return <div className={s.panel}>
    <section className={s.hero} data-scene={scene}>
      <div className={s.heroText}>
        <h2 className={s.kicker}><HeroIcon size={16} />{heading}</h2>
        {headline && <h3>{headline}</h3>}
        {body && cautiousActivity ? <div>
          <p>Current conditions may limit outdoor activity.</p>
          <details className={s.source}><summary>Read the AI suggestion</summary><p>{body}</p></details>
        </div> : body && <p>{body}</p>}
        {!headline && !body && <>
          <h3>{busy ? 'Preparing your insight…' : generated ? 'No recommendation returned' : clothing ? 'What to wear today' : 'What to do today'}</h3>
          <p>{generated ? 'Regenerate the insight to try again.' : 'Generate an insight for the selected location and current conditions.'}</p>
        </>}
      </div>
      <div className={s.heroVisual}>{!scene && <ItemVisual item={items[0]} kind={kind} />}</div>
    </section>
    {items.length > 0 && <section><h3 className={s.subheading}>{clothing ? 'Suggested Outfit' : 'Recommended Activities'}</h3>
      <ul className={s.items} data-compact={items.length <= 2}>{items.map(item => <li key={item.visual.category + item.name}>
        <ItemVisual item={item} kind={kind} />
        <div>{clothing && <span className={s.category}>{item.visual.category}</span>}
          <strong className={s.itemName}>{item.name}</strong>
          {item.excerpt.replace(/[.!?]+$/, '').toLowerCase() !== item.name.toLowerCase() && <p>{item.excerpt}</p>}
        </div>
      </li>)}</ul>
    </section>}
    {clothing && generated && <section className={s.tipBox}><h3>Pro Tips</h3>
      {notes.length ? <ul>{notes.map(note => <li key={note.text}>{note.text}</li>)}</ul> : <p>No additional clothing tips in this insight.</p>}
    </section>}
    {!clothing && notes.length > 0 && <section className={s.notes} aria-label={clothing ? 'Clothing tips' : 'Activity details'}>
      {notes.map(({ label, icon: Icon, text: quote }) => <div key={quote}><Icon size={19} aria-hidden="true" />
        <div><h3>{label}</h3><p>{quote}</p></div></div>)}
    </section>}
  </div>;
}

export function SummaryCard({ summary, generated, busy }: { summary?: string; generated: boolean; busy: boolean }) {
  return <section className={s.card}><h2><Sparkles />AI Weather Summary</h2>
    <p>{summary?.trim() || (busy ? 'Generating your weather summary…' : generated ? 'No summary returned.' : 'Your weather summary will appear here when you generate an insight.')}</p>
  </section>;
}
