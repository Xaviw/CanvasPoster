import type { ElementBox } from '../types/canvas'
import type { BoxValue, PositionContext, PositionValue } from '../types/elements'

export interface PositionInput {
  width?: PositionValue
  height?: PositionValue
  top?: PositionValue
  right?: PositionValue
  bottom?: PositionValue
  left?: PositionValue
}

export interface LayoutConstraints {
  width?: number
  height?: number
  availableWidth: number
  availableHeight: number
}

export interface Measurement<T> {
  width: number
  height: number
  data: T
}

export interface ElementLayout<T> {
  box: ElementBox
  data: T
}

export function layoutElement<T>(
  input: PositionInput,
  parent: ElementBox,
  intrinsic: { width: number, height: number },
  measure: (constraints: LayoutConstraints, context: PositionContext) => Measurement<T>,
): ElementLayout<T> {
  const context: PositionContext = {
    parentWidth: parent.width,
    parentHeight: parent.height,
    intrinsicWidth: intrinsic.width,
    intrinsicHeight: intrinsic.height,
  }
  const left = resolvePositionValue(input.left, context, 'left')
  const right = resolvePositionValue(input.right, context, 'right')
  const top = resolvePositionValue(input.top, context, 'top')
  const bottom = resolvePositionValue(input.bottom, context, 'bottom')
  const width = resolvePositionValue(input.width, context, 'width', true)
  const height = resolvePositionValue(input.height, context, 'height', true)
  const fixedWidth = width ?? stretchSize(left, right, parent.width)
  const fixedHeight = height ?? stretchSize(top, bottom, parent.height)
  const measurement = measure({
    width: fixedWidth,
    height: fixedHeight,
    availableWidth: availableSize(left, right, parent.width),
    availableHeight: availableSize(top, bottom, parent.height),
  }, context)
  validateMeasurement(measurement)
  const horizontal = resolveAxis(left, right, fixedWidth ?? measurement.width, parent.width)
  const vertical = resolveAxis(top, bottom, fixedHeight ?? measurement.height, parent.height)
  return {
    box: { x: horizontal.start, y: vertical.start, width: horizontal.size, height: vertical.size },
    data: measurement.data,
  }
}

export function resolvePositionValue(
  value: PositionValue | undefined,
  context: PositionContext,
  property: string,
  dimension = false,
): number | undefined {
  if (value === undefined)
    return undefined
  const result = typeof value === 'function' ? value(context) : value
  if (!Number.isFinite(result) || (dimension && result < 0))
    throw new TypeError(`${property} 必须是${dimension ? '非负' : '有限'}数值，当前为：${String(result)}`)
  return result
}

export function resolveBoxValue(
  value: BoxValue | undefined,
  parent: ElementBox,
  box: ElementBox,
  property: string,
): number | undefined {
  if (value === undefined)
    return undefined
  const result = typeof value === 'function'
    ? value({ parentWidth: parent.width, parentHeight: parent.height, boxWidth: box.width, boxHeight: box.height })
    : value
  if (!Number.isFinite(result))
    throw new TypeError(`${property} 必须是有限数值，当前为：${String(result)}`)
  return result
}

function stretchSize(start: number | undefined, end: number | undefined, containerSize: number): number | undefined {
  return start === undefined || end === undefined ? undefined : Math.max(0, containerSize - start - end)
}

function availableSize(start: number | undefined, end: number | undefined, containerSize: number): number {
  return Math.max(0, containerSize - (start ?? 0) - (end ?? 0))
}

function resolveAxis(start: number | undefined, end: number | undefined, size: number, containerSize: number): { start: number, size: number } {
  return {
    start: start ?? (end === undefined ? 0 : containerSize - end - size),
    size,
  }
}

function validateMeasurement(measurement: Measurement<unknown>): void {
  if (!Number.isFinite(measurement.width) || measurement.width < 0 || !Number.isFinite(measurement.height) || measurement.height < 0)
    throw new TypeError(`元素测量结果必须是非负有限尺寸，当前为：${measurement.width} x ${measurement.height}`)
}
