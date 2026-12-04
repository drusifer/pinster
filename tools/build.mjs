import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, lstat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

export const root = fileURLToPath(new URL('../', import.meta.url));
export async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const result = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const location = path.join(directory, entry.name);
    assert(!entry.isSymbolicLink(), `Symlink forbidden in source/package: ${location}`);
    if (entry.isDirectory()) result.push(...await filesIn(location));
    else {
      assert(entry.isFile(), `Nonregular source: ${location}`);
      result.push(location);
    }
  }
  return result;
}

export function validateManifest(manifest, browserMajor) {
  assert.equal(manifest.manifest_version, 3, 'Manifest V3 required');
  assert.match(manifest.version, /^\d+\.\d+\.\d+(\.\d+)?$/, 'Invalid extension version');
  assert.equal(manifest.minimum_chrome_version, String(browserMajor), 'Minimum must match tested Stable major');
  assert.equal(manifest.background?.type, 'module', 'Module worker required');
  assert.equal(manifest.content_security_policy?.extension_pages, "script-src 'self'; object-src 'self'", 'Packaged executable code required');
  assert.deepEqual([...manifest.permissions].sort(), ['alarms', 'bookmarks', 'scripting', 'storage', 'webNavigation']);
  assert.deepEqual([...manifest.optional_host_permissions].sort(), ['http://*/*', 'https://*/*']);
  assert(!manifest.host_permissions?.length, 'Site access must be optional');
  assert(!manifest.externally_connectable, 'External message interface forbidden');
  for (const resource of [manifest.background?.service_worker, manifest.options_ui?.page]) {
    assert.equal(typeof resource, 'string');
    assert(!path.isAbsolute(resource) && !resource.includes('..') && !resource.includes(':'), 'Unsafe package resource path');
  }
  return manifest;
}

export async function validate(directory = path.join(root, 'extension')) {
  const manifest = JSON.parse(await readFile(path.join(directory, 'manifest.json'), 'utf8'));
  const browser = JSON.parse(await readFile(path.join(root, 'tools/browser.json'), 'utf8'));
  validateManifest(manifest, browser.version.split('.')[0]);
  const files = await filesIn(directory);
  for (const resource of [manifest.background.service_worker, manifest.options_ui.page]) {
    assert((await lstat(path.join(directory, resource))).isFile(), `Missing resource: ${resource}`);
  }
  for (const file of files) {
    assert(!['node_modules', '.git', '.env'].some(part => path.relative(directory, file).split(path.sep).includes(part)), 'Development/private file in package');
    assert(/\.(json|js|html|css|svg|png|jpg|jpeg|webp|ico|woff2?)$/.test(file), `Unexpected package file: ${file}`);
    if (file.endsWith('.js')) {
      const source = await readFile(file, 'utf8');
      assert(!/(?:import|export)[^;\n]*['"]https?:\/\//.test(source), `Remote module forbidden: ${file}`);
      execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    }
    if (file.endsWith('.html')) {
      const html = await readFile(file, 'utf8');
      assert(!/<script[^>]+src\s*=\s*['"]https?:/i.test(html), `Remote script forbidden: ${file}`);
    }
  }
  return { manifest, files };
}

export async function packageHash(directory) {
  const hash = createHash('sha256');
  for (const file of await filesIn(directory)) {
    hash.update(path.relative(directory, file));
    hash.update('\0');
    hash.update(await readFile(file));
  }
  return hash.digest('hex');
}

async function main(command) {
  const built = path.join(root, 'build/extension');
  if (command === 'clean' || command === 'distclean') {
    // Keep build/build.out because bobp owns and reads its current capture file.
    for (const name of ['build/extension', 'build/package.json', 'dist', 'test-results', 'coverage', '.task']) {
      await rm(path.join(root, name), { recursive: true, force: true });
    }
    if (command === 'distclean') {
      for (const name of ['node_modules', '.cache']) await rm(path.join(root, name), { recursive: true, force: true });
    }
    return;
  }
  if (command === 'lint') {
    await validate();
    for (const directory of ['tools', 'test']) {
      for (const file of await filesIn(path.join(root, directory))) {
        if (/\.(mjs|cjs|js)$/.test(file)) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
      }
    }
    console.log('JavaScript syntax and MV3 source/package constraints passed');
    return;
  }
  assert(['build', 'package'].includes(command), `Unknown build command: ${command}`);
  const { manifest } = await validate();
  await mkdir(path.dirname(built), { recursive: true });
  await rm(built, { recursive: true, force: true });
  await cp(path.join(root, 'extension'), built, { recursive: true, preserveTimestamps: true });
  await validate(built);
  const hash = await packageHash(built);
  const identity = { version: manifest.version, minimumChromeVersion: manifest.minimum_chrome_version, sourceHash: hash };
  await writeFile(path.join(root, 'build/package.json'), `${JSON.stringify(identity, null, 2)}\n`);
  console.log(`Built extension ${manifest.version}; source SHA256 ${hash}`);
  if (command === 'package') {
    await mkdir(path.join(root, 'dist'), { recursive: true });
    const archive = path.join(root, `dist/pinster-${manifest.version}.zip`);
    await rm(archive, { force: true });
    const files = (await filesIn(built)).map(file => path.relative(built, file));
    execFileSync('zip', ['-X', '-q', archive, ...files], { cwd: built });
    const archived = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim().split('\n');
    assert.deepEqual(archived, files, 'ZIP contents differ from source allowlist');
    assert(archived.includes('manifest.json'), 'Manifest must be at ZIP root');
    const zipHash = createHash('sha256').update(await readFile(archive)).digest('hex');
    await writeFile(`${archive}.sha256`, `${zipHash}  ${path.basename(archive)}\n`);
    console.log(`ZIP ${path.relative(root, archive)} SHA256 ${zipHash}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv[2]);
}
