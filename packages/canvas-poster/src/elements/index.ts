import { resolveCurve } from './curve'
import { resolveEllipse } from './ellipse'
import { resolveImage } from './image'
import { resolveLine } from './line'
import { resolveRect } from './rect'
import { resolveText } from './text/index'

export const builtInElementHandlers = {
  curve: resolveCurve,
  ellipse: resolveEllipse,
  image: resolveImage,
  line: resolveLine,
  rect: resolveRect,
  text: resolveText,
}
