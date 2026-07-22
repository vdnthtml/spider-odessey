import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCarouselSpec as validateRaw,
  renderDeckHtml as renderRaw,
  scoreCandidateGate,
} from '../src/factory.mjs';

export function validSpec(overrides = {}) {
  const base = {
    meta: {
      id: 'LP-002',
      title: 'Four comments. One conversation.',
      author: 'Vedant Swami',
      profileHeadline: 'Co-founder & CEO @ Helixar | Product Strategy, System Architecture',
      followerContext: '~2,000 followers; owner-supplied 2026-07-21',
      authorityPosition: 'learning from an owned account experiment; not claiming category leadership',
    },
    strategy: {
      icp: 'Founders, operators, developers, and serious professional readers',
      knowLikeTrustJob: 'KNOW — establish Vedant as a systems thinker who measures conversation quality',
      funnelJob: 'TOFU',
      headlineTopicBridge: 'A system-level critique of professional conversation fits product strategy and system architecture.',
      meaningfulProblem: 'Platform comment totals mix creator replies, applause, and useful audience mechanisms.',
      sourceProof: [
        { id: 'IMP-LP001-14H-XLSX' },
        { id: 'OBS-LP001-COMMENTS-14H' },
      ],
      hookMechanism: 'Owned-data contradiction: four platform comments contained one substantive audience mechanism.',
      promise: 'A practical rule for separating comments from conversation.',
      completePayoff: 'Count qualified audience comments: observation, mechanism, disagreement, or example.',
      voiceMarkers: ['direct', 'mechanism-first', 'self-aware', 'no guru claim'],
      carouselSuitability: 'Sequential reveal: result → denominator correction → mechanism → rubric → decision.',
      cta: {
        job: 'DIAGNOSTIC_QUESTION',
        copy: 'What should a useful LinkedIn comment have to add?',
      },
      measurementHypothesis: {
        checkpoint: '24h',
        primary: ['members_reached', 'qualified_audience_comments'],
        secondary: ['saves', 'sends', 'profile_views', 'followers_gained'],
      },
      conversionPath: {
        profileAuditStatus: 'pending_owner_review',
        desiredAction: 'Visit the profile and follow for proof-led system and distribution learning.',
        destination: 'linkedin_profile',
      },
      oneOneGate: {
        icpRecognition: true,
        consequentialProblem: true,
        authorityOrProof: true,
        curiosityWithoutBait: true,
        completePayoff: true,
      },
    },
    design: {
      theme: 'signal-dark',
      density: 'sparse',
      accent: '#7EA2FF',
      footer: 'SYSTEMS / JUDGMENT / CONSEQUENCE',
    },
    publication: {
      hook: 'My first LinkedIn post got four comments. Only one contained a conversation.',
      coverBridge: 'The caption and cover use the same owned-data denominator correction.',
      caption: 'My first LinkedIn post showed 4 comments. Two were mine. Of the two audience comments, one contained an actual mechanism. So I am changing the metric: stop counting comments; start counting qualified audience comments. What should a useful LinkedIn comment have to add?',
      altText: 'Six-panel carousel explaining that four platform comments contained two audience comments and one substantive mechanism, then defining four qualities of a useful comment.',
    },
    claims: [
      { id: 'C1', text: 'The post received 362 impressions and reached 208 members.', type: 'numeric', proofIds: ['IMP-LP001-14H-XLSX'] },
      { id: 'C2', text: 'Four platform comments were two audience comments and two author replies.', type: 'numeric', proofIds: ['OBS-LP001-COMMENTS-14H'] },
      { id: 'C3', text: 'Only one visible audience comment supplied a substantive mechanism.', type: 'numeric', proofIds: ['OBS-LP001-COMMENTS-14H'] },
    ],
    slides: [
      { type: 'cover', eyebrow: 'POST 01 — WHAT THE NUMBER HID', title: 'Four comments. One conversation.', body: 'What my first LinkedIn experiment exposed.', claimIds: ['C2', 'C3'] },
      { type: 'proof', eyebrow: 'THE ACTUAL DENOMINATOR', title: 'The number looked better than the conversation.', stats: [{ value: '4', label: 'platform comments' }, { value: '2', label: 'audience comments' }, { value: '1', label: 'useful mechanism' }], claimIds: ['C2', 'C3'] },
      { type: 'statement', eyebrow: 'THE MECHANISM', title: 'Saying nothing carries no visible cost.', body: 'Applause and a real explanation occupy the same space. The total cannot tell them apart.', claimIds: ['C2', 'C3'] },
      { type: 'list', eyebrow: 'A BETTER STANDARD', title: 'A useful comment adds one of four things.', bullets: ['An observation', 'A mechanism', 'A disagreement', 'A concrete example'], claimIds: ['C3'] },
      { type: 'payoff', eyebrow: 'THE METRIC CHANGES', title: 'Stop counting comments. Start counting conversation.', body: 'My operating metric is now qualified audience comments—not the platform total.', claimIds: ['C2'] },
      { type: 'cta', eyebrow: 'YOUR TURN', title: 'What should a useful LinkedIn comment have to add?', claimIds: [] },
    ],
  };
  return structuredClone(Object.assign(base, overrides));
}

function governedContentPaths(spec) {
  const bindings = [];
  const bind = (fieldPath, value, claimIds) => bindings.push({ path: fieldPath, value, claimIds });
  bind('meta.author', spec.meta.author, spec.claims.map((claim) => claim.id));
  bind('design.footer', spec.design.footer, spec.claims.map((claim) => claim.id));
  spec.slides.forEach((slide, slideIndex) => {
    bind(`slides.${slideIndex}.eyebrow`, slide.eyebrow, slide.claimIds);
    for (const key of ['title', 'body']) {
      if (slide[key] !== undefined && !(slide.type === 'cta' && key === 'body')) {
        bind(`slides.${slideIndex}.${key}`, slide[key], slide.claimIds);
      }
    }
    (slide.bullets || []).forEach((bullet, index) => bind(`slides.${slideIndex}.bullets.${index}`, bullet, slide.claimIds));
    (slide.stats || []).forEach((stat, index) => {
      bind(`slides.${slideIndex}.stats.${index}.value`, stat.value, slide.claimIds);
      bind(`slides.${slideIndex}.stats.${index}.label`, stat.label, slide.claimIds);
    });
  });
  bind('publication.hook', spec.publication.hook, spec.claims.map((claim) => claim.id));
  bind('publication.coverBridge', spec.publication.coverBridge, spec.claims.map((claim) => claim.id));
  bind('publication.caption', spec.publication.caption, spec.claims.map((claim) => claim.id));
  bind('publication.altText', spec.publication.altText, spec.claims.map((claim) => claim.id));
  return bindings;
}

export function validRegistry(spec = validSpec()) {
  return {
    schemaVersion: 1,
    carousels: {
      [spec.meta.id]: {
        proofs: spec.strategy.sourceProof.map((proof, index) => ({
          id: proof.id,
          type: index === 0 ? 'owner_export' : 'owner_screenshot',
          status: 'verified',
          relativePath: `lp-002/proof-${index + 1}.txt`,
          sha256: String.fromCharCode(97 + index).repeat(64),
          permittedUse: 'claim_support',
        })),
        claims: spec.claims.map((claim) => ({ ...claim, status: 'verified' })),
        contentBindings: governedContentPaths(spec),
      },
    },
  };
}

function validateCarouselSpec(spec, registry = validRegistry()) {
  return validateRaw(spec, registry);
}

function renderDeckHtml(spec, registry = validRegistry(spec)) {
  return renderRaw(spec, registry);
}

test('accepts a complete, proof-bound carousel specification', () => {
  const report = validateCarouselSpec(validSpec());
  assert.equal(report.ok, true);
  assert.deepEqual(report.errors, []);
});

test('rejects missing identity-content bridge and candidate strategy fields', () => {
  const spec = validSpec();
  delete spec.strategy.headlineTopicBridge;
  delete spec.strategy.knowLikeTrustJob;
  delete spec.meta.title;
  const report = validateCarouselSpec(spec);
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((e) => e.code === 'MISSING_HEADLINE_TOPIC_BRIDGE'));
  assert.ok(report.errors.some((e) => e.code === 'MISSING_KLT_JOB'));
  assert.ok(report.errors.some((e) => e.code === 'MISSING_TITLE'));
});

test('rejects numeric or authority claims without resolvable proof', () => {
  const spec = validSpec();
  spec.claims.push({ id: 'C4', text: 'Vedant is a top 1% LinkedIn operator.', type: 'authority', proofIds: [], status: 'unverified' });
  spec.slides[0].claimIds.push('C4');
  const report = validateCarouselSpec(spec);
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((e) => e.code === 'UNPROVEN_CLAIM' && e.path.includes('C4')));
});

test('rejects mobile-unreadable cover and slide density', () => {
  const spec = validSpec();
  spec.slides[0].title = 'This cover has far too many words to remain readable inside a mobile LinkedIn document preview';
  spec.slides[3].bullets.push('An additional bullet that exceeds the density limit and keeps going without restraint');
  const report = validateCarouselSpec(spec);
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((e) => e.code === 'COVER_TOO_DENSE'));
  assert.ok(report.errors.some((e) => e.code === 'BULLET_TOO_DENSE'));
});

test('rejects an ungoverned caption and missing hook-to-cover bridge', () => {
  const spec = validSpec();
  delete spec.publication.coverBridge;
  spec.publication.caption = Array.from({ length: 121 }, () => 'word').join(' ');
  const report = validateCarouselSpec(spec);
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((e) => e.code === 'MISSING_HOOK_COVER_BRIDGE'));
  assert.ok(report.errors.some((e) => e.code === 'CAPTION_TOO_DENSE'));
  assert.ok(report.warnings.some((e) => e.code === 'PROFILE_CONVERSION_LAYER_PENDING'));
});

test('rejects unsafe design tokens, unknown slide types, and titles above the documented limit', () => {
  const spec = validSpec();
  spec.design.accent = '#fff;}</style><script>alert(1)</script>';
  spec.meta.id = '../escape';
  spec.slides[2].type = 'unknown';
  spec.slides[2].title = 'One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen';
  const report = validateCarouselSpec(spec);
  const codes = new Set(report.errors.map((item) => item.code));
  assert.equal(report.ok, false);
  assert.ok(codes.has('INVALID_ACCENT_COLOR'));
  assert.ok(codes.has('INVALID_ID'));
  assert.ok(codes.has('UNKNOWN_SLIDE_TYPE'));
  assert.ok(codes.has('TITLE_TOO_DENSE'));
});

test('rejects incomplete proof/list structures and CTA drift', () => {
  const spec = validSpec();
  const registry = validRegistry(spec);
  registry.carousels['LP-002'].proofs[0].status = 'unverified';
  spec.slides[1].stats = [];
  spec.slides[3].bullets = [];
  spec.slides[5].title = 'A different question?';
  spec.slides.push({ type: 'cta', eyebrow: 'Again', title: 'Another question?', claimIds: [] });
  const report = validateCarouselSpec(spec, registry);
  const codes = new Set(report.errors.map((item) => item.code));
  assert.equal(report.ok, false);
  assert.ok(codes.has('SOURCE_PROOF_NOT_VERIFIED'));
  assert.ok(codes.has('PROOF_STATS_REQUIRED'));
  assert.ok(codes.has('LIST_BULLETS_REQUIRED'));
  assert.ok(codes.has('CTA_SLIDE_COUNT'));
  assert.ok(codes.has('CTA_COPY_DRIFT'));
});

test('rejects duplicate proof and claim identifiers', () => {
  const spec = validSpec();
  spec.strategy.sourceProof.push({ id: 'IMP-LP001-14H-XLSX', type: 'screenshot', status: 'verified' });
  spec.claims.push({ id: 'C1', type: 'numeric', text: 'Duplicate.', proofIds: ['P1'], status: 'verified' });
  const report = validateCarouselSpec(spec);
  const codes = new Set(report.errors.map((item) => item.code));
  assert.ok(codes.has('DUPLICATE_PROOF_ID'));
  assert.ok(codes.has('DUPLICATE_CLAIM_ID'));
});

test('returns controlled errors for malformed object, scalar, and array shapes', () => {
  const malformedSpecs = [
    null,
    [],
    { design: null },
    { design: 'signal-dark', claims: {}, slides: {}, strategy: { sourceProof: {} } },
  ];

  for (const spec of malformedSpecs) {
    assert.doesNotThrow(() => validateCarouselSpec(spec));
    const report = validateCarouselSpec(spec);
    assert.equal(report.ok, false);
    assert.ok(report.errors.length > 0);
  }

  const spec = validSpec();
  spec.meta.title = '   ';
  spec.design = [];
  spec.strategy.sourceProof = 'proof';
  spec.claims = { id: 'C1' };
  spec.slides[1].stats = '4';
  spec.slides[3].bullets = 'not-an-array';
  spec.slides[4].claimIds = 'C2';
  const report = validateCarouselSpec(spec);
  const codes = new Set(report.errors.map((item) => item.code));
  assert.equal(report.ok, false);
  assert.ok(codes.has('MISSING_TITLE'));
  assert.ok(codes.has('INVALID_DESIGN_SHAPE'));
  assert.ok(codes.has('INVALID_SOURCE_PROOF_SHAPE'));
  assert.ok(codes.has('INVALID_CLAIMS_SHAPE'));
  assert.ok(codes.has('INVALID_STATS_SHAPE'));
  assert.ok(codes.has('INVALID_BULLETS_SHAPE'));
  assert.ok(codes.has('INVALID_CLAIM_IDS_SHAPE'));

  const nestedShapes = validSpec();
  nestedShapes.design.density = [];
  nestedShapes.claims[0].proofIds = 'IMP-LP001-14H-XLSX';
  const nestedCodes = new Set(validateCarouselSpec(nestedShapes).errors.map((item) => item.code));
  assert.ok(nestedCodes.has('INVALID_DESIGN_DENSITY'));
  assert.ok(nestedCodes.has('INVALID_CLAIM_PROOF_IDS_SHAPE'));
});

test('rejects claim and proof type bypasses, empty claims, and unbound proof slides', () => {
  const cases = [];

  const unknownClaimType = validSpec();
  unknownClaimType.claims[0].type = 'marketing_vibe';
  cases.push([unknownClaimType, 'UNKNOWN_CLAIM_TYPE']);

  const unknownProofType = validSpec();
  const unknownProofTypeRegistry = validRegistry(unknownProofType);
  unknownProofTypeRegistry.carousels['LP-002'].proofs[0].type = 'trust_me';
  cases.push([unknownProofType, 'UNKNOWN_SOURCE_PROOF_TYPE', unknownProofTypeRegistry]);

  const unknownProofStatus = validSpec();
  const unknownProofStatusRegistry = validRegistry(unknownProofStatus);
  unknownProofStatusRegistry.carousels['LP-002'].proofs[0].status = 'published';
  cases.push([unknownProofStatus, 'SOURCE_PROOF_NOT_VERIFIED', unknownProofStatusRegistry]);

  const missingText = validSpec();
  missingText.claims[0].text = '  ';
  cases.push([missingText, 'MISSING_CLAIM_TEXT']);

  const unresolvedProof = validSpec();
  unresolvedProof.claims[0].proofIds = ['DOES-NOT-EXIST'];
  cases.push([unresolvedProof, 'UNKNOWN_PROOF_REFERENCE']);

  const emptyClaims = validSpec();
  emptyClaims.claims = [];
  emptyClaims.slides.forEach((slide) => { slide.claimIds = []; });
  cases.push([emptyClaims, 'CLAIMS_REQUIRED']);

  const unboundProofSlide = validSpec();
  unboundProofSlide.slides[1].claimIds = [];
  cases.push([unboundProofSlide, 'PROOF_SLIDE_CLAIMS_REQUIRED']);

  for (const [spec, expectedCode, registry] of cases) {
    const report = validateCarouselSpec(spec, registry);
    assert.equal(report.ok, false, expectedCode);
    assert.ok(report.errors.some((item) => item.code === expectedCode), expectedCode);
  }
});

test('requires independently resolvable proof receipts', () => {
  const spec = validSpec();
  const registry = validRegistry(spec);
  delete registry.carousels['LP-002'].proofs[0].relativePath;
  registry.carousels['LP-002'].proofs[1].sha256 = 'not-a-digest';
  delete registry.carousels['LP-002'].proofs[1].permittedUse;
  const codes = new Set(validateCarouselSpec(spec, registry).errors.map((item) => item.code));
  assert.ok(codes.has('REGISTRY_PROOF_PATH_REQUIRED'));
  assert.ok(codes.has('REGISTRY_PROOF_SHA256_REQUIRED'));
  assert.ok(codes.has('UNKNOWN_PERMITTED_USE'));
});

test('enforces native panel order, governed CTA job, caption CTA, and claim binding', () => {
  const spec = validSpec();
  spec.slides[0].type = 'statement';
  spec.slides[1].type = 'cover';
  spec.slides[4].type = 'statement';
  spec.strategy.cta.job = 'ENGAGEMENT_BAIT';
  spec.publication.caption = 'This caption drops the governed diagnostic question.';
  spec.slides[2].claimIds = [];
  const codes = new Set(validateCarouselSpec(spec).errors.map((item) => item.code));
  assert.ok(codes.has('COVER_MUST_BE_FIRST'));
  assert.ok(codes.has('PAYOFF_SLIDE_REQUIRED'));
  assert.ok(codes.has('UNKNOWN_CTA_JOB'));
  assert.ok(codes.has('CAPTION_CTA_COUNT'));
  assert.ok(codes.has('SLIDE_CLAIMS_REQUIRED'));
});

test('scores every required candidate-quality gate explicitly', () => {
  const score = scoreCandidateGate(validSpec());
  assert.equal(score.total, score.maximum);
  assert.equal(score.blockingFailures.length, 0);
  assert.ok(score.criteria.some((criterion) => criterion.id === 'headline_topic_coherence'));
  assert.ok(score.criteria.some((criterion) => criterion.id === 'complete_payoff'));
});

test('renders an editable fixed-size HTML deck with proof and slide identifiers', () => {
  const html = renderDeckHtml(validSpec());
  assert.match(html, /data-carousel-id="LP-002"/);
  assert.match(html, /data-slide-id="LP-002-01"/);
  assert.match(html, /Four comments\. One conversation\./);
  assert.match(html, /--accent: #7EA2FF/);
  assert.match(html, /SYSTEMS \/ JUDGMENT \/ CONSEQUENCE/);
  assert.match(html, /\.slide:last-child/);
  assert.equal((html.match(/class="slide /g) || []).length, 6);
});

test('escapes every user-authored HTML fragment instead of injecting markup', () => {
  const spec = validSpec();
  spec.meta.author = 'Vedant <script>globalThis.pwned = true</script>';
  spec.slides[0].body = '<img src=x onerror="globalThis.pwned=true">';
  spec.slides[1].stats[0] = { value: '<svg/onload=alert(1)>', label: '"quoted" & labeled' };
  spec.slides[3].bullets[0] = '<a href="javascript:alert(1)">click</a>';
  const html = renderDeckHtml(spec);

  assert.doesNotMatch(html, /<script>globalThis\.pwned/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /<svg\/onload/);
  assert.doesNotMatch(html, /<a href="javascript:/);
  assert.match(html, /&lt;script&gt;globalThis\.pwned = true&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=&quot;globalThis\.pwned=true&quot;&gt;/);
  assert.match(html, /&lt;svg\/onload=alert\(1\)&gt;/);
  assert.match(html, /&lt;a href=&quot;javascript:alert\(1\)&quot;&gt;click&lt;\/a&gt;/);
});

test('rejects inherited prototype keys as themes in validation and rendering', () => {
  for (const theme of ['__proto__', 'constructor', 'toString']) {
    const spec = validSpec();
    const registry = validRegistry(spec);
    spec.design.theme = theme;
    const report = validateCarouselSpec(spec, registry);
    assert.equal(report.ok, false, theme);
    assert.ok(report.errors.some((error) => error.code === 'UNKNOWN_THEME'), theme);
    assert.throws(() => renderDeckHtml(spec, registry), /failed QA/, theme);
  }
});

test('rejects drift in every governed rendered field and publication copy', () => {
  const mutations = [
    (spec) => { spec.slides[0].title = 'Fabricated cover claim.'; },
    (spec) => { spec.slides[2].body = 'Fabricated explanation.'; },
    (spec) => { spec.slides[3].bullets[0] = 'Fabricated mechanism'; },
    (spec) => { spec.slides[1].stats[0].value = '99%'; },
    (spec) => { spec.slides[1].stats[0].label = 'fabricated label'; },
    (spec) => { spec.publication.hook = 'Fabricated publication hook.'; },
    (spec) => { spec.slides[0].eyebrow = 'FABRICATED EYEBROW'; },
    (spec) => { spec.publication.coverBridge = 'Fabricated cover bridge.'; },
    (spec) => { spec.publication.altText = 'Fabricated alt text.'; },
    (spec) => { spec.meta.author = 'Fabricated Author'; },
    (spec) => { spec.design.footer = 'FABRICATED FOOTER'; },
    (spec) => { spec.publication.caption = `${spec.publication.caption} Fabricated claim.`; },
  ];
  for (const mutate of mutations) {
    const spec = validSpec();
    const registry = validRegistry(spec);
    mutate(spec);
    const report = validateCarouselSpec(spec, registry);
    assert.equal(report.ok, false);
    assert.ok(report.errors.some((error) => error.code === 'CONTENT_BINDING_MISMATCH'), JSON.stringify(report.errors));
  }
});

test('requires registry-authorized claim support for every proof on every claim', () => {
  for (const permittedUse of ['do_not_use_for_claims', 'caption_only', '', null]) {
    const spec = validSpec();
    const registry = validRegistry(spec);
    registry.carousels['LP-002'].proofs[0].permittedUse = permittedUse;
    const report = validateCarouselSpec(spec, registry);
    assert.equal(report.ok, false, String(permittedUse));
    assert.ok(report.errors.some((error) => ['UNKNOWN_PERMITTED_USE', 'PROOF_NOT_AUTHORIZED_FOR_CLAIMS'].includes(error.code)), JSON.stringify(report.errors));
  }
});

test('enforces the exact native structural sequence without interleaving or duplicates', () => {
  const invalidSequences = [
    ['cover', 'statement', 'proof', 'list', 'payoff', 'cta'],
    ['cover', 'proof', 'payoff', 'list', 'statement', 'cta'],
    ['cover', 'proof', 'statement', 'list', 'proof', 'payoff', 'cta'],
    ['cover', 'proof', 'statement', 'list', 'payoff', 'payoff', 'cta'],
  ];
  for (const sequence of invalidSequences) {
    const spec = validSpec();
    const registry = validRegistry(spec);
    spec.slides = sequence.map((type, index) => structuredClone(spec.slides[Math.min(index, spec.slides.length - 1)]));
    spec.slides.forEach((slide, index) => { slide.type = sequence[index]; });
    const report = validateCarouselSpec(spec, registry);
    assert.equal(report.ok, false, sequence.join(','));
    assert.ok(report.errors.some((error) => error.code === 'INVALID_PANEL_SEQUENCE'), JSON.stringify(report.errors));
  }
});

test('enforces one CTA job with an empty body and one exact caption-ending CTA', () => {
  const bodySpec = validSpec();
  const bodyRegistry = validRegistry(bodySpec);
  bodySpec.slides.at(-1).body = 'Comment below with your answer.';
  let report = validateCarouselSpec(bodySpec, bodyRegistry);
  assert.ok(report.errors.some((error) => error.code === 'CTA_BODY_ACTIONABLE'));

  const captionSpec = validSpec();
  const captionRegistry = validRegistry(captionSpec);
  captionSpec.publication.caption = `${captionSpec.strategy.cta.copy} Comment below. ${captionSpec.strategy.cta.copy}`;
  report = validateCarouselSpec(captionSpec, captionRegistry);
  assert.ok(report.errors.some((error) => error.code === 'CAPTION_CTA_COUNT'));
  assert.ok(report.errors.some((error) => error.code === 'SECONDARY_CTA'));

  const trailingSpec = validSpec();
  const trailingRegistry = validRegistry(trailingSpec);
  trailingSpec.publication.caption = `${trailingSpec.publication.caption} Thanks.`;
  report = validateCarouselSpec(trailingSpec, trailingRegistry);
  assert.ok(report.errors.some((error) => error.code === 'CAPTION_CTA_NOT_AT_END'));
});

test('rejects unknown properties and bounded-field exhaustion', () => {
  const extra = validSpec();
  const extraRegistry = validRegistry(extra);
  extra.slides[0].onRender = '<script>unsafe()</script>';
  let report = validateCarouselSpec(extra, extraRegistry);
  assert.ok(report.errors.some((error) => error.code === 'UNKNOWN_PROPERTY'));

  const huge = validSpec();
  const hugeRegistry = validRegistry(huge);
  huge.publication.altText = 'x'.repeat(5001);
  huge.strategy.voiceMarkers = Array.from({ length: 101 }, (_, index) => `marker-${index}`);
  report = validateCarouselSpec(huge, hugeRegistry);
  assert.ok(report.errors.some((error) => error.code === 'STRING_TOO_LONG'));
  assert.ok(report.errors.some((error) => error.code === 'ARRAY_TOO_LONG'));
});

test('rejects unknown properties in trusted-registry root and carousel entries', () => {
  const spec = validSpec();
  const rootRegistry = validRegistry(spec);
  rootRegistry.untrustedOverride = true;
  let report = validateCarouselSpec(spec, rootRegistry);
  assert.ok(report.errors.some((error) => error.code === 'UNKNOWN_PROPERTY' && error.path === 'trustedRegistry.untrustedOverride'));

  const carouselRegistry = validRegistry(spec);
  carouselRegistry.carousels['LP-002'].untrustedOverride = true;
  report = validateCarouselSpec(spec, carouselRegistry);
  assert.ok(report.errors.some((error) => error.code === 'UNKNOWN_PROPERTY' && error.path.endsWith('.untrustedOverride')));
});
