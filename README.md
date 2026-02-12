# study-classify-compression

**File classification using ZSTD compression as a similarity metric.**

Inspired by: [Text Classification using ZSTD](https://maxhalford.github.io/blog/text-classification-zstd/)

## The Idea

Files that compress well *together* likely share structural patterns. By measuring compression efficiency when combining files, we can classify them into groups without any semantic analysis.

### Why This Works

- **ZSTD** is designed to exploit repeated patterns in data
- If files A + B compress together efficiently (low ratio), they probably have similar structure
- If files A + B don't compress well together (high ratio), they're structurally different
- This works across languages, file types, and content domains

### The Algorithm

```
Process each file sequentially:

FILE 1:
  → Create group-1: [file1]

FILE 2:
  → Test compression of: group-1 + file2
  → If ratio ≤ threshold (good compression):
      → Add file2 to group-1 ✓
  → Else:
      → Create group-2: [file2]

FILE 3:
  → Test compression of: group-1 + file3
  → Test compression of: group-2 + file3
  → If any ratio ≤ threshold:
      → Add to group with SMALLEST combined size (prefer dense groups)
  → Else:
      → Create group-3: [file3]

Continue for all files...
```

**Key insight:** We add each file to the group that would result in the smallest combined size, not just the first group above threshold. This creates dense, cohesive groups.

## Example

Given 6 files:

```
utils.py       (Python utilities)
helpers.py     (More Python utilities)
math.ts        (TypeScript math functions)
strings.ts     (TypeScript string functions)
config.json    (JSON configuration)
README.md      (Markdown documentation)
```

With threshold `0.75`:

```
📦 group-0 (2 files, 850 B)
  • utils.py
  • helpers.py

📦 group-1 (2 files, 720 B)
  • math.ts
  • strings.ts

📦 group-2 (1 file, 400 B)
  • config.json

📦 group-3 (1 file, 350 B)
  • README.md
```

The algorithm discovered that:
- Python files compress well together (similar syntax/imports)
- TypeScript files compress well together (similar typing patterns)
- JSON and Markdown are structurally different from everything else

## Installation

```bash
npm install
```

## Usage

### Command Line

```bash
# Classify files in current directory
npm run classify

# Classify files in specific directory
npm run classify /path/to/codebase

# With custom threshold
npm run classify /path/to/codebase 0.80
```

### Programmatic

```typescript
import { CompressionClassifier } from './src/classifier';

const classifier = new CompressionClassifier(threshold = 0.75);
const result = classifier.classifyFiles(['file1.ts', 'file2.ts', 'file3.py']);

console.log(result.groups);
// Output:
// [
//   { id: 'group-0', files: ['file1.ts', 'file2.ts'], size: 4096 },
//   { id: 'group-1', files: ['file3.py'], size: 2048 }
// ]
```

## Understanding the Threshold

The `threshold` parameter controls how strict grouping is:

```
threshold = 0.50  (very strict, low compression = very similar)
  → Few, large groups
  → Only identical-structure files group together

threshold = 0.75  (balanced)
  → Medium groups
  → Files with similar patterns group together

threshold = 0.95  (very loose, high compression = somewhat similar)
  → Many small groups
  → Almost everything groups together
```

**Recommendation:** Start with `0.75` and adjust based on results.

## How Compression Ratio Works

```
file1.ts = 1000 bytes
file2.ts = 1200 bytes
Combined = 2200 bytes (original)

zstd.compress(file1 + file2) = 1400 bytes (compressed)

ratio = 1400 / 2200 = 0.636

If threshold = 0.75:
  0.636 ≤ 0.75 → SIMILAR ✓ (add to group)
  
If threshold = 0.50:
  0.636 > 0.50 → DIFFERENT ✗ (create new group)
```

Low ratio = good compression = similar files  
High ratio = poor compression = different files

## Example Output

```
================================================================================
COMPRESSION-BASED FILE CLASSIFICATION RESULTS
================================================================================

Threshold: 0.75
Total Files: 6
Total Groups: 4
Avg Group Size: 2.88 KB

📦 group-0 (2 files, 0.85 KB)
----------------------------------------
  • utils.py (0.45 KB, compress: 65.3%)
  • helpers.py (0.40 KB, compress: 68.7%)

📦 group-1 (2 files, 0.72 KB)
----------------------------------------
  • math.ts (0.38 KB, compress: 72.4%)
  • strings.ts (0.34 KB, compress: 71.8%)

📦 group-2 (1 file, 0.40 KB)
----------------------------------------
  • config.json (0.40 KB, compress: 88.3%)

📦 group-3 (1 file, 0.35 KB)
----------------------------------------
  • README.md (0.35 KB, compress: 92.1%)

================================================================================
```

## Use Cases

1. **Codebase Analysis**
   - Identify architectural groups (domain modules, utilities, etc.)
   - Detect copy-paste code without semantic analysis
   - Find similar components

2. **Code Deduplication**
   - Group files to refactor together
   - Identify candidates for merging

3. **Large Codebases**
   - Unsupervised classification (no labels needed)
   - Fast and language-agnostic
   - Scales to thousands of files

4. **Learning**
   - Understanding code structure
   - Discovering hidden patterns
   - Compression as a similarity metric

## Limitations

- **No semantic understanding** — Groups by structure, not meaning
- **File order matters** — Sequential processing means first file affects grouping
- **Size sensitive** — Very large files might dominate compression
- **Threshold tuning** — Finding optimal threshold requires testing
- **Binary files** — Works best with text files

## Advanced Usage

### Custom File Extensions

```typescript
const classifier = new CompressionClassifier(0.75);
classifier.classifyFiles(files.filter(f => f.endsWith('.rs'))); // Rust only
```

### Analyzing Groups

```typescript
const result = classifier.getResult();

result.groups.forEach(group => {
  console.log(`Group ${group.id}:`);
  console.log(`  Files: ${group.files.length}`);
  console.log(`  Size: ${group.size} bytes`);
  
  // Calculate average compression ratio for files in group
  const avgRatio = group.files.reduce((sum, file) => {
    return sum + result.metadata.compressionStats[file].ratio;
  }, 0) / group.files.length;
  
  console.log(`  Avg compression: ${(avgRatio * 100).toFixed(1)}%`);
});
```

### Visualizing Results

```bash
npm run classify . 0.75 > classification.json

# Then use your favorite visualization tool:
# - D3.js (force-directed graph)
# - Cytoscape.js (graph visualization)
# - Mermaid (flowchart)
```

## Performance

- **Small codebase (< 100 files):** < 1 second
- **Medium codebase (100-1000 files):** 1-5 seconds
- **Large codebase (1000+ files):** 5-30 seconds

Bottleneck is ZSTD compression (which is fast). Use `--concurrency` flag if available.

## Testing

```bash
npm run test
```

Runs example classification on synthetic files with different thresholds to demonstrate the algorithm.

## References

- [Text Classification using ZSTD](https://maxhalford.github.io/blog/text-classification-zstd/) — Original inspiration
- [ZSTD Documentation](https://facebook.github.io/zstd/) — Compression format
- [Compression Distance](https://en.wikipedia.org/wiki/Compression_distance) — Theoretical background

## Future Ideas

- [ ] Parallel processing for large codebases
- [ ] Visualization of groups (graph output)
- [ ] Interactive threshold tuning
- [ ] Incremental classification (add new files without reclassifying)
- [ ] Hierarchical clustering (groups of groups)
- [ ] Custom distance metrics (not just compression ratio)
- [ ] Web UI for exploration

## License

MIT
