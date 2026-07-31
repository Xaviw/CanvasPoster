import { getSourceDiagnostic } from './config/source'
import { SAMPLE_SOURCE } from './sample'

export const STORAGE_KEY = 'canvas-poster-playground'

export interface PlaygroundState {
  version: 1
  source: string
  width: number
  height: number
}

interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

export function defaultState(): PlaygroundState {
  return { version: 1, source: SAMPLE_SOURCE, width: 750, height: 1000 }
}

export function loadState(storage = browserStorage()): PlaygroundState {
  if (!storage)
    return defaultState()
  try {
    const value = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null') as unknown
    return isState(value) ? value : defaultState()
  }
  catch {
    return defaultState()
  }
}

export function saveState(state: PlaygroundState, storage = browserStorage()): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state))
  }
  catch {
    // localStorage 可能因隐私模式或配额限制不可用，不影响当前会话。
  }
}

export function resetState(storage = browserStorage()): PlaygroundState {
  const state = defaultState()
  saveState(state, storage)
  return state
}

export function isCanvasSize(value: number): boolean {
  return Number.isFinite(value) && value > 0 && value <= 10_000
}

function isState(value: unknown): value is PlaygroundState {
  if (!value || typeof value !== 'object')
    return false
  const state = value as Record<string, unknown>
  return state.version === 1
    && typeof state.source === 'string'
    && !getSourceDiagnostic(state.source)
    && typeof state.width === 'number'
    && isCanvasSize(state.width)
    && typeof state.height === 'number'
    && isCanvasSize(state.height)
}

function browserStorage(): StorageLike | undefined {
  try {
    return globalThis.localStorage
  }
  catch {
    return undefined
  }
}
