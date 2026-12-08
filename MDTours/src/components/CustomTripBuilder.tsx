"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  Building2,
  Calendar,
  Car,
  Check,
  ChevronDown,
  ClipboardList,
  Home,
  MapPin,
  Minus,
  Plus,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import PhoneInput, { isValidInternationalPhone } from "@/components/PhoneInput";
import DateField from "@/components/DateField";
import { formatPrice } from "@/data/home";
import { formatLongDate, usePageLocale } from "@/lib/pageLocale";
import { guideAmountForTravelers } from "@/lib/personalizedCatalog";
import {
  activityPrice,
  buildPersonalizedQuote,
  nightsBetween,
  stayDays,
  travelerCount,
} from "@/lib/personalizedQuote";
import type {
  GuideOptionId,
  PersonalizedCatalog,
  PersonalizedQuote,
  QuoteLine,
  TransferPlace,
} from "@/lib/types";

const lodgingIcons = {
  studio: Home,
  two_rooms: BedDouble,
  three_rooms: Building2,
} as const;

const guideIcons = {
  none: UserX,
  planning: ClipboardList,
  with_guide: UserCheck,
} as const;

function lineKey(line: QuoteLine) {
  return line.id ?? line.label;
}

function useQuotePulse(quote: PersonalizedQuote) {
  const previous = useRef(quote);
  const [pulseIds, setPulseIds] = useState<string[]>([]);
  const [totalPulse, setTotalPulse] = useState(false);
  const [latestLine, setLatestLine] = useState<QuoteLine | null>(null);

  useEffect(() => {
    const before = previous.current;
    const previousAmounts = new Map(
      before.breakdown.map((line) => [lineKey(line), line.amount])
    );
    const changed = quote.breakdown.filter((line) => {
      const amount = previousAmounts.get(lineKey(line));
      return amount !== line.amount;
    });
    const totalChanged = quote.total !== before.total;
    previous.current = quote;
    if (!changed.length && !totalChanged) return;

    if (changed.length) setLatestLine(changed[changed.length - 1]);
    setPulseIds(changed.map(lineKey));
    setTotalPulse(totalChanged);
    const timer = window.setTimeout(() => {
      setPulseIds([]);
      setTotalPulse(false);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [quote]);

  return { pulseIds, totalPulse, latestLine };
}

function QuoteBreakdown({
  quote,
  nights,
  days,
  travelers,
  pulseIds,
}: {
  quote: PersonalizedQuote;
  nights: number;
  days: number;
  travelers: number;
  pulseIds: string[];
}) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between gap-4 text-white/80">
        <dt>Voyageurs</dt>
        <dd>{travelers}</dd>
      </div>
      <div className="flex justify-between gap-4 text-white/80">
        <dt>Jours</dt>
        <dd>{days}</dd>
      </div>
      <div className="flex justify-between gap-4 text-white/80">
        <dt>Nuits</dt>
        <dd>{nights}</dd>
      </div>
      {quote.breakdown.length === 0 ? (
        <div className="pt-1 text-xs leading-relaxed text-white/55">
          Chaque choix s’ajoute ici : hébergement, véhicule, pick-up, activités,
          guide.
        </div>
      ) : (
        quote.breakdown.map((line, index) => {
          const key = lineKey(line);
          const pulse = pulseIds.includes(key);
          return (
            <div
              key={key || `${line.label}-${index}`}
              className={`-mx-2 flex justify-between gap-4 rounded-lg px-2 py-1 transition duration-500 ${
                pulse ? "bg-gold/25 text-white" : "text-white/80"
              }`}
            >
              <dt className="pr-2">{line.label}</dt>
              <dd className="shrink-0 tabular-nums">{formatPrice(line.amount)}</dd>
            </div>
          );
        })
      )}
    </dl>
  );
}

function QuoteActions({
  signedIn,
  saving,
  travelers,
  compact = false,
}: {
  signedIn: boolean;
  saving: boolean;
  travelers: number;
  compact?: boolean;
}) {
  const className = compact
    ? "btn-gold shrink-0 px-4 py-2.5 text-xs"
    : "btn-gold mt-6 w-full";
  if (signedIn) {
    return (
      <button type="submit" disabled={saving || travelers < 1} className={className}>
        {saving ? "Enregistrement..." : compact ? "Enregistrer" : "Enregistrer ce voyage"}
      </button>
    );
  }
  return (
    <a href="/connexion?mode=signup&next=/voyage-personnalise" className={className}>
      {compact ? "Créer un compte" : "Créer un compte pour enregistrer"}
    </a>
  );
}

function QuotePanel({
  quote,
  nights,
  days,
  travelers,
  note,
  signedIn,
  saving,
  variant,
  detailOpen,
  onToggleDetail,
}: {
  quote: PersonalizedQuote;
  nights: number;
  days: number;
  travelers: number;
  note: string;
  signedIn: boolean;
  saving: boolean;
  variant: "sticky" | "float";
  detailOpen?: boolean;
  onToggleDetail?: () => void;
}) {
  const { pulseIds, totalPulse, latestLine } = useQuotePulse(quote);
  const totalClass = `font-bold tabular-nums transition duration-300 ${
    totalPulse ? "text-gold" : ""
  }`;

  if (variant === "sticky") {
    return (
      <aside className="hidden min-w-0 lg:sticky lg:top-6 lg:z-20 lg:block lg:self-start">
        <div className="max-h-[calc(100vh-3rem)] overflow-y-auto rounded-3xl bg-navy p-6 text-white shadow-lg">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
            Votre devis
          </p>
          <p className={`mt-3 text-3xl ${totalClass}`}>
            {formatPrice(quote.total)}{" "}
            <span className="text-base font-medium text-white/70">FCFA</span>
          </p>
          <p className="mt-1 text-xs text-white/60">
            {note && !/simulation|à remplacer|a remplacer/i.test(note)
              ? note
              : "Le devis se met à jour à chaque choix."}
          </p>
          <div className="mt-6">
            <QuoteBreakdown
              quote={quote}
              nights={nights}
              days={days}
              travelers={travelers}
              pulseIds={pulseIds}
            />
          </div>
          <QuoteActions signedIn={signedIn} saving={saving} travelers={travelers} />
          <p className="mt-3 text-xs text-white/50">
            Le montant s’affiche tout de suite. Un récapitulatif peut aussi être
            envoyé par e-mail après enregistrement.
          </p>
        </div>
      </aside>
    );
  }

  return (
    <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] right-[5.25rem] z-40 lg:hidden">
      <div className="overflow-hidden rounded-2xl bg-navy text-white shadow-[0_12px_40px_rgba(8,18,40,0.35)]">
        {detailOpen ? (
          <div className="max-h-[min(45vh,22rem)] overflow-y-auto px-4 pt-4">
            <QuoteBreakdown
              quote={quote}
              nights={nights}
              days={days}
              travelers={travelers}
              pulseIds={pulseIds}
            />
          </div>
        ) : latestLine ? (
          <p className="truncate px-4 pt-3 text-xs text-gold">
            {latestLine.amount >= 0 ? "+" : ""}
            {formatPrice(latestLine.amount)} · {latestLine.label}
          </p>
        ) : (
          <p className="px-4 pt-3 text-xs text-white/55">
            Le devis suit vos choix.
          </p>
        )}
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={onToggleDetail}
            className="min-w-0 flex-1 text-left"
            aria-expanded={detailOpen}
            aria-label={detailOpen ? "Masquer le détail du devis" : "Voir le détail du devis"}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gold">
              Votre devis
            </p>
            <p className={`truncate text-lg ${totalClass}`}>
              {formatPrice(quote.total)}{" "}
              <span className="text-sm font-medium text-white/70">FCFA</span>
            </p>
          </button>
          <QuoteActions
            signedIn={signedIn}
            saving={saving}
            travelers={travelers}
            compact
          />
          <button
            type="button"
            onClick={onToggleDetail}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10"
            aria-hidden
          >
            <ChevronDown
              className={`h-4 w-4 transition ${detailOpen ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}

function Stepper({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white px-3 py-3 sm:px-4 sm:py-4">
      <div className="min-w-0">
        <p className="font-semibold text-navy">{label}</p>
        <p className="mt-0.5 text-xs text-gray-500">{hint}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          aria-label={`Retirer : ${label}`}
          onClick={() => onChange(Math.max(0, value - 1))}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-navy hover:border-gold hover:text-gold"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-8 text-center text-lg font-bold text-navy">{value}</span>
        <button
          type="button"
          aria-label={`Ajouter : ${label}`}
          onClick={() => onChange(Math.min(20, value + 1))}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-navy hover:border-gold hover:text-gold"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function CustomTripBuilder({
  initialCatalog = null,
}: {
  initialCatalog?: PersonalizedCatalog | null;
}) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [catalog, setCatalog] = useState<PersonalizedCatalog | null>(
    initialCatalog
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [adults, setAdults] = useState(2);
  const [childrenUnder12, setChildrenUnder12] = useState(0);
  const [childrenUnder16, setChildrenUnder16] = useState(0);
  const [departureDate, setDepartureDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [accommodation, setAccommodation] = useState("");
  const [accommodationPriceId, setAccommodationPriceId] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [vehiclePickup, setVehiclePickup] = useState<TransferPlace | "">("");
  const [vehicleDropoff, setVehicleDropoff] = useState<TransferPlace | "">("");
  const [guide, setGuide] = useState<GuideOptionId | "">("");
  const [cities, setCities] = useState<string[]>([]);
  const [activityIds, setActivityIds] = useState<string[]>([]);
  const [suggestion, setSuggestion] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<{ src: string; label: string } | null>(
    null
  );
  const [quoteOpen, setQuoteOpen] = useState(false);
  const locale = usePageLocale();
  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(new Date().toISOString().split("T")[0]);
  }, []);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    fetch("/api/personalized-catalog", { signal: controller.signal })
      .then((response) => response.json())
      .then((data: { catalog?: PersonalizedCatalog }) => {
        if (data.catalog) setCatalog(data.catalog);
      })
      .catch(() => undefined)
      .finally(() => window.clearTimeout(timer));
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  const travelers = travelerCount({ adults, childrenUnder12, childrenUnder16 });
  const nights = nightsBetween(departureDate, returnDate);
  const quote = useMemo(() => {
    if (!catalog) {
      return {
        nights: 0,
        days: 0,
        vehicleDays: 0,
        travelers: 0,
        accommodation: 0,
        vehicle: 0,
        activities: 0,
        guide: 0,
        total: 0,
        breakdown: [],
      };
    }
    return buildPersonalizedQuote(catalog, {
      adults,
      childrenUnder12,
      childrenUnder16,
      departureDate,
      returnDate,
      accommodation,
      accommodationPriceId,
      vehicle,
      vehiclePickup,
      vehicleDropoff,
      guide,
      activityIds,
    });
  }, [
    catalog,
    adults,
    childrenUnder12,
    childrenUnder16,
    departureDate,
    returnDate,
    accommodation,
    accommodationPriceId,
    vehicle,
    vehiclePickup,
    vehicleDropoff,
    guide,
    activityIds,
  ]);

  function toggleCity(id: string) {
    setCities((current) => {
      const selected = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      const allowed = new Set(
        (catalog?.cities ?? [])
          .filter((city) => selected.includes(city.id))
          .flatMap((city) => city.activities.map((activity) => activity.id))
      );
      setActivityIds((ids) => ids.filter((item) => allowed.has(item)));
      return selected;
    });
  }

  function toggleActivity(id: string) {
    setActivityIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) {
      router.push("/connexion?mode=signup&next=/voyage-personnalise");
      return;
    }
    if (travelers < 1) {
      setError("Indiquez au moins un voyageur.");
      return;
    }
    if (
      !departureDate ||
      !returnDate ||
      !accommodation ||
      !accommodationPriceId ||
      !vehicle ||
      !vehiclePickup ||
      !vehicleDropoff ||
      !guide ||
      cities.length === 0 ||
      activityIds.length === 0
    ) {
      setError(
        "Complétez les dates, l’hébergement, le véhicule, le pick-up, le drop-off, le guide, une ville et au moins une activité."
      );
      return;
    }
    if (!isValidInternationalPhone(phone)) {
      setError("Indiquez un numéro de téléphone valide, avec l’indicatif pays.");
      return;
    }
    setError("");
    setSaving(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await fetch("/api/custom-trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        signal: controller.signal,
        body: JSON.stringify({
          name,
          phone,
          adults,
          childrenUnder12,
          childrenUnder16,
          departureDate,
          returnDate,
          accommodation,
          accommodationPriceId,
          vehicle,
          vehiclePickup,
          vehicleDropoff,
          guide,
          cities,
          activityIds,
          suggestion,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        request?: { id: string };
      };
      if (!response.ok || !data.request) {
        setError(data.error ?? "Enregistrement impossible.");
        return;
      }
      router.push(`/voyage-personnalise/${data.request.id}`);
    } catch (cause) {
      setError(
        cause instanceof DOMException && cause.name === "AbortError"
          ? "L’enregistrement prend trop de temps. Réessayez."
          : "Enregistrement impossible."
      );
    } finally {
      window.clearTimeout(timer);
      setSaving(false);
    }
  }

  const selectedCities = catalog?.cities.filter((city) => cities.includes(city.id)) ?? [];
  const days = stayDays(nights, Boolean(departureDate && returnDate));

  return (
    <form
      onSubmit={handleSubmit}
      className="relative grid gap-6 pb-32 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:pb-0"
    >
      <div className="min-w-0 space-y-6 sm:space-y-8">
        <section className="rounded-2xl border border-gray-100 p-4 shadow-card sm:rounded-3xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">1</p>
          <h2 className="mt-2 flex items-center gap-2 text-xl font-bold text-navy">
            <Users className="h-5 w-5 text-gold" />
            Voyageurs
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Les tarifs d’activités changent selon l’âge des enfants.
          </p>
          <div className="mt-5 space-y-3">
            <Stepper
              label="Adultes"
              hint="16 ans et plus"
              value={adults}
              onChange={setAdults}
            />
            <Stepper
              label="Enfants de moins de 12 ans"
              hint="Tarif enfant le plus bas"
              value={childrenUnder12}
              onChange={setChildrenUnder12}
            />
            <Stepper
              label="Enfants de moins de 16 ans"
              hint="De 12 à 15 ans"
              value={childrenUnder16}
              onChange={setChildrenUnder16}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 p-4 shadow-card sm:rounded-3xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">2</p>
          <h2 className="mt-2 flex items-center gap-2 text-xl font-bold text-navy">
            <Calendar className="h-5 w-5 text-gold" />
            Dates du séjour
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <DateField
              label="Date de départ"
              required
              min={today}
              value={departureDate}
              onChange={setDepartureDate}
            />
            <DateField
              label="Date de retour"
              required
              min={departureDate || today}
              value={returnDate}
              onChange={setReturnDate}
            />
          </div>
          {days > 0 && (
            <p className="mt-3 text-sm text-gray-500">
              {`${formatLongDate(departureDate, locale)} → ${formatLongDate(returnDate, locale)} · ${days} jour${days > 1 ? "s" : ""} · ${nights} nuit${nights > 1 ? "s" : ""} d’hébergement.`}
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-gray-100 p-4 shadow-card sm:rounded-3xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">3</p>
          <h2 className="mt-2 text-xl font-bold text-navy">Hébergement</h2>
          <p className="mt-1 text-sm text-gray-500">
            Choisissez le type d’hébergement, puis la catégorie. Cliquez sur une photo pour
            l’agrandir. Le tarif s’applique aux nuits : 4 jours = 3 nuits.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(catalog?.accommodations ?? []).length === 0 ? (
              <p className="text-sm text-gray-500 sm:col-span-2 lg:col-span-3">
                {catalog
                  ? "Aucun hébergement n’est publié pour le moment."
                  : "Chargement des hébergements…"}
              </p>
            ) : null}
            {(catalog?.accommodations ?? []).map((option) => {
              const Icon =
                lodgingIcons[option.id as keyof typeof lodgingIcons] ?? Home;
              const selected = accommodation === option.id;
              return (
                <div
                  key={option.id}
                  className={`rounded-2xl border p-4 text-left transition sm:p-5 ${
                    selected ? "border-gold bg-gold/10 ring-1 ring-gold/40" : "border-gray-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setAccommodation(option.id);
                      setAccommodationPriceId(option.prices?.[0]?.id ?? "");
                    }}
                    className="w-full text-left"
                  >
                    {option.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={option.image}
                        alt={option.label}
                        className="h-32 w-full rounded-xl object-cover"
                        onClick={(event) => {
                          event.stopPropagation();
                          setPhotoPreview({ src: option.image ?? "", label: option.label });
                        }}
                      />
                    ) : (
                      <Icon className="h-6 w-6 text-gold" />
                    )}
                    <p className="mt-3 font-semibold text-navy">{option.label}</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500">
                      {option.description}
                    </p>
                  </button>
                  {(option.prices ?? []).length > 0 ? (
                    <div className="mt-3 space-y-2">
                      {(option.prices ?? []).map((price) => {
                        const chosen = selected && accommodationPriceId === price.id;
                        return (
                          <button
                            key={price.id}
                            type="button"
                            onClick={() => {
                              setAccommodation(option.id);
                              setAccommodationPriceId(price.id);
                            }}
                            className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left transition ${
                              chosen
                                ? "border-navy bg-navy text-white shadow-sm"
                                : "border-gray-200 bg-white hover:border-navy/40"
                            }`}
                          >
                            {price.image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={price.image}
                                alt={price.label}
                                className="h-14 w-14 shrink-0 rounded-lg object-cover"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setPhotoPreview({
                                    src: price.image ?? "",
                                    label: `${option.label} · ${price.label}`,
                                  });
                                }}
                              />
                            ) : (
                              <span
                                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold ${
                                  chosen ? "bg-white/15 text-white/70" : "bg-gray-100 text-gray-400"
                                }`}
                              >
                                Photo
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span
                                className={`block text-sm font-semibold ${
                                  chosen ? "text-white" : "text-navy"
                                }`}
                              >
                                {price.label}
                              </span>
                              <span
                                className={`block text-xs ${
                                  chosen ? "text-white/75" : "text-gray-500"
                                }`}
                              >
                                {formatPrice(price.amount)} FCFA / nuit
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-gray-400">
                      Tarifs à venir.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 p-4 shadow-card sm:rounded-3xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">4</p>
          <h2 className="mt-2 flex items-center gap-2 text-xl font-bold text-navy">
            <Car className="h-5 w-5 text-gold" />
            Véhicule
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Le véhicule sur place est facturé par ville d’activité (Accra + Ada = tarif Accra + tarif Ada), pas sur tout le séjour. Le pick-up et le drop-off s’ajoutent à part.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <label className="text-sm font-medium text-navy">
              Type de véhicule
              <select
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
              >
                <option value="">Choisir</option>
                {(catalog?.vehicleTypes ?? []).map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-navy">
              Pick-up
              <select
                value={vehiclePickup}
                onChange={(e) => setVehiclePickup(e.target.value as TransferPlace | "")}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
              >
                <option value="">Choisir</option>
                <option value="airport">Aéroport</option>
                <option value="station">Gare</option>
              </select>
            </label>
            <label className="text-sm font-medium text-navy">
              Drop-off
              <select
                value={vehicleDropoff}
                onChange={(e) => setVehicleDropoff(e.target.value as TransferPlace | "")}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
              >
                <option value="">Choisir</option>
                <option value="airport">Aéroport</option>
                <option value="station">Gare</option>
              </select>
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 p-4 shadow-card sm:rounded-3xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">5</p>
          <h2 className="mt-2 text-xl font-bold text-navy">Guide</h2>
          <p className="mt-1 text-sm text-gray-500">
            Sans guide, planification et suivi, ou accompagnement sur place.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {(catalog?.guides ?? []).map((option) => {
              const Icon = guideIcons[option.id as keyof typeof guideIcons] ?? UserCheck;
              const selected = guide === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setGuide(option.id)}
                  className={`rounded-2xl border p-5 text-left transition ${
                    selected ? "border-gold bg-gold/10" : "border-gray-200 hover:border-gold/50"
                  }`}
                >
                  <Icon className="h-6 w-6 text-gold" />
                  <p className="mt-3 font-semibold text-navy">{option.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-gray-500">
                    {option.description}
                  </p>
                  <p className="mt-3 text-sm font-semibold text-navy">
                    {option.id === "none"
                      ? "Inclus / aucun frais"
                      : guideAmountForTravelers(option, travelers) > 0
                        ? `${formatPrice(guideAmountForTravelers(option, travelers))} FCFA`
                        : "Tarif à confirmer"}
                  </p>
                  {option.id !== "none" ? (
                    <p className="mt-1 text-xs text-gray-400">
                      {travelers <= 2 ? "Tarif 1 à 2 personnes" : "Tarif 3 personnes et plus"}
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 p-4 shadow-card sm:rounded-3xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">6</p>
          <h2 className="mt-2 flex items-center gap-2 text-xl font-bold text-navy">
            <MapPin className="h-5 w-5 text-gold" />
            Villes et activités
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Choisissez une ou plusieurs villes, puis les activités. Le véhicule est
            facturé une fois par ville où une activité est choisie.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {(catalog?.cities ?? []).map((city) => {
              const selected = cities.includes(city.id);
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => toggleCity(city.id)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    selected ? "bg-gold text-white" : "bg-gray-100 text-navy hover:bg-gold/15"
                  }`}
                >
                  {city.name}
                </button>
              );
            })}
          </div>

          {selectedCities.length === 0 && (
            <p className="mt-5 text-sm text-gray-500">
              Sélectionnez une ville pour afficher ses activités.
            </p>
          )}

          <div className="mt-6 space-y-6">
            {selectedCities.map((city) => (
              <div key={city.id}>
                <h3 className="font-bold text-navy">{city.name}</h3>
                <div className="mt-3 space-y-3">
                  {city.activities.map((activity) => {
                    const selected = activityIds.includes(activity.id);
                    const amount = activityPrice(activity, {
                      adults,
                      childrenUnder12,
                      childrenUnder16,
                    });
                    return (
                      <button
                        key={activity.id}
                        type="button"
                        onClick={() => toggleActivity(activity.id)}
                        className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
                          selected
                            ? "border-gold bg-gold/10"
                            : "border-gray-200 hover:border-gold/50"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            selected
                              ? "border-gold bg-gold text-white"
                              : "border-gray-300"
                          }`}
                        >
                          {selected ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-navy">{activity.name}</span>
                            <span className="text-sm font-semibold text-navy">
                              {formatPrice(amount)} FCFA
                            </span>
                          </span>
                          <span className="mt-1 block text-xs text-gray-500">
                            {activity.description}
                          </span>
                          <span className="mt-2 block text-xs text-gray-500">
                            Adulte {formatPrice(activity.adult)} · -12 ans{" "}
                            {activity.childUnder12 > 0
                              ? formatPrice(activity.childUnder12)
                              : "non proposé"}{" "}
                            · -16 ans {formatPrice(activity.childUnder16)} FCFA
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 p-4 shadow-card sm:rounded-3xl sm:p-6">
          <h2 className="text-xl font-bold text-navy">Vos coordonnées</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-navy">
              Nom
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
              />
            </label>
            <div className="text-sm font-medium text-navy">
              Téléphone
              <PhoneInput id="custom-trip-phone" required value={phone} onChange={setPhone} />
            </div>
            <label className="text-sm font-medium text-navy sm:col-span-2">
              Précision (optionnel)
              <textarea
                rows={3}
                value={suggestion}
                onChange={(e) => setSuggestion(e.target.value)}
                placeholder="Allergies, rythme, envies particulières…"
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
              />
            </label>
          </div>
        </section>

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        {!loading && !user && (
          <div className="rounded-xl border border-gold/30 bg-gold/10 px-4 py-4">
            <p className="font-semibold text-navy">Créez un compte pour enregistrer ce voyage</p>
            <p className="mt-1 text-sm text-gray-600">
              Vous pouvez composer le devis, mais un compte est obligatoire pour
              l’enregistrer.
            </p>
            <a
              href="/connexion?mode=signup&next=/voyage-personnalise"
              className="btn-gold mt-3 inline-flex"
            >
              Créer un compte
            </a>
            <p className="mt-3 text-sm text-gray-600">
              Déjà inscrit ?{" "}
              <a
                href="/connexion?mode=signin&next=/voyage-personnalise"
                className="font-semibold text-gold"
              >
                Connectez-vous
              </a>
            </p>
          </div>
        )}
      </div>

      <QuotePanel
        quote={quote}
        nights={nights}
        days={days}
        travelers={travelers}
        note={catalog?.note ?? ""}
        signedIn={Boolean(user)}
        saving={saving}
        variant="sticky"
      />
      <QuotePanel
        quote={quote}
        nights={nights}
        days={days}
        travelers={travelers}
        note={catalog?.note ?? ""}
        signedIn={Boolean(user)}
        saving={saving}
        variant="float"
        detailOpen={quoteOpen}
        onToggleDetail={() => setQuoteOpen((open) => !open)}
      />
      {photoPreview ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPhotoPreview(null)}
        >
          <button
            type="button"
            aria-label="Fermer la photo"
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white"
            onClick={() => setPhotoPreview(null)}
          >
            <X className="h-5 w-5" />
          </button>
          <figure
            className="max-h-[90vh] max-w-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoPreview.src}
              alt={photoPreview.label}
              className="max-h-[80vh] w-full rounded-2xl object-contain"
            />
            <figcaption className="mt-3 text-center text-sm text-white">
              {photoPreview.label}
            </figcaption>
          </figure>
        </div>
      ) : null}
    </form>
  );
}
