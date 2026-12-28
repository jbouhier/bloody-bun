import { readFileSync } from 'node:fs'
export function GET() {
  return new Response(readFileSync('../skills/bbun/SKILL.md'), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
}
