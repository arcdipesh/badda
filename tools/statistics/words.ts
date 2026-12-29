import type { Distribution, Lang, Localized, StatsAnswer } from '@badda/core';
import type { Task } from './read';

export const TASKS: Record<Task, Localized> = {
  summary: { en: 'Describe one column', ne: 'एउटा महलको सार' },
  compare: { en: 'Compare groups', ne: 'समूह तुलना गर' },
  paired: { en: 'Before and after', ne: 'पहिले र पछि' },
  twoway: { en: 'Two groupings at once', ne: 'दुई वर्गीकरण सँगै' },
  repeated: { en: 'Same rows, three columns or more', ne: 'उही लहर, तीन वा बढी महल' },
  yesno: { en: 'What goes with a yes', ne: 'कुन कुरा “हो” सँग जोडिन्छ' },
  relation: { en: 'How columns move together', ne: 'महलहरूको सम्बन्ध' },
  counts: { en: 'Compare counts (χ²)', ne: 'गन्ती तुलना गर (χ²)' },
  survey: { en: 'Survey questions (α and RII)', ne: 'सर्वेका प्रश्न (α र RII)' },
  chance: { en: 'Probability', ne: 'सम्भावना' },
  sample: { en: 'How many to survey', ne: 'कति जनालाई सोध्ने' },
};
export const TEXT = {
  task: { en: 'What to find out', ne: 'के पत्ता लगाउने' },
  data: { en: 'Your data', ne: 'तिम्रो डाटा' },
  paste: { en: 'Paste cells from Excel or Google Sheets, or type numbers with spaces between them.', ne: 'Excel वा Google Sheets बाट कपी गरेर राख, वा बीचमा खाली ठाउँ राखेर संख्या लेख।' },
  open: { en: 'Open an Excel or CSV file', ne: 'Excel वा CSV फाइल खोल' },
  example: { en: 'Use example data', ne: 'नमुना डाटा चलाऊ' },
  made: { en: 'This is a made-up site survey, only for trying things out.', ne: 'यो बनावटी सर्वे हो, चलाएर हेर्न मात्र।' },
  locked: { en: 'That is an old Excel file (.xls), or it has a password. In Excel, save it as .xlsx without a password.', ne: 'यो पुरानो Excel (.xls) फाइल हो, वा पासवर्ड लगाइएको छ। Excel मा खोलेर पासवर्डबिना .xlsx मा सेभ गर।' },
  sheet: { en: 'Sheet', ne: 'सिट' },
  unread: { en: 'Badda could not find a table in that.', ne: 'यसमा तालिका भेटिएन।' },
  header: { en: 'The first row has names', ne: 'पहिलो लहरमा नाम छन्' },
  size: { en: '{r} rows, {c} columns', ne: '{r} लहर, {c} महल' },
  odd: { en: '{n} cells in “{c}” are not numbers and are left out.', ne: '“{c}” का {n} सेल संख्या होइनन्, त्यसैले छोडियो।' },
  clear: { en: 'Clear', ne: 'हटाऊ' },
  private: { en: 'Your data stays on this device.', ne: 'डाटा यही डिभाइसमा रहन्छ।' },
  column: { en: 'Column', ne: 'महल' },
  value: { en: 'Numbers to compare', ne: 'तुलना गर्ने संख्या' },
  groups: { en: 'Grouped by', ne: 'समूह छुट्याउने' },
  each: { en: 'Each number column is a group', ne: 'हरेक संख्याको महल एउटा समूह' },
  first: { en: 'First', ne: 'पहिलो' },
  second: { en: 'Second', ne: 'दोस्रो' },
  method: { en: 'Compare by', ne: 'कसरी तुलना' },
  average: { en: 'Averages', ne: 'औसत' },
  rank: { en: 'Ranks (uneven data, ratings)', ne: 'क्रम (असमान डाटा, रेटिङ)' },
  andBy: { en: 'And by', ne: 'र यसअनुसार पनि' },
  times: { en: 'Columns to compare', ne: 'तुलना गर्ने महल' },
  answer: { en: 'Yes-or-no column', ne: 'हो वा होइन भएको महल' },
  yes: { en: 'Which answer counts as yes', ne: 'कुन उत्तरलाई हो मान्ने' },
  effect: { en: 'Averages of {y}', ne: '{y} को औसत' },
  left: { en: 'Left over', ne: 'बाँकी' },
  needTwoGroups: { en: 'numbers and two columns that name groups', ne: 'संख्या र समूहको नाम भएका दुई महल' },
  needThree: { en: 'three columns of numbers', ne: 'संख्याका तीन महल' },
  needYes: { en: 'a column with exactly two answers, and a column of numbers', ne: 'ठ्याक्कै दुई थरी उत्तर भएको महल र संख्याको महल' },
  explain: { en: 'Explain', ne: 'यो किन घटबढ हुन्छ' },
  using: { en: 'Using', ne: 'यसको आधारमा' },
  rows: { en: 'Rows', ne: 'लहर' },
  columns: { en: 'Columns', ne: 'महल' },
  alone: { en: 'Nothing: are all answers equally common?', ne: 'केही छैन: सबै उत्तर बराबर छन्?' },
  questions: { en: 'Questions', ne: 'प्रश्नहरू' },
  top: { en: 'Highest score on the scale', ne: 'स्केलको सबैभन्दा ठूलो अंक' },
  level: { en: 'Confidence', ne: 'विश्वास स्तर' },
  need: { en: 'This needs data with {what}.', ne: 'यसलाई {what} भएको डाटा चाहिन्छ।' },
  needNumber: { en: 'a column of numbers', ne: 'संख्याको महल' },
  needTwo: { en: 'two columns of numbers', ne: 'संख्याका दुई महल' },
  needGroups: { en: 'numbers and a column that names the groups, or two columns of numbers', ne: 'संख्या र समूहको नाम भएको महल, वा संख्याका दुई महल' },
  needAnswers: { en: 'a column of answers that repeat', ne: 'दोहोरिने उत्तरको महल' },
  checks: { en: 'Does the data suit this test?', ne: 'डाटा यो परीक्षणलाई मिल्छ?' },
  copy: { en: 'Copy for a report', ne: 'रिपोर्टका लागि कपी गर' },
  copied: { en: 'Copied', ne: 'कपी भयो' },
  engine: { en: 'Engine', ne: 'इन्जिन' },
  pairs: { en: 'Which ones differ', ne: 'कुन कुन फरक छन्' },
  pairsNote: { en: 'p is corrected for looking at many pairs (Holm).', ne: 'धेरै जोडी हेरेकाले p सच्याइएको छ (Holm)।' },
  expected: { en: 'Counts, with what chance alone would give in brackets', ne: 'गन्ती, र कोष्ठकमा संयोगले मात्र आउने संख्या' },
  spread: { en: 'How the values spread', ne: 'मानहरू कसरी फैलिएका छन्' },
  by: { en: '{y} by {x}', ne: '{x} अनुसार {y}' },
  dot: { en: 'each value', ne: 'हरेक मान' },
  mean: { en: 'average and its {l}% range', ne: 'औसत र {l}% दायरा' },
  dist: { en: 'Shape', ne: 'वितरण' },
  find: { en: 'Find', ne: 'के निकाल्ने' },
  below: { en: 'Chance of this or less', ne: 'यति वा कम हुने सम्भावना' },
  above: { en: 'Chance of this or more', ne: 'यति वा बढी हुने सम्भावना' },
  between: { en: 'Chance between two values', ne: 'दुई मानबीचको सम्भावना' },
  inverse: { en: 'Value for a chance', ne: 'सम्भावनाबाट मान' },
  at: { en: 'Value', ne: 'मान' },
  to: { en: 'Up to', ne: 'यहाँसम्म' },
  prob: { en: 'Chance below it (0 to 1)', ne: 'त्योभन्दा कमको सम्भावना (0 देखि 1)' },
  population: { en: 'People in all (empty if very many)', ne: 'जम्मा मानिस (धेरै भए खाली)' },
  margin: { en: 'Allowed error in %', ne: 'मिल्ने त्रुटि %' },
  share: { en: 'Expected share in % (50 is safest)', ne: 'अनुमानित अंश % (50 सुरक्षित)' },
  line: { en: 'Best line', ne: 'सबैभन्दा मिल्ने रेखा' },
  constant: { en: 'Start (constant)', ne: 'सुरु (अचर)' },
} satisfies Record<string, Localized>;

export const DISTS: Record<Distribution, { name: Localized; params: [Localized, string][] }> = {
  normal: { name: { en: 'Normal (z)', ne: 'नर्मल (z)' }, params: [[{ en: 'Average', ne: 'औसत' }, '0'], [{ en: 'Standard deviation', ne: 'मानक विचलन' }, '1']] },
  t: { name: { en: 'Student t', ne: 'Student t' }, params: [[{ en: 'Degrees of freedom', ne: 'डिग्री अफ फ्रिडम' }, '10']] },
  chi2: { name: { en: 'Chi-square (χ²)', ne: 'काइ-वर्ग (χ²)' }, params: [[{ en: 'Degrees of freedom', ne: 'डिग्री अफ फ्रिडम' }, '3']] },
  f: { name: { en: 'F', ne: 'F' }, params: [[{ en: 'Top degrees of freedom', ne: 'माथिको डिग्री अफ फ्रिडम' }, '3'], [{ en: 'Bottom degrees of freedom', ne: 'तलको डिग्री अफ फ्रिडम' }, '20']] },
  binomial: { name: { en: 'Binomial (yes or no)', ne: 'बाइनोमियल (हो कि होइन)' }, params: [[{ en: 'Tries', ne: 'प्रयास' }, '10'], [{ en: 'Chance each time', ne: 'हरेक पटकको सम्भावना' }, '0.5']] },
  poisson: { name: { en: 'Poisson (how many)', ne: 'पोइसन (कति पटक)' }, params: [[{ en: 'Average count', ne: 'औसत गन्ती' }, '4']] },
};

export const PROBLEMS: Record<Extract<StatsAnswer, { ok: false }>['reason'], Localized> = {
  'too-few': { en: 'There are too few values for this.', ne: 'यसका लागि डाटा थोरै भयो।' },
  'no-spread': { en: 'All the values are the same, so there is nothing to test.', ne: 'सबै मान एउटै छन्, त्यसैले परीक्षण गर्ने कुरा छैन।' },
  'bad-input': { en: "Those numbers don't fit. Check the boxes above.", ne: 'यी संख्या मिलेनन्। माथिका बाकस जाँच।' },
  'empty-cell': { en: 'Some pairs of groups have no values at all, so the two groupings cannot be compared together.', ne: 'समूहका केही जोडीमा डाटा नै छैन, त्यसैले दुई वर्गीकरण सँगै तुलना गर्न मिल्दैन।' },
  separates: { en: 'A chosen column splits yes from no without a single mistake, so its strength has no limit and no number. Use fewer columns or more people.', ne: 'छानिएको महलले हो र होइनलाई पूरै छुट्याउँछ, त्यसैले बलको अंक निस्कँदैन। महल घटाऊ वा डाटा थप।' },
  'columns-repeat': { en: 'Two of the chosen columns say the same thing. Leave one out.', ne: 'छानिएका दुई महलले एउटै कुरा भन्छन्। एउटा हटाऊ।' },
};

/** Short names for the numbers in a result. */
export const LABELS: Record<string, Localized> = {
  n: { en: 'Values (n)', ne: 'संख्या (n)' }, sum: { en: 'Total', ne: 'जम्मा' }, mean: { en: 'Average (mean)', ne: 'औसत' }, median: { en: 'Middle (median)', ne: 'मध्यिका' }, mode: { en: 'Most common (mode)', ne: 'धेरै आउने (mode)' },
  sd: { en: 'Standard deviation', ne: 'मानक विचलन' }, variance: { en: 'Variance', ne: 'भेरियन्स' }, se: { en: 'Standard error', ne: 'मानक त्रुटि' }, cv: { en: 'Spread ÷ average (CV)', ne: 'विचलन ÷ औसत (CV)' },
  min: { en: 'Smallest', ne: 'सानो' }, max: { en: 'Largest', ne: 'ठूलो' }, q1: { en: 'Lower quarter (Q1)', ne: 'पहिलो चौथाइ (Q1)' }, q3: { en: 'Upper quarter (Q3)', ne: 'तेस्रो चौथाइ (Q3)' }, skew: { en: 'Skewness', ne: 'स्क्युनेस' }, kurtosis: { en: 'Kurtosis (excess)', ne: 'कुर्टोसिस' },
  range: { en: '{l}% range for the average', ne: 'औसतको {l}% दायरा' }, rangeDiff: { en: '{l}% range for the difference', ne: 'फरकको {l}% दायरा' }, rangeR: { en: '{l}% range for r', ne: 'r को {l}% दायरा' },
  t: { en: 't', ne: 't' }, f: { en: 'F', ne: 'F' }, df: { en: 'Degrees of freedom', ne: 'डिग्री अफ फ्रिडम' }, p: { en: 'p', ne: 'p' }, diff: { en: 'Difference', ne: 'फरक' }, d: { en: "Size of the difference (Cohen's d)", ne: 'फरकको आकार (Cohen d)' }, eta2: { en: 'Share explained by group (η²)', ne: 'समूहले बुझाउने अंश (η²)' },
  u: { en: 'U', ne: 'U' }, w: { en: 'W', ne: 'W' }, h: { en: 'H', ne: 'H' }, effect: { en: 'Size of the difference', ne: 'फरकको आकार' }, chi2: { en: 'χ²', ne: 'χ²' }, v: { en: "Strength (Cramér's V)", ne: "बल (Cramér's V)" }, fisher: { en: "p by Fisher's exact test", ne: 'Fisher को p' },
  r: { en: 'Correlation (r)', ne: 'सहसम्बन्ध (r)' }, rho: { en: 'By rank (Spearman ρ)', ne: 'क्रमअनुसार (Spearman ρ)' }, rhoP: { en: 'p for ρ', ne: 'ρ को p' }, r2: { en: 'Explained (R²)', ne: 'बुझाएको अंश (R²)' }, adjusted: { en: 'Adjusted R²', ne: 'सच्याइएको R²' }, see: { en: 'Usual miss of the line', ne: 'रेखाको सामान्य त्रुटि' },
  epsilon: { en: 'Unequal-change correction (ε)', ne: 'असमान फरकको सच्याइ (ε)' }, friedman: { en: 'Friedman χ²', ne: 'Friedman χ²' }, kendall: { en: "Agreement (Kendall's W)", ne: "मेल (Kendall's W)" }, eta: { en: 'Size of the difference (partial η²)', ne: 'फरकको आकार (partial η²)' },
  yes: { en: 'Yes', ne: 'हो' }, right: { en: 'Placed right', ne: 'ठीक ठाउँमा' }, nagelkerke: { en: 'Explained (Nagelkerke R²)', ne: 'बुझाएको (Nagelkerke R²)' },
  alpha: { en: "Cronbach's α", ne: "Cronbach's α" }, k: { en: 'Questions', ne: 'प्रश्न' }, z: { en: 'z', ne: 'z' }, yamane: { en: "By Yamane's formula", ne: 'Yamane को सूत्रबाट' }, many: { en: 'If the population were endless (Cochran)', ne: 'जनसंख्या अनन्त भए (Cochran)' },
};

/** The same, short enough for the top of a table. */
export const HEADS = { mean: { en: 'Mean', ne: 'औसत' }, sd: { en: 'SD', ne: 'SD' }, median: { en: 'Median', ne: 'मध्यिका' }, se: { en: 'SE', ne: 'SE' } } satisfies Record<string, Localized>;

export const CHECKS: Record<string, { good: Localized; bad: Localized }> = {
  normal: { good: { en: '{c}: close enough to a bell shape', ne: '{c}: घण्टी आकार नजिकै छ' }, bad: { en: '{c}: not bell-shaped. With few values, compare by ranks.', ne: '{c}: घण्टी आकार छैन। डाटा थोरै भए क्रमबाट तुलना गर।' } },
  'normal-differences': { good: { en: 'The changes are close enough to a bell shape', ne: 'फरकहरू घण्टी आकार नजिकै छन्' }, bad: { en: 'The changes are not bell-shaped. With few values, compare by ranks.', ne: 'फरकहरू घण्टी आकारका छैनन्। डाटा थोरै भए क्रमबाट तुलना गर।' } },
  'equal-spread': { good: { en: 'The groups spread about equally', ne: 'समूहहरूको फैलावट बराबरजस्तै छ' }, bad: { en: 'The groups spread very differently, so trust the pairs below more than F.', ne: 'समूहको फैलावट धेरै फरक छ, त्यसैले F भन्दा तलका जोडी पत्याऊ।' } },
  'enough-expected': { good: { en: 'Enough answers in each box', ne: 'हरेक कोठामा पुग्दो उत्तर छ' }, bad: { en: 'Some boxes expect fewer than 5, so p is rough. Join small groups, or use Fisher if it is shown.', ne: 'केही कोठामा ५ भन्दा कम आउँछ, त्यसैले p अनुमानित हो। साना समूह जोड, वा Fisher भए त्यही लेऊ।' } },
  'normal-errors': { good: { en: 'The misses are close enough to a bell shape', ne: 'त्रुटिहरू घण्टी आकार नजिकै छन्' }, bad: { en: 'The misses are not bell-shaped, so take p and the ranges with care.', ne: 'त्रुटिहरू घण्टी आकारका छैनन्, p र दायरा होसियारीले हेर।' } },
  'even-errors': { good: { en: 'The misses are even along the line', ne: 'त्रुटि सबैतिर उस्तै छ' }, bad: { en: 'The misses grow or shrink along the line, so take p and the ranges with care.', ne: 'त्रुटि कतै ठूलो कतै सानो छ, p र दायरा होसियारीले हेर।' } },
  'enough-events': { good: { en: 'Enough of both answers for this many columns', ne: 'यति महलका लागि दुवै उत्तर पुग्दो छन्' }, bad: { en: 'Fewer than 10 of the rarer answer for each column, so take these numbers with care.', ne: 'कम आएको उत्तर हरेक महलका लागि १० भन्दा थोरै छ, त्यसैले यी संख्या होसियारीले लेऊ।' } },
  'columns-overlap': { good: { en: 'The chosen columns do not repeat each other', ne: 'छानिएका महल एकअर्कासँग दोहोरिँदैनन्' }, bad: { en: 'Some chosen columns say nearly the same thing (VIF over 10), so their own numbers are shaky.', ne: 'केही महलले झण्डै एउटै कुरा भन्छन् (VIF १० माथि), त्यसैले तिनका संख्या अस्थिर छन्।' } },
};

const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (all, k: string) => values[k] ?? all);
export const say = (text: Localized, lang: Lang, values: Record<string, string> = {}) => fill(text[lang], values);

/** What the result means, in one or two sentences. Never "there is no difference": only that this data does not show one. */
export const FINDINGS = {
  summary: { en: 'The average is {mean}, and the middle value is {median}.', ne: 'औसत {mean} र मध्यिका {median} छ।' },
  differ: { en: '{a} is higher than {b} by {d} on average, and chance alone would rarely do that (p {p}).', ne: 'औसतमा {a}, {b} भन्दा {d} ले बढी छ, र संयोगले मात्र यस्तो विरलै हुन्छ (p {p})।' },
  same: { en: 'This data does not show a real difference between {a} and {b} (p {p}).', ne: 'यो डाटाले {a} र {b} बीच साँचो फरक देखाउँदैन (p {p})।' },
  rankDiffer: { en: '{a} tends to be higher than {b}, and chance alone would rarely do that (p {p}).', ne: '{a} प्रायः {b} भन्दा माथि छ, र संयोगले मात्र यस्तो विरलै हुन्छ (p {p})।' },
  anyDiffer: { en: 'At least one group differs from the others (p {p}). The pairs below show which.', ne: 'कम्तीमा एउटा समूह फरक छ (p {p})। कुन हो, तल हेर।' },
  noneDiffer: { en: 'This data does not show a real difference between the groups (p {p}).', ne: 'यो डाटाले समूहबीच साँचो फरक देखाउँदैन (p {p})।' },
  related: { en: 'When {x} goes up by 1, {y} goes {way} by about {b}. It explains {r2}% of the ups and downs (p {p}).', ne: '{x} १ ले बढ्दा {y} करिब {b} ले {way}। यसले घटबढको {r2}% बुझाउँछ (p {p})।' },
  unrelated: { en: 'This data does not show a straight-line link between {x} and {y} (p {p}).', ne: 'यो डाटाले {x} र {y} बीच सीधा सम्बन्ध देखाउँदैन (p {p})।' },
  model: { en: 'Together these explain {r2}% of the ups and downs in {y} (p {p}).', ne: 'यी मिलेर {y} को घटबढको {r2}% बुझाउँछन् (p {p})।' },
  noModel: { en: 'Together these do not show a real link with {y} (p {p}).', ne: 'यी मिलेर पनि {y} सँग साँचो सम्बन्ध देखाउँदैनन् (p {p})।' },
  depends: { en: 'How {y} differs by {a} depends on {b} (p {p}). The lines below do not run side by side.', ne: '{a} अनुसार {y} कति फरक पर्छ भन्ने {b} मा भर पर्छ (p {p})। तलका रेखा समानान्तर छैनन्।' },
  bothDiffer: { en: '{y} differs by {a} (p {p}) and by {b} (p {q}). This data does not show one effect depending on the other.', ne: '{y} {a} अनुसार (p {p}) र {b} अनुसार (p {q}) फरक छ। एउटाको असर अर्कोमा भर परेको देखिँदैन।' },
  oneDiffers: { en: '{y} differs by {a} (p {p}). This data does not show a difference by {b} (p {q}).', ne: '{y} {a} अनुसार फरक छ (p {p})। {b} अनुसार फरक देखिँदैन (p {q})।' },
  neither: { en: 'This data does not show {y} differing by {a} (p {p}) or by {b} (p {q}).', ne: 'यो डाटाले {y} {a} अनुसार (p {p}) वा {b} अनुसार (p {q}) फरक देखाउँदैन।' },
  timesDiffer: { en: 'At least one column differs from the others (p {p}). The pairs below show which.', ne: 'कम्तीमा एउटा महल अरूभन्दा फरक छ (p {p})। कुन हो, तल हेर।' },
  timesSame: { en: 'This data does not show a real difference between the columns (p {p}).', ne: 'यो डाटाले महलहरूबीच साँचो फरक देखाउँदैन (p {p})।' },
  odds: { en: 'When {x} goes up by 1, the odds of “{yes}” in {y} are multiplied by {r} (p {p}).', ne: '{x} १ ले बढ्दा {y} मा “{yes}” हुने सम्भावना-अनुपात {r} गुणा हुन्छ (p {p})।' },
  tells: { en: 'Together these help tell “{yes}” in {y} from the rest (p {p}). They place {right}% of rows on the right side.', ne: 'यी मिलेर {y} मा “{yes}” कुन हो छुट्याउन सघाउँछन् (p {p})। {right}% लहर ठीक ठाउँमा पर्छन्।' },
  noTell: { en: 'This data does not show these going with “{yes}” in {y} (p {p}).', ne: 'यो डाटाले यी र {y} मा “{yes}” बीच सम्बन्ध देखाउँदैन (p {p})।' },
  linked: { en: 'The answers in {a} and {b} are linked (p {p}).', ne: '{a} र {b} का उत्तर एकअर्कासँग जोडिएका छन् (p {p})।' },
  notLinked: { en: 'This data does not show a link between {a} and {b} (p {p}).', ne: 'यो डाटाले {a} र {b} बीच सम्बन्ध देखाउँदैन (p {p})।' },
  uneven: { en: 'The answers in {a} are not equally common (p {p}).', ne: '{a} का उत्तर बराबर छैनन् (p {p})।' },
  even: { en: 'The answers in {a} could well be equally common (p {p}).', ne: '{a} का उत्तर बराबर हुन सक्छन् (p {p})।' },
  survey: { en: '“{a}” scores highest (RII {r}). The questions {how} (α = {alpha}).', ne: 'सबैभन्दा धेरै अंक “{a}” को छ (RII {r})। प्रश्नहरू {how} (α = {alpha})।' },
  surveyOne: { en: 'RII for “{a}” is {r}.', ne: '“{a}” को RII {r} छ।' },
  sample: { en: 'Ask at least {n} people.', ne: 'कम्तीमा {n} जनालाई सोध।' },
} satisfies Record<string, Localized>;
/** The usual words for α, after Nunnally and George & Mallery. */
export const ALPHA: [number, Localized][] = [
  [0.9, { en: 'agree with each other very well', ne: 'एकअर्कासँग धेरै राम्रोसँग मिल्छन्' }], [0.7, { en: 'agree with each other well enough', ne: 'एकअर्कासँग राम्रै मिल्छन्' }],
  [0.6, { en: 'agree with each other only loosely', ne: 'एकअर्कासँग अलिअलि मात्र मिल्छन्' }], [-Infinity, { en: 'do not agree well enough to add up', ne: 'जोड्न मिल्ने गरी मिल्दैनन्' }],
];
export const WAY = { up: { en: 'up', ne: 'बढ्छ' }, down: { en: 'down', ne: 'घट्छ' } } satisfies Record<string, Localized>;
