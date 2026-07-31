const input = {
  index: '.build/index.js',
  node: '.build/node.js',
  web: '.build/web.js',
  miniprogram: '.build/miniprogram.js',
}

const createOutput = (format, extension) => ({
  dir: 'dist',
  format,
  entryFileNames: `[name].${extension}`,
  chunkFileNames: `chunks/[name]-[hash].${extension}`,
  sourcemap: true,
})

export default {
  input,
  external: id => id === '@napi-rs/canvas' || id.startsWith('node:'),
  output: [createOutput('es', 'js'), createOutput('cjs', 'cjs')],
  treeshake: {
    moduleSideEffects: false,
  },
}
