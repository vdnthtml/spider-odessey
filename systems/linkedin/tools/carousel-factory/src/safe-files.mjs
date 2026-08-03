import fs from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import path from 'node:path';

function sameIdentity(left, right) {
  return left.dev === right.dev && left.ino === right.ino;
}

const WINDOWS_RESERVED = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;

export function isPortableRelativePath(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 1024) return false;
  if (value.includes('\\') || /[\u0000-\u001f\u007f]/.test(value) || /^[A-Za-z]:/.test(value)) return false;
  if (path.posix.isAbsolute(value) || path.win32.isAbsolute(value)) return false;
  const parts = value.split('/');
  if (parts.length > 64) return false;
  return parts.every((part) => (
    part.length > 0
    && part.length <= 255
    && part !== '.'
    && part !== '..'
    && !part.includes(':')
    && !part.endsWith('.')
    && !part.endsWith(' ')
    && !WINDOWS_RESERVED.test(part)
  ));
}

function isContained(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

async function assertNoSymlinkAbsoluteAncestors(absolutePath) {
  const resolved = path.resolve(absolutePath);
  const parsed = path.parse(resolved);
  let current = parsed.root;
  let finalStat = await fs.lstat(current, { bigint: true });
  for (const part of path.relative(parsed.root, resolved).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    finalStat = await fs.lstat(current, { bigint: true });
    if (finalStat.isSymbolicLink()) {
      const error = new Error(`Symbolic link in approved-root ancestry rejected: ${current}`);
      error.code = 'ROOT_ANCESTOR_SYMLINK_REJECTED';
      throw error;
    }
  }
  return finalStat;
}

export async function readAbsoluteRegularFile(absolutePath, { maxBytes = 1024 * 1024 } = {}) {
  const resolved = path.resolve(absolutePath);
  let pathStat;
  try {
    pathStat = await assertNoSymlinkAbsoluteAncestors(resolved);
  } catch (error) {
    if (error.code === 'ROOT_ANCESTOR_SYMLINK_REJECTED') error.code = 'UNSAFE_JSON_INPUT';
    throw error;
  }
  if (!pathStat.isFile()) {
    const error = new Error('Input must be a regular file, not a symbolic link');
    error.code = 'UNSAFE_JSON_INPUT';
    throw error;
  }
  if (pathStat.size > BigInt(maxBytes)) {
    const error = new Error(`Input exceeds the ${maxBytes}-byte limit`);
    error.code = 'JSON_INPUT_TOO_LARGE';
    throw error;
  }
  const real = await fs.realpath(resolved);
  if (real !== resolved) {
    const error = new Error('Input path must not resolve through symbolic links');
    error.code = 'UNSAFE_JSON_INPUT';
    throw error;
  }
  let handle;
  try {
    handle = await fs.open(resolved, fsConstants.O_RDONLY | fsConstants.O_NONBLOCK | (fsConstants.O_NOFOLLOW || 0));
    const before = await handle.stat({ bigint: true });
    const buffer = await handle.readFile();
    const after = await handle.stat({ bigint: true });
    if (!before.isFile() || !sameIdentity(before, after) || before.size !== after.size || before.mtimeNs !== after.mtimeNs || BigInt(buffer.byteLength) !== after.size) {
      const error = new Error('Input changed while being read');
      error.code = 'UNSAFE_JSON_INPUT';
      throw error;
    }
    await assertNoSymlinkAbsoluteAncestors(resolved);
    return { buffer, stat: after, realPath: real };
  } catch (error) {
    if (error.code === 'ROOT_ANCESTOR_SYMLINK_REJECTED') error.code = 'UNSAFE_JSON_INPUT';
    throw error;
  } finally {
    await handle?.close();
  }
}

async function assertNoSymlinkComponents(root, relativePath) {
  let current = root;
  let finalStat;
  for (const part of relativePath.split('/')) {
    current = path.join(current, part);
    finalStat = await fs.lstat(current, { bigint: true });
    if (finalStat.isSymbolicLink()) {
      const error = new Error(`Symbolic link path component rejected: ${current}`);
      error.code = 'SYMLINK_REJECTED';
      throw error;
    }
  }
  return finalStat;
}

/**
 * Reads a portable relative regular file beneath a real approved root while
 * narrowing pathname races. The test-only afterOpen hook mutates the pathname
 * after descriptor acquisition; production callers omit it.
 */
export async function readContainedRegularFile(rootPath, relativePath, { afterOpen } = {}) {
  if (!isPortableRelativePath(relativePath)) {
    const error = new Error(`Path must be a portable relative path: ${relativePath}`);
    error.code = 'UNSAFE_RELATIVE_PATH';
    throw error;
  }

  const rootAbsolute = path.resolve(rootPath);
  const rootLstat = await assertNoSymlinkAbsoluteAncestors(rootAbsolute);
  if (!rootLstat.isDirectory()) {
    const error = new Error('Approved root must be a real directory, not a symbolic link');
    error.code = 'ROOT_NOT_DIRECTORY';
    throw error;
  }
  const rootReal = await fs.realpath(rootAbsolute);
  if (rootReal !== rootAbsolute) {
    const error = new Error('Approved root must not resolve through symbolic links');
    error.code = 'ROOT_ANCESTOR_SYMLINK_REJECTED';
    throw error;
  }

  const candidate = path.resolve(rootReal, ...relativePath.split('/'));
  if (!isContained(rootReal, candidate)) {
    const error = new Error(`Path escapes approved root: ${relativePath}`);
    error.code = 'CONTAINMENT_ESCAPE';
    throw error;
  }

  const candidateLstat = await assertNoSymlinkComponents(rootReal, relativePath);
  if (!candidateLstat.isFile()) {
    const error = new Error(`Path is not a regular file: ${relativePath}`);
    error.code = 'NOT_REGULAR_FILE';
    throw error;
  }
  const beforeReal = await fs.realpath(candidate);
  if (beforeReal !== candidate || !isContained(rootReal, beforeReal)) {
    const error = new Error(`Real path escapes approved root: ${relativePath}`);
    error.code = 'CONTAINMENT_ESCAPE';
    throw error;
  }

  let handle;
  try {
    handle = await fs.open(candidate, fsConstants.O_RDONLY | fsConstants.O_NONBLOCK | (fsConstants.O_NOFOLLOW || 0));
    const before = await handle.stat({ bigint: true });
    if (!before.isFile()) {
      const error = new Error(`Path is not a regular file: ${relativePath}`);
      error.code = 'NOT_REGULAR_FILE';
      throw error;
    }
    if (afterOpen) await afterOpen({ candidate, handle, before });
    const buffer = await handle.readFile();
    const after = await handle.stat({ bigint: true });
    if (
      !after.isFile()
      || !sameIdentity(before, after)
      || before.size !== after.size
      || before.mtimeNs !== after.mtimeNs
      || before.ctimeNs !== after.ctimeNs
      || BigInt(buffer.byteLength) !== after.size
    ) {
      const error = new Error(`File changed while being read: ${relativePath}`);
      error.code = 'FILE_CHANGED_DURING_READ';
      throw error;
    }

    const rootAfter = await fs.lstat(rootReal, { bigint: true });
    if (!sameIdentity(rootLstat, rootAfter) || !rootAfter.isDirectory()) {
      const error = new Error('Approved root changed while reading evidence');
      error.code = 'ROOT_IDENTITY_CHANGED';
      throw error;
    }
    await assertNoSymlinkAbsoluteAncestors(rootReal);
    await assertNoSymlinkComponents(rootReal, relativePath);
    const pathStat = await fs.lstat(candidate, { bigint: true });
    const afterReal = await fs.realpath(candidate);
    if (!pathStat.isFile() || !sameIdentity(after, pathStat) || afterReal !== beforeReal || !isContained(rootReal, afterReal)) {
      const error = new Error(`File pathname changed while being read: ${relativePath}`);
      error.code = 'FILE_IDENTITY_CHANGED';
      throw error;
    }
    return { buffer, stat: after, realPath: afterReal };
  } finally {
    await handle?.close();
  }
}
