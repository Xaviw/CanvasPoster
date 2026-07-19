import type { CanvasLike } from '../types/canvas'
import type { CanvasPlatformAdapter } from '../types/platform'
import { createBrowserAdapter } from './browser'
import { createMiniProgramAdapter, detectMiniProgramRuntime } from './miniprogram'

export function resolvePlatformAdapter<TCanvas extends CanvasLike>(explicit?: CanvasPlatformAdapter<TCanvas>): CanvasPlatformAdapter<TCanvas> {
  if (explicit)
    return explicit

  if (typeof globalThis.document !== 'undefined')
    return createBrowserAdapter<TCanvas>()

  const miniProgram = detectMiniProgramRuntime()
  if (miniProgram)
    return createMiniProgramAdapter<TCanvas>(miniProgram.api, miniProgram.platform)

  return {
    kind: 'web',
    getPixelRatio: () => 1,
  }
}
