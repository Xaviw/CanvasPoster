import { describe, expect, it } from 'vitest'
import { isPreviewConnect, isPreviewResponse, isRenderRequest, MESSAGE_CHANNEL } from '../src/shared/messages'

describe('预览消息边界', () => {
  it('只接受私有端口连接请求', () => {
    expect(isPreviewConnect({ channel: MESSAGE_CHANNEL, type: 'connect' })).toBe(true)
    expect(isPreviewConnect({ channel: MESSAGE_CHANNEL, type: 'render' })).toBe(false)
  })

  it('只接受完整绘制请求', () => {
    expect(isRenderRequest({ channel: MESSAGE_CHANNEL, type: 'render', revision: 1, source: '[]', width: 750, height: 1000, debug: false })).toBe(true)
    expect(isRenderRequest({ channel: MESSAGE_CHANNEL, type: 'render', revision: 1, source: '[]', width: 0, height: 1000, debug: false })).toBe(false)
    expect(isRenderRequest({ channel: MESSAGE_CHANNEL, type: 'render', revision: 1, source: [], width: 750, height: 1000, debug: false })).toBe(false)
  })

  it('只接受可序列化预览响应', () => {
    expect(isPreviewResponse({ channel: MESSAGE_CHANNEL, type: 'ready' })).toBe(true)
    expect(isPreviewResponse({ channel: MESSAGE_CHANNEL, type: 'rendered', revision: 1, diagnostics: [], layers: [{ index: 0, type: 'rect', id: 'card' }] })).toBe(true)
    expect(isPreviewResponse({ channel: MESSAGE_CHANNEL, type: 'failed', phase: 'evaluate', revision: 1, diagnostics: ['bad'] })).toBe(true)
    expect(isPreviewResponse({ channel: MESSAGE_CHANNEL, type: 'failed', phase: 'draw', revision: 1, diagnostics: ['bad'], layers: [{ index: 0, type: 'rect' }] })).toBe(true)
    expect(isPreviewResponse({ channel: MESSAGE_CHANNEL, type: 'rendered', revision: 1, diagnostics: [], layers: [{ index: 0, type: 'ellipse' }] })).toBe(true)
    expect(isPreviewResponse({ channel: MESSAGE_CHANNEL, type: 'rendered', revision: 1, diagnostics: [], layers: [{ index: 0, type: 'curve' }] })).toBe(true)
    expect(isPreviewResponse({ channel: MESSAGE_CHANNEL, type: 'rendered', revision: 1, diagnostics: [], layers: [{ index: 0, type: 'triangle' }] })).toBe(false)
    expect(isPreviewResponse({ channel: MESSAGE_CHANNEL, type: 'failed', phase: 'draw', revision: 1, diagnostics: [new Error('bad')], layers: [] })).toBe(false)
  })
})
