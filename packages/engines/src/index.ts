import type { EngineAdapter } from '@badda/core';
import { stepsAlgebra } from './algebra/engine';
import { exactMatrix } from './matrix/engine';
import { classicStats } from './stats/engine';
import { paperCatalogues } from './papers/engine';
import { exactArithmetic } from './arithmetic/exact';
import { u2netpCutout } from './cutout/u2netp';
import { sampling } from './card-ai/sampling';
import { alphaBeta } from './game-ai/alpha-beta';
import { libheifOpener } from './heic/libheif';
import { canvasCodec } from './image-codec/canvas';
import { jsquashCodec } from './image-codec/jsquash';
import { rulesIntent } from './intent/rules';
import { tesseractOcr } from './ocr/tesseract';
import { pdfLibEdit } from './pdf-edit/pdf-lib';
import { pdfjsRender } from './pdf-render/pdfjs';
import { jsqrReader } from './qr/jsqr';
import { lineScanEdges } from './scan-edges/lines';
import { preetiFont } from './legacy-font/preeti';
import { wordListTranslit } from './translit/engine';

/** Every adapter in the app. Add yours here; engines.config.ts decides which one runs. */
export const adapters = [
  rulesIntent, jsquashCodec, canvasCodec, exactArithmetic, stepsAlgebra, exactMatrix, classicStats, paperCatalogues, wordListTranslit, preetiFont, tesseractOcr, u2netpCutout, lineScanEdges, libheifOpener, jsqrReader, pdfLibEdit, pdfjsRender, alphaBeta, sampling,
] as unknown as EngineAdapter[];
export { engineConfig } from './engines.config';
