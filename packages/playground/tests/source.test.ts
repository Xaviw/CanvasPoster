import { describe, expect, it } from 'vitest'
import { getSourceDiagnostic, normalizeConfigSource, parseConfigSource } from '../src/config/source'

describe('JavaScript 配置表达式', () => {
  it('接受直接对象与函数值', () => {
    const parsed = parseConfigSource(`[{ type: 'text', left: ({ parentWidth }) => parentWidth / 2 }]`)
    expect(parsed.array.elements).toHaveLength(1)
  })

  it.each([
    ['对象展开', `[{ type: 'rect', ...extra }]`],
    ['数组展开', `[...items]`],
    ['条件图层', `[enabled ? { type: 'rect' } : { type: 'text' }]`],
    ['计算属性', `[{ ['type']: 'rect' }]`],
  ])('拒绝%s', (_name, source) => {
    expect(getSourceDiagnostic(source)?.severity).toBe('error')
  })

  it('规范化代码并保留函数表达式', async () => {
    const result = await normalizeConfigSource(`[{type:"rect",left:({parentWidth})=>parentWidth/2}]`)
    expect(result).toContain("type: 'rect'")
    expect(result).toContain('({ parentWidth }) => parentWidth / 2')
    expect(result).not.toContain(';')
  })
})
