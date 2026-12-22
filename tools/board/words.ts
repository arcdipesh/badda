import type { Localized } from '@badda/core';
import type { Meaning } from './graph';

export const TEXT = {
  canvas: { en: 'The board', ne: 'बोर्ड' },
  add: { en: 'Add a bubble', ne: 'बबल थप' },
  undo: { en: 'Undo', ne: 'फिर्ता लेऊ' },
  redo: { en: 'Redo', ne: 'फेरि गर' },
  whole: { en: 'Show everything', ne: 'सबै देखाऊ' },
  edit: { en: 'Change the words', ne: 'शब्द बदल' },
  connect: { en: 'Connect', ne: 'जोड' },
  other: { en: 'Now tap the other one.', ne: 'अब अर्कोलाई छोऊ।' },
  cancel: { en: 'Cancel', ne: 'रद्द' },
  colour: { en: 'Change colour', ne: 'रङ बदल' },
  shape: { en: 'Change shape', ne: 'आकार बदल' },
  remove: { en: 'Remove', ne: 'हटाऊ' },
  means: { en: 'What the pipe means', ne: 'पाइपको अर्थ' },
  turn: { en: 'Turn round', ne: 'उल्टाऊ' },
  resize: { en: 'Drag to resize', ne: 'तानेर ठूलो-सानो बनाऊ' },
  reach: { en: 'Drag to another to connect', ne: 'जोड्न अर्कोमा तान' },
  start: { en: 'Say what it is about, or double-tap to add a bubble. Try one of these:', ne: 'केबारे हो भन, वा दुई पटक छोएर बबल थप। यी हेर:' },
  close: { en: 'OK', ne: 'ठीक छ' },
  mind: { en: 'Mind map', ne: 'माइन्ड म्याप' },
  flow: { en: 'Flowchart', ne: 'फ्लोचार्ट' },
  time: { en: 'Timeline', ne: 'टाइमलाइन' },
  groups: { en: 'Group by colour', ne: 'रङअनुसार मिलाऊ' },
  picture: { en: 'Save as a picture', ne: 'फोटो बनाऊ' },
  list: { en: 'Save as a list', ne: 'सूची बनाऊ' },
  fresh: { en: 'New board', ne: 'नयाँ बोर्ड' },
  boards: { en: 'Your boards', ne: 'तिम्रा बोर्ड' },
  untitled: { en: 'Empty board', ne: 'खाली बोर्ड' },
  drop: { en: 'Delete this board', ne: 'यो बोर्ड मेटाऊ' },
  sure: { en: 'Press again to delete', ne: 'मेटाउन फेरि थिच' },
  says: { en: 'What this board says', ne: 'यो बोर्डले भन्ने कुरा' },
  how: { en: 'Things you can say', ne: 'भन्न सकिने कुरा' },
  unsaved: { en: 'This browser will not let Badda keep boards. Save it as a picture before you leave.', ne: 'यो ब्राउजरले बोर्ड राख्न दिँदैन। जानुअघि फोटो बनाएर राख।' },
  other_group: { en: 'Other', ne: 'अरू' },
  more: { en: '{count} more rows are not shown.', ne: 'अरू {count} लहर देखाइएको छैन।' },
} satisfies Record<string, Localized>;

/** Names for groups made by colour or by shape. */
export const GROUPS: Record<string, Localized> = {
  other: TEXT.other_group, plain: { en: 'Grey', ne: 'खैरो' }, sky: { en: 'Blue', ne: 'नीलो' }, sage: { en: 'Green', ne: 'हरियो' }, rose: { en: 'Red', ne: 'रातो' },
  bubble: { en: 'Bubbles', ne: 'बबल' }, card: { en: 'Notes', ne: 'नोट' }, step: { en: 'Steps', ne: 'चरण' }, choice: { en: 'Questions', ne: 'प्रश्न' }, picture: { en: 'Photos', ne: 'फोटो' },
};
export const MEANINGS: Record<Meaning, { name: Localized; /** Written on the pipe. */ label?: Localized; says: Localized }> = {
  with: { name: { en: 'goes with', ne: 'सँग सम्बन्धित' }, says: { en: '{a} goes with {b}', ne: '{a} र {b} सम्बन्धित छन्' } },
  has: { name: { en: 'has', ne: 'भित्र पर्छ' }, says: { en: '{a} has {b}', ne: '{a} मा {b} पर्छ' } },
  then: { name: { en: 'comes before', ne: 'पहिले हुन्छ' }, says: { en: '{a} comes before {b}', ne: '{a} पछि {b} हुन्छ' } },
  needs: { name: { en: 'needs', ne: 'लाई चाहिन्छ' }, label: { en: 'needs', ne: 'चाहिन्छ' }, says: { en: '{a} needs {b}', ne: '{a} लाई {b} चाहिन्छ' } },
  owns: { name: { en: 'looks after', ne: 'ले हेर्छ' }, label: { en: 'looks after', ne: 'हेर्छ' }, says: { en: '{a} looks after {b}', ne: '{a} ले {b} हेर्छ' } },
  gives: { name: { en: 'gives to', ne: 'लाई दिन्छ' }, label: { en: 'gives to', ne: 'दिन्छ' }, says: { en: '{a} gives to {b}', ne: '{a} ले {b} लाई दिन्छ' } },
};
/** Pressing one says it. */
export const STARTS: Localized[] = [
  { en: 'Mind map of a new house: land, design, permit, money', ne: 'नयाँ घरको माइन्ड म्याप: जग्गा, नक्सा, अनुमति, पैसा' },
  { en: 'Flowchart: survey → design → approved? → build', ne: 'फ्लोचार्ट: नापी → नक्सा → पास भयो? → निर्माण' },
];
export const SAY: Localized[] = [
  { en: 'add cement, sand under materials', ne: 'सामानमा सिमेन्ट, बालुवा थप' },
  { en: 'connect cement and sand', ne: 'सिमेन्ट र बालुवा जोड' },
  { en: 'plaster needs wiring', ne: 'प्लास्टरको लागि वायरिङ चाहिन्छ' },
  { en: 'engineer looks after foundation', ne: 'इन्जिनियरले जग हेर्छ' },
  { en: 'what does plaster need?', ne: 'प्लास्टरको लागि के के चाहिन्छ?' },
  { en: 'if wiring is late', ne: 'वायरिङ ढिलो भयो भने' },
  { en: 'what comes first?', ne: 'पहिला के गर्ने?' },
  { en: 'make it a flowchart', ne: 'फ्लोचार्टमा बदल' },
  { en: 'group by category', ne: 'विषय अनुसार मिलाऊ' },
  { en: 'make permit red', ne: 'अनुमति लाई रातो बनाऊ' },
  { en: 'make it a PDF', ne: 'पीडीएफ बनाऊ' },
];
