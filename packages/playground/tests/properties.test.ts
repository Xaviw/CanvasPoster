import { describe, expect, it } from 'vitest'
import { readElementProperty, setElementProperty } from '../src/config/properties'

describe('元素表单属性', () => {
  it('递归读取和写入曲线对象数组', async () => {
    const source = `[{ type: 'curve', start: [10, 20], segments: [{ type: 'quadratic', control: [30, 0], end: [50, 20] }] }]`

    expect(readElementProperty(source, 0, ['segments'])).toEqual({
      value: [{ type: 'quadratic', control: [30, 0], end: [50, 20] }],
      codeValue: false,
    })

    const updated = await setElementProperty(source, 0, ['segments'], [
      { type: 'cubic', control1: [20, 0], control2: [40, 40], end: [60, 20] },
    ])
    expect(updated).toContain("type: 'cubic'")
    expect(updated).toContain('control1: [20, 0]')
    expect(updated).toContain('control2: [40, 40]')
  })

  it('曲线坐标包含函数时保留代码表达式', async () => {
    const source = `[{ type: 'curve', start: [({ parentWidth }) => parentWidth / 10, 20], segments: [{ type: 'quadratic', control: [30, 0], end: [({ parentWidth }) => parentWidth / 2, 20] }] }]`

    expect(readElementProperty(source, 0, ['start'])).toEqual({ codeValue: true })
    expect(readElementProperty(source, 0, ['segments'])).toEqual({ codeValue: true })

    const updated = await setElementProperty(source, 0, ['lineWidth'], 4)
    expect(updated).toContain('({ parentWidth }) => parentWidth / 10')
    expect(updated).toContain('({ parentWidth }) => parentWidth / 2')
    expect(updated).toContain('lineWidth: 4')
  })

  it('区分显式零值、缺省值和代码值', () => {
    const source = `[{ type: 'rect', left: 0, width: ({ parentWidth }) => parentWidth }]`

    expect(readElementProperty(source, 0, ['left'])).toEqual({ value: 0, codeValue: false })
    expect(readElementProperty(source, 0, ['top'])).toEqual({ codeValue: false })
    expect(readElementProperty(source, 0, ['width'])).toEqual({ codeValue: true })
  })

  it('将负数标量和负数坐标识别为表单值', () => {
    const source = `[{ type: 'line', lineDashOffset: -2, points: [[-10, 0], [20, -30]] }]`

    expect(readElementProperty(source, 0, ['lineDashOffset'])).toEqual({ value: -2, codeValue: false })
    expect(readElementProperty(source, 0, ['points'])).toEqual({ value: [[-10, 0], [20, -30]], codeValue: false })
  })

  it('只改指定属性并保留相邻高级表达式', async () => {
    const source = `[{ type: 'rect', width: ({ parentWidth }) => parentWidth / 2, backgroundColor: gradient, custom: foo?.bar }]`
    const updated = await setElementProperty(source, 0, ['left'], 0)

    expect(updated).toContain('({ parentWidth }) => parentWidth / 2')
    expect(updated).toContain('backgroundColor: gradient')
    expect(updated).toContain('custom: foo?.bar')
    expect(updated).toContain('left: 0')
  })

  it('支持嵌套边框字段并在空值时移除属性', async () => {
    const source = `[{ type: 'rect', border: { lineDash: [2, 4], lineWidth: 2 } }]`
    const withColor = await setElementProperty(source, 0, ['border', 'lineColor'], '#ff0000')
    const withoutWidth = await setElementProperty(withColor, 0, ['border', 'lineWidth'], undefined)

    expect(withoutWidth).toContain('lineDash: [2, 4]')
    expect(withoutWidth).toContain("lineColor: '#ff0000'")
    expect(withoutWidth).not.toContain('lineWidth')
  })
})
