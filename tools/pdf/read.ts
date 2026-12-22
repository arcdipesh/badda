import { plainDigits, type CleanQuery, type Slots } from '@badda/core';

export type Task = 'photos' | 'join' | 'pick' | 'shrink' | 'images';

/** "jpg lai pdf" makes a PDF, "pdf lai jpg" takes one apart: what comes last is the target. */
export function readPdf({ tokens, raw }: CleanQuery): Slots {
  const has = (...words: string[]) => words.some((w) => tokens.includes(w));
  const last = (...words: string[]) => Math.max(...words.map((w) => tokens.lastIndexOf(w)));
  const photo = last('photo', 'jpg', 'png');
  let task: Task | undefined;
  if (has('merge')) task = 'join';
  else if (has('split', 'page')) task = 'pick';
  else if (photo >= 0) task = photo > tokens.lastIndexOf('pdf') && has('pdf') ? 'images' : 'photos';
  else if (has('compress')) task = 'shrink';
  // "page 2-4" or "2, 5 page": which ones, when they are said.
  const pages = task === 'pick' || task === 'images' ? /(?:pages?|पेज|पृष्ठ)\s*((?:\d+(?:\s*-\s*\d+)?)(?:\s*(?:,|ra|and|र)\s*\d+(?:\s*-\s*\d+)?)*)/i.exec(plainDigits(raw))?.[1]?.replace(/\s*(ra|and|र)\s*/g, ',').replace(/\s/g, '') : undefined;
  return { task, ...(pages && { pages }) };
}

/** "1-3, 5" becomes [1, 2, 3, 5]. Null when a page does not exist. */
export function readPages(text: string, count: number): number[] | null {
  const pages: number[] = [];
  for (const part of text.split(/[,\s]+/).filter(Boolean)) {
    const range = /^(\d+)(?:-(\d+))?$/.exec(part);
    const from = Number(range?.[1]), to = Number(range?.[2] ?? range?.[1]);
    if (!range || from < 1 || to > count || from > to) return null;
    for (let page = from; page <= to; page++) pages.push(page);
  }
  return pages.length ? pages : null;
}
