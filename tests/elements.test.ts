import { describe, expect, it } from 'vitest'
import { CanvasPoster } from '../src/index'
import { MockCanvas, rect } from './helpers/canvas'

describe('绘制元素', () => {
  it('矩形缺省尺寸会填满父容器，圆角函数使用自身尺寸', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, width: 200, height: 100, dpr: 1 })
    await poster.draw([rect({ width: undefined, height: undefined, borderRadius: ({ selfWidth }: { selfWidth: number }) => selfWidth / 4 })])
    expect(canvas.context.arcTo).toHaveBeenCalledWith(200, 0, 200, 100, 50)
  })

  it('aspectFill 从图片中心裁切，aspectFit 在目标区域居中', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, dpr: 1 })
    await poster.draw([{
      type: 'image',
      src: 'mock://wide',
      width: 100,
      height: 100,
      mode: 'aspectFill',
    }])
    expect(canvas.context.drawImage).toHaveBeenCalledWith(expect.anything(), 50, 0, 100, 100, 0, 0, 100, 100)

    await poster.draw([{
      type: 'image',
      src: 'mock://wide',
      width: 100,
      height: 100,
      mode: 'aspectFit',
    }])
    expect(canvas.context.drawImage).toHaveBeenLastCalledWith(expect.anything(), 0, 0, 200, 100, 0, 25, 100, 50)
  })

  it('图片围绕自身区域翻转', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, dpr: 1 })
    await poster.draw([{ type: 'image', src: 'mock://image', left: 20, width: 80, height: 40, flipX: true }])
    expect(canvas.context.translate).toHaveBeenCalledWith(120, 0)
    expect(canvas.context.scale).toHaveBeenCalledWith(-1, 1)
  })
})
