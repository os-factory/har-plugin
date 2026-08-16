#!/usr/bin/env node
/**
 * Validate template.manifest.json shape and that every `files` / `optionalFiles`
 * src path exists. Run before publish: `npm run check-manifest`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(root, 'template.manifest.json');

if (!fs.existsSync(manifestPath)) {
  console.error('Missing template.manifest.json at package root.');
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const errors = [];

if (typeof raw.id !== 'string' || !/^[a-z0-9][a-z0-9._-]*$/i.test(raw.id)) {
  errors.push('id must be a non-empty slug (letters, digits, ._-)');
}
if (!Array.isArray(raw.verificationStages) || raw.verificationStages.length < 1) {
  errors.push('verificationStages must be a non-empty array');
}
if (!Array.isArray(raw.files) || raw.files.length < 1) {
  errors.push('files must be a non-empty array');
}
if (!Array.isArray(raw.nextSteps) || raw.nextSteps.length < 1) {
  errors.push('nextSteps must be a non-empty array');
}
if (typeof raw.docsPath !== 'string' || !raw.docsPath.startsWith('.har/')) {
  errors.push('docsPath must be a string under .har/');
}

const hasStages = Array.isArray(raw.stages) && raw.stages.length > 0;
const hasLegacy = raw.stage && raw.stageId;
if (!hasStages && !hasLegacy) {
  errors.push('Provide stages: [...] (preferred) or legacy stage + stageId');
}

const fileEntries = [...(raw.files || []), ...(raw.optionalFiles || [])];
for (const entry of fileEntries) {
  if (!entry?.src || !entry?.dest) {
    errors.push(`Invalid file entry: ${JSON.stringify(entry)}`);
    continue;
  }
  const src = path.join(root, entry.src);
  if (!fs.existsSync(src)) {
    errors.push(`Missing file listed in manifest: ${entry.src}`);
  }
}

if (raw.docsPath) {
  const docsListed = fileEntries.some((f) => f.dest === raw.docsPath);
  if (!docsListed) {
    errors.push(`docsPath ${raw.docsPath} must also appear in files[].dest`);
  }
}

if (errors.length) {
  console.error('template.manifest.json validation failed:\n- ' + errors.join('\n- '));
  process.exit(1);
}

console.log(`OK — plugin id "${raw.id}" (${fileEntries.length} file entries)`);
