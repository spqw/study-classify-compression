/**
 * study-classify-compression
 * 
 * File classification using ZSTD compression similarity
 * 
 * @example
 * ```typescript
 * import { CompressionClassifier } from './classifier';
 * 
 * const classifier = new CompressionClassifier(0.75);
 * const result = classifier.classifyFiles(['file1.ts', 'file2.ts']);
 * classifier.printResults(result);
 * ```
 */

export { CompressionClassifier } from './classifier';
export type { ClassificationResult, FileGroup } from './classifier';
export { scanDirectory } from './classify-codebase';
