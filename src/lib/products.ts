// Bundled rollout fallback. The SQL catalog uses the same product and option IDs.
export type ProductOption = {
  id: string;
  displayName?: string;
  label: string;
  price: number;
  qtyLabel?: string;
  soldOut?: boolean;
  available?: number | null;
};

export type Product = {
  id: string;
  name: string;
  unitLabel: string;
  description: string;
  image: string; // absolute URL for SEO/OG
  options: ProductOption[];
};

const BASE = "https://dignityagrofarms.com";

export const PRODUCTS: Product[] = [
  {
    id: "live",
    name: "Live Broiler Chicken (weighed at farm)",
    unitLabel: "per bird",
    description:
      "Healthy, well-raised live broiler chickens sold by the kilogram at farm price in Owerri. Weighed in your presence, never cheated, always fresh.",
    image: `${BASE}/assets/live-broiler.jpg`,
    options: [
      { id: "1_5kg", label: "Small · 1.5 Kg", price: 5250, soldOut: true },
      { id: "2kg", label: "Medium · 2 Kg", price: 7000, soldOut: true },
      { id: "2_5kg", label: "Medium plus · 2.5 Kg", price: 8750, soldOut: true },
      { id: "3kg", label: "Large · 3 Kg", price: 10500 },
      { id: "3_5kg", label: "Extra Large · 3.5 Kg", price: 12000 },
    ],
  },
  {
    id: "dressed",
    name: "Dressed Chicken (ready-to-cook)",
    unitLabel: "per bird",
    description:
      "Freshly cleaned and dressed broiler chickens, never frozen, delivered straight from our farm to your kitchen in Owerri.",
    image: `${BASE}/assets/dressed-chicken.jpg`,
    options: [
      { id: "1_5kg", label: "Small · 1.5 Kg", price: 6000, soldOut: true },
      { id: "2kg", label: "Medium · 2 Kg", price: 8000, soldOut: true },
      { id: "2_5kg", label: "Medium plus · 2.5 Kg", price: 10000, soldOut: true },
      { id: "3kg", label: "Large · 3 Kg", price: 10500 },
      { id: "3_5kg", label: "Extra Large · 3.5 Kg", price: 13000 },
    ],
  },
  {
    id: "eggs",
    name: "Fresh Table Eggs",
    unitLabel: "per pack",
    description:
      "Farm-fresh table eggs collected daily from our layer flock. Supplied by the dozen, half crate, or full crate to homes, shops, bakeries and events in Owerri.",
    image: `${BASE}/assets/eggs.jpg`,
    options: [
      { id: "dozen", label: "Dozen (12)", price: 1800, soldOut: true },
      { id: "half_crate", label: "Half crate (15)", price: 2300, soldOut: true },
      { id: "crate", label: "Full crate or tray (30)", price: 4500, soldOut: true },
    ],
  },
  {
    id: "consult",
    name: "Poultry Consultancy",
    unitLabel: "per session",
    description:
      "Professional poultry consultancy sessions covering pen setup, biosecurity, feeding programs and hands-on training for new and growing farmers in Nigeria.",
    image: `${BASE}/assets/farm-life-1.jpg`,
    options: [
      { id: "session", label: "Starter session (1 hr)", price: 25000 },
      { id: "visit", label: "Farm visit & setup review", price: 50000 },
      { id: "training", label: "Full training program", price: 120000 },
    ],
  },
];

export function decemberOffering(catalog: Product[]) {
  const product = catalog.find((p) => p.id === "live")!;
  const option = product.options.find((o) => o.id === "3kg")!;
  return {
    productId: product.id,
    optionId: option.id,
    label: option.displayName ?? product.name + " · " + option.label,
    price: option.price,
    available: option.soldOut ? 0 : (option.available ?? null),
  };
}

// Validate the versioned catalog before checkout uses it for prices and inventory IDs.
export function readBaseCatalog(value: string | undefined): Product[] {
  if (value === undefined) return PRODUCTS;
  const stored: unknown = JSON.parse(value);
  if (!Array.isArray(stored) || stored.length !== PRODUCTS.length)
    throw new Error("The saved product catalog is incomplete.");
  return PRODUCTS.map((base) => {
    const row = stored.find((p) => p?.id === base.id);
    if (
      !row ||
      ![row.name, row.unitLabel, row.description, row.image].every(
        (v) => typeof v === "string" && v.trim(),
      ) ||
      !Array.isArray(row.options) ||
      row.options.length !== base.options.length
    )
      throw new Error(`Invalid product definition for ${base.id}.`);
    const options = base.options.map(({ id }) => {
      const option = row.options.find((o: ProductOption | null) => o?.id === id);
      if (
        !option ||
        typeof option.label !== "string" ||
        !option.label.trim() ||
        !Number.isSafeInteger(option.price) ||
        option.price <= 0 ||
        (option.soldOut !== undefined && typeof option.soldOut !== "boolean")
      )
        throw new Error(`Invalid product option for ${base.id}/${id}.`);
      return { id, label: option.label, price: option.price, soldOut: option.soldOut ?? false };
    });
    return {
      id: base.id,
      name: row.name,
      unitLabel: row.unitLabel,
      description: row.description,
      image: row.image,
      options,
    };
  });
}
