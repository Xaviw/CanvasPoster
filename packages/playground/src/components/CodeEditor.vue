<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as monaco from 'monaco-editor/editor/editor.api.js'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import TypeScriptWorker from 'monaco-editor/language/typescript/ts.worker.js?worker'
import 'monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js'
import 'monaco-editor/editor/contrib/hover/browser/hoverContribution.js'
import 'monaco-editor/editor/contrib/suggest/browser/suggestController.js'
import 'monaco-editor/languages/definitions/javascript/register.js'
import 'monaco-editor/language/typescript/monaco.contribution.js'
import { ELEMENT_FIELDS, findElementObject, getElementType, propertyName } from '../config/schema'
import type { SourceDiagnostic } from '../config/source'

const props = defineProps<{
  modelValue: string
  diagnostics: SourceDiagnostic[]
}>()
const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const host = ref<HTMLElement>()
let editor: monaco.editor.IStandaloneCodeEditor | undefined
let model: monaco.editor.ITextModel | undefined
const languageProviders: monaco.IDisposable[] = []

self.MonacoEnvironment = {
  getWorker(_moduleId, label) {
    return label === 'javascript' || label === 'typescript'
      ? new TypeScriptWorker()
      : new EditorWorker()
  },
}

onMounted(() => {
  languageProviders.push(
    monaco.languages.registerCompletionItemProvider('javascript', {
      triggerCharacters: [',', ':', "'", '"'],
      provideCompletionItems(model, position) {
        return provideCompletions(model, position)
      },
    }),
    monaco.languages.registerHoverProvider('javascript', {
      provideHover(model, position) {
        return getHover(model, position)
      },
    }),
  )
  model = monaco.editor.createModel(props.modelValue, 'javascript')
  editor = monaco.editor.create(host.value!, {
    model,
    ariaLabel: 'JavaScript 配置表达式',
    automaticLayout: true,
    fontFamily: 'Cascadia Code, SFMono-Regular, Consolas, monospace',
    fontSize: 13,
    lineHeight: 20,
    minimap: { enabled: false },
    padding: { top: 10, bottom: 10 },
    scrollbar: {
      horizontalScrollbarSize: 6,
      horizontalSliderSize: 6,
      useShadows: false,
      verticalScrollbarSize: 6,
      verticalSliderSize: 6,
    },
    scrollBeyondLastLine: false,
    tabSize: 2,
    theme: 'vs-dark',
  })
  editor.onDidChangeModelContent(() => emit('update:modelValue', model!.getValue()))
  updateMarkers()
})

watch(() => props.modelValue, (value) => {
  if (model && model.getValue() !== value)
    model.setValue(value)
})
watch(() => props.diagnostics, updateMarkers, { deep: true })

onBeforeUnmount(() => {
  languageProviders.forEach(provider => provider.dispose())
  editor?.dispose()
  model?.dispose()
})

function provideCompletions(textModel: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.CompletionList | undefined {
  const source = textModel.getValue()
  const offset = textModel.getOffsetAt(position)
  const object = findElementObject(source, offset)
  const objectStart = object?.start ?? source.lastIndexOf('{', offset)
  if (objectStart < 0)
    return undefined
  const type = object ? getElementType(object) : inferElementType(source.slice(objectStart, offset))
  const fields = type ? ELEMENT_FIELDS[type] : ELEMENT_FIELDS.rect.filter(item => item.name === 'type')
  const beforeCursor = source.slice(objectStart, offset)
  const valueMatch = beforeCursor.match(/([A-Za-z_$][\w$]*)\s*:\s*(['"]?)[^,'"}\n]*$/)
  const valueField = valueMatch && fields.find(item => item.name === valueMatch[1] && item.values)
  const word = textModel.getWordUntilPosition(position)
  const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn)

  if (valueField?.values) {
    return {
      suggestions: valueField.values.map(value => ({
        label: String(value),
        kind: monaco.languages.CompletionItemKind.EnumMember,
        detail: valueField.description,
        insertText: typeof value === 'string' && !valueMatch[2] ? `'${value}'` : String(value),
        range,
      })),
    }
  }

  const existing = new Set((object?.properties ?? [])
    .filter(item => item.type === 'Property')
    .map(item => item.type === 'Property' ? propertyName(item) : undefined))
  return {
    suggestions: fields.filter(item => !existing.has(item.name)).map(item => ({
      label: item.name,
      kind: monaco.languages.CompletionItemKind.Field,
      detail: item.description,
      insertText: `${item.name}: ${item.insertValue},`,
      range,
    })),
  }
}

function getHover(textModel: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.Hover | undefined {
  const source = textModel.getValue()
  const offset = textModel.getOffsetAt(position)
  const object = findElementObject(source, offset)
  const type = object && getElementType(object)
  if (!object || !type)
    return undefined
  const property = object.properties.find(item => item.type === 'Property' && item.key.start <= offset && item.key.end >= offset)
  if (property?.type !== 'Property')
    return undefined
  const name = propertyName(property)
  const field = ELEMENT_FIELDS[type].find(item => item.name === name)
  if (!field)
    return undefined
  return {
    contents: [
      { value: `**API \`${field.name}\`**` },
      { value: field.description },
    ],
  }
}

function inferElementType(source: string): keyof typeof ELEMENT_FIELDS | undefined {
  const match = source.match(/\btype\s*:\s*['"](rect|ellipse|text|image|line)['"]/)?.[1]
  return match === 'rect' || match === 'ellipse' || match === 'text' || match === 'image' || match === 'line' ? match : undefined
}

function updateMarkers(): void {
  if (!model)
    return
  monaco.editor.setModelMarkers(model, 'canvas-poster', props.diagnostics.map((diagnostic) => {
    const start = model!.getPositionAt(diagnostic.offset)
    const end = model!.getPositionAt(diagnostic.offset + diagnostic.length)
    return {
      message: diagnostic.message,
      severity: diagnostic.severity === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
      startLineNumber: start.lineNumber,
      startColumn: start.column,
      endLineNumber: end.lineNumber,
      endColumn: end.column,
    }
  }))
}
</script>

<template>
  <div ref="host" class="code-editor" />
</template>
