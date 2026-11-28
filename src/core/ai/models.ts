import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { modelConfigs } from '@/db/schema';

export type SupportedProvider = 'openai' | 'anthropic' | 'google' | 'ollama';

export interface ModelCatalogEntry {
  provider: SupportedProvider;
  model: string;
  label: string;
  localOnly?: boolean;
}

export const AVAILABLE_MODELS: ModelCatalogEntry[] = [
  { provider: 'openai', model: 'gpt-4o-mini', label: 'OpenAI — GPT-4o Mini' },
  { provider: 'openai', model: 'gpt-4.1-mini', label: 'OpenAI — GPT-4.1 Mini' },
  {
    provider: 'anthropic',
    model: 'claude-3-5-sonnet-latest',
    label: 'Anthropic — Claude 3.5 Sonnet',
  },
  {
    provider: 'anthropic',
    model: 'claude-3-5-haiku-latest',
    label: 'Anthropic — Claude 3.5 Haiku',
  },
  { provider: 'google', model: 'gemini-2.5-flash', label: 'Google — Gemini 2.5 Flash' },
  { provider: 'google', model: 'gemini-2.5-pro', label: 'Google — Gemini 2.5 Pro' },
  {
    provider: 'ollama',
    model: 'llama3.2',
    label: 'Ollama (Local) — Llama 3.2',
    localOnly: true,
  },
  {
    provider: 'ollama',
    model: 'qwen2.5:7b',
    label: 'Ollama (Local) — Qwen 2.5 7B',
    localOnly: true,
  },
];

export interface UserModelConfig {
  provider: SupportedProvider;
  model: string;
  temperature: number;
  maxTokens: number;
}

export function getDefaultModelConfig(): UserModelConfig {
  const envProvider = process.env.AI_DEFAULT_PROVIDER;
  const provider: SupportedProvider =
    envProvider === 'anthropic' || envProvider === 'google' || envProvider === 'ollama'
      ? envProvider
      : 'openai';
  return {
    provider,
    model: process.env.AI_DEFAULT_MODEL ?? 'gpt-4o-mini',
    temperature: 0.7,
    maxTokens: 2048,
  };
}

export function getUserModelConfig(db: AssistantDatabase, userId: string): UserModelConfig {
  const row = db.select().from(modelConfigs).where(eq(modelConfigs.userId, userId)).get();
  if (!row) return getDefaultModelConfig();

  const provider: SupportedProvider =
    row.provider === 'anthropic' || row.provider === 'google' || row.provider === 'ollama'
      ? row.provider
      : 'openai';
  return {
    provider,
    model: row.model,
    temperature: row.temperature,
    maxTokens: row.maxTokens,
  };
}

export function upsertUserModelConfig(
  db: AssistantDatabase,
  userId: string,
  config: UserModelConfig,
): UserModelConfig {
  const existing = db
    .select({ id: modelConfigs.id })
    .from(modelConfigs)
    .where(eq(modelConfigs.userId, userId))
    .get();

  const now = Date.now();
  if (existing) {
    db.update(modelConfigs)
      .set({
        provider: config.provider,
        model: config.model,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
        updatedAt: now,
      })
      .where(eq(modelConfigs.userId, userId))
      .run();
  } else {
    db.insert(modelConfigs)
      .values({
        id: randomUUID(),
        userId,
        provider: config.provider,
        model: config.model,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
        updatedAt: now,
      })
      .run();
  }
  return config;
}
