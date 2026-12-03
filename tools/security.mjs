import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { root } from './build.mjs';

const scratch = await mkdtemp(path.join(os.tmpdir(), 'pinster-scan-'));
const env = { ...process.env, GIT_INDEX_FILE: path.join(scratch, 'index') };
try {
  execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root, stdio: 'inherit' });
  if (process.argv[2] === 'probe-hook') {
    const probe = path.join(root, '.security-hook-probe');
    try {
      // Fabricated token only; constructed to avoid placing a credential-shaped literal in source.
      await writeFile(probe, `token=ghp_${randomBytes(27).toString('base64').replace(/[+/]/g, 'A')}\n`);
      execFileSync('git', ['add', '--force', '.security-hook-probe'], { cwd: root, env });
      const result = spawnSync(path.join(root, '.githooks/pre-commit'), [], { cwd: root, env, encoding: 'utf8' });
      if (result.status !== 1) throw new Error(`Expected gitleaks finding exit1, got ${result.status}: ${result.stderr}`);
      console.log('Staged hook correctly rejected fabricated credential; real index untouched');
    } finally { await rm(probe, { force: true }); }
  } else {
    execFileSync('gitleaks', ['detect', '--source', '.', '--redact'], { cwd: root, stdio: 'inherit' });
    // No initial commit is required: stage source in a disposable index, not the user's real index.
    execFileSync('git', ['add', '-A'], { cwd: root, env });
    execFileSync('gitleaks', ['git', '--pre-commit', '--staged', '--redact'], { cwd: root, env, stdio: 'inherit' });
    console.log('Git history + nonignored working-source staged scan passed (temporary index)');
  }
} finally { await rm(scratch, { recursive: true, force: true }); }
