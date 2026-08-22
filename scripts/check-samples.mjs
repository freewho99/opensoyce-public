#!/usr/bin/env node
/**
 * check-samples.mjs — every artifact under samples/ must be unmistakably a SAMPLE.
 *
 * This repository is the public sample and reference layer. Its whole risk is
 * mistaken identity: a sanitized artifact that reads like a real one can be
 * quoted, screenshotted, or diffed as though it recorded something that actually
 * happened. Nothing in the file format prevents that — only the marking does.
 *
 * So the rules below are about IDENTITY and DOCTRINE, not schema completeness:
 *
 *   1. it parses                    — a sample nobody can open teaches nothing
 *   2. it says SAMPLE ONLY first    — the disclaimer must lead, not trail
 *   3. it declares its kind         — `type`, or `format` for the evidence bundle
 *   4. it declares a version        — so a reader knows which shape they hold
 *   5. it carries non-claims        — the README calls these load-bearing, and a
 *                                     sample that drops them misrepresents the
 *                                     artifact it is standing in for
 *   6. each non-claim actually says something
 *
 * What this does NOT do: it does not validate the artifacts against a production
 * schema, verify any signature, or check that the sanitized values are internally
 * consistent. Passing here means a reader cannot mistake these files for real
 * records — nothing more.
 *
 * No dependencies; Node builtins only. Run: node scripts/check-samples.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLES_DIR = path.join(ROOT, 'samples');
const SAMPLE_MARKER = 'SAMPLE ONLY';

/** Collect one finding per broken rule so a run reports everything, not just the first. */
function checkSample(raw) {
  const findings = [];
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch (err) {
    return [`is not valid JSON (${err.message})`];
  }
  if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) {
    return ['is not a JSON object'];
  }

  // 2. The sample marking must LEAD the comment. A qualifier buried mid-sentence
  //    is the failure mode this rule exists for.
  if (typeof doc._comment !== 'string' || !doc._comment.trim().startsWith(SAMPLE_MARKER)) {
    findings.push(`_comment must begin with "${SAMPLE_MARKER}" — a public sample must never read as a real record`);
  }

  // 3. `type` for most artifacts; the evidence bundle identifies itself by `format`.
  const kind = typeof doc.type === 'string' ? doc.type
    : (typeof doc.format === 'string' ? doc.format : null);
  if (!kind || !kind.trim()) {
    findings.push('declares no artifact kind (expected a non-empty `type`, or `format` for an evidence bundle)');
  }

  // 4. Version must be a real positive integer, not 0, a float, or a string.
  if (!Number.isInteger(doc.version) || doc.version < 1) {
    findings.push(`version must be a positive integer, got ${JSON.stringify(doc.version)}`);
  }

  // 5 + 6. Non-claims are doctrine, not decoration.
  if (!Array.isArray(doc.non_claims) || doc.non_claims.length === 0) {
    findings.push('carries no non_claims — every OpenSoyce artifact states what it does NOT prove');
  } else {
    doc.non_claims.forEach((entry, i) => {
      const claim = entry && typeof entry === 'object' ? entry.claim : null;
      if (typeof claim !== 'string' || !claim.trim()) {
        findings.push(`non_claims[${i}] has no non-empty "claim" string`);
      }
    });
  }

  return findings;
}

function main() {
  if (!fs.existsSync(SAMPLES_DIR)) {
    console.error(`check-samples: no samples directory at ${SAMPLES_DIR}`);
    process.exit(1);
  }
  const files = fs.readdirSync(SAMPLES_DIR).filter((f) => f.endsWith('.json')).sort();
  if (files.length === 0) {
    console.error('check-samples: samples/ contains no .json artifacts');
    process.exit(1);
  }

  let failed = 0;
  for (const file of files) {
    const findings = checkSample(fs.readFileSync(path.join(SAMPLES_DIR, file), 'utf8'));
    if (findings.length === 0) {
      console.log(`PASS  samples/${file}`);
    } else {
      failed += 1;
      console.log(`FAIL  samples/${file}`);
      for (const f of findings) console.log(`        - ${f}`);
    }
  }

  console.log(`\n${files.length - failed}/${files.length} sample artifacts are correctly marked`);
  if (failed > 0) process.exit(1);
}

main();
