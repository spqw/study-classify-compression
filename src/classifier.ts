import * as zlib from 'zlib';
import * as fs from 'fs';
import * as path from 'path';

// Use fast gzip for compression similarity (much faster than brotli for classification)
const compressSync = (buf: Buffer): Buffer => {
  return zlib.deflateSync(buf, { level: 1 });
};

/**
 * Compression-based file classifier
 * 
 * Algorithm:
 * 1. Process files sequentially
 * 2. For each file, test compression with each existing group
 * 3. If compression ratio > threshold, add to group with smallest final size
 * 4. Otherwise, create a new group
 * 
 * Intuition: Files that compress well together share structural patterns
 */

export interface FileGroup {
  id: string;
  files: string[];
  combined: Buffer;
  size: number;
}

export interface ClassificationResult {
  groups: FileGroup[];
  metadata: {
    threshold: number;
    totalFiles: number;
    totalGroups: number;
    avgGroupSize: number;
    compressionStats: Record<string, {
      originalSize: number;
      compressedSize: number;
      ratio: number;
    }>;
  };
}

export class CompressionClassifier {
  private threshold: number;
  private groups: FileGroup[] = [];
  private fileCache: Map<string, Buffer> = new Map();
  private compressionStats: Record<string, {
    originalSize: number;
    compressedSize: number;
    ratio: number;
  }> = {};

  constructor(threshold: number = 0.75) {
    /**
     * threshold: Compression ratio threshold (0-1)
     * 0.75 means: if compressed_size / (size1 + size2) <= 0.75, add to group
     * Higher threshold = more grouping (less sensitive to differences)
     * Lower threshold = stricter grouping (more sensitive)
     */
    this.threshold = threshold;
  }

  /**
   * Load file into cache
   */
  private loadFile(filePath: string): Buffer {
    if (this.fileCache.has(filePath)) {
      return this.fileCache.get(filePath)!;
    }

    const content = fs.readFileSync(filePath);
    this.fileCache.set(filePath, content);
    return content;
  }

  /**
   * Calculate compression ratio when combining two buffers
   */
  private getCompressionRatio(
    buffer1: Buffer,
    buffer2: Buffer
  ): { ratio: number; compressedSize: number } {
    const combined = Buffer.concat([buffer1, buffer2]);
    const originalSize = combined.length;

    try {
      const compressed = compressSync(combined);
      const compressedSize = compressed.length;
      const ratio = compressedSize / originalSize;

      return { ratio, compressedSize };
    } catch (e) {
      // Fallback: if compression fails, return high ratio
      return { ratio: 1.0, compressedSize: originalSize };
    }
  }

  /**
   * Find best group to add file to
   */
  private findBestGroup(
    filePath: string,
    fileBuffer: Buffer
  ): { groupIndex: number; ratio: number } | null {
    let bestGroupIndex = -1;
    let bestRatio = Infinity;

    for (let i = 0; i < this.groups.length; i++) {
      const group = this.groups[i];
      const { ratio } = this.getCompressionRatio(group.combined, fileBuffer);

      // If compression ratio is good (low = good compression), and better than previous
      if (ratio <= this.threshold && ratio < bestRatio) {
        bestGroupIndex = i;
        bestRatio = ratio;
      }
    }

    return bestGroupIndex >= 0 ? { groupIndex: bestGroupIndex, ratio: bestRatio } : null;
  }

  /**
   * Add file to existing group
   */
  private addToGroup(
    groupIndex: number,
    filePath: string,
    fileBuffer: Buffer
  ): void {
    const group = this.groups[groupIndex];
    group.files.push(filePath);
    group.combined = Buffer.concat([group.combined, fileBuffer]);
    group.size = group.combined.length;
  }

  /**
   * Create new group for file
   */
  private createNewGroup(filePath: string, fileBuffer: Buffer): void {
    const groupId = `group-${this.groups.length}`;
    this.groups.push({
      id: groupId,
      files: [filePath],
      combined: fileBuffer,
      size: fileBuffer.length,
    });
  }

  /**
   * Classify single file
   */
  public classifyFile(filePath: string): void {
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    const fileBuffer = this.loadFile(filePath);
    const originalSize = fileBuffer.length;

    // Record compression stats
    try {
      const compressed = compressSync(fileBuffer);
      this.compressionStats[filePath] = {
        originalSize,
        compressedSize: compressed.length,
        ratio: compressed.length / originalSize,
      };
    } catch (e) {
      this.compressionStats[filePath] = {
        originalSize,
        compressedSize: originalSize,
        ratio: 1.0,
      };
    }

    // If no groups exist, create first group
    if (this.groups.length === 0) {
      this.createNewGroup(filePath, fileBuffer);
      return;
    }

    // Find best group to add file to
    const bestGroup = this.findBestGroup(filePath, fileBuffer);

    if (bestGroup) {
      // Add to existing group if compression ratio is good
      this.addToGroup(bestGroup.groupIndex, filePath, fileBuffer);
    } else {
      // Create new group if no good match
      this.createNewGroup(filePath, fileBuffer);
    }
  }

  /**
   * Classify multiple files
   */
  public classifyFiles(filePaths: string[]): ClassificationResult {
    // Reset state
    this.groups = [];
    this.fileCache.clear();
    this.compressionStats = {};

    // Process files sequentially
    for (const filePath of filePaths) {
      this.classifyFile(filePath);
    }

    return this.getResult();
  }

  /**
   * Get classification result
   */
  public getResult(): ClassificationResult {
    const totalSize = this.groups.reduce((sum, g) => sum + g.size, 0);
    const avgGroupSize =
      this.groups.length > 0 ? totalSize / this.groups.length : 0;

    return {
      groups: this.groups,
      metadata: {
        threshold: this.threshold,
        totalFiles: this.fileCache.size,
        totalGroups: this.groups.length,
        avgGroupSize,
        compressionStats: this.compressionStats,
      },
    };
  }

  /**
   * Pretty print results
   */
  public printResults(result: ClassificationResult): void {
    console.log('\n' + '='.repeat(80));
    console.log('COMPRESSION-BASED FILE CLASSIFICATION RESULTS');
    console.log('='.repeat(80) + '\n');

    console.log(`Threshold: ${result.metadata.threshold}`);
    console.log(`Total Files: ${result.metadata.totalFiles}`);
    console.log(`Total Groups: ${result.metadata.totalGroups}`);
    console.log(`Avg Group Size: ${(result.metadata.avgGroupSize / 1024).toFixed(2)} KB\n`);

    result.groups.forEach((group, idx) => {
      console.log(`\n📦 ${group.id} (${group.files.length} files, ${(group.size / 1024).toFixed(2)} KB)`);
      console.log('-'.repeat(40));
      group.files.forEach((file) => {
        const stat = result.metadata.compressionStats[file];
        console.log(
          `  • ${path.basename(file)} (${(stat.originalSize / 1024).toFixed(2)} KB, ` +
          `compress: ${(stat.ratio * 100).toFixed(1)}%)`
        );
      });
    });

    console.log('\n' + '='.repeat(80) + '\n');
  }

  /**
   * Export results as JSON
   */
  public toJSON(): any {
    const result = this.getResult();
    return {
      metadata: result.metadata,
      groups: result.groups.map((g) => ({
        id: g.id,
        files: g.files,
        size: g.size,
      })),
    };
  }
}
