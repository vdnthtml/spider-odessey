import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import {
  sha256,
  createManifest,
  inspectPdf,
  validatePdfStructure,
  verifyManifestFiles,
} from '../src/export.mjs';

test('hashes generated files deterministically', () => {
  assert.equal(
    sha256(Buffer.from('carousel')),
    '7565e4480e567f25d965c3e92a3d1a69143e8b21f4a9538548673d7fd1734055',
  );
});

test('creates a provenance manifest for editable and publication assets', () => {
  const manifest = createManifest({
    carouselId: 'LP-002',
    theme: 'signal-dark',
    generatedAt: '2026-07-21T12:00:00.000Z',
    files: [
      { name: 'deck.html', buffer: Buffer.from('html') },
      { name: 'deck.pdf', buffer: Buffer.from('pdf') },
      { name: 'slide-01.png', buffer: Buffer.from('png') },
    ],
    sourceSpecBuffer: Buffer.from('{"id":"LP-002"}'),
  });
  assert.equal(manifest.carousel_id, 'LP-002');
  assert.equal(manifest.environment_class, 'demo');
  assert.equal(manifest.approval_state, 'candidate_unapproved');
  assert.equal(manifest.theme, 'signal-dark');
  assert.equal(manifest.generated_at, '2026-07-21T12:00:00.000Z');
  assert.equal(manifest.files.length, 3);
  assert.equal(manifest.files[0].sha256, sha256(Buffer.from('html')));
  assert.equal(manifest.source_spec_sha256, sha256(Buffer.from('{"id":"LP-002"}')));
});

test('manifest verification rejects traversal and absolute entry names before reading them', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-manifest-path-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const output = path.join(root, 'output');
  await fs.mkdir(output);
  const secret = Buffer.from('outside secret');
  await fs.writeFile(path.join(root, 'secret.txt'), secret);

  for (const name of ['../secret.txt', path.join(root, 'secret.txt'), 'nested/../../secret.txt']) {
    const errors = await verifyManifestFiles(output, {
      files: [{ name, bytes: secret.byteLength, sha256: sha256(secret) }],
    });
    assert.ok(errors.some((error) => error.code === 'UNSAFE_MANIFEST_PATH'), name);
  }
});

test('manifest verification rejects symlinks and non-regular files', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-manifest-type-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const regular = path.join(root, 'regular.txt');
  await fs.writeFile(regular, 'trusted');
  await fs.symlink(regular, path.join(root, 'link.txt'));
  await fs.mkdir(path.join(root, 'directory'));

  for (const [name, expectedCode] of [
    ['link.txt', 'MANIFEST_SYMLINK_REJECTED'],
    ['directory', 'MANIFEST_NOT_REGULAR_FILE'],
  ]) {
    const errors = await verifyManifestFiles(root, {
      files: [{ name, bytes: 7, sha256: sha256(Buffer.from('trusted')) }],
    });
    assert.ok(errors.some((error) => error.code === expectedCode), `${name}: ${JSON.stringify(errors)}`);
  }
});

test('manifest verification rejects containment escapes through symlinked ancestors', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-manifest-ancestor-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const output = path.join(root, 'output');
  const outside = path.join(root, 'outside');
  await fs.mkdir(output);
  await fs.mkdir(outside);
  const secret = Buffer.from('outside secret');
  await fs.writeFile(path.join(outside, 'secret.txt'), secret);
  await fs.symlink(outside, path.join(output, 'nested'));

  const errors = await verifyManifestFiles(output, {
    files: [{ name: 'nested/secret.txt', bytes: secret.byteLength, sha256: sha256(secret) }],
  });
  assert.ok(errors.some((error) => ['MANIFEST_SYMLINK_REJECTED', 'MANIFEST_CONTAINMENT_ESCAPE'].includes(error.code)), JSON.stringify(errors));
});

test('structurally parses PDFs and validates every page size', async (t) => {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent('<style>@page { size: 1080px 1350px; margin: 0 } div { width: 1080px; height: 1350px; break-after: page }</style><div>one</div><div>two</div>');
  const pdf = await page.pdf({ printBackground: true, preferCSSPageSize: true });
  const structure = await inspectPdf(pdf);
  assert.equal(structure.pageCount, 2);
  assert.equal(structure.pages.length, 2);
  assert.deepEqual(validatePdfStructure(structure, { pageCount: 2, widthPx: 1080, heightPx: 1350 }), []);

  const mixedSize = structuredClone(structure);
  mixedSize.pages[1].widthPt += 72;
  const errors = validatePdfStructure(mixedSize, { pageCount: 2, widthPx: 1080, heightPx: 1350 });
  assert.ok(errors.some((error) => error.code === 'INVALID_PDF_PAGE_DIMENSIONS' && error.path === 'pages.1'));
});
