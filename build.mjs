// Node 24. Bundles src/ (three.js and our own code, all offline) into pro.mira/ui/build.
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'esbuild'

const here = import.meta.dirname, out = join(here, 'pro.mira/ui/build')
await mkdir(out, { recursive: true })
const license = (await readFile(join(here, 'node_modules/three/LICENSE'), 'utf8')).trim().replaceAll('*/', '* /')
await build({ absWorkingDir: here, entryPoints: ['src/main.js'], outfile: join(out, 'office.js'), bundle: true, format: 'iife', platform: 'browser', target: 'es2022', minify: true, charset: 'utf8', legalComments: 'none', footer: { js: `/*!\nthree.js\n${license}\n*/` } })
await build({ absWorkingDir: here, entryPoints: ['src/style.css'], outfile: join(out, 'office.css'), minify: true })
