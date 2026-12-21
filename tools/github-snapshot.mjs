// Refreshes js/github-snapshot.js, the copy the site shows until GitHub answers.
// Run from the project root: node tools/github-snapshot.mjs
import { writeFile } from 'node:fs/promises';
import { fetchGithub } from '../js/github.js';

const d = await fetchGithub();
await writeFile(new URL('../js/github-snapshot.js', import.meta.url),
  `// Made by tools/github-snapshot.mjs on ${new Date(d.at).toISOString().slice(0, 10)}. Don't edit by hand.\nexport const snapshot = ${JSON.stringify(d, null, 1)};\n`);
console.log(`${d.repos.length} repos, ${d.merged} merged pull requests, ${d.commits} commits`);
