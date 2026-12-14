import type { ModelSettings } from '../types'

const KEY_STORAGE = 'floorplan_studio_gemini_api_key'
const MODELS_STORAGE = 'floorplan_studio_model_settings'

export const DEFAULT_MODEL_SETTINGS: ModelSettings = {
  visionModel: 'gemini-2.5-flash',
  draftImageModel: 'gemini-2.5-flash-image',
  proImageModel: 'gemini-3-pro-image-preview',
}

interface AiStudioBridge {
  hasSelectedApiKey?: () => Promise<boolean>
  openSelectKey?: () => Promise<void>
}

declare global {
  interface Window {
    aistudio?: AiStudioBridge
  }
}

export function isAiStudioRuntime(): boolean {
  return typeof window !== 'undefined' && typeof window.aistudio?.openSelectKey === 'function'
}

export async function hasAiStudioSelectedKey(): Promise<boolean> {
  if (!isAiStudioRuntime() || !window.aistudio?.hasSelectedApiKey) return false
  try {
    return await window.aistudio.hasSelectedApiKey()
  } catch {
    return false
  }
}

export async function openAiStudioKeyPicker(): Promise<void> {
  if (isAiStudioRuntime() && window.aistudio?.openSelectKey) {
    await window.aistudio.openSelectKey()
  }
}

export function getStoredApiKey(): string {
  try {
    const local = window.localStorage.getItem(KEY_STORAGE)?.trim()
    if (local) return local
  } catch {
    // Ignore storage access errors in restricted iframes
  }
  // When running inside AI Studio Build, Vite/AI Studio may inject process.env.API_KEY or VITE_GEMINI_API_KEY
  const envKey =
    (import.meta.env?.VITE_GEMINI_API_KEY as string | undefined) ||
    (typeof globalThis !== 'undefined' &&
      (globalThis as unknown as { process?: { env?: { API_KEY?: string } } }).process?.env
        ?.API_KEY) ||
    ''
  return envKey.trim()
}

export function saveStoredApiKey(key: string): void {
  try {
    const trimmed = key.trim()
    if (!trimmed) {
      window.localStorage.removeItem(KEY_STORAGE)
    } else {
      window.localStorage.setItem(KEY_STORAGE, trimmed)
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredApiKey(): void {
  try {
    window.localStorage.removeItem(KEY_STORAGE)
  } catch {
    // Ignore
  }
}

export function getModelSettings(): ModelSettings {
  try {
    const raw = window.localStorage.getItem(MODELS_STORAGE)
    if (!raw) return { ...DEFAULT_MODEL_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<ModelSettings>
    return {
      visionModel: parsed.visionModel?.trim() || DEFAULT_MODEL_SETTINGS.visionModel,
      draftImageModel: parsed.draftImageModel?.trim() || DEFAULT_MODEL_SETTINGS.draftImageModel,
      proImageModel: parsed.proImageModel?.trim() || DEFAULT_MODEL_SETTINGS.proImageModel,
    }
  } catch {
    return { ...DEFAULT_MODEL_SETTINGS }
  }
}

export function saveModelSettings(settings: ModelSettings): void {
  try {
    window.localStorage.setItem(MODELS_STORAGE, JSON.stringify(settings))
  } catch {
    // Ignore
  }
}
