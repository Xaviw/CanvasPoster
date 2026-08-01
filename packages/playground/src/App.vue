<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { Braces, Check, ChevronDown, ChevronRight, ChevronUp, Circle, Code2, Copy, Eye, GripVertical, Image, Layers3, Minus, RotateCcw, SlidersHorizontal, Spline, Square, Trash2, Type } from 'lucide-vue-next'
import ElementConfigForm from './components/ElementConfigForm.vue'
import { addLayer, getLayerDiagnostics, moveLayer, readLayers, removeLayer, reorderLayer } from './config/layers'
import type { Layer, LayerType } from './config/layers'
import { setElementProperty } from './config/properties'
import type { FormValue } from './config/properties'
import { getSchemaDiagnostics } from './config/schema'
import { getSourceDiagnostic, normalizeConfigSource } from './config/source'
import type { SourceDiagnostic } from './config/source'
import { isPreviewResponse, MESSAGE_CHANNEL } from './shared/messages'
import type { LayerProjection, PreviewResponse } from './shared/messages'
import { isCanvasSize, loadState, resetState, saveState } from './state'

const CodeEditor = defineAsyncComponent(() => import('./components/CodeEditor.vue'))
const initialState = loadState()

const frame = ref<HTMLIFrameElement>()
const status = ref<'loading' | 'rendered' | 'failed' | 'invalid'>('loading')
const source = ref(initialState.source)
const canvasWidth = ref(initialState.width)
const canvasHeight = ref(initialState.height)
const canvasWidthInput = ref(String(initialState.width))
const canvasHeightInput = ref(String(initialState.height))
const canvasSizeDiagnostic = ref<string>()
const debug = ref(false)
const activeTab = ref<'layers' | 'preview' | 'config' | 'code'>('layers')
const sourceDiagnostics = ref<SourceDiagnostic[]>([])
const runtimeDiagnostics = ref<string[]>([])
const revision = ref(0)
const sourceEvaluated = ref(false)
const copied = ref(false)
const layers = ref<Layer[]>([])
const selectedLayerKey = ref<string>()
const draggingLayerKey = ref<string>()
const mutating = ref(false)
const inspector = ref<HTMLElement>()
const configExpanded = ref(true)
const codeExpanded = ref(true)
const inspectorRatio = ref(0.36)
const resizingInspector = ref(false)
let frameReady = false
let previewPort: MessagePort | undefined
let updateTimer: ReturnType<typeof setTimeout> | undefined
let layerChangeQueue = Promise.resolve()
let pendingLayerChanges = 0
let pendingLayerSelection: { revision: number, select: number | 'last' | 'clear' } | undefined
const previewUrl = `${import.meta.env.BASE_URL}preview.html`
const visualLayers = computed(() => [...layers.value].reverse())
const selectedLayer = computed(() => layers.value.find(layer => layer.key === selectedLayerKey.value))
const relativeIds = computed(() => {
  const counts = new Map<string, number>()
  layers.value.forEach((layer) => {
    if (layer.id)
      counts.set(layer.id, (counts.get(layer.id) ?? 0) + 1)
  })
  return layers.value
    .filter(layer => layer.key !== selectedLayerKey.value && layer.id && counts.get(layer.id) === 1)
    .map(layer => layer.id!)
})
const diagnostics = computed(() => [
  ...(canvasSizeDiagnostic.value ? [canvasSizeDiagnostic.value] : []),
  ...sourceDiagnostics.value.map(item => item.message),
  ...runtimeDiagnostics.value,
])
const canCopy = computed(() => sourceEvaluated.value && sourceDiagnostics.value.every(item => item.severity !== 'error'))
const inspectorRows = computed(() => {
  if (!configExpanded.value)
    return codeExpanded.value ? '45px minmax(0, 1fr)' : '45px 45px'
  if (!codeExpanded.value)
    return 'minmax(0, 1fr) 45px'
  return `minmax(90px, ${inspectorRatio.value * 100}%) minmax(90px, 1fr)`
})

const statusLabel = computed(() => ({
  loading: '正在准备预览',
  rendered: '预览已更新',
  failed: '预览绘制失败',
  invalid: '配置表达式有误',
})[status.value])

function handleBootstrapMessage(event: MessageEvent): void {
  if (previewPort || event.source !== frame.value?.contentWindow || !isPreviewResponse(event.data) || event.data.type !== 'ready')
    return
  const channel = new MessageChannel()
  previewPort = channel.port1
  previewPort.addEventListener('message', handlePreviewMessage)
  previewPort.start()
  frame.value.contentWindow.postMessage({ channel: MESSAGE_CHANNEL, type: 'connect' }, '*', [channel.port2])
}

function handlePreviewMessage(event: MessageEvent): void {
  if (isPreviewResponse(event.data))
    handlePreviewResponse(event.data)
}

function handlePreviewResponse(response: PreviewResponse): void {
  if (response.type === 'ready') {
    frameReady = true
    validateAndRender()
    return
  }
  if (response.revision !== revision.value)
    return
  if (response.type === 'selected') {
    selectedLayerKey.value = layers.value.find(layer => layer.index === response.index)?.key
    return
  }
  if (response.type === 'rendered' || response.phase === 'draw')
    commitEvaluatedState(response.layers, response.revision)
  else {
    sourceEvaluated.value = false
    if (pendingLayerSelection?.revision === response.revision)
      pendingLayerSelection = undefined
  }
  status.value = response.type === 'failed' && response.phase === 'evaluate' ? 'invalid' : response.type
  runtimeDiagnostics.value = response.diagnostics
}

function commitEvaluatedState(projection: readonly LayerProjection[], responseRevision: number): void {
  const nextLayers = readLayers(source.value, layers.value, projection)
  layers.value = nextLayers
  if (selectedLayerKey.value && !nextLayers.some(layer => layer.key === selectedLayerKey.value))
    selectedLayerKey.value = undefined
  if (pendingLayerSelection?.revision === responseRevision) {
    const { select } = pendingLayerSelection
    if (select === 'clear')
      selectedLayerKey.value = undefined
    else if (select === 'last')
      selectedLayerKey.value = nextLayers.at(-1)?.key
    else
      selectedLayerKey.value = nextLayers.find(layer => layer.index === select)?.key
    pendingLayerSelection = undefined
  }
  sourceDiagnostics.value = [
    ...getSchemaDiagnostics(source.value, projection),
    ...getLayerDiagnostics(source.value, projection),
  ]
  sourceEvaluated.value = true
  saveState({ version: 1, source: source.value, width: canvasWidth.value, height: canvasHeight.value })
}

function updateSource(value: string): void {
  if (source.value === value)
    return
  source.value = value
  sourceEvaluated.value = false
  revision.value++
  copied.value = false
  clearTimeout(updateTimer)
  updateTimer = setTimeout(validateAndRender, 250)
}

function validateAndRender(): number {
  const requestRevision = ++revision.value
  sourceEvaluated.value = false
  const diagnostic = getSourceDiagnostic(source.value)
  sourceDiagnostics.value = diagnostic ? [diagnostic] : []
  runtimeDiagnostics.value = []
  if (diagnostic) {
    status.value = 'invalid'
    return requestRevision
  }
  if (!frameReady)
    return requestRevision
  status.value = 'loading'
  previewPort?.postMessage({
    channel: MESSAGE_CHANNEL,
    type: 'render',
    revision: requestRevision,
    source: source.value,
    width: canvasWidth.value,
    height: canvasHeight.value,
    debug: debug.value,
  })
  return requestRevision
}

async function formatSource(): Promise<void> {
  if (!canCopy.value)
    return
  const currentSource = source.value
  const normalized = await normalizeConfigSource(currentSource)
  if (source.value !== currentSource)
    return
  updateSource(normalized)
  clearTimeout(updateTimer)
  validateAndRender()
}

async function add(type: LayerType): Promise<void> {
  await changeLayers(source => addLayer(source, type), 'last')
}

async function remove(layer: Layer): Promise<void> {
  await changeLayers(source => removeLayer(source, layer.index), selectedLayerKey.value === layer.key ? 'clear' : undefined)
}

async function move(layer: Layer, direction: 'up' | 'down'): Promise<void> {
  const nextIndex = direction === 'up' ? layer.index + 1 : layer.index - 1
  await changeLayers(source => moveLayer(source, layer.index, direction), nextIndex)
}

function startDragging(event: DragEvent, layer: Layer): void {
  draggingLayerKey.value = layer.key
  event.dataTransfer?.setData('text/plain', layer.key)
  if (event.dataTransfer)
    event.dataTransfer.effectAllowed = 'move'
}

async function dropOn(target: Layer): Promise<void> {
  const from = visualLayers.value.findIndex(layer => layer.key === draggingLayerKey.value)
  const to = visualLayers.value.findIndex(layer => layer.key === target.key)
  draggingLayerKey.value = undefined
  if (from < 0 || to < 0 || from === to)
    return
  await changeLayers(source => reorderLayer(source, from, to), layers.value.length - 1 - to)
}

async function changeLayers(
  change: (source: string) => Promise<string>,
  select: number | 'last' | 'clear' | undefined,
): Promise<void> {
  pendingLayerChanges++
  mutating.value = true
  const operation = layerChangeQueue.then(async () => {
    const currentSource = source.value
    const nextSource = await change(currentSource)
    if (source.value !== currentSource)
      return
    source.value = nextSource
    copied.value = false
    clearTimeout(updateTimer)
    const requestRevision = validateAndRender()
    pendingLayerSelection = select === undefined ? undefined : { revision: requestRevision, select }
  })
  layerChangeQueue = operation.catch(() => undefined)
  return operation.finally(() => {
    pendingLayerChanges--
    mutating.value = pendingLayerChanges > 0
  })
}

async function updateProperty(path: string[], value: FormValue | undefined): Promise<void> {
  const layer = selectedLayer.value
  if (!layer)
    return
  await changeLayers(source => setElementProperty(source, layer.index, path, value), layer.index)
}

async function copySource(): Promise<void> {
  if (!canCopy.value)
    return
  await navigator.clipboard.writeText(source.value)
  copied.value = true
}

function applyCanvasSize(): void {
  const width = Number(canvasWidthInput.value)
  const height = Number(canvasHeightInput.value)
  if (!isCanvasSize(width) || !isCanvasSize(height)) {
    canvasSizeDiagnostic.value = '画布宽高必须是 1 到 10000 之间的数字'
    return
  }
  canvasWidth.value = width
  canvasHeight.value = height
  canvasSizeDiagnostic.value = undefined
  validateAndRender()
}

function toggleDebug(): void {
  debug.value = !debug.value
  validateAndRender()
}

function setInspectorRatio(ratio: number): void {
  const height = inspector.value?.clientHeight ?? 0
  const minimum = height ? Math.min(90 / height, 0.5) : 0.1
  inspectorRatio.value = Math.min(1 - minimum, Math.max(minimum, ratio))
}

function startInspectorResize(event: PointerEvent): void {
  const target = event.currentTarget
  if (!(target instanceof HTMLElement))
    return
  resizingInspector.value = true
  target.setPointerCapture(event.pointerId)
  resizeInspector(event)
}

function resizeInspector(event: PointerEvent): void {
  if (!resizingInspector.value)
    return
  const bounds = inspector.value?.getBoundingClientRect()
  if (bounds?.height)
    setInspectorRatio((event.clientY - bounds.top) / bounds.height)
}

function stopInspectorResize(): void {
  resizingInspector.value = false
}

function resizeInspectorByKey(event: KeyboardEvent): void {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')
    return
  event.preventDefault()
  setInspectorRatio(inspectorRatio.value + (event.key === 'ArrowDown' ? 0.05 : -0.05))
}

function resetPlayground(): void {
  if (!confirm('确认恢复内置完整示例？'))
    return
  const state = resetState()
  source.value = state.source
  canvasWidth.value = state.width
  canvasHeight.value = state.height
  canvasWidthInput.value = String(state.width)
  canvasHeightInput.value = String(state.height)
  canvasSizeDiagnostic.value = undefined
  debug.value = false
  selectedLayerKey.value = undefined
  clearTimeout(updateTimer)
  validateAndRender()
}

onMounted(() => addEventListener('message', handleBootstrapMessage))
onBeforeUnmount(() => {
  clearTimeout(updateTimer)
  removeEventListener('message', handleBootstrapMessage)
  previewPort?.removeEventListener('message', handlePreviewMessage)
  previewPort?.close()
})
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <div>
        <strong>CanvasPoster</strong>
        <span>Playground</span>
      </div>
      <output :class="['status', `status--${status}`]" aria-live="polite">{{ statusLabel }}</output>
    </header>

    <nav class="mobile-tabs" role="tablist" aria-label="工作区视图">
      <button type="button" role="tab" aria-controls="layers-panel" :aria-selected="activeTab === 'layers'" @click="activeTab = 'layers'"><Layers3 :size="16" />图层</button>
      <button type="button" role="tab" aria-controls="preview-panel" :aria-selected="activeTab === 'preview'" @click="activeTab = 'preview'"><Eye :size="16" />预览</button>
      <button type="button" role="tab" aria-controls="config-panel" :aria-selected="activeTab === 'config'" @click="activeTab = 'config'"><SlidersHorizontal :size="16" />配置</button>
      <button type="button" role="tab" aria-controls="code-panel" :aria-selected="activeTab === 'code'" @click="activeTab = 'code'"><Code2 :size="16" />代码</button>
    </nav>

    <main class="workspace">
      <aside id="layers-panel" :class="['panel', 'layers-panel', 'tab-panel', { 'is-mobile-active': activeTab === 'layers' }]" aria-labelledby="layers-title">
        <div class="panel-heading">
          <h1 id="layers-title">元素与图层</h1>
          <span>{{ layers.length }}</span>
        </div>
        <div class="add-elements" aria-label="添加元素">
          <button type="button" :disabled="mutating" @click="add('rect')"><Square :size="15" />矩形</button>
          <button type="button" :disabled="mutating" @click="add('ellipse')"><Circle :size="15" />椭圆</button>
          <button type="button" :disabled="mutating" @click="add('text')"><Type :size="15" />文本</button>
          <button type="button" :disabled="mutating" @click="add('image')"><Image :size="15" />图片</button>
          <button type="button" :disabled="mutating" @click="add('line')"><Minus :size="15" />线条</button>
          <button type="button" :disabled="mutating" @click="add('curve')"><Spline :size="15" />曲线</button>
        </div>
        <ol class="layer-list">
          <li
            v-for="(layer, visualIndex) in visualLayers"
            :key="layer.key"
            :class="{ 'is-selected': layer.key === selectedLayerKey }"
            draggable="true"
            @dragstart="startDragging($event, layer)"
            @dragover.prevent
            @drop="dropOn(layer)"
          >
            <GripVertical class="drag-handle" :size="15" aria-hidden="true" />
            <button class="layer-select" type="button" :aria-pressed="layer.key === selectedLayerKey" @click="selectedLayerKey = layer.key">
              <span>{{ layer.label }}</span><small>{{ layer.type }}</small>
            </button>
            <div class="layer-actions">
              <button type="button" :aria-label="`上移 ${layer.label}`" :disabled="mutating || visualIndex === 0" @click="move(layer, 'up')"><ChevronUp :size="14" /></button>
              <button type="button" :aria-label="`下移 ${layer.label}`" :disabled="mutating || visualIndex === visualLayers.length - 1" @click="move(layer, 'down')"><ChevronDown :size="14" /></button>
              <button type="button" :aria-label="`删除 ${layer.label}`" :disabled="mutating" @click="remove(layer)"><Trash2 :size="14" /></button>
            </div>
          </li>
        </ol>
      </aside>

      <section id="preview-panel" :class="['panel', 'preview-panel', 'tab-panel', { 'is-mobile-active': activeTab === 'preview' }]" aria-labelledby="preview-title">
        <div class="panel-heading">
          <h2 id="preview-title">海报预览</h2>
          <div class="canvas-controls" aria-label="画布设置">
            <label><span>宽</span><input v-model="canvasWidthInput" type="number" min="1" max="10000" step="1" aria-label="逻辑宽度" @change="applyCanvasSize"></label>
            <label><span>高</span><input v-model="canvasHeightInput" type="number" min="1" max="10000" step="1" aria-label="逻辑高度" @change="applyCanvasSize"></label>
            <label class="debug-toggle"><input type="checkbox" :checked="debug" aria-label="调试框" @change="toggleDebug"><span>调试框</span></label>
            <button type="button" title="重置 Playground" aria-label="重置 Playground" @click="resetPlayground"><RotateCcw :size="15" /><span>重置</span></button>
          </div>
        </div>
        <div class="preview-stage">
          <iframe
            ref="frame"
            class="preview-frame"
            :src="previewUrl"
            title="CanvasPoster 海报预览"
            sandbox="allow-scripts"
          />
        </div>
        <div v-if="diagnostics.length" class="diagnostics" role="alert">
          {{ diagnostics.join(' · ') }}
        </div>
      </section>

      <aside ref="inspector" class="inspector" :style="{ gridTemplateRows: inspectorRows }">
        <section id="config-panel" :class="['panel', 'config-panel', 'tab-panel', { 'is-mobile-active': activeTab === 'config', 'is-collapsed': !configExpanded }]" aria-labelledby="config-title" :aria-busy="mutating">
          <div class="panel-heading">
            <h2>
              <button class="panel-toggle" type="button" :aria-expanded="configExpanded" aria-controls="config-panel-content" :aria-label="`${configExpanded ? '收起' : '展开'}元素配置`" @click="configExpanded = !configExpanded">
                <ChevronDown v-if="configExpanded" :size="16" />
                <ChevronRight v-else :size="16" />
                <span id="config-title">元素配置</span>
              </button>
            </h2>
          </div>
          <div v-show="configExpanded" id="config-panel-content">
            <ElementConfigForm
              v-if="selectedLayer"
              :source="source"
              :layer="selectedLayer"
              :relative-ids="relativeIds"
              :disabled="mutating"
              @update="updateProperty"
            />
            <p v-else class="empty-selection">选择一个图层以编辑配置</p>
          </div>
        </section>
        <section id="code-panel" :class="['panel', 'code-panel', 'tab-panel', { 'is-mobile-active': activeTab === 'code', 'is-collapsed': !codeExpanded }]" aria-labelledby="code-title">
          <div
            v-if="configExpanded && codeExpanded"
            class="panel-resizer"
            role="separator"
            tabindex="0"
            aria-label="调整元素配置和 JavaScript 配置高度"
            aria-orientation="horizontal"
            :aria-valuenow="Math.round(inspectorRatio * 100)"
            aria-valuemin="0"
            aria-valuemax="100"
            @pointerdown.prevent="startInspectorResize"
            @pointermove="resizeInspector"
            @pointerup="stopInspectorResize"
            @pointercancel="stopInspectorResize"
            @keydown="resizeInspectorByKey"
          />
          <div class="panel-heading">
            <h2>
              <button class="panel-toggle" type="button" :aria-expanded="codeExpanded" aria-controls="code-panel-content" :aria-label="`${codeExpanded ? '收起' : '展开'}JavaScript 配置`" @click="codeExpanded = !codeExpanded">
                <ChevronDown v-if="codeExpanded" :size="16" />
                <ChevronRight v-else :size="16" />
                <span id="code-title">JavaScript 配置</span>
              </button>
            </h2>
            <div class="panel-actions">
              <button type="button" title="格式化配置" aria-label="格式化配置" :disabled="!canCopy" @click="formatSource">
                <Braces :size="16" />
              </button>
              <button type="button" title="复制配置" aria-label="复制配置" :disabled="!canCopy" @click="copySource">
                <Check v-if="copied" :size="16" />
                <Copy v-else :size="16" />
              </button>
            </div>
          </div>
          <CodeEditor v-show="codeExpanded" id="code-panel-content" :model-value="source" :diagnostics="sourceDiagnostics" @update:model-value="updateSource" />
        </section>
      </aside>
    </main>
  </div>
</template>
