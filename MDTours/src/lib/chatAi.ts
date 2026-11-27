import { agencyContact, formatPrice } from "@/data/home";
import type { ChatAnswer, ChatTurn } from "@/lib/chatAnswers";
import type { Campaign, Destination, HistoryTrip } from "@/lib/types";

export const CHAT_FALLBACK: ChatAnswer = {
  offerWhatsApp: true,
  reply:
    "Je n’ai pas pu vérifier ça avec certitude. Un conseiller MD Tours peut vous répondre sur WhatsApp, via l’icône en haut du site.",
};

export type ChatPublicContent = {
  trips: Destination[];
  past: HistoryTrip[];
  campaigns: Campaign[];
};

export function chatAiEnabled() {
  if (process.env.CHAT_AI === "0") return false;
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function detectFocus(text: string, trips: Destination[], past: HistoryTrip[]) {
  const hay = normalize(text);
  const found = new Set<string>();
  const aliases: [string, string][] = [
    ["ghana", "GHANA"],
    ["accra", "GHANA"],
    ["cape coast", "GHANA"],
    ["cape-coast", "GHANA"],
    ["mole", "GHANA"],
    ["senegal", "SENEGAL"],
    ["dakar", "SENEGAL"],
    ["teranga", "SENEGAL"],
  ];
  for (const [needle, label] of aliases) {
    if (hay.includes(needle)) found.add(label);
  }
  for (const trip of trips) {
    if (trip.country && hay.includes(normalize(trip.country))) found.add(trip.country);
    if (trip.location && hay.includes(normalize(trip.location))) {
      found.add(trip.country || trip.location);
    }
    if (trip.title && hay.includes(normalize(trip.title))) {
      found.add(trip.country || trip.title);
    }
  }
  for (const item of past) {
    if (item.location && hay.includes(normalize(item.location))) found.add(item.location);
    if (item.title && hay.includes(normalize(item.title))) {
      found.add(item.location || item.title);
    }
  }
  return [...found];
}

function matchesFocus(value: string, focus: string[]) {
  if (!focus.length) return true;
  const hay = normalize(value);
  return focus.some((item) => hay.includes(normalize(item)));
}

function selectPublicTrips(trips: Destination[], focus: string[]) {
  if (!focus.length) return trips;
  const matched = trips.filter((trip) =>
    matchesFocus([trip.country, trip.title, trip.location, trip.description].filter(Boolean).join(" "), focus)
  );
  return matched.length ? matched : [];
}

function selectPast(past: HistoryTrip[], focus: string[]) {
  if (!focus.length) return past;
  const matched = past.filter((item) =>
    matchesFocus([item.title, item.location, item.description].join(" "), focus)
  );
  return matched.length ? matched : [];
}

function upcomingCatalog(trips: Destination[]) {
  if (!trips.length) return "Aucun séjour ouvert correspondant à cette demande.";
  return trips
    .map((trip) => {
      const places =
        typeof trip.availablePlaces === "number"
          ? trip.availablePlaces > 0
            ? `${trip.availablePlaces} place(s)`
            : "complet"
          : "";
      const blurb = (trip.description ?? "").replace(/\s+/g, " ").trim().slice(0, 220);
      return [
        `• ${trip.title} (${trip.country})`,
        `${formatPrice(trip.price)} FCFA`,
        trip.duration,
        places,
        trip.location,
        blurb,
      ]
        .filter(Boolean)
        .join(" — ");
    })
    .join("\n");
}

function pastCatalog(past: HistoryTrip[]) {
  if (!past.length) return "Aucun séjour passé correspondant dans l’historique public.";
  return past
    .slice(0, 12)
    .map((item) => {
      const blurb = (item.description ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
      return [`• ${item.title}`, item.location, item.date, blurb].filter(Boolean).join(" — ");
    })
    .join("\n");
}

function parseAiContent(content: string): ChatAnswer {
  const trimmed = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    const data = JSON.parse(trimmed) as {
      reply?: string;
      offerWhatsApp?: boolean;
      unsure?: boolean;
    };
    const reply = String(data.reply ?? "").trim();
    if (!reply) return CHAT_FALLBACK;
    return {
      reply: reply.slice(0, 1200),
      offerWhatsApp: Boolean(data.offerWhatsApp) || Boolean(data.unsure),
    };
  } catch {
    if (trimmed && !trimmed.startsWith("{")) {
      return { reply: trimmed.slice(0, 1200), offerWhatsApp: false };
    }
    return CHAT_FALLBACK;
  }
}

function sanitizeTurns(history: ChatTurn[] | undefined): ChatTurn[] {
  if (!Array.isArray(history)) return [];
  return history
    .filter((item) => item && (item.from === "bot" || item.from === "user") && item.text)
    .slice(-10)
    .map((item) => ({
      from: item.from,
      text: String(item.text).trim().slice(0, 500),
    }))
    .filter((item) => item.text);
}

function looksUnsafe(reply: string) {
  const q = normalize(reply);
  return [
    "orange money",
    "wave",
    "numero de carte",
    "cvv",
    "mot de passe",
    "envoyez l'argent",
    "envoyez de l'argent",
    "votre reservation est confirmee",
    "vous etes inscrit",
    "email du client",
    "dossier de",
  ].some((needle) => q.includes(needle));
}

export async function answerWithAi(
  question: string,
  content: ChatPublicContent,
  history: ChatTurn[] = []
): Promise<ChatAnswer> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return CHAT_FALLBACK;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  const turns = sanitizeTurns(history);
  const recentUser = turns
    .filter((item) => item.from === "user")
    .slice(-3)
    .map((item) => item.text)
    .join(" ");
  const focus = detectFocus(`${recentUser} ${question}`, content.trips, content.past);
  const upcoming = selectPublicTrips(content.trips, focus);
  const past = selectPast(content.past, focus);
  const campaignLines = content.campaigns
    .filter((item) => item.active && item.message)
    .map((item) => item.message.trim())
    .slice(0, 5);

  try {
    const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
      {
        role: "system",
        content: [
          "Tu es un conseiller commercial MD Tours (voyagezmdtours.com) : serviable, précis, jamais trop bavard.",
          "Réponds uniquement à la question posée, avec les informations publiques du catalogue.",
          "Si le visiteur demande le Ghana, tu parles du Ghana seulement. Idem pour tout pays, ville ou séjour nommé.",
          "Après avoir répondu, tu peux proposer UNE autre option du même pays (autre date, autre durée) comme un bon commercial. Jamais un autre pays, sauf si le visiteur dit qu’il veut voir ailleurs.",
          "Tu peux parler des séjours passés, en cours et à venir s’ils sont dans le catalogue public.",
          "Interdit : dossiers clients, réservations, emails, téléphones de voyageurs, notes internes, contenus non publiés, mots de passe, prix inventés.",
          "N’invente rien. Si ce n’est pas dans le catalogue, dis-le simplement et invite à la page du voyage ou à un conseiller.",
          "Pas de paiement dans le chat, pas d’instructions Wave / Orange Money, pas de confirmation de réservation.",
          `Téléphone / WhatsApp public : ${agencyContact.phone}. Email public : ${agencyContact.email}.`,
          "WhatsApp seulement si un humain est vraiment nécessaire. Sinon offerWhatsApp=false et unsure=false.",
          "Français naturel, vouvoiement, 1 à 6 phrases. Pas de « en tant qu’IA ».",
          'Réponds UNIQUEMENT en JSON : {"reply":"...","offerWhatsApp":false,"unsure":false}.',
        ].join(" "),
      },
      {
        role: "system",
        content: [
          focus.length
            ? `Le visiteur parle de : ${focus.join(", ")}. Ne sors pas de ce cadre.`
            : "Le visiteur n’a pas nommé de pays. Tu peux présenter l’offre, puis demander ce qui l’intéresse.",
          "",
          "Séjours ouverts (présent / avenir) :",
          upcomingCatalog(upcoming),
          "",
          "Séjours passés (historique public) :",
          pastCatalog(past),
          campaignLines.length ? `\nAnnonces publiques :\n${campaignLines.map((line) => `• ${line}`).join("\n")}` : "",
        ].join("\n"),
      },
    ];

    const prior =
      turns.at(-1)?.from === "user" && turns.at(-1)?.text === question
        ? turns.slice(0, -1)
        : turns;
    for (const turn of prior) {
      messages.push({
        role: turn.from === "user" ? "user" : "assistant",
        content: turn.text,
      });
    }

    messages.push({ role: "user", content: question });

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.OPENAI_CHAT_MODEL?.trim() || "gpt-4o-mini",
        temperature: 0.45,
        max_tokens: 420,
        response_format: { type: "json_object" },
        messages,
      }),
    });

    if (!response.ok) {
      console.warn(`[chatAi] OpenAI HTTP ${response.status}`);
      return CHAT_FALLBACK;
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const answer = parseAiContent(payload.choices?.[0]?.message?.content ?? "");
    if (looksUnsafe(answer.reply)) {
      return {
        offerWhatsApp: false,
        reply: [
          "Je ne peux pas encaisser dans ce chat, c’est volontaire : ça protège vos informations.",
          "Inscrivez-vous sur la page du voyage. Ensuite, un conseiller MD Tours vous indique le paiement par WhatsApp ou téléphone.",
        ].join("\n"),
      };
    }
    return answer;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.warn(`[chatAi] ${detail}`);
    return CHAT_FALLBACK;
  } finally {
    clearTimeout(timer);
  }
}
