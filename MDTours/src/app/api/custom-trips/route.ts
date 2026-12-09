import { after, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  createBookingReference,
  getCustomTrips,
  getPersonalizedCatalog,
  insertCustomTrip,
  updateCustomTrip,
} from "@/lib/store";
import { sendCustomTripQuoteEmail } from "@/lib/email";
import {
  defaultGuidesNeeded,
  isGuideOptionId,
  isPerDayGuide,
  isTransferPlace,
} from "@/lib/personalizedCatalog";
import {
  buildPersonalizedQuote,
  nightsBetween,
  stayDays,
  travelerCount,
} from "@/lib/personalizedQuote";
import { isOwnBooking } from "@/lib/records";
import type { CustomTripRequest, GuideOptionId } from "@/lib/types";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  }

  const requests = await getCustomTrips();
  const visible =
    user.role === "admin"
      ? requests
      : requests.filter((item) => isOwnBooking(user, item));

  return NextResponse.json({
    requests: visible.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Connectez-vous pour enregistrer votre voyage personnalisé." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      phone?: string;
      name?: string;
      departureDate?: string;
      returnDate?: string;
      adults?: number;
      childrenUnder12?: number;
      childrenUnder16?: number;
      accommodation?: string;
      accommodationPriceId?: string;
      vehicle?: string;
      vehiclePickup?: string;
      vehicleDropoff?: string;
      guide?: string;
      guideDays?: number;
      guideCount?: number;
      cities?: string[];
      activityIds?: string[];
      suggestion?: string;
    };

    const phone = body.phone?.trim() ?? "";
    const departureDate = body.departureDate?.trim() ?? "";
    const returnDate = body.returnDate?.trim() ?? "";
    const adults = Number(body.adults ?? 0);
    const childrenUnder12 = Number(body.childrenUnder12 ?? 0);
    const childrenUnder16 = Number(body.childrenUnder16 ?? 0);
    const accommodationId = body.accommodation?.trim() ?? "";
    const accommodationPriceId = body.accommodationPriceId?.trim() ?? "";
    const vehicleId = body.vehicle?.trim() ?? "";
    const vehiclePickup = isTransferPlace(body.vehiclePickup) ? body.vehiclePickup : "";
    const vehicleDropoff = isTransferPlace(body.vehicleDropoff) ? body.vehicleDropoff : "";
    const guideId = isGuideOptionId(body.guide) ? body.guide : "";
    const cities = Array.isArray(body.cities)
      ? body.cities.map((item) => String(item))
      : [];
    const activityIds = Array.isArray(body.activityIds)
      ? body.activityIds.map((item) => String(item))
      : [];
    const suggestion = body.suggestion?.trim() ?? "";
    const travelers = travelerCount({ adults, childrenUnder12, childrenUnder16 });

    const catalog = await getPersonalizedCatalog();
    const lodging = catalog.accommodations.find((item) => item.id === accommodationId);
    const lodgingPrice = lodging?.prices.find((item) => item.id === accommodationPriceId);
    const vehicleType = catalog.vehicleTypes.find((item) => item.id === vehicleId);
    const guide = catalog.guides.find((item) => item.id === guideId);

    if (
      !phone ||
      !departureDate ||
      !returnDate ||
      !lodging ||
      !lodgingPrice ||
      !vehicleType ||
      !vehiclePickup ||
      !vehicleDropoff ||
      !guide
    ) {
      return NextResponse.json(
        {
          error:
            "Indiquez le téléphone, les dates, l’hébergement, le tarif, le véhicule, le pick-up, le drop-off et l’option de guide.",
        },
        { status: 400 }
      );
    }
    if (!Number.isFinite(travelers) || travelers < 1 || travelers > 20) {
      return NextResponse.json(
        { error: "Indiquez au moins un voyageur (maximum 20)." },
        { status: 400 }
      );
    }
    if (new Date(returnDate) < new Date(departureDate)) {
      return NextResponse.json(
        { error: "La date de retour doit être après la date de départ." },
        { status: 400 }
      );
    }
    if (cities.length === 0 || activityIds.length === 0) {
      return NextResponse.json(
        { error: "Choisissez au moins une ville et une activité." },
        { status: 400 }
      );
    }

    const stay = stayDays(
      nightsBetween(departureDate, returnDate),
      true
    );
    const requestedGuideDays = Number(body.guideDays ?? stay);
    const guideDays = isPerDayGuide(guide.id)
      ? requestedGuideDays
      : 0;
    const requestedGuideCount = Number(
      body.guideCount ?? defaultGuidesNeeded(travelers)
    );
    const guideCount = isPerDayGuide(guide.id) ? requestedGuideCount : 1;
    if (
      isPerDayGuide(guide.id) &&
      (!Number.isFinite(guideDays) ||
        guideDays < 1 ||
        guideDays > stay ||
        !Number.isFinite(guideCount) ||
        guideCount < 1 ||
        guideCount > 10)
    ) {
      return NextResponse.json(
        {
          error:
            "Indiquez le nombre de jours et de guides, dans la durée du séjour.",
        },
        { status: 400 }
      );
    }

    const quote = buildPersonalizedQuote(catalog, {
      adults,
      childrenUnder12,
      childrenUnder16,
      departureDate,
      returnDate,
      accommodation: lodging.id,
      accommodationPriceId: lodgingPrice.id,
      vehicle: vehicleType.id,
      vehiclePickup,
      vehicleDropoff,
      guide: guide.id as GuideOptionId,
      guideDays,
      guideCount,
      activityIds,
    });

    const cityNames = catalog.cities
      .filter((city) => cities.includes(city.id))
      .map((city) => city.name);

    const now = new Date().toISOString();
    const customTrip: CustomTripRequest = {
      id: crypto.randomUUID(),
      reference: `P-${createBookingReference()}`,
      userId: user.id,
      name: body.name?.trim() || user.name,
      email: user.email,
      phone,
      travelKind: "personnalise",
      travelKindLabel: "Voyage personnalisé",
      destination: cityNames.join(", "),
      departureDate,
      returnDate,
      travelers,
      adults,
      childrenUnder12,
      childrenUnder16,
      accommodation: lodging.id,
      accommodationPriceId: lodgingPrice.id,
      vehicle: vehicleType.id,
      vehiclePickup,
      vehicleDropoff,
      guide: guide.id,
      guideDays: isPerDayGuide(guide.id) ? guideDays : undefined,
      guideCount: isPerDayGuide(guide.id) ? guideCount : undefined,
      cities,
      activityIds,
      nights: quote.nights,
      quote,
      budget: String(quote.total),
      suggestion,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };

    await insertCustomTrip(customTrip);

    after(async () => {
      try {
        await sendCustomTripQuoteEmail(customTrip);
        customTrip.quoteEmailSentAt = new Date().toISOString();
        await updateCustomTrip(customTrip);
      } catch (error) {
        console.error("Custom trip email failed:", error);
      }
    });

    return NextResponse.json({ request: customTrip }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Impossible d'enregistrer le voyage." },
      { status: 500 }
    );
  }
}
