import { parse } from 'acorn'
import type { ArrayExpression, Node, Program } from 'acorn'

export interface SourceDiagnostic {
  message: string
  offset: number
  length: number
  severity: 'error' | 'warning'
}

export interface ParsedConfigSource {
  program: Program
  array: ArrayExpression
}

export function parseConfigSource(source: string): ParsedConfigSource {
  let program: Program
  try {
    program = parse(source, { ecmaVersion: 'latest', sourceType: 'script' })
  }
  catch (error) {
    const syntax = error as SyntaxError & { pos?: number }
    throw sourceError(syntax.message, syntax.pos ?? 0)
  }

  const statement = program.body[0]
  if (program.body.length !== 1 || statement?.type !== 'ExpressionStatement')
    throw sourceError('配置必须是单个 JavaScript 数组表达式', statement ?? program)
  const expression = statement.expression
  if (expression.type !== 'ArrayExpression')
    throw sourceError('配置顶层必须是数组字面量', expression)

  for (const element of expression.elements) {
    if (!element)
      throw sourceError('配置数组不能包含空项', expression)
    if (element.type === 'SpreadElement')
      throw sourceError('配置数组不支持展开元素', element)
    if (element.type !== 'ObjectExpression')
      throw sourceError('每个图层必须是直接对象字面量', element)
    for (const property of element.properties) {
      if (property.type === 'SpreadElement')
        throw sourceError('配置对象不支持展开属性', property)
      if (property.computed)
        throw sourceError('配置对象不支持计算属性名', property)
    }
  }

  return { program, array: expression }
}

export function getSourceDiagnostic(source: string): SourceDiagnostic | undefined {
  try {
    parseConfigSource(source)
  }
  catch (error) {
    if (error instanceof ConfigSourceError)
      return { message: error.message, offset: error.offset, length: error.length, severity: 'error' }
    throw error
  }
}

export async function normalizeConfigSource(source: string): Promise<string> {
  parseConfigSource(source)
  const [{ format }, babelPlugin, estreePlugin] = await Promise.all([
    import('prettier/standalone'),
    import('prettier/plugins/babel'),
    import('prettier/plugins/estree'),
  ])
  const formatted = await format(source, {
    parser: 'babel',
    plugins: [babelPlugin, estreePlugin],
    printWidth: 90,
    semi: false,
    singleQuote: true,
    trailingComma: 'all',
  })
  return formatted.replace(/^;/, '').trimEnd()
}

class ConfigSourceError extends Error {
  readonly offset: number
  readonly length: number

  constructor(message: string, offset: number, length = 1) {
    super(message)
    this.offset = offset
    this.length = Math.max(length, 1)
  }
}

function sourceError(message: string, node: Node | number): ConfigSourceError {
  if (typeof node === 'number')
    return new ConfigSourceError(message, node)
  return new ConfigSourceError(message, node.start, node.end - node.start)
}
