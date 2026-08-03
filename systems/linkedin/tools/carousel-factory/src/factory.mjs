const THEMES = {
  'signal-dark': {
    name: 'Signal Dark',
    background: '#080A0F',
    surface: '#111520',
    ink: '#F7F8FB',
    muted: '#9DA7B8',
    line: '#242B3A',
    accent: '#7EA2FF',
    accent2: '#F08A5D',
    coverGlow: 'rgba(126, 162, 255, 0.18)',
    display: 'Arial, Helvetica, sans-serif',
    body: 'Arial, Helvetica, sans-serif',
  },
  'editorial-bone': {
    name: 'Editorial Bone',
    background: '#F3EEE4',
    surface: '#FBF8F1',
    ink: '#201D18',
    muted: '#6C645B',
    line: '#D4C9BA',
    accent: '#B85235',
    accent2: '#D7A928',
    coverGlow: 'rgba(184, 82, 53, 0.10)',
    display: 'Georgia, Times New Roman, serif',
    body: 'Arial, Helvetica, sans-serif',
  },
  'proof-light': {
    name: 'Proof Light',
    background: '#F7F8FA',
    surface: '#FFFFFF',
    ink: '#111827',
    muted: '#667085',
    line: '#D9DEE7',
    accent: '#D7A928',
    accent2: '#3157D5',
    coverGlow: 'rgba(49, 87, 213, 0.09)',
    display: 'Arial, Helvetica, sans-serif',
    body: 'Arial, Helvetica, sans-serif',
  },
  'war-room-ledger': {
    name: 'War Room Ledger',
    background: '#E9E6DF',
    surface: '#F7F4ED',
    ink: '#101114',
    muted: '#5F6368',
    line: '#B8B2A8',
    accent: '#E3472F',
    accent2: '#2457E6',
    coverGlow: 'rgba(227, 71, 47, 0.10)',
    display: 'Arial Black, Arial, Helvetica, sans-serif',
    body: 'Arial, Helvetica, sans-serif',
  },
};

function words(value = '') {
  return String(value).trim().split(/\s+/).filter(Boolean).length;
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function pathValue(object, path) {
  return path.split('.').reduce((value, key) => (
    value !== null
      && value !== undefined
      && Object.prototype.hasOwnProperty.call(Object(value), key)
      ? value[key]
      : undefined
  ), object);
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function addError(report, code, path, message) {
  report.errors.push({ code, path, message });
}

function rejectUnknownKeys(report, value, allowed, fieldPath) {
  if (!isRecord(value)) return;
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) addError(report, 'UNKNOWN_PROPERTY', fieldPath ? `${fieldPath}.${key}` : key, `Unknown property ${fieldPath ? `${fieldPath}.` : ''}${key}`);
  }
}

function checkResourceBounds(report, value, fieldPath = '') {
  if (typeof value === 'string' && value.length > 4096) {
    addError(report, 'STRING_TOO_LONG', fieldPath, `${fieldPath} exceeds the 4096-character safety bound`);
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 100) addError(report, 'ARRAY_TOO_LONG', fieldPath, `${fieldPath} exceeds the 100-item safety bound`);
    value.forEach((item, index) => checkResourceBounds(report, item, `${fieldPath}.${index}`));
    return;
  }
  if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) checkResourceBounds(report, child, fieldPath ? `${fieldPath}.${key}` : key);
  }
}

function sameStringSet(left = [], right = []) {
  return Array.isArray(left)
    && Array.isArray(right)
    && left.length === right.length
    && [...left].sort().every((value, index) => value === [...right].sort()[index]);
}

function governedContentFields(spec) {
  const fields = [];
  const add = (fieldPath, value, claimIds) => fields.push({ path: fieldPath, value, claimIds });
  const allClaimIds = (Array.isArray(spec?.claims) ? spec.claims : []).map((claim) => claim?.id).filter(Boolean);
  add('meta.author', spec?.meta?.author, allClaimIds);
  add('design.footer', spec?.design?.footer, allClaimIds);
  (Array.isArray(spec?.slides) ? spec.slides : []).forEach((slide, slideIndex) => {
    if (!isRecord(slide)) return;
    if (slide.eyebrow !== undefined) add(`slides.${slideIndex}.eyebrow`, slide.eyebrow, slide.claimIds || []);
    if (slide.title !== undefined) add(`slides.${slideIndex}.title`, slide.title, slide.claimIds || []);
    if (slide.body !== undefined && slide.type !== 'cta') add(`slides.${slideIndex}.body`, slide.body, slide.claimIds || []);
    (Array.isArray(slide.bullets) ? slide.bullets : []).forEach((bullet, index) => add(`slides.${slideIndex}.bullets.${index}`, bullet, slide.claimIds || []));
    (Array.isArray(slide.stats) ? slide.stats : []).forEach((stat, index) => {
      if (!isRecord(stat)) return;
      add(`slides.${slideIndex}.stats.${index}.value`, stat.value, slide.claimIds || []);
      add(`slides.${slideIndex}.stats.${index}.label`, stat.label, slide.claimIds || []);
    });
  });
  add('publication.hook', spec?.publication?.hook, allClaimIds);
  add('publication.coverBridge', spec?.publication?.coverBridge, allClaimIds);
  add('publication.caption', spec?.publication?.caption, allClaimIds);
  add('publication.altText', spec?.publication?.altText, allClaimIds);
  return fields;
}

function requireString(report, spec, path, code) {
  const value = pathValue(spec, path);
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    addError(report, code, path, `${path} is required`);
  } else if (typeof value !== 'string') {
    addError(report, 'INVALID_SCALAR_SHAPE', path, `${path} must be a string`);
  }
}

export function validateCarouselSpec(spec, trustedRegistry) {
  const report = { ok: false, errors: [], warnings: [] };
  if (!isRecord(spec)) {
    addError(report, 'INVALID_SPEC_SHAPE', '', 'Carousel specification must be an object');
  }
  const root = isRecord(spec) ? spec : {};
  checkResourceBounds(report, root);
  rejectUnknownKeys(report, root, new Set(['meta', 'strategy', 'design', 'publication', 'claims', 'slides']), '');
  rejectUnknownKeys(report, root.meta, new Set(['id', 'title', 'author', 'profileHeadline', 'followerContext', 'authorityPosition']), 'meta');
  rejectUnknownKeys(report, root.strategy, new Set(['icp', 'knowLikeTrustJob', 'funnelJob', 'headlineTopicBridge', 'meaningfulProblem', 'sourceProof', 'hookMechanism', 'promise', 'completePayoff', 'voiceMarkers', 'carouselSuitability', 'cta', 'measurementHypothesis', 'conversionPath', 'oneOneGate']), 'strategy');
  rejectUnknownKeys(report, root.design, new Set(['theme', 'density', 'accent', 'footer']), 'design');
  rejectUnknownKeys(report, root.publication, new Set(['hook', 'coverBridge', 'caption', 'altText']), 'publication');
  rejectUnknownKeys(report, root?.strategy?.cta, new Set(['job', 'copy']), 'strategy.cta');
  rejectUnknownKeys(report, root?.strategy?.measurementHypothesis, new Set(['checkpoint', 'primary', 'secondary']), 'strategy.measurementHypothesis');
  rejectUnknownKeys(report, root?.strategy?.conversionPath, new Set(['profileAuditStatus', 'desiredAction', 'destination']), 'strategy.conversionPath');
  rejectUnknownKeys(report, root?.strategy?.oneOneGate, new Set(['icpRecognition', 'consequentialProblem', 'authorityOrProof', 'curiosityWithoutBait', 'completePayoff']), 'strategy.oneOneGate');
  rejectUnknownKeys(report, trustedRegistry, new Set(['schemaVersion', 'carousels']), 'trustedRegistry');
  if (isRecord(trustedRegistry?.carousels)) {
    for (const [carouselId, carousel] of Object.entries(trustedRegistry.carousels)) {
      rejectUnknownKeys(report, carousel, new Set(['proofs', 'claims', 'contentBindings']), `trustedRegistry.carousels.${carouselId}`);
    }
  }
  for (const [key, code] of [
    ['meta', 'INVALID_META_SHAPE'],
    ['strategy', 'INVALID_STRATEGY_SHAPE'],
    ['design', 'INVALID_DESIGN_SHAPE'],
    ['publication', 'INVALID_PUBLICATION_SHAPE'],
  ]) {
    if (!isRecord(root[key])) addError(report, code, key, `${key} must be an object`);
  }
  for (const [path, code] of [
    ['strategy.cta', 'INVALID_CTA_SHAPE'],
    ['strategy.measurementHypothesis', 'INVALID_MEASUREMENT_HYPOTHESIS_SHAPE'],
    ['strategy.conversionPath', 'INVALID_CONVERSION_PATH_SHAPE'],
    ['strategy.oneOneGate', 'INVALID_ONE_ONE_GATE_SHAPE'],
  ]) {
    if (!isRecord(pathValue(root, path))) addError(report, code, path, `${path} must be an object`);
  }

  const requiredStrings = [
    ['meta.id', 'MISSING_ID'],
    ['meta.title', 'MISSING_TITLE'],
    ['meta.author', 'MISSING_AUTHOR'],
    ['meta.profileHeadline', 'MISSING_PROFILE_HEADLINE'],
    ['meta.followerContext', 'MISSING_FOLLOWER_CONTEXT'],
    ['meta.authorityPosition', 'MISSING_AUTHORITY_POSITION'],
    ['strategy.icp', 'MISSING_ICP'],
    ['strategy.knowLikeTrustJob', 'MISSING_KLT_JOB'],
    ['strategy.funnelJob', 'MISSING_FUNNEL_JOB'],
    ['strategy.headlineTopicBridge', 'MISSING_HEADLINE_TOPIC_BRIDGE'],
    ['strategy.meaningfulProblem', 'MISSING_MEANINGFUL_PROBLEM'],
    ['strategy.hookMechanism', 'MISSING_HOOK_MECHANISM'],
    ['strategy.promise', 'MISSING_PROMISE'],
    ['strategy.completePayoff', 'MISSING_COMPLETE_PAYOFF'],
    ['strategy.carouselSuitability', 'MISSING_CAROUSEL_SUITABILITY'],
    ['strategy.cta.job', 'MISSING_CTA_JOB'],
    ['strategy.cta.copy', 'MISSING_CTA_COPY'],
    ['strategy.measurementHypothesis.checkpoint', 'MISSING_CHECKPOINT'],

    ['strategy.conversionPath.profileAuditStatus', 'MISSING_PROFILE_AUDIT_STATUS'],
    ['strategy.conversionPath.desiredAction', 'MISSING_DESIRED_PROFILE_ACTION'],
    ['strategy.conversionPath.destination', 'MISSING_CONVERSION_DESTINATION'],
    ['publication.hook', 'MISSING_PUBLICATION_HOOK'],
    ['publication.coverBridge', 'MISSING_HOOK_COVER_BRIDGE'],
    ['publication.caption', 'MISSING_CAPTION'],
    ['publication.altText', 'MISSING_ALT_TEXT'],
    ['design.theme', 'MISSING_THEME'],
  ];
  for (const [path, code] of requiredStrings) requireString(report, root, path, code);

  const requiredArrays = [
    ['strategy.sourceProof', 'MISSING_SOURCE_PROOF', 'INVALID_SOURCE_PROOF_SHAPE'],
    ['strategy.voiceMarkers', 'MISSING_VOICE_MARKERS', 'INVALID_VOICE_MARKERS_SHAPE'],
    ['strategy.measurementHypothesis.primary', 'MISSING_PRIMARY_METRICS', 'INVALID_PRIMARY_METRICS_SHAPE'],
    ['slides', 'MISSING_SLIDES', 'INVALID_SLIDES_SHAPE'],
  ];
  for (const [fieldPath, missingCode, shapeCode] of requiredArrays) {
    const value = pathValue(root, fieldPath);
    if (value === undefined || value === null || (Array.isArray(value) && value.length === 0)) {
      addError(report, missingCode, fieldPath, `${fieldPath} is required`);
    } else if (!Array.isArray(value)) {
      addError(report, shapeCode, fieldPath, `${fieldPath} must be an array`);
    }
  }
  for (const fieldPath of ['strategy.voiceMarkers', 'strategy.measurementHypothesis.primary', 'strategy.measurementHypothesis.secondary']) {
    const values = pathValue(root, fieldPath);
    if (values !== undefined && !Array.isArray(values)) {
      if (!requiredArrays.some(([requiredPath]) => requiredPath === fieldPath)) {
        addError(report, 'INVALID_ARRAY_SHAPE', fieldPath, `${fieldPath} must be an array`);
      }
    } else if (Array.isArray(values)) {
      values.forEach((value, index) => {
        if (!isNonEmptyString(value)) addError(report, 'INVALID_ARRAY_ITEM', `${fieldPath}.${index}`, `${fieldPath} entries must be non-empty strings`);
      });
    }
  }
  if (!Array.isArray(root.claims)) {
    addError(report, 'INVALID_CLAIMS_SHAPE', 'claims', 'claims must be an array');
  } else if (root.claims.length === 0) {
    addError(report, 'CLAIMS_REQUIRED', 'claims', 'At least one proof-bound claim is required');
  }

  if (isNonEmptyString(root?.meta?.id) && !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(root.meta.id)) {
    addError(report, 'INVALID_ID', 'meta.id', 'Carousel id must be a safe filename token of 1–64 characters');
  }

  const theme = root?.design?.theme;
  if (isNonEmptyString(theme) && !Object.prototype.hasOwnProperty.call(THEMES, theme)) addError(report, 'UNKNOWN_THEME', 'design.theme', `Unknown theme: ${theme}`);
  if (root?.design?.accent !== undefined && (!isNonEmptyString(root.design.accent) || !/^#[0-9a-fA-F]{6}$/.test(root.design.accent))) {
    addError(report, 'INVALID_ACCENT_COLOR', 'design.accent', 'Custom accent must be a six-digit hex color');
  }
  if (root?.design?.density !== undefined && !isNonEmptyString(root.design.density)) {
    addError(report, 'INVALID_DESIGN_DENSITY', 'design.density', 'Design density must be a non-empty string');
  }
  if (root?.design?.footer !== undefined && !isNonEmptyString(root.design.footer)) {
    addError(report, 'INVALID_DESIGN_FOOTER', 'design.footer', 'Design footer must be a non-empty string');
  }

  const gates = isRecord(root?.strategy?.oneOneGate) ? root.strategy.oneOneGate : {};
  for (const [key, code] of [
    ['icpRecognition', 'HOOK_GATE_ICP'],
    ['consequentialProblem', 'HOOK_GATE_PROBLEM'],
    ['authorityOrProof', 'HOOK_GATE_AUTHORITY'],
    ['curiosityWithoutBait', 'HOOK_GATE_CURIOSITY'],
    ['completePayoff', 'HOOK_GATE_PAYOFF'],
  ]) {
    if (gates[key] !== true) addError(report, code, `strategy.oneOneGate.${key}`, `${key} must pass explicitly`);
  }

  const registryCarousel = isRecord(trustedRegistry)
    && trustedRegistry.schemaVersion === 1
    && isRecord(trustedRegistry.carousels)
    && isRecord(trustedRegistry.carousels[root?.meta?.id])
    ? trustedRegistry.carousels[root.meta.id]
    : null;
  if (!registryCarousel) {
    addError(report, 'TRUSTED_REGISTRY_REQUIRED', 'meta.id', 'A matching independently trusted registry entry is required');
  }

  const allowedProofTypes = new Set(['owner_export', 'owner_screenshot', 'owner_document', 'external_source', 'screenshot']);
  const allowedProofStatuses = new Set(['verified', 'owner_source']);
  const allowedPermittedUses = new Set(['claim_support', 'context_only']);
  const registryProofs = new Map();
  for (const [index, proof] of (Array.isArray(registryCarousel?.proofs) ? registryCarousel.proofs : []).entries()) {
    const proofPath = `trustedRegistry.carousels.${root?.meta?.id}.proofs.${index}`;
    if (!isRecord(proof) || !isNonEmptyString(proof.id)) {
      addError(report, 'INVALID_REGISTRY_PROOF', proofPath, 'Trusted registry proofs require an id');
      continue;
    }
    rejectUnknownKeys(report, proof, new Set(['id', 'type', 'status', 'relativePath', 'sha256', 'bytes', 'permittedUse', 'sourceUrl']), proofPath);
    if (registryProofs.has(proof.id)) addError(report, 'DUPLICATE_REGISTRY_PROOF_ID', `${proofPath}.id`, `Duplicate trusted proof ${proof.id}`);
    registryProofs.set(proof.id, proof);
    if (!allowedProofTypes.has(proof.type)) addError(report, 'UNKNOWN_SOURCE_PROOF_TYPE', `${proofPath}.type`, `Unknown source proof type: ${proof.type}`);
    if (!allowedProofStatuses.has(proof.status)) addError(report, 'SOURCE_PROOF_NOT_VERIFIED', `${proofPath}.status`, `Trusted proof ${proof.id} is not verified`);
    if (!allowedPermittedUses.has(proof.permittedUse)) addError(report, 'UNKNOWN_PERMITTED_USE', `${proofPath}.permittedUse`, `Unknown permitted use: ${proof.permittedUse}`);
    if (!isNonEmptyString(proof.relativePath)) addError(report, 'REGISTRY_PROOF_PATH_REQUIRED', `${proofPath}.relativePath`, 'Trusted proof needs a portable relative path');
    if (!isNonEmptyString(proof.sha256) || !/^[0-9a-f]{64}$/i.test(proof.sha256)) addError(report, 'REGISTRY_PROOF_SHA256_REQUIRED', `${proofPath}.sha256`, 'Trusted proof needs a SHA-256 digest');
    if (proof.bytes !== undefined && (!Number.isSafeInteger(proof.bytes) || proof.bytes < 0 || proof.bytes > 50 * 1024 * 1024)) {
      addError(report, 'INVALID_REGISTRY_PROOF_SIZE', `${proofPath}.bytes`, 'Trusted proof bytes must be an integer no larger than 50 MiB');
    }
  }

  const sourceProof = Array.isArray(root?.strategy?.sourceProof) ? root.strategy.sourceProof : [];
  const proofIds = new Set();
  for (const [index, proof] of sourceProof.entries()) {
    const proofPath = `strategy.sourceProof.${index}`;
    if (!isRecord(proof)) {
      addError(report, 'INVALID_SOURCE_PROOF_ITEM', proofPath, 'Every source proof must be an object');
      continue;
    }
    rejectUnknownKeys(report, proof, new Set(['id']), proofPath);
    if (!isNonEmptyString(proof.id)) {
      addError(report, 'SOURCE_PROOF_MISSING_ID', `${proofPath}.id`, 'Every source proof needs a non-empty string id');
      continue;
    }
    if (proofIds.has(proof.id)) {
      addError(report, 'DUPLICATE_PROOF_ID', `${proofPath}.id`, `Duplicate proof id ${proof.id}`);
    }
    proofIds.add(proof.id);
    if (!registryProofs.has(proof.id)) addError(report, 'UNKNOWN_REGISTRY_PROOF', `${proofPath}.id`, `Proof ${proof.id} is not present in the trusted registry`);
  }

  const allowedClaimTypes = new Set(['numeric', 'authority', 'attribution', 'observation', 'bounded_inference', 'owner_rule']);
  const allowedClaimStatuses = new Set(['verified', 'owner_source']);
  const registryClaims = new Map();
  for (const [index, claim] of (Array.isArray(registryCarousel?.claims) ? registryCarousel.claims : []).entries()) {
    const claimPath = `trustedRegistry.carousels.${root?.meta?.id}.claims.${index}`;
    if (!isRecord(claim) || !isNonEmptyString(claim.id)) {
      addError(report, 'INVALID_REGISTRY_CLAIM', claimPath, 'Trusted registry claims require an id');
      continue;
    }
    rejectUnknownKeys(report, claim, new Set(['id', 'text', 'type', 'proofIds', 'status']), claimPath);
    if (registryClaims.has(claim.id)) addError(report, 'DUPLICATE_REGISTRY_CLAIM_ID', `${claimPath}.id`, `Duplicate trusted claim ${claim.id}`);
    registryClaims.set(claim.id, claim);
    if (!isNonEmptyString(claim.text) || !allowedClaimTypes.has(claim.type) || !allowedClaimStatuses.has(claim.status) || !Array.isArray(claim.proofIds) || claim.proofIds.length === 0) {
      addError(report, 'INVALID_REGISTRY_CLAIM', claimPath, `Trusted claim ${claim.id} is incomplete`);
    }
  }
  const claimList = Array.isArray(root.claims) ? root.claims : [];
  const claims = new Map();
  for (const [index, claim] of claimList.entries()) {
    const claimPath = `claims.${index}`;
    if (!isRecord(claim)) {
      addError(report, 'INVALID_CLAIM_ITEM', claimPath, 'Every claim must be an object');
      continue;
    }
    rejectUnknownKeys(report, claim, new Set(['id', 'text', 'type', 'proofIds']), claimPath);
    if (!isNonEmptyString(claim.id)) {
      addError(report, 'CLAIM_MISSING_ID', `${claimPath}.id`, 'Every claim needs a non-empty string id');
      continue;
    }
    if (claims.has(claim.id)) {
      addError(report, 'DUPLICATE_CLAIM_ID', `${claimPath}.id`, `Duplicate claim id ${claim.id}`);
    }
    claims.set(claim.id, claim);
    if (!isNonEmptyString(claim.text)) addError(report, 'MISSING_CLAIM_TEXT', `${claimPath}.text`, 'Every claim needs non-empty text');
    if (!allowedClaimTypes.has(claim.type)) addError(report, 'UNKNOWN_CLAIM_TYPE', `${claimPath}.type`, `Unknown claim type: ${claim.type}`);
    const trustedClaim = registryClaims.get(claim.id);
    if (!trustedClaim) {
      addError(report, 'UNKNOWN_REGISTRY_CLAIM', `${claimPath}.id`, `Claim ${claim.id} is not present in the trusted registry`);
    } else if (claim.text !== trustedClaim.text || claim.type !== trustedClaim.type || !sameStringSet(claim.proofIds, trustedClaim.proofIds)) {
      addError(report, 'CLAIM_REGISTRY_MISMATCH', claimPath, `Claim ${claim.id} differs from its trusted registry entry`);
    }
    let proofBound = true;
    if (claim.proofIds !== undefined && !Array.isArray(claim.proofIds)) {
      addError(report, 'INVALID_CLAIM_PROOF_IDS_SHAPE', `${claimPath}.proofIds`, 'Claim proofIds must be an array');
      addError(report, 'CLAIM_PROOF_REQUIRED', `${claimPath}.proofIds`, 'Every claim must reference at least one source proof');
      proofBound = false;
    } else if (!Array.isArray(claim.proofIds) || claim.proofIds.length === 0) {
      addError(report, 'CLAIM_PROOF_REQUIRED', `${claimPath}.proofIds`, 'Every claim must reference at least one source proof');
      proofBound = false;
    } else {
      claim.proofIds.forEach((proofId, proofIndex) => {
        if (!isNonEmptyString(proofId)) {
          addError(report, 'INVALID_PROOF_REFERENCE', `${claimPath}.proofIds.${proofIndex}`, 'Proof references must be non-empty strings');
          proofBound = false;
        } else if (!proofIds.has(proofId)) {
          addError(report, 'UNKNOWN_PROOF_REFERENCE', `${claimPath}.proofIds.${proofIndex}`, `Unknown source proof ${proofId}`);
          proofBound = false;
        } else if (registryProofs.get(proofId)?.permittedUse !== 'claim_support') {
          addError(report, 'PROOF_NOT_AUTHORIZED_FOR_CLAIMS', `${claimPath}.proofIds.${proofIndex}`, `Trusted proof ${proofId} is not authorized for claim support`);
          proofBound = false;
        }
      });
    }
    if (!proofBound || !allowedClaimStatuses.has(trustedClaim?.status)) {
      addError(report, 'UNPROVEN_CLAIM', `claims.${claim.id}`, `${claim.type} claim is not fully proof-bound`);
    }
  }

  const slides = Array.isArray(root.slides) ? root.slides : [];
  if (slides.length && (slides.length < 4 || slides.length > 12)) {
    addError(report, 'INVALID_SLIDE_COUNT', 'slides', 'Carousel must contain 4–12 slides');
  }
  const allowedSlideTypes = new Set(['cover', 'proof', 'statement', 'list', 'payoff', 'cta']);
  if (slides.length && slides[0]?.type !== 'cover') addError(report, 'COVER_MUST_BE_FIRST', 'slides.0.type', 'The first slide must be the cover');
  if (slides.length && slides.at(-1)?.type !== 'cta') addError(report, 'CTA_MUST_BE_LAST', `slides.${slides.length - 1}.type`, 'The final slide must be the CTA');
  if (slides.length && !slides.some((slide) => slide?.type === 'proof')) addError(report, 'PROOF_SLIDE_REQUIRED', 'slides', 'Carousel needs a proof slide');
  if (slides.length && !slides.some((slide) => slide?.type === 'list')) addError(report, 'LIST_SLIDE_REQUIRED', 'slides', 'Carousel needs a bounded framework/list slide');
  if (slides.length && !slides.some((slide) => slide?.type === 'payoff')) addError(report, 'PAYOFF_SLIDE_REQUIRED', 'slides', 'Carousel needs an operating payoff slide');
  if (slides.length) {
    const types = slides.map((slide) => slide?.type);
    const middle = types.slice(2, -2);
    const exactSequence = types[0] === 'cover'
      && types[1] === 'proof'
      && types.at(-2) === 'payoff'
      && types.at(-1) === 'cta'
      && middle.length > 0
      && middle.every((type) => type === 'statement' || type === 'list')
      && middle.includes('list');
    if (!exactSequence) addError(report, 'INVALID_PANEL_SEQUENCE', 'slides', 'Required sequence is cover, proof, statement/list framework panels (including a list), payoff, CTA');
  }
  slides.forEach((slide, index) => {
    const slidePath = `slides.${index}`;
    if (!isRecord(slide)) {
      addError(report, 'INVALID_SLIDE_ITEM', slidePath, 'Every slide must be an object');
      return;
    }
    rejectUnknownKeys(report, slide, new Set(['type', 'eyebrow', 'title', 'body', 'bullets', 'stats', 'claimIds']), slidePath);
    if (!allowedSlideTypes.has(slide.type)) addError(report, 'UNKNOWN_SLIDE_TYPE', `${slidePath}.type`, `Unknown slide type: ${slide.type}`);
    if (!isNonEmptyString(slide.title)) addError(report, 'MISSING_SLIDE_TITLE', `${slidePath}.title`, 'Slide title must be a non-empty string');
    if (slide.eyebrow !== undefined && typeof slide.eyebrow !== 'string') addError(report, 'INVALID_SCALAR_SHAPE', `${slidePath}.eyebrow`, 'Slide eyebrow must be a string');
    if (slide.body !== undefined && typeof slide.body !== 'string') addError(report, 'INVALID_SCALAR_SHAPE', `${slidePath}.body`, 'Slide body must be a string');
    if (index === 0 && words(slide.title) > 12) addError(report, 'COVER_TOO_DENSE', `${slidePath}.title`, 'Cover title must be 12 words or fewer');
    if (index > 0 && words(slide.title) > 14) addError(report, 'TITLE_TOO_DENSE', `${slidePath}.title`, 'Slide title must be 14 words or fewer');
    if (words(slide.body) > 55) addError(report, 'BODY_TOO_DENSE', `${slidePath}.body`, 'Slide body must be 55 words or fewer');

    const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
    if (slide.bullets !== undefined && !Array.isArray(slide.bullets)) addError(report, 'INVALID_BULLETS_SHAPE', `${slidePath}.bullets`, 'Slide bullets must be an array');
    if (bullets.length > 4) addError(report, 'TOO_MANY_BULLETS', `${slidePath}.bullets`, 'Use at most four bullets');
    bullets.forEach((bullet, bulletIndex) => {
      if (!isNonEmptyString(bullet)) addError(report, 'INVALID_BULLET', `${slidePath}.bullets.${bulletIndex}`, 'Every bullet must be a non-empty string');
      else if (words(bullet) > 12) addError(report, 'BULLET_TOO_DENSE', `${slidePath}.bullets.${bulletIndex}`, 'Bullet must be 12 words or fewer');
    });

    const stats = Array.isArray(slide.stats) ? slide.stats : [];
    if (slide.stats !== undefined && !Array.isArray(slide.stats)) addError(report, 'INVALID_STATS_SHAPE', `${slidePath}.stats`, 'Slide stats must be an array');
    if (slide?.type === 'proof') {
      if (stats.length < 1 || stats.length > 3) addError(report, 'PROOF_STATS_REQUIRED', `${slidePath}.stats`, 'Proof slide needs one to three stats');
    }
    stats.forEach((stat, statIndex) => {
      const statPath = `${slidePath}.stats.${statIndex}`;
      if (!isRecord(stat)) {
        addError(report, 'INVALID_STAT_ITEM', statPath, 'Every stat must be an object');
      } else {
        rejectUnknownKeys(report, stat, new Set(['value', 'label']), statPath);
        if ((typeof stat.value !== 'string' && typeof stat.value !== 'number') || String(stat.value).trim() === '' || !isNonEmptyString(stat.label)) {
          addError(report, 'PROOF_STAT_INCOMPLETE', statPath, 'Every proof stat needs a scalar value and non-empty label');
        }
      }
    });
    if (slide.type === 'list' && bullets.length === 0) {
      addError(report, 'LIST_BULLETS_REQUIRED', `${slidePath}.bullets`, 'List slide needs at least one bullet');
    }

    const claimIds = Array.isArray(slide.claimIds) ? slide.claimIds : [];
    if (slide.claimIds !== undefined && !Array.isArray(slide.claimIds)) addError(report, 'INVALID_CLAIM_IDS_SHAPE', `${slidePath}.claimIds`, 'Slide claimIds must be an array');
    if (slide.type === 'proof' && claimIds.length === 0) addError(report, 'PROOF_SLIDE_CLAIMS_REQUIRED', `${slidePath}.claimIds`, 'Every proof slide must reference at least one claim');
    if (slide.type !== 'cta' && claimIds.length === 0) addError(report, 'SLIDE_CLAIMS_REQUIRED', `${slidePath}.claimIds`, 'Every non-CTA slide must reference at least one governed claim');
    for (const [claimIndex, claimId] of claimIds.entries()) {
      if (!isNonEmptyString(claimId)) addError(report, 'INVALID_CLAIM_REFERENCE', `${slidePath}.claimIds.${claimIndex}`, 'Claim references must be non-empty strings');
      else if (!claims.has(claimId)) addError(report, 'UNKNOWN_CLAIM_REFERENCE', `${slidePath}.claimIds.${claimIndex}`, `Unknown claim ${claimId}`);
    }
  });

  const trustedBindings = new Map();
  for (const [index, binding] of (Array.isArray(registryCarousel?.contentBindings) ? registryCarousel.contentBindings : []).entries()) {
    const bindingPath = `trustedRegistry.carousels.${root?.meta?.id}.contentBindings.${index}`;
    if (!isRecord(binding) || !isNonEmptyString(binding.path) || !Object.prototype.hasOwnProperty.call(binding, 'value') || !Array.isArray(binding.claimIds)) {
      addError(report, 'INVALID_CONTENT_BINDING', bindingPath, 'Trusted content bindings require path, value, and claimIds');
      continue;
    }
    rejectUnknownKeys(report, binding, new Set(['path', 'value', 'claimIds']), bindingPath);
    if (trustedBindings.has(binding.path)) addError(report, 'DUPLICATE_CONTENT_BINDING', `${bindingPath}.path`, `Duplicate content binding ${binding.path}`);
    trustedBindings.set(binding.path, binding);
    for (const claimId of binding.claimIds) {
      if (!registryClaims.has(claimId)) addError(report, 'UNKNOWN_BINDING_CLAIM', `${bindingPath}.claimIds`, `Content binding references unknown trusted claim ${claimId}`);
    }
  }
  const governedFields = governedContentFields(root);
  const governedPaths = new Set(governedFields.map((field) => field.path));
  for (const field of governedFields) {
    const binding = trustedBindings.get(field.path);
    if (!binding) {
      addError(report, 'CONTENT_BINDING_REQUIRED', field.path, `Load-bearing field ${field.path} must be anchored in the trusted registry`);
      continue;
    }
    const claimIdsMatch = field.claimIds === null || sameStringSet(field.claimIds, binding.claimIds);
    if (field.value !== binding.value || !claimIdsMatch) {
      addError(report, 'CONTENT_BINDING_MISMATCH', field.path, `Load-bearing field ${field.path} differs from its trusted content binding`);
    }
  }
  for (const bindingPath of trustedBindings.keys()) {
    if (!governedPaths.has(bindingPath)) addError(report, 'ORPHAN_CONTENT_BINDING', bindingPath, `Trusted content binding ${bindingPath} has no governed candidate field`);
  }

  const cta = isNonEmptyString(root?.strategy?.cta?.copy) ? root.strategy.cta.copy : '';
  const allowedCtaJobs = new Set(['DIAGNOSTIC_QUESTION', 'ARTIFACT_REQUEST', 'DECISION_QUESTION']);
  if (isNonEmptyString(root?.strategy?.cta?.job) && !allowedCtaJobs.has(root.strategy.cta.job)) {
    addError(report, 'UNKNOWN_CTA_JOB', 'strategy.cta.job', `Unknown CTA job: ${root.strategy.cta.job}`);
  }
  if (cta && (cta.match(/\?/g) || []).length !== 1) {
    addError(report, 'CTA_NOT_SINGLE_QUESTION', 'strategy.cta.copy', 'CTA must be exactly one question');
  }
  const ctaSlides = slides.filter((slide) => slide?.type === 'cta');
  if (ctaSlides.length !== 1) {
    addError(report, 'CTA_SLIDE_COUNT', 'slides', 'Carousel needs exactly one CTA slide');
  }
  if (ctaSlides.some((slide) => slide.title !== cta)) {
    addError(report, 'CTA_COPY_DRIFT', 'slides', 'CTA slide title must match the governed CTA copy exactly');
  }
  if (ctaSlides.some((slide) => isNonEmptyString(slide.body))) {
    addError(report, 'CTA_BODY_ACTIONABLE', 'slides', 'CTA slide body must be empty; the governed title is the only action');
  }
  const caption = isNonEmptyString(root?.publication?.caption) ? root.publication.caption : '';
  if (cta && caption) {
    const occurrenceCount = caption.split(cta).length - 1;
    if (occurrenceCount !== 1) addError(report, 'CAPTION_CTA_COUNT', 'publication.caption', 'Caption must contain the exact governed CTA exactly once');
    if (!caption.endsWith(cta)) addError(report, 'CAPTION_CTA_NOT_AT_END', 'publication.caption', 'The exact governed CTA must end the caption');
    const withoutGovernedCta = caption.replaceAll(cta, '');
    if (/\b(comment|reply|share|follow|subscribe|download|click|visit|dm|message|tell me|let me know|name the action)\b/i.test(withoutGovernedCta)) {
      addError(report, 'SECONDARY_CTA', 'publication.caption', 'Caption contains a secondary imperative CTA');
    }
  }

  if (words(root?.publication?.caption) > 120) {
    addError(report, 'CAPTION_TOO_DENSE', 'publication.caption', 'Caption must be 120 words or fewer for this factory contract');
  }
  if (words(root?.publication?.hook) > 25) {
    addError(report, 'PUBLICATION_HOOK_TOO_DENSE', 'publication.hook', 'Publication hook must be 25 words or fewer');
  }

  if (root?.strategy?.conversionPath?.profileAuditStatus !== 'owner_approved') {
    report.warnings.push({ code: 'PROFILE_CONVERSION_LAYER_PENDING', path: 'strategy.conversionPath.profileAuditStatus', message: 'Carousel may be explored, but profile conversion leakage remains unresolved' });
  }

  report.ok = report.errors.length === 0;
  return report;
}

export function scoreCandidateGate(spec) {
  const proof = spec?.strategy?.sourceProof || [];
  const gates = spec?.strategy?.oneOneGate || {};
  const criteria = [
    ['profile_headline_present', Boolean(spec?.meta?.profileHeadline), true],
    ['headline_topic_coherence', Boolean(spec?.strategy?.headlineTopicBridge), true],
    ['icp_recognition', Boolean(spec?.strategy?.icp) && gates.icpRecognition === true, true],
    ['know_like_trust_job', Boolean(spec?.strategy?.knowLikeTrustJob), true],
    ['funnel_job', Boolean(spec?.strategy?.funnelJob), true],
    ['meaningful_problem', Boolean(spec?.strategy?.meaningfulProblem) && gates.consequentialProblem === true, true],
    ['authority_calibrated', Boolean(spec?.meta?.authorityPosition), true],
    ['source_proof', proof.length > 0 && gates.authorityOrProof === true, true],
    ['hook_mechanism', Boolean(spec?.strategy?.hookMechanism) && gates.curiosityWithoutBait === true, true],
    ['complete_payoff', Boolean(spec?.strategy?.completePayoff) && gates.completePayoff === true, true],
    ['voice_markers', (spec?.strategy?.voiceMarkers || []).length > 0, true],
    ['carousel_suitability', Boolean(spec?.strategy?.carouselSuitability), true],
    ['cta_job', Boolean(spec?.strategy?.cta?.job && spec?.strategy?.cta?.copy), true],
    ['measurement_hypothesis', (spec?.strategy?.measurementHypothesis?.primary || []).length > 0, true],
    ['publication_hook_cover_coherence', Boolean(spec?.publication?.hook && spec?.publication?.coverBridge), true],
    ['conversion_path_declared', Boolean(spec?.strategy?.conversionPath?.desiredAction && spec?.strategy?.conversionPath?.destination), true],
  ].map(([id, passed, blocking]) => ({ id, passed, blocking }));
  return {
    criteria,
    total: criteria.filter((criterion) => criterion.passed).length,
    maximum: criteria.length,
    blockingFailures: criteria.filter((criterion) => criterion.blocking && !criterion.passed).map((criterion) => criterion.id),
  };
}

function renderStats(stats = []) {
  return `<div class="stats">${stats.map((stat) => `<div class="stat"><strong>${escapeHtml(stat.value)}</strong><span>${escapeHtml(stat.label)}</span></div>`).join('')}</div>`;
}

function renderBullets(bullets = []) {
  return `<ol class="bullets">${bullets.map((bullet, index) => `<li><span>${String(index + 1).padStart(2, '0')}</span>${escapeHtml(bullet)}</li>`).join('')}</ol>`;
}

function renderSlideBody(slide) {
  if (slide.type === 'proof') return `${renderStats(slide.stats)}${slide.body ? `<p class="body">${escapeHtml(slide.body)}</p>` : ''}`;
  if (slide.type === 'list') return renderBullets(slide.bullets);
  return slide.body ? `<p class="body">${escapeHtml(slide.body)}</p>` : '';
}

export function renderDeckHtml(spec, trustedRegistry) {
  const report = validateCarouselSpec(spec, trustedRegistry);
  if (!report.ok) {
    const error = new Error(`Carousel specification failed QA: ${report.errors.map((item) => item.code).join(', ')}`);
    error.report = report;
    throw error;
  }
  if (!Object.prototype.hasOwnProperty.call(THEMES, spec.design.theme)) {
    throw new Error(`Unknown theme: ${spec.design.theme}`);
  }
  const baseTheme = THEMES[spec.design.theme];
  const theme = { ...baseTheme, accent: spec.design.accent || baseTheme.accent };
  const slides = spec.slides.map((slide, index) => {
    const number = String(index + 1).padStart(2, '0');
    const body = renderSlideBody(slide);
    return `<section class="slide ${escapeHtml(slide.type)}" data-slide-id="${escapeHtml(spec.meta.id)}-${number}">
      <div class="grain"></div>
      <header><span>${escapeHtml(slide.eyebrow || '')}</span><span>${number} / ${String(spec.slides.length).padStart(2, '0')}</span></header>
      <main>
        <h1>${escapeHtml(slide.title)}</h1>${body ? `\n        ${body}` : ''}
      </main>
      <footer><span>${escapeHtml(spec.meta.author)}</span><span>${escapeHtml(spec.design.footer || 'SYSTEMS / JUDGMENT / CONSEQUENCE')}</span></footer>
    </section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="en" data-carousel-id="${escapeHtml(spec.meta.id)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(spec.meta.title)} — ${escapeHtml(theme.name)}</title>
<style>
:root {
  --bg: ${theme.background};
  --surface: ${theme.surface};
  --ink: ${theme.ink};
  --muted: ${theme.muted};
  --line: ${theme.line};
  --accent: ${theme.accent};
  --accent-2: ${theme.accent2};
  --cover-glow: ${theme.coverGlow};
  --display: ${theme.display};
  --body: ${theme.body};
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #17191d; }
body { display: grid; gap: 36px; justify-content: center; padding: 36px; font-family: var(--body); }
.slide { width: 1080px; height: 1350px; position: relative; overflow: hidden; background: var(--bg); color: var(--ink); padding: 76px 76px 64px; display: grid; grid-template-rows: auto 1fr auto; border: 1px solid var(--line); isolation: isolate; page-break-after: always; break-after: page; }
.slide:last-child { page-break-after: auto; break-after: auto; }
.slide::before { content: ''; position: absolute; width: 760px; height: 760px; border-radius: 50%; background: radial-gradient(circle, var(--cover-glow), transparent 68%); top: -340px; right: -280px; z-index: -1; }
.grain { position: absolute; inset: 0; pointer-events: none; opacity: .24; background-image: radial-gradient(var(--line) .7px, transparent .7px); background-size: 18px 18px; z-index: -1; }
header, footer { display: flex; justify-content: space-between; align-items: center; color: var(--muted); text-transform: uppercase; letter-spacing: .13em; font-size: 18px; font-weight: 700; }
header { padding-bottom: 26px; border-bottom: 1px solid var(--line); }
footer { padding-top: 22px; border-top: 1px solid var(--line); font-size: 15px; }
main { align-self: center; }
h1 { font-family: var(--display); font-size: 90px; line-height: .96; letter-spacing: -.052em; max-width: 900px; margin: 0; text-wrap: balance; }
.body { font-size: 34px; line-height: 1.38; color: var(--muted); max-width: 820px; margin: 54px 0 0; text-wrap: pretty; }
.cover h1, .cta h1 { font-size: 108px; }
.cover h1::first-line, .payoff h1::first-line { color: var(--accent); }
.cover .body { font-size: 38px; color: var(--ink); max-width: 760px; }
.statement h1 { max-width: 940px; }
.payoff { background: var(--surface); }
.payoff h1 { font-size: 86px; }
.cta { background: var(--accent); color: #07101f; }
.cta header, .cta footer { color: rgba(7,16,31,.68); border-color: rgba(7,16,31,.22); }
.cta .body { color: rgba(7,16,31,.75); }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-top: 70px; }
.stat { min-height: 250px; padding: 34px 28px; display: flex; flex-direction: column; justify-content: space-between; background: var(--surface); border: 1px solid var(--line); }
.stat strong { font-family: var(--display); font-size: 104px; line-height: 1; color: var(--accent); letter-spacing: -.05em; }
.stat span { font-size: 24px; line-height: 1.2; color: var(--muted); text-transform: uppercase; letter-spacing: .08em; font-weight: 700; }
.bullets { list-style: none; padding: 0; margin: 70px 0 0; display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
.bullets li { min-height: 180px; background: var(--surface); border: 1px solid var(--line); padding: 30px; font-size: 32px; font-weight: 700; display: flex; flex-direction: column; justify-content: space-between; }
.bullets li span { color: var(--accent); font-size: 18px; letter-spacing: .15em; }
@media (max-width: 1150px) { body { transform-origin: top left; } }
@media print {
  @page { size: 1080px 1350px; margin: 0; }
  html, body { background: transparent; }
  body { display: block; padding: 0; }
  .slide { border: none; margin: 0; }
}
</style>
</head>
<body>${slides}</body>
</html>`;
}

export { THEMES };
