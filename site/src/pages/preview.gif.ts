import { readFile } from 'node:fs/promises'

// Serve the same GIF as the repository media kit without exposing the docs directory.
export async function GET() {
  const gif = await readFile('../docs/assets/preview.gif')
  return new Response(gif, { headers: { 'Content-Type': 'image/gif' } })
}
