"""VKR36 Aqua industry configuration definition."""

AQUA_CONFIG = {
    "code": "AQUA",
    "display_name": "VKR36 Aqua",
    "description": "Aquaculture feed, prawn seed, probiotic, and hatchery distribution.",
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
        "customer": "Farmer / Hatchery Dealer",
        "batch": "Feed Lot & Probiotic Batch",
        "unit": "25 Kg Bag / Litre",
    },
    "default_units": ["25 Kg Bag", "Kg", "Litre", "Tin", "Million Seed"],
    "required_product_attributes": [
        "target_species",
        "protein_grade",
        "hatchery_source",
        "seed_booking_lot",
        "storage_condition",
    ],
    "feature_defaults": {
        "batch_tracking": True,
        "expiry_tracking": True,
        "delivery_scheduling": True,
    },
    "localization_keys": {
        "title": "industries.aqua.title",
        "subtitle": "industries.aqua.subtitle",
    },
}
