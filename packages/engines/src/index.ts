import type { EngineAdapter, EngineInfo, EngineSlot } from '@badda/core';
import { INFO } from './info';
import { u2netpCutout } from './cutout/u2netp';
import { libheifOpener } from './heic/libheif';
import { canvasCodec } from './image-codec/canvas';
import { jsquashCodec } from './image-codec/jsquash';
import { rulesIntent } from './intent/rules';
import { tesseractOcr } from './ocr/tesseract';
import { pdfLibEdit } from './pdf-edit/pdf-lib';
import { pdfjsRender } from './pdf-render/pdfjs';
import { jsqrReader } from './qr/jsqr';
import { preetiFont } from './legacy-font/preeti';

/** An engine whose code is fetched the first time it is asked for. The first page stays small, whatever is added here. */
const later = <S extends EngineSlot>(slot: S, info: EngineInfo, fetch: () => Promise<EngineAdapter<S>>): EngineAdapter<S> => ({ slot, info, supports: () => true, load: async () => (await fetch()).load() });
const stepsAlgebra = later('algebra', INFO.stepsAlgebra, async () => (await import('./algebra/engine')).stepsAlgebra);
const exactMatrix = later('matrix', INFO.exactMatrix, async () => (await import('./matrix/engine')).exactMatrix);
const classicStats = later('stats', INFO.classicStats, async () => (await import('./stats/engine')).classicStats);
const paperCatalogues = later('papers', INFO.paperCatalogues, async () => (await import('./papers/engine')).paperCatalogues);
const wordListTranslit = later('translit', INFO.wordListTranslit, async () => (await import('./translit/engine')).wordListTranslit);
const lineScanEdges = later('scan-edges', INFO.lineScanEdges, async () => (await import('./scan-edges/lines')).lineScanEdges);
const alphaBeta = later('game-ai', INFO.alphaBeta, async () => (await import('./game-ai/alpha-beta')).alphaBeta);
const sampling = later('card-ai', INFO.sampling, async () => (await import('./card-ai/sampling')).sampling);
const exactArithmetic = later('arithmetic', INFO.exactArithmetic, async () => (await import('./arithmetic/exact')).exactArithmetic);

/** Every adapter in the app. Add yours here; engines.config.ts decides which one runs. */
export const adapters = [
  rulesIntent, jsquashCodec, canvasCodec, exactArithmetic, stepsAlgebra, exactMatrix, classicStats, paperCatalogues, wordListTranslit, preetiFont, tesseractOcr, u2netpCutout, lineScanEdges, libheifOpener, jsqrReader, pdfLibEdit, pdfjsRender, alphaBeta, sampling,
] as unknown as EngineAdapter[];
export { engineConfig } from './engines.config';
