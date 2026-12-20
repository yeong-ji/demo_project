"use client";

import { useRef, useState } from "react";
import type { ParseResult } from "@/lib/csvParse";

type Props = {
  fileName: string | null;
  parsed: ParseResult | null;
  onFile: (file: File) => void;
};

export default function FileDropzone({ fileName, parsed, onFile }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (file) onFile(file);
  }

  return (
    <div className="space-y-3">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition ${
          dragging ? "border-yellow-500 bg-yellow-50" : "border-gray-300 bg-white hover:border-gray-400"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <p className="font-medium">{fileName ?? "카카오톡 대화 CSV를 끌어다 놓거나 클릭해서 선택하세요"}</p>
        <p className="mt-1 text-sm text-gray-500">Date, User, Message 컬럼이 있는 CSV</p>
      </div>

      {parsed && (
        <div className="rounded-xl bg-white p-4 text-sm shadow-sm">
          <p className="mb-2 text-gray-600">
            메시지 <b>{parsed.messages.length.toLocaleString()}</b>개
            {parsed.filteredCount > 0 && ` (시스템·미디어 메시지 ${parsed.filteredCount.toLocaleString()}개 제외)`}
          </p>
          <ul className="space-y-1 font-mono text-xs text-gray-700">
            {parsed.messages.slice(0, 5).map((m, i) => (
              <li key={i} className="truncate">
                <span className="text-gray-400">{m.date}</span> <b>{m.user}</b>: {m.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
