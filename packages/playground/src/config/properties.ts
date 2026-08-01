import { generate } from 'astring'
import { parse } from 'acorn'
import type { Expression, ObjectExpression, Property } from 'acorn'
import { normalizeConfigSource, parseConfigSource } from './source'
import { propertyName } from './schema'

export type FormValue = string | number | boolean | FormValue[] | { [key: string]: FormValue }

export interface FormProperty {
  value?: FormValue
  codeValue: boolean
}

export function readElementProperty(source: string, index: number, path: readonly string[]): FormProperty {
  const object = elementObject(source, index)
  let value: Expression | undefined = object
  for (const name of path) {
    if (value?.type !== 'ObjectExpression')
      return { codeValue: value !== undefined }
    const property = findLastProperty(value, name)
    if (!property)
      return { codeValue: false }
    value = property.value as Expression
  }
  const literal = literalValue(value)
  return literal === undefined ? { codeValue: value !== undefined } : { value: literal, codeValue: false }
}

export async function setElementProperty(
  source: string,
  index: number,
  path: readonly string[],
  value: FormValue | undefined,
): Promise<string> {
  const { array } = parseConfigSource(source)
  const element = array.elements[index]
  if (!element || element.type !== 'ObjectExpression')
    throw new RangeError('找不到待编辑图层')

  if (value === undefined)
    removePath(element, path)
  else
    setPath(element, path, expressionFor(value))
  return normalizeConfigSource(generate(array))
}

function elementObject(source: string, index: number): ObjectExpression | undefined {
  const element = parseConfigSource(source).array.elements[index]
  return element?.type === 'ObjectExpression' ? element : undefined
}

function findLastProperty(object: ObjectExpression, name: string): Property | undefined {
  return object.properties.findLast(item => item.type === 'Property' && propertyName(item) === name) as Property | undefined
}

function literalValue(node: Expression | undefined): FormValue | undefined {
  if (!node)
    return undefined
  if (node.type === 'Literal' && (typeof node.value === 'string' || typeof node.value === 'number' || typeof node.value === 'boolean'))
    return node.value
  if (node.type === 'UnaryExpression' && (node.operator === '-' || node.operator === '+') && node.argument.type === 'Literal' && typeof node.argument.value === 'number')
    return node.operator === '-' ? -node.argument.value : node.argument.value
  if (node.type === 'ArrayExpression') {
    const values = node.elements.map((element) => {
      if (!element || element.type === 'SpreadElement')
        return undefined
      return literalValue(element)
    })
    return values.some(value => value === undefined) ? undefined : values as FormValue[]
  }
  if (node.type !== 'ObjectExpression')
    return undefined
  const value: Record<string, FormValue> = {}
  for (const item of node.properties) {
    if (item.type !== 'Property' || item.kind !== 'init' || item.method || item.value.type === 'FunctionExpression')
      return undefined
    const name = propertyName(item)
    const itemValue = literalValue(item.value as Expression)
    if (name === undefined || itemValue === undefined)
      return undefined
    value[name] = itemValue
  }
  return value
}

function setPath(object: ObjectExpression, path: readonly string[], value: Expression): void {
  const [name, ...rest] = path
  if (!name)
    return
  if (!rest.length) {
    object.properties = object.properties.filter(item => item.type !== 'Property' || propertyName(item) !== name)
    object.properties.push(createProperty(name, value))
    return
  }
  let property = findLastProperty(object, name)
  if (property?.value.type !== 'ObjectExpression') {
    property = createProperty(name, emptyObject())
    object.properties = object.properties.filter(item => item.type !== 'Property' || propertyName(item) !== name)
    object.properties.push(property)
  }
  setPath(property.value as ObjectExpression, rest, value)
}

function removePath(object: ObjectExpression, path: readonly string[]): void {
  const [name, ...rest] = path
  if (!name)
    return
  if (!rest.length) {
    object.properties = object.properties.filter(item => item.type !== 'Property' || propertyName(item) !== name)
    return
  }
  const property = findLastProperty(object, name)
  if (property?.value.type !== 'ObjectExpression')
    return
  removePath(property.value, rest)
  if (!property.value.properties.length)
    object.properties = object.properties.filter(item => item !== property)
}

function expressionFor(value: FormValue): Expression {
  const program = parse(`(${JSON.stringify(value)})`, { ecmaVersion: 'latest' })
  return (program.body[0] as import('acorn').ExpressionStatement).expression
}

function createProperty(name: string, value: Expression): Property {
  const object = parseConfigSource(`[{ ${name}: null }]`).array.elements[0] as ObjectExpression
  const property = object.properties[0] as Property
  property.value = value
  return property
}

function emptyObject(): ObjectExpression {
  return parseConfigSource('[{}]').array.elements[0] as ObjectExpression
}
