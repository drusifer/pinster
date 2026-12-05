import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, createPrivateKey, createSign } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { root } from './build.mjs';

export const DEFAULT_API_BASE = 'https://chromewebstore.googleapis.com';
export const DEFAULT_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const ALLOWED_GOOGLE_TOKEN_PATHS = new Map([
  ['oauth2.googleapis.com', '/token'],
  ['accounts.google.com', '/o/oauth2/token'],
]);
export const ALLOWED_GOOGLE_TOKEN_HOSTS = new Set(ALLOWED_GOOGLE_TOKEN_PATHS.keys());
export const SCOPE_READONLY = 'https://www.googleapis.com/auth/chromewebstore.readonly';
export const SCOPE_WRITE = 'https://www.googleapis.com/auth/chromewebstore';
export const PUBLISHER_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const ITEM_ID_RE = /^[a-p]{32}$/;
export const VALID_COMMANDS = new Set(['status', 'upload', 'publish']);

const VERSION_RE = /^\d+\.\d+\.\d+(\.\d+)?$/;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/;
const GIT_SHA_RE = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/i;
const GIT_OVERRIDE_ENV_VARS = new Set([
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_COMMON_DIR',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_CEILING_DIRECTORIES',
  'GIT_CONFIG',
  'GIT_CONFIG_GLOBAL',
  'GIT_CONFIG_SYSTEM',
  'GIT_CONFIG_NOSYSTEM',
  'GIT_CONFIG_PARAMETERS',
  'GIT_CONFIG_COUNT',
]);
const RELEASE_POLICY_HINT = 'Commit all changes, merge to "main", and push to "origin/main" before releasing.';
const IN_PROGRESS_STATES = new Set(['IN_PROGRESS', 'UPLOAD_IN_PROGRESS']);
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
const DEFAULT_API_TIMEOUT_MS = 30_000;
const DEFAULT_UPLOAD_TIMEOUT_MS = 120_000;

const SETUP_HELP = [
  'Required Chrome Web Store API v2 environment variables:',
  '  CWS_PUBLISHER_ID             Publisher ID (starts with alphanumeric; letters, digits, ., _, -; no ..)',
  '  CWS_ITEM_ID                  32-character lowercase Chrome extension ID ([a-p]{32})',
  'And one authentication mode (checked in order):',
  '  1. Pre-minted token:         CWS_ACCESS_TOKEN',
  '  2. Service account JSON:     CWS_SERVICE_ACCOUNT_FILE=<path> OR CWS_SERVICE_ACCOUNT_JSON=<json>',
  '  3. OAuth 2.0 refresh token:  CWS_CLIENT_ID + CWS_CLIENT_SECRET + CWS_REFRESH_TOKEN',
].join('\n');

export function scopeForCommand(command) {
  if (command === 'status') return SCOPE_READONLY;
  if (command === 'upload' || command === 'publish') return SCOPE_WRITE;
  throw new Error(`Unknown Chrome Web Store command: ${String(command)} (expected status, upload, or publish)`);
}

function stripAllControlChars(input) {
  return String(input ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, '');
}

export function redactSecrets(input, secrets = []) {
  let text = String(input ?? '');
  const expanded = [];
  for (const value of secrets) {
    if (typeof value === 'string' && value.length > 0) {
      expanded.push(value);
      try {
        const encoded = encodeURIComponent(value);
        if (encoded && encoded !== value) expanded.push(encoded);
      } catch {
        // Ignore unencodable lone surrogates; raw secret is still scrubbed.
      }
    }
  }
  const uniqueSecrets = [...new Set(expanded)].sort((a, b) => b.length - a.length);
  for (const secret of uniqueSecrets) {
    text = text.split(secret).join('[REDACTED]');
  }
  text = text.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]');
  text = text.replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]');
  text = text.replace(/("(?:access_token|refresh_token|client_secret|private_key|id_token|assertion)"\s*:\s*")[^"]*(")/gi, '$1[REDACTED]$2');
  text = text.replace(/(\b(?:access_token|refresh_token|client_secret|assertion)=)[^&\s]+/gi, '$1[REDACTED]');
  // Strip C0/C1/ESC control characters (preserving LF for multi-line preflight help).
  text = text.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '');
  return text;
}

function validateGoogleTokenUrl(rawUrl, label) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid ${label}: must be a valid https:// URL`);
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(`Refusing non-HTTPS ${label}: protocol ${parsed.protocol} is not allowed`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`Invalid ${label}: embedded URL credentials are forbidden`);
  }
  if (parsed.port) {
    throw new Error(`Refusing ${label}: custom port is not allowed`);
  }
  if (parsed.search || parsed.hash) {
    throw new Error(`Refusing ${label}: query strings and fragments are not allowed`);
  }
  const expectedPath = ALLOWED_GOOGLE_TOKEN_PATHS.get(parsed.hostname.toLowerCase());
  if (!expectedPath) {
    throw new Error(`Refusing ${label}: host "${parsed.hostname}" is not an allowed Google token host (expected oauth2.googleapis.com or accounts.google.com)`);
  }
  if (parsed.pathname !== expectedPath) {
    throw new Error(`Refusing ${label}: path "${parsed.pathname}" is not the canonical Google token endpoint (expected ${expectedPath})`);
  }
  return parsed.toString();
}

function validateOverrideUrl(rawUrl, label, { stripTrailingSlash = false } = {}) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid ${label}: must be a valid URL`);
  }
  const isHttps = parsed.protocol === 'https:';
  const isLoopbackHttp = parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname);
  if (!isHttps && !isLoopbackHttp) {
    throw new Error(`Refusing ${label}: only https:// or loopback http:// is permitted`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`Invalid ${label}: embedded URL credentials are forbidden`);
  }
  const normalized = parsed.toString();
  return stripTrailingSlash ? normalized.replace(/\/+$/, '') : normalized;
}

function parseAndValidateServiceAccount(rawText, sourceLabel) {
  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error(`Invalid JSON in ${sourceLabel}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Invalid ${sourceLabel}: expected a JSON object`);
  }
  const clientEmail = typeof data.client_email === 'string' ? data.client_email.trim() : '';
  if (!clientEmail || !clientEmail.includes('@') || /\s/.test(clientEmail)) {
    throw new Error(`Invalid ${sourceLabel}: missing valid client_email`);
  }
  const privateKey = typeof data.private_key === 'string' ? data.private_key.trim() : '';
  if (!privateKey) {
    throw new Error(`Invalid ${sourceLabel}: missing private_key`);
  }
  let keyObject;
  try {
    keyObject = createPrivateKey(privateKey);
  } catch {
    throw new Error(`Invalid ${sourceLabel}: private_key is not a valid cryptographic private key`);
  }
  if (keyObject.asymmetricKeyType !== 'rsa') {
    throw new Error(`Invalid ${sourceLabel}: private_key must be an RSA private key for RS256 signing`);
  }
  const rawTokenUri = data.token_uri === undefined || data.token_uri === null
    ? DEFAULT_TOKEN_URL
    : String(data.token_uri).trim();
  if (!rawTokenUri) {
    throw new Error(`Invalid ${sourceLabel}: token_uri must not be empty`);
  }
  const tokenUri = validateGoogleTokenUrl(rawTokenUri, `${sourceLabel} token_uri`);
  const privateKeyId = typeof data.private_key_id === 'string' && data.private_key_id.trim()
    ? data.private_key_id.trim()
    : undefined;
  return { clientEmail, privateKey, privateKeyId, tokenUri };
}

export async function resolveConfig(command, { env = process.env } = {}) {
  const scope = scopeForCommand(command);
  const errors = [];

  const publisherId = (env.CWS_PUBLISHER_ID ?? '').trim();
  if (!publisherId) {
    errors.push('Missing CWS_PUBLISHER_ID');
  } else if (!PUBLISHER_ID_RE.test(publisherId) || publisherId.includes('..')) {
    errors.push('Invalid CWS_PUBLISHER_ID (must match ^[A-Za-z0-9][A-Za-z0-9._-]*$ and must not contain "..")');
  }

  const itemId = (env.CWS_ITEM_ID ?? '').trim();
  if (!itemId) {
    errors.push('Missing CWS_ITEM_ID');
  } else if (!ITEM_ID_RE.test(itemId)) {
    errors.push('Invalid CWS_ITEM_ID (must be a 32-character lowercase Chrome extension ID matching ^[a-p]{32}$)');
  }

  const accessToken = (env.CWS_ACCESS_TOKEN ?? '').trim();
  const saFile = (env.CWS_SERVICE_ACCOUNT_FILE ?? '').trim();
  const saJson = (env.CWS_SERVICE_ACCOUNT_JSON ?? '').trim();
  const clientId = (env.CWS_CLIENT_ID ?? '').trim();
  const clientSecret = (env.CWS_CLIENT_SECRET ?? '').trim();
  const refreshToken = (env.CWS_REFRESH_TOKEN ?? '').trim();

  let auth = null;
  if (accessToken) {
    if (/[\u0000-\u0020\u007f\s]/.test(accessToken)) {
      errors.push('Invalid CWS_ACCESS_TOKEN (must not contain whitespace or control characters)');
    } else {
      auth = { mode: 'access_token', accessToken };
    }
  } else if (saFile || saJson) {
    if (saFile && saJson) {
      errors.push('Set only one of CWS_SERVICE_ACCOUNT_FILE or CWS_SERVICE_ACCOUNT_JSON');
    } else if (saFile) {
      let rawText;
      try {
        rawText = await readFile(saFile, 'utf8');
      } catch (error) {
        errors.push(`Unable to read CWS_SERVICE_ACCOUNT_FILE (${error.code || 'read error'})`);
      }
      if (rawText !== undefined) {
        try {
          const serviceAccount = parseAndValidateServiceAccount(rawText, 'CWS_SERVICE_ACCOUNT_FILE');
          auth = { mode: 'service_account', source: 'file', serviceAccount };
        } catch (error) {
          errors.push(error.message);
        }
      }
    } else {
      try {
        const serviceAccount = parseAndValidateServiceAccount(saJson, 'CWS_SERVICE_ACCOUNT_JSON');
        auth = { mode: 'service_account', source: 'json', serviceAccount };
      } catch (error) {
        errors.push(error.message);
      }
    }
  } else if (clientId || clientSecret || refreshToken) {
    const missingOAuth = [];
    if (!clientId) missingOAuth.push('CWS_CLIENT_ID');
    if (!clientSecret) missingOAuth.push('CWS_CLIENT_SECRET');
    if (!refreshToken) missingOAuth.push('CWS_REFRESH_TOKEN');
    if (missingOAuth.length > 0) {
      errors.push(`Incomplete OAuth 2.0 refresh credentials; missing: ${missingOAuth.join(', ')}`);
    } else {
      auth = { mode: 'oauth_refresh', clientId, clientSecret, refreshToken };
    }
  } else {
    errors.push('Missing authentication credentials (set CWS_ACCESS_TOKEN, service account JSON, or OAuth 2.0 refresh credentials)');
  }

  if (errors.length > 0) {
    throw new Error(`Chrome Web Store preflight failed for "${command}":\n- ${errors.join('\n- ')}\n\n${SETUP_HELP}`);
  }

  return { command, publisherId, itemId, scope, auth };
}

export function signServiceAccountJwt(serviceAccount, { scope, audience, nowSeconds = Math.floor(Date.now() / 1000) } = {}) {
  assert(typeof scope === 'string' && scope.length > 0, 'JWT scope is required');
  assert(typeof audience === 'string' && audience.length > 0, 'JWT audience is required');
  const header = {
    alg: 'RS256',
    typ: 'JWT',
    ...(serviceAccount.privateKeyId ? { kid: serviceAccount.privateKeyId } : {}),
  };
  const payload = {
    iss: serviceAccount.clientEmail,
    aud: audience,
    scope,
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  };
  const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(serviceAccount.privateKey).toString('base64url');
  return `${signingInput}.${signature}`;
}

async function parseErrorSnippet(response, secrets) {
  let raw = '';
  try {
    raw = await response.text();
  } catch {
    raw = '';
  }
  const sanitized = stripAllControlChars(redactSecrets(raw, secrets)).trim().replace(/\s+/g, ' ');
  return sanitized.length > 500 ? `${sanitized.slice(0, 500)}...` : sanitized;
}

async function parseTokenJsonResponse(response, label) {
  let text = '';
  try {
    text = await response.text();
  } catch {
    throw new Error(`${label} returned unreadable response body`);
  }
  if (!text.trim()) {
    throw new Error(`${label} returned invalid JSON`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label} returned invalid JSON`);
  }
}

export async function acquireAccessToken(config, { tokenUrl, fetchImpl = fetch, timeoutMs = DEFAULT_API_TIMEOUT_MS } = {}) {
  if (config.auth.mode === 'access_token') {
    return config.auth.accessToken;
  }

  if (config.auth.mode === 'service_account') {
    const effectiveTokenUrl = tokenUrl
      ? validateOverrideUrl(tokenUrl, 'tokenUrl')
      : validateGoogleTokenUrl(config.auth.serviceAccount.tokenUri, 'service account token_uri');
    const assertion = signServiceAccountJwt(config.auth.serviceAccount, {
      scope: config.scope,
      audience: effectiveTokenUrl,
    });
    const secrets = [config.auth.serviceAccount.privateKey, assertion];
    const body = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    });
    let response;
    try {
      response = await fetchImpl(effectiveTokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new Error(`Service account token exchange failed: ${redactSecrets(error.message, secrets)}`);
    }
    if (!response.ok) {
      const detail = await parseErrorSnippet(response, secrets);
      throw new Error(`Service account token exchange failed (HTTP ${response.status})${detail ? `: ${detail}` : ''}`);
    }
    const data = await parseTokenJsonResponse(response, 'Service account token endpoint');
    if (!data || typeof data.access_token !== 'string' || !data.access_token.trim()) {
      throw new Error('Service account token response did not include a valid access_token');
    }
    return data.access_token.trim();
  }

  if (config.auth.mode === 'oauth_refresh') {
    const effectiveTokenUrl = tokenUrl
      ? validateOverrideUrl(tokenUrl, 'tokenUrl')
      : DEFAULT_TOKEN_URL;
    const secrets = [config.auth.clientSecret, config.auth.refreshToken];
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: config.auth.clientId,
      client_secret: config.auth.clientSecret,
      refresh_token: config.auth.refreshToken,
    });
    let response;
    try {
      response = await fetchImpl(effectiveTokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new Error(`OAuth token refresh failed: ${redactSecrets(error.message, secrets)}`);
    }
    if (!response.ok) {
      const detail = await parseErrorSnippet(response, secrets);
      throw new Error(`OAuth token refresh failed (HTTP ${response.status})${detail ? `: ${detail}` : ''}`);
    }
    const data = await parseTokenJsonResponse(response, 'OAuth token refresh endpoint');
    if (!data || typeof data.access_token !== 'string' || !data.access_token.trim()) {
      throw new Error('OAuth token refresh response did not include a valid access_token');
    }
    return data.access_token.trim();
  }

  throw new Error(`Unsupported auth mode: ${String(config.auth?.mode)}`);
}

async function apiRequest(url, init, { fetchImpl = fetch, secrets = [], timeoutMs = DEFAULT_API_TIMEOUT_MS } = {}) {
  let response;
  try {
    response = await fetchImpl(url, { ...init, redirect: 'error', signal: init.signal ?? AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    throw new Error(`Chrome Web Store API request failed: ${redactSecrets(error.message, secrets)}`);
  }
  if (!response.ok) {
    const detail = await parseErrorSnippet(response, secrets);
    throw new Error(`Chrome Web Store API HTTP ${response.status}${detail ? `: ${detail}` : ''}`);
  }
  let text;
  try {
    text = await response.text();
  } catch (error) {
    throw new Error(`Chrome Web Store API response read failed: ${redactSecrets(error.message, secrets)}`);
  }
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Chrome Web Store API returned invalid JSON');
  }
}

function resolveApiBase(apiBase) {
  return apiBase
    ? validateOverrideUrl(apiBase, 'apiBase', { stripTrailingSlash: true })
    : DEFAULT_API_BASE;
}

function itemPath(publisherId, itemId) {
  assert(PUBLISHER_ID_RE.test(publisherId) && !publisherId.includes('..'), 'Invalid publisherId');
  assert(ITEM_ID_RE.test(itemId), 'Invalid itemId');
  return `publishers/${encodeURIComponent(publisherId)}/items/${encodeURIComponent(itemId)}`;
}

function sanitizedGitEnv() {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (
      GIT_OVERRIDE_ENV_VARS.has(key)
      || key.startsWith('GIT_CONFIG_KEY_')
      || key.startsWith('GIT_CONFIG_VALUE_')
    ) {
      continue;
    }
    env[key] = value;
  }
  return env;
}

function defaultRunGit(args, rootDir) {
  return execFileSync('git', args, {
    cwd: rootDir,
    env: sanitizedGitEnv(),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

export function verifyGitReleaseState({ rootDir = root, runGit } = {}) {
  if (runGit !== undefined && typeof runGit !== 'function') {
    throw new TypeError('verifyGitReleaseState: runGit must be a function when provided');
  }
  const execGit = runGit
    ? args => runGit(args, rootDir)
    : args => defaultRunGit(args, rootDir);

  let insideWorkTree;
  try {
    insideWorkTree = String(execGit(['rev-parse', '--is-inside-work-tree']) ?? '').trim();
  } catch {
    throw new Error(`Git release guard failed: directory is not inside a Git work tree (or git is unavailable). ${RELEASE_POLICY_HINT}`);
  }
  if (insideWorkTree !== 'true') {
    throw new Error(`Git release guard failed: directory is not inside a Git work tree. ${RELEASE_POLICY_HINT}`);
  }

  let statusOutput;
  try {
    statusOutput = String(execGit(['status', '--porcelain', '--untracked-files=all']) ?? '');
  } catch {
    throw new Error(`Git release guard failed: unable to inspect Git working tree status. ${RELEASE_POLICY_HINT}`);
  }
  if (statusOutput.trim().length > 0) {
    const dirtyLines = statusOutput
      .split(/\r?\n/)
      .map(line => stripAllControlChars(line).trimEnd())
      .filter(line => line.trim().length > 0);
    const preview = dirtyLines.slice(0, 5).map(line => line.trim()).join(', ');
    const more = dirtyLines.length > 5 ? ` (+${dirtyLines.length - 5} more)` : '';
    throw new Error(`Git release guard failed: working tree has uncommitted or untracked changes (${preview}${more}). ${RELEASE_POLICY_HINT}`);
  }

  let branch;
  try {
    branch = String(execGit(['symbolic-ref', '--short', 'HEAD']) ?? '').trim();
  } catch {
    throw new Error(`Git release guard failed: detached HEAD is not releasable; checkout "main" first. ${RELEASE_POLICY_HINT}`);
  }
  if (branch !== 'main') {
    throw new Error(`Git release guard failed: current branch is "${stripAllControlChars(branch)}", expected "main". ${RELEASE_POLICY_HINT}`);
  }

  let headSha;
  try {
    headSha = String(execGit(['rev-parse', '--verify', '--quiet', 'HEAD']) ?? '').trim();
  } catch {
    throw new Error(`Git release guard failed: unable to resolve HEAD commit on "main". ${RELEASE_POLICY_HINT}`);
  }
  if (!GIT_SHA_RE.test(headSha)) {
    throw new Error(`Git release guard failed: invalid HEAD commit SHA. ${RELEASE_POLICY_HINT}`);
  }

  let originMainSha;
  try {
    originMainSha = String(execGit(['rev-parse', '--verify', '--quiet', 'refs/remotes/origin/main']) ?? '').trim();
  } catch {
    throw new Error(`Git release guard failed: remote tracking ref "refs/remotes/origin/main" does not exist (fetch or push "main" to "origin" first). ${RELEASE_POLICY_HINT}`);
  }
  if (!GIT_SHA_RE.test(originMainSha)) {
    throw new Error(`Git release guard failed: invalid "refs/remotes/origin/main" commit SHA. ${RELEASE_POLICY_HINT}`);
  }

  try {
    execGit(['merge-base', '--is-ancestor', 'HEAD', 'refs/remotes/origin/main']);
  } catch {
    throw new Error(`Git release guard failed: HEAD (${headSha.slice(0, 12)}) is not merged into / pushed to "origin/main" (${originMainSha.slice(0, 12)}). ${RELEASE_POLICY_HINT}`);
  }

  return { branch: 'main', headSha, originMainSha };
}

export async function preflight(command, { env = process.env, rootDir = root, runGit } = {}) {
  scopeForCommand(command);
  const needsGitGuard = command === 'upload' || command === 'publish';
  let git = null;
  let gitError = null;
  if (needsGitGuard) {
    try {
      git = verifyGitReleaseState({ rootDir, runGit });
    } catch (error) {
      gitError = error;
    }
  }

  let config = null;
  let configError = null;
  try {
    config = await resolveConfig(command, { env });
  } catch (error) {
    configError = error;
  }

  if (gitError && configError) {
    throw new Error(`${gitError.message}\n\n${configError.message}`);
  }
  if (gitError) throw gitError;
  if (configError) throw configError;

  return {
    command: config.command,
    publisherId: config.publisherId,
    itemId: config.itemId,
    scope: config.scope,
    authMode: config.auth.mode,
    ...(git ? { git } : {}),
  };
}

function collectConfigSecrets(config, extra = []) {
  const secrets = [...extra];
  if (config.auth?.accessToken) secrets.push(config.auth.accessToken);
  if (config.auth?.clientSecret) secrets.push(config.auth.clientSecret);
  if (config.auth?.refreshToken) secrets.push(config.auth.refreshToken);
  if (config.auth?.serviceAccount?.privateKey) secrets.push(config.auth.serviceAccount.privateKey);
  return secrets;
}

export async function fetchStatus({ env = process.env, apiBase, tokenUrl, fetchImpl = fetch } = {}) {
  const config = await resolveConfig('status', { env });
  const accessToken = await acquireAccessToken(config, { tokenUrl, fetchImpl });
  const secrets = collectConfigSecrets(config, [accessToken]);
  const base = resolveApiBase(apiBase);
  const url = `${base}/v2/${itemPath(config.publisherId, config.itemId)}:fetchStatus`;
  const status = await apiRequest(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  }, { fetchImpl, secrets });
  return {
    publisherId: config.publisherId,
    itemId: config.itemId,
    authMode: config.auth.mode,
    status,
  };
}

async function assertRegularFile(filePath, displayPath, missingHint = '') {
  let stats;
  try {
    stats = await lstat(filePath);
  } catch (error) {
    const suffix = missingHint ? `; ${missingHint}` : '';
    throw new Error(`Missing ${displayPath} (${error.code || 'stat error'})${suffix}`);
  }
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new Error(`Refusing symlink or non-regular file: ${displayPath}`);
  }
}

export async function verifyPackageZip(rootDir = root) {
  const manifestPath = path.join(rootDir, 'extension/manifest.json');
  await assertRegularFile(manifestPath, 'extension/manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const version = typeof manifest.version === 'string' ? manifest.version.trim() : '';
  if (!VERSION_RE.test(version)) {
    throw new Error(`Invalid version in extension/manifest.json: ${String(manifest.version)}`);
  }
  const zipName = `pinster-${version}.zip`;
  const zipPath = path.join(rootDir, 'dist', zipName);
  const shaPath = `${zipPath}.sha256`;

  await assertRegularFile(zipPath, `packaged archive ${path.relative(rootDir, zipPath)}`, 'run bobp make package first');
  const zipBytes = await readFile(zipPath);

  await assertRegularFile(shaPath, `archive checksum ${path.relative(rootDir, shaPath)}`, 'run bobp make package first');
  const shaSidecar = await readFile(shaPath, 'utf8');

  const trimmedSidecar = shaSidecar.trim();
  const match = trimmedSidecar.match(/^([0-9a-fA-F]{64})(?:\s+(\S+))?$/);
  if (!match) {
    throw new Error(`Invalid SHA256 sidecar format in ${path.relative(rootDir, shaPath)}`);
  }
  const expectedHash = match[1].toLowerCase();
  const recordedName = match[2];
  if (recordedName && path.basename(recordedName) !== zipName) {
    throw new Error(`SHA256 sidecar filename mismatch: expected ${zipName}, found ${recordedName}`);
  }
  assert(SHA256_HEX_RE.test(expectedHash), 'Invalid expected SHA256 digest');

  const actualHash = createHash('sha256').update(zipBytes).digest('hex');
  if (actualHash !== expectedHash) {
    throw new Error(`ZIP SHA256 mismatch for ${zipName}: expected ${expectedHash}, actual ${actualHash}`);
  }

  return { version, zipName, zipPath, zipSha256: actualHash, zipBytes };
}

async function sleep(ms) {
  if (ms > 0) await new Promise(resolve => setTimeout(resolve, ms));
}

export async function uploadPackage({
  env = process.env,
  rootDir = root,
  runGit,
  apiBase,
  tokenUrl,
  fetchImpl = fetch,
  pollIntervalMs = 2000,
  maxPolls = 30,
} = {}) {
  const git = verifyGitReleaseState({ rootDir, runGit });
  const config = await resolveConfig('upload', { env });
  const pkg = await verifyPackageZip(rootDir);
  const accessToken = await acquireAccessToken(config, { tokenUrl, fetchImpl });
  const secrets = collectConfigSecrets(config, [accessToken]);
  const base = resolveApiBase(apiBase);
  const uploadUrl = `${base}/upload/v2/${itemPath(config.publisherId, config.itemId)}:upload`;
  const statusUrl = `${base}/v2/${itemPath(config.publisherId, config.itemId)}:fetchStatus`;

  const uploadResult = await apiRequest(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/zip',
      'X-Goog-Upload-Protocol': 'raw',
      'X-Goog-Upload-File-Name': pkg.zipName,
    },
    body: pkg.zipBytes,
  }, { fetchImpl, secrets, timeoutMs: DEFAULT_UPLOAD_TIMEOUT_MS });

  let uploadState = uploadResult.uploadState;
  let crxVersion = uploadResult.crxVersion;
  let polls = 0;

  if (IN_PROGRESS_STATES.has(uploadState)) {
    while (polls < maxPolls) {
      await sleep(pollIntervalMs);
      polls += 1;
      const statusResult = await apiRequest(statusUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
        },
      }, { fetchImpl, secrets });
      uploadState = statusResult.lastAsyncUploadState ?? statusResult.uploadState;
      if (uploadState === 'SUCCEEDED') {
        break;
      }
      if (!IN_PROGRESS_STATES.has(uploadState)) {
        const detail = statusResult.itemError ? ` (${redactSecrets(JSON.stringify(statusResult.itemError), secrets)})` : '';
        throw new Error(`Chrome Web Store upload failed during async processing with state ${String(uploadState)}${detail}`);
      }
    }
    if (IN_PROGRESS_STATES.has(uploadState)) {
      throw new Error(`Chrome Web Store upload timed out after ${polls} status polls (last state: ${uploadState})`);
    }
  }

  if (uploadState !== 'SUCCEEDED') {
    const detail = uploadResult.itemError ? ` (${redactSecrets(JSON.stringify(uploadResult.itemError), secrets)})` : '';
    throw new Error(`Chrome Web Store upload did not succeed (uploadState=${String(uploadState)})${detail}`);
  }

  return {
    publisherId: config.publisherId,
    itemId: config.itemId,
    authMode: config.auth.mode,
    version: pkg.version,
    zipName: pkg.zipName,
    zipSha256: pkg.zipSha256,
    uploadState,
    crxVersion,
    polls,
    git,
  };
}

export async function publishItem({
  env = process.env,
  rootDir = root,
  runGit,
  apiBase,
  tokenUrl,
  fetchImpl = fetch,
} = {}) {
  const git = verifyGitReleaseState({ rootDir, runGit });
  const config = await resolveConfig('publish', { env });
  const accessToken = await acquireAccessToken(config, { tokenUrl, fetchImpl });
  const secrets = collectConfigSecrets(config, [accessToken]);
  const base = resolveApiBase(apiBase);
  const url = `${base}/v2/${itemPath(config.publisherId, config.itemId)}:publish`;
  const result = await apiRequest(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: '{}',
  }, { fetchImpl, secrets });

  return {
    publisherId: config.publisherId,
    itemId: config.itemId,
    authMode: config.auth.mode,
    state: result.state ?? 'UNKNOWN',
    result,
    git,
  };
}

function formatRevisionSummary(label, revision) {
  if (!revision || typeof revision !== 'object') return `${label}=none`;
  const state = revision.state || 'UNKNOWN';
  const versions = Array.isArray(revision.distributionChannels)
    ? revision.distributionChannels.map(channel => channel.crxVersion).filter(Boolean)
    : [];
  return versions.length > 0 ? `${label}=${state}(v${versions.join(',')})` : `${label}=${state}`;
}

export function formatStatusSummary({ itemId, status }) {
  const parts = [
    `item=${itemId}`,
    formatRevisionSummary('published', status.publishedItemRevisionStatus),
    formatRevisionSummary('submitted', status.submittedItemRevisionStatus),
  ];
  if (status.lastAsyncUploadState) parts.push(`lastUpload=${status.lastAsyncUploadState}`);
  if (status.takenDown) parts.push('takenDown=true');
  if (status.warned) parts.push('warned=true');
  return stripAllControlChars(`Chrome Web Store status: ${parts.join(', ')}`);
}

export function formatPublishSummary({ itemId, state, result }) {
  const warnings = Array.isArray(result?.warningInfo?.warnings)
    ? result.warningInfo.warnings.map(warning => {
      if (typeof warning === 'string') return warning;
      if (warning && typeof warning === 'object') {
        const code = warning.warningCode || warning.code;
        const msg = warning.warningMessage || warning.message || warning.detail;
        return [code, msg].filter(Boolean).join(': ') || JSON.stringify(warning);
      }
      return String(warning);
    }).filter(Boolean)
    : [];
  const warningSuffix = warnings.length > 0 ? `; warnings: ${warnings.join(' | ')}` : '';
  let summary;
  if (state === 'PENDING_REVIEW') {
    summary = `Chrome Web Store publish submitted for item=${itemId}: state=PENDING_REVIEW (awaiting Chrome Web Store review; not yet published)${warningSuffix}`;
  } else if (state === 'PUBLISHED') {
    summary = `Chrome Web Store publish response for item=${itemId}: state=PUBLISHED${warningSuffix}`;
  } else {
    summary = `Chrome Web Store publish response for item=${itemId}: state=${state} (publication is not assumed until Chrome approves)${warningSuffix}`;
  }
  return stripAllControlChars(summary);
}

async function runCli(argv = process.argv.slice(2)) {
  const [subcommand, target] = argv;
  if (subcommand === 'preflight') {
    const info = await preflight(target);
    const gitPart = info.git ? `, git=${info.git.branch}@${info.git.headSha.slice(0, 12)}` : '';
    console.log(`Chrome Web Store preflight OK (${info.command}): publisher=${info.publisherId}, item=${info.itemId}, auth=${info.authMode}${gitPart}`);
    return;
  }
  if (subcommand === 'status') {
    const res = await fetchStatus();
    console.log(formatStatusSummary(res));
    return;
  }
  if (subcommand === 'upload') {
    const res = await uploadPackage();
    const versionPart = res.crxVersion ? `, crxVersion=${stripAllControlChars(res.crxVersion)}` : '';
    const pollPart = res.polls > 0 ? `, polls=${res.polls}` : '';
    console.log(`Chrome Web Store upload SUCCEEDED: item=${res.itemId}, zip=${res.zipName}, sha256=${res.zipSha256}${versionPart}${pollPart} (draft updated; not submitted for review)`);
    return;
  }
  if (subcommand === 'publish') {
    const res = await publishItem();
    console.log(formatPublishSummary(res));
    return;
  }
  throw new Error('Usage: node tools/store-api.mjs <preflight <status|upload|publish>|status|upload|publish>');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await runCli();
  } catch (error) {
    const envSecrets = [
      process.env.CWS_ACCESS_TOKEN,
      process.env.CWS_CLIENT_SECRET,
      process.env.CWS_REFRESH_TOKEN,
      process.env.CWS_SERVICE_ACCOUNT_JSON,
    ];
    console.error(redactSecrets(error?.message || String(error), envSecrets));
    process.exitCode = 1;
  }
}
