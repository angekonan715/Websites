import { agencyContact, formatPrice } from "@/data/home";
import type { ChatAnswer } from "@/lib/chatAnswers";
import type { Destination } from "@/lib/types";

export const CHAT_FALLBACK: ChatAnswer = {
  offerWhatsApp: true,
  reply: [
    "Je n’ai pas cette information avec certitude.",
    "Un conseiller MD Tours peut vous répondre sur WhatsApp.",
  ].join("\n"),
};

export function chatAiEnabled() {
  if (process.env.CHAT_AI === "0") return false;
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

function tripCatalog(trips: Destination[]) {
  if (!trips.length) return "Aucun voyage n’est publié pour le moment.";
  return trips
    .map((trip) => {
      const places =
        typeof trip.availablePlaces === "number"
          ? trip.availablePlaces > 0
            ? `${trip.availablePlaces} place(s)`
            : "complet"
          : "";
      const blurb = (trip.description ?? "").replace(/\s+/g, " ").trim().slice(0, 180);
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
    if (trimmed) {
      return { reply: trimmed.slice(0, 1200), offerWhatsApp: true };
    }
    return CHAT_FALLBACK;
  }
}

export async function answerWithAi(
  question: string,
  trips: Destination[]
): Promise<ChatAnswer> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return CHAT_FALLBACK;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.OPENAI_CHAT_MODEL?.trim() || "gpt-4o-mini",
        temperature: 0.2,
        max_tokens: 350,
        messages: [
          {
            role: "system",
            content: [
              "Tu es l’assistant du site MD Tours (voyagezmdtours.com), agence de voyages en Afrique de l’Ouest.",
              "Réponds uniquement en français, en 2 à 8 phrases maximum, ton chaleureux et factuel.",
              "Tu n’inventes jamais un voyage, un prix, une date, un visa ou une place disponible.",
              "Tu t’appuies uniquement sur la liste de voyages fournie. Si ce n’est pas dedans, dis-le.",
              "Tu ne prends pas de paiement, tu ne donnes pas d’instructions Wave / Orange Money / virement, tu ne confirmes jamais une réservation.",
              "La réservation se fait sur le site. Un conseiller humain répond sur WhatsApp ou le téléphone de l’en-tête.",
              `Téléphone / WhatsApp officiel : ${agencyContact.phone}. Email : ${agencyContact.email}.`,
              'Réponds UNIQUEMENT en JSON : {"reply":"...","offerWhatsApp":true|false,"unsure":true|false}.',
              "offerWhatsApp ou unsure = true si tu n’es pas certain, ou si un humain doit continuer.",
            ].join(" "),
          },
          {
            role: "user",
            content: `Voyages actuellement publiés :\n${tripCatalog(trips)}\n\nQuestion du visiteur :\n${question}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      console.warn(`[chatAi] OpenAI HTTP ${response.status}`);
      return CHAT_FALLBACK;
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content ?? "";
    return parseAiContent(content);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.warn(`[chatAi] ${detail}`);
    return CHAT_FALLBACK;
  } finally {
    clearTimeout(timer);
  }
}
