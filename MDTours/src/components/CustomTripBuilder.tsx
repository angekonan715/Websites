"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  Building2,
  Calendar,
  Car,
  Check,
  ClipboardList,
  Home,
  MapPin,
  Minus,
  Plus,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import PhoneInput, { isValidInternationalPhone } from "@/components/PhoneInput";
import { formatPrice } from "@/data/home";
import { guideAmountForTravelers } from "@/lib/personalizedCatalog";
import {
  activityPrice,
  buildPersonalizedQuote,
  nightsBetween,
  stayDays,
  travelerCount,
} from "@/lib/personalizedQuote";
import type { GuideOptionId, PersonalizedCatalog, TransferPlace } from "@/lib/types";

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

export default function CustomTripBuilder() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [catalog, setCatalog] = useState<PersonalizedCatalog | null>(null);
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
  const today = useMemo(() => new Date().toISOString().split("T")[0], []);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user]);

  useEffect(() => {
    fetch("/api/personalized-catalog")
      .then((response) => response.json())
      .then((data: { catalog?: PersonalizedCatalog }) => {
        setCatalog(data.catalog ?? null);
      })
      .catch(() => setCatalog(null));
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
      cities.length === 0
    ) {
      setError(
        "Complétez les dates, l’hébergement, le véhicule, le pick-up, le drop-off, le guide et au moins une ville."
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
      className="relative grid gap-6 pb-28 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:pb-0"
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
            <label className="text-sm font-medium text-navy">
              Date de départ
              <input
                required
                type="date"
                min={today}
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
              />
            </label>
            <label className="text-sm font-medium text-navy">
              Date de retour
              <input
                required
                type="date"
                min={departureDate || today}
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
              />
            </label>
          </div>
          {days > 0 && (
            <p className="mt-3 text-sm text-gray-500">
              {`${days} jour${days > 1 ? "s" : ""} · ${nights} nuit${nights > 1 ? "s" : ""} d’hébergement. Jour 1 : arrivée · jour ${days} : départ.`}
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-gray-100 p-4 shadow-card sm:rounded-3xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">3</p>
          <h2 className="mt-2 text-xl font-bold text-navy">Hébergement</h2>
          <p className="mt-1 text-sm text-gray-500">
            Studio, 2 pièces ou 3 pièces. Le tarif s’applique aux nuits : 4 jours = 3 nuits.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {(catalog?.accommodations ?? []).map((option) => {
              const Icon =
                lodgingIcons[option.id as keyof typeof lodgingIcons] ?? Home;
              const selected = accommodation === option.id;
              return (
                <div
                  key={option.id}
                  className={`rounded-2xl border p-5 text-left transition ${
                    selected ? "border-gold bg-gold/10" : "border-gray-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setAccommodation(option.id);
                      setAccommodationPriceId(option.prices[0]?.id ?? "");
                    }}
                    className="w-full text-left"
                  >
                    <Icon className="h-6 w-6 text-gold" />
                    <p className="mt-3 font-semibold text-navy">{option.label}</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500">
                      {option.description}
                    </p>
                  </button>
                  {option.prices.length > 0 ? (
                    <select
                      value={selected ? accommodationPriceId : ""}
                      onChange={(e) => {
                        setAccommodation(option.id);
                        setAccommodationPriceId(e.target.value);
                      }}
                      className="mt-3 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-gold"
                    >
                      <option value="">Choisir un tarif</option>
                      {option.prices.map((price) => (
                        <option key={price.id} value={price.id}>
                          {price.label} · {formatPrice(price.amount)} FCFA / nuit
                        </option>
                      ))}
                    </select>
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
              const Icon = guideIcons[option.id];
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
                      : `${formatPrice(guideAmountForTravelers(option, travelers))} FCFA`}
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

      <aside className="min-w-0 lg:sticky lg:top-8 lg:self-start">
        <div className="rounded-2xl bg-navy p-5 text-white shadow-lg sm:rounded-3xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
            Votre devis
          </p>
          <p className="mt-3 text-3xl font-bold">
            {formatPrice(quote.total)}{" "}
            <span className="text-base font-medium text-white/70">FCFA</span>
          </p>
          <p className="mt-1 text-xs text-white/60">
            {catalog?.note || "Total estimé, mis à jour à chaque choix."}
          </p>
          <dl className="mt-6 space-y-2 text-sm">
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
            {quote.breakdown.map((line, index) => (
              <div
                key={line.id ?? `${line.label}-${index}`}
                className="flex justify-between gap-4 text-white/80"
              >
                <dt className="pr-2">{line.label}</dt>
                <dd className="shrink-0">{formatPrice(line.amount)}</dd>
              </div>
            ))}
          </dl>
          {user ? (
            <button
              type="submit"
              disabled={saving || travelers < 1}
              className="btn-gold mt-6 hidden w-full lg:inline-flex"
            >
              {saving ? "Enregistrement..." : "Enregistrer ce voyage"}
            </button>
          ) : (
            <a
              href="/connexion?mode=signup&next=/voyage-personnalise"
              className="btn-gold mt-6 hidden w-full lg:inline-flex"
            >
              Créer un compte pour enregistrer
            </a>
          )}
          <p className="mt-3 text-xs text-white/50">
            Le montant s’affiche tout de suite. Un récapitulatif peut aussi être
            envoyé par e-mail après enregistrement.
          </p>
        </div>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-100 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
              Devis
            </p>
            <p className="truncate text-lg font-bold text-navy">
              {formatPrice(quote.total)} FCFA
            </p>
          </div>
          {user ? (
            <button
              type="submit"
              disabled={saving || travelers < 1}
              className="btn-gold shrink-0 px-4 py-2.5 text-xs"
            >
              {saving ? "Enregistrement..." : "Enregistrer"}
            </button>
          ) : (
            <a
              href="/connexion?mode=signup&next=/voyage-personnalise"
              className="btn-gold shrink-0 px-4 py-2.5 text-xs"
            >
              Créer un compte
            </a>
          )}
        </div>
      </div>
    </form>
  );
}
