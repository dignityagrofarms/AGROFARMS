-- Existing storefront definitions only. Stock quantities come from farm records.
INSERT INTO public.app_settings(key, value) VALUES (
  'catalog:base:v1',
  $catalog$[
  {
    "id": "live",
    "name": "Live Broiler Chicken (weighed at farm)",
    "unitLabel": "per bird",
    "description": "Healthy, well-raised live broiler chickens sold by the kilogram at farm price in Owerri. Weighed in your presence, never cheated, always fresh.",
    "image": "https://dignityagrofarms.com/assets/live-broiler.jpg",
    "options": [
      {
        "id": "1_5kg",
        "label": "Small · 1.5 Kg",
        "price": 5250,
        "soldOut": true
      },
      {
        "id": "2kg",
        "label": "Medium · 2 Kg",
        "price": 7000,
        "soldOut": true
      },
      {
        "id": "2_5kg",
        "label": "Medium plus · 2.5 Kg",
        "price": 8750,
        "soldOut": true
      },
      {
        "id": "3kg",
        "label": "Large · 3 Kg",
        "price": 10500
      },
      {
        "id": "3_5kg",
        "label": "Extra Large · 3.5 Kg",
        "price": 12000
      }
    ]
  },
  {
    "id": "dressed",
    "name": "Dressed Chicken (ready-to-cook)",
    "unitLabel": "per bird",
    "description": "Freshly cleaned and dressed broiler chickens, never frozen, delivered straight from our farm to your kitchen in Owerri.",
    "image": "https://dignityagrofarms.com/assets/dressed-chicken.jpg",
    "options": [
      {
        "id": "1_5kg",
        "label": "Small · 1.5 Kg",
        "price": 6000,
        "soldOut": true
      },
      {
        "id": "2kg",
        "label": "Medium · 2 Kg",
        "price": 8000,
        "soldOut": true
      },
      {
        "id": "2_5kg",
        "label": "Medium plus · 2.5 Kg",
        "price": 10000,
        "soldOut": true
      },
      {
        "id": "3kg",
        "label": "Large · 3 Kg",
        "price": 10500
      },
      {
        "id": "3_5kg",
        "label": "Extra Large · 3.5 Kg",
        "price": 13000
      }
    ]
  },
  {
    "id": "eggs",
    "name": "Fresh Table Eggs",
    "unitLabel": "per pack",
    "description": "Farm-fresh table eggs collected daily from our layer flock. Supplied by the dozen, half crate, or full crate to homes, shops, bakeries and events in Owerri.",
    "image": "https://dignityagrofarms.com/assets/eggs.jpg",
    "options": [
      {
        "id": "dozen",
        "label": "Dozen (12)",
        "price": 1800,
        "soldOut": true
      },
      {
        "id": "half_crate",
        "label": "Half crate (15)",
        "price": 2300,
        "soldOut": true
      },
      {
        "id": "crate",
        "label": "Full crate or tray (30)",
        "price": 4500,
        "soldOut": true
      }
    ]
  },
  {
    "id": "consult",
    "name": "Poultry Consultancy",
    "unitLabel": "per session",
    "description": "Professional poultry consultancy sessions covering pen setup, biosecurity, feeding programs and hands-on training for new and growing farmers in Nigeria.",
    "image": "https://dignityagrofarms.com/assets/farm-life-1.jpg",
    "options": [
      {
        "id": "session",
        "label": "Starter session (1 hr)",
        "price": 25000
      },
      {
        "id": "visit",
        "label": "Farm visit & setup review",
        "price": 50000
      },
      {
        "id": "training",
        "label": "Full training program",
        "price": 120000
      }
    ]
  }
]$catalog$
) ON CONFLICT (key) DO NOTHING;
