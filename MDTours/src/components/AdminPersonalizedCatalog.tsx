"use client";

import { FormEvent, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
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

  async function load() {
    const response = await fetch("/api/personalized-catalog");
    const data = (await response.json()) as { catalog?: PersonalizedCatalog };
    setCatalog(data.catalog ?? null);
    if (data.catalog?.cities[0] && !cityId) setCityId(data.catalog.cities[0].id);
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(payload: Record<string, unknown>) {
    setError("");
    setMessage("");
    const response = await fetch("/api/personalized-catalog", {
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
    setMessage("Catalogue mis à jour.");
    setEditingActivityId("");
    setEditingCityId("");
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
    await save({ cityName });
    setCityName("");
  }

  async function addActivity(event: FormEvent) {
    event.preventDefault();
    await save({
      activity: {
        cityId,
        name: activityName,
        description: activityDescription,
        adult: Number(adult || 0),
        childUnder12: Number(childUnder12 || 0),
        childUnder16: Number(childUnder16 || 0),
      },
    });
    setActivityName("");
    setActivityDescription("");
    setAdult("");
    setChildUnder12("");
    setChildUnder16("");
  }

  function setCatalogValue(next: PersonalizedCatalog) {
    setCatalog(next);
  }

  async function savePrices(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!catalog) return;
    await save({
      accommodations: catalog.accommodations,
      vehicleTypes: catalog.vehicleTypes,
      vehicleDestinations: catalog.vehicleDestinations,
      vehicleRates: catalog.vehicleRates,
      vehicleTransferRates: catalog.vehicleTransferRates,
      guides: catalog.guides,
    });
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

  function addLodgingPrice(id: string) {
    updateLodging(id, (item) => ({
      ...item,
      prices: [
        ...item.prices,
        { id: newCatalogId("tarif"), label: "Nouveau tarif", amount: 0 },
      ],
    }));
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

  return (
    <section>
      <h3 className="text-lg font-bold text-navy">Tarifs du voyage personnalisé</h3>
      <p className="mt-1 text-sm text-gray-500">
        Modifiez les villes, les activités et les tarifs. Les changements
        apparaissent tout de suite sur le voyage personnalisé.
      </p>

      <form
        onSubmit={(event) => void savePrices(event)}
        className="mt-5 space-y-8 rounded-2xl bg-white p-5 shadow-card"
      >
        <div>
          <h3 className="font-semibold text-navy">Hébergement</h3>
          <p className="mt-1 text-sm text-gray-500">
            Trois types fixes. Ajoutez sous chacun les tarifs qui apparaîtront
            dans le menu déroulant.
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {catalog.accommodations.map((option) => (
              <div key={option.id} className="rounded-2xl border border-gray-100 p-4">
                <p className="font-semibold text-navy">{option.label}</p>
                <p className="mt-1 text-xs text-gray-500">{option.description}</p>
                <div className="mt-3 space-y-2">
                  {option.prices.map((price) => (
                    <div key={price.id} className="grid grid-cols-[1fr_7rem_auto] gap-2">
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
                        placeholder="Libellé, ex. Accra centre"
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
                        aria-label="Supprimer ce tarif"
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
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => addLodgingPrice(option.id)}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-gold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter un tarif
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-navy">Véhicules</h3>
          <p className="mt-1 text-sm text-gray-500">
            Tarif par ville d’activité (pas par jour de séjour). Pick-up et
            drop-off se facturent à part.
          </p>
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
        </div>

        <div>
          <h3 className="font-semibold text-navy">Guide</h3>
          <p className="mt-1 text-sm text-gray-500">
            1 à 2 personnes : un tarif. 3 personnes et plus : un autre tarif.
          </p>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {catalog.guides.map((item) => (
              <div key={item.id} className="rounded-2xl border border-gray-100 p-4 text-sm">
                <p className="font-semibold text-navy">{item.label}</p>
                <p className="mt-1 text-xs text-gray-500">{item.description}</p>
                {item.id === "none" ? (
                  <p className="mt-3 text-xs text-gray-400">Aucun frais.</p>
                ) : (
                  <div className="mt-3 grid gap-2">
                    <label className="text-xs font-medium text-navy">
                      1 à 2 personnes
                      <input
                        type="number"
                        min={0}
                        value={
                          item.prices.find((price) => price.minPeople === 1)?.amount ?? 0
                        }
                        onChange={(e) =>
                          setGuideBand(item.id, 1, Number(e.target.value || 0))
                        }
                        className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
                      />
                    </label>
                    <label className="text-xs font-medium text-navy">
                      3 personnes et plus
                      <input
                        type="number"
                        min={0}
                        value={
                          item.prices.find((price) => price.minPeople === 3)?.amount ?? 0
                        }
                        onChange={(e) =>
                          setGuideBand(item.id, 3, Number(e.target.value || 0))
                        }
                        className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gold"
                      />
                    </label>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <button type="submit" className="btn-gold px-4 py-2 text-xs">
          Enregistrer les tarifs
        </button>
      </form>

      <form
        onSubmit={(event) => void addCity(event)}
        className="mt-5 flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-card sm:flex-row"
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
        className="mt-5 grid gap-3 rounded-2xl bg-white p-5 shadow-card sm:grid-cols-2"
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

      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {message && <p className="mt-3 text-sm text-green-700">{message}</p>}

      <div className="mt-6 space-y-4">
        {catalog.cities.map((city) => (
          <article key={city.id} className="rounded-2xl bg-white p-5 shadow-card">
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
    </section>
  );
}
