import {
  Bike, BookOpen, Clapperboard, Compass, Dumbbell, Footprints, Glasses,
  Hand, House, Landmark, Layers, MapPin, Mountain, PersonStanding, Shirt,
  Snowflake, Sun, Trees, Umbrella, Utensils, Volleyball, type LucideIcon,
} from 'lucide-react';

import type { InsightDetails, OutfitCategory } from '@/shared/types/weather';

const slots: Record<OutfitCategory, string> = {
  upper: 'Upper wear', 'full-body': 'Full body', lower: 'Bottom wear', footwear: 'Footwear',
  outerwear: 'Outerwear', accessory: 'Accessories',
};

export type PanelKind = 'clothing' | 'activity';

interface VisualRule {
  match: RegExp;
  category: string;
  icon: LucideIcon;
  tile?: number;
  setting?: 'outdoor' | 'indoor';
}

// Rules identify vocabulary in a source sentence. They supply artwork, never advice.
const clothing: VisualRule[] = [
  { match: /\b(?:t[- ]?shirts?|tees?)\b/i, category: 'Upper wear', icon: Shirt, tile: 0 },
  { match: /\bjeans\b/i, category: 'Bottom wear', icon: Layers, tile: 1 },
  { match: /\bsneakers?\b/i, category: 'Footwear', icon: Footprints, tile: 2 },
  { match: /\bumbrellas?\b/i, category: 'Rain protection', icon: Umbrella, tile: 3 },
  { match: /\bsweaters?\b/i, category: 'Winter wear', icon: Snowflake, tile: 4 },
  { match: /\bsunglasses\b/i, category: 'Sun protection', icon: Glasses, tile: 5 },
  { match: /\b(?:baseball )?caps?\b/i, category: 'Accessories', icon: Sun, tile: 6 },
  { match: /\bhiking boots?\b/i, category: 'Footwear', icon: Footprints, tile: 7 },
  { match: /\b(?:waterproof jackets?|rain jackets?|raincoats?)\b/i, category: 'Rain protection', icon: Umbrella, tile: 8 },
  { match: /\blong sleeves?\b/i, category: 'Upper wear', icon: Shirt },
  { match: /\b(?:shirts?|blouses?|tops?|hoodies?)\b/i, category: 'Upper wear', icon: Shirt },
  { match: /\b(?:trousers|pants|shorts|skirts?|chinos)\b/i, category: 'Bottom wear', icon: Layers },
  { match: /\b(?:shoes?|boots?|sandals?|footwear)\b/i, category: 'Footwear', icon: Footprints },
  { match: /\b(?:jackets?|cardigans?|coats?|windbreakers?)\b/i, category: 'Outerwear', icon: Layers },
  { match: /\b(?:thermals?|scarves|scarf|gloves?|mittens?)\b/i, category: 'Winter wear', icon: Hand },
  { match: /\b(?:sunscreen|sunblock|hats?)\b/i, category: 'Sun protection', icon: Sun },
];

const activity: VisualRule[] = [
  { match: /\b(?:walks?|walking|strolls?|strolling)\b/i, category: 'Walking', icon: Footprints, setting: 'outdoor' },
  { match: /\b(?:runs?|running|jogging)\b/i, category: 'Running', icon: PersonStanding, setting: 'outdoor' },
  { match: /\b(?:cycling|bike rides?|biking)\b/i, category: 'Cycling', icon: Bike, setting: 'outdoor' },
  { match: /\bparks?\b/i, category: 'Park visit', icon: Trees, setting: 'outdoor' },
  { match: /\b(?:hiking|hikes?)\b/i, category: 'Hiking', icon: Mountain, setting: 'outdoor' },
  { match: /\bsightseeing\b/i, category: 'Sightseeing', icon: MapPin, setting: 'outdoor' },
  { match: /\b(?:outdoor dining|dining outdoors)\b/i, category: 'Outdoor dining', icon: Utensils, setting: 'outdoor' },
  { match: /\b(?:tennis|football|soccer|sports)\b/i, category: 'Sports', icon: Volleyball },
  { match: /\b(?:indoor (?:exercise|workouts?)|gym|yoga)\b/i, category: 'Exercise', icon: Dumbbell },
  { match: /\b(?:read|reading|books?)\b/i, category: 'Reading', icon: BookOpen },
  { match: /\b(?:movies?|cinema)\b/i, category: 'Movies', icon: Clapperboard, setting: 'indoor' },
  { match: /\bmuseums?\b/i, category: 'Museum visit', icon: Landmark, setting: 'indoor' },
];

const qualified = /\b(?:no|not|never|avoid|skip|without|unless|if|instead of|rather than|unsuitable|unsafe|unnecessary|unlikely|too (?:hot|cold|wet)|hold off|leave|discourage\w*|forgo|forget|limit|except|dangerous|risky)\b|n['’]t\b/i;
const advice = /\b(?:wear|opt|choose|try|enjoy|go for|bring|carry|pack|apply|take|consider|prefer|visit|recommend\w*|ideal|perfect|great for|suitable|best|good (?:for|time|choice)|comfortable|stick to|plan|head to)\b/i;
const precaution = /\b(?:uv|sunscreen|sunblock|hydrat\w*|water bottle|drink water|stay warm|strong winds?|protect\w*|extreme heat|shelter|slippery|lightning)\b/i;
const timing = /\b(?:morning|evening|afternoon|midday|sunrise|sunset|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i;

export interface RecommendationItem {
  name: string;
  excerpt: string;
  visual: VisualRule;
}

function itemsFrom(sentences: string[], rules: VisualRule[], restrictOutdoor: boolean) {
  const items: RecommendationItem[] = [];
  for (const sentence of sentences) {
    const instruction = sentence.replace(/\b(?:don['’]t|do not) forget\b/gi, 'remember');
    if (qualified.test(instruction)) continue;
    const occupied: [number, number][] = [];
    for (const visual of rules) {
      const match = visual.match.exec(sentence);
      if (!match) continue;
      const indoors = visual.setting === 'indoor' || /\b(?:indoors?|at home|gym)\b/i.test(sentence);
      if (restrictOutdoor && !indoors) continue;
      // A standalone item or a short directive is also common in concise replies.
      if (!advice.test(instruction) && !/\b(?:dress|remember|recommend\w*)\b/i.test(instruction) && sentence.trim().split(/\s+/).length > 3) continue;
      const end = match.index + match[0].length;
      if (occupied.some(([a, b]) => match.index < b && end > a)) continue;
      occupied.push([match.index, end]);
      if (!items.some(item => item.visual === visual)) {
        items.push({ name: match[0], excerpt: sentence, visual });
      }
    }
  }
  // Alternative layers belong to one choice even when they use different visual rules.
  if (rules === clothing) {
    const layerChoice = /\b((?:light |warm )?(?:jacket|sweater) or (?:a )?(?:light |warm )?(?:jacket|sweater))\b/i;
    for (const item of [...items]) {
      const alternatives = item.excerpt.match(layerChoice)?.[1];
      if (!alternatives || !['sweater', 'jacket'].includes(item.name.toLowerCase())) continue;
      const sibling = items.find(other => other !== item && other.excerpt === item.excerpt && /^(jacket|sweater)$/i.test(other.name));
      if (sibling) {
        items.splice(items.indexOf(sibling), 1);
        item.name = alternatives;
        item.visual = { ...item.visual, category: 'Outerwear' };
      }
    }
    const accessories = ['Sun protection', 'Accessories'];
    items.sort((a, b) => Number(accessories.includes(a.visual.category)) - Number(accessories.includes(b.visual.category)));
  }
  return items;
}

export function presentRecommendation(kind: PanelKind, value: string | null | undefined, restrictOutdoor: boolean, details?: InsightDetails | null) {
  const text = typeof value === 'string' ? value.trim() : '';
  const sentences = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text), part => part.segment.trim()).filter(Boolean)
    : text.split(/(?<=[.!?])\s+|\n+/u).filter(Boolean);
  const first = sentences[0] ?? '';
  const cautiousActivity = kind === 'activity' && restrictOutdoor && (
    /\boutdoors?\b/i.test(text) || activity.some(rule => rule.setting === 'outdoor' && rule.match.test(text))
  );
  const headline = !cautiousActivity && first.length <= 100 ? first : '';
  const body = headline ? text.slice(first.length).trim() : text;
  const isClothing = kind === 'clothing';
  let items = itemsFrom(sentences, isClothing ? clothing : activity, !isClothing && restrictOutdoor);
  if (!isClothing) {
    const bySentence = new Map<string, RecommendationItem>();
    for (const item of items) {
      const existing = bySentence.get(item.excerpt);
      if (existing) existing.name += ' / ' + item.visual.category;
      else bySentence.set(item.excerpt, { ...item, name: item.visual.category });
    }
    items = [...bySentence.values()];
  }
  let notes = sentences.flatMap(sentence => {
    if (isClothing) {
      return /\b(?:bring|carry|pack|apply|protect|avoid|remember|consider|keep|forget)\b/i.test(sentence)
        ? [{ label: 'Pro tips', icon: Sun, text: sentence }] : [];
    }
    if (precaution.test(sentence) || qualified.test(sentence) && timing.test(sentence)) {
      return [{ label: 'Weather precautions', icon: Umbrella, text: sentence }];
    }
    if (/\b(?:indoors?|museums?|movies?|cinema)\b/i.test(sentence) && !/\b(?:avoid|skip|never|no|not|leave)\b|n['’]t\b/i.test(sentence)) {
      return [{ label: 'Indoor alternative', icon: House, text: sentence }];
    }
    if (!cautiousActivity && timing.test(sentence) && advice.test(sentence) && !qualified.test(sentence)) {
      return [{ label: 'Best time', icon: Compass, text: sentence }];
    }
    return [];
  });
  if (isClothing && details?.outfit?.length) {
    const ordered = Object.keys(slots);
    const garments = details.outfit.filter(item => item?.category in slots && item.name?.trim() && item.reason?.trim());
    const categories = new Set(garments.map(item => item.category));
    if (categories.has('footwear') && (categories.has('full-body') || categories.has('upper') && categories.has('lower'))) {
      items = garments.sort((a, b) => ordered.indexOf(a.category) - ordered.indexOf(b.category)).map(item => ({
        name: item.name, excerpt: item.reason, visual: {
          match: /./, icon: Shirt, ...clothing.find(rule => rule.match.test(item.name)), category: slots[item.category],
        },
      }));
    }
  }
  if (isClothing && details?.clothingTips?.length) {
    notes = details.clothingTips.map(text => ({ label: 'Pro tips', icon: Sun, text }));
  }
  if (!isClothing && details?.activities?.length) {
    const choices = details.activities.filter(item => !restrictOutdoor || item.setting === 'indoor');
    items = choices.map(item => ({
      name: item.name, excerpt: item.reason,
      visual: activity.find(rule => rule.match.test(item.name)) ?? { icon: Compass, match: /./, category: 'Activity' },
    }));
    notes = notes.filter(note => note.label === 'Weather precautions');
    for (const choice of choices) {
      if (choice.timing) notes.push({ label: 'Best time', icon: Compass, text: choice.name + ' · ' + choice.timing });
      if (choice.indoorAlternative) notes.push({ label: 'Indoor alternative', icon: House, text: choice.indoorAlternative });
    }
  }
  return { headline, body, items, notes, cautiousActivity };
}
