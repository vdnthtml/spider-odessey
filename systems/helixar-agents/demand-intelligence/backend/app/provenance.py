"""Reviewed source governance records used by the fixture terms gate."""

from __future__ import annotations

from datetime import UTC, datetime

from app.contracts import SourceManifest

TERMS_REVIEWED_AT = datetime(2026, 7, 12, tzinfo=UTC)


def source_manifests() -> list[SourceManifest]:
    manifests: list[SourceManifest] = []
    for index in range(1, 5):
        manifests.append(
            SourceManifest(
                source_id=f"fixture-source-{index}",
                source_family_id=f"family:{index}",
                display_name=f"Synthetic Allowlisted Source {index}",
                base_url=f"https://fixture.example.invalid/source-{index}",
                documentation_url="https://fixture.example.invalid/docs",
                access_kind="fixture",
                terms_url="https://fixture.example.invalid/terms",
                license="synthetic-fixture",
                allowed_use="allow",
                requires_auth=False,
                rate_policy="not-applicable",
                freshness_sla="fixed-fixture-clock",
                reliability_grade="fixture",
                bias_notes="Synthetic acceptance evidence only.",
                connector_version="fixture.v1",
                terms_reviewed_at=TERMS_REVIEWED_AT,
                enabled=True,
            )
        )
    for source_id, family_id, display in (
        ("product-hunt", "family:product-hunt", "Product Hunt (denied in MVP)"),
        ("reddit", "family:reddit", "Reddit (denied in MVP)"),
    ):
        manifests.append(
            SourceManifest(
                source_id=source_id,
                source_family_id=family_id,
                display_name=display,
                base_url=f"https://fixture.example.invalid/{source_id}",
                documentation_url="https://fixture.example.invalid/policy-reference",
                access_kind="fixture",
                terms_url="https://fixture.example.invalid/terms-reference",
                license="not-authorized",
                allowed_use="deny",
                requires_auth=True,
                rate_policy="disabled",
                freshness_sla="not-applicable",
                reliability_grade="disabled",
                bias_notes="No approved commercial source manifest; fixture gate only.",
                connector_version="fixture.v1",
                terms_reviewed_at=TERMS_REVIEWED_AT,
                enabled=False,
            )
        )
    return sorted(manifests, key=lambda item: item.source_id)
