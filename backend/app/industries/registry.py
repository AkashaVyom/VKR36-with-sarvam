"""Configuration-driven Industry Registry."""

from app.core.constants import IndustryCode
from app.core.exceptions import ValidationFailure
from app.industries.agro import AGRO_CONFIG
from app.industries.aqua import AQUA_CONFIG
from app.industries.retail import RETAIL_CONFIG

INDUSTRY_REGISTRY: dict[str, dict] = {
    IndustryCode.AGRO.value: AGRO_CONFIG,
    IndustryCode.AQUA.value: AQUA_CONFIG,
    IndustryCode.RETAIL.value: RETAIL_CONFIG,
}


def get_industry_definition(code: str) -> dict:
    norm = code.strip().upper()
    if norm not in INDUSTRY_REGISTRY:
        raise ValidationFailure(f"Unsupported industry code: {code}", code="UNSUPPORTED_INDUSTRY")
    return INDUSTRY_REGISTRY[norm]


def list_industry_definitions() -> list[dict]:
    return list(INDUSTRY_REGISTRY.values())
