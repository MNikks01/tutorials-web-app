// Extract all ```mermaid blocks from the encyclopedia into ./diagrams/*.mmd
const fs = require('fs');
const path = require('path');

const md = fs.readFileSync('AI-Tools-Encyclopedia.md', 'utf8');
const lines = md.split('\n');
const outDir = path.join(__dirname, 'diagrams');
fs.mkdirSync(outDir, { recursive: true });

let lastHeading = 'diagram';
let inBlock = false;
let buf = [];
let count = 0;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'diagram';

for (const line of lines) {
  if (!inBlock && line.startsWith('#')) {
    lastHeading = line.replace(/^#+\s*/, '').replace(/[`*]/g, '').trim();
  }
  if (line.trim() === '```mermaid') { inBlock = true; buf = []; continue; }
  if (inBlock && line.trim() === '```') {
    inBlock = false;
    count++;
    const name = String(count).padStart(2, '0') + '-' + slug(lastHeading) + '.mmd';
    fs.writeFileSync(path.join(outDir, name), buf.join('\n') + '\n');
    console.log('wrote', name);
    continue;
  }
  if (inBlock) buf.push(line);
}
console.log('Total diagrams:', count);
