import { expect, test } from '@playwright/test'

test('生产基础路径加载页面、沙箱、Monaco 和内置图片', async ({ page }) => {
  const responses: { status: number, url: string }[] = []
  page.on('response', response => responses.push({ status: response.status(), url: response.url() }))

  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()
  await expect(page.locator('.monaco-editor')).toBeVisible()
  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))
  expect(frame).toBeTruthy()
  await expect(frame!.locator('canvas')).toBeVisible()
  await expect.poll(() => responses.some(item => item.url.endsWith('/CanvasPoster/sample.png'))).toBe(true)

  const sameOrigin = responses.filter(item => item.url.startsWith('http://127.0.0.1:4173/'))
  expect(sameOrigin.every(item => new URL(item.url).pathname.startsWith('/CanvasPoster/'))).toBe(true)
  expect(sameOrigin.filter(item => item.status >= 400)).toEqual([])
  expect(sameOrigin.some(item => item.url.endsWith('/CanvasPoster/preview.html'))).toBe(true)
  expect(sameOrigin.some(item => item.url.endsWith('/CanvasPoster/assets/preview-runtime.js'))).toBe(true)
})

test('在隔离沙箱中绘制完整示例', async ({ page }) => {
  await page.goto('/CanvasPoster/')

  await expect(page.getByText('预览已更新')).toBeVisible()
  await expect(page.getByText('元素与图层')).toBeVisible()
  await expect(page.locator('iframe[title="CanvasPoster 海报预览"]')).toHaveAttribute('sandbox', 'allow-scripts')

  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))
  expect(frame).toBeTruthy()
  const canvas = frame!.locator('canvas')
  await expect(canvas).toBeVisible()
  expect((await canvas.screenshot()).byteLength).toBeGreaterThan(10_000)
})

test('沙箱配置不能伪造预览协议消息', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.evaluate(source => navigator.clipboard.writeText(source), `[
    {
      type: 'rect',
      width: (() => {
        globalThis.evaluationCount = (globalThis.evaluationCount ?? 0) + 1
        for (let revision = 0; revision < 20; revision++) {
          parent.postMessage({
            channel: 'canvas-poster-playground',
            type: 'selected',
            revision,
            index: 0,
          }, '*')
        }
        if (globalThis.evaluationCount === 1)
          parent.postMessage({ channel: 'canvas-poster-playground', type: 'ready' }, '*')
        return 750
      })(),
      height: 1000,
      backgroundColor: '#e05a47',
    },
  ]`)
  await page.keyboard.press('Control+V')
  await expect(page.getByText('预览已更新')).toBeVisible()
  await page.waitForTimeout(400)

  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  expect(await frame.evaluate(() => Reflect.get(globalThis, 'evaluationCount'))).toBe(1)
  await expect(page.getByRole('button', { name: 'rect 1 rect', exact: true })).toHaveAttribute('aria-pressed', 'false')
})

test('实时编辑、诊断并复制配置表达式', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.insertText('[')
  await expect(page.getByText('配置表达式有误')).toBeVisible()
  await expect(page.getByRole('button', { name: '复制配置' })).toBeDisabled()

  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 'rect', width: missingVariable }]")
  await expect(page.getByText('配置表达式有误')).toBeVisible()
  await expect(page.locator('.layer-list li')).toHaveCount(5)
  await expect(page.getByRole('button', { name: '复制配置' })).toBeDisabled()

  await page.reload()
  await expect(page.getByText('预览已更新')).toBeVisible()
  await expect(page.locator('.layer-list li')).toHaveCount(5)

  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 're' + 'ct', width: 750, height: 1000, backgroundColor: '#e05a47' }]")
  await expect(page.getByText('预览已更新')).toBeVisible()
  await expect(page.getByRole('button', { name: 'rect 1 rect', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '复制配置' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("type: 're' + 'ct'")
})

test('连续异步绘制只提交最新修订的诊断', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()
  const sample = await page.request.get('http://127.0.0.1:4173/CanvasPoster/sample.png')
  const sampleBody = await sample.body()
  await page.route('**/slow.png', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 700))
    await route.fulfill({ body: sampleBody, contentType: 'image/png' })
  })

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.evaluate(source => navigator.clipboard.writeText(source), `[
    { type: 'image', src: './slow.png', width: 100, height: 100 },
    { type: 'line', points: [[0, 0]] },
  ]`)
  await page.keyboard.press('Control+V')
  await expect(page.getByText('正在准备预览')).toBeVisible()

  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 'rect', width: 750, height: 1000, backgroundColor: '#e05a47' }]")
  await expect(page.getByText('预览已更新')).toBeVisible()
  await page.waitForTimeout(300)
  await expect(page.getByText('预览已更新')).toBeVisible()
  await expect(page.locator('.diagnostics')).toHaveCount(0)
})

test('按元素类型提示属性并将未知属性标为非阻断警告', async ({ page }) => {
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 'image', src: './sample.png', unknownOption: true }]")
  await expect(page.getByText('未知的 image 属性：unknownOption')).toBeVisible()
  await expect(page.getByText('预览已更新')).toBeVisible()
  await expect(page.getByRole('button', { name: '复制配置' })).toBeEnabled()

  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.type(',')
  await expect(page.locator('.suggest-widget').getByText('mode', { exact: true })).toBeVisible()
  await expect(page.locator('.suggest-widget').getByText('content', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.keyboard.type('mode:')
  await expect(page.locator('.suggest-widget').getByText('aspectFill', { exact: true })).toBeVisible()
  await page.locator('.suggest-widget').getByText('aspectFill', { exact: true }).click()
  await expect(page.getByText('预览已更新')).toBeVisible()

  await page.getByRole('button', { name: '格式化配置' }).click()
  await editor.click()
  await page.keyboard.press('Control+Home')
  await editor.getByText('src', { exact: true }).click()
  await page.keyboard.press('Control+K')
  await page.keyboard.press('Control+I')
  await expect(page.locator('.monaco-hover').getByText('图片 URL、Data URL 或站点内相对路径。')).toBeVisible()

  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 'ellipse' }]")
  await expect(page.getByText('预览已更新')).toBeVisible()
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.type(',')
  await expect(page.locator('.suggest-widget').getByText('backgroundColor', { exact: true })).toBeVisible()
  await expect(page.locator('.suggest-widget').getByText('borderRadius', { exact: true })).toHaveCount(0)
})

test('添加、选择、键盘排序、拖拽和删除图层', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const labels = page.locator('.layer-select span')
  await expect(labels).toHaveText(['text 2', 'line 1', 'text 1', 'image 1', 'page'])

  for (const type of ['矩形', '文本', '图片', '线条'])
    await page.getByRole('button', { name: type, exact: true }).click()
  await expect(labels).toHaveCount(9)
  await expect(labels.first()).toHaveText('line 2')
  await expect(page.getByRole('button', { name: 'line 2 line', exact: true })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: '下移 line 2' }).click()
  await expect(labels.nth(1)).toHaveText('line 2')
  await page.getByRole('button', { name: '上移 line 2' }).click()
  await expect(labels.first()).toHaveText('line 2')

  await page.locator('.layer-list li').first().dragTo(page.locator('.layer-list li').nth(2))
  await expect(labels.nth(2)).toHaveText('line 2')
  await page.getByRole('button', { name: '删除 line 2' }).click()
  await expect(labels).toHaveCount(8)
  await expect(page.getByText('选择一个图层以编辑配置')).toBeVisible()
  await expect(page.getByText('预览已更新')).toBeVisible()

  await page.getByRole('button', { name: '复制配置' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied.match(/type: 'line'/g)).toHaveLength(1)
})

test('跨图层警告与预览命中选择保留原回调', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.evaluate(source => navigator.clipboard.writeText(source), `[
    { type: 'rect', id: 'same', width: 750, height: 1000, backgroundColor: '#e05a47' },
    { type: 'rect', id: 'same', relativeTo: 'missing', width: 300, height: 300 },
  ]`)
  await page.keyboard.press('Control+V')
  await expect(page.locator('.diagnostics')).toContainText('重复的 id：same')
  await expect(page.locator('.diagnostics')).toContainText('relativeTo 无法唯一引用：missing')
  await expect(page.getByRole('button', { name: '复制配置' })).toBeEnabled()

  await editor.click()
  await page.keyboard.press('Control+A')
  await page.evaluate(source => navigator.clipboard.writeText(source), `[
    {
      type: 'rect', id: 'bottom', width: 750, height: 1000, backgroundColor: '#e05a47',
      onClick() { globalThis.bottomClicked = 'yes' },
    },
    {
      type: 'rect', id: 'top', left: 100, top: 600, width: 200, height: 100, backgroundColor: '#16816c',
      onClick() { globalThis.topClicked = 'yes' },
    },
  ]`)
  await page.keyboard.press('Control+V')
  await expect(page.getByRole('button', { name: 'top rect', exact: true })).toBeVisible()
  await expect(page.getByText('预览已更新')).toBeVisible()

  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  const canvas = frame.locator('canvas')
  const canvasBox = (await canvas.boundingBox())!
  await canvas.click({ position: { x: canvasBox.width * 200 / 750, y: canvasBox.height * 650 / 1000 } })
  expect(await frame.evaluate(() => Reflect.get(globalThis, 'topClicked'))).toBe('yes')
  expect(await frame.evaluate(() => Reflect.get(globalThis, 'bottomClicked'))).toBeUndefined()
  await expect(page.getByRole('button', { name: 'top rect', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('添加、编辑、预览并复制椭圆配置', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 'rect', width: 750, height: 1000, backgroundColor: '#ffffff' }]")
  await expect(page.getByText('预览已更新')).toBeVisible()

  await page.getByRole('button', { name: '椭圆', exact: true }).click()
  await expect(page.getByRole('button', { name: 'ellipse 1 ellipse', exact: true })).toHaveAttribute('aria-pressed', 'true')

  await page.getByLabel('height', { exact: true }).fill('120')
  await page.getByLabel('height', { exact: true }).press('Tab')
  await page.getByLabel('backgroundColor', { exact: true }).fill('#ff0000')
  await page.getByLabel('border.lineWidth', { exact: true }).fill('3')
  await page.getByLabel('border.lineWidth', { exact: true }).press('Tab')
  await page.getByLabel('启用 border.lineColor').check()
  await page.getByLabel('border.lineColor', { exact: true }).fill('#112233')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  const pixels = await frame.evaluate(() => {
    const context = document.querySelector('canvas')!.getContext('2d')!
    return {
      center: [...context.getImageData(160, 100, 1, 1).data],
      corner: [...context.getImageData(41, 41, 1, 1).data],
    }
  })
  expect(pixels.center.slice(0, 3)).toEqual([255, 0, 0])
  expect(pixels.corner.slice(0, 3)).not.toEqual([255, 0, 0])

  await page.getByRole('button', { name: '复制配置' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain("type: 'ellipse'")
  expect(copied).toContain('height: 120')
  expect(copied).toContain("backgroundColor: '#ff0000'")
  expect(copied).toContain("lineColor: '#112233'")
})

test('通过表单编辑通用与矩形配置并保留代码值', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  await page.getByRole('button', { name: 'page rect', exact: true }).click()
  await expect(page.getByLabel('id', { exact: true })).toHaveValue('page')
  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  const canvas = frame.locator('canvas')
  const before = await canvas.screenshot()

  await page.getByLabel('id', { exact: true }).fill('canvas')
  await page.getByLabel('id', { exact: true }).press('Tab')
  await expect(page.getByRole('button', { name: 'canvas rect', exact: true })).toBeVisible()
  await page.getByLabel('left', { exact: true }).fill('0')
  await page.getByLabel('left', { exact: true }).press('Tab')
  await page.getByLabel('border.lineWidth', { exact: true }).fill('3')
  await page.getByLabel('border.lineWidth', { exact: true }).press('Tab')
  await page.getByLabel('启用 border.lineColor').check()
  await expect(page.getByLabel('border.lineColor', { exact: true })).toBeEnabled()
  await page.getByLabel('border.lineColor', { exact: true }).fill('#112233')
  await page.getByLabel('backgroundColor', { exact: true }).fill('#d8e8e3')
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false)

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.evaluate(source => navigator.clipboard.writeText(source), `[
    { type: 'rect', id: 'card', width: 300, height: 300, backgroundColor: '#ffffff' },
    {
      type: 'rect', id: 'child', relativeTo: 'card',
      left: 0, width: ({ parentWidth }) => parentWidth / 2,
      backgroundColor: (() => '#e05a47')(), custom: globalThis.foo?.bar,
    },
  ]`)
  await page.keyboard.press('Control+V')
  await expect(page.getByRole('button', { name: 'child rect', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'child rect', exact: true }).click()
  await expect(page.locator('#relative-to-options option[value="card"]')).toHaveCount(1)
  await expect(page.getByLabel('left', { exact: true })).toHaveValue('0')
  await expect(page.getByRole('spinbutton', { name: 'width', exact: true })).toHaveAttribute('placeholder', '由代码控制')

  await page.getByLabel('rotate', { exact: true }).fill('12')
  await page.getByLabel('rotate', { exact: true }).press('Tab')
  await page.getByLabel('relativeTo', { exact: true }).fill('missing')
  await page.getByLabel('relativeTo', { exact: true }).press('Tab')
  await expect(page.locator('.diagnostics')).toContainText('relativeTo 无法唯一引用：missing')
  await page.getByLabel('rotate', { exact: true }).fill('')
  await page.getByLabel('rotate', { exact: true }).press('Tab')

  await page.getByRole('button', { name: '复制配置' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('({ parentWidth }) => parentWidth / 2')
  expect(copied).toContain("backgroundColor: (() => '#e05a47')()")
  expect(copied).toContain('custom: globalThis.foo?.bar')
  expect(copied).not.toContain('rotate:')
})

test('通过表单编辑文本排版并保留富文本和函数值', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()
  await page.getByRole('button', { name: 'text 1 text', exact: true }).click()

  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  const canvas = frame.locator('canvas')
  const before = await canvas.screenshot()
  await page.getByLabel('content', { exact: true }).fill('文本表单实时预览')
  await page.getByLabel('content', { exact: true }).press('Tab')
  await page.getByLabel('fontSize', { exact: true }).fill('44')
  await page.getByLabel('fontSize', { exact: true }).press('Tab')
  await page.getByLabel('fontFamily', { exact: true }).fill('Arial')
  await page.getByLabel('fontFamily', { exact: true }).press('Tab')
  await page.getByRole('combobox', { name: 'fontWeight', exact: true }).selectOption('bold')
  await page.getByRole('combobox', { name: 'fontStyle', exact: true }).selectOption('italic')
  await page.getByLabel('color', { exact: true }).fill('#1d4f46')
  await page.getByLabel('lineHeight', { exact: true }).fill('56')
  await page.getByLabel('lineHeight', { exact: true }).press('Tab')
  await page.getByLabel('letterSpacing', { exact: true }).fill('0')
  await page.getByLabel('letterSpacing', { exact: true }).press('Tab')
  await page.getByLabel('wordSpacing', { exact: true }).fill('6')
  await page.getByLabel('wordSpacing', { exact: true }).press('Tab')
  await page.getByRole('combobox', { name: 'textAlign', exact: true }).selectOption('center')
  await page.getByLabel('lineClamp', { exact: true }).fill('2')
  await page.getByLabel('lineClamp', { exact: true }).press('Tab')
  await page.getByLabel('ellipsisContent', { exact: true }).fill('…')
  await page.getByLabel('ellipsisContent', { exact: true }).press('Tab')
  await page.getByRole('combobox', { name: 'textDecoration', exact: true }).selectOption('underline')
  await page.getByLabel('启用 backgroundColor').check()
  await expect(page.getByLabel('backgroundColor', { exact: true })).toBeEnabled()
  await page.getByLabel('backgroundColor', { exact: true }).fill('#e8f0ed')
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false)

  await page.getByRole('button', { name: '复制配置' }).click()
  let copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain("fontWeight: 'bold'")
  expect(copied).toContain('letterSpacing: 0')
  expect(copied).toContain("textAlign: 'center'")

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.evaluate(source => navigator.clipboard.writeText(source), `[
    {
      type: 'text',
      content: [{ content: '富文本', color: '#e05a47' }, { content: '片段', fontWeight: 'bold' }],
      width: ({ parentWidth }) => parentWidth - 80,
      lineHeight: fontHeight => fontHeight * 1.5,
      color: (() => '#172a2f')(),
      strokeProps: { lineWidth: 2, lineDash: [2, 2] },
    },
  ]`)
  await page.keyboard.press('Control+V')
  await expect(page.locator('.layer-list li')).toHaveCount(1)
  await page.getByRole('button', { name: 'text 1 text', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'content', exact: true })).toHaveAttribute('placeholder', '由代码控制')
  await page.getByLabel('letterSpacing', { exact: true }).fill('0')
  await page.getByLabel('letterSpacing', { exact: true }).press('Tab')
  await page.getByRole('button', { name: '复制配置' }).click()
  copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain("content: '富文本'")
  expect(copied).toContain('lineHeight: (fontHeight) => fontHeight * 1.5')
  expect(copied).toContain('strokeProps:')
  expect(copied).toContain('letterSpacing: 0')
})

test('通过表单编辑图片并从加载失败中恢复', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()
  await page.getByRole('button', { name: 'image 1 image', exact: true }).click()
  await expect(page.getByLabel('src', { exact: true })).toHaveValue('./sample.png')

  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  const canvas = frame.locator('canvas')
  const before = await canvas.screenshot()
  await page.getByLabel('sourceX', { exact: true }).fill('0')
  await page.getByLabel('sourceX', { exact: true }).press('Tab')
  await page.getByLabel('sourceY', { exact: true }).fill('0')
  await page.getByLabel('sourceY', { exact: true }).press('Tab')
  await page.getByLabel('sourceWidth', { exact: true }).fill('640')
  await page.getByLabel('sourceWidth', { exact: true }).press('Tab')
  await page.getByLabel('sourceHeight', { exact: true }).fill('480')
  await page.getByLabel('sourceHeight', { exact: true }).press('Tab')
  await page.getByRole('combobox', { name: 'mode', exact: true }).selectOption('aspectFit')
  await page.getByRole('checkbox', { name: 'flipX', exact: true }).check()
  await page.getByRole('checkbox', { name: 'flipY', exact: true }).check()
  await page.getByLabel('borderRadius', { exact: true }).fill('12')
  await page.getByLabel('borderRadius', { exact: true }).press('Tab')
  await page.getByLabel('border.lineWidth', { exact: true }).fill('2')
  await page.getByLabel('border.lineWidth', { exact: true }).press('Tab')
  await page.getByLabel('启用 border.lineColor').check()
  await expect(page.getByLabel('border.lineColor', { exact: true })).toBeEnabled()
  await page.getByLabel('border.lineColor', { exact: true }).fill('#172a2f')
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false)

  await page.getByLabel('src', { exact: true }).fill('./missing.png')
  await page.getByLabel('src', { exact: true }).press('Tab')
  await expect(page.getByText('预览绘制失败')).toBeVisible()
  await expect(page.locator('.diagnostics')).toContainText('./missing.png 图片加载失败')
  await expect(page.getByLabel('src', { exact: true })).toHaveValue('./missing.png')
  await page.getByLabel('src', { exact: true }).fill('./sample.png')
  await page.getByLabel('src', { exact: true }).press('Tab')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.evaluate(source => navigator.clipboard.writeText(source), `[
    {
      type: 'image', src: './sample.png',
      width: ({ parentWidth }) => parentWidth / 2,
      sourceX: ({ intrinsicWidth }) => intrinsicWidth / 4,
      border: { lineWidth: 2, lineColor: (() => '#e05a47')(), lineDash: [4, 2] },
    },
  ]`)
  await page.keyboard.press('Control+V')
  await expect(page.locator('.layer-list li')).toHaveCount(1)
  await page.getByRole('button', { name: 'image 1 image', exact: true }).click()
  await expect(page.getByRole('spinbutton', { name: 'sourceX', exact: true })).toHaveAttribute('placeholder', '由代码控制')
  await page.getByRole('combobox', { name: 'mode', exact: true }).selectOption('aspectFill')
  await page.getByRole('checkbox', { name: 'flipX', exact: true }).check()
  await page.getByRole('button', { name: '复制配置' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('({ intrinsicWidth }) => intrinsicWidth / 4')
  expect(copied).toContain("lineColor: (() => '#e05a47')()")
  expect(copied).toContain('lineDash: [4, 2]')
  expect(copied).toContain("mode: 'aspectFill'")
  expect(copied).toContain('flipX: true')
})

test('通过表单编辑线条点列表、样式并修复无效路径', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()
  await page.getByRole('button', { name: 'line 1 line', exact: true }).click()
  await expect(page.locator('.point-row')).toHaveCount(2)
  await expect(page.getByLabel('点 1 X')).toHaveValue('48')

  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  const canvas = frame.locator('canvas')
  const before = await canvas.screenshot()
  await page.getByRole('button', { name: '添加点' }).click()
  await expect(page.locator('.point-row')).toHaveCount(3)
  await page.getByLabel('点 3 X').fill('400')
  await page.getByLabel('点 3 X').press('Tab')
  await page.getByLabel('点 3 Y').fill('900')
  await page.getByLabel('点 3 Y').press('Tab')
  await page.getByRole('button', { name: '上移点 3' }).click()
  await expect(page.getByLabel('点 2 X')).toHaveValue('400')
  await page.getByRole('button', { name: '删除点 1' }).click()
  await expect(page.locator('.point-row')).toHaveCount(2)

  await page.getByRole('checkbox', { name: 'closePath', exact: true }).check()
  await page.getByLabel('启用 backgroundColor').check()
  await expect(page.getByLabel('backgroundColor', { exact: true })).toBeEnabled()
  await page.getByLabel('backgroundColor', { exact: true }).fill('#d8e8e3')
  await page.getByLabel('lineWidth', { exact: true }).fill('6')
  await page.getByLabel('lineWidth', { exact: true }).press('Tab')
  await page.getByLabel('lineColor', { exact: true }).fill('#1d4f46')
  await page.getByRole('textbox', { name: 'lineDash', exact: true }).fill('8, 4')
  await page.getByRole('textbox', { name: 'lineDash', exact: true }).press('Tab')
  await page.getByLabel('lineDashOffset', { exact: true }).fill('0')
  await page.getByLabel('lineDashOffset', { exact: true }).press('Tab')
  await page.getByRole('combobox', { name: 'lineCap', exact: true }).selectOption('round')
  await page.getByRole('combobox', { name: 'lineJoin', exact: true }).selectOption('bevel')
  await page.getByLabel('miterLimit', { exact: true }).fill('8')
  await page.getByLabel('miterLimit', { exact: true }).press('Tab')
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false)

  await page.getByRole('button', { name: '删除点 2' }).click()
  await expect(page.locator('.point-row')).toHaveCount(1)
  await expect(page.getByText('预览绘制失败')).toBeVisible()
  await expect(page.locator('.diagnostics')).toContainText('line points 参数错误')
  await page.getByRole('button', { name: '添加点' }).click()
  await expect(page.locator('.point-row')).toHaveCount(2)
  await expect(page.getByText('预览已更新')).toBeVisible()

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.evaluate(source => navigator.clipboard.writeText(source), `[
    {
      type: 'line',
      points: [[0, 0], [({ parentWidth }) => parentWidth, 100]],
      backgroundColor: (() => '#d8e8e3')(),
      lineColor: '#172a2f',
    },
  ]`)
  await page.keyboard.press('Control+V')
  await expect(page.locator('.layer-list li')).toHaveCount(1)
  await page.getByRole('button', { name: 'line 1 line', exact: true }).click()
  await expect(page.getByText('点列表由代码控制')).toBeVisible()
  await page.getByLabel('lineWidth', { exact: true }).fill('0')
  await page.getByLabel('lineWidth', { exact: true }).press('Tab')
  await page.getByRole('combobox', { name: 'lineCap', exact: true }).selectOption('square')
  await page.getByRole('button', { name: '复制配置' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('({ parentWidth }) => parentWidth')
  expect(copied).toContain("backgroundColor: (() => '#d8e8e3')()")
  expect(copied).toContain('lineWidth: 0')
  expect(copied).toContain("lineCap: 'square'")
})

test('添加并编辑连续混合曲线后预览与复制配置同步', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  await page.getByRole('button', { name: '曲线', exact: true }).click()
  await expect(page.getByRole('button', { name: 'curve 1 curve', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.curve-segment')).toHaveCount(2)
  await expect(page.getByLabel('曲线起点 X')).toHaveValue('40')

  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  const canvas = frame.locator('canvas')
  const before = await canvas.screenshot()

  await page.getByRole('button', { name: '添加曲线段' }).click()
  await expect(page.locator('.curve-segment')).toHaveCount(3)
  await expect(page.getByLabel('曲线段 3 控制点 X')).toHaveValue('460')
  await page.getByLabel('曲线段 3 终点 Y').fill('260')
  await page.getByLabel('曲线段 3 终点 Y').press('Tab')
  await page.getByRole('combobox', { name: '曲线段 1 类型' }).selectOption('cubic')
  await expect(page.getByLabel('曲线段 1 控制点 1 X')).toHaveValue('120')
  await expect(page.getByLabel('曲线段 1 控制点 2 X')).toHaveValue('120')
  await page.getByRole('button', { name: '上移曲线段 3' }).click()
  await page.getByRole('button', { name: '删除曲线段 3' }).click()
  await expect(page.locator('.curve-segment')).toHaveCount(2)

  await page.getByRole('checkbox', { name: 'closePath', exact: true }).check()
  await page.getByLabel('启用 backgroundColor').check()
  await page.getByLabel('backgroundColor', { exact: true }).fill('#d8e8e3')
  await page.getByLabel('lineWidth', { exact: true }).fill('6')
  await page.getByLabel('lineWidth', { exact: true }).press('Tab')
  await page.getByLabel('lineColor', { exact: true }).fill('#1d4f46')
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false)

  await page.getByRole('button', { name: '复制配置' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain("type: 'curve'")
  expect(copied).toContain("type: 'cubic'")
  expect(copied).toContain('closePath: true')
  expect(copied).toContain('lineWidth: 6')

  await page.getByRole('button', { name: '删除曲线段 2' }).click()
  await page.getByRole('button', { name: '删除曲线段 1' }).click()
  await expect(page.getByText('预览绘制失败')).toBeVisible()
  await expect(page.locator('.diagnostics')).toContainText('segments 必须是非空数组')
  await page.getByRole('button', { name: '添加曲线段' }).click()
  await expect(page.getByText('预览已更新')).toBeVisible()

  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.evaluate(source => navigator.clipboard.writeText(source), `[
    {
      type: 'curve',
      start: [({ parentWidth }) => parentWidth / 10, 80],
      segments: [{ type: 'quadratic', control: [120, 20], end: [({ parentWidth }) => parentWidth / 2, 80] }],
      lineColor: '#172a2f',
    },
  ]`)
  await page.keyboard.press('Control+V')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('canvas-poster-playground'))).toContain('parentWidth')
  await expect(page.getByText('预览已更新')).toBeVisible()
  await page.getByRole('button', { name: 'curve 1 curve', exact: true }).click()
  await expect(page.getByText('起点由代码控制')).toBeVisible()
  await expect(page.getByText('曲线段由代码控制')).toBeVisible()
  await page.getByLabel('lineWidth', { exact: true }).fill('4')
  await page.getByLabel('lineWidth', { exact: true }).press('Tab')
  await page.getByRole('button', { name: '复制配置' }).click()
  const codeControlled = await page.evaluate(() => navigator.clipboard.readText())
  expect(codeControlled).toContain('({ parentWidth }) => parentWidth / 10')
  expect(codeControlled).toContain('({ parentWidth }) => parentWidth / 2')
  expect(codeControlled).toContain('lineWidth: 4')
})

test('曲线段提供嵌套代码提示并从无效配置恢复', async ({ page }) => {
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()
  const editor = page.locator('.monaco-editor')

  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 'curve', start: [0, 40], segments: [{ type: 'quadratic' }] }]")
  await page.keyboard.press('Control+End')
  for (let index = 0; index < 5; index++)
    await page.keyboard.press('ArrowLeft')
  await page.keyboard.type(',')
  await expect(page.locator('.suggest-widget').getByText('control', { exact: true })).toBeVisible()
  await expect(page.locator('.suggest-widget').getByText('control1', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 'curve', start: [0, 40], segments: [{ type: 'cubic' }] }]")
  await page.keyboard.press('Control+End')
  for (let index = 0; index < 5; index++)
    await page.keyboard.press('ArrowLeft')
  await page.keyboard.type(',')
  await expect(page.locator('.suggest-widget').getByText('control1', { exact: true })).toBeVisible()
  await expect(page.locator('.suggest-widget').getByText('control2', { exact: true })).toBeVisible()
  await expect(page.locator('.suggest-widget').getByText('control', { exact: true })).toHaveCount(0)

  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 'curve', start: [0, 40], segments: [{ type: 'quadratic', end: [80, 40] }] }]")
  await expect(page.getByText('预览绘制失败')).toBeVisible()
  await expect(page.locator('.diagnostics')).toContainText('segments[0].control')

  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.insertText("[{ type: 'curve', start: [0, 40], segments: [{ type: 'quadratic', control: [40, 0], end: [80, 40] }], lineWidth: 4 }]")
  await expect(page.getByText('预览已更新')).toBeVisible()
  await expect(page.locator('.diagnostics')).toHaveCount(0)
  await page.getByRole('button', { name: '格式化配置' }).click()
  await editor.getByText('control', { exact: true }).click()
  await page.keyboard.press('Control+K')
  await page.keyboard.press('Control+I')
  await expect(page.locator('.monaco-hover').getByText('二次贝塞尔控制点 [x, y]。')).toBeVisible()
})

test('持久化有效工作状态、控制画布并安全重置', async ({ page }) => {
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()
  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  const canvas = frame.locator('canvas')

  await page.getByLabel('逻辑宽度').fill('600')
  await page.getByLabel('逻辑宽度').press('Tab')
  await page.getByLabel('逻辑高度').fill('800')
  await page.getByLabel('逻辑高度').press('Tab')
  await expect(page.getByLabel('逻辑宽度')).toHaveValue('600')
  await expect(page.getByLabel('逻辑高度')).toHaveValue('800')
  await expect(canvas).toHaveAttribute('width', '600')
  await expect(canvas).toHaveAttribute('height', '800')
  await canvas.evaluate(element => element.setAttribute('data-preview-instance', 'stable'))

  await page.getByLabel('逻辑宽度').fill('0')
  await page.getByLabel('逻辑宽度').press('Tab')
  await expect(page.locator('.diagnostics')).toContainText('画布宽高必须是 1 到 10000 之间的数字')
  await expect(canvas).toHaveAttribute('width', '600')
  await expect(canvas).toHaveAttribute('height', '800')
  await expect(canvas).toHaveAttribute('data-preview-instance', 'stable')
  await page.getByLabel('逻辑宽度').fill('600')
  await page.getByLabel('逻辑宽度').press('Tab')

  const beforeDebug = await canvas.screenshot()
  await page.getByRole('checkbox', { name: '调试框' }).check()
  await expect.poll(async () => (await canvas.screenshot()).equals(beforeDebug)).toBe(false)
  await expect(page.getByLabel(/DPR/)).toHaveCount(0)

  await page.getByRole('button', { name: '矩形', exact: true }).click()
  await expect(page.locator('.layer-list li')).toHaveCount(6)
  const editor = page.locator('.monaco-editor')
  await editor.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.insertText('[')
  await expect(page.getByText('配置表达式有误')).toBeVisible()

  await page.reload()
  await expect(page.getByText('预览已更新')).toBeVisible()
  await expect(page.locator('.layer-list li')).toHaveCount(6)
  await expect(page.getByLabel('逻辑宽度')).toHaveValue('600')
  await expect(page.getByLabel('逻辑高度')).toHaveValue('800')
  await expect(page.getByRole('checkbox', { name: '调试框' })).not.toBeChecked()

  page.once('dialog', dialog => dialog.dismiss())
  await page.getByRole('button', { name: '重置 Playground' }).click()
  await expect(page.locator('.layer-list li')).toHaveCount(6)
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '重置 Playground' }).click()
  await expect(page.locator('.layer-list li')).toHaveCount(5)
  await expect(page.getByLabel('逻辑宽度')).toHaveValue('750')
  await expect(page.getByLabel('逻辑高度')).toHaveValue('1000')
  await expect(page.getByText('预览已更新')).toBeVisible()

  await page.reload()
  await expect(page.locator('.layer-list li')).toHaveCount(5)
  await expect(page.getByLabel('逻辑宽度')).toHaveValue('750')
  await expect(page.getByText('预览已更新')).toBeVisible()
})

test('桌面三栏保持同时可用且互不重叠', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  await expect(page.locator('.mobile-tabs')).toBeHidden()
  const layers = page.locator('#layers-panel')
  const preview = page.locator('#preview-panel')
  const inspector = page.locator('.inspector')
  await expect(layers).toBeVisible()
  await expect(preview).toBeVisible()
  await expect(page.locator('#config-panel')).toBeVisible()
  await expect(page.locator('#code-panel')).toBeVisible()
  await expect(preview.locator('.panel-heading .canvas-controls')).toBeVisible()
  await expect(preview.getByText('750 × 1000')).toHaveCount(0)
  await expect(preview.locator('.canvas-controls')).toContainText('宽高调试框重置')
  const scrollbars = await page.evaluate(() => ({
    nativeThumb: getComputedStyle(document.querySelector('#config-panel')!, '::-webkit-scrollbar-thumb').backgroundColor,
    nativeTrack: getComputedStyle(document.querySelector('#config-panel')!, '::-webkit-scrollbar-track').backgroundColor,
    nativeWidth: getComputedStyle(document.querySelector('#config-panel')!, '::-webkit-scrollbar').width,
    monacoWidth: getComputedStyle(document.querySelector('.monaco-scrollable-element > .scrollbar.vertical')!).width,
  }))
  expect(scrollbars).toEqual({
    nativeThumb: 'rgb(139, 152, 155)',
    nativeTrack: 'rgba(0, 0, 0, 0)',
    nativeWidth: '6px',
    monacoWidth: '6px',
  })

  const [layersBox, previewBox, inspectorBox] = await Promise.all([
    layers.boundingBox(),
    preview.boundingBox(),
    inspector.boundingBox(),
  ])
  expect(layersBox!.x + layersBox!.width).toBeLessThanOrEqual(previewBox!.x)
  expect(previewBox!.x + previewBox!.width).toBeLessThanOrEqual(inspectorBox!.x)

  await page.getByRole('button', { name: 'text 2 text', exact: true }).click()
  const layout = await page.evaluate(() => {
    const config = document.querySelector<HTMLElement>('#config-panel')!
    return {
      documentWidth: document.documentElement.scrollWidth,
      documentHeight: document.documentElement.scrollHeight,
      viewportWidth: document.documentElement.clientWidth,
      viewportHeight: document.documentElement.clientHeight,
      configHeight: config.clientHeight,
      configScrollHeight: config.scrollHeight,
      configOverflow: getComputedStyle(config).overflowY,
    }
  })
  expect(layout.documentWidth).toBe(layout.viewportWidth)
  expect(layout.documentHeight).toBe(layout.viewportHeight)
  expect(layout.configScrollHeight).toBeGreaterThan(layout.configHeight)
  expect(layout.configOverflow).toBe('auto')

  const frame = page.frames().find(item => item.url().endsWith('/preview.html'))!
  const canvasLayout = await frame.locator('canvas').evaluate((canvas) => {
    const bounds = canvas.getBoundingClientRect()
    return { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom, width: innerWidth, height: innerHeight }
  })
  expect(canvasLayout.left).toBeGreaterThanOrEqual(0)
  expect(canvasLayout.top).toBeGreaterThanOrEqual(0)
  expect(canvasLayout.right).toBeLessThanOrEqual(canvasLayout.width)
  expect(canvasLayout.bottom).toBeLessThanOrEqual(canvasLayout.height)
})

test('右侧面板支持收起展开和拖动调整高度', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const configPanel = page.locator('#config-panel')
  const codePanel = page.locator('#code-panel')
  await page.getByRole('button', { name: '收起元素配置' }).click()
  await expect(configPanel).toHaveCSS('height', '45px')
  await expect(page.getByRole('button', { name: '展开元素配置' })).toBeVisible()
  await page.getByRole('button', { name: '展开元素配置' }).click()

  await page.getByRole('button', { name: '收起JavaScript 配置' }).click()
  await expect(codePanel).toHaveCSS('height', '45px')
  await expect(page.getByRole('button', { name: '展开JavaScript 配置' })).toBeVisible()
  await page.getByRole('button', { name: '展开JavaScript 配置' }).click()

  const before = (await configPanel.boundingBox())!
  const separator = page.getByRole('separator', { name: '调整元素配置和 JavaScript 配置高度' })
  const separatorBox = (await separator.boundingBox())!
  await page.mouse.move(separatorBox.x + separatorBox.width / 2, separatorBox.y + separatorBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(separatorBox.x + separatorBox.width / 2, separatorBox.y + 120)
  await page.mouse.up()
  const after = (await configPanel.boundingBox())!
  expect(after.height).toBeGreaterThan(before.height + 80)

  const layout = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    documentHeight: document.documentElement.scrollHeight,
    viewportWidth: document.documentElement.clientWidth,
    viewportHeight: document.documentElement.clientHeight,
  }))
  expect(layout.documentWidth).toBe(layout.viewportWidth)
  expect(layout.documentHeight).toBe(layout.viewportHeight)
})

test('窄屏四标签页支持完整键盘工作流', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/CanvasPoster/')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const tabs = page.getByRole('tab')
  await expect(tabs).toHaveCount(4)
  await expect(page.locator('#layers-panel')).toBeVisible()
  await expect(page.locator('#preview-panel')).toBeHidden()
  await expect(page.locator('#config-panel')).toBeHidden()
  await expect(page.locator('#code-panel')).toBeHidden()

  const curveButton = page.getByRole('button', { name: '曲线', exact: true })
  await curveButton.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.layer-list li')).toHaveCount(6)
  await expect(page.getByRole('button', { name: 'curve 1 curve', exact: true })).toHaveAttribute('aria-pressed', 'true')

  const configTab = page.getByRole('tab', { name: '配置' })
  await configTab.focus()
  await page.keyboard.press('Enter')
  await expect(configTab).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('#config-panel')).toBeVisible()
  await page.getByRole('button', { name: '添加曲线段' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.curve-segment')).toHaveCount(3)
  await page.getByLabel('曲线段 3 终点 Y').fill('260')
  await page.getByLabel('曲线段 3 终点 Y').press('Tab')
  await expect(page.getByText('预览已更新')).toBeVisible()

  const previewTab = page.getByRole('tab', { name: '预览' })
  await previewTab.focus()
  await page.keyboard.press('Space')
  await expect(page.locator('#preview-panel')).toBeVisible()
  await expect(page.locator('iframe[title="CanvasPoster 海报预览"]')).toBeVisible()

  const codeTab = page.getByRole('tab', { name: '代码' })
  await codeTab.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#code-panel')).toBeVisible()
  await page.getByRole('button', { name: '复制配置' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("type: 'curve'")
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('end: [500, 260]')

  const layersTab = page.getByRole('tab', { name: '图层' })
  await layersTab.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '下移 curve 1' }).click()
  await expect(page.getByRole('button', { name: 'curve 1 curve', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await configTab.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.curve-segment')).toHaveCount(3)
  await layersTab.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '删除 curve 1' }).click()
  await expect(page.locator('.layer-list li')).toHaveCount(5)

  const layout = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    documentHeight: document.documentElement.scrollHeight,
    viewportWidth: document.documentElement.clientWidth,
    viewportHeight: document.documentElement.clientHeight,
    visiblePanels: [...document.querySelectorAll<HTMLElement>('.tab-panel')]
      .filter(panel => getComputedStyle(panel).display !== 'none')
      .map(panel => panel.id),
  }))
  expect(layout.documentWidth).toBe(layout.viewportWidth)
  expect(layout.documentHeight).toBe(layout.viewportHeight)
  expect(layout.visiblePanels).toEqual(['layers-panel'])
})
