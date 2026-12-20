"use client";

import type { Analysis } from "@/lib/codex";
import type { ChatStats } from "@/lib/csvParse";

const PRIORITY_STYLE = {
  high: { label: "높음", className: "bg-red-100 text-red-700" },
  medium: { label: "보통", className: "bg-yellow-100 text-yellow-800" },
  low: { label: "낮음", className: "bg-gray-100 text-gray-600" },
} as const;

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Empty() {
  return <p className="text-sm text-gray-400">없음</p>;
}

type Props = {
  analysis: Analysis;
  stats: ChatStats;
};

export default function AnalysisResult({ analysis, stats }: Props) {
  const actionItems = [...analysis.action_items].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority],
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">
        메시지 {stats.total.toLocaleString()}개
        {stats.firstDate && ` · ${stats.firstDate} ~ ${stats.lastDate}`}
        {stats.topUsers.length > 0 &&
          ` · 활발한 참여자: ${stats.topUsers.map((u) => `${u.user}(${u.count})`).join(", ")}`}
      </p>

      <Card title="📝 요약">
        <p className="whitespace-pre-line leading-relaxed">{analysis.summary}</p>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="💬 주요 토픽">
          {analysis.topics.length === 0 ? (
            <Empty />
          ) : (
            <ul className="space-y-3">
              {analysis.topics.map((t, i) => (
                <li key={i}>
                  <p className="font-medium">{t.title}</p>
                  <p className="text-sm text-gray-600">{t.description}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="❓ 미답변 질문">
          {analysis.unanswered_questions.length === 0 ? (
            <Empty />
          ) : (
            <ul className="space-y-2">
              {analysis.unanswered_questions.map((q, i) => (
                <li key={i} className="text-sm">
                  <span className="font-medium">{q.asker}</span>: {q.question}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="✅ 액션 아이템">
        {actionItems.length === 0 ? (
          <Empty />
        ) : (
          <ul className="space-y-3">
            {actionItems.map((item, i) => {
              const p = PRIORITY_STYLE[item.priority];
              return (
                <li key={i}>
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="checkbox" className="peer mt-1 h-4 w-4 shrink-0" />
                    <div className="peer-checked:text-gray-400 peer-checked:line-through">
                      <p>
                        <span className={`mr-2 rounded px-2 py-0.5 text-xs font-medium ${p.className}`}>
                          {p.label}
                        </span>
                        {item.task}
                      </p>
                      <p className="mt-1 text-sm text-gray-500">{item.reason}</p>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
