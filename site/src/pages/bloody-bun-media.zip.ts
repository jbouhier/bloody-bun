import { readFileSync } from 'node:fs'

import { zipSync } from 'fflate'

import { film, logos, mascot, social } from '../media'

export function GET() {
  const files = [...film, ...mascot, ...logos, ...social].map(([name]) => {
    const folder = name === 'preview.gif' ? '../docs/assets/' : 'public/'
    return [name, readFileSync(folder + name)]
  })
  // The footage and images are already compressed.
  const zip = zipSync(Object.fromEntries(files), { level: 0 })
  return new Response(zip, { headers: { 'Content-Type': 'application/zip' } })
}
