export function validSpec(overrides = {}) {
  const base = {
    meta: {
      id: 'LP-002', title: 'Four comments. One conversation.', author: 'Vedant Swami',
      profileHeadline: 'Co-founder & CEO @ Helixar | Product Strategy, System Architecture',
      followerContext: '~2,000 followers; owner-supplied 2026-07-21',
      authorityPosition: 'learning from an owned account experiment; not claiming category leadership',
    },
    strategy: {
      icp: 'Founders, operators, developers, and serious professional readers',
      knowLikeTrustJob: 'KNOW — establish Vedant as a systems thinker who measures conversation quality', funnelJob: 'TOFU',
      headlineTopicBridge: 'A system-level critique of professional conversation fits product strategy and system architecture.',
      meaningfulProblem: 'Platform comment totals mix creator replies, applause, and useful audience mechanisms.',
      sourceProof: [{ id: 'IMP-LP001-14H-XLSX' }, { id: 'OBS-LP001-COMMENTS-14H' }],
      hookMechanism: 'Owned-data contradiction: four platform comments contained one substantive audience mechanism.',
      promise: 'A practical rule for separating comments from conversation.',
      completePayoff: 'Count qualified audience comments: observation, mechanism, disagreement, or example.',
      voiceMarkers: ['direct', 'mechanism-first', 'self-aware', 'no guru claim'],
      carouselSuitability: 'Sequential reveal: result → denominator correction → mechanism → rubric → decision.',
      cta: { job: 'DIAGNOSTIC_QUESTION', copy: 'What should a useful LinkedIn comment have to add?' },
      measurementHypothesis: { checkpoint: '24h', primary: ['members_reached', 'qualified_audience_comments'], secondary: ['saves', 'sends', 'profile_views', 'followers_gained'] },
      conversionPath: { profileAuditStatus: 'pending_owner_review', desiredAction: 'Visit the profile and follow for proof-led system and distribution learning.', destination: 'linkedin_profile' },
      oneOneGate: { icpRecognition: true, consequentialProblem: true, authorityOrProof: true, curiosityWithoutBait: true, completePayoff: true },
    },
    design: { theme: 'signal-dark', density: 'sparse', accent: '#7EA2FF', footer: 'SYSTEMS / JUDGMENT / CONSEQUENCE' },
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

export function governedContentPaths(spec) {
  const bindings = [];
  const bind = (path, value, claimIds) => bindings.push({ path, value, claimIds });
  bind('meta.author', spec.meta.author, spec.claims.map((claim) => claim.id));
  bind('design.footer', spec.design.footer, spec.claims.map((claim) => claim.id));
  spec.slides.forEach((slide, slideIndex) => {
    bind(`slides.${slideIndex}.eyebrow`, slide.eyebrow, slide.claimIds);
    for (const key of ['title', 'body']) if (slide[key] !== undefined && !(slide.type === 'cta' && key === 'body')) bind(`slides.${slideIndex}.${key}`, slide[key], slide.claimIds);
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
  return { schemaVersion: 1, carousels: { [spec.meta.id]: {
    proofs: spec.strategy.sourceProof.map((proof, index) => ({ id: proof.id, type: index === 0 ? 'owner_export' : 'owner_screenshot', status: 'verified', relativePath: `lp-002/proof-${index + 1}.txt`, sha256: String.fromCharCode(97 + index).repeat(64), permittedUse: 'claim_support' })),
    claims: spec.claims.map((claim) => ({ ...claim, status: 'verified' })),
    contentBindings: governedContentPaths(spec),
  } } };
}
