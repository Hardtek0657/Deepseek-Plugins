import { build } from '../../harness/node_modules/.pnpm/node_modules/esbuild/lib/main.js'

await build({
  absWorkingDir: import.meta.dirname, entryPoints: ['office.jsx'], outfile: 'client.js',
  bundle: true, format: 'iife', jsxFactory: 'h', jsxFragment: 'React.Fragment',
  banner: { js: '// Generated from office.jsx and scene.js with npm run build.' },
})
