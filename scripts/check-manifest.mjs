#!/usr/bin/env node
/**
 * Quick checks on template.manifest.json before you publish: its shape, that every
 * file it lists exists, and that the HARNESS_* settings its files read are declared.
 * `npm run check-manifest`. The full gate is HAR's plugin-ready pipeline
 * (see docs/AUTHORING.md and .github/workflows/plugin-ready.yml).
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
const isStrings = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string' && s.length > 0);

if (typeof raw.id !== 'string' || !/^[a-z0-9][a-z0-9._-]*$/i.test(raw.id)) {
  errors.push('id must be a non-empty slug (letters, digits, ._-)');
}
if (raw.kind === 'line') {
  errors.push('kind "line" is a verification pipeline, not a plugin: add-plugin refuses it');
}
if (!Array.isArray(raw.verificationStages) || raw.verificationStages.length < 1) {
  errors.push('verificationStages must be a non-empty array');
}
if (!Array.isArray(raw.files) || raw.files.length < 1) {
  errors.push('files must be a non-empty array');
}
if (!isStrings(raw.nextSteps) || raw.nextSteps.length < 1) {
  errors.push('nextSteps must be a non-empty array of strings');
}
if (raw.sessionNotes !== undefined && !isStrings(raw.sessionNotes)) {
  errors.push('sessionNotes must be an array of strings');
}
if (typeof raw.docsPath !== 'string' || !raw.docsPath.startsWith('.har/')) {
  errors.push('docsPath must be a string under .har/');
}

const hasStages = Array.isArray(raw.stages) && raw.stages.length > 0;
const hasLegacy = raw.stage && raw.stageId;
if (!hasStages && !hasLegacy) {
  errors.push('Provide stages: [...] (preferred) or legacy stage + stageId');
}
const stages = hasStages ? raw.stages : hasLegacy ? [{ ...raw.stage, id: raw.stageId }] : [];
for (const s of stages) {
  if (!['quick', 'full'].includes(s.tier)) {
    errors.push(`stage ${s.id}: tier must be "quick" or "full" (where it joins har env verify)`);
  }
  if (!(raw.verificationStages || []).includes(s.id)) {
    errors.push(`stage ${s.id} is not in verificationStages`);
  }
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
    continue;
  }
  const text = fs.readFileSync(src, 'utf8');
  if (/agent-slot\.sh/.test(text)) {
    errors.push(`${entry.src} uses agent-slot.sh, which HAR 1.0 retired: read WORK_DIR, ENV_FILE and AGENT_ID from the environment`);
  }
  if (entry.executable && (fs.statSync(src).mode & 0o111) === 0) {
    errors.push(`${entry.src} is marked executable but is not (chmod +x)`);
  }
}

if (raw.docsPath) {
  const docsListed = fileEntries.some((f) => f.dest === raw.docsPath);
  if (!docsListed) {
    errors.push(`docsPath ${raw.docsPath} must also appear in files[].dest`);
  }
}

// settings: the harness.env keys the plugin reads. HAR's harness.env check accepts them
// only when the manifest declares them (the first HAR release with os-factory/har#780 and later).
const KEY = /^HARNESS_[A-Z0-9_]+$/;
const declared = new Set();
if (raw.settings !== undefined && !Array.isArray(raw.settings)) errors.push('settings must be an array');
for (const s of raw.settings || []) {
  const key = typeof s === 'string' ? s : s?.key;
  if (typeof key !== 'string' || !KEY.test(key)) {
    errors.push(`settings entry ${JSON.stringify(s)}: a HARNESS_* key, or { "key": "HARNESS_...", "values": [...] }`);
  } else if (typeof s !== 'string' && !isStrings(s.values)) {
    errors.push(`settings ${key}: values must be a non-empty array of strings`);
  } else {
    declared.add(key);
  }
}
// Every HARNESS_<ID>_* name the plugin's files mention must be declared. A name a stage
// script assigns itself is a local variable. Keys outside the plugin's prefix (HAR's own,
// another plugin's) are checked by HAR's plugin-ready pipeline, which runs har env doctor.
const texts = fileEntries.filter((f) => f?.src && fs.existsSync(path.join(root, f.src)))
  .map((f) => [f.src, fs.readFileSync(path.join(root, f.src), 'utf8')]);
const assigned = new Set(texts.flatMap(([src, t]) => (src.endsWith('.sh') ? [...t.matchAll(/^\s*(HARNESS_[A-Z0-9_]+)=/gm)].map((m) => m[1]) : [])));
const named = new Set(texts.flatMap(([, t]) => t.match(/\bHARNESS_[A-Z0-9_]*[A-Z0-9]\b/g) || []));
const prefix = `HARNESS_${String(raw.id).toUpperCase().replace(/[^A-Z0-9]/g, '_')}_`;
for (const k of named) {
  if (k.startsWith(prefix) && !declared.has(k) && !assigned.has(k)) {
    errors.push(`${k} is read by the plugin but not declared in settings`);
  }
}

if (errors.length) {
  console.error('template.manifest.json validation failed:\n- ' + errors.join('\n- '));
  process.exit(1);
}

console.log(`OK: plugin id "${raw.id}" (${stages.length} stage(s), ${fileEntries.length} file entries, ${declared.size} setting(s))`);
