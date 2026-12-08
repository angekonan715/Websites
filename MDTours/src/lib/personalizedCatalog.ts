import type {
  CatalogAccommodation,
  CatalogGuideOption,
  CatalogVehicleDestination,
  CatalogVehicleRate,
  CatalogVehicleType,
  CustomTripRequest,
  GuideOptionId,
  PersonalizedCatalog,
  PersonalizedCity,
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

export const DEFAULT_GUIDES: CatalogGuideOption[] = [
  {
    id: "none",
    label: "Sans guide",
    description: "Vous organisez les visites sur place.",
    amount: 0,
  },
  {
    id: "planning",
    label: "Planification et suivi",
    description: "MD Tours prépare le programme et vous suit à distance.",
    amount: 0,
  },
  {
    id: "with_guide",
    label: "Avec guide",
    description: "Un guide vous accompagne pendant le séjour.",
    amount: 0,
  },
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

function money(value: unknown) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) && amount >= 0 ? amount : 0;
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
    guides: DEFAULT_GUIDES.map((item) => ({ ...item })),
    cities: [],
  };
}

export function normalizePersonalizedCatalog(raw: unknown): PersonalizedCatalog {
  const source = asRecord(raw);
  const cities = asArray<PersonalizedCity>(source.cities).map((city) => ({
    id: text(city?.id),
    name: text(city?.name),
    activities: asArray(city?.activities).map((activity) => {
      const row = asRecord(activity);
      return {
        id: text(row.id),
        name: text(row.name),
        description: text(row.description),
        adult: money(row.adult),
        childUnder12: money(row.childUnder12),
        childUnder16: money(row.childUnder16),
      };
    }),
  }));

  const rawLodging = asArray(source.accommodations);
  const accommodations = isNewLodging(rawLodging)
    ? DEFAULT_ACCOMMODATIONS.map((defaults) => {
        const current = rawLodging
          .map(asRecord)
          .find((item) => item.id === defaults.id);
        return {
          ...defaults,
          label: text(current?.label, defaults.label),
          description: text(current?.description, defaults.description),
          prices: asArray(current?.prices).map((price) => {
            const row = asRecord(price);
            return {
              id: text(row.id) || `p-${Math.random().toString(36).slice(2, 8)}`,
              label: text(row.label, "Tarif"),
              amount: money(row.amount),
            };
          }),
        };
      })
    : DEFAULT_ACCOMMODATIONS.map((item) => ({ ...item, prices: [] }));

  const rawTypes = asArray(source.vehicleTypes);
  const vehicleTypes =
    rawTypes.length > 0
      ? rawTypes.map((item) => {
          const row = asRecord(item);
          return {
            id: text(row.id) || `v-${Math.random().toString(36).slice(2, 8)}`,
            label: text(row.label, "Véhicule"),
          };
        })
      : DEFAULT_VEHICLE_TYPES.map((item) => ({ ...item }));

  const rawDestinations = asArray(source.vehicleDestinations);
  const vehicleDestinations =
    rawDestinations.length > 0
      ? rawDestinations.map((item) => {
          const row = asRecord(item);
          return {
            id: text(row.id) || `d-${Math.random().toString(36).slice(2, 8)}`,
            label: text(row.label, "Destination"),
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

  const rawGuides = asArray(source.guides).map(asRecord);
  const guides = DEFAULT_GUIDES.map((defaults) => {
    const current = rawGuides.find((item) => item.id === defaults.id);
    return {
      ...defaults,
      label: text(current?.label, defaults.label),
      description: text(current?.description, defaults.description),
      amount: money(current?.amount ?? defaults.amount),
    };
  });

  return {
    currency: text(source.currency, "FCFA") || "FCFA",
    note: text(source.note),
    accommodations,
    vehicleTypes,
    vehicleDestinations,
    vehicleRates,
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

export function isGuideOptionId(value: string | undefined): value is GuideOptionId {
  return !!value && GUIDE_IDS.includes(value as GuideOptionId);
}

export function tripChoiceSummary(item: CustomTripRequest) {
  const sel = item.quote?.selections;
  if (sel) {
    return [
      [sel.accommodationLabel, sel.accommodationPriceLabel].filter(Boolean).join(" · "),
      [sel.vehicleTypeLabel, sel.vehicleDestinationLabel].filter(Boolean).join(" · "),
      sel.guideLabel,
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
