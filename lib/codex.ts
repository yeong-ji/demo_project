import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import type { ChatMessage } from "./csvParse";

const execFileAsync = promisify(execFile);

export const AnalysisSchema = z.object({
  summary: z.string().describe("대화 전체 요약 (3~5문장)"),
  topics: z
    .array(z.object({ title: z.string(), description: z.string() }))
    .describe("주요 토픽 3~7개"),
  action_items: z
    .array(
      z.object({
        task: z.string().describe("방장이 해야 할 구체적인 행동"),
        priority: z.enum(["high", "medium", "low"]),
        reason: z.string().describe("이 액션이 필요한 근거 (대화 내용 기반)"),
      }),
    )
    .describe("방장용 액션 아이템"),
  unanswered_questions: z
    .array(z.object({ question: z.string(), asker: z.string() }))
    .describe("아직 아무도 답하지 않은 질문"),
});

export type Analysis = z.infer<typeof AnalysisSchema>;

const INSTRUCTIONS = `너는 온라인 커뮤니티 채팅방의 방장(운영자)을 돕는 어시스턴트다.
아래 채팅 기록을 분석해서 한국어로 답한다. 파일을 읽거나 명령을 실행할 필요 없이, 주어진 텍스트만 보고 바로 답한다.

- summary: 어떤 대화가 오갔는지 방장이 빠르게 파악할 수 있게 요약한다.
- topics: 많이 논의된 주제를 뽑는다.
- action_items: 방장이 직접 해야 할 일을 뽑는다. 예) 답변이 필요한 질문, 공지/규칙 안내가 필요한 사항, 갈등·분쟁·스팸 대응, 반복되는 요청이나 건의, 약속된 일정 후속 조치.
  긴급하거나 커뮤니티에 영향이 큰 것은 high, 그 외는 medium/low.
- unanswered_questions: 질문했지만 채팅방에서 답을 받지 못한 것만 포함한다.
대화에 근거가 없는 내용은 만들어내지 않는다.`;

const TIMEOUT_MS = 180_000;

export class AnalysisError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function formatMessages(messages: ChatMessage[]): string {
  return messages
    .map((m) => (m.date ? `[${m.date}] ${m.user}: ${m.message}` : `${m.user}: ${m.message}`))
    .join("\n");
}

function mapExecError(err: unknown): AnalysisError {
  const e = err as NodeJS.ErrnoException & { stderr?: string; killed?: boolean };
  if (e.code === "ENOENT") {
    return new AnalysisError("Codex CLI가 설치되어 있지 않습니다. `npm install -g @openai/codex` 후 다시 시도하세요.", 500);
  }
  if (e.killed) {
    return new AnalysisError("분석 시간이 너무 오래 걸려 중단했습니다. 메시지 수를 줄여서 다시 시도하세요.", 504);
  }
  const stderr = (e.stderr ?? "").trim();
  if (/login|unauthorized|401|not authenticated|auth/i.test(stderr)) {
    return new AnalysisError("Codex에 로그인되어 있지 않습니다. 터미널에서 `codex login`을 실행하세요.", 401);
  }
  const tail = stderr.split("\n").slice(-3).join(" ");
  return new AnalysisError(`Codex 실행 실패: ${tail || e.message}`, 502);
}

// Codex CLI(ChatGPT 로그인)를 비대화식으로 실행해 구조화된 분석 결과를 받는다.
export async function analyzeChat(messages: ChatMessage[]): Promise<Analysis> {
  const workDir = await mkdtemp(join(tmpdir(), "chat-analyzer-"));
  const schemaPath = join(workDir, "schema.json");
  const outputPath = join(workDir, "output.json");

  try {
    await writeFile(schemaPath, JSON.stringify(z.toJSONSchema(AnalysisSchema)));

    const args = [
      "exec",
      "--ephemeral",
      "--skip-git-repo-check",
      "--sandbox", "read-only",
      "--color", "never",
      "--cd", workDir,
      "--output-schema", schemaPath,
      "--output-last-message", outputPath,
    ];
    if (process.env.CODEX_MODEL) args.push("--model", process.env.CODEX_MODEL);
    args.push("-"); // 프롬프트는 stdin으로

    const prompt = `${INSTRUCTIONS}\n\n다음은 채팅방 메시지 ${messages.length}개입니다.\n\n${formatMessages(messages)}`;

    const child = execFileAsync("codex", args, {
      cwd: workDir,
      timeout: TIMEOUT_MS,
      maxBuffer: 50 * 1024 * 1024,
    });
    child.child.stdin?.end(prompt);
    await child;

    let raw: string;
    try {
      raw = await readFile(outputPath, "utf8");
    } catch {
      throw new AnalysisError("Codex가 결과를 반환하지 않았습니다. 다시 시도해 주세요.", 502);
    }

    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      throw new AnalysisError("분석 결과가 올바른 JSON이 아닙니다. 다시 시도해 주세요.", 502);
    }

    const parsed = AnalysisSchema.safeParse(json);
    if (!parsed.success) {
      throw new AnalysisError("분석 결과 형식이 예상과 다릅니다. 다시 시도해 주세요.", 502);
    }
    return parsed.data;
  } catch (err) {
    if (err instanceof AnalysisError) throw err;
    throw mapExecError(err);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
