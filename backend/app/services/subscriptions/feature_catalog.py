from typing import Any


FEATURE_CATALOG: dict[str, dict[str, str]] = {
    "face_verification": {
        "name": "Face verification",
        "description": "Require employee face verification when clocking in or out.",
    },
    "payroll": {
        "name": "Payroll",
        "description": "Access payroll and automated wage calculation features.",
    },
    "report_exports": {
        "name": "Report exports",
        "description": "Export attendance and business reports.",
    },
    "multiple_workplaces": {
        "name": "Multiple workplaces",
        "description": "Create and manage multiple workplaces.",
    },
}


def validate_feature_flags(features: dict[str, Any]) -> None:
    """Reject unknown feature codes and non-boolean feature values."""
    if not isinstance(features, dict):
        raise ValueError("Features must be an object.")

    unknown_features = set(features) - set(FEATURE_CATALOG)

    if unknown_features:
        names = ", ".join(sorted(unknown_features))
        raise ValueError(f"Unknown subscription feature(s): {names}")

    for code, enabled in features.items():
        if not isinstance(enabled, bool):
            raise ValueError(
                f"The '{code}' feature value must be true or false."
            )


def get_feature_catalog() -> list[dict[str, str]]:
    """Return feature definitions for the platform-admin dashboard."""
    return [
        {
            "code": code,
            "name": details["name"],
            "description": details["description"],
        }
        for code, details in FEATURE_CATALOG.items()
    ]