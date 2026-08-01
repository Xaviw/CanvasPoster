<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-vue-next'
import { readElementProperty } from '../config/properties'
import type { FormValue } from '../config/properties'
import type { Layer } from '../config/layers'

interface Field {
  label: string
  path: string[]
  kind: 'text' | 'number' | 'color' | 'select' | 'boolean' | 'number-list'
  options?: readonly (string | number)[]
  min?: number
  max?: number
  step?: number
  keepEmpty?: boolean
}

type PointValue = [number, number]
type CurveFormSegment =
  | { type: 'quadratic', control: PointValue, end: PointValue }
  | { type: 'cubic', control1: PointValue, control2: PointValue, end: PointValue }

const props = defineProps<{
  source: string
  layer: Layer
  relativeIds: string[]
  disabled: boolean
}>()
const emit = defineEmits<{
  update: [path: string[], value: FormValue | undefined]
}>()

const commonFields: Field[] = [
  text('id', 'id'),
  text('relativeTo', 'relativeTo'),
  number('rotate', 'rotate'),
  number('globalAlpha', 'globalAlpha', { min: 0, max: 1, step: 0.05 }),
  number('shadowOffsetX', 'shadowOffsetX'),
  number('shadowOffsetY', 'shadowOffsetY'),
  number('shadowBlur', 'shadowBlur', { min: 0 }),
  color('shadowColor', 'shadowColor'),
]

const positionFields: Field[] = ['left', 'top', 'right', 'bottom', 'width', 'height'].map(name => number(name, name))
const rectFields: Field[] = [
  color('backgroundColor', 'backgroundColor'),
  color('border.lineColor', 'border', 'lineColor'),
  number('border.lineWidth', 'border', 'lineWidth', { min: 0 }),
  number('borderRadius', 'borderRadius', { min: 0 }),
]
const ellipseFields: Field[] = [
  color('backgroundColor', 'backgroundColor'),
  color('border.lineColor', 'border', 'lineColor'),
  number('border.lineWidth', 'border', 'lineWidth', { min: 0 }),
]

const textFields: Field[] = [
  { ...text('content', 'content'), keepEmpty: true },
  number('fontSize', 'fontSize', { min: 0 }),
  text('fontFamily', 'fontFamily'),
  select('fontWeight', ['normal', 'bold', 100, 200, 300, 400, 500, 600, 700, 800, 900], 'fontWeight'),
  select('fontStyle', ['normal', 'italic'], 'fontStyle'),
  color('color', 'color'),
  number('lineHeight', 'lineHeight', { min: 0 }),
  number('letterSpacing', 'letterSpacing'),
  number('wordSpacing', 'wordSpacing'),
  select('textAlign', ['left', 'center', 'right'], 'textAlign'),
  number('lineClamp', 'lineClamp', { min: 1, step: 1 }),
  text('ellipsisContent', 'ellipsisContent'),
  color('backgroundColor', 'backgroundColor'),
  select('textDecoration', ['underline', 'overline', 'line-through'], 'textDecoration'),
]

const imageFields: Field[] = [
  { ...text('src', 'src'), keepEmpty: true },
  number('sourceX', 'sourceX'),
  number('sourceY', 'sourceY'),
  number('sourceWidth', 'sourceWidth', { min: 0 }),
  number('sourceHeight', 'sourceHeight', { min: 0 }),
  select('mode', ['scaleToFill', 'aspectFill', 'aspectFit'], 'mode'),
  boolean('flipX', 'flipX'),
  boolean('flipY', 'flipY'),
  color('border.lineColor', 'border', 'lineColor'),
  number('border.lineWidth', 'border', 'lineWidth', { min: 0 }),
  number('borderRadius', 'borderRadius', { min: 0 }),
]

const lineFields: Field[] = [
  boolean('closePath', 'closePath'),
  color('backgroundColor', 'backgroundColor'),
  number('lineWidth', 'lineWidth', { min: 0 }),
  color('lineColor', 'lineColor'),
  { label: 'lineDash', path: ['lineDash'], kind: 'number-list' },
  number('lineDashOffset', 'lineDashOffset'),
  select('lineCap', ['butt', 'round', 'square'], 'lineCap'),
  select('lineJoin', ['round', 'bevel', 'miter'], 'lineJoin'),
  number('miterLimit', 'miterLimit', { min: 0 }),
]

const sections = computed(() => {
  const result = [{ title: '通用', fields: commonFields }]
  if (props.layer.type === 'rect') {
    result.push({ title: '位置与尺寸', fields: positionFields })
    result.push({ title: '矩形', fields: rectFields })
  }
  if (props.layer.type === 'ellipse') {
    result.push({ title: '位置与尺寸', fields: positionFields })
    result.push({ title: '椭圆', fields: ellipseFields })
  }
  if (props.layer.type === 'text') {
    result.push({ title: '位置与尺寸', fields: positionFields })
    result.push({ title: '文本', fields: textFields })
  }
  if (props.layer.type === 'image') {
    result.push({ title: '位置与尺寸', fields: positionFields })
    result.push({ title: '图片', fields: imageFields })
  }
  if (props.layer.type === 'line')
    result.push({ title: '线条', fields: lineFields })
  if (props.layer.type === 'curve')
    result.push({ title: '曲线样式', fields: lineFields })
  return result
})

const points = computed(() => {
  const value = readElementProperty(props.source, props.layer.index, ['points']).value
  return Array.isArray(value) && value.every(point => Array.isArray(point)) ? value as number[][] : undefined
})
const pointsCodeValue = computed(() => readElementProperty(props.source, props.layer.index, ['points']).codeValue)
const curveStart = computed(() => {
  const value = readElementProperty(props.source, props.layer.index, ['start']).value
  return isPoint(value) ? value : undefined
})
const curveStartCodeValue = computed(() => readElementProperty(props.source, props.layer.index, ['start']).codeValue)
const curveSegments = computed(() => {
  const value = readElementProperty(props.source, props.layer.index, ['segments']).value
  return Array.isArray(value) && value.every(isCurveSegment) ? value : undefined
})
const curveSegmentsCodeValue = computed(() => readElementProperty(props.source, props.layer.index, ['segments']).codeValue)

function property(field: Field) {
  return readElementProperty(props.source, props.layer.index, field.path)
}

function displayValue(field: Field): string | number {
  const value = property(field).value
  return typeof value === 'string' || typeof value === 'number' ? value : ''
}

function updateText(field: Field, event: Event): void {
  const value = (event.target as HTMLInputElement).value
  emit('update', field.path, value === '' && !field.keepEmpty ? undefined : value)
}

function updateNumber(field: Field, event: Event): void {
  const value = (event.target as HTMLInputElement).value
  emit('update', field.path, value === '' ? undefined : Number(value))
}

function updateSelect(field: Field, event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  if (value === '')
    emit('update', field.path, undefined)
  else {
    const option = field.options?.find(item => String(item) === value)
    emit('update', field.path, option)
  }
}

function updateNumberList(field: Field, event: Event): void {
  const input = event.target as HTMLInputElement
  if (!input.value.trim()) {
    input.setCustomValidity('')
    emit('update', field.path, undefined)
    return
  }
  const values = input.value.split(',').map(value => Number(value.trim()))
  const valid = values.every(Number.isFinite)
  input.setCustomValidity(valid ? '' : '请输入逗号分隔的数字')
  if (valid)
    emit('update', field.path, values)
  else
    input.reportValidity()
}

function numberListValue(field: Field): string {
  const value = property(field).value
  return Array.isArray(value) && value.every(item => typeof item === 'number') ? value.join(', ') : ''
}

function addPoint(): void {
  emit('update', ['points'], [...(points.value ?? []), [0, 0]])
}

function updatePoint(index: number, event: Event): void {
  const inputs = (event.target as HTMLInputElement).closest('.point-row')?.querySelectorAll<HTMLInputElement>('input[type="number"]')
  if (!inputs || inputs.length !== 2 || [...inputs].some(input => input.value === ''))
    return
  const next = (points.value ?? []).map(point => [...point])
  next[index] = [Number(inputs[0]!.value), Number(inputs[1]!.value)]
  emit('update', ['points'], next)
}

function deletePoint(index: number): void {
  emit('update', ['points'], (points.value ?? []).filter((_, pointIndex) => pointIndex !== index))
}

function movePoint(index: number, offset: -1 | 1): void {
  const next = (points.value ?? []).map(point => [...point])
  const target = index + offset
  ;[next[index], next[target]] = [next[target]!, next[index]!]
  emit('update', ['points'], next)
}

function updateCurveStart(axis: 0 | 1, event: Event): void {
  const next: PointValue = [...(curveStart.value ?? [0, 0])]
  next[axis] = Number((event.target as HTMLInputElement).value)
  emit('update', ['start'], next)
}

function addCurveSegment(): void {
  const segments = cloneCurveSegments()
  const start = segments.at(-1)?.end ?? curveStart.value ?? [0, 0]
  segments.push({
    type: 'quadratic',
    control: [start[0] + 40, start[1] - 40],
    end: [start[0] + 80, start[1]],
  })
  emit('update', ['segments'], segments)
}

function updateCurveSegmentType(index: number, event: Event): void {
  const segments = cloneCurveSegments()
  const segment = segments[index]
  if (!segment)
    return
  if ((event.target as HTMLSelectElement).value === 'cubic' && segment.type === 'quadratic') {
    segments[index] = { type: 'cubic', control1: [...segment.control], control2: [...segment.control], end: [...segment.end] }
  }
  else if ((event.target as HTMLSelectElement).value === 'quadratic' && segment.type === 'cubic') {
    segments[index] = { type: 'quadratic', control: [...segment.control1], end: [...segment.end] }
  }
  emit('update', ['segments'], segments)
}

function updateCurvePoint(index: number, name: 'control' | 'control1' | 'control2' | 'end', axis: 0 | 1, event: Event): void {
  const segments = cloneCurveSegments()
  const segment = segments[index]
  if (!segment || !(name in segment))
    return
  const point = [...segment[name as keyof typeof segment] as PointValue] as PointValue
  point[axis] = Number((event.target as HTMLInputElement).value)
  Object.assign(segment, { [name]: point })
  emit('update', ['segments'], segments)
}

function deleteCurveSegment(index: number): void {
  emit('update', ['segments'], (curveSegments.value ?? []).filter((_, segmentIndex) => segmentIndex !== index))
}

function moveCurveSegment(index: number, offset: -1 | 1): void {
  const segments = cloneCurveSegments()
  const target = index + offset
  ;[segments[index], segments[target]] = [segments[target]!, segments[index]!]
  emit('update', ['segments'], segments)
}

function cloneCurveSegments(): CurveFormSegment[] {
  return (curveSegments.value ?? []).map(segment => segment.type === 'quadratic'
    ? { type: segment.type, control: [...segment.control], end: [...segment.end] }
    : { type: segment.type, control1: [...segment.control1], control2: [...segment.control2], end: [...segment.end] })
}

function isPoint(value: FormValue | undefined): value is PointValue {
  return Array.isArray(value) && value.length === 2 && value.every(item => typeof item === 'number' && Number.isFinite(item))
}

function isCurveSegment(value: FormValue): value is CurveFormSegment {
  if (Array.isArray(value) || typeof value !== 'object')
    return false
  if (value.type === 'quadratic')
    return isPoint(value.control) && isPoint(value.end)
  if (value.type === 'cubic')
    return isPoint(value.control1) && isPoint(value.control2) && isPoint(value.end)
  return false
}

function colorValue(field: Field): string | undefined {
  const value = property(field).value
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : undefined
}

function toggleColor(field: Field, event: Event): void {
  emit('update', field.path, (event.target as HTMLInputElement).checked ? '#000000' : undefined)
}

function isCodeValue(field: Field): boolean {
  const current = property(field)
  return current.codeValue
    || (current.value !== undefined && field.kind !== 'number-list' && typeof current.value === 'object')
    || (field.kind === 'color' && current.value !== undefined && !colorValue(field))
}

function text(label: string, ...path: string[]): Field {
  return { label, path, kind: 'text' }
}

function number(label: string, ...args: [...string[], { min?: number, max?: number, step?: number }] | string[]): Field {
  const options = typeof args.at(-1) === 'object' ? args.pop() as { min?: number, max?: number, step?: number } : {}
  return { label, path: args as string[], kind: 'number', ...options }
}

function color(label: string, ...path: string[]): Field {
  return { label, path, kind: 'color' }
}

function select(label: string, options: readonly (string | number)[], ...path: string[]): Field {
  return { label, path, kind: 'select', options }
}

function boolean(label: string, ...path: string[]): Field {
  return { label, path, kind: 'boolean' }
}
</script>

<template>
  <form class="element-form" @submit.prevent>
    <fieldset v-if="layer.type === 'line'" class="points-fieldset">
      <legend>路径点</legend>
      <p v-if="pointsCodeValue" class="code-value-note">点列表由代码控制</p>
      <div v-for="(point, index) in points" :key="index" class="point-row">
        <input type="number" :value="point[0]" step="any" :disabled="disabled" :aria-label="`点 ${index + 1} X`" @change="updatePoint(index, $event)">
        <input type="number" :value="point[1]" step="any" :disabled="disabled" :aria-label="`点 ${index + 1} Y`" @change="updatePoint(index, $event)">
        <button type="button" :disabled="disabled || index === 0" :aria-label="`上移点 ${index + 1}`" @click="movePoint(index, -1)"><ArrowUp :size="14" /></button>
        <button type="button" :disabled="disabled || index === points.length - 1" :aria-label="`下移点 ${index + 1}`" @click="movePoint(index, 1)"><ArrowDown :size="14" /></button>
        <button type="button" :disabled="disabled" :aria-label="`删除点 ${index + 1}`" @click="deletePoint(index)"><Trash2 :size="14" /></button>
      </div>
      <button type="button" class="add-point" :disabled="disabled" @click="addPoint"><Plus :size="14" />添加点</button>
    </fieldset>
    <fieldset v-if="layer.type === 'curve'" class="curve-fieldset">
      <legend>曲线路径</legend>
      <p v-if="curveStartCodeValue" class="code-value-note">起点由代码控制</p>
      <div class="curve-point">
        <input type="number" :value="curveStart?.[0]" step="any" :disabled="disabled || curveStartCodeValue" aria-label="曲线起点 X" @change="updateCurveStart(0, $event)">
        <input type="number" :value="curveStart?.[1]" step="any" :disabled="disabled || curveStartCodeValue" aria-label="曲线起点 Y" @change="updateCurveStart(1, $event)">
      </div>
      <p v-if="curveSegmentsCodeValue" class="code-value-note">曲线段由代码控制</p>
      <section v-for="(segment, index) in curveSegments" :key="index" class="curve-segment">
        <div class="curve-segment-header">
          <select :value="segment.type" :disabled="disabled" :aria-label="`曲线段 ${index + 1} 类型`" @change="updateCurveSegmentType(index, $event)">
            <option value="quadratic">二次</option>
            <option value="cubic">三次</option>
          </select>
          <button type="button" :disabled="disabled || index === 0" :aria-label="`上移曲线段 ${index + 1}`" @click="moveCurveSegment(index, -1)"><ArrowUp :size="14" /></button>
          <button type="button" :disabled="disabled || index === curveSegments.length - 1" :aria-label="`下移曲线段 ${index + 1}`" @click="moveCurveSegment(index, 1)"><ArrowDown :size="14" /></button>
          <button type="button" :disabled="disabled" :aria-label="`删除曲线段 ${index + 1}`" @click="deleteCurveSegment(index)"><Trash2 :size="14" /></button>
        </div>
        <div v-if="segment.type === 'quadratic'" class="curve-point">
          <input type="number" :value="segment.control[0]" step="any" :disabled="disabled" :aria-label="`曲线段 ${index + 1} 控制点 X`" @change="updateCurvePoint(index, 'control', 0, $event)">
          <input type="number" :value="segment.control[1]" step="any" :disabled="disabled" :aria-label="`曲线段 ${index + 1} 控制点 Y`" @change="updateCurvePoint(index, 'control', 1, $event)">
        </div>
        <template v-else>
          <div class="curve-point">
            <input type="number" :value="segment.control1[0]" step="any" :disabled="disabled" :aria-label="`曲线段 ${index + 1} 控制点 1 X`" @change="updateCurvePoint(index, 'control1', 0, $event)">
            <input type="number" :value="segment.control1[1]" step="any" :disabled="disabled" :aria-label="`曲线段 ${index + 1} 控制点 1 Y`" @change="updateCurvePoint(index, 'control1', 1, $event)">
          </div>
          <div class="curve-point">
            <input type="number" :value="segment.control2[0]" step="any" :disabled="disabled" :aria-label="`曲线段 ${index + 1} 控制点 2 X`" @change="updateCurvePoint(index, 'control2', 0, $event)">
            <input type="number" :value="segment.control2[1]" step="any" :disabled="disabled" :aria-label="`曲线段 ${index + 1} 控制点 2 Y`" @change="updateCurvePoint(index, 'control2', 1, $event)">
          </div>
        </template>
        <div class="curve-point">
          <input type="number" :value="segment.end[0]" step="any" :disabled="disabled" :aria-label="`曲线段 ${index + 1} 终点 X`" @change="updateCurvePoint(index, 'end', 0, $event)">
          <input type="number" :value="segment.end[1]" step="any" :disabled="disabled" :aria-label="`曲线段 ${index + 1} 终点 Y`" @change="updateCurvePoint(index, 'end', 1, $event)">
        </div>
      </section>
      <button type="button" class="add-point" :disabled="disabled || curveSegmentsCodeValue" @click="addCurveSegment"><Plus :size="14" />添加曲线段</button>
    </fieldset>
    <fieldset v-for="section in sections" :key="section.title">
      <legend>{{ section.title }}</legend>
      <label v-for="field in section.fields" :key="field.path.join('.')" class="form-field">
        <span><code>{{ field.label }}</code><small v-if="isCodeValue(field)" aria-hidden="true">代码值</small></span>
        <input
          v-if="field.kind === 'text'"
          type="text"
          :value="displayValue(field)"
          :list="field.label === 'relativeTo' ? 'relative-to-options' : undefined"
          :placeholder="isCodeValue(field) ? '由代码控制' : '未配置'"
          :disabled="disabled"
          @change="updateText(field, $event)"
        >
        <input
          v-else-if="field.kind === 'number'"
          type="number"
          :value="displayValue(field)"
          :min="field.min"
          :max="field.max"
          :step="field.step ?? 'any'"
          :placeholder="isCodeValue(field) ? '由代码控制' : '未配置'"
          :disabled="disabled"
          @change="updateNumber(field, $event)"
        >
        <select v-else-if="field.kind === 'select'" :value="displayValue(field)" :disabled="disabled" @change="updateSelect(field, $event)">
          <option value="">未配置</option>
          <option v-for="option in field.options" :key="option" :value="option">{{ option }}</option>
        </select>
        <input
          v-else-if="field.kind === 'boolean'"
          type="checkbox"
          :checked="property(field).value === true"
          :disabled="disabled"
          @change="emit('update', field.path, ($event.target as HTMLInputElement).checked)"
        >
        <input
          v-else-if="field.kind === 'number-list'"
          type="text"
          :value="numberListValue(field)"
          :placeholder="isCodeValue(field) ? '由代码控制' : '例如 4, 2'"
          :disabled="disabled"
          @change="updateNumberList(field, $event)"
        >
        <span v-else class="color-control">
          <input type="checkbox" :checked="Boolean(colorValue(field))" :disabled="disabled" :aria-label="`启用 ${field.label}`" @change="toggleColor(field, $event)">
          <input type="color" :value="colorValue(field) ?? '#000000'" :disabled="disabled || !colorValue(field)" :aria-label="field.label" @input="emit('update', field.path, ($event.target as HTMLInputElement).value)">
        </span>
      </label>
    </fieldset>
    <datalist id="relative-to-options">
      <option v-for="id in relativeIds" :key="id" :value="id" />
    </datalist>
  </form>
</template>
