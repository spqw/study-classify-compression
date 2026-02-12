# Compression-Based Classification Algorithm

## Overview

Files are classified into groups based on how well they compress together. The algorithm is deterministic, unsupervised, and requires no prior knowledge of file types or content.

## Theoretical Foundation

### The Compression Distance Principle

Files that contain similar patterns will compress more efficiently when combined. This is because ZSTD can exploit:

- Similar variable names
- Similar function structures
- Similar import patterns
- Similar formatting/indentation
- Similar logic flow

### Why Not Semantic Analysis?

Traditional ML approaches (TF-IDF, embeddings, etc.) require:
- Language-specific parsing
- Training data / labeled examples
- Domain knowledge
- Complex models

Compression-based classification requires:
- Raw bytes only
- No training
- Works across all file types
- Single numeric parameter (threshold)

## Algorithm Details

### Step 1: Initialize

```
groups = []
files = [file1, file2, file3, ...]
threshold = 0.75
```

### Step 2: Process First File

```
file = file1
groups = [
  {
    id: 'group-0',
    files: [file1],
    combined: <bytes of file1>,
    size: <size of file1>
  }
]
```

### Step 3: For Each Subsequent File

```
file = file_n

// Test if file fits into existing groups
candidates = []
for group in groups:
    compressed = zstd.compress(group.combined + file)
    ratio = len(compressed) / len(group.combined + file)
    
    if ratio <= threshold:
        candidates.append({
            group_id: group.id,
            ratio: ratio,
            final_size: len(group.combined) + len(file)
        })

// Add to best group or create new
if candidates is not empty:
    best = candidates.with_smallest_final_size()
    group[best.group_id].files.append(file)
    group[best.group_id].combined += file
else:
    groups.append({
        id: f'group-{len(groups)}',
        files: [file],
        combined: <bytes of file>,
        size: <size of file>
    })
```

**Key decision:** We add to the group with the **smallest combined size**, not the first group above threshold. This creates dense, cohesive groups.

## Compression Ratio Analysis

### What the Ratio Means

```
ratio = compressed_size / original_size

ratio = 0.30  → Excellent compression (70% savings)
               → Files are very similar
               
ratio = 0.60  → Good compression (40% savings)
               → Files have similar patterns
               
ratio = 0.85  → Poor compression (15% savings)
               → Files are structurally different
               
ratio = 0.99  → Almost no compression (1% savings)
               → Files are very different or random
```

### How Threshold Affects Grouping

```
With 5 files and different thresholds:

threshold = 0.50 (strict)
  → Only files with ratio < 0.50 group
  → Result: 4-5 groups (most files alone)
  
threshold = 0.75 (balanced)
  → Files with ratio < 0.75 group
  → Result: 2-3 groups (natural clusters)
  
threshold = 0.95 (loose)
  → Files with ratio < 0.95 group
  → Result: 1-2 groups (everything together)
```

## Order Dependency

⚠️ Important: The algorithm is **order-dependent**.

```
Scenario A: [Python1, Python2, TypeScript1]
  Python1 → group-0
  Python2 → group-0 (good compression with Python1)
  TypeScript1 → group-1 (poor compression with group-0)
  Result: 2 groups

Scenario B: [TypeScript1, Python1, Python2]
  TypeScript1 → group-0
  Python1 → group-1 (poor compression with TypeScript1)
  Python2 → group-1 (good compression with Python1)
  Result: 2 groups (same outcome, but different order)
```

This is generally not a problem in practice because:
1. Files in codebases have natural coherence
2. Threshold is conservative
3. We choose based on final group size, not order

If deterministic order is critical, pre-sort files before classification.

## Complexity Analysis

### Time Complexity

```
O(n² * c)

where:
  n = number of files
  c = cost of ZSTD compression
  
For each file:
  - Test compression with each existing group: O(n)
  - Compression cost is O(size of combined files)
  
In practice: ~0.1-1.0 seconds per 100 files
```

### Space Complexity

```
O(n * s)

where:
  n = number of files
  s = average file size
  
Store all file contents in memory for fast compression
```

## Parameter Tuning

### Finding Optimal Threshold

1. Start with `threshold = 0.75`
2. Test your codebase and observe groups
3. If too many groups → increase threshold (0.80, 0.85)
4. If too few groups → decrease threshold (0.70, 0.65)

Example:

```bash
# Test with different thresholds
npm run classify . 0.65  # More grouping
npm run classify . 0.75  # Balanced
npm run classify . 0.85  # Less grouping

# Choose based on results
```

### What the Optimal Threshold Depends On

- **File size distribution:** Larger files → lower threshold
- **Language/type mix:** Single language → higher threshold works
- **Desired group size:** Prefer smaller groups? → lower threshold
- **Purpose:** Dedup? → lower threshold; Architecture? → higher threshold

## Handling Edge Cases

### Large Files

ZSTD handles large files well, but:
- Compression takes longer
- Memory usage increases
- Set `maxFileSize` limit (default: 500KB)

### Binary Files

Mixed text/binary can confuse the algorithm:
- ZSTD works on bytes, not text
- Filter to specific extensions: `.ts`, `.py`, `.js`

### Identical Files

If two files are byte-for-byte identical:
- ratio = 0.50 (perfect compression)
- They will always group together
- This is correct behavior

### Very Different Files

If all files are structurally different (mixed languages):
- All ratios will be > threshold
- Result: n groups (one per file)
- This is correct behavior

## Variants & Extensions

### Variant 1: Hierarchical Clustering

```
After initial grouping, cluster groups themselves:
- Measure compression between groups (not just files)
- Create meta-groups of similar groups
- Useful for large codebases
```

### Variant 2: Weighted Grouping

```
Instead of binary threshold, use weighted score:
  
score = -log(ratio)  // Weight higher compression ratios

Add file to group with highest score (not just > threshold)
Avoids hard threshold, more continuous clustering
```

### Variant 3: Incremental Classification

```
Don't reclassify all files when new files added:
  
1. Keep existing groups
2. Only test new files against groups
3. Update group metadata
4. Maintains stability, faster updates
```

### Variant 4: Language-Aware

```
Pre-classify by extension, then apply compression within each type:
  
1. Group 1: [.ts, .tsx, .js, .jsx] (TypeScript/JavaScript)
2. Group 2: [.py] (Python)
3. Group 3: [.rs] (Rust)

Then cluster within each language category
Works better for mixed-language codebases
```

## References

- **Original Blog:** [Text Classification using ZSTD](https://maxhalford.github.io/blog/text-classification-zstd/)
- **ZSTD:** [facebook/zstd](https://github.com/facebook/zstd)
- **Compression Distance:** [Wikipedia](https://en.wikipedia.org/wiki/Compression_distance)
- **Theory:** Cilibrasi & Vitanyi, "Clustering by Compression"

## Conclusion

This algorithm provides a simple, effective, and language-agnostic way to classify files based on structural similarity. It's particularly powerful because:

1. **No training** — Works on any dataset
2. **No semantic knowledge** — Works across all file types
3. **Deterministic** — Same input → same output
4. **Fast** — Scales to thousands of files
5. **Interpretable** — Ratio directly shows similarity

The tradeoff is that it's **not perfect** — it's a heuristic based on compression efficiency, not true semantic similarity. But for many practical purposes (deduplication, architecture discovery, learning), it's surprisingly effective.
