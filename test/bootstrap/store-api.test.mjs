import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createVerify, generateKeyPairSync, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { execFileSync, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { root } from '../../tools/build.mjs';
import {
  DEFAULT_TOKEN_URL,
  SCOPE_READONLY,
  SCOPE_WRITE,
  fetchStatus,
  formatPublishSummary,
  formatStatusSummary,
  preflight,
  publishItem,
  redactSecrets,
  uploadPackage,
  verifyGitReleaseState,
  verifyPackageZip,
} from '../../tools/store-api.mjs';

const VALID_PUBLISHER_ID = 'pub_0123456789abcdef';
const VALID_ITEM_ID = 'abcdefghijklmnopabcdefghijklmnop';

// Ephemeral RSA and EC keypairs generated at runtime so no key material ever exists in source.
const { privateKey: TEST_PRIVATE_KEY, publicKey: TEST_PUBLIC_KEY } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
const { privateKey: TEST_EC_PRIVATE_KEY } = generateKeyPairSync('ec', {
  namedCurve: 'prime256v1',
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

function synthValue(prefix) {
  return `${prefix}-${randomBytes(8).toString('hex')}`;
}

const MOCK_HEAD_SHA = 'a'.repeat(40);
const MOCK_ORIGIN_SHA = 'a'.repeat(40);

function makeMockGit({
  insideWorkTree = 'true',
  status = '',
  branch = 'main',
  detached = false,
  headSha = MOCK_HEAD_SHA,
  originMainSha = MOCK_ORIGIN_SHA,
  missingOriginMain = false,
  isAncestor = true,
} = {}) {
  return args => {
    const cmd = args.join(' ');
    if (cmd === 'rev-parse --is-inside-work-tree') {
      if (insideWorkTree instanceof Error) throw insideWorkTree;
      return `${insideWorkTree}\n`;
    }
    if (cmd === 'status --porcelain --untracked-files=all') {
      if (status instanceof Error) throw status;
      return status;
    }
    if (cmd === 'symbolic-ref --short HEAD') {
      if (detached) throw new Error('fatal: ref HEAD is not a symbolic ref');
      return `${branch}\n`;
    }
    if (cmd === 'rev-parse --verify --quiet HEAD') {
      if (!headSha) throw new Error('fatal: Needed a single revision');
      return `${headSha}\n`;
    }
    if (cmd === 'rev-parse --verify --quiet refs/remotes/origin/main') {
      if (missingOriginMain) throw new Error('fatal: Needed a single revision');
      return `${originMainSha}\n`;
    }
    if (cmd === 'merge-base --is-ancestor HEAD refs/remotes/origin/main') {
      if (!isAncestor) throw new Error('exit status 1');
      return '';
    }
    throw new Error(`Unexpected git command in mock: git ${cmd}`);
  };
}

function makeServiceAccount(overrides = {}) {
  return {
    type: 'service_account',
    client_email: 'cws-deployer@example.iam.gserviceaccount.com',
    private_key_id: 'ephemeral-test-kid',
    private_key: TEST_PRIVATE_KEY,
    token_uri: DEFAULT_TOKEN_URL,
    ...overrides,
  };
}

async function startMockServer(handler) {
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    try {
      await handler(req, res, body);
    } catch (error) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: { message: error.message } }));
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    async close() {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    },
  };
}

async function createScratchPackage(version = '0.1.2', payload = Buffer.from('PK\x03\x04pinster-test-zip-bytes')) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pinster-cws-pkg-'));
  await mkdir(path.join(dir, 'extension'), { recursive: true });
  await mkdir(path.join(dir, 'dist'), { recursive: true });
  await writeFile(path.join(dir, 'extension/manifest.json'), `${JSON.stringify({ manifest_version: 3, name: 'Pinster', version })}\n`);
  const zipName = `pinster-${version}.zip`;
  const zipPath = path.join(dir, 'dist', zipName);
  const sha = createHash('sha256').update(payload).digest('hex');
  await writeFile(zipPath, payload);
  await writeFile(`${zipPath}.sha256`, `${sha}  ${zipName}\n`);
  return { dir, zipName, zipPath, sha, payload };
}

test('preflight fails closed on missing IDs, invalid item ID, missing/partial auth, and non-HTTPS token_uri', async () => {
  const token = synthValue('tok');

  await assert.rejects(
    () => preflight('status', { env: {} }),
    error => /Missing CWS_PUBLISHER_ID/.test(error.message)
      && /Missing CWS_ITEM_ID/.test(error.message)
      && /Missing authentication credentials/.test(error.message)
  );

  await assert.rejects(
    () => preflight('status', {
      env: { CWS_PUBLISHER_ID: 'bad/publisher', CWS_ITEM_ID: 'not-valid-item-id', CWS_ACCESS_TOKEN: token },
    }),
    error => /Invalid CWS_PUBLISHER_ID/.test(error.message) && /Invalid CWS_ITEM_ID/.test(error.message)
  );

  // Partial OAuth refresh credentials must fail closed naming missing vars.
  await assert.rejects(
    () => preflight('upload', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_CLIENT_ID: synthValue('cid'),
      },
      runGit: makeMockGit(),
    }),
    error => /Incomplete OAuth 2\.0 refresh credentials/.test(error.message)
      && error.message.includes('CWS_CLIENT_SECRET')
      && error.message.includes('CWS_REFRESH_TOKEN')
  );

  // Reject dual service-account configuration.
  await assert.rejects(
    () => preflight('publish', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_SERVICE_ACCOUNT_FILE: '/tmp/nonexistent-sa.json',
        CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount()),
      },
      runGit: makeMockGit(),
    }),
    /Set only one of CWS_SERVICE_ACCOUNT_FILE or CWS_SERVICE_ACCOUNT_JSON/
  );

  // D4: Reject path-traversal publisher IDs ('.', '..', embedded '..', leading dot).
  for (const badPublisher of ['.', '..', 'pub..id', '.hidden']) {
    await assert.rejects(
      () => preflight('status', {
        env: { CWS_PUBLISHER_ID: badPublisher, CWS_ITEM_ID: VALID_ITEM_ID, CWS_ACCESS_TOKEN: token },
      }),
      /Invalid CWS_PUBLISHER_ID/,
      `Expected preflight to reject CWS_PUBLISHER_ID=${badPublisher}`
    );
  }

  // D2: Reject non-HTTPS and non-Google HTTPS token_uri in service account JSON.
  await assert.rejects(
    () => preflight('status', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount({ token_uri: 'http://oauth2.googleapis.com/token' })),
      },
    }),
    /Refusing non-HTTPS/
  );
  await assert.rejects(
    () => preflight('status', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount({ token_uri: 'https://attacker.example/steal-jwt' })),
      },
    }),
    /not an allowed Google token host/
  );
  await assert.rejects(
    () => fetchStatus({
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount({ token_uri: 'https://attacker.example/steal-jwt' })),
      },
      fetchImpl: async () => { throw new Error('Should never perform network request for disallowed token_uri'); },
    }),
    /not an allowed Google token host/
  );

  // D5: Reject non-RSA private keys (e.g. EC P-256) in preflight before build/test chain runs.
  await assert.rejects(
    () => preflight('upload', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount({ private_key: TEST_EC_PRIVATE_KEY })),
      },
      runGit: makeMockGit(),
    }),
    /RSA private key/
  );
});

test('preflight accepts all three auth modes in precedence order without exposing secrets', async () => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'pinster-cws-sa-'));
  try {
    const saFile = path.join(scratch, 'sa.json');
    await writeFile(saFile, JSON.stringify(makeServiceAccount()));

    const mode1 = await preflight('status', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_ACCESS_TOKEN: synthValue('tok'),
      },
    });
    assert.deepEqual(mode1, {
      command: 'status',
      publisherId: VALID_PUBLISHER_ID,
      itemId: VALID_ITEM_ID,
      scope: SCOPE_READONLY,
      authMode: 'access_token',
    });

    const mode2File = await preflight('upload', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_SERVICE_ACCOUNT_FILE: saFile,
      },
      runGit: makeMockGit(),
    });
    assert.equal(mode2File.authMode, 'service_account');
    assert.equal(mode2File.scope, SCOPE_WRITE);
    assert.deepEqual(mode2File.git, { branch: 'main', headSha: MOCK_HEAD_SHA, originMainSha: MOCK_ORIGIN_SHA });

    const mode2Inline = await preflight('publish', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount()),
      },
      runGit: makeMockGit(),
    });
    assert.equal(mode2Inline.authMode, 'service_account');
    assert.equal(mode2Inline.scope, SCOPE_WRITE);
    assert.deepEqual(mode2Inline.git, { branch: 'main', headSha: MOCK_HEAD_SHA, originMainSha: MOCK_ORIGIN_SHA });

    const mode3 = await preflight('status', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_CLIENT_ID: synthValue('cid'),
        CWS_CLIENT_SECRET: synthValue('csec'),
        CWS_REFRESH_TOKEN: synthValue('rtok'),
      },
    });
    assert.equal(mode3.authMode, 'oauth_refresh');
    assert.equal(mode3.scope, SCOPE_READONLY);

    // Explicit allowlist check: accounts.google.com is also accepted as a Google token_uri.
    const accountsHost = await preflight('status', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount({ token_uri: 'https://accounts.google.com/o/oauth2/token' })),
      },
    });
    assert.equal(accountsHost.authMode, 'service_account');

    // Genuine precedence check when multiple auth modes are simultaneously present:
    // Mode 1 (CWS_ACCESS_TOKEN) > Mode 2 (Service Account) > Mode 3 (OAuth Refresh).
    const allThree = await preflight('upload', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_ACCESS_TOKEN: synthValue('tok'),
        CWS_SERVICE_ACCOUNT_FILE: saFile,
        CWS_CLIENT_ID: synthValue('cid'),
        CWS_CLIENT_SECRET: synthValue('csec'),
        CWS_REFRESH_TOKEN: synthValue('rtok'),
      },
      runGit: makeMockGit(),
    });
    assert.equal(allThree.authMode, 'access_token');

    const saOverOauth = await preflight('upload', {
      env: {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_SERVICE_ACCOUNT_FILE: saFile,
        CWS_CLIENT_ID: synthValue('cid'),
        CWS_CLIENT_SECRET: synthValue('csec'),
        CWS_REFRESH_TOKEN: synthValue('rtok'),
      },
      runGit: makeMockGit(),
    });
    assert.equal(saOverOauth.authMode, 'service_account');
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});

test('service account RS256 JWT signs with verifiable signature and uses readonly scope for status and write scope for publish', async () => {
  const mintedTokens = [];
  const jwtClaims = [];
  const server = await startMockServer((req, res, body) => {
    if (req.url === '/token' && req.method === 'POST') {
      const params = new URLSearchParams(body.toString('utf8'));
      assert.equal(params.get('grant_type'), 'urn:ietf:params:oauth:grant-type:jwt-bearer');
      const assertion = params.get('assertion');
      const [encodedHeader, encodedPayload, encodedSig] = assertion.split('.');
      const header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString('utf8'));
      const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
      assert.equal(header.alg, 'RS256');
      assert.equal(header.typ, 'JWT');
      assert.equal(header.kid, 'ephemeral-test-kid');

      const verifier = createVerify('RSA-SHA256');
      verifier.update(`${encodedHeader}.${encodedPayload}`);
      verifier.end();
      assert.equal(verifier.verify(TEST_PUBLIC_KEY, Buffer.from(encodedSig, 'base64url')), true, 'JWT RS256 signature must verify');
      assert.equal(payload.iss, 'cws-deployer@example.iam.gserviceaccount.com');
      assert.equal(payload.sub, undefined, 'OAuth2 service account JWT must omit sub without domain-wide delegation');
      assert.equal(payload.aud, `${server.baseUrl}/token`);
      assert.equal(payload.exp - payload.iat, 3600);
      jwtClaims.push(payload);

      const minted = synthValue('minted');
      mintedTokens.push(minted);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ access_token: minted, token_type: 'Bearer', expires_in: 3600 }));
      return;
    }

    if (req.url === `/v2/publishers/${VALID_PUBLISHER_ID}/items/${VALID_ITEM_ID}:fetchStatus` && req.method === 'GET') {
      assert.equal(req.headers.authorization, `Bearer ${mintedTokens.at(-1)}`);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        itemId: VALID_ITEM_ID,
        publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: '0.1.1' }] },
        submittedItemRevisionStatus: { state: 'PENDING_REVIEW', distributionChannels: [{ crxVersion: '0.1.2' }] },
        lastAsyncUploadState: 'SUCCEEDED',
      }));
      return;
    }

    if (req.url === `/v2/publishers/${VALID_PUBLISHER_ID}/items/${VALID_ITEM_ID}:publish` && req.method === 'POST') {
      assert.equal(req.headers.authorization, `Bearer ${mintedTokens.at(-1)}`);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ itemId: VALID_ITEM_ID, state: 'PENDING_REVIEW' }));
      return;
    }

    res.statusCode = 404;
    res.end();
  });

  try {
    const env = {
      CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
      CWS_ITEM_ID: VALID_ITEM_ID,
      CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount()),
    };

    const statusRes = await fetchStatus({ env, apiBase: server.baseUrl, tokenUrl: `${server.baseUrl}/token` });
    assert.equal(statusRes.status.lastAsyncUploadState, 'SUCCEEDED');
    assert.match(formatStatusSummary(statusRes), /published=PUBLISHED\(v0\.1\.1\)/);
    assert.match(formatStatusSummary(statusRes), /submitted=PENDING_REVIEW\(v0\.1\.2\)/);

    const publishRes = await publishItem({ env, apiBase: server.baseUrl, tokenUrl: `${server.baseUrl}/token`, runGit: makeMockGit() });
    assert.equal(publishRes.state, 'PENDING_REVIEW');
    assert.match(formatPublishSummary(publishRes), /PENDING_REVIEW.*not yet published/i);

    const publishWithWarnings = formatPublishSummary({
      itemId: VALID_ITEM_ID,
      state: 'PENDING_REVIEW',
      result: {
        state: 'PENDING_REVIEW',
        warningInfo: {
          warnings: [{ warningCode: 'WARN_TEST', warningMessage: 'Review may take extra time' }],
        },
      },
    });
    assert.match(publishWithWarnings, /WARN_TEST/);
    assert.match(publishWithWarnings, /Review may take extra time/);

    assert.equal(jwtClaims.length, 2);
    assert.equal(jwtClaims[0].scope, SCOPE_READONLY);
    assert.equal(jwtClaims[1].scope, SCOPE_WRITE);
  } finally {
    await server.close();
  }
});

test('OAuth 2.0 refresh token exchanges credentials and calls :fetchStatus', async () => {
  const clientId = synthValue('cid');
  const clientSecret = synthValue('csec');
  const refreshToken = synthValue('rtok');
  const mintedToken = synthValue('oauth-tok');

  const server = await startMockServer((req, res, body) => {
    if (req.url === '/oauth-token' && req.method === 'POST') {
      const params = new URLSearchParams(body.toString('utf8'));
      assert.equal(params.get('grant_type'), 'refresh_token');
      assert.equal(params.get('client_id'), clientId);
      assert.equal(params.get('client_secret'), clientSecret);
      assert.equal(params.get('refresh_token'), refreshToken);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ access_token: mintedToken, token_type: 'Bearer' }));
      return;
    }
    if (req.url === `/v2/publishers/${VALID_PUBLISHER_ID}/items/${VALID_ITEM_ID}:fetchStatus` && req.method === 'GET') {
      assert.equal(req.headers.authorization, `Bearer ${mintedToken}`);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ itemId: VALID_ITEM_ID, lastAsyncUploadState: 'SUCCEEDED' }));
      return;
    }
    res.statusCode = 404;
    res.end();
  });

  try {
    const env = {
      CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
      CWS_ITEM_ID: VALID_ITEM_ID,
      CWS_CLIENT_ID: clientId,
      CWS_CLIENT_SECRET: clientSecret,
      CWS_REFRESH_TOKEN: refreshToken,
    };
    const res = await fetchStatus({ env, apiBase: server.baseUrl, tokenUrl: `${server.baseUrl}/oauth-token` });
    assert.equal(res.authMode, 'oauth_refresh');
    assert.equal(res.status.itemId, VALID_ITEM_ID);
  } finally {
    await server.close();
  }
});

test('uploadPackage verifies ZIP SHA256, uploads exact bytes, and polls IN_PROGRESS until SUCCEEDED', async () => {
  const pkg = await createScratchPackage('0.1.2');
  const accessToken = synthValue('upload-tok');
  let receivedUploadBytes = null;
  let pollCount = 0;

  const server = await startMockServer((req, res, body) => {
    if (req.url === `/upload/v2/publishers/${VALID_PUBLISHER_ID}/items/${VALID_ITEM_ID}:upload` && req.method === 'POST') {
      assert.equal(req.headers.authorization, `Bearer ${accessToken}`);
      assert.equal(req.headers['x-goog-upload-file-name'], 'pinster-0.1.2.zip');
      receivedUploadBytes = body;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ itemId: VALID_ITEM_ID, uploadState: 'IN_PROGRESS', crxVersion: '0.1.2' }));
      return;
    }
    if (req.url === `/v2/publishers/${VALID_PUBLISHER_ID}/items/${VALID_ITEM_ID}:fetchStatus` && req.method === 'GET') {
      assert.equal(req.headers.authorization, `Bearer ${accessToken}`);
      pollCount += 1;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        itemId: VALID_ITEM_ID,
        lastAsyncUploadState: pollCount < 2 ? 'IN_PROGRESS' : 'SUCCEEDED',
      }));
      return;
    }
    res.statusCode = 404;
    res.end();
  });

  try {
    const env = {
      CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
      CWS_ITEM_ID: VALID_ITEM_ID,
      CWS_ACCESS_TOKEN: accessToken,
    };
    const res = await uploadPackage({
      env,
      rootDir: pkg.dir,
      runGit: makeMockGit(),
      apiBase: server.baseUrl,
      pollIntervalMs: 1,
      maxPolls: 5,
    });
    assert.equal(res.uploadState, 'SUCCEEDED');
    assert.equal(res.zipSha256, pkg.sha);
    assert.equal(res.polls, 2);
    assert(receivedUploadBytes.equals(pkg.payload), 'Uploaded ZIP bytes must match local archive byte-for-byte');
  } finally {
    await server.close();
    await rm(pkg.dir, { recursive: true, force: true });
  }
});

test('uploadPackage fails on corrupt .sha256 sidecar, FAILED upload state, and polling timeout', async () => {
  const pkg = await createScratchPackage('0.1.2');
  const accessToken = synthValue('fail-tok');
  let mode = 'failed';

  const server = await startMockServer((req, res) => {
    if (req.url.endsWith(':upload')) {
      res.setHeader('Content-Type', 'application/json');
      if (mode === 'failed') {
        res.end(JSON.stringify({ itemId: VALID_ITEM_ID, uploadState: 'FAILED', itemError: [{ error_detail: 'bad manifest' }] }));
      } else {
        res.end(JSON.stringify({ itemId: VALID_ITEM_ID, uploadState: 'IN_PROGRESS' }));
      }
      return;
    }
    if (req.url.endsWith(':fetchStatus')) {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ itemId: VALID_ITEM_ID, lastAsyncUploadState: mode === 'async-failed' ? 'FAILED' : 'IN_PROGRESS' }));
      return;
    }
    res.statusCode = 404;
    res.end();
  });

  try {
    const env = {
      CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
      CWS_ITEM_ID: VALID_ITEM_ID,
      CWS_ACCESS_TOKEN: accessToken,
    };

    // Immediate FAILED response
    mode = 'failed';
    await assert.rejects(
      () => uploadPackage({ env, rootDir: pkg.dir, runGit: makeMockGit(), apiBase: server.baseUrl, pollIntervalMs: 1, maxPolls: 2 }),
      /upload did not succeed.*FAILED/
    );

    // Async FAILED response during polling
    mode = 'async-failed';
    await assert.rejects(
      () => uploadPackage({ env, rootDir: pkg.dir, runGit: makeMockGit(), apiBase: server.baseUrl, pollIntervalMs: 1, maxPolls: 2 }),
      /failed during async processing.*FAILED/
    );

    // Polling timeout
    mode = 'timeout';
    await assert.rejects(
      () => uploadPackage({ env, rootDir: pkg.dir, runGit: makeMockGit(), apiBase: server.baseUrl, pollIntervalMs: 1, maxPolls: 2 }),
      /timed out after 2 status polls/
    );

    // Corrupt .sha256 sidecar rejected before any upload call
    await writeFile(`${pkg.zipPath}.sha256`, `${'0'.repeat(64)}  ${pkg.zipName}\n`);
    await assert.rejects(
      () => verifyPackageZip(pkg.dir),
      /ZIP SHA256 mismatch/
    );
  } finally {
    await server.close();
    await rm(pkg.dir, { recursive: true, force: true });
  }
});

test('error redaction strips access tokens, refresh tokens, client secrets, and private keys from API failures', async () => {
  const accessToken = synthValue('secret-bearer');
  const clientSecret = synthValue('secret-client');
  const refreshToken = synthValue('secret-refresh');

  const server = await startMockServer((req, res) => {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({
      error: `Auth failed for Bearer ${accessToken} with client_secret=${clientSecret} refresh_token=${refreshToken}`,
      access_token: accessToken,
      private_key: TEST_PRIVATE_KEY,
    }));
  });

  try {
    await assert.rejects(
      () => publishItem({
        env: {
          CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
          CWS_ITEM_ID: VALID_ITEM_ID,
          CWS_ACCESS_TOKEN: accessToken,
        },
        runGit: makeMockGit(),
        apiBase: server.baseUrl,
      }),
      error => {
        assert(!error.message.includes(accessToken), 'Access token must be redacted from error');
        assert(!error.message.includes('PRIVATE KEY'), 'Private key must be redacted from error');
        assert(error.message.includes('[REDACTED]'), 'Redaction marker should appear');
        return true;
      }
    );

    const scrubbed = redactSecrets(
      `Authorization: Bearer ${accessToken} client_secret=${clientSecret} refresh_token=${refreshToken}`,
      [accessToken, clientSecret, refreshToken]
    );
    assert(!scrubbed.includes(accessToken));
    assert(!scrubbed.includes(clientSecret));
    assert(!scrubbed.includes(refreshToken));
  } finally {
    await server.close();
  }
});

test('CLI preflight fails closed with actionable stderr when env vars are unset', () => {
  const result = spawnSync(process.execPath, [path.join(root, 'tools/store-api.mjs'), 'preflight', 'upload'], {
    cwd: root,
    env: { PATH: process.env.PATH },
    encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Missing CWS_PUBLISHER_ID/);
  assert.match(result.stderr, /Missing CWS_ITEM_ID/);
  assert.match(result.stderr, /CWS_ACCESS_TOKEN/);
  assert.match(result.stderr, /CWS_SERVICE_ACCOUNT_FILE/);
  assert.match(result.stderr, /CWS_REFRESH_TOKEN/);
});

test('API and token hosts cannot be redirected via env vars, non-loopback HTTP overrides are refused, and fetch passes AbortSignal', async () => {
  const token = synthValue('host-guard');
  let requestedUrl = null;
  let receivedSignal = null;
  let receivedRedirect = null;
  const captureFetch = async (url, init) => {
    requestedUrl = url;
    receivedSignal = init?.signal;
    receivedRedirect = init?.redirect;
    return {
      ok: true,
      status: 200,
      async text() { return JSON.stringify({ itemId: VALID_ITEM_ID }); },
    };
  };

  await fetchStatus({
    env: {
      CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
      CWS_ITEM_ID: VALID_ITEM_ID,
      CWS_ACCESS_TOKEN: token,
      CWS_API_BASE: 'http://evil.example.com',
      CWS_TOKEN_URL: 'http://evil.example.com/token',
    },
    fetchImpl: captureFetch,
  });
  assert.equal(
    requestedUrl,
    `https://chromewebstore.googleapis.com/v2/publishers/${VALID_PUBLISHER_ID}/items/${VALID_ITEM_ID}:fetchStatus`
  );
  assert(receivedSignal instanceof AbortSignal, 'fetch requests must pass an AbortSignal timeout');
  assert.equal(receivedRedirect, 'error', 'fetch requests must set redirect: error');

  await assert.rejects(
    () => fetchStatus({
      env: { CWS_PUBLISHER_ID: VALID_PUBLISHER_ID, CWS_ITEM_ID: VALID_ITEM_ID, CWS_ACCESS_TOKEN: token },
      apiBase: 'http://evil.example.com',
      fetchImpl: captureFetch,
    }),
    /only https:\/\/ or loopback http:\/\/ is permitted/
  );
});

test('malformed HTTP 200 JSON from token endpoints fails cleanly without leaking raw body or secrets', async () => {
  const clientSecret = synthValue('csec-html');
  const refreshToken = synthValue('rtok-html');
  const server = await startMockServer((_req, res) => {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html');
    res.end(`<html><body>proxy error echoing ${clientSecret} and ${refreshToken}</body></html>`);
  });

  try {
    await assert.rejects(
      () => fetchStatus({
        env: {
          CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
          CWS_ITEM_ID: VALID_ITEM_ID,
          CWS_CLIENT_ID: synthValue('cid'),
          CWS_CLIENT_SECRET: clientSecret,
          CWS_REFRESH_TOKEN: refreshToken,
        },
        apiBase: server.baseUrl,
        tokenUrl: `${server.baseUrl}/token`,
      }),
      error => {
        assert.match(error.message, /invalid JSON/i);
        assert(!error.message.includes('<html>'), 'Must not leak raw HTML body in error');
        assert(!error.message.includes(clientSecret), 'Must not leak client secret');
        assert(!error.message.includes(refreshToken), 'Must not leak refresh token');
        return true;
      }
    );

    await assert.rejects(
      () => fetchStatus({
        env: {
          CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
          CWS_ITEM_ID: VALID_ITEM_ID,
          CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount()),
        },
        apiBase: server.baseUrl,
        tokenUrl: `${server.baseUrl}/token`,
      }),
      error => {
        assert.match(error.message, /invalid JSON/i);
        assert(!error.message.includes('<html>'), 'Must not leak raw HTML body in error');
        return true;
      }
    );
  } finally {
    await server.close();
  }
});

test('SEC-001: HTTP 307/302 redirects on token and API endpoints fail closed without contacting redirect target', async () => {
  let targetHits = 0;
  const redirectTarget = await startMockServer((_req, res) => {
    targetHits += 1;
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ access_token: 'should-never-be-reached', itemId: VALID_ITEM_ID }));
  });

  let redirectStatus = 307;
  const redirector = await startMockServer((_req, res) => {
    res.statusCode = redirectStatus;
    res.setHeader('Location', `${redirectTarget.baseUrl}/steal`);
    res.end();
  });

  const pkg = await createScratchPackage('0.1.2');
  try {
    for (const statusCode of [307, 302]) {
      redirectStatus = statusCode;

      // Token endpoint redirect — service account
      await assert.rejects(
        () => fetchStatus({
          env: {
            CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
            CWS_ITEM_ID: VALID_ITEM_ID,
            CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount()),
          },
          apiBase: redirector.baseUrl,
          tokenUrl: `${redirector.baseUrl}/token`,
        }),
        /Service account token exchange failed/
      );

      // Token endpoint redirect — OAuth refresh
      await assert.rejects(
        () => fetchStatus({
          env: {
            CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
            CWS_ITEM_ID: VALID_ITEM_ID,
            CWS_CLIENT_ID: synthValue('cid'),
            CWS_CLIENT_SECRET: synthValue('csec'),
            CWS_REFRESH_TOKEN: synthValue('rtok'),
          },
          apiBase: redirector.baseUrl,
          tokenUrl: `${redirector.baseUrl}/token`,
        }),
        /OAuth token refresh failed/
      );

      // API endpoint redirects — :fetchStatus, :upload, :publish
      const bearerEnv = {
        CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
        CWS_ITEM_ID: VALID_ITEM_ID,
        CWS_ACCESS_TOKEN: synthValue('tok'),
      };
      await assert.rejects(
        () => fetchStatus({ env: bearerEnv, apiBase: redirector.baseUrl }),
        /Chrome Web Store API request failed/
      );
      await assert.rejects(
        () => uploadPackage({ env: bearerEnv, rootDir: pkg.dir, runGit: makeMockGit(), apiBase: redirector.baseUrl }),
        /Chrome Web Store API request failed/
      );
      await assert.rejects(
        () => publishItem({ env: bearerEnv, runGit: makeMockGit(), apiBase: redirector.baseUrl }),
        /Chrome Web Store API request failed/
      );
    }

    assert.equal(targetHits, 0, 'Redirect target server must receive 0 requests');
  } finally {
    await redirector.close();
    await redirectTarget.close();
    await rm(pkg.dir, { recursive: true, force: true });
  }
});

test('SEC-001: preflight rejects non-canonical Google token_uri paths, ports, queries, fragments, and credentials', async () => {
  const disallowedUris = [
    'https://accounts.google.com/ServiceLogin?continue=https://attacker.example',
    'https://oauth2.googleapis.com:8443/token',
    'https://oauth2.googleapis.com/token?foo=1',
    'https://oauth2.googleapis.com/token#frag',
    'https://user:pass@oauth2.googleapis.com/token',
    'https://oauth2.googleapis.com/other',
  ];

  for (const tokenUri of disallowedUris) {
    await assert.rejects(
      () => preflight('upload', {
        env: {
          CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
          CWS_ITEM_ID: VALID_ITEM_ID,
          CWS_SERVICE_ACCOUNT_JSON: JSON.stringify(makeServiceAccount({ token_uri: tokenUri })),
        },
        runGit: makeMockGit(),
      }),
      error => /token_uri/.test(error.message),
      `Expected preflight to reject non-canonical token_uri: ${tokenUri}`
    );
  }
});

test('hardening: rejects control chars in CWS_ACCESS_TOKEN, strips terminal escapes, redacts URL-encoded secrets & body-read errors, and rejects symlinks in verifyPackageZip', async () => {
  // 1. ASCII control chars rejected in CWS_ACCESS_TOKEN
  for (const badToken of ['tok\x00null', 'tok\x1besc', 'tok\x7fdel']) {
    await assert.rejects(
      () => preflight('status', {
        env: { CWS_PUBLISHER_ID: VALID_PUBLISHER_ID, CWS_ITEM_ID: VALID_ITEM_ID, CWS_ACCESS_TOKEN: badToken },
      }),
      /Invalid CWS_ACCESS_TOKEN/
    );
  }

  // 2. Control characters stripped in redactSecrets and printed summaries; URL-encoded secrets scrubbed
  const specialSecret = `sec+${randomBytes(4).toString('hex')}/val=1`;
  const encodedSecret = encodeURIComponent(specialSecret);
  const scrubbed = redactSecrets(`err \x1b[31mred\x1b[0m \x07 ${encodedSecret} \x9bcsi`, [specialSecret]);
  assert(!scrubbed.includes('\x1b'), 'ESC control character must be stripped');
  assert(!scrubbed.includes('\x07'), 'BEL control character must be stripped');
  assert(!scrubbed.includes('\x9b'), 'C1 CSI control character must be stripped');
  assert(!scrubbed.includes(encodedSecret), 'URL-encoded secret variant must be redacted');

  const safeStatus = formatStatusSummary({
    itemId: VALID_ITEM_ID,
    status: { publishedItemRevisionStatus: { state: 'PUBLISHED\x1b[31m', distributionChannels: [{ crxVersion: '0.1.2\x07' }] } },
  });
  assert(!/[\u0000-\u001f\u007f-\u009f]/.test(safeStatus), 'Status summary must not contain terminal control chars');

  const safePublish = formatPublishSummary({
    itemId: VALID_ITEM_ID,
    state: 'PENDING_REVIEW',
    result: { warningInfo: { warnings: [{ warningCode: 'WARN\x1b[2J', warningMessage: 'msg\x07' }] } },
  });
  assert(!/[\u0000-\u001f\u007f-\u009f]/.test(safePublish), 'Publish summary must not contain terminal control chars');

  // 3. apiRequest wraps response.text() read failures with redaction
  const secretTok = synthValue('read-fail');
  await assert.rejects(
    () => fetchStatus({
      env: { CWS_PUBLISHER_ID: VALID_PUBLISHER_ID, CWS_ITEM_ID: VALID_ITEM_ID, CWS_ACCESS_TOKEN: secretTok },
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        async text() { throw new Error(`stream reset carrying ${secretTok}`); },
      }),
    }),
    error => {
      assert(!error.message.includes(secretTok), 'Secret must be redacted on response.text() error');
      assert(error.message.includes('[REDACTED]'));
      return true;
    }
  );

  // 4. verifyPackageZip rejects symlinks for manifest.json, ZIP, and .sha256
  const pkg = await createScratchPackage('0.1.2');
  const outside = await mkdtemp(path.join(os.tmpdir(), 'pinster-cws-sym-'));
  try {
    const externalZip = path.join(outside, 'external.zip');
    await writeFile(externalZip, pkg.payload);
    await rm(pkg.zipPath);
    await symlink(externalZip, pkg.zipPath);
    await assert.rejects(() => verifyPackageZip(pkg.dir), /Symlink|regular file/i);
  } finally {
    await rm(pkg.dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test('Taskfile.yml enforces store preconditions and exact store-upload / store-publish dependency chains', async () => {
  const taskfile = await readFile(path.join(root, 'Taskfile.yml'), 'utf8');

  function extractTaskBlock(name) {
    const pattern = new RegExp(`^  ${name}:\\n((?:    .*\\n?)*)`, 'm');
    const match = taskfile.match(pattern);
    assert(match, `Missing task "${name}" in Taskfile.yml`);
    return match[1];
  }

  function extractCmds(block) {
    const cmdsSection = block.match(/^    cmds:\n((?:      - .+\n?)+)/m);
    assert(cmdsSection, 'Missing multiline cmds: block');
    return [...cmdsSection[1].matchAll(/^      - (.+)$/gm)].map(m => m[1].trim());
  }

  for (const name of ['store-icons', 'store-screenshots', 'store-check', 'store-prepare']) {
    const block = extractTaskBlock(name);
    assert(block.includes('test -d node_modules/puppeteer'), `${name} must require puppeteer installed`);
    assert(block.includes('Run bobp make install first'), `${name} must include actionable install message`);
  }

  const statusBlock = extractTaskBlock('store-status');
  assert(statusBlock.includes('node tools/store-api.mjs preflight status'));
  assert(statusBlock.includes('node tools/store-api.mjs status'));

  const uploadBlock = extractTaskBlock('store-upload');
  assert(uploadBlock.includes('test -d node_modules/puppeteer'));
  assert(uploadBlock.includes('node tools/store-api.mjs preflight upload'));
  assert(uploadBlock.includes('origin/main'), 'store-upload precondition message must document clean main / origin/main requirement');
  assert.deepEqual(extractCmds(uploadBlock), [
    'task lint',
    'task test',
    'task test-browser',
    'task security-scan',
    'task package',
    'task store-check',
    'node tools/store-api.mjs upload',
  ]);

  const publishBlock = extractTaskBlock('store-publish');
  assert(publishBlock.includes('test -d node_modules/puppeteer'));
  assert(publishBlock.includes('node tools/store-api.mjs preflight publish'));
  assert(publishBlock.includes('origin/main'), 'store-publish precondition message must document clean main / origin/main requirement');
  assert.deepEqual(extractCmds(publishBlock), [
    'task store-upload',
    'node tools/store-api.mjs publish',
  ]);
});

test('verifyGitReleaseState enforces clean merged main and blocks release operations while keeping status read-only', async () => {
  // 1. Clean main merged into origin/main passes for both 40-char SHA1 and 64-char SHA256 objects.
  const sha1 = '1'.repeat(40);
  assert.deepEqual(
    verifyGitReleaseState({ runGit: makeMockGit({ headSha: sha1, originMainSha: sha1 }) }),
    { branch: 'main', headSha: sha1, originMainSha: sha1 }
  );
  const sha256 = '2'.repeat(64);
  assert.deepEqual(
    verifyGitReleaseState({ runGit: makeMockGit({ headSha: sha256, originMainSha: sha256 }) }),
    { branch: 'main', headSha: sha256, originMainSha: sha256 }
  );

  // 2. Dirty working tree: modified tracked file AND untracked file fail closed.
  assert.throws(
    () => verifyGitReleaseState({ runGit: makeMockGit({ status: ' M README.md\n' }) }),
    /uncommitted or untracked changes.*README\.md/
  );
  assert.throws(
    () => verifyGitReleaseState({ runGit: makeMockGit({ status: '?? scratch-untracked.txt\n' }) }),
    /uncommitted or untracked changes.*scratch-untracked\.txt/
  );

  // 3. Feature branch (not main) fails closed.
  assert.throws(
    () => verifyGitReleaseState({ runGit: makeMockGit({ branch: 'feat/unmerged-work' }) }),
    /current branch is "feat\/unmerged-work", expected "main"/
  );

  // 4. Detached HEAD fails closed.
  assert.throws(
    () => verifyGitReleaseState({ runGit: makeMockGit({ detached: true }) }),
    /detached HEAD/
  );

  // 5. Unpushed commit ahead of origin/main fails closed.
  assert.throws(
    () => verifyGitReleaseState({ runGit: makeMockGit({ isAncestor: false }) }),
    /not merged into \/ pushed to "origin\/main"/
  );

  // 6. Missing refs/remotes/origin/main fails closed.
  assert.throws(
    () => verifyGitReleaseState({ runGit: makeMockGit({ missingOriginMain: true }) }),
    /refs\/remotes\/origin\/main.*does not exist/
  );

  // 7. Not inside a Git work tree fails closed (both error exit and 'false' output).
  assert.throws(
    () => verifyGitReleaseState({ runGit: makeMockGit({ insideWorkTree: new Error('fatal: not a git repository') }) }),
    /not inside a Git work tree/
  );
  assert.throws(
    () => verifyGitReleaseState({ runGit: makeMockGit({ insideWorkTree: 'false' }) }),
    /not inside a Git work tree/
  );

  // 8. Non-function runGit rejected defensively.
  assert.throws(
    () => verifyGitReleaseState({ runGit: 'bypass' }),
    /runGit must be a function/
  );

  // 9. Enforcement in preflight('upload'|'publish'), uploadPackage, and publishItem — zero network calls, no env-var bypass.
  const validEnvWithAttemptedBypass = {
    CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
    CWS_ITEM_ID: VALID_ITEM_ID,
    CWS_ACCESS_TOKEN: synthValue('git-guard-tok'),
    CWS_SKIP_GIT_CHECK: '1',
    CWS_SKIP_GIT_GUARD: '1',
    SKIP_GIT_CHECK: '1',
  };
  const dirtyGit = makeMockGit({ status: ' M tools/store-api.mjs\n' });
  const unpushedGit = makeMockGit({ isAncestor: false });
  const failOnFetch = async () => { throw new Error('Should never perform network call when Git release guard fails'); };

  await assert.rejects(
    () => preflight('upload', { env: validEnvWithAttemptedBypass, runGit: dirtyGit }),
    /Git release guard failed/
  );
  await assert.rejects(
    () => preflight('publish', { env: validEnvWithAttemptedBypass, runGit: unpushedGit }),
    /Git release guard failed/
  );
  await assert.rejects(
    () => uploadPackage({ env: validEnvWithAttemptedBypass, runGit: dirtyGit, fetchImpl: failOnFetch }),
    /Git release guard failed/
  );
  await assert.rejects(
    () => publishItem({ env: validEnvWithAttemptedBypass, runGit: unpushedGit, fetchImpl: failOnFetch }),
    /Git release guard failed/
  );

  // 10. preflight('upload') reports BOTH Git release failure AND missing env/credential config cleanly.
  await assert.rejects(
    () => preflight('upload', { env: {}, runGit: unpushedGit }),
    error => /Git release guard failed/.test(error.message)
      && /Missing CWS_PUBLISHER_ID/.test(error.message)
      && /Missing CWS_ITEM_ID/.test(error.message)
  );

  // 11. Read-only status (preflight('status') and fetchStatus()) does NOT enforce Git guard.
  const explodingGit = () => { throw new Error('Read-only status must not invoke Git release guard'); };
  const statusPreflight = await preflight('status', { env: validEnvWithAttemptedBypass, runGit: explodingGit });
  assert.equal(statusPreflight.command, 'status');
  assert.equal(statusPreflight.git, undefined);

  const statusResult = await fetchStatus({
    env: validEnvWithAttemptedBypass,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      async text() { return JSON.stringify({ itemId: VALID_ITEM_ID, lastAsyncUploadState: 'SUCCEEDED' }); },
    }),
  });
  assert.equal(statusResult.status.itemId, VALID_ITEM_ID);
});

test('verifyGitReleaseState and preflight enforce real git CLI state end-to-end in a temporary repo', async () => {
  const tmpRoot = await mkdtemp(path.join(os.tmpdir(), 'pinster-git-guard-'));
  const bareOrigin = path.join(tmpRoot, 'origin.git');
  const workRepo = path.join(tmpRoot, 'work');
  const cleanRepo = path.join(tmpRoot, 'clean-clone');
  const nonGitDir = path.join(tmpRoot, 'not-a-repo');
  const isolatedGitEnv = {
    PATH: process.env.PATH,
    HOME: tmpRoot,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_SYSTEM: '/dev/null',
  };
  const gitIn = (cwd, args) => execFileSync('git', args, {
    cwd,
    env: isolatedGitEnv,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await mkdir(bareOrigin, { recursive: true });
    await mkdir(workRepo, { recursive: true });
    await mkdir(nonGitDir, { recursive: true });

    // Non-Git directory fails closed.
    assert.throws(
      () => verifyGitReleaseState({ rootDir: nonGitDir }),
      /not inside a Git work tree/
    );

    // Initialize bare origin and working repo on main.
    gitIn(bareOrigin, ['init', '--bare', '--initial-branch=main']);
    gitIn(workRepo, ['init', '--initial-branch=main']);
    gitIn(workRepo, ['config', 'user.name', 'Test Operator']);
    gitIn(workRepo, ['config', 'user.email', 'test@example.com']);
    gitIn(workRepo, ['config', 'commit.gpgsign', 'false']);
    gitIn(workRepo, ['remote', 'add', 'origin', bareOrigin]);

    await writeFile(path.join(workRepo, '.gitignore'), 'build/\ndist/\n');
    await writeFile(path.join(workRepo, 'README.md'), 'initial\n');
    gitIn(workRepo, ['add', '.gitignore', 'README.md']);
    gitIn(workRepo, ['commit', '-m', 'Initial commit']);

    // Before pushing: refs/remotes/origin/main does not exist -> FAIL.
    assert.throws(
      () => verifyGitReleaseState({ rootDir: workRepo }),
      /refs\/remotes\/origin\/main.*does not exist/
    );

    // Push main to origin/main -> clean pushed main PASSES.
    gitIn(workRepo, ['push', '-u', 'origin', 'main']);
    const initialSha = gitIn(workRepo, ['rev-parse', 'HEAD']).trim();
    const cleanState = verifyGitReleaseState({ rootDir: workRepo });
    assert.deepEqual(cleanState, {
      branch: 'main',
      headSha: initialSha,
      originMainSha: initialSha,
    });

    // Gitignored build/ and dist/ artifacts (simulating task package) keep working tree clean -> PASS.
    await mkdir(path.join(workRepo, 'build'), { recursive: true });
    await mkdir(path.join(workRepo, 'dist'), { recursive: true });
    await writeFile(path.join(workRepo, 'build/package.json'), '{}\n');
    await writeFile(path.join(workRepo, 'dist/pinster-0.1.2.zip'), 'PK');
    assert.equal(verifyGitReleaseState({ rootDir: workRepo }).headSha, initialSha);

    // Modified tracked file -> FAIL.
    await writeFile(path.join(workRepo, 'README.md'), 'dirty modification\n');
    assert.throws(
      () => verifyGitReleaseState({ rootDir: workRepo }),
      /uncommitted or untracked changes.*README\.md/
    );
    gitIn(workRepo, ['checkout', '--', 'README.md']);

    // Untracked non-ignored file -> FAIL (even if repo config or GIT_CONFIG_* env sets status.showUntrackedFiles=no).
    const untrackedPath = path.join(workRepo, 'untracked.txt');
    await writeFile(untrackedPath, 'untracked\n');
    assert.throws(
      () => verifyGitReleaseState({ rootDir: workRepo }),
      /uncommitted or untracked changes.*untracked\.txt/
    );

    gitIn(workRepo, ['config', 'status.showUntrackedFiles', 'no']);
    try {
      assert.throws(
        () => verifyGitReleaseState({ rootDir: workRepo }),
        /uncommitted or untracked changes.*untracked\.txt/
      );
    } finally {
      gitIn(workRepo, ['config', '--unset', 'status.showUntrackedFiles']);
    }

    const savedGitConfigEnv = {
      GIT_CONFIG_COUNT: process.env.GIT_CONFIG_COUNT,
      GIT_CONFIG_KEY_0: process.env.GIT_CONFIG_KEY_0,
      GIT_CONFIG_VALUE_0: process.env.GIT_CONFIG_VALUE_0,
      GIT_CONFIG_PARAMETERS: process.env.GIT_CONFIG_PARAMETERS,
    };
    try {
      process.env.GIT_CONFIG_COUNT = '1';
      process.env.GIT_CONFIG_KEY_0 = 'status.showUntrackedFiles';
      process.env.GIT_CONFIG_VALUE_0 = 'no';
      process.env.GIT_CONFIG_PARAMETERS = "'status.showUntrackedFiles=no'";
      assert.throws(
        () => verifyGitReleaseState({ rootDir: workRepo }),
        /uncommitted or untracked changes.*untracked\.txt/
      );
    } finally {
      for (const [k, v] of Object.entries(savedGitConfigEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
    await rm(untrackedPath, { force: true });

    // Unpushed commit ahead of origin/main -> FAIL.
    await writeFile(path.join(workRepo, 'README.md'), 'second commit\n');
    gitIn(workRepo, ['add', 'README.md']);
    gitIn(workRepo, ['commit', '-m', 'Unpushed commit']);
    assert.throws(
      () => verifyGitReleaseState({ rootDir: workRepo }),
      /not merged into \/ pushed to "origin\/main"/
    );

    // Pushing brings origin/main up to date -> PASS.
    gitIn(workRepo, ['push', 'origin', 'main']);
    const secondSha = gitIn(workRepo, ['rev-parse', 'HEAD']).trim();
    assert.deepEqual(verifyGitReleaseState({ rootDir: workRepo }), {
      branch: 'main',
      headSha: secondSha,
      originMainSha: secondSha,
    });

    // Clone a clean copy to verify GIT_DIR env spoofing cannot bypass a dirty/feature repo.
    gitIn(tmpRoot, ['clone', bareOrigin, cleanRepo]);

    // Detached HEAD -> FAIL.
    gitIn(workRepo, ['checkout', '--detach', 'HEAD']);
    assert.throws(
      () => verifyGitReleaseState({ rootDir: workRepo }),
      /detached HEAD/
    );

    // Feature branch (even when pointing at pushed commit) -> FAIL.
    gitIn(workRepo, ['checkout', '-b', 'feat/unmerged', 'main']);
    assert.throws(
      () => verifyGitReleaseState({ rootDir: workRepo }),
      /current branch is "feat\/unmerged", expected "main"/
    );

    // Attempted GIT_DIR / GIT_WORK_TREE override toward clean clone must NOT bypass guard.
    const prevGitDir = process.env.GIT_DIR;
    const prevGitWorkTree = process.env.GIT_WORK_TREE;
    try {
      process.env.GIT_DIR = path.join(cleanRepo, '.git');
      process.env.GIT_WORK_TREE = cleanRepo;
      assert.throws(
        () => verifyGitReleaseState({ rootDir: workRepo }),
        /current branch is "feat\/unmerged", expected "main"/
      );
    } finally {
      if (prevGitDir === undefined) delete process.env.GIT_DIR;
      else process.env.GIT_DIR = prevGitDir;
      if (prevGitWorkTree === undefined) delete process.env.GIT_WORK_TREE;
      else process.env.GIT_WORK_TREE = prevGitWorkTree;
    }

    // End-to-end preflight: read-only status succeeds on dirty feature branch; upload & publish fail closed.
    await writeFile(path.join(workRepo, 'README.md'), 'feature edit\n');
    const validEnv = {
      CWS_PUBLISHER_ID: VALID_PUBLISHER_ID,
      CWS_ITEM_ID: VALID_ITEM_ID,
      CWS_ACCESS_TOKEN: synthValue('real-git-tok'),
    };
    const statusOk = await preflight('status', { env: validEnv, rootDir: workRepo });
    assert.equal(statusOk.command, 'status');
    await assert.rejects(
      () => preflight('upload', { env: validEnv, rootDir: workRepo }),
      /Git release guard failed/
    );
    await assert.rejects(
      () => preflight('publish', { env: validEnv, rootDir: workRepo }),
      /Git release guard failed/
    );
  } finally {
    await rm(tmpRoot, { recursive: true, force: true });
  }
});
