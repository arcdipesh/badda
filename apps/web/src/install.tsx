import type { Localized } from '@badda/core';
import * as app from './state';

const t = (text: Localized) => text[app.lang.value];
/** What to press, on each kind of device. Kept to the words that people see on the buttons. */
const WAYS: { id: string; name: Localized; steps: Localized[] }[] = [
  {
    id: 'android', name: { en: 'Android, in Chrome', ne: 'एन्ड्रोइड, Chrome मा' },
    steps: [
      { en: 'Press the three dots at the top right.', ne: 'माथि दायाँको तीन थोप्ला थिच।' },
      { en: 'Choose "Add to home screen", then "Install".', ne: '"Add to home screen" छान, अनि "Install" थिच।' },
      { en: 'Open Badda from your home screen.', ne: 'होम स्क्रिनबाट Badda खोल।' },
    ],
  },
  {
    id: 'ios', name: { en: 'iPhone and iPad, in Safari', ne: 'iPhone र iPad, Safari मा' },
    steps: [
      { en: 'Press Share, the square with an arrow pointing up.', ne: 'Share थिच, माथि फर्केको बाण भएको कोठा।' },
      { en: 'Scroll down and choose "Add to Home Screen".', ne: 'तल सारेर "Add to Home Screen" छान।' },
      { en: 'Press "Add". Open Badda from your home screen.', ne: '"Add" थिच। होम स्क्रिनबाट Badda खोल।' },
    ],
  },
  {
    id: 'desktop', name: { en: 'Computer, in Chrome or Edge', ne: 'कम्प्युटर, Chrome वा Edge मा' },
    steps: [
      { en: 'Look for the install button at the right end of the address bar.', ne: 'ठेगाना लेख्ने ठाउँको दायाँ छेउमा इन्स्टल बटन खोज।' },
      { en: 'Press it, then "Install".', ne: 'त्यो थिच, अनि "Install"।' },
    ],
  },
];
const WHY: Localized = {
  en: 'Installed, Badda opens like an app, works without internet and, on Android, shows up when you share a photo or PDF from another app.',
  ne: 'इन्स्टल गरेपछि Badda एपजस्तै खुल्छ, इन्टरनेट बिना चल्छ, र एन्ड्रोइडमा अर्को एपबाट फोटो वा PDF सेयर गर्दा देखिन्छ।',
};

/** This device's way first and open, the others folded. */
export function InstallHelp() {
  const mine = app.platform.device.kind;
  return (
    <>
      <p>{t(WHY)}</p>
      {[...WAYS].sort((a, b) => Number(b.id === mine) - Number(a.id === mine)).map((way) => (
        <details key={way.id} class="ways" open={way.id === mine}>
          <summary>{t(way.name)}</summary>
          <ol>{way.steps.map((step) => <li key={step.en}>{t(step)}</li>)}</ol>
        </details>
      ))}
    </>
  );
}
