import Papa from "papaparse";

export type ChatMessage = {
  date: string;
  user: string;
  message: string;
};

export type ChatStats = {
  total: number;
  firstDate: string;
  lastDate: string;
  topUsers: { user: string; count: number }[];
};

export type ParseResult = {
  messages: ChatMessage[];
  stats: ChatStats;
  filteredCount: number;
};

// 헤더 이름 후보 (소문자 비교)
const COLUMN_ALIASES: Record<keyof ChatMessage, string[]> = {
  date: ["date", "datetime", "time", "timestamp", "날짜", "시간", "일시"],
  user: ["user", "sender", "name", "author", "사용자", "이름", "보낸사람", "작성자"],
  message: ["message", "text", "content", "body", "메시지", "내용"],
};

// 카카오톡 입퇴장·삭제 등 시스템 메시지
const SYSTEM_PATTERNS = [
  /님이 들어왔습니다/,
  /님이 나갔습니다/,
  /님을 초대했습니다/,
  /님을 내보냈습니다/,
  /삭제된 메시지입니다/,
  /메시지가 삭제되었습니다/,
  /채팅방 관리자가 메시지를 가렸습니다/,
  /^방장이 .+님으로 변경되었습니다/,
];

// 내용이 없는 미디어 메시지
const MEDIA_ONLY = new Set(["사진", "동영상", "이모티콘", "파일", "음성메시지", "샵검색"]);

function findColumn(headers: string[], field: keyof ChatMessage): string | undefined {
  const aliases = COLUMN_ALIASES[field];
  return headers.find((h) => aliases.includes(h.trim().toLowerCase()));
}

function isSystemMessage(m: ChatMessage): boolean {
  if (!m.user) return true;
  const text = m.message.trim();
  if (!text) return true;
  if (MEDIA_ONLY.has(text) || /^사진 \d+장$/.test(text)) return true;
  return SYSTEM_PATTERNS.some((p) => p.test(text));
}

export function buildStats(messages: ChatMessage[]): ChatStats {
  const counts = new Map<string, number>();
  for (const m of messages) counts.set(m.user, (counts.get(m.user) ?? 0) + 1);
  const topUsers = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([user, count]) => ({ user, count }));

  return {
    total: messages.length,
    firstDate: messages[0]?.date ?? "",
    lastDate: messages[messages.length - 1]?.date ?? "",
    topUsers,
  };
}

export function parseChatCsv(file: File): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data, meta }) => {
        const headers = meta.fields ?? [];
        const dateCol = findColumn(headers, "date");
        const userCol = findColumn(headers, "user");
        const messageCol = findColumn(headers, "message");

        if (!userCol || !messageCol) {
          reject(
            new Error(
              `CSV 컬럼을 찾지 못했습니다. 필요한 컬럼: 사용자(User), 메시지(Message). 발견된 컬럼: ${headers.join(", ") || "없음"}`,
            ),
          );
          return;
        }

        const all: ChatMessage[] = data.map((row) => ({
          date: (dateCol ? row[dateCol] : "")?.trim() ?? "",
          user: row[userCol]?.trim() ?? "",
          message: row[messageCol]?.trim() ?? "",
        }));
        const messages = all.filter((m) => !isSystemMessage(m));

        resolve({
          messages,
          stats: buildStats(messages),
          filteredCount: all.length - messages.length,
        });
      },
      error: (err) => reject(new Error(`CSV 파싱 실패: ${err.message}`)),
    });
  });
}
