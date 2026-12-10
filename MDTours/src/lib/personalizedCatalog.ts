import type {
  CatalogAccommodation,
  CatalogGuideOption,
  CatalogGuidePrice,
  CatalogVehicleDestination,
  CatalogVehicleRate,
  CatalogVehicleType,
  CustomTripRequest,
  GuideOptionId,
  PersonalizedCatalog,
  PersonalizedCity,
  TransferPlace,
  TransferServiceId,
} from "./types";

const LEGACY_LABELS: Record<string, string> = {
  hotel: "Hôtel",
  residence: "Résidence meublée",
  standard: "Standard",
  medium: "Moyen",
  premium: "Premium",
};

export const DEFAULT_ACCOMMODATIONS: CatalogAccommodation[] = [
  {
    id: "studio",
    label: "Studio",
    description: "Un espace compact, idéal pour 1 à 2 personnes.",
    prices: [],
  },
  {
    id: "two_rooms",
    label: "2 pcs",
    description: "Deux pièces, avec un peu plus d’espace au quotidien.",
    prices: [],
  },
  {
    id: "three_rooms",
    label: "3 pcs",
    description: "Trois pièces, adapté aux familles ou aux petits groupes.",
    prices: [],
  },
];

export const DEFAULT_VEHICLE_TYPES: CatalogVehicleType[] = [
  { id: "berline", label: "Berline" },
  { id: "suv", label: "4x4" },
  { id: "minibus", label: "Minibus" },
];

export const DEFAULT_GUIDE_PRICES: CatalogGuidePrice[] = [
  { minPeople: 1, maxPeople: 2, amount: 0 },
  { minPeople: 3, maxPeople: 20, amount: 0 },
];

export const WITH_GUIDE_PRICES: CatalogGuidePrice[] = [
  { minPeople: 1, maxPeople: 2, amount: 0 },
  { minPeople: 3, maxPeople: 6, amount: 0 },
];

export const PLANNING_GUIDE_PRICES: CatalogGuidePrice[] = [
  { minPeople: 1, maxPeople: 4, amount: 0 },
  { minPeople: 5, maxPeople: 99, amount: 0 },
];

export const GUIDE_ENTRANCE_NOTE =
  "Les frais d’entrée du guide pour les activités payantes sont à la charge du client.";

export function defaultGuidePrices(id: GuideOptionId): CatalogGuidePrice[] {
  if (id === "with_guide") return WITH_GUIDE_PRICES.map((item) => ({ ...item }));
  if (id === "planning") return PLANNING_GUIDE_PRICES.map((item) => ({ ...item }));
  return DEFAULT_GUIDE_PRICES.map((item) => ({ ...item }));
}

export const DEFAULT_GUIDES: CatalogGuideOption[] = [
  {
    id: "none",
    label: "Sans guide",
    description: "MD Tours organise le séjour. Les visites sur place se font sans accompagnateur.",
    amount: 0,
    prices: defaultGuidePrices("none"),
  },
  {
    id: "planning",
    label: "Planification et suivi",
    description:
      "MD Tours prépare le programme et vous suit à distance. Le tarif dépend de la durée du séjour.",
    amount: 0,
    prices: defaultGuidePrices("planning"),
  },
  {
    id: "with_guide",
    label: "Avec guide",
    description: `Un guide vous accompagne. À partir de 7 personnes, 2 guides sont mis à disposition. ${GUIDE_ENTRANCE_NOTE}`,
    amount: 0,
    prices: defaultGuidePrices("with_guide"),
  },
];

export const TRANSFER_PLACE_LABELS: Record<TransferPlace, string> = {
  airport: "aéroport",
  station: "gare",
};

export const TRANSFER_SERVICES: {
  id: TransferServiceId;
  place: TransferPlace;
  kind: "pickup" | "dropoff";
  label: string;
}[] = [
  { id: "airport_pickup", place: "airport", kind: "pickup", label: "Pick-up aéroport" },
  { id: "station_pickup", place: "station", kind: "pickup", label: "Pick-up gare" },
  { id: "airport_dropoff", place: "airport", kind: "dropoff", label: "Drop-off aéroport" },
  { id: "station_dropoff", place: "station", kind: "dropoff", label: "Drop-off gare" },
];

const GUIDE_IDS: GuideOptionId[] = ["none", "planning", "with_guide"];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function stableId(prefix: string, label: string, index: number) {
  const slug =
    label
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item";
  return `${prefix}-${slug}-${index}`;
}

function money(value: unknown) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) && amount >= 0 ? amount : 0;
}

function ensureGuideDescription(
  id: GuideOptionId,
  current: unknown,
  fallback: string
) {
  let next = text(current, fallback).trim() || fallback;
  if (id !== "with_guide") return next;
  if (!/7 personnes/.test(next)) {
    next = `${next} À partir de 7 personnes, 2 guides sont mis à disposition.`;
  }
  if (!/frais d[’']entrée/i.test(next)) {
    next = `${next} ${GUIDE_ENTRANCE_NOTE}`;
  }
  return next.replace(/\s+/g, " ").trim();
}

function catalogNote(value: string) {
  const note = value.trim();
  if (!note) return "";
  if (/simulation|à remplacer|a remplacer/i.test(note)) return "";
  return note;
}

function uniquifyLabels<T extends { label: string }>(items: T[]): T[] {
  const totals = new Map<string, number>();
  for (const item of items) {
    const key = item.label.trim().toLowerCase();
    totals.set(key, (totals.get(key) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  return items.map((item) => {
    const key = item.label.trim().toLowerCase();
    if ((totals.get(key) ?? 0) < 2) return item;
    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);
    if (index === 0) return item;
    const base = item.label.trim();
    if (index === 1) {
      return { ...item, label: base.endsWith("+") ? `${base} (2)` : `${base} +` };
    }
    return { ...item, label: `${base} (${index + 1})` };
  });
}

function uniquifyActivityNames<T extends { name: string; description: string }>(
  items: T[]
): T[] {
  const totals = new Map<string, number>();
  for (const item of items) {
    const key = item.name.trim().toLowerCase();
    totals.set(key, (totals.get(key) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  return items.map((item) => {
    const key = item.name.trim().toLowerCase();
    if ((totals.get(key) ?? 0) < 2) return item;
    const extra = item.description.split(/[,.(]/)[0]?.trim();
    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);
    if (extra && extra.toLowerCase() !== key) {
      return { ...item, name: `${item.name.trim()} · ${extra}` };
    }
    if (index === 0) return item;
    return { ...item, name: `${item.name.trim()} (${index + 1})` };
  });
}

function destinationsFromCities(cities: PersonalizedCity[]): CatalogVehicleDestination[] {
  return cities.map((city) => ({ id: city.id, label: city.name }));
}

function isNewLodging(items: unknown[]): boolean {
  return items.some((item) => {
    const row = asRecord(item);
    return Array.isArray(row.prices) && typeof row.id === "string";
  });
}

export function emptyPersonalizedCatalog(): PersonalizedCatalog {
  return {
    currency: "FCFA",
    note: "",
    accommodations: DEFAULT_ACCOMMODATIONS.map((item) => ({
      ...item,
      prices: [],
    })),
    vehicleTypes: DEFAULT_VEHICLE_TYPES.map((item) => ({ ...item })),
    vehicleDestinations: [],
    vehicleRates: [],
    vehicleTransferRates: [],
    guides: DEFAULT_GUIDES.map((item) => ({
      ...item,
      prices: item.prices.map((price) => ({ ...price })),
    })),
    cities: [],
  };
}

export function normalizePersonalizedCatalog(raw: unknown): PersonalizedCatalog {
  const source = asRecord(raw);
  const cities = asArray<PersonalizedCity>(source.cities).map((city) => ({
    id: text(city?.id),
    name: text(city?.name),
    activities: uniquifyActivityNames(
      asArray(city?.activities).map((activity) => {
        const row = asRecord(activity);
        return {
          id: text(row.id),
          name: text(row.name),
          description: text(row.description),
          adult: money(row.adult),
          childUnder12: money(row.childUnder12),
          childUnder16: money(row.childUnder16),
        };
      })
    ),
  }));

  const rawLodging = asArray(source.accommodations);
  const accommodations =
    isNewLodging(rawLodging) && rawLodging.length > 0
      ? rawLodging
          .map((item, index) => {
            const row = asRecord(item);
            const label = text(row.label, "Hébergement");
            return {
              id: text(row.id) || stableId("hebergement", label, index),
              label,
              description: text(row.description),
              image: text(row.image) || undefined,
              prices: uniquifyLabels(
                asArray(row.prices).map((price, priceIndex) => {
                  const priceRow = asRecord(price);
                  const priceLabel = text(priceRow.label, "Tarif");
                  return {
                    id: text(priceRow.id) || stableId("p", priceLabel, priceIndex),
                    label: priceLabel,
                    amount: money(priceRow.amount),
                    image: text(priceRow.image) || undefined,
                  };
                })
              ),
            };
          })
          .filter((item) => item.id && item.label)
      : DEFAULT_ACCOMMODATIONS.map((item) => ({ ...item, prices: [] }));

  const rawTypes = asArray(source.vehicleTypes);
  const vehicleTypes =
    rawTypes.length > 0
      ? rawTypes.map((item, index) => {
          const row = asRecord(item);
          const label = text(row.label, "Véhicule");
          return {
            id: text(row.id) || stableId("v", label, index),
            label,
          };
        })
      : DEFAULT_VEHICLE_TYPES.map((item) => ({ ...item }));

  const rawDestinations = asArray(source.vehicleDestinations);
  const vehicleDestinations =
    rawDestinations.length > 0
      ? rawDestinations.map((item, index) => {
          const row = asRecord(item);
          const label = text(row.label, "Destination");
          return {
            id: text(row.id) || stableId("d", label, index),
            label,
          };
        })
      : destinationsFromCities(cities);

  const vehicleRates = asArray<CatalogVehicleRate>(source.vehicleRates)
    .map((item) => ({
      typeId: text(item?.typeId),
      destinationId: text(item?.destinationId),
      pricePerDay: money(item?.pricePerDay),
    }))
    .filter((item) => item.typeId && item.destinationId);

  const vehicleTransferRates = asArray(source.vehicleTransferRates)
    .map((item) => {
      const row = asRecord(item);
      return {
        typeId: text(row.typeId),
        serviceId: text(row.serviceId) as TransferServiceId,
        amount: money(row.amount),
      };
    })
    .filter(
      (item) =>
        item.typeId &&
        TRANSFER_SERVICES.some((service) => service.id === item.serviceId)
    );

  const rawGuides = asArray(source.guides).map(asRecord);
  const guides = DEFAULT_GUIDES.map((defaults) => {
    const current = rawGuides.find((item) => item.id === defaults.id);
    const legacyAmount = money(current?.amount ?? defaults.amount);
    const rawPrices = asArray(current?.prices).map(asRecord);
    const bands = defaultGuidePrices(defaults.id);
    const prices = bands.map((band, index) => {
      const exact = rawPrices.find(
        (item) =>
          money(item.minPeople) === band.minPeople &&
          money(item.maxPeople) === band.maxPeople
      );
      const sameMin = rawPrices.find(
        (item) => money(item.minPeople) === band.minPeople
      );
      const byIndex = rawPrices[index];
      return {
        ...band,
        amount: money(
          exact?.amount ??
            sameMin?.amount ??
            byIndex?.amount ??
            (index === 0 ? legacyAmount : 0)
        ),
      };
    });
    return {
      ...defaults,
      label: text(current?.label, defaults.label),
      description: ensureGuideDescription(
        defaults.id,
        current?.description,
        defaults.description
      ),
      amount: legacyAmount,
      prices,
    };
  });

  return {
    currency: text(source.currency, "FCFA") || "FCFA",
    note: catalogNote(text(source.note)),
    accommodations,
    vehicleTypes,
    vehicleDestinations,
    vehicleRates,
    vehicleTransferRates,
    guides,
    cities,
  };
}

export function findVehicleRate(
  catalog: PersonalizedCatalog,
  typeId: string,
  destinationId: string
) {
  return (
    catalog.vehicleRates.find(
      (item) => item.typeId === typeId && item.destinationId === destinationId
    )?.pricePerDay ?? 0
  );
}

export function findTransferRate(
  catalog: PersonalizedCatalog,
  typeId: string,
  serviceId: TransferServiceId
) {
  return (
    catalog.vehicleTransferRates.find(
      (item) => item.typeId === typeId && item.serviceId === serviceId
    )?.amount ?? 0
  );
}

export function transferServiceId(
  kind: "pickup" | "dropoff",
  place: TransferPlace
): TransferServiceId {
  return `${place}_${kind}`;
}

export function isTransferPlace(value: string | undefined): value is TransferPlace {
  return value === "airport" || value === "station";
}

export function isGuideOptionId(value: string | undefined): value is GuideOptionId {
  return !!value && GUIDE_IDS.includes(value as GuideOptionId);
}

export function isPerDayGuide(id: GuideOptionId | "") {
  return id === "with_guide";
}

export function isPlanningGuide(id: GuideOptionId | "") {
  return id === "planning";
}

export function defaultGuidesNeeded(travelers: number) {
  if (travelers >= 7) return 2;
  return 1;
}

export function guidePriceBand(
  guide: CatalogGuideOption | undefined,
  travelers: number,
  days = 0
) {
  if (!guide) return undefined;
  const prices = guide.prices ?? [];
  if (isPlanningGuide(guide.id)) {
    const stay = Math.max(1, days);
    return (
      prices.find(
        (item) => stay >= item.minPeople && stay <= item.maxPeople
      ) ??
      prices.find((item) => item.minPeople >= 5) ??
      prices[prices.length - 1]
    );
  }
  if (isPerDayGuide(guide.id)) {
    if (travelers <= 2) {
      return prices.find((item) => item.minPeople === 1) ?? prices[0];
    }
    return prices.find((item) => item.minPeople === 3) ?? prices[1] ?? prices[0];
  }
  return (
    prices.find(
      (item) => travelers >= item.minPeople && travelers <= item.maxPeople
    ) ?? prices[0]
  );
}

export function guideBandLabel(
  guide: CatalogGuideOption | undefined,
  travelers: number,
  days = 0
) {
  if (!guide) return "";
  if (isPlanningGuide(guide.id)) {
    return Math.max(1, days) <= 4 ? "Tarif 1 à 4 jours" : "Tarif 5 jours et plus";
  }
  if (isPerDayGuide(guide.id)) {
    if (travelers <= 2) return "Tarif 1 à 2 personnes";
    if (travelers <= 6) return "Tarif 3 à 6 personnes";
    return "2 guides à partir de 7 personnes";
  }
  return travelers <= 2 ? "Tarif 1 à 2 personnes" : "Tarif 3 personnes et plus";
}

export function guideAmountForTravelers(
  guide: CatalogGuideOption | undefined,
  travelers: number,
  days = 0
) {
  if (!guide || (travelers < 1 && !isPlanningGuide(guide.id))) return 0;
  const band = guidePriceBand(guide, travelers, days);
  if (band && band.amount > 0) return band.amount;
  return money(guide.amount);
}

export function guideQuoteAmount(
  guide: CatalogGuideOption | undefined,
  travelers: number,
  days: number,
  guideCount = 1
) {
  const rate = guideAmountForTravelers(guide, travelers, days);
  if (!guide || rate <= 0) return 0;
  if (isPerDayGuide(guide.id)) {
    return rate * Math.max(0, days) * Math.max(1, guideCount);
  }
  return rate;
}

export function customTripActivityLines(item: CustomTripRequest) {
  const named = item.quote?.selections?.activities ?? [];
  if (named.length) {
    return named.map((activity) =>
      activity.city ? `${activity.name} (${activity.city})` : activity.name
    );
  }
  return (item.quote?.breakdown ?? [])
    .filter((line) => String(line.id ?? "").startsWith("activity-"))
    .map((line) => line.label);
}

export function tripChoiceSummary(item: CustomTripRequest) {
  const sel = item.quote?.selections;
  if (sel) {
    return [
      [sel.accommodationLabel, sel.accommodationPriceLabel].filter(Boolean).join(" · "),
      [
        sel.vehicleTypeLabel,
        sel.vehiclePickupLabel,
        sel.vehicleDropoffLabel,
        sel.vehicleDestinationLabel,
      ]
        .filter(Boolean)
        .join(" · "),
      customTripActivityLines(item).join(" · "),
      [
        sel.guideLabel,
        sel.guideDays
          ? `${sel.guideDays} jour${sel.guideDays > 1 ? "s" : ""}`
          : "",
        sel.guideCount
          ? `${sel.guideCount} guide${sel.guideCount > 1 ? "s" : ""}`
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
    ]
      .filter(Boolean)
      .join(" · ");
  }

  const lodging = LEGACY_LABELS[item.accommodation ?? ""] ?? item.accommodation;
  const vehicle = LEGACY_LABELS[item.vehicle ?? ""] ?? item.vehicle;
  return [lodging, vehicle ? `véhicule ${vehicle}` : ""]
    .filter(Boolean)
    .join(" · ");
}
