import { describe, expect, it } from 'vitest'
import { defaultState, loadState, resetState, saveState, STORAGE_KEY } from '../src/state'

function memoryStorage(initial?: string) {
  const values = new Map<string, string>()
  if (initial !== undefined)
    values.set(STORAGE_KEY, initial)
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  }
}

describe('Playground 本地状态', () => {
  it('保存并恢复带版本的结构有效状态', () => {
    const storage = memoryStorage()
    const state = { version: 1 as const, source: "[{ type: 'rect', width: 320 }]", width: 320, height: 480 }

    saveState(state, storage)
    expect(loadState(storage)).toEqual(state)
  })

  it.each([
    '{',
    JSON.stringify({ version: 2, source: '[]', width: 320, height: 480 }),
    JSON.stringify({ version: 1, source: '[', width: 320, height: 480 }),
    JSON.stringify({ version: 1, source: '[]', width: 0, height: 480 }),
  ])('忽略损坏、不兼容或无效状态', (stored) => {
    expect(loadState(memoryStorage(stored))).toEqual(defaultState())
  })

  it('重置后立即持久化内置状态', () => {
    const storage = memoryStorage()
    const reset = resetState(storage)

    expect(reset).toEqual(defaultState())
    expect(loadState(storage)).toEqual(defaultState())
  })
})
