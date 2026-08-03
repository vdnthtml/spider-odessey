#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { validateCarouselSpec, renderDeckHtml, scoreCandidateGate } from '../src/factory.mjs';
import {
  createManifest,
  inspectPdf,
  pngDimensions,
  sha256,
  validatePdfStructure,
  verifyManifestFiles,
} from '../src/export.mjs';
import { verifySourceProofArtifacts } from '../src/proof.mjs';
import { createVersionTempDirectory, publishVersionedOutput } from '../src/versioned-output.mjs';
import { readAbsoluteRegularFile } from '../src/safe-files.mjs';

const argv = process.argv.slice(2);
const valueFor = (flag) => {
  const index = argv.indexOf(flag);
  return index === -1 ? undefined : argv[index + 1];
};

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function qaError(code, pathName, message) {
  return { code, path: pathName, message };
}

function throwQaFailure(message, report) {
  const error = new Error(message);
  error.code = 'POST_RENDER_QA_FAILED';
  error.report = report;
  throw error;
}

async function readJsonInput(filePath, label, maxBytes = 1024 * 1024) {
  try {
    const { buffer } = await readAbsoluteRegularFile(filePath, { maxBytes });
    return { value: JSON.parse(buffer.toString('utf8')), sha256: sha256(buffer) };
  } catch (error) {
    if (error.code === 'UNSAFE_JSON_INPUT') error.message = `${label}: ${error.message}`;
    throw error;
  }
}

async function inspectContentBounds(page) {
  return page.locator('.slide').evaluateAll((slides) => slides.flatMap((slide, slideIndex) => {
    const slideRect = slide.getBoundingClientRect();
    const style = getComputedStyle(slide);
    const safe = {
      left: slideRect.left + Number.parseFloat(style.paddingLeft),
      right: slideRect.right - Number.parseFloat(style.paddingRight),
      top: slideRect.top + Number.parseFloat(style.paddingTop),
      bottom: slideRect.bottom - Number.parseFloat(style.paddingBottom),
    };
    const header = slide.querySelector('header')?.getBoundingClientRect();
    const footer = slide.querySelector('footer')?.getBoundingClientRect();
    const contentTop = header?.bottom ?? safe.top;
    const contentBottom = footer?.top ?? safe.bottom;
    const elements = [
      ...slide.querySelectorAll('header, footer, main, main *'),
    ];
    const seen = new Set();
    const issues = [];
    for (const element of elements) {
      if (seen.has(element)) continue;
      seen.add(element);
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const isHeaderOrFooter = element.matches('header, footer');
      const verticalTop = isHeaderOrFooter ? safe.top : contentTop;
      const verticalBottom = isHeaderOrFooter ? safe.bottom : contentBottom;
      const textRange = document.createRange();
      textRange.selectNodeContents(element);
      const textRect = textRange.getBoundingClientRect();
      const rectOutside = (candidate) => candidate.left < safe.left - 1
        || candidate.right > safe.right + 1
        || candidate.top < verticalTop - 1
        || candidate.bottom > verticalBottom + 1;
      const outside = rectOutside(rect) || (textRect.width > 0 && textRect.height > 0 && rectOutside(textRect));
      const elementStyle = getComputedStyle(element);
      const clipsX = ['hidden', 'clip', 'auto', 'scroll'].includes(elementStyle.overflowX)
        && element.scrollWidth > element.clientWidth + 1;
      const clipsY = ['hidden', 'clip', 'auto', 'scroll'].includes(elementStyle.overflowY)
        && element.scrollHeight > element.clientHeight + 1;
      const scrolls = clipsX || clipsY;
      if (outside || scrolls) {
        issues.push({
          slide: slideIndex + 1,
          element: element.tagName.toLowerCase() + (element.className ? `.${String(element.className).trim().replace(/\s+/g, '.')}` : ''),
          outside_content_bounds: outside,
          clipped_scroll_content: scrolls,
        });
      }
    }
    return issues;
  }));
}

export async function renderAndQa({ spec, html, directory, launchBrowser = () => chromium.launch({ headless: true }) }) {
  let browser;
  const expectedSlideCount = spec.slides.length;
  const errors = [];
  const pngFiles = [];
  let actualSlideCount = 0;
  let contentOverflow = [];
  let pdfName;
  let pdfPageCount = null;
  let pdfPages = [];

  try {
    browser = await launchBrowser();
    const page = await browser.newPage({ viewport: { width: 1152, height: 1450 }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);

    actualSlideCount = await page.locator('.slide').count();
    if (actualSlideCount !== expectedSlideCount) {
      errors.push(qaError('RENDERED_SLIDE_COUNT_MISMATCH', 'slides', `Expected ${expectedSlideCount} rendered slides, found ${actualSlideCount}`));
    }

    contentOverflow = await inspectContentBounds(page);
    for (const issue of contentOverflow) {
      errors.push(qaError('CONTENT_OVERFLOW', `slides.${issue.slide - 1}`, `Rendered ${issue.element} exceeds or clips its content bounds`));
    }

    for (let index = 0; index < actualSlideCount; index += 1) {
      const name = `slide-${String(index + 1).padStart(2, '0')}.png`;
      const filePath = path.join(directory, name);
      await page.locator('.slide').nth(index).screenshot({ path: filePath, type: 'png' });
      const dimensions = pngDimensions(await fs.readFile(filePath));
      if (dimensions?.width !== 1080 || dimensions?.height !== 1350) {
        errors.push(qaError('INVALID_PNG_DIMENSIONS', name, `Expected 1080x1350 PNG, found ${dimensions ? `${dimensions.width}x${dimensions.height}` : 'an invalid PNG'}`));
      }
      pngFiles.push(name);
    }

    await page.emulateMedia({ media: 'print' });
    pdfName = `${spec.meta.id}-${spec.design.theme}.pdf`;
    const pdfPath = path.join(directory, pdfName);
    await page.pdf({
      path: pdfPath,
      printBackground: true,
      preferCSSPageSize: true,
      width: '1080px',
      height: '1350px',
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
    const pdfBuffer = await fs.readFile(pdfPath);
    const pdfStructure = await inspectPdf(pdfBuffer);
    pdfPageCount = pdfStructure.pageCount;
    pdfPages = pdfStructure.pages;
    for (const issue of validatePdfStructure(pdfStructure, { pageCount: expectedSlideCount, widthPx: 1080, heightPx: 1350 })) {
      errors.push(qaError(issue.code, pdfName, issue.message));
    }
  } finally {
    if (browser) await browser.close();
  }

  const report = {
    expected_slide_count: expectedSlideCount,
    actual_slide_count: actualSlideCount,
    png_dimensions: { width: 1080, height: 1350 },
    pdf_page_count: pdfPageCount,
    pdf_pages: pdfPages,
    content_overflow: contentOverflow,
    errors,
  };
  if (errors.length) throwQaFailure('Rendered carousel failed QA', report);
  return { report, pngFiles, pdfName };
}

async function main() {
  const specPath = valueFor('--spec');
  const registryPath = valueFor('--registry');
  const evidenceRoot = valueFor('--evidence-root');
  const outPath = valueFor('--out');
  const themeOverride = valueFor('--theme');
  if (!specPath || !registryPath || !evidenceRoot || !outPath) {
    console.error('Usage: build-carousel --spec <spec.json> --registry <trusted-evidence.json> --evidence-root <directory> --out <stable-pointer> [--theme war-room-ledger|signal-dark|editorial-bone|proof-light]');
    return 2;
  }

  let tempDir;
  try {
    const specInput = await readJsonInput(specPath, 'Carousel specification');
    const registryInput = await readJsonInput(registryPath, 'Trusted evidence registry');
    const spec = specInput.value;
    const trustedRegistry = registryInput.value;
    if (themeOverride && isRecord(spec) && isRecord(spec.design)) spec.design.theme = themeOverride;

    const qa = validateCarouselSpec(spec, trustedRegistry);
    if (!qa.ok) {
      console.error(JSON.stringify({ qa }, null, 2));
      return 1;
    }
    const proofReceipts = await verifySourceProofArtifacts({ spec, trustedRegistry, evidenceRoot: path.resolve(evidenceRoot) });
    const candidateGate = scoreCandidateGate(spec);
    if (candidateGate.blockingFailures.length) {
      console.error(JSON.stringify({ qa, candidateGate }, null, 2));
      return 1;
    }

    const outputDir = path.resolve(outPath);
    tempDir = await createVersionTempDirectory(outputDir);

    const generatedAt = new Date().toISOString();
    const sourceSpecBuffer = Buffer.from(`${JSON.stringify(spec, null, 2)}\n`);
    const html = renderDeckHtml(spec, trustedRegistry);
    const initialFiles = [
      ['source.spec.json', sourceSpecBuffer],
      ['deck.html', Buffer.from(html)],
      ['caption.txt', Buffer.from(spec.publication.caption)],
      ['alt-text.txt', Buffer.from(`${spec.publication.altText}\n`)],
    ];
    for (const [name, buffer] of initialFiles) await fs.writeFile(path.join(tempDir, name), buffer);

    const rendered = await renderAndQa({ spec, html, directory: tempDir });
    const qaReport = {
      carousel_id: spec.meta.id,
      generated_at: generatedAt,
      qa,
      candidate_gate: candidateGate,
      trusted_registry_sha256: registryInput.sha256,
      proof_receipts: proofReceipts,
      render_qa: rendered.report,
    };
    await fs.writeFile(path.join(tempDir, 'qa-report.json'), `${JSON.stringify(qaReport, null, 2)}\n`);

    const generatedNames = [
      ...initialFiles.map(([name]) => name),
      'qa-report.json',
      ...rendered.pngFiles,
      rendered.pdfName,
    ];
    const generatedFiles = await Promise.all(generatedNames.map(async (name) => ({ name, buffer: await fs.readFile(path.join(tempDir, name)) })));
    const manifest = createManifest({
      carouselId: spec.meta.id,
      theme: spec.design.theme,
      generatedAt,
      files: generatedFiles,
      sourceSpecBuffer,
      environmentClass: 'real',
      approvalState: 'candidate_unapproved',
    });
    const diskErrors = await verifyManifestFiles(tempDir, manifest);
    if (diskErrors.length) {
      throwQaFailure('Generated files failed disk integrity QA', { errors: diskErrors });
    }
    manifest.qa_status = 'passed';
    manifest.trusted_registry_sha256 = registryInput.sha256;
    manifest.proof_receipts = proofReceipts;
    manifest.render_qa = rendered.report;
    manifest.disk_hash_consistency = 'verified';
    manifest.candidate_gate = `${candidateGate.total}/${candidateGate.maximum}`;
    manifest.profile_conversion_warning = qa.warnings.some((warning) => warning.code === 'PROFILE_CONVERSION_LAYER_PENDING');
    manifest.renderer_version = 'linkedin-carousel-factory-p00-v1';
    manifest.invocation_type = 'controlled_p00_direct';
    manifest.qa_receipt = {
      specification_validation: 'passed',
      content_binding_validation: 'passed',
      proof_integrity: 'verified',
      render_structure: 'passed',
      disk_hash_consistency: 'verified',
    };
    manifest.security_receipt = {
      immutable_version_output: 'enforced',
      path_containment: 'verified',
      unknown_registry_keys: 'fail_closed',
      governed_content_bindings: 'verified',
      publication_authority: 'not_granted',
    };
    await fs.writeFile(path.join(tempDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

    const published = await publishVersionedOutput(tempDir, outputDir);
    tempDir = undefined;
    console.log(JSON.stringify({
      outputDir,
      versionDir: published.versionDir,
      theme: spec.design.theme,
      slideCount: rendered.report.actual_slide_count,
      pdf: path.join(outputDir, rendered.pdfName),
      qa: manifest.qa_status,
      candidateGate: manifest.candidate_gate,
      profileConversionWarning: manifest.profile_conversion_warning,
    }, null, 2));
    return 0;
  } catch (error) {
    console.error(JSON.stringify({
      error: error.code || 'CAROUSEL_BUILD_FAILED',
      message: error.message,
      report: error.report,
    }, null, 2));
    return 1;
  } finally {
    if (tempDir) await fs.rm(tempDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = await main();
}
