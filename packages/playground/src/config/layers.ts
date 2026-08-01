import { generate } from 'astring'
import type { Literal, ObjectExpression, Property } from 'acorn'
import { parseConfigSource, normalizeConfigSource } from './source'
import type { SourceDiagnostic } from './source'
import { propertyName } from './schema'
import type { LayerProjection } from '../shared/messages'

export type LayerType = LayerProjection['type']

export interface Layer {
  key: string
  index: number
  type: LayerType
  id?: string
  relativeTo?: string
  label: string
}

const defaults: Record<LayerType, string> = {
  rect: "[{ type: 'rect', left: 40, top: 40, width: 240, height: 160, backgroundColor: '#e05a47' }]",
  ellipse: "[{ type: 'ellipse', left: 40, top: 40, width: 240, height: 160, backgroundColor: '#e05a47' }]",
  text: "[{ type: 'text', content: '新文本', left: 40, top: 40, width: 320, fontSize: 32, color: '#172a2f' }]",
  image: "[{ type: 'image', src: './sample.png', left: 40, top: 40, width: 240, height: 180, mode: 'aspectFill' }]",
  line: "[{ type: 'line', points: [[40, 40], [280, 40]], lineWidth: 4, lineColor: '#e05a47' }]",
  curve: "[{ type: 'curve', start: [40, 180], segments: [{ type: 'quadratic', control: [120, 20], end: [200, 180] }, { type: 'cubic', control1: [260, 280], control2: [340, 80], end: [420, 180] }], lineWidth: 4, lineColor: '#e05a47' }]",
}

let nextLayerKey = 1

export function readLayers(source: string, previous: readonly Layer[] = [], projection?: readonly LayerProjection[]): Layer[] {
  const raw = projection ?? sourceProjection(source)
  const currentIdCounts = countIds(raw)
  const previousIdCounts = countIds(previous)
  const typeCounts: Partial<Record<LayerType, number>> = {}
  const usedKeys = new Set<string>()

  return raw.map((item) => {
    typeCounts[item.type] = (typeCounts[item.type] ?? 0) + 1
    const idMatch = item.id && currentIdCounts.get(item.id) === 1 && previousIdCounts.get(item.id) === 1
      ? previous.find(layer => layer.id === item.id)
      : undefined
    const indexMatch = previous.find(layer => layer.index === item.index && layer.type === item.type)
    const previousLayer = idMatch ?? indexMatch
    const key = previousLayer && !usedKeys.has(previousLayer.key) ? previousLayer.key : `layer-${nextLayerKey++}`
    usedKeys.add(key)
    return {
      ...item,
      key,
      label: item.id && currentIdCounts.get(item.id) === 1 ? item.id : `${item.type} ${typeCounts[item.type]}`,
    }
  })
}

export function getLayerDiagnostics(source: string, projection?: readonly LayerProjection[]): SourceDiagnostic[] {
  const { array } = parseConfigSource(source)
  const layers = projection ?? sourceProjection(source)
  const ids = layers.map(layer => layer.id).filter(value => value !== undefined)
  const counts = new Map<string, number>()
  ids.forEach(id => counts.set(id, (counts.get(id) ?? 0) + 1))
  const diagnostics: SourceDiagnostic[] = []

  for (const layer of layers) {
    const object = array.elements[layer.index]
    if (!object || object.type !== 'ObjectExpression')
      continue
    const idProperty = findProperty(object, 'id')
    if (layer.id && idProperty && (counts.get(layer.id) ?? 0) > 1)
      diagnostics.push(warning(idProperty, `重复的 id：${layer.id}`))

    const relativeProperty = findProperty(object, 'relativeTo')
    if (layer.relativeTo && relativeProperty && counts.get(layer.relativeTo) !== 1)
      diagnostics.push(warning(relativeProperty, `relativeTo 无法唯一引用：${layer.relativeTo}`))
  }
  return diagnostics
}

function sourceProjection(source: string): LayerProjection[] {
  const { array } = parseConfigSource(source)
  return array.elements.map((element, index) => {
    if (!element || element.type !== 'ObjectExpression')
      return undefined
    const type = literalProperty(element, 'type')
    if (!isLayerType(type))
      return undefined
    return {
      index,
      type,
      id: literalProperty(element, 'id'),
      relativeTo: literalProperty(element, 'relativeTo'),
    }
  }).filter(item => item !== undefined)
}

export async function addLayer(source: string, type: LayerType): Promise<string> {
  const { array } = parseConfigSource(source)
  const element = parseConfigSource(defaults[type]).array.elements[0]!
  array.elements.push(element)
  return printArray(array)
}

export async function removeLayer(source: string, index: number): Promise<string> {
  const { array } = parseConfigSource(source)
  array.elements.splice(index, 1)
  return printArray(array)
}

export async function moveLayer(source: string, index: number, direction: 'up' | 'down'): Promise<string> {
  const { array } = parseConfigSource(source)
  const target = direction === 'up' ? index + 1 : index - 1
  if (target < 0 || target >= array.elements.length)
    return source
  const current = array.elements[index]!
  array.elements[index] = array.elements[target]!
  array.elements[target] = current
  return printArray(array)
}

export async function reorderLayer(source: string, fromVisualIndex: number, toVisualIndex: number): Promise<string> {
  const { array } = parseConfigSource(source)
  const from = array.elements.length - 1 - fromVisualIndex
  const to = array.elements.length - 1 - toVisualIndex
  const [element] = array.elements.splice(from, 1)
  if (!element)
    throw new RangeError('找不到待排序图层')
  array.elements.splice(to, 0, element)
  return printArray(array)
}

function countIds(items: readonly { id?: string }[]): Map<string, number> {
  const counts = new Map<string, number>()
  items.forEach((item) => {
    if (item.id)
      counts.set(item.id, (counts.get(item.id) ?? 0) + 1)
  })
  return counts
}

function literalProperty(object: ObjectExpression, name: string): string | undefined {
  return literalString(findProperty(object, name))
}

function findProperty(object: ObjectExpression, name: string): Property | undefined {
  return object.properties.findLast(item => item.type === 'Property' && propertyName(item) === name) as Property | undefined
}

function literalString(property: Property | undefined): string | undefined {
  return property?.value.type === 'Literal' && typeof (property.value as Literal).value === 'string'
    ? (property.value as Literal).value as string
    : undefined
}

function warning(property: Property, message: string): SourceDiagnostic {
  return {
    message,
    offset: property.key.start,
    length: property.key.end - property.key.start,
    severity: 'warning',
  }
}

function isLayerType(value: string | undefined): value is LayerType {
  return value === 'rect' || value === 'ellipse' || value === 'text' || value === 'image' || value === 'line' || value === 'curve'
}

async function printArray(array: import('acorn').ArrayExpression): Promise<string> {
  return normalizeConfigSource(generate(array))
}
