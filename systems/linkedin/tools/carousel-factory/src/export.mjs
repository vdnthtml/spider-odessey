import crypto from 'node:crypto';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readContainedRegularFile, isPortableRelativePath } from './safe-files.mjs';

export function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function createManifest({ carouselId, theme, generatedAt, files, sourceSpecBuffer, environmentClass = 'demo', approvalState = 'candidate_unapproved' }) {
  return {
    schema_version: 1,
    carousel_id: carouselId,
    environment_class: environmentClass,
    approval_state: approvalState,
    theme,
    generated_at: generatedAt,
    source_spec_sha256: sha256(sourceSpecBuffer),
    files: files.map(({ name, buffer }) => ({
      name,
      bytes: buffer.byteLength,
      sha256: sha256(buffer),
    })),
  };
}

export function pngDimensions(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.byteLength < 24 || !buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return null;
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

export function chromiumPdfPageCount(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) return null;
  return (buffer.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
}

export async function inspectPdf(buffer) {
  if (!Buffer.isBuffer(buffer)) throw new TypeError('PDF input must be a Buffer');
  const loadingTask = getDocument({ data: new Uint8Array(buffer), disableWorker: true });
  const document = await loadingTask.promise;
  try {
    const pages = [];
    for (let index = 1; index <= document.numPages; index += 1) {
      const page = await document.getPage(index);
      const [x1, y1, x2, y2] = page.view;
      pages.push({ page: index, widthPt: Math.abs(x2 - x1), heightPt: Math.abs(y2 - y1) });
      page.cleanup();
    }
    return { pageCount: document.numPages, pages };
  } finally {
    await loadingTask.destroy();
  }
}

export function validatePdfStructure(structure, { pageCount, widthPx, heightPx }) {
  const errors = [];
  if (!structure || structure.pageCount !== pageCount || structure.pages?.length !== pageCount) {
    errors.push({ code: 'PDF_PAGE_COUNT_MISMATCH', path: 'pages', message: `Expected ${pageCount} structurally parsed PDF pages, found ${structure?.pageCount ?? 'an unreadable PDF'}` });
  }
  const expectedWidthPt = widthPx * 0.75;
  const expectedHeightPt = heightPx * 0.75;
  for (const [index, page] of (structure?.pages || []).entries()) {
    if (Math.abs(page.widthPt - expectedWidthPt) > 1 || Math.abs(page.heightPt - expectedHeightPt) > 1) {
      errors.push({ code: 'INVALID_PDF_PAGE_DIMENSIONS', path: `pages.${index}`, message: `Expected ${expectedWidthPt}x${expectedHeightPt}pt, found ${page.widthPt}x${page.heightPt}pt` });
    }
  }
  return errors;
}

export async function verifyManifestFiles(directory, manifest) {
  const errors = [];
  for (const entry of manifest.files || []) {
    if (!isPortableRelativePath(entry?.name)) {
      errors.push({ code: 'UNSAFE_MANIFEST_PATH', path: entry?.name, message: 'Manifest names must be portable relative paths without traversal' });
      continue;
    }
    try {
      const { buffer } = await readContainedRegularFile(directory, entry.name);
      if (buffer.byteLength !== entry.bytes) {
        errors.push({ code: 'DISK_SIZE_MISMATCH', path: entry.name, message: `${entry.name} size differs from its manifest entry` });
      }
      if (sha256(buffer) !== entry.sha256) {
        errors.push({ code: 'DISK_HASH_MISMATCH', path: entry.name, message: `${entry.name} hash differs from its manifest entry` });
      }
    } catch (error) {
      const code = error.code === 'SYMLINK_REJECTED' || error.code === 'ROOT_SYMLINK_REJECTED'
        ? 'MANIFEST_SYMLINK_REJECTED'
        : error.code === 'NOT_REGULAR_FILE'
          ? 'MANIFEST_NOT_REGULAR_FILE'
          : error.code === 'CONTAINMENT_ESCAPE'
            ? 'MANIFEST_CONTAINMENT_ESCAPE'
            : 'MANIFEST_FILE_UNREADABLE';
      errors.push({ code, path: entry.name, message: `${entry.name} could not be securely read: ${error.message}` });
    }
  }
  return errors;
}
