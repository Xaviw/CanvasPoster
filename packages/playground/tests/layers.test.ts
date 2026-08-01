import { describe, expect, it } from 'vitest'
import { addLayer, getLayerDiagnostics, moveLayer, readLayers, removeLayer, reorderLayer } from '../src/config/layers'

describe('配置图层', () => {
  it('添加包含二次和三次段的默认曲线图层', async () => {
    const added = await addLayer(`[{ type: 'rect' }]`, 'curve')

    expect(added).toContain("type: 'curve'")
    expect(added).toContain("type: 'quadratic'")
    expect(added).toContain("type: 'cubic'")
    expect(added).toContain("lineColor: '#e05a47'")
    expect(readLayers(added)[1]).toMatchObject({ type: 'curve', label: 'curve 1' })
  })

  it('添加可见的默认椭圆图层', async () => {
    const added = await addLayer(`[{ type: 'rect' }]`, 'ellipse')

    expect(added).toContain("type: 'ellipse'")
    expect(added).toContain('width: 240')
    expect(added).toContain('height: 160')
    expect(added).toContain("backgroundColor: '#e05a47'")
    expect(readLayers(added)[1]).toMatchObject({ type: 'ellipse', label: 'ellipse 1' })
  })

  it('使用唯一 id 或相同索引和类型恢复临时图层标识', () => {
    const first = readLayers(`[{ type: 'rect' }, { type: 'text', id: 'title', content: 'A' }]`)
    const moved = readLayers(`[{ type: 'text', id: 'title', content: 'A' }, { type: 'rect' }]`, first)

    expect(moved[0]?.key).toBe(first[1]?.key)
    expect(moved[1]?.key).not.toBe(first[0]?.key)

    const samePosition = readLayers(`[{ type: 'rect', width: 20 }]`, [first[0]!])
    expect(samePosition[0]?.key).toBe(first[0]?.key)
  })

  it('使用沙箱求值投影识别表达式形式的图层字段', () => {
    const source = `[{ type: 're' + 'ct', id: ['card'].join(''), relativeTo: undefined }]`
    const layers = readLayers(source, [], [{ index: 0, type: 'rect', id: 'card' }])

    expect(layers).toMatchObject([{ index: 0, type: 'rect', id: 'card', label: 'card' }])
  })

  it('唯一 id 用作名称，重复 id 回退为类型序号并产生警告', () => {
    const source = `[
      { type: 'rect', id: 'card' },
      { type: 'text', id: 'same', content: 'A' },
      { type: 'text', id: 'same', relativeTo: 'missing', content: 'B' },
    ]`

    expect(readLayers(source).map(layer => layer.label)).toEqual(['card', 'text 1', 'text 2'])
    expect(getLayerDiagnostics(source).map(item => item.message)).toEqual([
      '重复的 id：same',
      '重复的 id：same',
      'relativeTo 无法唯一引用：missing',
    ])
  })

  it('添加、移动和删除时保留高级表达式', async () => {
    const source = `[{ type: 'rect', width: ({ parentWidth }) => parentWidth / 2, custom: foo?.bar }]`
    const added = await addLayer(source, 'text')
    const moved = await moveLayer(added, 0, 'up')
    const removed = await removeLayer(moved, 0)

    expect(added).toContain("content: '新文本'")
    expect(moved.indexOf("type: 'rect'")).toBeGreaterThan(moved.indexOf("type: 'text'"))
    expect(removed).toContain('({ parentWidth }) => parentWidth / 2')
    expect(removed).toContain('foo?.bar')

    const orphaned = await removeLayer(`[
      { type: 'rect', id: 'card' },
      { type: 'text', relativeTo: 'card', content: '保留引用' },
    ]`, 0)
    expect(orphaned).toContain("relativeTo: 'card'")
  })

  it('按视觉列表索引拖拽并映射回反向数组顺序', async () => {
    const source = `[{ type: 'rect' }, { type: 'text', content: 'A' }, { type: 'line', points: [[0, 0], [1, 1]] }]`
    const reordered = await reorderLayer(source, 0, 2)

    expect(readLayers(reordered).map(layer => layer.type)).toEqual(['line', 'rect', 'text'])
  })
})
