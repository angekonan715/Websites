import { agencyContact, formatPrice } from "@/data/home";
import type { Destination } from "@/lib/types";

export type ChatAnswer = {
  reply: string;
  offerWhatsApp: boolean;
  showMenu?: boolean;
  needsAi?: boolean;
};

export type ChatTurn = {
  from: "bot" | "user";
  text: string;
};

export function whatsappChatUrl(question?: string) {
  const digits = agencyContact.whatsapp.replace(/\D/g, "");
  const body = question?.trim()
    ? `Bonjour MD Tours, j’ai une question depuis le site : ${question.trim()}`
    : "Bonjour MD Tours, je vous contacte depuis le chat du site.";
  return `https://wa.me/${digits}?text=${encodeURIComponent(body)}`;
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function hasAny(haystack: string, needles: string[]) {
  return needles.some((needle) => haystack.includes(needle));
}

function compact(question: string) {
  return normalize(question)
    .replace(/[?!.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isMenuRequest(question: string) {
  const q = compact(question);
  return (
    q === "menu" ||
    q === "le menu" ||
    q === "accueil" ||
    q === "retour" ||
    q === "menu principal" ||
    q.includes("retour au menu") ||
    q.includes("revenir au menu")
  );
}

function isExactCatalogRequest(question: string) {
  const q = compact(question);
  return [
    "nos voyages",
    "voyage",
    "voyages",
    "prix",
    "prix et dates",
    "tarif",
    "tarifs",
    "dates",
  ].includes(q);
}

function isExactDocumentsRequest(question: string) {
  const q = compact(question);
  return q === "documents" || q === "document";
}

function isExplicitHumanRequest(question: string) {
  const q = compact(question);
  return hasAny(q, [
    "conseiller",
    "whatsapp",
    "parler a un",
    "vous contacter",
    "votre telephone",
    "votre numero",
    "appeler",
  ]);
}

function tripLine(trip: Destination) {
  const places =
    typeof trip.availablePlaces === "number"
      ? trip.availablePlaces > 0
        ? `${trip.availablePlaces} place${trip.availablePlaces > 1 ? "s" : ""}`
        : "complet"
      : trip.duration;
  return `• ${trip.title} (${trip.country}) — ${formatPrice(trip.price)} FCFA, ${trip.duration}, ${places}`;
}

function tripsAnswer(trips: Destination[]): ChatAnswer {
  if (!trips.length) {
    return {
      offerWhatsApp: true,
      reply:
        "Aucun séjour n’est publié pour le moment. Un conseiller peut vous renseigner sur WhatsApp, via l’icône en haut du site.",
    };
  }
  return {
    offerWhatsApp: false,
    reply: [
      "Voici nos séjours du moment :",
      "",
      ...trips.map(tripLine),
      "",
      "Pour le détail et l’inscription, ouvrez la page du voyage sur le site.",
    ].join("\n"),
  };
}

export function answerChat(question: string, trips: Destination[]): ChatAnswer {
  const q = normalize(question);

  if (isMenuRequest(question)) {
    return {
      offerWhatsApp: false,
      showMenu: true,
      reply: "Bien sûr. Que souhaitez-vous voir ?",
    };
  }

  if (
    hasAny(q, [
      "carte bancaire",
      "numero de carte",
      "numéro de carte",
      "cvv",
      "mot de passe",
      "password",
      "code secret",
    ])
  ) {
    return {
      offerWhatsApp: false,
      reply: [
        "Pour votre sécurité, n’écrivez jamais de mot de passe ni de numéro de carte ici.",
        "MD Tours ne demande un paiement que par le WhatsApp ou le téléphone indiqués en haut du site.",
      ].join("\n"),
    };
  }

  if (hasAny(q, ["paiement", "payer", "virement", "orange money", "wave", "depot", "dépôt"])) {
    return {
      offerWhatsApp: false,
      reply: [
        "Je ne peux pas encaisser dans ce chat, c’est volontaire : ça protège vos informations.",
        "Inscrivez-vous sur la page du voyage. Ensuite, un conseiller MD Tours vous indique le paiement par WhatsApp ou téléphone.",
      ].join("\n"),
    };
  }

  if (hasAny(q, ["je suis inscrit", "ma reservation", "ma réservation", "confirme ma", "confirmer ma"])) {
    return {
      offerWhatsApp: false,
      reply: [
        "Je ne peux pas valider un dossier depuis le chat.",
        "Connectez-vous à « Mes réservations » pour suivre votre inscription, ou écrivez-nous via l’icône WhatsApp en haut du site.",
      ].join("\n"),
    };
  }

  if (isExplicitHumanRequest(question)) {
    return {
      offerWhatsApp: true,
      reply: [
        "Avec plaisir. Un conseiller MD Tours vous répond sur WhatsApp ou par téléphone.",
        `WhatsApp / tél. : ${agencyContact.phone}`,
        `Email : ${agencyContact.email}`,
      ].join("\n"),
    };
  }

  if (isExactDocumentsRequest(question)) {
    const fromTrips = trips
      .map((trip) => trip.description ?? "")
      .join(" ")
      .toLowerCase();
    const needsPassport = /passport|passeport/.test(fromTrips);
    const needsYellow = /fievre jaune|fièvre jaune|vaccination jaune/.test(fromTrips);
    return {
      offerWhatsApp: false,
      reply: [
        "Les documents dépendent du séjour. En général :",
        needsPassport ? "• Passeport (ou pièce d’identité selon le voyage)" : "• Une pièce d’identité valide",
        needsYellow ? "• Carnet de vaccination (souvent fièvre jaune)" : "• Vérifiez le carnet de vaccination sur la fiche du voyage",
        "",
        "Le détail figure sur chaque page voyage. Un conseiller confirme avant le départ.",
      ].join("\n"),
    };
  }

  if (isExactCatalogRequest(question)) {
    return tripsAnswer(trips);
  }

  return {
    needsAi: true,
    offerWhatsApp: false,
    reply: "",
  };
}
