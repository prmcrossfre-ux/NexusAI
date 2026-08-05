// Powered by OnSpace.AI
// All available AI models grouped by provider

export interface ModelInfo {
  id: string;
  label: string;
  desc: string;
  icon: string;
  tags?: string[];
}

export interface ProviderInfo {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  models: ModelInfo[];
}

export const PROVIDERS: ProviderInfo[] = [
  {
    id: 'google',
    name: 'Google DeepMind',
    shortName: 'Google',
    icon: '🧠',
    color: '#4285F4',
    models: [
      {
        id: 'google/gemini-2.5-flash-lite',
        label: 'Gemini 2.5 Lite',
        desc: 'Молниеносный · Экономичный',
        icon: '⚡',
        tags: ['быстрый', 'дешево'],
      },
      {
        id: 'google/gemini-3-flash-preview',
        label: 'Gemini 3 Flash',
        desc: 'Быстрый · Умный',
        icon: '🚀',
        tags: ['рекомендуем'],
      },
      {
        id: 'google/gemini-3-pro-preview',
        label: 'Gemini 3 Pro',
        desc: 'Мощный · Точный',
        icon: '💎',
        tags: ['мощный'],
      },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    shortName: 'OpenAI',
    icon: '✨',
    color: '#10A37F',
    models: [
      {
        id: 'openai/gpt-5-nano',
        label: 'GPT-5 Nano',
        desc: 'Мгновенный · Лёгкий',
        icon: '🔋',
        tags: ['быстрый'],
      },
      {
        id: 'openai/gpt-5-mini',
        label: 'GPT-5 Mini',
        desc: 'Сбалансированный',
        icon: '✨',
        tags: ['баланс'],
      },
      {
        id: 'openai/gpt-5.1',
        label: 'GPT-5.1',
        desc: 'Флагман OpenAI',
        icon: '👑',
        tags: ['топ'],
      },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    shortName: 'Anthropic',
    icon: '🔮',
    color: '#D4A96A',
    models: [
      {
        id: 'anthropic/claude-haiku-4-5',
        label: 'Claude Haiku 4.5',
        desc: 'Точный анализ · Быстрый',
        icon: '🌸',
        tags: ['быстрый'],
      },
      {
        id: 'anthropic/claude-sonnet-4-5',
        label: 'Claude Sonnet 4.5',
        desc: 'Глубокий · Выразительный',
        icon: '🎭',
        tags: ['мощный'],
      },
    ],
  },
  {
    id: 'meta',
    name: 'Meta AI',
    shortName: 'Meta',
    icon: '🦙',
    color: '#0467DF',
    models: [
      {
        id: 'meta-llama/llama-3.3-70b-instruct',
        label: 'Llama 3.3 70B',
        desc: 'Открытый · Мощный',
        icon: '🦙',
        tags: ['open-source'],
      },
    ],
  },
];

// Flat list of all models
export const ALL_MODELS: ModelInfo[] = PROVIDERS.flatMap((p) => p.models);

// Get provider for a model ID
export function getProviderForModel(modelId: string): ProviderInfo | undefined {
  return PROVIDERS.find((p) => p.models.some((m) => m.id === modelId));
}

// Get model info by ID
export function getModelInfo(modelId: string): ModelInfo | undefined {
  return ALL_MODELS.find((m) => m.id === modelId);
}

export const DEFAULT_MODEL_ID = 'google/gemini-3-flash-preview';
export const ASYNC_STORAGE_MODEL_KEY = 'nexus_default_model';
