import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

function outputLayout(outputPath) {
  const output = path.resolve(outputPath);
  const parent = path.dirname(output);
  const base = path.basename(output);
  if (!base || base === '.' || base === path.parse(output).root) {
    const error = new Error('Output path must name a directory entry');
    error.code = 'INVALID_OUTPUT_PATH';
    throw error;
  }
  return {
    output,
    parent,
    base,
    versionsDir: path.join(parent, `.${base}.versions`),
    linkPrefix: `.${base}.link-`,
  };
}

async function lstatOrNull(filePath) {
  try {
    return await fs.lstat(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function isContained(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

async function assertSafeLivePointer(layout) {
  const live = await lstatOrNull(layout.output);
  if (!live) return;
  if (!live.isSymbolicLink()) {
    const error = new Error(`Refusing to replace legacy non-symlink output: ${layout.output}`);
    error.code = 'UNSAFE_LEGACY_OUTPUT';
    throw error;
  }
  const target = await fs.readlink(layout.output);
  if (path.isAbsolute(target)) {
    const error = new Error('Live output pointer must be a relative symbolic link');
    error.code = 'UNSAFE_OUTPUT_POINTER';
    throw error;
  }
  const resolved = path.resolve(layout.parent, target);
  if (!isContained(layout.versionsDir, resolved)) {
    const error = new Error('Live output pointer must resolve inside the immutable versions directory');
    error.code = 'UNSAFE_OUTPUT_POINTER';
    throw error;
  }
  if (path.dirname(resolved) !== layout.versionsDir || !/^v-[A-Za-z0-9-]+$/.test(path.basename(resolved))) {
    const error = new Error('Live output pointer must target one direct immutable version directory');
    error.code = 'UNSAFE_OUTPUT_POINTER';
    throw error;
  }
  const targetStat = await lstatOrNull(resolved);
  if (!targetStat || targetStat.isSymbolicLink() || !targetStat.isDirectory()) {
    const error = new Error('Live output pointer target must be a real immutable version directory');
    error.code = 'UNSAFE_OUTPUT_POINTER';
    throw error;
  }
  const realTarget = await fs.realpath(resolved);
  const realVersions = await fs.realpath(layout.versionsDir);
  if (!isContained(realVersions, realTarget) || path.dirname(realTarget) !== realVersions) {
    const error = new Error('Live output pointer target escaped the immutable versions directory');
    error.code = 'UNSAFE_OUTPUT_POINTER';
    throw error;
  }
}

async function assertVersionsDirectory(layout) {
  const existing = await lstatOrNull(layout.versionsDir);
  if (!existing) {
    await fs.mkdir(layout.versionsDir, { recursive: false });
    return;
  }
  if (existing.isSymbolicLink() || !existing.isDirectory()) {
    const error = new Error('Versions path must be a real directory');
    error.code = existing.isSymbolicLink() ? 'VERSIONS_SYMLINK_REJECTED' : 'VERSIONS_NOT_DIRECTORY';
    throw error;
  }
}

async function cleanSafeOrphans(layout) {
  for (const name of await fs.readdir(layout.versionsDir)) {
    if (!name.startsWith('.tmp-')) continue;
    const candidate = path.join(layout.versionsDir, name);
    const stat = await fs.lstat(candidate);
    if (stat.isSymbolicLink()) {
      const error = new Error(`Refusing to follow temporary-version symlink: ${candidate}`);
      error.code = 'TEMP_SYMLINK_REJECTED';
      throw error;
    }
    await fs.rm(candidate, { recursive: true, force: true });
  }
  for (const name of await fs.readdir(layout.parent)) {
    if (!name.startsWith(layout.linkPrefix)) continue;
    const candidate = path.join(layout.parent, name);
    const stat = await fs.lstat(candidate);
    if (stat.isSymbolicLink()) await fs.unlink(candidate);
  }
}

async function freezeTree(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const candidate = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      const error = new Error(`Published versions must not contain symbolic links: ${candidate}`);
      error.code = 'VERSION_SYMLINK_REJECTED';
      throw error;
    }
    if (entry.isDirectory()) {
      await freezeTree(candidate);
      await fs.chmod(candidate, 0o555);
    } else if (entry.isFile()) {
      await fs.chmod(candidate, 0o444);
    } else {
      const error = new Error(`Published versions may contain only files and directories: ${candidate}`);
      error.code = 'VERSION_ENTRY_REJECTED';
      throw error;
    }
  }
  await fs.chmod(directory, 0o555);
}

async function removeFrozenTree(directory) {
  const stat = await lstatOrNull(directory);
  if (!stat) return;
  await fs.chmod(directory, 0o755);
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const candidate = path.join(directory, entry.name);
    if (entry.isDirectory() && !entry.isSymbolicLink()) await removeFrozenTree(candidate);
    else await fs.unlink(candidate);
  }
  await fs.rmdir(directory);
}

async function prepareLayout(outputPath, { cleanOrphans }) {
  const layout = outputLayout(outputPath);
  await fs.mkdir(layout.parent, { recursive: true });
  await assertSafeLivePointer(layout);
  await assertVersionsDirectory(layout);
  if (cleanOrphans) await cleanSafeOrphans(layout);
  return layout;
}

export async function prepareVersionedOutput(outputPath) {
  return prepareLayout(outputPath, { cleanOrphans: true });
}

export async function createVersionTempDirectory(outputPath) {
  const layout = await prepareVersionedOutput(outputPath);
  return fs.mkdtemp(path.join(layout.versionsDir, '.tmp-'));
}

export async function publishVersionedOutput(tempDirectory, outputPath, { rename = fs.rename } = {}) {
  const layout = await prepareLayout(outputPath, { cleanOrphans: false });
  const tempDir = path.resolve(tempDirectory);
  const tempStat = await fs.lstat(tempDir);
  if (tempStat.isSymbolicLink() || !tempStat.isDirectory() || path.dirname(tempDir) !== layout.versionsDir || !path.basename(tempDir).startsWith('.tmp-')) {
    const error = new Error('Publish input must be a real temporary directory created under the versions directory');
    error.code = 'UNSAFE_VERSION_TEMP';
    throw error;
  }

  const versionDir = path.join(layout.versionsDir, `v-${Date.now()}-${crypto.randomUUID()}`);
  const linkPath = path.join(layout.parent, `${layout.linkPrefix}${crypto.randomUUID()}`);
  let versionInstalled = false;
  try {
    await rename(tempDir, versionDir);
    versionInstalled = true;
    await freezeTree(versionDir);
    const relativeTarget = path.relative(layout.parent, versionDir);
    await fs.symlink(relativeTarget, linkPath);
    await rename(linkPath, layout.output);
    return { output: layout.output, versionDir, relativeTarget };
  } catch (error) {
    await fs.unlink(linkPath).catch((unlinkError) => {
      if (unlinkError.code !== 'ENOENT') throw unlinkError;
    });
    if (versionInstalled) await removeFrozenTree(versionDir).catch(() => {});
    else await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
}
