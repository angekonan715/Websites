"use client";

import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Check, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { formatPrice } from "@/data/home";
import { TRANSFER_SERVICES } from "@/lib/personalizedCatalog";
import type {
  CatalogAccommodation,
  PersonalizedActivity,
  PersonalizedCatalog,
  TransferServiceId,
} from "@/lib/types";

function newCatalogId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function SavedButton({
  saved,
  idle,
}: {
  saved: boolean;
  idle: string;
}) {
  return (
    <button
      type="submit"
      className={`mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-xs ${
        saved ? "rounded-sm bg-emerald-700 font-semibold uppercase tracking-[0.16em] text-white" : "btn-gold"
      }`}
    >
      {saved ? (
        <>
          <Check className="h-3.5 w-3.5" />
          Enregistré
        </>
      ) : (
        idle
      )}
    </button>
  );
}

function AdminBlock({
  id,
  step,
  title,
  hint,
  children,
}: {
  id: string;
  step: string;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mt-6 scroll-mt-24 rounded-2xl bg-white p-5 shadow-card">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{step}</p>
      <h3 className="mt-1 text-lg font-bold text-navy">{title}</h3>
      <p className="mt-1 text-sm text-gray-500">{hint}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

type ActivityForm = {
  name: string;
  description: string;
  adult: string;
  childUnder12: string;
  childUnder16: string;
};

function ActivityEditForm({
  form,
  setForm,
  onCancel,
  onSave,
}: {
  form: ActivityForm;
  setForm: (value: ActivityForm) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <div className="grid gap-2 rounded-xl bg-gray-50 p-3 sm:grid-cols-2">
      <input
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        placeholder="Nom de l’activité"
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold sm:col-span-2"
      />
      <input
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
        placeholder="Description"
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold sm:col-span-2"
      />
      <input
        type="number"
        min={0}
        value={form.adult}
        onChange={(e) => setForm({ ...form, adult: e.target.value })}
        placeholder="Prix adulte"
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
      />
      <input
        type="number"
        min={0}
        value={form.childUnder12}
        onChange={(e) => setForm({ ...form, childUnder12: e.target.value })}
        placeholder="Prix -12 ans"
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
      />
      <input
        type="number"
        min={0}
        value={form.childUnder16}
        onChange={(e) => setForm({ ...form, childUnder16: e.target.value })}
        placeholder="Prix -16 ans"
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
      />
      <div className="flex gap-2 sm:col-span-2">
        <button type="button" onClick={onSave} className="btn-gold px-4 py-2 text-xs">
          Enregistrer
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-semibold"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}

export default function AdminPersonalizedCatalog() {
  const [catalog, setCatalog] = useState<PersonalizedCatalog | null>(null);
  const [cityName, setCityName] = useState("");
  const [cityId, setCityId] = useState("");
  const [activityName, setActivityName] = useState("");
  const [activityDescription, setActivityDescription] = useState("");
  const [adult, setAdult] = useState("");
  const [childUnder12, setChildUnder12] = useState("");
  const [childUnder16, setChildUnder16] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editingCityId, setEditingCityId] = useState("");
  const [editingCityName, setEditingCityName] = useState("");
  const [editingActivityId, setEditingActivityId] = useState("");
  const [editForm, setEditForm] = useState<ActivityForm>({
    name: "",
    description: "",
    adult: "",
    childUnder12: "",
    childUnder16: "",
  });
  const [newLodgingLabel, setNewLodgingLabel] = useState("");
  const [newLodgingDescription, setNewLodgingDescription] = useState("");
  const [savedKey, setSavedKey] = useState("");
  const savedTimer = useRef(0);

  async function load() {
    const response = await fetch("/api/personalized-catalog");
    const data = (await response.json()) as { catalog?: PersonalizedCatalog };
    setCatalog(data.catalog ?? null);
    if (data.catalog?.cities[0] && !cityId) setCityId(data.catalog.cities[0].id);
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(
    payload: Record<string, unknown> | FormData,
    photo = false,
    key = "catalog"
  ) {
    setError("");
    setMessage("");
    setSavedKey("");
    const response = photo
      ? await fetch("/api/personalized-catalog/photos", {
          method: "POST",
          body: payload as FormData,
        })
      : await fetch("/api/personalized-catalog", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
    const data = (await response.json()) as {
      error?: string;
      catalog?: PersonalizedCatalog;
    };
    if (!response.ok) {
      setError(data.error ?? "Enregistrement impossible.");
      return;
    }
    setCatalog(data.catalog ?? null);
    setMessage("Enregistré.");
    setSavedKey(key);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => {
      setSavedKey("");
      setMessage("");
    }, 4000);
    if (!photo) {
      setEditingActivityId("");
      setEditingCityId("");
    }
  }

  function startEditActivity(activity: PersonalizedActivity) {
    setEditingActivityId(activity.id);
    setEditingCityId("");
    setEditForm({
      name: activity.name,
      description: activity.description,
      adult: String(activity.adult),
      childUnder12: String(activity.childUnder12),
      childUnder16: String(activity.childUnder16),
    });
  }

  async function addCity(event: FormEvent) {
    event.preventDefault();
    await save({ cityName }, false, "city");
    setCityName("");
  }

  async function addActivity(event: FormEvent) {
    event.preventDefault();
    await save(
      {
        activity: {
          cityId,
          name: activityName,
          description: activityDescription,
          adult: Number(adult || 0),
          childUnder12: Number(childUnder12 || 0),
          childUnder16: Number(childUnder16 || 0),
        },
      },
      false,
      "activity"
    );
    setActivityName("");
    setActivityDescription("");
    setAdult("");
    setChildUnder12("");
    setChildUnder16("");
  }

  function setCatalogValue(next: PersonalizedCatalog) {
    setCatalog(next);
  }

  async function saveLodging(event?: FormEvent) {
    event?.preventDefault();
    if (!catalog) return;
    await save({ accommodations: catalog.accommodations }, false, "lodging");
  }

  async function saveVehicles(event: FormEvent) {
    event.preventDefault();
    if (!catalog) return;
    await save(
      {
        vehicleTypes: catalog.vehicleTypes,
        vehicleDestinations: catalog.vehicleDestinations,
        vehicleRates: catalog.vehicleRates,
        vehicleTransferRates: catalog.vehicleTransferRates,
      },
      false,
      "vehicles"
    );
  }

  async function saveGuides(event: FormEvent) {
    event.preventDefault();
    if (!catalog) return;
    await save({ guides: catalog.guides }, false, "guides");
  }

  function updateLodging(
    id: string,
    updater: (item: CatalogAccommodation) => CatalogAccommodation
  ) {
    if (!catalog) return;
    setCatalogValue({
      ...catalog,
      accommodations: catalog.accommodations.map((item) =>
        item.id === id ? updater(item) : item
      ),
    });
  }

  async function uploadLodgingPhoto(
    accommodationId: string,
    file: File | null,
    priceId?: string,
    remove = false
  ) {
    if (!file && !remove) return;
    const body = new FormData();
    body.set("accommodationId", accommodationId);
    if (priceId) body.set("priceId", priceId);
    if (remove) body.set("remove", "1");
    if (file) body.set("file", file);
    await save(body, true, "photo");
  }

  function addLodgingPrice(id: string) {
    updateLodging(id, (item) => ({
      ...item,
      prices: [
        ...item.prices,
        { id: newCatalogId("tarif"), label: "Nouvelle catégorie", amount: 0 },
      ],
    }));
  }

  async function addLodgingType(event: FormEvent) {
    event.preventDefault();
    if (!catalog) return;
    const label = newLodgingLabel.trim();
    if (!label) return;
    await save(
      {
        accommodations: [
          ...catalog.accommodations,
          {
            id: newCatalogId("hebergement"),
            label,
            description: newLodgingDescription.trim(),
            prices: [],
          },
        ],
      },
      false,
      "lodging"
    );
    setNewLodgingLabel("");
    setNewLodgingDescription("");
  }

  async function removeLodgingType(id: string) {
    if (!catalog || catalog.accommodations.length < 2) return;
    if (!confirm("Supprimer ce type d’hébergement et ses catégories ?")) return;
    await save(
      {
        accommodations: catalog.accommodations.filter((item) => item.id !== id),
      },
      false,
      "lodging"
    );
  }

  function vehicleRate(typeId: string, destinationId: string) {
    return (
      catalog?.vehicleRates.find(
        (item) => item.typeId === typeId && item.destinationId === destinationId
      )?.pricePerDay ?? 0
    );
  }

  function setVehicleRate(typeId: string, destinationId: string, pricePerDay: number) {
    if (!catalog) return;
    const others = catalog.vehicleRates.filter(
      (item) => !(item.typeId === typeId && item.destinationId === destinationId)
    );
    setCatalogValue({
      ...catalog,
      vehicleRates: [...others, { typeId, destinationId, pricePerDay }],
    });
  }

  function transferRate(typeId: string, serviceId: TransferServiceId) {
    return (
      catalog?.vehicleTransferRates.find(
        (item) => item.typeId === typeId && item.serviceId === serviceId
      )?.amount ?? 0
    );
  }

  function setTransferRate(typeId: string, serviceId: TransferServiceId, amount: number) {
    if (!catalog) return;
    const others = catalog.vehicleTransferRates.filter(
      (item) => !(item.typeId === typeId && item.serviceId === serviceId)
    );
    setCatalogValue({
      ...catalog,
      vehicleTransferRates: [...others, { typeId, serviceId, amount }],
    });
  }

  function setGuideBand(id: string, minPeople: number, amount: number) {
    if (!catalog) return;
    setCatalogValue({
      ...catalog,
      guides: catalog.guides.map((row) =>
        row.id === id
          ? {
              ...row,
              prices: row.prices.map((price) =>
                price.minPeople === minPeople ? { ...price, amount } : price
              ),
            }
          : row
      ),
    });
  }

  if (!catalog) {
    return (
      <section className="mb-12">
        <p className="text-sm text-gray-500">Chargement du catalogue...</p>
      </section>
    );
  }

  const jumpLinks = [
    { href: "#admin-hebergement", label: "1. Hébergement" },
    { href: "#admin-vehicules", label: "2. Véhicules" },
    { href: "#admin-guide", label: "3. Guide" },
    { href: "#admin-villes", label: "4. Villes et activités" },
  ];

  return (
    <section>
      <h3 className="text-lg font-bold text-navy">Catalogue et tarifs</h3>
      <p className="mt-1 text-sm text-gray-500">
        Quatre blocs distincts. Enregistrez le bloc modifié avant de passer au
        suivant. Les changements apparaissent tout de suite sur le voyage
        personnalisé.
      </p>
      <nav className="mt-4 flex flex-wrap gap-2">
        {jumpLinks.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-navy hover:border-gold"
          >
            {link.label}
          </a>
        ))}
      </nav>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {message ? (
        <p
          role="status"
          className="sticky top-2 z-30 mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold uppercase tracking-[0.16em] text-white shadow"
        >
          <Check className="h-4 w-4" />
          Enregistré
        </p>
      ) : null}

      <AdminBlock
        id="admin-hebergement"
        step="1"
        title="Hébergement"
        hint="Un type = Studio, 2 pcs, 3 pcs, 4 pcs… Une catégorie = Standard, Prestige… Photo du type, puis photo de chaque catégorie. Le client les voit en choisissant."
      >
        <form onSubmit={(event) => void saveLodging(event)}>
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {catalog.accommodations.map((option) => (
              <div key={option.id} className="rounded-2xl border border-gray-100 p-4">
                {option.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={option.image}
                    alt={option.label}
                    className="mb-3 h-28 w-full rounded-xl object-cover"
                  />
                ) : null}
                <div className="flex items-start gap-2">
                  <input
                    value={option.label}
                    onChange={(e) =>
                      updateLodging(option.id, (item) => ({
                        ...item,
                        label: e.target.value,
                      }))
                    }
                    placeholder="Type, ex. 4 pcs"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-navy outline-none focus:border-gold"
                  />
                  {catalog.accommodations.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Supprimer ${option.label}`}
                      onClick={() => void removeLodgingType(option.id)}
                      className="mt-2 shrink-0 text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
                <textarea
                  value={option.description}
                  onChange={(e) =>
                    updateLodging(option.id, (item) => ({
                      ...item,
                      description: e.target.value,
                    }))
                  }
                  rows={2}
                  placeholder="Description visible par le client"
                  className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-600 outline-none focus:border-gold"
                />
                <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-gold">
                  <Upload className="h-3.5 w-3.5" />
                  {option.image ? "Remplacer la photo du type" : "Photo du type"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      e.target.value = "";
                      void uploadLodgingPhoto(option.id, file);
                    }}
                  />
                </label>
                {option.image ? (
                  <button
                    type="button"
                    onClick={() => void uploadLodgingPhoto(option.id, null, undefined, true)}
                    className="mt-1 text-xs font-semibold text-red-600"
                  >
                    Retirer la photo du type
                  </button>
                ) : null}
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Catégories et tarif par nuit
                </p>
                <div className="mt-2 space-y-3">
                  {option.prices.map((price) => (
                    <div key={price.id} className="rounded-xl border border-gray-100 p-2">
                      <div className="grid grid-cols-[1fr_7rem_auto] gap-2">
                        <input
                          value={price.label}
                          onChange={(e) =>
                            updateLodging(option.id, (item) => ({
                              ...item,
                              prices: item.prices.map((row) =>
                                row.id === price.id ? { ...row, label: e.target.value } : row
                              ),
                            }))
                          }
                          placeholder="Catégorie, ex. Standard"
                          className="rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-gold"
                        />
                        <input
                          type="number"
                          min={0}
                          value={price.amount}
                          onChange={(e) =>
                            updateLodging(option.id, (item) => ({
                              ...item,
                              prices: item.prices.map((row) =>
                                row.id === price.id
                                  ? { ...row, amount: Number(e.target.value || 0) }
                                  : row
                              ),
                            }))
                          }
                          className="rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-gold"
                        />
                        <button
                          type="button"
                          aria-label="Supprimer cette catégorie"
                          onClick={() =>
                            updateLodging(option.id, (item) => ({
                              ...item,
                              prices: item.prices.filter((row) => row.id !== price.id),
                            }))
                          }
                          className="text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {price.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={price.image}
                          alt={price.label}
                          className="mt-2 h-16 w-full rounded-lg object-cover"
                        />
                      ) : null}
                      <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-semibold text-gold">
                        <Upload className="h-3.5 w-3.5" />
                        {price.image ? "Remplacer la photo" : "Photo de la catégorie"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0] ?? null;
                            e.target.value = "";
                            void uploadLodgingPhoto(option.id, file, price.id);
                          }}
                        />
                      </label>
                      {price.image ? (
                        <button
                          type="button"
                          onClick={() =>
                            void uploadLodgingPhoto(option.id, null, price.id, true)
                          }
                          className="mt-1 text-xs font-semibold text-red-600"
                        >
                          Retirer la photo
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => addLodgingPrice(option.id)}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-gold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter une catégorie
                </button>
              </div>
            ))}
          </div>
          <SavedButton saved={savedKey === "lodging"} idle="Enregistrer l’hébergement" />
        </form>

        <form
          onSubmit={(event) => void addLodgingType(event)}
          className="mt-6 rounded-2xl border border-dashed border-gold/40 bg-gold/5 p-4"
        >
          <p className="text-sm font-semibold text-navy">Ajouter un type d’hébergement</p>
          <p className="mt-1 text-xs text-gray-500">
            Exemple : 4 pcs, villa, appartement… Puis ajoutez ses catégories et
            photos, et enregistrez.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <input
              required
              value={newLodgingLabel}
              onChange={(e) => setNewLodgingLabel(e.target.value)}
              placeholder="Nom, ex. 4 pcs"
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
            />
            <input
              value={newLodgingDescription}
              onChange={(e) => setNewLodgingDescription(e.target.value)}
              placeholder="Description (optionnel)"
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
            />
            <button type="submit" className="btn-gold px-4 py-2 text-xs">
              Ajouter le type
            </button>
          </div>
        </form>
      </AdminBlock>

      <AdminBlock
        id="admin-vehicules"
        step="2"
        title="Véhicules"
        hint="Tarif par ville d’activité (pas par jour de séjour). Pick-up et drop-off se facturent à part."
      >
        <form onSubmit={(event) => void saveVehicles(event)}>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                Types de véhicule
              </p>
              <div className="mt-2 space-y-2">
                {catalog.vehicleTypes.map((item) => (
                  <div key={item.id} className="flex gap-2">
                    <input
                      value={item.label}
                      onChange={(e) =>
                        setCatalogValue({
                          ...catalog,
                          vehicleTypes: catalog.vehicleTypes.map((row) =>
                            row.id === item.id ? { ...row, label: e.target.value } : row
                          ),
                        })
                      }
                      className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
                    />
                    <button
                      type="button"
                      aria-label={`Supprimer ${item.label}`}
                      onClick={() =>
                        setCatalogValue({
                          ...catalog,
                          vehicleTypes: catalog.vehicleTypes.filter((row) => row.id !== item.id),
                          vehicleRates: catalog.vehicleRates.filter(
                            (row) => row.typeId !== item.id
                          ),
                          vehicleTransferRates: catalog.vehicleTransferRates.filter(
                            (row) => row.typeId !== item.id
                          ),
                        })
                      }
                      className="text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setCatalogValue({
                    ...catalog,
                    vehicleTypes: [
                      ...catalog.vehicleTypes,
                      { id: newCatalogId("vehicule"), label: "Nouveau type" },
                    ],
                  })
                }
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-gold"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter un type
              </button>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                Destinations
              </p>
              <div className="mt-2 space-y-2">
                {catalog.vehicleDestinations.map((item) => (
                  <div key={item.id} className="flex gap-2">
                    <input
                      value={item.label}
                      onChange={(e) =>
                        setCatalogValue({
                          ...catalog,
                          vehicleDestinations: catalog.vehicleDestinations.map((row) =>
                            row.id === item.id ? { ...row, label: e.target.value } : row
                          ),
                        })
                      }
                      className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
                    />
                    <button
                      type="button"
                      aria-label={`Supprimer ${item.label}`}
                      onClick={() =>
                        setCatalogValue({
                          ...catalog,
                          vehicleDestinations: catalog.vehicleDestinations.filter(
                            (row) => row.id !== item.id
                          ),
                          vehicleRates: catalog.vehicleRates.filter(
                            (row) => row.destinationId !== item.id
                          ),
                        })
                      }
                      className="text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setCatalogValue({
                    ...catalog,
                    vehicleDestinations: [
                      ...catalog.vehicleDestinations,
                      { id: newCatalogId("dest"), label: "Nouvelle destination" },
                    ],
                  })
                }
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-gold"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter une destination
              </button>
            </div>
          </div>
          {catalog.vehicleTypes.length > 0 && catalog.vehicleDestinations.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-wide text-gray-400">
                    <th className="py-2 pr-3 font-semibold">Type / destination</th>
                    {catalog.vehicleDestinations.map((item) => (
                      <th key={item.id} className="px-2 py-2 font-semibold">
                        {item.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {catalog.vehicleTypes.map((type) => (
                    <tr key={type.id} className="border-t border-gray-100">
                      <td className="py-2 pr-3 font-medium text-navy">{type.label}</td>
                      {catalog.vehicleDestinations.map((destination) => (
                        <td key={destination.id} className="px-2 py-2">
                          <input
                            type="number"
                            min={0}
                            value={vehicleRate(type.id, destination.id)}
                            onChange={(e) =>
                              setVehicleRate(
                                type.id,
                                destination.id,
                                Number(e.target.value || 0)
                              )
                            }
                            className="w-28 rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-gold"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-gray-500">
                Prix par ville d’activité, en FCFA (ex. Accra 80 000 + Ada 110 000).
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-gray-500">
              Ajoutez au moins un type et une destination pour saisir les tarifs.
            </p>
          )}

        {catalog.vehicleTypes.length > 0 ? (
            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                Pick-up et drop-off
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Jour d’arrivée et jour de départ, aéroport ou gare.
              </p>
              <div className="mt-3 space-y-4">
                {catalog.vehicleTypes.map((type) => (
                  <div key={type.id} className="overflow-x-auto rounded-xl border border-gray-100 p-3">
                    <p className="font-medium text-navy">{type.label}</p>
                    <table className="mt-2 min-w-full text-left text-sm">
                      <thead>
                        <tr className="text-xs uppercase tracking-wide text-gray-400">
                          <th className="py-1 pr-3 font-semibold" />
                          <th className="px-2 py-1 font-semibold">Aéroport</th>
                          <th className="px-2 py-1 font-semibold">Gare</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(["pickup", "dropoff"] as const).map((kind) => (
                          <tr key={kind} className="border-t border-gray-100">
                            <td className="py-2 pr-3 font-medium text-navy">
                              {kind === "pickup" ? "Pick-up" : "Drop-off"}
                            </td>
                            {(["airport", "station"] as const).map((place) => {
                              const service = TRANSFER_SERVICES.find(
                                (item) => item.kind === kind && item.place === place
                              );
                              if (!service) return null;
                              return (
                                <td key={service.id} className="px-2 py-2">
                                  <input
                                    type="number"
                                    min={0}
                                    value={transferRate(type.id, service.id)}
                                    onChange={(e) =>
                                      setTransferRate(
                                        type.id,
                                        service.id,
                                        Number(e.target.value || 0)
                                      )
                                    }
                                    className="w-28 rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-gold"
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <SavedButton saved={savedKey === "vehicles"} idle="Enregistrer les véhicules" />
        </form>
      </AdminBlock>

      <AdminBlock
        id="admin-guide"
        step="3"
        title="Guide"
        hint="Sans guide : forfait selon le nombre de personnes. Planification : forfait 1 à 4 jours, ou 5 jours et plus. Avec guide : tarif par jour (1 à 2, ou 3 à 6 personnes). À partir de 7 personnes : 2 guides. Les frais d’entrée du guide restent à la charge du client."
      >
        <form onSubmit={(event) => void saveGuides(event)}>
          <div className="grid gap-3 lg:grid-cols-3">
            {catalog.guides.map((item) => {
              const bands =
                item.id === "planning"
                  ? [
                      { min: 1, label: "1 à 4 jours" },
                      { min: 5, label: "5 jours et plus" },
                    ]
                  : item.id === "with_guide"
                    ? [
                        { min: 1, label: "1 à 2 personnes" },
                        { min: 3, label: "3 à 6 personnes" },
                      ]
                    : [
                        { min: 1, label: "1 à 2 personnes" },
                        { min: 3, label: "3 personnes et plus" },
                      ];
              return (
              <div key={item.id} className="rounded-2xl border border-gray-100 p-4 text-sm">
                <p className="font-semibold text-navy">{item.label}</p>
                <p className="mt-1 text-xs text-gray-500">{item.description}</p>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">
                  {item.id === "with_guide"
                    ? "Tarif par jour"
                    : item.id === "none"
                      ? "Forfait organisation"
                      : "Forfait selon la durée"}
                </p>
                <div className="mt-2 grid gap-2">
                  {bands.map((band) => (
                    <label key={`${item.id}-${band.min}`} className="text-xs font-medium text-navy">
                      {band.label}
                      <input
                        type="number"
                        min={0}
                        value={
                          item.prices.find((price) => price.minPeople === band.min)?.amount ?? 0
                        }
                        onChange={(e) =>
                          setGuideBand(item.id, band.min, Number(e.target.value || 0))
                        }
                        className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
                      />
                    </label>
                  ))}
                </div>
              </div>
              );
            })}
          </div>
          <SavedButton saved={savedKey === "guides"} idle="Enregistrer le guide" />
        </form>
      </AdminBlock>

      <AdminBlock
        id="admin-villes"
        step="4"
        title="Villes et activités"
        hint="Les villes servent aussi de destinations véhicule. Ajoutez une ville, puis ses activités et tarifs."
      >
      <form
        onSubmit={(event) => void addCity(event)}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <input
          value={cityName}
          onChange={(e) => setCityName(e.target.value)}
          placeholder="Nouvelle ville, ex. Kumasi"
          className="flex-1 rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
        />
        <button type="submit" className="btn-gold px-4 py-2 text-xs">
          Ajouter la ville
        </button>
      </form>

      <form
        onSubmit={(event) => void addActivity(event)}
        className="mt-5 grid gap-3 rounded-2xl border border-gray-100 p-4 sm:grid-cols-2"
      >
        <label className="text-sm font-medium text-navy">
          Ville
          <select
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
          >
            {catalog.cities.map((city) => (
              <option key={city.id} value={city.id}>
                {city.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-navy">
          Activité
          <input
            required
            value={activityName}
            onChange={(e) => setActivityName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
          />
        </label>
        <label className="text-sm font-medium text-navy sm:col-span-2">
          Description
          <input
            value={activityDescription}
            onChange={(e) => setActivityDescription(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
          />
        </label>
        <label className="text-sm font-medium text-navy">
          Prix adulte
          <input
            required
            type="number"
            min={0}
            value={adult}
            onChange={(e) => setAdult(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
          />
        </label>
        <label className="text-sm font-medium text-navy">
          Prix -12 ans
          <input
            type="number"
            min={0}
            value={childUnder12}
            onChange={(e) => setChildUnder12(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
          />
        </label>
        <label className="text-sm font-medium text-navy">
          Prix -16 ans
          <input
            type="number"
            min={0}
            value={childUnder16}
            onChange={(e) => setChildUnder16(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
          />
        </label>
        <button type="submit" className="btn-gold sm:col-span-2 w-fit px-4 py-2 text-xs">
          Ajouter l’activité
        </button>
      </form>

      <div className="mt-6 space-y-4">
        {catalog.cities.map((city) => (
          <article key={city.id} className="rounded-2xl border border-gray-100 p-4">
            {editingCityId === city.id ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={editingCityName}
                  onChange={(e) => setEditingCityName(e.target.value)}
                  className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
                />
                <button
                  type="button"
                  onClick={() =>
                    void save({
                      updateCity: { id: city.id, name: editingCityName },
                    })
                  }
                  className="btn-gold px-4 py-2 text-xs"
                >
                  Enregistrer
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCityId("")}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-semibold"
                >
                  Annuler
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-navy">{city.name}</h3>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCityId(city.id);
                      setEditingCityName(city.name);
                      setEditingActivityId("");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-gold"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Modifier la ville
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Supprimer ${city.name} et toutes ses activités ?`)) {
                        void save({ deleteCityId: city.id });
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Supprimer
                  </button>
                </div>
              </div>
            )}
            <ul className="mt-3 space-y-3">
              {city.activities.map((activity) => (
                <li key={activity.id} className="text-sm">
                  {editingActivityId === activity.id ? (
                    <ActivityEditForm
                      form={editForm}
                      setForm={setEditForm}
                      onCancel={() => setEditingActivityId("")}
                      onSave={() =>
                        void save({
                          activity: {
                            id: activity.id,
                            name: editForm.name,
                            description: editForm.description,
                            adult: Number(editForm.adult || 0),
                            childUnder12: Number(editForm.childUnder12 || 0),
                            childUnder16: Number(editForm.childUnder16 || 0),
                          },
                        })
                      }
                    />
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-navy">{activity.name}</p>
                        {activity.description ? (
                          <p className="mt-0.5 text-xs text-gray-500">
                            {activity.description}
                          </p>
                        ) : null}
                        <p className="mt-1 text-xs text-gray-500">
                          Adulte {formatPrice(activity.adult)} · -12 ans{" "}
                          {formatPrice(activity.childUnder12)} · -16 ans{" "}
                          {formatPrice(activity.childUnder16)}
                        </p>
                      </div>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => startEditActivity(activity)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-gold"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => void save({ deleteActivityId: activity.id })}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Supprimer
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      </AdminBlock>
    </section>
  );
}
