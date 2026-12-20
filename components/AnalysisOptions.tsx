"use client";

export const LIMIT_OPTIONS = [100, 300, 500, 0] as const; // 0 = 전체

type Props = {
  limit: number;
  total: number;
  onChange: (limit: number) => void;
};

export default function AnalysisOptions({ limit, total, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-gray-600">분석 범위</span>
      {LIMIT_OPTIONS.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={`rounded-full border px-3 py-1 transition ${
            limit === n ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 bg-white hover:border-gray-500"
          }`}
        >
          {n === 0 ? `전체 (${total.toLocaleString()})` : `최근 ${n}개`}
        </button>
      ))}
    </div>
  );
}
