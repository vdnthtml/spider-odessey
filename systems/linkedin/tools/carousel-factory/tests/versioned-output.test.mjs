import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  createVersionTempDirectory,
  prepareVersionedOutput,
  publishVersionedOutput,
} from '../src/versioned-output.mjs';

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

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-versioned-'));
  t.after(async () => {
    await makeFixtureWritable(root);
    await fs.rm(root, { recursive: true, force: true });
  });
  return { root, output: path.join(root, 'deck') };
}

test('publishes immutable versions through an atomic stable relative symlink', async (t) => {
  const { root, output } = await fixture(t);
  await prepareVersionedOutput(output);
  const firstTemp = await createVersionTempDirectory(output);
  await fs.writeFile(path.join(firstTemp, 'marker.txt'), 'first');
  const first = await publishVersionedOutput(firstTemp, output);
  assert.equal((await fs.lstat(output)).isSymbolicLink(), true);
  assert.equal(path.isAbsolute(await fs.readlink(output)), false);
  assert.equal(await fs.readFile(path.join(output, 'marker.txt'), 'utf8'), 'first');

  const secondTemp = await createVersionTempDirectory(output);
  await fs.writeFile(path.join(secondTemp, 'marker.txt'), 'second');
  const second = await publishVersionedOutput(secondTemp, output);
  assert.equal(await fs.readFile(path.join(output, 'marker.txt'), 'utf8'), 'second');
  assert.equal(await fs.readFile(path.join(first.versionDir, 'marker.txt'), 'utf8'), 'first');
  assert.equal(await fs.readFile(path.join(second.versionDir, 'marker.txt'), 'utf8'), 'second');
  assert.equal(path.dirname(first.versionDir), path.join(root, '.deck.versions'));
  assert.equal((await fs.stat(first.versionDir)).mode & 0o222, 0);
  assert.equal((await fs.stat(path.join(first.versionDir, 'marker.txt'))).mode & 0o222, 0);
});

test('replacement-step failure leaves the old stable pointer continuously readable', async (t) => {
  const { output } = await fixture(t);
  await prepareVersionedOutput(output);
  const firstTemp = await createVersionTempDirectory(output);
  await fs.writeFile(path.join(firstTemp, 'marker.txt'), 'old-live');
  await publishVersionedOutput(firstTemp, output);
  const oldTarget = await fs.readlink(output);

  const nextTemp = await createVersionTempDirectory(output);
  await fs.writeFile(path.join(nextTemp, 'marker.txt'), 'new-never-live');
  const realRename = fs.rename;
  await assert.rejects(
    publishVersionedOutput(nextTemp, output, {
      rename: async (from, to) => {
        if (to === output && path.basename(from).startsWith('.deck.link-')) throw Object.assign(new Error('injected pointer switch failure'), { code: 'EIO' });
        return realRename(from, to);
      },
    }),
    /injected pointer switch failure/,
  );
  assert.equal(await fs.readlink(output), oldTarget);
  assert.equal(await fs.readFile(path.join(output, 'marker.txt'), 'utf8'), 'old-live');
  const entries = await fs.readdir(path.join(path.dirname(output), '.deck.versions'));
  assert.equal(entries.some((name) => name.startsWith('.tmp-')), false);
  assert.equal(entries.filter((name) => name.startsWith('v-')).length, 1);
});

test('refuses an unsafe legacy live directory without deleting it', async (t) => {
  const { output } = await fixture(t);
  await fs.mkdir(output);
  await fs.writeFile(path.join(output, 'keep.txt'), 'legacy must survive');
  await assert.rejects(prepareVersionedOutput(output), (error) => error.code === 'UNSAFE_LEGACY_OUTPUT');
  assert.equal(await fs.readFile(path.join(output, 'keep.txt'), 'utf8'), 'legacy must survive');
});

test('cleans only safe temp orphans while preserving immutable versions', async (t) => {
  const { root, output } = await fixture(t);
  const versions = path.join(root, '.deck.versions');
  await fs.mkdir(path.join(versions, '.tmp-orphan'), { recursive: true });
  await fs.mkdir(path.join(versions, 'v-preserve'), { recursive: true });
  await fs.symlink('missing', path.join(root, '.deck.link-orphan'));
  await prepareVersionedOutput(output);
  await assert.rejects(fs.access(path.join(versions, '.tmp-orphan')));
  await assert.rejects(fs.lstat(path.join(root, '.deck.link-orphan')));
  assert.equal((await fs.lstat(path.join(versions, 'v-preserve'))).isDirectory(), true);
});

test('rejects a live pointer whose nested target symlink escapes the versions root', async (t) => {
  const { root, output } = await fixture(t);
  const versions = path.join(root, '.deck.versions');
  const external = path.join(root, 'external');
  await fs.mkdir(versions);
  await fs.mkdir(external);
  await fs.writeFile(path.join(external, 'secret.txt'), 'outside');
  await fs.symlink(external, path.join(versions, 'escape'));
  await fs.symlink('.deck.versions/escape', output);
  await assert.rejects(prepareVersionedOutput(output), (error) => error.code === 'UNSAFE_OUTPUT_POINTER');
  assert.equal(await fs.readFile(path.join(external, 'secret.txt'), 'utf8'), 'outside');
});
