import * as fs from 'fs';
import * as path from 'path';
import { CompressionClassifier } from './classifier';

/**
 * Scan a codebase directory and classify files using compression
 */

interface ScanOptions {
  extensions?: string[]; // e.g., ['.ts', '.tsx', '.js']
  ignoreDirs?: string[];
  maxFileSize?: number; // bytes
}

const DEFAULT_OPTIONS: ScanOptions = {
  extensions: ['.ts', '.tsx', '.js', '.jsx', '.py', '.go', '.rs', '.java'],
  ignoreDirs: ['node_modules', '.git', 'dist', 'build', '.venv', '__pycache__'],
  maxFileSize: 1024 * 1024, // 1MB
};

function scanDirectory(dir: string, options: ScanOptions = {}): string[] {
  const mergedOptions = { ...DEFAULT_OPTIONS, ...options };
  const files: string[] = [];

  function walk(current: string): void {
    const entries = fs.readdirSync(current, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);

      if (entry.isDirectory()) {
        if (!mergedOptions.ignoreDirs!.includes(entry.name)) {
          walk(fullPath);
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (mergedOptions.extensions!.includes(ext)) {
          const stat = fs.statSync(fullPath);
          if (stat.size <= mergedOptions.maxFileSize!) {
            files.push(fullPath);
          }
        }
      }
    }
  }

  walk(dir);
  return files.sort();
}

async function main() {
  const args = process.argv.slice(2);
  const targetDir = args[0] || '.';
  const threshold = parseFloat(args[1]) || 0.75;

  console.log(`\n📂 Scanning directory: ${path.resolve(targetDir)}`);
  console.log(`🔍 Compression threshold: ${threshold}`);

  const files = scanDirectory(targetDir, {
    extensions: ['.ts', '.tsx', '.js', '.jsx', '.json', '.md', '.swift', '.kt'],
    maxFileSize: 500 * 1024, // 500KB max
  });

  if (files.length === 0) {
    console.log('❌ No source files found.');
    process.exit(1);
  }

  console.log(`✓ Found ${files.length} files\n`);

  // Classify files
  const classifier = new CompressionClassifier(threshold);
  const result = classifier.classifyFiles(files);

  // Print results
  classifier.printResults(result);

  // Save results to JSON
  const outputPath = path.join(targetDir, 'classification-results.json');
  fs.writeFileSync(outputPath, JSON.stringify(classifier.toJSON(), null, 2));
  console.log(`💾 Results saved to: ${outputPath}\n`);
}

if (require.main === module) {
  main().catch(console.error);
}

export { scanDirectory };
