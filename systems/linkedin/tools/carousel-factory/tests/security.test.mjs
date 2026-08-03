import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { readAbsoluteRegularFile } from '../src/safe-files.mjs';

for (const inputName of ['spec.json', 'trusted-registry.json']) {
  test(`rejects ${inputName} when any parent directory is a symlink`, async (t) => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-auth-input-'));
    t.after(() => fs.rm(root, { recursive: true, force: true }));
    const realParent = path.join(root, 'real');
    const linkedParent = path.join(root, 'linked');
    await fs.mkdir(realParent);
    await fs.writeFile(path.join(realParent, inputName), '{}');
    await fs.symlink(realParent, linkedParent);
    await assert.rejects(
      readAbsoluteRegularFile(path.join(linkedParent, inputName)),
      (error) => error?.code === 'UNSAFE_JSON_INPUT',
    );
  });
}
