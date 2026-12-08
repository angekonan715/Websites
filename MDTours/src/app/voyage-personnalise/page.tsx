import Header from "@/components/Header";
import PageHero from "@/components/PageHero";
import CustomTripBuilder from "@/components/CustomTripBuilder";
import { emptyPersonalizedCatalog } from "@/lib/personalizedCatalog";
import { getPersonalizedCatalog } from "@/lib/store";

export default async function CustomTripPage() {
  let catalog = emptyPersonalizedCatalog();
  try {
    catalog = await getPersonalizedCatalog();
  } catch {
    catalog = emptyPersonalizedCatalog();
  }

  return (
    <main className="min-h-screen bg-white">
      <Header variant="solid" />
      <PageHero
        kicker="Voyage personnalisé"
        title="Composez votre séjour"
        subtitle="Voyageurs, dates, hébergement, véhicule, guide et activités : le tarif se calcule au fur et à mesure."
      />
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <CustomTripBuilder initialCatalog={catalog} />
      </section>
    </main>
  );
}
