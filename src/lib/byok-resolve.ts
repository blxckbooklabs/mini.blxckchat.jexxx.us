import type { AIProvider } from '../services/SolomonAIService';

export interface ResolvedByok {
  activeProvider: AIProvider;
  apiKey: string;
  model: string;
}

const PROVIDERS_WITHOUT_KEY = new Set(['kingdom']);

function hasUsableKey(provider: string, apiKey: unknown): boolean {
  if (PROVIDERS_WITHOUT_KEY.has(provider)) return true;
  if (typeof apiKey !== 'string') return false;
  const trimmed = apiKey.trim();
  if (!trimmed) return false;
  if (provider === 'ollama' || provider === 'bonsai') return trimmed.length >= 4;
  return trimmed.length >= 5;
}

/** Resolve BYOK from BLXCKCHAT /api/user-settings payload */
export function resolveByokFromSettings(settings: {
  activeProvider?: string;
  providersConfig?: Record<string, { apiKey?: string; model?: string }>;
} | null | undefined): ResolvedByok | null {
  if (!settings?.providersConfig) return null;

  const active = settings.activeProvider;
  const configs = settings.providersConfig;

  if (active && configs[active] && hasUsableKey(active, configs[active].apiKey)) {
    return {
      activeProvider: active as AIProvider,
      apiKey: configs[active].apiKey ?? '',
      model: configs[active].model ?? 'grok-2',
    };
  }

  for (const [provider, cfg] of Object.entries(configs)) {
    if (hasUsableKey(provider, cfg?.apiKey)) {
      return {
        activeProvider: provider as AIProvider,
        apiKey: cfg.apiKey ?? '',
        model: cfg.model ?? 'grok-2',
      };
    }
  }

  return null;
}