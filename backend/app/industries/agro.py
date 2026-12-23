"""VKR36 Agro industry configuration definition."""

AGRO_CONFIG = {
    "code": "AGRO",
    "display_name": "VKR36 Agro",
    "description": "Agricultural inputs, pesticide, seed, and fertilizer distribution.",
    "config_version": "2026.04.1",
    "supported_modules": [
        "products",
        "inventory",
        "batches",
        "suppliers",
        "purchases",
        "orders",
        "billing",
        "ledger",
        "analytics",
    ],
    "default_terminology": {
        "customer": "Dealer / Retailer",
        "batch": "Batch & Mfg/Exp Lot",
        "unit": "Case / Litre / Kg",
    },
    "default_units": ["Bottle", "Litre", "Kg", "Packet", "Case"],
    "required_product_attributes": [
        "active_ingredient",
        "formulation",
        "cib_reg_no",
        "batch_number",
        "expiry_date",
        "licence_metadata",
    ],
    "feature_defaults": {
        "batch_tracking": True,
        "expiry_tracking": True,
        "fefo_allocation": True,
    },
    "localization_keys": {
        "title": "industries.agro.title",
        "subtitle": "industries.agro.subtitle",
    },
}
