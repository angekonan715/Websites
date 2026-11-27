import { NextResponse } from "next/server";
import { answerChat, type ChatTurn } from "@/lib/chatAnswers";
import { answerWithAi, chatAiEnabled } from "@/lib/chatAi";
import { getCampaigns, getDestinations, getHistoryTrips } from "@/lib/store";

export const runtime = "nodejs";

function readHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const row = item as { from?: string; text?: string };
      const from = row.from === "bot" ? "bot" : row.from === "user" ? "user" : null;
      const text = String(row.text ?? "").trim();
      if (!from || !text) return null;
      return { from, text: text.slice(0, 500) };
    })
    .filter((item): item is ChatTurn => Boolean(item))
    .slice(-10);
}

export async function POST(request: Request) {
  let message = "";
  let history: ChatTurn[] = [];
  try {
    const body = (await request.json()) as { message?: string; history?: unknown };
    message = String(body.message ?? "").trim();
    history = readHistory(body.history);
  } catch {
    return NextResponse.json({ error: "Message invalide." }, { status: 400 });
  }

  if (!message || message.length > 500) {
    return NextResponse.json(
      { error: "Écrivez une question (500 caractères maximum)." },
      { status: 400 }
    );
  }

  const trips = await getDestinations();
  const answer = answerChat(message, trips);
  if (!answer.needsAi || !chatAiEnabled()) {
    const { needsAi: _needsAi, ...publicAnswer } = answer;
    return NextResponse.json(publicAnswer);
  }

  const [past, campaigns] = await Promise.all([getHistoryTrips(), getCampaigns()]);
  const ai = await answerWithAi(message, { trips, past, campaigns }, history);
  return NextResponse.json(ai);
}
