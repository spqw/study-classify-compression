import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { CompressionClassifier } from '../classifier';

/**
 * Create temporary test files for demonstration
 */

interface TestFile {
  name: string;
  content: string;
}

const TEST_FILES: TestFile[] = [
  // Python files (similar structure)
  {
    name: 'utils.py',
    content: `
import os
import sys
from typing import List

def process_data(items: List[str]) -> List[str]:
    return [item.upper() for item in items]

def validate_input(value: str) -> bool:
    if not value:
        return False
    return len(value) > 0

if __name__ == '__main__':
    data = ['hello', 'world']
    result = process_data(data)
    print(result)
    `,
  },
  {
    name: 'helpers.py',
    content: `
import os
import sys
from typing import Dict

def transform_data(items: Dict[str, str]) -> Dict[str, str]:
    return {k: v.upper() for k, v in items.items()}

def check_validity(value: str) -> bool:
    if not value:
        return False
    return len(value) > 0

if __name__ == '__main__':
    data = {'key': 'value'}
    result = transform_data(data)
    print(result)
    `,
  },

  // TypeScript files (similar structure)
  {
    name: 'math.ts',
    content: `
export function add(a: number, b: number): number {
  return a + b;
}

export function multiply(a: number, b: number): number {
  return a * b;
}

export interface Calculator {
  add(a: number, b: number): number;
  multiply(a: number, b: number): number;
}
    `,
  },
  {
    name: 'strings.ts',
    content: `
export function concat(a: string, b: string): string {
  return a + b;
}

export function repeat(s: string, n: number): string {
  return s.repeat(n);
}

export interface StringOps {
  concat(a: string, b: string): string;
  repeat(s: string, n: number): string;
}
    `,
  },

  // JSON files (different structure)
  {
    name: 'config.json',
    content: JSON.stringify(
      {
        version: '1.0.0',
        name: 'my-app',
        dependencies: {
          react: '^18.0.0',
          lodash: '^4.17.21',
        },
        devDependencies: {
          typescript: '^5.0.0',
          webpack: '^5.0.0',
        },
      },
      null,
      2
    ),
  },
  {
    name: 'settings.json',
    content: JSON.stringify(
      {
        theme: 'dark',
        language: 'en',
        debug: true,
        timeout: 5000,
      },
      null,
      2
    ),
  },

  // Markdown (unique structure)
  {
    name: 'README.md',
    content: `
# My Project

This is a sample project demonstrating file classification.

## Features

- Fast compression-based classification
- Groups similar files together
- Uses ZSTD for efficient compression

## Usage

\`\`\`bash
npm run classify
\`\`\`

## License

MIT
    `,
  },
];

async function runExample() {
  // Create temp directory
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'classify-'));
  console.log(`\n📂 Created temp directory: ${tmpDir}\n`);

  // Write test files
  const filePaths: string[] = [];
  for (const file of TEST_FILES) {
    const filePath = path.join(tmpDir, file.name);
    fs.writeFileSync(filePath, file.content);
    filePaths.push(filePath);
    console.log(`✓ Created ${file.name}`);
  }

  // Run classifier with different thresholds
  for (const threshold of [0.70, 0.75, 0.85]) {
    console.log(
      `\n${'='.repeat(80)}\nTesting with threshold: ${threshold}\n`
    );

    const classifier = new CompressionClassifier(threshold);
    const result = classifier.classifyFiles(filePaths);

    classifier.printResults(result);

    // Show insights
    console.log('📊 Insights:');
    console.log(
      `  • Python files grouped: ${
        result.groups
          .filter((g) => g.files.some((f) => f.endsWith('.py')))
          .some((g) => g.files.length > 1)
          ? 'YES ✓'
          : 'NO ✗'
      }`
    );
    console.log(
      `  • TypeScript files grouped: ${
        result.groups
          .filter((g) => g.files.some((f) => f.endsWith('.ts')))
          .some((g) => g.files.length > 1)
          ? 'YES ✓'
          : 'NO ✗'
      }`
    );
    console.log(
      `  • JSON/Markdown separate: ${
        result.groups.filter((g) => g.files.length === 1).length >= 2
          ? 'YES ✓'
          : 'MAYBE'
      }`
    );
  }

  // Cleanup
  fs.rmSync(tmpDir, { recursive: true });
  console.log(`\n✓ Cleaned up temp directory\n`);
}

if (require.main === module) {
  runExample().catch(console.error);
}
