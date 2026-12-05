import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ROOT } from './helpers.mjs';

// The published repository must not name the resources the rules were written from. The terms
// are base64-encoded so that this file does not name them either. "~term" = whole word only.
const TERMS = Buffer.from('b3dhc3AKcmVmYWN0b3JpbmcuZ3VydQpyZWZhY3RvcmluZy1ndXJ1CnJlZmFjdG9yaW5nIGd1cnUKcmVmYWN0b3JpbmdndXJ1CnNvdXJjZW1ha2luZwpzb3VyY2UgbWFraW5nCnBhdHRlcm5zLmRldgpwYXR0ZXJucy1kZXYKYnVsbGV0cHJvb2YKZ2FsbGl2YW4KbWNwbWFya2V0Cm1jcCBtYXJrZXQKY29kZSByZXZpZXcgY29tbWVudHMKY29kZXJldmlld2NvbW1lbnRzCmdvLmRldgpyZWFjdC5kZXYKcmVhY3QtZG9jcwpyZWFjdCBkb2NzCmRvdG5ldC1wcmFjdGljZXMKZ28tcmV2aWV3LWNvbW1lbnRzCmFsYW4yMjA3Cn5jd2UKeW91IG1pZ2h0IG5vdCBuZWVkCm1hcnRpbmZvd2xlcgptYXJ0aW4gZm93bGVyCjEyZmFjdG9yCmZvbGxvdyB0aGUgc291cmNlIGxpbmtzCmFuZ3VsYXIuZGV2CmFuZ3VsYXIgZG9jcwp5b2duZHJyCmNyZWF0aXZlY29kZXJzCm1hc3Rlci1yZXZpZXcKZHVtYmVyYnJhaW4KY2hlYXRzaGVldHNlcmllcwpyZXZpZXctZGlmZgpyZXZpZXctY2hhbmdlCnJldmlldy1yZXBvCnJldmlldy1jb21tZW50CmltcHJvdmUtcmV2aWV3', 'base64').toString('utf8').split('\n');
const named = (line) => {
  const low = line.toLowerCase();
  return TERMS.some((t) => (t.startsWith('~') ? new RegExp(`\\b${t.slice(1)}\\b`).test(low) : low.includes(t)));
};
// Rule files carry no links and no `sources` field (a team's own pack may still use the field).
const RULE_FILE = /\/rules\/packs\/[^/]+\/[^/]+\.md$/;
const RULE_FILE_LEAK = /\*\*sources\*\*:|https?:\/\//;

function publishedTextFiles() {
  const r = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout
    .split(String.fromCharCode(0))
    .filter((f) => f && !f.startsWith('.claude/') && !/\.(jpe?g|png|gif|ico|webp|pdf)$/i.test(f) && fs.existsSync(path.join(ROOT, f)));
}

test('no published file names a rule source', () => {
  const found = [];
  for (const rel of publishedTextFiles()) {
    fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').forEach((line, i) => {
      if (named(line) || (RULE_FILE.test(rel) && RULE_FILE_LEAK.test(line))) found.push(`${rel}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(found, []);
});
