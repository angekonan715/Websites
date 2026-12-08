import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isImageFile } from "@/lib/media";
import { getPersonalizedCatalog, savePersonalizedCatalog, savePublicFile } from "@/lib/store";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Accès administrateur requis." }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const accommodationId = String(formData.get("accommodationId") ?? "").trim();
    const priceId = String(formData.get("priceId") ?? "").trim();
    const remove = String(formData.get("remove") ?? "") === "1";
    const file = formData.get("file");

    const catalog = await getPersonalizedCatalog();
    const lodging = catalog.accommodations.find((item) => item.id === accommodationId);
    if (!lodging) {
      return NextResponse.json({ error: "Type d’hébergement introuvable." }, { status: 404 });
    }

    let image = "";
    if (!remove) {
      if (!isImageFile(file)) {
        return NextResponse.json(
          { error: "Envoyez une photo JPG, PNG ou WEBP." },
          { status: 400 }
        );
      }
      const basename = priceId
        ? `hebergement-${accommodationId}-${priceId}-${Date.now()}`
        : `hebergement-${accommodationId}-${Date.now()}`;
      image = await savePublicFile(file, "images", basename);
    }

    if (priceId) {
      const price = lodging.prices.find((item) => item.id === priceId);
      if (!price) {
        return NextResponse.json({ error: "Catégorie introuvable." }, { status: 404 });
      }
      price.image = image || undefined;
    } else {
      lodging.image = image || undefined;
    }

    await savePersonalizedCatalog(catalog);
    return NextResponse.json({ catalog });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Enregistrement de la photo impossible.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
