export interface ModelOption {
  value: string;
  label: string;
}

export interface DynamicModelsResult {
  openai: ModelOption[];
  google: ModelOption[];
  claude: ModelOption[];
}

export const DEFAULT_OPENAI_MODELS: ModelOption[] = [
  { value: 'gpt-6.1-terra', label: 'GPT-6.1 Terra (Default)' },
  { value: 'gpt-6-luna', label: 'GPT-6 Luna' },
  { value: 'gpt-6.2-sol', label: 'GPT-6.2 Sol' },
  { value: 'gpt-6.3-astra', label: 'GPT-6.3 Astra' }
];

export const DEFAULT_GEMINI_MODELS: ModelOption[] = [
  { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Default)' },
  { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' },
  { value: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { value: 'gemini-4-neon', label: 'Gemini 4 Neon' }
];

export const DEFAULT_CLAUDE_MODELS: ModelOption[] = [
  { value: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (Default)' },
  { value: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
  { value: 'claude-opus-5-5', label: 'Claude Opus 5.5' }
];

export async function fetchAndParseModels(): Promise<DynamicModelsResult> {
  let cachedData: any = null;
  try {
    const cacheStr = localStorage.getItem('snapframe-models-dev-cache');
    if (cacheStr) {
      const cacheObj = JSON.parse(cacheStr);
      if (Date.now() - cacheObj.timestamp < 86400000) {
        cachedData = cacheObj.data;
      }
    }
  } catch (e) {
    console.error('Failed to read models cache:', e);
  }

  let apiData = cachedData;

  if (!apiData) {
    try {
      const res = await fetch('https://models.dev/api.json', {
        signal: AbortSignal.timeout(5000)
      });
      if (res.ok) {
        const data = await res.json();
        apiData = data;
        localStorage.setItem('snapframe-models-dev-cache', JSON.stringify({
          timestamp: Date.now(),
          data
        }));
      }
    } catch (e) {
      console.error('Failed to fetch from models.dev:', e);
      try {
        const cacheStr = localStorage.getItem('snapframe-models-dev-cache');
        if (cacheStr) {
          apiData = JSON.parse(cacheStr).data;
        }
      } catch (e2) {}
    }
  }

  const result: DynamicModelsResult = {
    openai: DEFAULT_OPENAI_MODELS,
    google: DEFAULT_GEMINI_MODELS,
    claude: DEFAULT_CLAUDE_MODELS
  };

  if (apiData) {
    const parseModels = (providerKey: string): ModelOption[] | null => {
      const provider = apiData[providerKey];
      if (!provider || !provider.models) return null;
      const list: ModelOption[] = [];
      Object.keys(provider.models).forEach((modelId) => {
        const m = provider.models[modelId];
        const inputModalities = m.modalities?.input || [];
        if (inputModalities.includes('image')) {
          list.push({
            value: modelId,
            label: m.name || modelId
          });
        }
      });
      return list.length > 0 ? list : null;
    };

    const oai = parseModels('openai');
    const google = parseModels('google');
    const anthropic = parseModels('anthropic');

    if (oai) result.openai = oai;
    if (google) result.google = google;
    if (anthropic) result.claude = anthropic;
  }

  return result;
}
