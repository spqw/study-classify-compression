import * as fs from 'fs';
import * as path from 'path';
import { CompressionClassifier } from './src/classifier';

const BASE = '/home/ubuntu/github/spqw';

// Collect package.json files (Node repos) for structural comparison
const repos = fs.readdirSync(BASE).filter(d => fs.existsSync(path.join(BASE, d, '.git')));
const pkgFiles: { repo: string; file: string }[] = [];

for (const repo of repos) {
  const pkg = path.join(BASE, repo, 'package.json');
  if (fs.existsSync(pkg) && fs.statSync(pkg).size > 50) {
    pkgFiles.push({ repo, file: pkg });
  }
}

console.log(`Found ${pkgFiles.length} repos with package.json`);

// Try multiple thresholds to find the sweet spot
for (const threshold of [0.50, 0.60, 0.70]) {
  const files = pkgFiles.map(p => p.file);
  const classifier = new CompressionClassifier(threshold);
  const t0 = Date.now();
  const result = classifier.classifyFiles(files);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);

  console.log(`\n${'='.repeat(60)}`);
  console.log(`THRESHOLD ${threshold} | ${result.metadata.totalFiles} files -> ${result.metadata.totalGroups} groups | ${elapsed}s`);
  console.log('='.repeat(60));

  // Print non-singleton groups (interesting clusters)
  const clusters = result.groups.filter(g => g.files.length > 1);
  const singletons = result.groups.filter(g => g.files.length === 1);

  clusters.forEach((group, idx) => {
    const repoNames = group.files.map(f => {
      const parts = f.split('/');
      return parts[parts.length - 2]; // repo name
    });
    console.log(`\n  Cluster ${idx + 1} (${repoNames.length} repos):`);
    repoNames.forEach(name => console.log(`    - ${name}`));
  });

  if (singletons.length > 0) {
    console.log(`\n  + ${singletons.length} unique repos (no cluster match)`);
  }
}
