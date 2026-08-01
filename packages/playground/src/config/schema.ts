import type { ObjectExpression, Property } from 'acorn'
import { parseConfigSource } from './source'
import type { SourceDiagnostic } from './source'
import type { LayerProjection } from '../shared/messages'

export type ElementType = 'rect' | 'ellipse' | 'text' | 'image' | 'line'

export interface FieldDefinition {
  name: string
  description: string
  insertValue: string
  values?: readonly (string | number | boolean)[]
}

const commonFields: FieldDefinition[] = [
  field('type', '元素类型。', "'rect'", ['rect', 'ellipse', 'text', 'image', 'line']),
  field('id', '供 relativeTo 引用的元素标识。', "''"),
  field('relativeTo', '相对定位所参照的元素 id。', "''"),
  field('onClick', '元素命中时执行的回调函数。', '() => {}'),
  field('globalAlpha', '元素整体透明度，范围通常为 0 到 1。', '1'),
  field('rotate', '元素围绕中心旋转的角度，单位为度。', '0'),
  field('shadowOffsetX', '阴影水平偏移。', '0'),
  field('shadowOffsetY', '阴影垂直偏移。', '0'),
  field('shadowBlur', '阴影模糊半径。', '0'),
  field('shadowColor', '阴影颜色。', "'#000000'"),
]

const positionFields: FieldDefinition[] = [
  field('width', '元素宽度，可使用数字或位置函数。', '100'),
  field('height', '元素高度，可使用数字或位置函数。', '100'),
  field('top', '相对父元素顶部的位置。', '0'),
  field('right', '相对父元素右侧的位置。', '0'),
  field('bottom', '相对父元素底部的位置。', '0'),
  field('left', '相对父元素左侧的位置。', '0'),
]

const rectFields: FieldDefinition[] = [
  ...commonFields,
  ...positionFields,
  field('backgroundColor', '矩形填充颜色、渐变或图案。', "'#ffffff'"),
  field('border', '矩形边框配置。', "{ lineWidth: 1, lineColor: '#000000' }"),
  field('borderRadius', '矩形圆角半径，可使用数字或尺寸函数。', '0'),
]

const ellipseFields: FieldDefinition[] = [
  ...commonFields,
  ...positionFields,
  field('backgroundColor', '椭圆填充颜色、渐变或图案。', "'#ffffff'"),
  field('border', '椭圆边框配置。', "{ lineWidth: 1, lineColor: '#000000' }"),
]

const imageFields: FieldDefinition[] = [
  ...commonFields,
  ...positionFields,
  field('src', '图片 URL、Data URL 或站点内相对路径。', "'./sample.png'"),
  field('sourceX', '源图片裁切区域的水平起点。', '0'),
  field('sourceY', '源图片裁切区域的垂直起点。', '0'),
  field('sourceWidth', '源图片裁切区域宽度。', '100'),
  field('sourceHeight', '源图片裁切区域高度。', '100'),
  field('mode', '图片缩放与裁切模式。', "'aspectFill'", ['scaleToFill', 'aspectFill', 'aspectFit']),
  field('flipX', '是否水平翻转图片。', 'false', [true, false]),
  field('flipY', '是否垂直翻转图片。', 'false', [true, false]),
  field('border', '图片边框配置。', "{ lineWidth: 1, lineColor: '#000000' }"),
  field('borderRadius', '图片圆角半径，可使用数字或尺寸函数。', '0'),
]

const textFields: FieldDefinition[] = [
  ...commonFields,
  ...positionFields,
  field('content', '文本内容或富文本片段数组。', "''"),
  field('lineHeight', '文本行高，可使用数字或字体高度函数。', '24'),
  field('fontSize', '字号，单位为逻辑像素。', '16'),
  field('fontFamily', '字体族名称。', "'sans-serif'"),
  field('fontFamilySrc', 'Web 或 Node.js 环境中的字体资源地址。', "''"),
  field('fontWeight', '字体粗细。', "'normal'", ['normal', 'bold', 100, 200, 300, 400, 500, 600, 700, 800, 900]),
  field('color', '文字填充或描边颜色。', "'#000000'"),
  field('textBaseline', 'Canvas 文本基线。', "'alphabetic'", ['alphabetic', 'bottom', 'hanging', 'ideographic', 'middle', 'top']),
  field('letterSpacing', '字符间距。', '0'),
  field('wordSpacing', '单词间距。', '0'),
  field('fontStyle', '字体样式。', "'normal'", ['normal', 'italic']),
  field('textDecoration', '文本装饰线。', "'underline'", ['underline', 'overline', 'line-through']),
  field('textDecorationProps', '文本装饰线的边框样式配置。', '{}'),
  field('textStyle', '文字使用填充还是描边绘制。', "'fill'", ['fill', 'stroke']),
  field('strokeProps', '文字描边样式配置。', '{}'),
  field('backgroundColor', '文字区域背景颜色、渐变或图案。', "'#ffffff'"),
  field('lineClamp', '最多显示的行数。', '1'),
  field('ellipsisContent', '超出行数时使用的省略内容。', "'…'"),
  field('textAlign', '文本水平对齐方式。', "'left'", ['left', 'center', 'right']),
]

const lineFields: FieldDefinition[] = [
  ...commonFields,
  field('points', '路径点列表，每个点为 [x, y]。', '[[0, 0], [100, 100]]'),
  field('closePath', '是否闭合路径。', 'false', [true, false]),
  field('backgroundColor', '闭合路径的填充颜色、渐变或图案。', "'#ffffff'"),
  field('lineWidth', '线条宽度。', '1'),
  field('lineColor', '线条颜色、渐变或图案。', "'#000000'"),
  field('lineDash', '虚线片段长度数组。', '[4, 4]'),
  field('lineDashOffset', '虚线起始偏移。', '0'),
  field('lineCap', '线条端点样式。', "'butt'", ['butt', 'round', 'square']),
  field('lineJoin', '线条连接处样式。', "'miter'", ['round', 'bevel', 'miter']),
  field('miterLimit', '斜接长度限制。', '10'),
]

export const ELEMENT_FIELDS: Record<ElementType, readonly FieldDefinition[]> = {
  rect: rectFields,
  ellipse: ellipseFields,
  text: textFields,
  image: imageFields,
  line: lineFields,
}

export function getElementType(object: ObjectExpression): ElementType | undefined {
  const property = object.properties.findLast(item => item.type === 'Property' && propertyName(item) === 'type')
  if (property?.type !== 'Property' || property.value.type !== 'Literal')
    return undefined
  const value = property.value.value
  return value === 'rect' || value === 'ellipse' || value === 'text' || value === 'image' || value === 'line' ? value : undefined
}

export function getSchemaDiagnostics(source: string, projection?: readonly LayerProjection[]): SourceDiagnostic[] {
  const { array } = parseConfigSource(source)
  const diagnostics: SourceDiagnostic[] = []
  for (const [index, element] of array.elements.entries()) {
    if (!element || element.type !== 'ObjectExpression')
      continue
    const type = getElementType(element) ?? projection?.find(layer => layer.index === index)?.type
    if (!type)
      continue
    const fields = new Set(ELEMENT_FIELDS[type].map(item => item.name))
    for (const property of element.properties) {
      if (property.type !== 'Property')
        continue
      const name = propertyName(property)
      if (name && !fields.has(name)) {
        diagnostics.push({
          message: `未知的 ${type} 属性：${name}`,
          offset: property.key.start,
          length: property.key.end - property.key.start,
          severity: 'warning',
        })
      }
    }
  }
  return diagnostics
}

export function findElementObject(source: string, offset: number): ObjectExpression | undefined {
  try {
    const { array } = parseConfigSource(source)
    return array.elements.find(item => item?.type === 'ObjectExpression' && item.start <= offset && item.end >= offset) as ObjectExpression | undefined
  }
  catch {
    return undefined
  }
}

export function propertyName(property: Property): string | undefined {
  if (property.key.type === 'Identifier')
    return property.key.name
  if (property.key.type === 'Literal' && typeof property.key.value === 'string')
    return property.key.value
  return undefined
}

function field(name: string, description: string, insertValue: string, values?: readonly (string | number | boolean)[]): FieldDefinition {
  return { name, description, insertValue, values }
}
