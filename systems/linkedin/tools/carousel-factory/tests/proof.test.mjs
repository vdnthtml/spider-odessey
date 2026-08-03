import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isPortableRelativePath, readContainedRegularFile } from '../src/safe-files.mjs';
import { verifySourceProofArtifacts } from '../src/proof.mjs';
import { validRegistry, validSpec } from './fixtures.mjs';

function digest(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function evidenceFixture(t) {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-evidence-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const spec = validSpec();
  const registry = validRegistry(spec);
  for (const proof of registry.carousels['LP-002'].proofs) {
    const filePath = path.join(root, ...proof.relativePath.split('/'));
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const buffer = Buffer.from(`trusted ${proof.id}`);
    await fs.writeFile(filePath, buffer);
    proof.sha256 = digest(buffer);
    proof.bytes = buffer.byteLength;
  }
  return { root, spec, registry };
}

test('proof verification uses only trusted registry paths, hashes, status, and permitted use', async (t) => {
  const { root, spec, registry } = await evidenceFixture(t);
  spec.strategy.sourceProof[0] = {
    id: spec.strategy.sourceProof[0].id,
    artifactPath: '/tmp/attacker-controlled',
    sha256: digest(Buffer.from('attacker-controlled')),
    status: 'verified',
    permittedUse: 'claim_support',
  };
  const receipts = await verifySourceProofArtifacts({ spec, trustedRegistry: registry, evidenceRoot: root });
  assert.equal(receipts.length, 2);
  assert.equal(receipts[0].relative_path, registry.carousels['LP-002'].proofs[0].relativePath);
  assert.equal(receipts[0].sha256, registry.carousels['LP-002'].proofs[0].sha256);
  assert.equal(Object.hasOwn(receipts[0], 'artifact_path'), false);
});

test('proof verification rejects absolute and traversal registry paths', async (t) => {
  for (const relativePath of ['/etc/passwd', '../outside.txt', 'nested/../../outside.txt', 'C:\\Windows\\win.ini', 'C:secret.txt', 'CON.txt']) {
    const { root, spec, registry } = await evidenceFixture(t);
    registry.carousels['LP-002'].proofs[0].relativePath = relativePath;
    await assert.rejects(
      verifySourceProofArtifacts({ spec, trustedRegistry: registry, evidenceRoot: root }),
      (error) => error.report?.errors?.some((item) => item.code === 'SOURCE_PROOF_UNSAFE_PATH'),
      relativePath,
    );
  }
});

test('proof verification rejects symlinked ancestors and non-regular files', async (t) => {
  const { root, spec, registry } = await evidenceFixture(t);
  const proof = registry.carousels['LP-002'].proofs[0];
  const outside = path.join(root, 'outside');
  await fs.mkdir(outside);
  await fs.writeFile(path.join(outside, 'proof.txt'), 'outside');
  const linkedParent = path.join(root, 'linked-parent');
  await fs.symlink(outside, linkedParent);
  proof.relativePath = 'linked-parent/proof.txt';
  proof.sha256 = digest(Buffer.from('outside'));
  proof.bytes = 7;
  await assert.rejects(
    verifySourceProofArtifacts({ spec, trustedRegistry: registry, evidenceRoot: root }),
    (error) => error.report?.errors?.some((item) => item.code === 'SOURCE_PROOF_SYMLINK_REJECTED'),
  );

  await fs.unlink(linkedParent);
  await fs.mkdir(linkedParent);
  proof.relativePath = 'linked-parent';
  await assert.rejects(
    verifySourceProofArtifacts({ spec, trustedRegistry: registry, evidenceRoot: root }),
    (error) => error.report?.errors?.some((item) => item.code === 'SOURCE_PROOF_NOT_FILE'),
  );
});

test('no-follow handle read detects a pathname swap after open', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-evidence-race-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const filePath = path.join(root, 'proof.txt');
  await fs.writeFile(filePath, 'trusted before open');

  await assert.rejects(
    readContainedRegularFile(root, 'proof.txt', {
      afterOpen: async () => {
        await fs.rename(filePath, path.join(root, 'old-proof.txt'));
        await fs.writeFile(filePath, 'attacker replacement');
      },
    }),
    (error) => ['FILE_IDENTITY_CHANGED', 'FILE_CHANGED_DURING_READ'].includes(error.code),
  );
});

test('rejects symlinks in ancestors above the evidence root', async (t) => {
  const base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-root-ancestor-')));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const realParent = path.join(base, 'real-parent');
  const realRoot = path.join(realParent, 'evidence');
  await fs.mkdir(realRoot, { recursive: true });
  await fs.writeFile(path.join(realRoot, 'proof.txt'), 'trusted');
  await fs.symlink(realParent, path.join(base, 'linked-parent'));
  await assert.rejects(
    readContainedRegularFile(path.join(base, 'linked-parent', 'evidence'), 'proof.txt'),
    (error) => error.code === 'ROOT_ANCESTOR_SYMLINK_REJECTED',
  );
});

test('portable path grammar rejects drive-relative, reserved, colon, control, and trailing-dot names', () => {
  for (const value of ['C:secret.txt', 'nested/C:secret.txt', 'CON', 'aux.txt', 'name:stream', 'bad\u0001name', 'trailing.']) {
    assert.equal(isPortableRelativePath(value), false, JSON.stringify(value));
  }
  assert.equal(isPortableRelativePath('Research packet/proof (final).pdf'), true);
});

test('detects same-inode same-size mutation while a file is open', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-in-place-race-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const filePath = path.join(root, 'proof.txt');
  await fs.writeFile(filePath, 'AAAA');
  await assert.rejects(
    readContainedRegularFile(root, 'proof.txt', {
      afterOpen: async () => fs.writeFile(filePath, 'BBBB'),
    }),
    (error) => error.code === 'FILE_CHANGED_DURING_READ',
  );
});

test('rejects a FIFO promptly instead of blocking on open', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-fifo-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const fifo = path.join(root, 'proof.fifo');
  await new Promise((resolve, reject) => {
    const command = spawn('mkfifo', [fifo]);
    command.once('error', reject);
    command.once('close', (code) => (code === 0 ? resolve() : reject(new Error(`mkfifo exited ${code}`))));
  });
  const moduleUrl = pathToFileURL(path.resolve('tools/carousel-factory/src/safe-files.mjs')).href;
  const script = `import { readContainedRegularFile } from ${JSON.stringify(moduleUrl)}; try { await readContainedRegularFile(${JSON.stringify(root)}, 'proof.fifo'); process.exit(2); } catch (error) { process.exit(error.code === 'NOT_REGULAR_FILE' ? 0 : 3); }`;
  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', script]);
    let killed = false;
    const timer = setTimeout(() => { killed = true; child.kill('SIGKILL'); }, 750);
    child.once('error', reject);
    child.once('close', (code) => { clearTimeout(timer); resolve({ code, killed }); });
  });
  assert.equal(result.killed, false, 'FIFO verification blocked until timeout');
  assert.equal(result.code, 0);
});
