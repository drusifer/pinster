import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import path from 'node:path';
import { root } from './build.mjs';

async function discover(directory) {
  let entries;
  try { entries = await readdir(directory, { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory()) files.push(...await discover(path.join(directory, entry.name)));
    else if (/\.test\.(mjs|js)$/.test(entry.name)) files.push(path.join(directory, entry.name));
  }
  return files.sort();
}

const browser = process.argv[2] === 'browser';
const bootstrap = (await discover(path.join(root, 'test/bootstrap'))).filter(file => file.includes('.browser.test.') === browser);
const product = (await Promise.all((browser ? ['browser'] : ['unit', 'integration']).map(name => discover(path.join(root, 'test', name))))).flat();
const files = [...bootstrap, ...product];
assert(files.length > 0, 'No tests discovered; refusing empty success');
console.log(`Bootstrap files: ${bootstrap.length}; product files: ${product.length}${product.length ? '' : ' — product tests NOT IMPLEMENTED; bootstrap evidence only'}`);
const extra = process.argv.slice(3);
const concurrency = browser && !extra.some(arg => arg.startsWith('--test-concurrency')) ? ['--test-concurrency=1'] : [];
const result = spawnSync(process.execPath, ['--test', ...concurrency, ...extra, ...files], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
