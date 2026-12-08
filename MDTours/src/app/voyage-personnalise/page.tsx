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
        compact
        kicker="Voyage personnalisé"
        title="Composez votre séjour"
        subtitle="Le tarif s’affiche au fur et à mesure. Un conseiller confirme sous 24 h."
      />
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <CustomTripBuilder initialCatalog={catalog} />
      </section>
    </main>
  );
}
