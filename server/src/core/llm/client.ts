import OpenAI from 'openai';
import { getDatabase } from '../../db/index.js';
import { v4 as uuidv4 } from 'uuid';

export interface LLMConfig {
  apiKey: string;
  baseURL: string;
  model: string;
}

let cachedClient: OpenAI | null = null;
let cachedHash = '';

export function getLLMConfig(): LLMConfig {
  const db = getDatabase();
  const user = db.prepare('SELECT api_key, api_base_url, model FROM user LIMIT 1').get() as {
    api_key: string | null;
    api_base_url: string | null;
    model: string | null;
  } | undefined;

  if (!user || !user.api_key) {
    throw new Error('AI not configured. Please set API Key in settings.');
  }

  return {
    apiKey: user.api_key,
    baseURL: user.api_base_url || 'https://api.openai.com/v1',
    model: user.model || 'gpt-4o',
  };
}

export function getLLMClient(): OpenAI {
  const config = getLLMConfig();
  const hash = `${config.apiKey}:${config.baseURL}`;

  if (cachedClient && cachedHash === hash) return cachedClient;

  cachedClient = new OpenAI({ apiKey: config.apiKey, baseURL: config.baseURL });
  cachedHash = hash;
  return cachedClient;
}

export function getModel(): string {
  return getLLMConfig().model;
}

export function logAIUsage(
  source: string,
  operation: string,
  model: string,
  inputTokens: number,
  outputTokens: number,
  durationMs?: number,
  requestSummary?: string,
  userId?: string,
  requestBody?: string,   // 完整请求 messages（JSON 字符串），供后台日志查全文
  responseBody?: string,  // 模型完整返回正文（流式为累计拼接后的全文）
  providerId?: string | null,              // 用了哪条 ai_providers 记录（旧 system_config 回落时为 null）
  providerOwner?: 'platform' | 'dedicated', // 成本归属：平台 key 还是用户专属 key
  // 这两列（107）是「关思维链到底生效了没」和「是不是被 max_tokens 切了」的唯一可见证据。
  // **`undefined` 要原样落成 NULL，不许折成 0 / 空串**：那读起来是「想了 0 token」=
  // 「已经关掉了」，而真相是上游压根没报这个明细。见 107 迁移里的边界 ①。
  reasoningTokens?: number | null,
  finishReason?: string | null,
  outcome?: { status?: 'success' | 'failed'; httpStatus?: number | null; errorBody?: string | null }
): string | null {
  // 回这条日志的 id：key 扣点那一行流水要指得回它（买家问「这 1 点扣在哪」时对得上）。
  const id = uuidv4();
  try {
    const db = getDatabase();
    db.prepare(
      `INSERT INTO ai_logs (id, source, operation, model, input_tokens, output_tokens, total_tokens, duration_ms, request_summary, user_id, request_body, response_body, provider_id, provider_owner, reasoning_tokens, finish_reason, status, http_status, error_body, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id, source, operation, model,
      inputTokens, outputTokens, inputTokens + outputTokens,
      durationMs || null, requestSummary || null,
      userId || null,
      requestBody || null, responseBody || null,
      providerId || null, providerOwner || null,
      reasoningTokens ?? null, finishReason ?? null,
      outcome?.status || 'success', outcome?.httpStatus ?? null, outcome?.errorBody || null,
      new Date().toISOString()
    );
    return id;
  } catch {
    /* non-critical */
    return null;
  }
}
