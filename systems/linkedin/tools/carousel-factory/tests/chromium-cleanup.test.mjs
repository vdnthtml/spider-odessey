import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { renderAndQa } from '../bin/build-carousel.mjs';
import { renderDeckHtml } from '../src/factory.mjs';
import { validRegistry, validSpec } from './factory.test.mjs';

test('render QA closes Chromium when artifact writing throws', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'carousel-browser-cleanup-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const spec = validSpec();
  const registry = validRegistry(spec);
  const html = renderDeckHtml(spec, registry);
  const blockedDirectory = path.join(root, 'not-a-directory');
  await fs.writeFile(blockedDirectory, 'block artifact writes');
  let closed = false;
  const launchBrowser = async () => {
    const browser = await chromium.launch({ headless: true });
    return {
      newPage: (...args) => browser.newPage(...args),
      close: async () => {
        closed = true;
        await browser.close();
      },
    };
  };

  await assert.rejects(
    renderAndQa({ spec, html, directory: blockedDirectory, launchBrowser }),
    (error) => error.code === 'ENOTDIR',
  );
  assert.equal(closed, true);
});
