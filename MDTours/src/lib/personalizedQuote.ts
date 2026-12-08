import {
  findVehicleRate,
  isGuideOptionId,
} from "./personalizedCatalog";
import type {
  GuideOptionId,
  PersonalizedCatalog,
  PersonalizedQuote,
  QuoteSelections,
} from "./types";

export interface QuoteInput {
  adults: number;
  childrenUnder12: number;
  childrenUnder16: number;
  departureDate: string;
  returnDate: string;
  accommodation: string;
  accommodationPriceId: string;
  vehicle: string;
  vehicleDestination: string;
  guide: GuideOptionId | "";
  activityIds: string[];
}

export function nightsBetween(departureDate: string, returnDate: string) {
  if (!departureDate || !returnDate) return 0;
  const start = new Date(`${departureDate}T00:00:00`);
  const end = new Date(`${returnDate}T00:00:00`);
  const nights = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  return Number.isFinite(nights) ? Math.max(0, nights) : 0;
}

export function travelerCount(
  input: Pick<QuoteInput, "adults" | "childrenUnder12" | "childrenUnder16">
) {
  return (
    Math.max(0, input.adults) +
    Math.max(0, input.childrenUnder12) +
    Math.max(0, input.childrenUnder16)
  );
}

export function activityPrice(
  activity: { adult: number; childUnder12: number; childUnder16: number },
  input: Pick<QuoteInput, "adults" | "childrenUnder12" | "childrenUnder16">
) {
  return (
    input.adults * activity.adult +
    input.childrenUnder12 * activity.childUnder12 +
    input.childrenUnder16 * activity.childUnder16
  );
}

export function buildPersonalizedQuote(
  catalog: PersonalizedCatalog,
  input: QuoteInput
): PersonalizedQuote {
  const adults = Math.max(0, input.adults);
  const childrenUnder12 = Math.max(0, input.childrenUnder12);
  const childrenUnder16 = Math.max(0, input.childrenUnder16);
  const travelers = adults + childrenUnder12 + childrenUnder16;
  const nights = nightsBetween(input.departureDate, input.returnDate);
  const vehicleDays = nights > 0 ? nights : input.departureDate ? 1 : 0;
  const breakdown: PersonalizedQuote["breakdown"] = [];
  const selections: QuoteSelections = {
    accommodationId: "",
    accommodationLabel: "",
    accommodationPriceId: "",
    accommodationPriceLabel: "",
    vehicleTypeId: "",
    vehicleTypeLabel: "",
    vehicleDestinationId: "",
    vehicleDestinationLabel: "",
    guideId: "none",
    guideLabel: "",
  };

  let accommodationTotal = 0;
  const lodging = catalog.accommodations.find((item) => item.id === input.accommodation);
  const lodgingPrice = lodging?.prices.find((item) => item.id === input.accommodationPriceId);
  if (lodging && lodgingPrice && nights > 0) {
    accommodationTotal = nights * lodgingPrice.amount;
    breakdown.push({
      label: `${lodging.label} · ${lodgingPrice.label} · ${nights} nuit${nights > 1 ? "s" : ""}`,
      amount: accommodationTotal,
    });
    selections.accommodationId = lodging.id;
    selections.accommodationLabel = lodging.label;
    selections.accommodationPriceId = lodgingPrice.id;
    selections.accommodationPriceLabel = lodgingPrice.label;
  } else if (lodging) {
    selections.accommodationId = lodging.id;
    selections.accommodationLabel = lodging.label;
  }

  let vehicleTotal = 0;
  const vehicleType = catalog.vehicleTypes.find((item) => item.id === input.vehicle);
  const destination = catalog.vehicleDestinations.find(
    (item) => item.id === input.vehicleDestination
  );
  if (vehicleType && destination && vehicleDays > 0) {
    const pricePerDay = findVehicleRate(catalog, vehicleType.id, destination.id);
    vehicleTotal = vehicleDays * pricePerDay;
    breakdown.push({
      label: `${vehicleType.label} · ${destination.label} · ${vehicleDays} jour${vehicleDays > 1 ? "s" : ""}`,
      amount: vehicleTotal,
    });
    selections.vehicleTypeId = vehicleType.id;
    selections.vehicleTypeLabel = vehicleType.label;
    selections.vehicleDestinationId = destination.id;
    selections.vehicleDestinationLabel = destination.label;
  } else {
    if (vehicleType) {
      selections.vehicleTypeId = vehicleType.id;
      selections.vehicleTypeLabel = vehicleType.label;
    }
    if (destination) {
      selections.vehicleDestinationId = destination.id;
      selections.vehicleDestinationLabel = destination.label;
    }
  }

  let activitiesTotal = 0;
  const selected = new Set(input.activityIds);
  for (const city of catalog.cities) {
    for (const activity of city.activities) {
      if (!selected.has(activity.id)) continue;
      const amount = activityPrice(activity, { adults, childrenUnder12, childrenUnder16 });
      activitiesTotal += amount;
      breakdown.push({
        label: `${activity.name} (${city.name})`,
        amount,
      });
    }
  }

  let guideTotal = 0;
  const guide = isGuideOptionId(input.guide)
    ? catalog.guides.find((item) => item.id === input.guide)
    : undefined;
  if (guide) {
    guideTotal = guide.amount;
    if (guideTotal > 0 || guide.id !== "none") {
      breakdown.push({
        label: guide.label,
        amount: guideTotal,
      });
    }
    selections.guideId = guide.id;
    selections.guideLabel = guide.label;
  }

  return {
    nights,
    vehicleDays,
    travelers,
    accommodation: accommodationTotal,
    vehicle: vehicleTotal,
    activities: activitiesTotal,
    guide: guideTotal,
    total: accommodationTotal + vehicleTotal + activitiesTotal + guideTotal,
    breakdown,
    selections,
  };
}
