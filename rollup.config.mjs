const input = {
  index: '.build/index.js',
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
  output: [createOutput('es', 'js'), createOutput('cjs', 'cjs')],
  treeshake: {
    moduleSideEffects: false,
  },
}
