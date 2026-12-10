#!/usr/bin/env node
// Claude Wrapped builder. Merges the stats JSON and the copy JSON into the deck template.
// Usage: node build.js <stats.json> <copy.json|-> <out.html>
const fs = require('fs'), path = require('path');
const [statsFile, copyFile, outFile] = process.argv.slice(2);
if (!statsFile || !outFile) { console.error('usage: node build.js <stats.json> <copy.json|-> <out.html>'); process.exit(2); }
const stats = JSON.parse(fs.readFileSync(statsFile, 'utf8'));
let copy = {};
if (copyFile && copyFile !== '-') copy = JSON.parse(fs.readFileSync(copyFile, 'utf8'));

// The deck never needs the raw prompt material, so it is not embedded in the shareable file.
if (stats.history) for (const k of ['openers', 'phrases', 'firstPrompts', 'latestPrompts']) delete stats.history[k];

const template = fs.readFileSync(path.join(__dirname, '..', 'assets', 'template.html'), 'utf8');
const data = JSON.stringify({ stats, copy }).replace(/</g, '\\u003c');
fs.writeFileSync(outFile, template.replace('__DATA__', () => data));
console.log('Wrote ' + outFile);
