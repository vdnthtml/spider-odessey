import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { inspectPdf, validatePdfStructure } from '../src/export.mjs';

const factoryRoot = path.resolve(import.meta.dirname, '..');
const repoRoot = path.resolve(factoryRoot, '..', '..');
const cliPath = path.join(factoryRoot, 'bin', 'build-carousel.mjs');
const canonicalSpecPath = path.join(factoryRoot, 'specs', 'lp-002.json');
const canonicalRegistryPath = path.join(factoryRoot, 'registry', 'trusted-evidence.json');

function runCli(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cliPath, ...args], {
      cwd: repoRoot,
      env: { ...process.env, NO_COLOR: '1' },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
    child.on('close', (code, signal) => resolve({ code, signal, stdout, stderr }));
  });
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function pngDimensions(buffer) {
  assert.equal(buffer.subarray(1, 4).toString('ascii'), 'PNG');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

async function makeFixtureWritable(target) {
  const stat = await fs.lstat(target).catch((error) => (error.code === 'ENOENT' ? null : Promise.reject(error)));
  if (!stat || stat.isSymbolicLink()) return;
  if (stat.isDirectory()) {
    await fs.chmod(target, 0o755);
    for (const name of await fs.readdir(target)) await makeFixtureWritable(path.join(target, name));
  } else {
    await fs.chmod(target, 0o644);
  }
}

async function cleanupRoot(root) {
  await makeFixtureWritable(root);
  await fs.rm(root, { recursive: true, force: true });
}

async function writeFixture(directory, { mutateSpec = () => {}, mutateRegistry = () => {} } = {}) {
  const spec = JSON.parse(await fs.readFile(canonicalSpecPath, 'utf8'));
  const registry = JSON.parse(await fs.readFile(canonicalRegistryPath, 'utf8'));
  const evidenceRoot = path.join(directory, `evidence-${crypto.randomUUID()}`);
  await fs.mkdir(evidenceRoot, { recursive: true });
  for (const proof of registry.carousels['LP-002'].proofs) {
    const proofPath = path.join(evidenceRoot, ...proof.relativePath.split('/'));
    await fs.mkdir(path.dirname(proofPath), { recursive: true });
    const buffer = Buffer.from(`trusted proof ${proof.id}\n`);
    await fs.writeFile(proofPath, buffer);
    proof.sha256 = sha256(buffer);
    proof.bytes = buffer.byteLength;
  }
  mutateSpec(spec);
  mutateRegistry(registry);
  const token = crypto.randomUUID();
  const specPath = path.join(directory, `input-${token}.json`);
  const registryPath = path.join(directory, `registry-${token}.json`);
  await fs.writeFile(specPath, `${JSON.stringify(spec, null, 2)}\n`);
  await fs.writeFile(registryPath, `${JSON.stringify(registry, null, 2)}\n`);
  return { spec, specPath, registryPath, evidenceRoot };
}

function cliArgs(fixture, output) {
  return [
    '--spec', fixture.specPath,
    '--registry', fixture.registryPath,
    '--evidence-root', fixture.evidenceRoot,
    '--out', output,
  ];
}

test('CLI validates malformed design and traversal ids before creating versioned output', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-cli-invalid-')));
  t.after(() => cleanupRoot(root));

  const malformedFixture = await writeFixture(root, { mutateSpec: (spec) => { spec.design = null; } });
  const malformedOut = path.join(root, 'malformed-output');
  const malformed = await runCli(cliArgs(malformedFixture, malformedOut));
  assert.equal(malformed.code, 1);
  assert.match(malformed.stderr, /INVALID_DESIGN_SHAPE/);
  assert.doesNotMatch(malformed.stderr, /TypeError/);
  await assert.rejects(fs.lstat(malformedOut));

  const traversalFixture = await writeFixture(root, { mutateSpec: (spec) => { spec.meta.id = '../escape'; } });
  const traversalOut = path.join(root, 'traversal-output');
  const traversal = await runCli(cliArgs(traversalFixture, traversalOut));
  assert.equal(traversal.code, 1);
  assert.match(traversal.stderr, /INVALID_ID/);
  assert.doesNotMatch(traversal.stderr, /TypeError/);
  await assert.rejects(fs.lstat(traversalOut));
});

test('CLI atomically switches immutable versions, preserves the prior pointer on failure, and emits structurally verified artifacts', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-cli-output-')));
  t.after(() => cleanupRoot(root));
  const output = path.join(root, 'deck');
  const fixture = await writeFixture(root);
  const expectedSlideCount = fixture.spec.slides.length;

  const first = await runCli(cliArgs(fixture, output));
  assert.equal(first.code, 0, first.stderr);
  assert.equal((await fs.lstat(output)).isSymbolicLink(), true);
  const firstTarget = await fs.readlink(output);
  assert.equal(path.isAbsolute(firstTarget), false);
  const firstVersion = path.resolve(root, firstTarget);
  assert.equal((await fs.stat(firstVersion)).mode & 0o222, 0);

  const replacement = await runCli(cliArgs(fixture, output));
  assert.equal(replacement.code, 0, replacement.stderr);
  const secondTarget = await fs.readlink(output);
  assert.notEqual(secondTarget, firstTarget);
  assert.equal(await fs.readFile(path.join(firstVersion, 'manifest.json'), 'utf8').then(Boolean), true);

  const manifestBuffer = await fs.readFile(path.join(output, 'manifest.json'));
  const manifest = JSON.parse(manifestBuffer);
  assert.equal(manifest.qa_status, 'passed');
  assert.equal(manifest.environment_class, 'real');
  assert.equal(manifest.approval_state, 'candidate_unapproved');
  assert.equal(manifest.renderer_version, 'linkedin-carousel-factory-p00-v1');
  assert.equal(manifest.invocation_type, 'controlled_p00_direct');
  assert.equal(manifest.qa_receipt.disk_hash_consistency, 'verified');
  assert.equal(manifest.security_receipt.publication_authority, 'not_granted');
  assert.equal(manifest.trusted_registry_sha256, sha256(await fs.readFile(fixture.registryPath)));
  assert.equal(manifest.render_qa.expected_slide_count, expectedSlideCount);
  assert.equal(manifest.render_qa.actual_slide_count, expectedSlideCount);
  assert.equal(manifest.render_qa.pdf_page_count, expectedSlideCount);
  assert.equal(manifest.render_qa.pdf_pages.length, expectedSlideCount);
  assert.deepEqual(manifest.render_qa.png_dimensions, { width: 1080, height: 1350 });
  assert.deepEqual(manifest.render_qa.errors, []);

  for (const entry of manifest.files) {
    const buffer = await fs.readFile(path.join(output, entry.name));
    assert.equal(buffer.byteLength, entry.bytes, entry.name);
    assert.equal(sha256(buffer), entry.sha256, entry.name);
  }
  assert.equal(manifest.source_spec_sha256, sha256(await fs.readFile(path.join(output, 'source.spec.json'))));
  assert.equal(await fs.readFile(path.join(output, 'caption.txt'), 'utf8'), fixture.spec.publication.caption);
  const pngNames = manifest.files.map((entry) => entry.name).filter((name) => name.endsWith('.png'));
  assert.equal(pngNames.length, expectedSlideCount);
  for (const name of pngNames) {
    assert.deepEqual(pngDimensions(await fs.readFile(path.join(output, name))), { width: 1080, height: 1350 });
  }
  const pdfEntry = manifest.files.find((entry) => entry.name.endsWith('.pdf'));
  assert.ok(pdfEntry);
  const pdfStructure = await inspectPdf(await fs.readFile(path.join(output, pdfEntry.name)));
  assert.deepEqual(validatePdfStructure(pdfStructure, { pageCount: expectedSlideCount, widthPx: 1080, heightPx: 1350 }), []);

  const beforeFailureTarget = await fs.readlink(output);
  const beforeFailureManifest = await fs.readFile(path.join(output, 'manifest.json'));
  const driftFixture = await writeFixture(root, {
    mutateSpec: (spec) => { spec.slides[1].stats[0].value = '99%'; },
  });
  const failed = await runCli(cliArgs(driftFixture, output));
  assert.equal(failed.code, 1);
  assert.match(failed.stderr, /CONTENT_BINDING_MISMATCH/);
  assert.equal(await fs.readlink(output), beforeFailureTarget);
  assert.deepEqual(await fs.readFile(path.join(output, 'manifest.json')), beforeFailureManifest);

  const siblingEntries = await fs.readdir(root);
  assert.equal(siblingEntries.some((name) => name.startsWith('.deck.link-')), false);
  const versionEntries = await fs.readdir(path.join(root, '.deck.versions'));
  assert.equal(versionEntries.some((name) => name.startsWith('.tmp-')), false);
  assert.equal(versionEntries.filter((name) => name.startsWith('v-')).length, 2);
});

test('CLI rejects trusted-registry proof hash drift before output', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-cli-proof-')));
  t.after(() => cleanupRoot(root));
  const fixture = await writeFixture(root, {
    mutateRegistry: (registry) => { registry.carousels['LP-002'].proofs[0].sha256 = 'f'.repeat(64); },
  });
  const output = path.join(root, 'bad-output');
  const result = await runCli(cliArgs(fixture, output));
  assert.equal(result.code, 1);
  assert.match(result.stderr, /SOURCE_PROOF_HASH_MISMATCH/);
  await assert.rejects(fs.lstat(output));
});

test('CLI refuses legacy directories and unsafe pre-existing pointers without clobbering them', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-cli-live-')));
  t.after(() => cleanupRoot(root));
  const fixture = await writeFixture(root);

  const legacy = path.join(root, 'legacy-output');
  await fs.mkdir(legacy);
  await fs.writeFile(path.join(legacy, 'keep.txt'), 'legacy survives');
  const legacyResult = await runCli(cliArgs(fixture, legacy));
  assert.equal(legacyResult.code, 1);
  assert.match(legacyResult.stderr, /UNSAFE_LEGACY_OUTPUT/);
  assert.equal(await fs.readFile(path.join(legacy, 'keep.txt'), 'utf8'), 'legacy survives');

  const external = path.join(root, 'external.txt');
  await fs.writeFile(external, 'do not overwrite');
  const unsafePointer = path.join(root, 'unsafe-output');
  await fs.symlink('external.txt', unsafePointer);
  const pointerResult = await runCli(cliArgs(fixture, unsafePointer));
  assert.equal(pointerResult.code, 1);
  assert.match(pointerResult.stderr, /UNSAFE_OUTPUT_POINTER/);
  assert.equal(await fs.readlink(unsafePointer), 'external.txt');
  assert.equal(await fs.readFile(external, 'utf8'), 'do not overwrite');
});
