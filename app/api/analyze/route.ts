import { NextResponse } from "next/server";
import { analyzeChat, AnalysisError } from "@/lib/codex";
import type { ChatMessage } from "@/lib/csvParse";

const MAX_MESSAGES = 5000;

function isChatMessage(v: unknown): v is ChatMessage {
  if (typeof v !== "object" || v === null) return false;
  const m = v as Record<string, unknown>;
  return typeof m.user === "string" && typeof m.message === "string" && typeof m.date === "string";
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 JSON 요청입니다." }, { status: 400 });
  }

  const messages = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(messages) || messages.length === 0 || !messages.every(isChatMessage)) {
    return NextResponse.json(
      { error: "messages 배열이 필요합니다. 형식: [{ date, user, message }]" },
      { status: 400 },
    );
  }
  if (messages.length > MAX_MESSAGES) {
    return NextResponse.json(
      { error: `메시지는 최대 ${MAX_MESSAGES}개까지 분석할 수 있습니다. "최근 N개" 옵션을 줄여주세요.` },
      { status: 400 },
    );
  }

  try {
    const analysis = await analyzeChat(messages);
    return NextResponse.json({ analysis });
  } catch (err) {
    if (err instanceof AnalysisError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return NextResponse.json({ error: "알 수 없는 오류가 발생했습니다." }, { status: 500 });
  }
}
