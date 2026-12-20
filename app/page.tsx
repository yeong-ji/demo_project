"use client";

import { useState } from "react";
import FileDropzone from "@/components/FileDropzone";
import AnalysisOptions from "@/components/AnalysisOptions";
import AnalysisResult from "@/components/AnalysisResult";
import { buildStats, parseChatCsv, type ParseResult, type ChatStats } from "@/lib/csvParse";
import type { Analysis } from "@/lib/codex";

export default function Home() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [limit, setLimit] = useState(500);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ analysis: Analysis; stats: ChatStats } | null>(null);

  async function handleFile(file: File) {
    setFileName(file.name);
    setParsed(null);
    setResult(null);
    setError(null);
    try {
      const data = await parseChatCsv(file);
      if (data.messages.length === 0) throw new Error("분석할 메시지가 없습니다.");
      setParsed(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleAnalyze() {
    if (!parsed) return;
    const messages = limit > 0 ? parsed.messages.slice(-limit) : parsed.messages;

    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `요청 실패 (${res.status})`);

      setResult({ analysis: data.analysis, stats: buildStats(messages) });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <header>
        <h1 className="text-2xl font-bold">채팅방 분석기</h1>
        <p className="mt-1 text-gray-600">카카오톡 대화 CSV를 올리면 요약과 방장용 액션 아이템을 정리해 드려요.</p>
      </header>

      <FileDropzone fileName={fileName} parsed={parsed} onFile={handleFile} />

      {parsed && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AnalysisOptions limit={limit} total={parsed.messages.length} onChange={setLimit} />
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg bg-yellow-400 px-5 py-2 font-semibold text-gray-900 transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-900 border-t-transparent" />
            )}
            {loading ? "분석 중..." : "분석하기"}
          </button>
        </div>
      )}

      {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      {result && <AnalysisResult analysis={result.analysis} stats={result.stats} />}
    </main>
  );
}
