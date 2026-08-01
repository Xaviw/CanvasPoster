import { describe, expect, it } from 'vitest'
import { ELEMENT_FIELDS, findElementObject, findSchemaContext, getElementType, getSchemaDiagnostics } from '../src/config/schema'

describe('配置提示元数据', () => {
  it('按元素类型提供公共字段和专有字段', () => {
    expect(ELEMENT_FIELDS.ellipse.map(field => field.name)).toEqual(expect.arrayContaining(['id', 'left', 'backgroundColor', 'border']))
    expect(ELEMENT_FIELDS.ellipse.map(field => field.name)).not.toEqual(expect.arrayContaining(['borderRadius', 'centerX', 'radiusX']))
    expect(ELEMENT_FIELDS.image.map(field => field.name)).toEqual(expect.arrayContaining(['id', 'left', 'src', 'mode']))
    expect(ELEMENT_FIELDS.image.map(field => field.name)).not.toContain('content')
    expect(ELEMENT_FIELDS.line.map(field => field.name)).toEqual(expect.arrayContaining(['points', 'lineCap']))
    expect(ELEMENT_FIELDS.line.map(field => field.name)).not.toContain('left')
    expect(ELEMENT_FIELDS.curve.map(field => field.name)).toEqual(expect.arrayContaining(['start', 'segments', 'lineCap']))
    expect(ELEMENT_FIELDS.curve.map(field => field.name)).not.toContain('points')
  })

  it('仅将当前类型的未知顶层属性报告为警告', () => {
    const diagnostics = getSchemaDiagnostics(`[{ type: 'image', src: './a.png', content: '保留', customData: 1 }]`)

    expect(diagnostics).toHaveLength(2)
    expect(diagnostics.map(item => item.message)).toEqual([
      '未知的 image 属性：content',
      '未知的 image 属性：customData',
    ])
    expect(diagnostics.every(item => item.severity === 'warning')).toBe(true)
  })

  it('报告椭圆的未知属性', () => {
    expect(getSchemaDiagnostics(`[{ type: 'ellipse', width: 80, radiusX: 40 }]`).map(item => item.message)).toEqual([
      '未知的 ellipse 属性：radiusX',
    ])
  })

  it('可根据光标位置找到元素类型', () => {
    const source = `[{ type: 'rect', width: 10 }, { type: 'text', content: 'A' }]`
    const object = findElementObject(source, source.indexOf('content'))

    expect(object && getElementType(object)).toBe('text')
  })

  it('曲线段使用最内层二次或三次字段上下文', () => {
    const source = `[{ type: 'curve', start: [0, 0], segments: [
      { type: 'quadratic', control: [20, 0], end: [40, 20] },
      { type: 'cubic', control1: [60, 40], control2: [80, 0], end: [100, 20] },
    ] }]`

    const quadratic = findSchemaContext(source, source.indexOf('control:'))
    const cubic = findSchemaContext(source, source.indexOf('control2:'))
    expect(quadratic?.fields.map(field => field.name)).toEqual(['type', 'control', 'end'])
    expect(cubic?.fields.map(field => field.name)).toEqual(['type', 'control1', 'control2', 'end'])
  })

  it('报告曲线顶层和分段中的未知属性', () => {
    const diagnostics = getSchemaDiagnostics(`[{ type: 'curve', start: [0, 0], points: [], segments: [
      { type: 'quadratic', control: [20, 0], control2: [30, 0], end: [40, 20] },
      { type: 'cubic', control1: [60, 40], control2: [80, 0], control: [70, 10], end: [100, 20] },
    ] }]`)

    expect(diagnostics.map(item => item.message)).toEqual([
      '未知的 curve 属性：points',
      '未知的 quadratic 曲线段属性：control2',
      '未知的 cubic 曲线段属性：control',
    ])
  })
})
