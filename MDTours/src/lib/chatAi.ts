import { agencyContact, formatPrice } from "@/data/home";
import type { ChatAnswer, ChatTurn } from "@/lib/chatAnswers";
import type { Destination } from "@/lib/types";

export const CHAT_FALLBACK: ChatAnswer = {
  offerWhatsApp: true,
  reply:
    "Je n’ai pas pu vérifier ça avec certitude. Un conseiller MD Tours peut vous répondre sur WhatsApp, via l’icône en haut du site.",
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
  const q = reply
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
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
  ].some((needle) => q.includes(needle));
}

export async function answerWithAi(
  question: string,
  trips: Destination[],
  history: ChatTurn[] = []
): Promise<ChatAnswer> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return CHAT_FALLBACK;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  const turns = sanitizeTurns(history);

  try {
    const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
      {
        role: "system",
        content: [
          "Tu es l’assistant du site MD Tours (voyagezmdtours.com).",
          "Tu parles comme une personne de l’agence : français simple, chaleureux, naturel, sans jargon, sans formules de robot.",
          "Tu tutoies ou vouvoies selon le visiteur ; par défaut, vouvoie poliment.",
          "Réponds en 1 à 6 phrases. Pas de listes interminables sauf si on te demande clairement tous les voyages.",
          "Tu n’inventes jamais un voyage, un prix, une date, un visa ou un nombre de places. Utilise uniquement le catalogue fourni.",
          "Si une info n’est pas dans le catalogue, dis-le simplement et oriente vers la page du voyage ou un conseiller — sans paniquer, sans répéter « je n’ai pas cette information avec certitude ».",
          "Tu ne prends pas de paiement, tu ne donnes pas d’instructions Wave / Orange Money / virement, tu ne confirmes jamais une réservation.",
          "L’inscription se fait sur le site. Le WhatsApp officiel est l’icône en haut de page, pas un numéro inventé.",
          `Téléphone / WhatsApp : ${agencyContact.phone}. Email : ${agencyContact.email}.`,
          "N’offre WhatsApp que si le visiteur a vraiment besoin d’un humain (dossier perso, devis hors catalogue, cas flou). Sinon offerWhatsApp=false et unsure=false.",
          "Ne commence pas par « En tant qu’IA » ni par un rappel des règles.",
          'Réponds UNIQUEMENT en JSON : {"reply":"...","offerWhatsApp":false,"unsure":false}.',
        ].join(" "),
      },
      {
        role: "system",
        content: `Catalogue actuel des séjours :\n${tripCatalog(trips)}`,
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
        temperature: 0.5,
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
