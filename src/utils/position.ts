import type { ElementBox } from '../types/canvas'
import type { ValueByContainer, ValueByContainerAndSelf } from '../types/elements'
import { isFiniteNumber } from './value'

interface PositionInput {
  width?: ValueByContainer
  height?: ValueByContainer
  top?: ValueByContainer
  right?: ValueByContainer
  bottom?: ValueByContainer
  left?: ValueByContainer
}

export function resolveContainerValue(value: ValueByContainer | undefined, container: ElementBox): number | undefined {
  const result = typeof value === 'function'
    ? value({ containerWidth: container.width, containerHeight: container.height })
    : value
  return isFiniteNumber(result) ? result : undefined
}

export function resolveSelfValue(
  value: ValueByContainerAndSelf | undefined,
  container: ElementBox,
  self: { width: number, height: number },
): number | undefined {
  const result = typeof value === 'function'
    ? value({
        containerWidth: container.width,
        containerHeight: container.height,
        selfWidth: self.width,
        selfHeight: self.height,
      })
    : value
  return isFiniteNumber(result) ? result : undefined
}

export function calculateBox(input: PositionInput, container: ElementBox, fillMissing = false): ElementBox {
  const left = resolveContainerValue(input.left, container)
  const right = resolveContainerValue(input.right, container)
  const top = resolveContainerValue(input.top, container)
  const bottom = resolveContainerValue(input.bottom, container)
  const explicitWidth = resolveContainerValue(input.width, container)
  const explicitHeight = resolveContainerValue(input.height, container)

  const horizontal = calculateAxis(explicitWidth, left, right, container.width, fillMissing)
  const vertical = calculateAxis(explicitHeight, top, bottom, container.height, fillMissing)
  return { x: horizontal.start, y: vertical.start, width: horizontal.size, height: vertical.size }
}

function calculateAxis(
  explicitSize: number | undefined,
  start: number | undefined,
  end: number | undefined,
  containerSize: number,
  fillMissing: boolean,
): { start: number, size: number } {
  if (explicitSize !== undefined && explicitSize > 0) {
    return {
      start: start ?? (end === undefined ? 0 : containerSize - end - explicitSize),
      size: explicitSize,
    }
  }

  if (start !== undefined && end !== undefined) {
    const endPosition = containerSize - end
    return { start: Math.min(start, endPosition), size: Math.abs(endPosition - start) }
  }

  if (fillMissing) {
    return { start: start ?? (end ? -end : 0), size: containerSize }
  }

  return { start: start ?? 0, size: 0 }
}
