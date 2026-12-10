"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  Building2,
  Bus,
  Car,
  CarFront,
  Check,
  ChevronDown,
  ClipboardList,
  Home,
  MapPin,
  Minus,
  Plane,
  Plus,
  TrainFront,
  UserCheck,
  UserX,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import PhoneInput, { isValidInternationalPhone } from "@/components/PhoneInput";
import DateField from "@/components/DateField";
import { formatPrice } from "@/data/home";
import { formatLongDate, usePageLocale } from "@/lib/pageLocale";
import {
  defaultGuidesNeeded,
  findVehicleRate,
  GUIDE_ENTRANCE_NOTE,
  guideAmountForTravelers,
  guideBandLabel,
  guideQuoteAmount,
  isPerDayGuide,
} from "@/lib/personalizedCatalog";
import {
  activityPrice,
  buildPersonalizedQuote,
  nightsBetween,
  stayDays,
  travelerCount,
} from "@/lib/personalizedQuote";
import type {
  CatalogAccommodation,
  CatalogPriceOption,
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

const vehicleIcons = {
  berline: Car,
  suv: CarFront,
  minibus: Bus,
} as const;

const guideIcons = {
  none: UserX,
  planning: ClipboardList,
  with_guide: UserCheck,
} as const;

const transferChoices: {
  id: TransferPlace;
  label: string;
  Icon: typeof Plane;
}[] = [
  { id: "airport", label: "Aéroport", Icon: Plane },
  { id: "station", label: "Gare", Icon: TrainFront },
];

function defaultGamme(prices: CatalogPriceOption[]) {
  return prices.find((item) => /^standard$/i.test(item.label.trim())) ?? prices[0];
}

function matchingGamme(
  prices: CatalogPriceOption[],
  selected?: CatalogPriceOption,
  selectedList?: CatalogPriceOption[]
) {
  if (!prices.length) return undefined;
  if (selected) {
    const wanted = selected.label.trim().toLowerCase();
    const byLabel = prices.find(
      (item) => item.label.trim().toLowerCase() === wanted
    );
    if (byLabel) return byLabel;
    const index = selectedList?.findIndex((item) => item.id === selected.id) ?? -1;
    if (index >= 0 && prices[index]) return prices[index];
  }
  return defaultGamme(prices);
}

function ChoiceCard({
  selected,
  onClick,
  icon: Icon,
  image,
  title,
  description,
  meta,
  price,
  priceSuffix,
  compact = false,
  expanded,
  onImageClick,
}: {
  selected: boolean;
  onClick: () => void;
  icon?: LucideIcon;
  image?: string;
  title: string;
  description?: string;
  meta?: string;
  price?: string;
  priceSuffix?: string;
  compact?: boolean;
  expanded?: boolean;
  onImageClick?: () => void;
}) {
  const desktopBody = Boolean(image || description || price || meta || selected);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full touch-manipulation overflow-hidden rounded-2xl border text-left shadow-sm transition sm:block ${
        selected
          ? "border-gold bg-gold/10 ring-2 ring-gold"
          : "border-gray-200 bg-white hover:border-gold/50"
      }`}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={title}
          className={`shrink-0 object-cover ${
            compact
              ? "h-14 w-14 sm:h-24 sm:w-full"
              : "h-16 w-16 sm:h-28 sm:w-full"
          }`}
          onClick={(event) => {
            if (!onImageClick) return;
            event.stopPropagation();
            onImageClick();
          }}
        />
      ) : (
        <span
          className={`flex shrink-0 items-center justify-center sm:flex-col sm:items-start sm:justify-end ${
            compact
              ? "h-14 w-14 sm:h-16 sm:w-full sm:px-3 sm:py-2"
              : "h-16 w-16 sm:h-24 sm:w-full sm:px-4 sm:py-3"
          } ${selected ? "bg-navy" : "bg-[#F7F3EA]"}`}
        >
          {Icon ? <Icon className="h-3.5 w-3.5 text-gold sm:mb-1.5" /> : null}
          <span
            className={`hidden font-editorial font-semibold leading-none sm:block ${
              compact ? "text-lg" : "text-2xl lg:text-3xl"
            } ${selected ? "text-white" : "text-navy"}`}
          >
            {title}
          </span>
        </span>
      )}
      <span
        className={`flex min-w-0 flex-1 items-center gap-2 p-3 ${
          desktopBody ? "sm:block sm:p-4" : "sm:hidden"
        }`}
      >
        <span className="min-w-0 flex-1">
          <span
            className={`block font-editorial font-semibold text-navy sm:hidden ${
              compact ? "text-sm" : "text-base"
            }`}
          >
            {title}
          </span>
          {image ? (
            <span className="hidden font-editorial text-2xl font-semibold text-navy sm:block">
              {title}
            </span>
          ) : null}
          {description ? (
            <span className="mt-0.5 line-clamp-1 block text-xs leading-relaxed text-gray-600 sm:mt-1 sm:line-clamp-2">
              {description}
            </span>
          ) : null}
          {price ? (
            <span className="mt-1 block text-sm font-bold tabular-nums text-navy transition-all sm:mt-2 sm:text-base">
              {price}{" "}
              {priceSuffix ? (
                <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 sm:text-[11px]">
                  {priceSuffix}
                </span>
              ) : null}
            </span>
          ) : null}
          {meta ? (
            <span className="mt-0.5 block text-[11px] text-gray-500 sm:mt-1 sm:text-xs">
              {meta}
            </span>
          ) : null}
          {selected ? (
            <span className="mt-1 hidden items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold sm:mt-2 sm:inline-flex">
              <Check className="h-3 w-3" />
              Choisi
            </span>
          ) : null}
        </span>
        {selected ? (
          <Check className="h-3.5 w-3.5 shrink-0 text-gold sm:hidden" />
        ) : null}
        {expanded !== undefined ? (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-gold transition ${
              expanded ? "rotate-180" : ""
            }`}
          />
        ) : null}
      </span>
    </button>
  );
}

function OptionRow({
  selected,
  title,
  subtitle,
  image,
  onClick,
  onImageClick,
  roomy = false,
}: {
  selected: boolean;
  title: string;
  subtitle?: string;
  image?: string;
  onClick: () => void;
  onImageClick?: () => void;
  roomy?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-full w-full touch-manipulation items-center gap-2.5 rounded-xl border text-left transition ${
        roomy ? "px-4 py-3.5" : "px-2.5 py-2"
      } ${
        selected
          ? "border-navy bg-navy text-white shadow-sm"
          : "border-gray-200 bg-white hover:border-navy/40"
      }`}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={title}
          className="h-9 w-9 shrink-0 rounded-md object-cover"
          onClick={(event) => {
            if (!onImageClick) return;
            event.stopPropagation();
            onImageClick();
          }}
        />
      ) : null}
      <span className="min-w-0 flex-1">
        <span
          className={`block text-sm font-semibold ${
            selected ? "text-white" : "text-navy"
          }`}
        >
          {title}
        </span>
        {subtitle ? (
          <span
            className={`block truncate text-[11px] ${
              selected ? "text-white/70" : "text-gray-500"
            }`}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
      {selected ? <Check className="h-3.5 w-3.5 shrink-0 text-gold" /> : null}
    </button>
  );
}

function GammeOptions({
  lodging,
  selectedId,
  onSelect,
  onPreview,
  spread = false,
}: {
  lodging: CatalogAccommodation;
  selectedId: string;
  onSelect: (id: string) => void;
  onPreview: (src: string, label: string) => void;
  spread?: boolean;
}) {
  if ((lodging.prices ?? []).length === 0) {
    return (
      <p className="mt-2 px-1 text-xs text-gray-500">Tarifs à venir.</p>
    );
  }
  return (
    <div
      className={`mt-2 rounded-2xl border border-navy/10 bg-[#F7F3EA] ${
        spread ? "p-4" : "p-2"
      }`}
    >
      <p
        className={`px-1.5 font-semibold uppercase tracking-[0.16em] text-navy/55 ${
          spread ? "text-xs" : "pt-0.5 text-[10px]"
        }`}
      >
        Gamme · {lodging.label}
      </p>
      <div
        className={
          spread
            ? "mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
            : "mt-1.5 space-y-1.5"
        }
      >
        {lodging.prices.map((price) => (
          <OptionRow
            key={price.id}
            roomy={spread}
            selected={selectedId === price.id}
            title={price.label}
            subtitle={`${formatPrice(price.amount)} FCFA / nuit`}
            image={price.image}
            onClick={() => onSelect(price.id)}
            onImageClick={
              price.image
                ? () =>
                    onPreview(price.image ?? "", `${lodging.label} · ${price.label}`)
                : undefined
            }
          />
        ))}
      </div>
    </div>
  );
}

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
    <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-navy">{label}</p>
        <p className="mt-0.5 text-[11px] text-gray-500">{hint}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          aria-label={`Retirer : ${label}`}
          onClick={() => onChange(Math.max(0, value - 1))}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-navy hover:border-gold hover:text-gold"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-7 text-center text-base font-bold text-navy">{value}</span>
        <button
          type="button"
          aria-label={`Ajouter : ${label}`}
          onClick={() => onChange(Math.min(20, value + 1))}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-navy hover:border-gold hover:text-gold"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function ProgressNav({
  steps,
}: {
  steps: { id: string; label: string; done: boolean }[];
}) {
  const current = steps.findIndex((step) => !step.done);
  return (
    <ol className="flex gap-1.5 overflow-x-auto pb-1">
      {steps.map((step, index) => {
        const active = current === -1 ? index === steps.length - 1 : index === current;
        return (
          <li key={step.id} className="min-w-0 flex-1">
            <a
              href={`#${step.id}`}
              className={`flex items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] sm:text-[11px] ${
                step.done
                  ? "bg-gold/15 text-navy"
                  : active
                    ? "bg-navy text-white"
                    : "bg-gray-100 text-gray-400"
              }`}
            >
              {step.done ? (
                <Check className="h-3 w-3 shrink-0" />
              ) : (
                <span className="tabular-nums">{index + 1}</span>
              )}
              <span className="truncate">{step.label}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

function Chapter({
  id,
  kicker,
  title,
  hint,
  done,
  summary,
  collapseWhenDone = false,
  children,
}: {
  id: string;
  kicker: string;
  title: string;
  hint?: string;
  done: boolean;
  summary?: string;
  collapseWhenDone?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (!done) setOpen(true);
    else if (collapseWhenDone) setOpen(false);
  }, [done, collapseWhenDone]);

  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-2xl border border-gray-100 p-4 shadow-card sm:rounded-3xl sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-gold">
            {done ? <Check className="h-3.5 w-3.5" /> : null}
            {kicker}
          </p>
          <h2 className="mt-2 font-editorial text-xl font-semibold text-navy sm:text-2xl">
            {title}
          </h2>
          {hint ? <p className="mt-1 text-sm text-gray-500">{hint}</p> : null}
          {done && summary && !open ? (
            <p className="mt-2 text-sm font-medium text-navy">{summary}</p>
          ) : null}
        </div>
        {done ? (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="shrink-0 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold"
          >
            {open ? "Réduire" : "Modifier"}
          </button>
        ) : null}
      </div>
      {open ? <div className="mt-5">{children}</div> : null}
    </section>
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
  const [guideDays, setGuideDays] = useState(0);
  const [guideCount, setGuideCount] = useState(1);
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
  const days = stayDays(nights, Boolean(departureDate && returnDate));

  useEffect(() => {
    if (days < 1) return;
    setGuideDays((current) => {
      if (current < 1) return days;
      return Math.min(current, days);
    });
  }, [days]);

  useEffect(() => {
    setGuideCount(defaultGuidesNeeded(travelers));
  }, [travelers]);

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
      guideDays: isPerDayGuide(guide) ? guideDays : 0,
      guideCount: isPerDayGuide(guide) ? guideCount : 1,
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
    guideDays,
    guideCount,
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
      (isPerDayGuide(guide) &&
        (guideDays < 1 ||
          guideCount < 1 ||
          (days > 0 && guideDays > days))) ||
      cities.length === 0 ||
      activityIds.length === 0
    ) {
      setError(
        isPerDayGuide(guide) &&
          (guideDays < 1 || guideCount < 1 || (days > 0 && guideDays > days))
          ? "Indiquez le nombre de jours et de guides, dans la durée du séjour."
          : "Complétez les dates, l’hébergement, le véhicule, le pick-up, le drop-off, le guide, une ville et au moins une activité."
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
          guideDays: isPerDayGuide(guide) ? guideDays : undefined,
          guideCount: isPerDayGuide(guide) ? guideCount : undefined,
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
  const selectedLodging = catalog?.accommodations.find((item) => item.id === accommodation);
  const selectedLodgingPrice = selectedLodging?.prices.find(
    (item) => item.id === accommodationPriceId
  );
  const selectedVehicle = catalog?.vehicleTypes.find((item) => item.id === vehicle);
  const selectedGuide = catalog?.guides.find((item) => item.id === guide);
  const quiDone = travelers >= 1 && Boolean(departureDate && returnDate);
  const sejourDone = Boolean(accommodation && accommodationPriceId && activityIds.length);
  const servicesDone = Boolean(
    vehicle &&
      vehiclePickup &&
      vehicleDropoff &&
      guide &&
      (!isPerDayGuide(guide) || (guideDays >= 1 && guideCount >= 1))
  );
  const contactDone = Boolean(name.trim() && isValidInternationalPhone(phone));

  return (
    <form
      onSubmit={handleSubmit}
      className="relative grid gap-6 pb-32 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:pb-0"
    >
      <div className="min-w-0 space-y-6 sm:space-y-8">
        <div className="sticky top-0 z-30 -mx-4 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-0 sm:px-0">
          <ProgressNav
            steps={[
              { id: "chapitre-qui", label: "Qui & quand", done: quiDone },
              { id: "chapitre-sejour", label: "Séjour", done: sejourDone },
              { id: "chapitre-services", label: "Services", done: servicesDone },
              { id: "chapitre-contact", label: "Contact", done: contactDone },
            ]}
          />
        </div>

        <Chapter
          id="chapitre-qui"
          kicker="Voyageurs et dates"
          title="Qui part, et quand ?"
          hint="Les tarifs d’activités changent selon l’âge des enfants. 4 jours = 3 nuits d’hébergement."
          done={quiDone}
          collapseWhenDone
          summary={
            quiDone
              ? `${travelers} voyageur${travelers > 1 ? "s" : ""} · ${formatLongDate(departureDate, locale)} → ${formatLongDate(returnDate, locale)} · ${days} jour${days > 1 ? "s" : ""} · ${nights} nuit${nights > 1 ? "s" : ""}`
              : undefined
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Stepper
              label="Adultes"
              hint="16 ans et plus"
              value={adults}
              onChange={setAdults}
            />
            <Stepper
              label="Moins de 12 ans"
              hint="Tarif enfant le plus bas"
              value={childrenUnder12}
              onChange={setChildrenUnder12}
            />
            <Stepper
              label="12 à 15 ans"
              hint="Tarif -16 ans"
              value={childrenUnder16}
              onChange={setChildrenUnder16}
            />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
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
        </Chapter>

        <Chapter
          id="chapitre-sejour"
          kicker="Séjour"
          title="Où dormir, où aller"
          hint="Studio, 2 pcs, 3 pcs… chaque type est un choix distinct. La gamme (Standard, Prestige…) se choisit ensuite. 4 jours = 3 nuits."
          done={sejourDone}
          summary={
            sejourDone
              ? `${selectedLodging?.label ?? ""} · ${selectedLodgingPrice?.label ?? ""} · ${activityIds.length} activité${activityIds.length > 1 ? "s" : ""}`
              : undefined
          }
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            Type d’hébergement
          </p>
          {(catalog?.accommodations ?? []).length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">
              {catalog
                ? "Aucun hébergement n’est publié pour le moment."
                : "Chargement des hébergements…"}
            </p>
          ) : (
            <div className="mt-3 grid items-start gap-3 sm:grid-cols-3">
              {(catalog?.accommodations ?? []).map((option) => {
                const Icon =
                  lodgingIcons[option.id as keyof typeof lodgingIcons] ?? Home;
                const selected = accommodation === option.id;
                const gamme = matchingGamme(
                  option.prices ?? [],
                  selectedLodgingPrice,
                  selectedLodging?.prices
                );
                return (
                  <div key={option.id} id={`hebergement-${option.id}`} className="min-w-0">
                    <ChoiceCard
                      selected={selected}
                      expanded={selected}
                      icon={Icon}
                      image={option.image}
                      title={option.label}
                      description={option.description}
                      price={gamme ? formatPrice(gamme.amount) : undefined}
                      priceSuffix="FCFA / nuit"
                      meta={gamme?.label}
                      onClick={() => {
                        const next =
                          matchingGamme(
                            option.prices ?? [],
                            selectedLodgingPrice,
                            selectedLodging?.prices
                          ) ?? defaultGamme(option.prices ?? []);
                        setAccommodation(option.id);
                        setAccommodationPriceId(next?.id ?? "");
                      }}
                      onImageClick={
                        option.image
                          ? () =>
                              setPhotoPreview({
                                src: option.image ?? "",
                                label: option.label,
                              })
                          : undefined
                      }
                    />
                    {selected ? (
                      <div className="sm:hidden">
                        <GammeOptions
                          lodging={option}
                          selectedId={accommodationPriceId}
                          onSelect={setAccommodationPriceId}
                          onPreview={(src, label) => setPhotoPreview({ src, label })}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {selectedLodging ? (
                <div className="hidden sm:col-span-full sm:block">
                  <GammeOptions
                    spread
                    lodging={selectedLodging}
                    selectedId={accommodationPriceId}
                    onSelect={setAccommodationPriceId}
                    onPreview={(src, label) => setPhotoPreview({ src, label })}
                  />
                </div>
              ) : null}
            </div>
          )}

          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            Villes et activités
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Le véhicule est facturé une fois par ville où une activité est choisie.
          </p>
          <div className="mt-3 grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(catalog?.cities ?? []).map((city) => {
              const selected = cities.includes(city.id);
              const total = city.activities.length;
              const picked = city.activities.filter((item) =>
                activityIds.includes(item.id)
              ).length;
              return (
                <div key={city.id} id={`ville-${city.id}`} className="min-w-0">
                  <ChoiceCard
                    selected={selected}
                    expanded={selected}
                    icon={MapPin}
                    title={city.name}
                    meta={
                      picked
                        ? `${total === 1 ? "1 activité" : `${total} activités`} · ${
                            picked === 1 ? "1 choisie" : `${picked} choisies`
                          }`
                        : total === 1
                          ? "1 activité"
                          : `${total} activités`
                    }
                    onClick={() => toggleCity(city.id)}
                  />
                  {selected ? (
                    <div className="mt-2 space-y-1.5 rounded-2xl border border-navy/10 bg-[#F7F3EA] p-2 sm:hidden">
                      {city.activities.map((activity) => {
                        const chosen = activityIds.includes(activity.id);
                        const amount = activityPrice(activity, {
                          adults,
                          childrenUnder12,
                          childrenUnder16,
                        });
                        return (
                          <OptionRow
                            key={activity.id}
                            selected={chosen}
                            title={activity.name}
                            subtitle={`${formatPrice(amount)} FCFA`}
                            onClick={() => toggleActivity(activity.id)}
                          />
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
            {selectedCities.map((city) => (
              <div
                key={`activites-${city.id}`}
                className="mt-1 hidden rounded-2xl border border-navy/10 bg-[#F7F3EA] p-4 sm:col-span-full sm:block"
              >
                <p className="px-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-navy/55">
                  Activités · {city.name}
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {city.activities.map((activity) => {
                    const chosen = activityIds.includes(activity.id);
                    const amount = activityPrice(activity, {
                      adults,
                      childrenUnder12,
                      childrenUnder16,
                    });
                    return (
                      <OptionRow
                        key={activity.id}
                        roomy
                        selected={chosen}
                        title={activity.name}
                        subtitle={`${formatPrice(amount)} FCFA`}
                        onClick={() => toggleActivity(activity.id)}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </Chapter>

        <Chapter
          id="chapitre-services"
          kicker="Services"
          title="Véhicule et guide"
          hint="Le véhicule sur place est facturé par ville d’activité. Sans guide : forfait d’organisation. Planification : forfait selon la durée. Avec guide : tarif par jour selon le groupe. À partir de 7 personnes, 2 guides. Les frais d’entrée du guide (activités payantes) sont à votre charge."
          done={servicesDone}
          summary={
            servicesDone
              ? `${selectedVehicle?.label ?? ""} · Pick-up ${vehiclePickup === "airport" ? "aéroport" : "gare"} · Drop-off ${vehicleDropoff === "airport" ? "aéroport" : "gare"} · ${selectedGuide?.label ?? ""}${
                  isPerDayGuide(guide) && guideDays > 0
                    ? ` · ${guideDays} jour${guideDays > 1 ? "s" : ""} · ${Math.max(guideCount, 1)} guide${guideCount > 1 ? "s" : ""}`
                    : ""
                }`
              : undefined
          }
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            Véhicule
          </p>
          <div className="mt-3 grid items-start gap-3 sm:grid-cols-3">
            {(catalog?.vehicleTypes ?? []).map((option) => {
              const Icon =
                vehicleIcons[option.id as keyof typeof vehicleIcons] ?? Car;
              const selected = vehicle === option.id;
              const billedCities = selectedCities.filter((city) =>
                city.activities.some((item) => activityIds.includes(item.id))
              );
              const amount =
                catalog && billedCities.length
                  ? billedCities.reduce(
                      (sum, city) =>
                        sum + findVehicleRate(catalog, option.id, city.id),
                      0
                    )
                  : 0;
              return (
                <ChoiceCard
                  key={option.id}
                  selected={selected}
                  icon={Icon}
                  title={option.label}
                  price={amount > 0 ? formatPrice(amount) : undefined}
                  priceSuffix={amount > 0 ? "FCFA" : undefined}
                  meta={
                    billedCities.length
                      ? billedCities.length === 1
                        ? billedCities[0].name
                        : `${billedCities.length} villes`
                      : "Selon les villes d’activités"
                  }
                  onClick={() => setVehicle(option.id)}
                />
              );
            })}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-navy">Pick-up</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {transferChoices.map((place) => (
                  <ChoiceCard
                    key={`pickup-${place.id}`}
                    compact
                    selected={vehiclePickup === place.id}
                    icon={place.Icon}
                    title={place.label}
                    onClick={() => setVehiclePickup(place.id)}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-navy">Drop-off</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {transferChoices.map((place) => (
                  <ChoiceCard
                    key={`dropoff-${place.id}`}
                    compact
                    selected={vehicleDropoff === place.id}
                    icon={place.Icon}
                    title={place.label}
                    onClick={() => setVehicleDropoff(place.id)}
                  />
                ))}
              </div>
            </div>
          </div>

          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            Guide
          </p>
          <div className="mt-3 grid items-start gap-3 sm:grid-cols-3">
            {(catalog?.guides ?? []).map((option) => {
              const Icon = guideIcons[option.id as keyof typeof guideIcons] ?? UserCheck;
              const selected = guide === option.id;
              const perDay = isPerDayGuide(option.id);
              const billedDays = perDay ? Math.max(guideDays, days, 1) : days;
              const billedGuides = perDay ? Math.max(guideCount, 1) : 1;
              const rate = guideAmountForTravelers(option, travelers, billedDays);
              const total = guideQuoteAmount(
                option,
                travelers,
                billedDays,
                billedGuides
              );
              const bandMeta = guideBandLabel(option, travelers, billedDays);
              const withGuideTotal =
                perDay && total > 0 && billedDays > 0
                  ? `${billedGuides} guide${billedGuides > 1 ? "s" : ""} · ${billedDays} jour${billedDays > 1 ? "s" : ""} · ${formatPrice(total)} FCFA`
                  : "";
              return (
                <ChoiceCard
                  key={option.id}
                  selected={selected}
                  icon={Icon}
                  title={option.label}
                  description={option.description}
                  price={
                    rate > 0
                      ? formatPrice(perDay ? rate : total)
                      : "À confirmer"
                  }
                  priceSuffix={
                    rate > 0
                      ? perDay
                        ? "FCFA / jour"
                        : "FCFA"
                      : undefined
                  }
                  meta={
                    option.id === "none"
                      ? "Organisation du séjour"
                      : perDay
                        ? [withGuideTotal || bandMeta, GUIDE_ENTRANCE_NOTE].filter(Boolean).join(" ")
                        : bandMeta
                  }
                  onClick={() => {
                    setGuide(option.id);
                    if (perDay) {
                      setGuideDays((current) =>
                        current > 0 ? current : Math.max(days, 1)
                      );
                      setGuideCount((current) =>
                        current > 0 ? current : defaultGuidesNeeded(travelers)
                      );
                    }
                  }}
                />
              );
            })}
          </div>
          {isPerDayGuide(guide) ? (
            <div className="mt-4 grid max-w-2xl gap-3 sm:grid-cols-2">
              <Stepper
                label="Jours avec guide"
                hint={
                  days > 0
                    ? `Par jour. Séjour : ${days} jour${days > 1 ? "s" : ""}.`
                    : "Par jour. Choisissez d’abord les dates du séjour."
                }
                value={guideDays > 0 ? guideDays : Math.max(days, 1)}
                onChange={(value) =>
                  setGuideDays(Math.max(1, days > 0 ? Math.min(value, days) : value))
                }
              />
              <Stepper
                label="Nombre de guides"
                hint="1 guide jusqu’à 6 personnes. À partir de 7 personnes, 2 guides sont mis à disposition."
                value={Math.max(guideCount, 1)}
                onChange={(value) => setGuideCount(Math.max(1, Math.min(10, value)))}
              />
            </div>
          ) : null}
        </Chapter>

        <Chapter
          id="chapitre-contact"
          kicker="Contact"
          title="Vos coordonnées"
          done={contactDone}
          summary={contactDone ? name : undefined}
        >
          <div className="grid gap-4 sm:grid-cols-2">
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
        </Chapter>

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
