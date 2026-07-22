import { isPortableRelativePath, readContainedRegularFile } from './safe-files.mjs';
import { sha256 } from './export.mjs';

function qaError(code, pathName, message) {
  return { code, path: pathName, message };
}

function failure(errors) {
  const error = new Error('Source proof artifacts failed integrity QA');
  error.code = 'POST_RENDER_QA_FAILED';
  error.report = { errors };
  return error;
}

export async function verifySourceProofArtifacts({ spec, trustedRegistry, evidenceRoot }) {
  const errors = [];
  const receipts = [];
  const carousel = trustedRegistry?.carousels?.[spec?.meta?.id];
  const registryProofs = new Map((Array.isArray(carousel?.proofs) ? carousel.proofs : []).map((proof) => [proof.id, proof]));

  for (const [index, reference] of (Array.isArray(spec?.strategy?.sourceProof) ? spec.strategy.sourceProof : []).entries()) {
    const fieldPath = `strategy.sourceProof.${index}.id`;
    const proof = registryProofs.get(reference?.id);
    if (!proof) {
      errors.push(qaError('SOURCE_PROOF_NOT_TRUSTED', fieldPath, `Source proof ${reference?.id} has no trusted registry entry`));
      continue;
    }
    if (proof.status !== 'verified' && proof.status !== 'owner_source') {
      errors.push(qaError('SOURCE_PROOF_NOT_VERIFIED', fieldPath, `Trusted source proof ${proof.id} is not verified`));
      continue;
    }
    if (proof.permittedUse !== 'claim_support' && proof.permittedUse !== 'context_only') {
      errors.push(qaError('UNKNOWN_PERMITTED_USE', fieldPath, `Trusted source proof ${proof.id} has an unknown permitted use`));
      continue;
    }
    if (!isPortableRelativePath(proof.relativePath)) {
      errors.push(qaError('SOURCE_PROOF_UNSAFE_PATH', fieldPath, `Trusted source proof ${proof.id} must use a portable relative path`));
      continue;
    }

    try {
      const { buffer } = await readContainedRegularFile(evidenceRoot, proof.relativePath);
      if (proof.bytes !== undefined && buffer.byteLength !== proof.bytes) {
        errors.push(qaError('SOURCE_PROOF_SIZE_MISMATCH', fieldPath, `Trusted source proof ${proof.id} size does not match the registry`));
        continue;
      }
      const actualSha256 = sha256(buffer);
      if (actualSha256 !== String(proof.sha256).toLowerCase()) {
        errors.push(qaError('SOURCE_PROOF_HASH_MISMATCH', fieldPath, `Source proof ${proof.id} does not match the trusted registry SHA-256`));
        continue;
      }
      receipts.push({
        id: proof.id,
        type: proof.type,
        relative_path: proof.relativePath,
        sha256: actualSha256,
        bytes: buffer.byteLength,
        permitted_use: proof.permittedUse,
        verified: true,
      });
    } catch (error) {
      const code = error.code === 'SYMLINK_REJECTED' || error.code === 'ROOT_SYMLINK_REJECTED'
        ? 'SOURCE_PROOF_SYMLINK_REJECTED'
        : error.code === 'NOT_REGULAR_FILE'
          ? 'SOURCE_PROOF_NOT_FILE'
          : error.code === 'UNSAFE_RELATIVE_PATH'
            ? 'SOURCE_PROOF_UNSAFE_PATH'
            : error.code === 'CONTAINMENT_ESCAPE'
              ? 'SOURCE_PROOF_CONTAINMENT_ESCAPE'
              : error.code === 'FILE_CHANGED_DURING_READ' || error.code === 'FILE_IDENTITY_CHANGED'
                ? 'SOURCE_PROOF_CHANGED_DURING_READ'
                : 'SOURCE_PROOF_UNREADABLE';
      errors.push(qaError(code, fieldPath, `Source proof ${proof.id} could not be securely read: ${error.message}`));
    }
  }

  if (errors.length) throw failure(errors);
  return receipts;
}
