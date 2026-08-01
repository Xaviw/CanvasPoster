export const MESSAGE_CHANNEL = 'canvas-poster-playground'

export interface PreviewConnect {
  channel: typeof MESSAGE_CHANNEL
  type: 'connect'
}

export interface LayerProjection {
  index: number
  type: 'rect' | 'ellipse' | 'text' | 'image' | 'line' | 'curve'
  id?: string
  relativeTo?: string
}

export interface RenderRequest {
  channel: typeof MESSAGE_CHANNEL
  type: 'render'
  revision: number
  source: string
  width: number
  height: number
  debug: boolean
}

export type PreviewResponse = {
  channel: typeof MESSAGE_CHANNEL
  type: 'ready'
} | {
  channel: typeof MESSAGE_CHANNEL
  type: 'selected'
  revision: number
  index: number
} | {
  channel: typeof MESSAGE_CHANNEL
  type: 'rendered'
  revision: number
  diagnostics: string[]
  layers: LayerProjection[]
} | {
  channel: typeof MESSAGE_CHANNEL
  type: 'failed'
  phase: 'evaluate'
  revision: number
  diagnostics: string[]
} | {
  channel: typeof MESSAGE_CHANNEL
  type: 'failed'
  phase: 'draw'
  revision: number
  diagnostics: string[]
  layers: LayerProjection[]
}

export function isPreviewConnect(value: unknown): value is PreviewConnect {
  return isRecord(value) && value.channel === MESSAGE_CHANNEL && value.type === 'connect'
}

export function isRenderRequest(value: unknown): value is RenderRequest {
  if (!isRecord(value))
    return false
  return value.channel === MESSAGE_CHANNEL
    && value.type === 'render'
    && Number.isInteger(value.revision)
    && typeof value.source === 'string'
    && isPositiveNumber(value.width)
    && isPositiveNumber(value.height)
    && typeof value.debug === 'boolean'
}

export function isPreviewResponse(value: unknown): value is PreviewResponse {
  if (!isRecord(value) || value.channel !== MESSAGE_CHANNEL)
    return false
  if (value.type === 'ready')
    return true
  if (value.type === 'selected')
    return Number.isInteger(value.revision)
      && typeof value.index === 'number'
      && Number.isInteger(value.index)
      && value.index >= 0
  if (!Number.isInteger(value.revision) || !isDiagnostics(value.diagnostics))
    return false
  if (value.type === 'rendered')
    return isLayerProjections(value.layers)
  if (value.type !== 'failed' || value.phase !== 'evaluate' && value.phase !== 'draw')
    return false
  return value.phase === 'evaluate' || isLayerProjections(value.layers)
}

function isDiagnostics(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

function isLayerProjections(value: unknown): value is LayerProjection[] {
  return Array.isArray(value) && value.every((item) => {
    if (!isRecord(item) || !Number.isInteger(item.index) || (item.index as number) < 0)
      return false
    if (item.type !== 'rect' && item.type !== 'ellipse' && item.type !== 'text' && item.type !== 'image' && item.type !== 'line' && item.type !== 'curve')
      return false
    return (item.id === undefined || typeof item.id === 'string')
      && (item.relativeTo === undefined || typeof item.relativeTo === 'string')
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}
