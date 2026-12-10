import {
  findTransferRate,
  findVehicleRate,
  guideBandLabel,
  guideQuoteAmount,
  isGuideOptionId,
  isPerDayGuide,
  isTransferPlace,
  TRANSFER_PLACE_LABELS,
  transferServiceId,
} from "./personalizedCatalog";
import type {
  GuideOptionId,
  PersonalizedCatalog,
  PersonalizedQuote,
  QuoteActivityChoice,
  QuoteSelections,
  TransferPlace,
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
  vehiclePickup: TransferPlace | "";
  vehicleDropoff: TransferPlace | "";
  guide: GuideOptionId | "";
  guideDays?: number;
  guideCount?: number;
  activityIds: string[];
}

export function nightsBetween(departureDate: string, returnDate: string) {
  if (!departureDate || !returnDate) return 0;
  const start = new Date(`${departureDate}T00:00:00`);
  const end = new Date(`${returnDate}T00:00:00`);
  const nights = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  return Number.isFinite(nights) ? Math.max(0, nights) : 0;
}

export function stayDays(nights: number, hasDates = false) {
  if (nights > 0) return nights + 1;
  return hasDates ? 1 : 0;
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
  const days = stayDays(nights, Boolean(input.departureDate && input.returnDate));
  const breakdown: PersonalizedQuote["breakdown"] = [];
  const selections: QuoteSelections = {
    accommodationId: "",
    accommodationLabel: "",
    accommodationPriceId: "",
    accommodationPriceLabel: "",
    vehicleTypeId: "",
    vehicleTypeLabel: "",
    vehiclePickup: "",
    vehiclePickupLabel: "",
    vehicleDropoff: "",
    vehicleDropoffLabel: "",
    guideId: "none",
    guideLabel: "",
    guideDays: 0,
    activities: [],
  };

  let accommodationTotal = 0;
  const lodging = catalog.accommodations.find((item) => item.id === input.accommodation);
  const lodgingPrice = lodging?.prices.find((item) => item.id === input.accommodationPriceId);
  if (lodging && lodgingPrice && nights > 0) {
    accommodationTotal = nights * lodgingPrice.amount;
    breakdown.push({
      id: `lodging-${lodging.id}-${lodgingPrice.id}`,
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
  let vehicleDays = 0;
  const vehicleType = catalog.vehicleTypes.find((item) => item.id === input.vehicle);
  if (vehicleType) {
    selections.vehicleTypeId = vehicleType.id;
    selections.vehicleTypeLabel = vehicleType.label;

    const pickup = isTransferPlace(input.vehiclePickup) ? input.vehiclePickup : "";
    const dropoff = isTransferPlace(input.vehicleDropoff) ? input.vehicleDropoff : "";
    if (pickup) {
      const amount = findTransferRate(
        catalog,
        vehicleType.id,
        transferServiceId("pickup", pickup)
      );
      vehicleTotal += amount;
      selections.vehiclePickup = pickup;
      selections.vehiclePickupLabel = `Pick-up ${TRANSFER_PLACE_LABELS[pickup]}`;
      if (amount > 0) {
        breakdown.push({
          id: `pickup-${vehicleType.id}-${pickup}`,
          label: `${vehicleType.label} · ${selections.vehiclePickupLabel}`,
          amount,
        });
      }
    }
    if (dropoff) {
      const amount = findTransferRate(
        catalog,
        vehicleType.id,
        transferServiceId("dropoff", dropoff)
      );
      vehicleTotal += amount;
      selections.vehicleDropoff = dropoff;
      selections.vehicleDropoffLabel = `Drop-off ${TRANSFER_PLACE_LABELS[dropoff]}`;
      if (amount > 0) {
        breakdown.push({
          id: `dropoff-${vehicleType.id}-${dropoff}`,
          label: `${vehicleType.label} · ${selections.vehicleDropoffLabel}`,
          amount,
        });
      }
    }

    const selected = new Set(input.activityIds);
    const cityNames: string[] = [];
    for (const city of catalog.cities) {
      if (!city.activities.some((activity) => selected.has(activity.id))) continue;
      const destination =
        catalog.vehicleDestinations.find((item) => item.id === city.id) ??
        catalog.vehicleDestinations.find((item) => item.label === city.name);
      const amount = findVehicleRate(
        catalog,
        vehicleType.id,
        destination?.id ?? city.id
      );
      vehicleTotal += amount;
      vehicleDays += 1;
      cityNames.push(city.name);
      if (amount > 0) {
        breakdown.push({
          id: `vehicle-${vehicleType.id}-${city.id}`,
          label: `${vehicleType.label} · ${city.name}`,
          amount,
        });
      }
    }
    if (cityNames.length) {
      selections.vehicleDestinationLabel = cityNames.join(", ");
    }
  }

  let activitiesTotal = 0;
  const selected = new Set(input.activityIds);
  const chosenActivities: QuoteActivityChoice[] = [];
  for (const city of catalog.cities) {
    for (const activity of city.activities) {
      if (!selected.has(activity.id)) continue;
      const amount = activityPrice(activity, { adults, childrenUnder12, childrenUnder16 });
      activitiesTotal += amount;
      chosenActivities.push({
        id: activity.id,
        name: activity.name,
        city: city.name,
        amount,
      });
      breakdown.push({
        id: `activity-${activity.id}`,
        label: `${activity.name} (${city.name})`,
        amount,
      });
    }
  }
  selections.activities = chosenActivities;

  let guideTotal = 0;
  const guide = isGuideOptionId(input.guide)
    ? catalog.guides.find((item) => item.id === input.guide)
    : undefined;
  if (guide) {
    const perDay = isPerDayGuide(guide.id);
    const requestedDays = Math.max(0, Number(input.guideDays ?? 0));
    const billedDays = perDay
      ? Math.max(0, requestedDays > 0 ? requestedDays : days)
      : 0;
    const billedGuides = perDay
      ? Math.max(1, Number(input.guideCount ?? 0) || 1)
      : 1;
    guideTotal = guideQuoteAmount(guide, travelers, perDay ? billedDays : days, billedGuides);
    if (guideTotal > 0) {
      const bandNote = ` · ${guideBandLabel(guide, travelers, days).replace(/^Tarif /, "")}`;
      const dayNote = perDay && billedDays > 0
        ? ` · ${billedDays} jour${billedDays > 1 ? "s" : ""}`
        : guide.id === "none"
          ? " · organisation"
          : "";
      const countNote =
        perDay && billedGuides > 0
          ? ` · ${billedGuides} guide${billedGuides > 1 ? "s" : ""}`
          : "";
      breakdown.push({
        id: `guide-${guide.id}`,
        label: `${guide.label}${dayNote}${countNote}${bandNote}`,
        amount: guideTotal,
      });
    }
    selections.guideId = guide.id;
    selections.guideLabel = guide.label;
    selections.guideDays = perDay ? billedDays : undefined;
    selections.guideCount = perDay ? billedGuides : undefined;
  }

  return {
    nights,
    days,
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
