import type { Mood } from '@badda/core';
import * as app from './state';

const drawings = import.meta.glob<string>('../../../brand/mascot/*.svg', { eager: true, query: '?url', import: 'default' });
const drawing = (mood: Mood) => drawings[`../../../brand/mascot/${mood}.svg`]!;

// Fetch the other faces early, so his expression changes without a blink.
addEventListener('load', () => Object.values(drawings).forEach((src) => (new Image().src = src)));

/** The mascot, with the face that fits what he is saying. */
export const Badda = () => <img class="mascot" src={drawing(app.mood.value)} alt="" width="480" height="450" data-mood={app.mood.value} />;

/** What he says is always announced, whichever screen it is on. */
export const Line = () => <span class="line" role="status">{app.spoken.value}</span>;

/** The two d's are his eyes and the scarf is his smile. Drawn from brand/logo; colours follow the page. */
export const Wordmark = () => (
  <svg class="wordmark" viewBox="-6 14 368 150" role="img" aria-label="Badda">
    <g fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round">
      {[30, 104, 178, 252, 326].map((x) => <circle key={x} cx={x} cy="86" r="26" />)}
      <path d="M4 26V112 M130 62V112 M204 26V112 M278 26V112 M352 62V112" />
    </g>
    <circle cx="183" cy="82" r="8.5" fill="currentColor" />
    <circle cx="257" cy="82" r="8.5" fill="currentColor" />
    <path class="halo" d="M152 126 Q215 164 281 126" fill="none" stroke-width="19" stroke-linecap="round" />
    <path d="M152 126 Q215 164 281 126" fill="none" stroke="#DC143C" stroke-width="12" stroke-linecap="round" />
  </svg>
);
