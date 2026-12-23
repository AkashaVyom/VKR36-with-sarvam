"""VKR36 Retail industry configuration definition."""

RETAIL_CONFIG = {
    "code": "RETAIL",
    "display_name": "VKR36 Retail",
    "description": "Kirana, FMCG, and wholesale beat-route distribution.",
    "config_version": "2026.04.1",
    "supported_modules": [
        "products",
        "inventory",
        "suppliers",
        "purchases",
        "orders",
        "billing",
        "ledger",
        "analytics",
    ],
    "default_terminology": {
        "customer": "Kirana / Retail Store",
        "batch": "MRP & Pack Batch",
        "unit": "Case / Carton / Piece",
    },
    "default_units": ["Piece", "Strip", "Box", "Carton", "Case"],
    "required_product_attributes": [
        "mrp",
        "carton_to_piece_ratio",
        "bulk_pricing_tier",
        "scheme_tag",
    ],
    "feature_defaults": {
        "batch_tracking": False,
        "expiry_tracking": False,
        "trade_schemes": True,
    },
    "localization_keys": {
        "title": "industries.retail.title",
        "subtitle": "industries.retail.subtitle",
    },
}
