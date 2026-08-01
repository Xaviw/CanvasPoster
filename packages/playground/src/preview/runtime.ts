import { CanvasPoster } from '@xaviw/canvas-poster/web'
import type { PosterElements } from '@xaviw/canvas-poster/web'
import { isPreviewConnect, MESSAGE_CHANNEL, isRenderRequest } from '../shared/messages'
import type { LayerProjection, PreviewResponse, RenderRequest } from '../shared/messages'

const preview = getPreviewRoot()
const isArray = Array.isArray

let latestRevision = -1
let queuedRequest: RenderRequest | undefined
let rendering = false
let activeDiagnostics: string[] | undefined
let currentPoster: CanvasPoster | undefined
let postResponse: ((response: PreviewResponse) => void) | undefined
const originalConsoleError = console.error.bind(console)

console.error = (...values: unknown[]) => {
  originalConsoleError(...values)
  const message = values.map(formatDiagnostic).join(' ')
  if (activeDiagnostics)
    activeDiagnostics.push(message)
}

addEventListener('message', connect)
parent.postMessage({ channel: MESSAGE_CHANNEL, type: 'ready' } satisfies PreviewResponse, '*')

function connect(event: MessageEvent): void {
  if (postResponse || event.source !== parent || !isPreviewConnect(event.data) || event.ports.length !== 1)
    return
  const port = event.ports[0]!
  const postMessage = port.postMessage.bind(port)
  postResponse = response => postMessage(response)
  port.addEventListener('message', handleRequest)
  port.start()
  removeEventListener('message', connect)
  respond({ channel: MESSAGE_CHANNEL, type: 'ready' })
}

function handleRequest(event: MessageEvent): void {
  if (!isRenderRequest(event.data) || event.data.revision <= latestRevision)
    return
  latestRevision = event.data.revision
  queuedRequest = event.data
  if (!rendering)
    void drainRenderQueue()
}

async function drainRenderQueue(): Promise<void> {
  rendering = true
  try {
    while (queuedRequest) {
      const request = queuedRequest
      queuedRequest = undefined
      await render(request)
    }
  }
  finally {
    rendering = false
  }
}

async function render(request: RenderRequest): Promise<void> {
  const diagnostics: string[] = []
  activeDiagnostics = diagnostics
  let poster: CanvasPoster | undefined

  try {
    let configs: unknown[]
    let layers: LayerProjection[]
    try {
      const evaluated = Function(`"use strict"; return (${request.source})`)() as unknown
      if (!isArray(evaluated))
        throw new TypeError('JavaScript 配置表达式必须返回数组')
      configs = evaluated
      layers = projectLayers(configs)
    }
    catch (error) {
      diagnostics.push(formatDiagnostic(error))
      if (request.revision === latestRevision)
        respond({ channel: MESSAGE_CHANNEL, type: 'failed', phase: 'evaluate', revision: request.revision, diagnostics })
      return
    }
    if (diagnostics.length) {
      if (request.revision === latestRevision)
        respond({ channel: MESSAGE_CHANNEL, type: 'failed', phase: 'evaluate', revision: request.revision, diagnostics })
      return
    }

    const canvas = document.createElement('canvas')
    try {
      poster = new CanvasPoster({
        node: canvas,
        width: request.width,
        height: request.height,
        debug: request.debug,
      })
      const selectableConfigs: unknown[] = []
      for (let index = 0; index < configs.length; index++)
        selectableConfigs[index] = withSelection(configs[index], index, request.revision)
      await poster.draw(selectableConfigs as PosterElements<HTMLCanvasElement, MouseEvent>)
    }
    catch (error) {
      diagnostics.push(formatDiagnostic(error))
    }
    if (request.revision !== latestRevision)
      return
    if (diagnostics.length) {
      respond({ channel: MESSAGE_CHANNEL, type: 'failed', phase: 'draw', revision: request.revision, diagnostics, layers })
      return
    }
    currentPoster?.destroy()
    currentPoster = poster
    preview.replaceChildren(canvas)
    respond({ channel: MESSAGE_CHANNEL, type: 'rendered', revision: request.revision, diagnostics: [], layers })
  }
  finally {
    activeDiagnostics = undefined
    if (poster && poster !== currentPoster)
      poster.destroy()
  }
}

function withSelection(config: unknown, index: number, revision: number): unknown {
  if (typeof config !== 'object' || config === null)
    return config
  const original = 'onClick' in config && typeof config.onClick === 'function' ? config.onClick : undefined
  return {
    ...config,
    onClick(this: unknown, ...args: unknown[]) {
      respond({ channel: MESSAGE_CHANNEL, type: 'selected', revision, index })
      return original?.apply(this, args)
    },
  }
}

function respond(response: PreviewResponse): void {
  postResponse?.(response)
}

function projectLayers(configs: unknown[]): LayerProjection[] {
  const layers: LayerProjection[] = []
  for (let index = 0; index < configs.length; index++) {
    const config = configs[index]
    if (!isRecord(config) || !isLayerType(config.type))
      continue
    layers[layers.length] = {
      index,
      type: config.type,
      ...(typeof config.id === 'string' ? { id: config.id } : {}),
      ...(typeof config.relativeTo === 'string' ? { relativeTo: config.relativeTo } : {}),
    }
  }
  return layers
}

function isLayerType(value: unknown): value is LayerProjection['type'] {
  return value === 'rect' || value === 'ellipse' || value === 'text' || value === 'image' || value === 'line' || value === 'curve'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !isArray(value)
}

function formatDiagnostic(value: unknown): string {
  if (value instanceof Error)
    return value.message
  if (typeof value === 'string')
    return value
  try {
    return JSON.stringify(value)
  }
  catch {
    return String(value)
  }
}

function getPreviewRoot(): HTMLElement {
  const element = document.querySelector<HTMLElement>('#preview')
  if (!element)
    throw new Error('缺少预览容器')
  return element
}
