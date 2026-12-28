import type { APIRoute } from 'astro'

// Each silhouette ends at the same two points at the base of the crease.
const buns = [
  {
    // Round
    shape: 'M250 78C141-66-17 72-17 240C-17 383 116 467 218 376',
    shade: 'M-20 200C5 352 174 403 250 277',
    crease: 'M218 376Q263 303 238 215Q251 225 253 247L264 221Q253 313 282 376L250 330Z',
    shine: 'M47 157Q65 111 106 87M35 188l-2 8',
    face:
      '<circle cx="158" cy="122" r="11"/>' +
      '<circle cx="342" cy="122" r="11"/>' +
      '<rect x="224" y="134" width="52" height="9" rx="4"/>',
    patch: 'translate(397 248)',
  },
  {
    // Low and wide
    shape: 'M250 74C168-16 72 39 32 134C-136 267 8 477 218 376',
    shade: 'M-48 234C-19 369 161 401 250 291',
    crease: 'M218 376C261 325 239 252 213 214Q245 222 255 265L278 230Q245 314 282 376L250 333Z',
    shine: 'M9 216Q18 191 51 166M2 247v7',
    face:
      '<path d="M144 125h35m142 0h35m-125 14h38"' +
      ' stroke="currentColor" stroke-width="11"' +
      ' stroke-linecap="round"/>' +
      '<path d="M126 151h41m166 0h41"' +
      ' stroke="#b6001c" stroke-width="16"' +
      ' stroke-linecap="round"/>',
    patch: 'translate(418 263) rotate(13)',
  },
  {
    // Heart
    shape: 'M250 104C182-48-24 14-34 195C-48 363 92 478 218 376',
    shade: 'M-40 158C-2 359 173 404 250 258',
    crease: 'M218 376Q250 307 228 210Q245 228 250 263Q257 226 278 211Q246 303 282 376L250 321Z',
    shine: 'M18 163Q30 109 76 86M14 194v6',
    face:
      '<circle cx="142" cy="125" r="12"/>' +
      '<circle cx="358" cy="125" r="12"/>' +
      '<path d="M219 139q31 30 62 0"' +
      ' stroke="currentColor" stroke-width="10"' +
      ' fill="none"' +
      ' stroke-linecap="round"/>' +
      '<g' +
      ' fill="#ff7780"><ellipse cx="131" cy="157" rx="24" ry="10"/>' +
      '<ellipse cx="369" cy="157" rx="24" ry="10"/>' +
      '</g>',
    patch: 'translate(389 250) rotate(-10)',
  },
  {
    // Two scoops
    shape: 'M250 71C170-25 54 31 37 131C-120 238-10 522 218 376',
    shade: 'M-37 245C-10 375 178 410 250 255',
    crease:
      'M218 376C266 294 209 198 154 194Q220 184 250 248' +
      'Q281 185 346 194C291 198 234 294 282 376L250 318Z',
    shine: 'M10 237Q22 194 77 174M7 271v6',
    face:
      '<circle cx="182" cy="109" r="10"/>' +
      '<circle cx="318" cy="109" r="10"/>' +
      '<ellipse cx="250" cy="132" rx="14" ry="17"/>',
    patch: 'translate(408 275) rotate(-17)',
  },
  {
    // Loaf
    shape: 'M250 63C172 1 16 13-11 133C-66 392 14 454 218 376',
    shade: 'M-32 216Q-40 422 250 309',
    crease: 'M218 376Q264 286 222 223Q245 232 250 250Q260 230 279 225Q237 302 282 376L250 338Z',
    shine: 'M25 158Q31 99 71 84M20 190v8',
    face:
      '<path d="M141 111l38 17-38 14m218-31-38 17 38 14m-132 4q23-17 46 0"' +
      ' fill="none"' +
      ' stroke="currentColor" stroke-width="11"' +
      ' stroke-linecap="round" stroke-linejoin="round"/>',
    patch: 'translate(411 254) rotate(36)',
  },
  {
    // Extra large
    shape: 'M250 79C160-34 29 45 20 125C-146 301 39 523 218 376',
    shade: 'M-45 230C-3 410 222 389 250 262',
    crease:
      'M218 376C274 292 200 182 130 200Q190 170 250 245' +
      'Q310 170 370 200C300 182 226 292 282 376L250 327Z',
    shine: 'M-2 242Q10 199 57 175M-5 275v6',
    face:
      '<circle cx="175" cy="119" r="9"/>' +
      '<circle cx="325" cy="119" r="9"/>' +
      '<rect x="230" y="131" width="40" height="8" rx="4"/>',
    patch: 'translate(413 272) scale(.85)',
  },
]

export function getStaticPaths() {
  return buns.map((bun, i) => ({ params: { id: String(i + 1) }, props: bun }))
}

export const GET: APIRoute = ({ props }) => {
  const { shape, shade, crease, shine, face, patch } = props
  // Mirror the Bézier segments in reverse order so the border stays continuous.
  const coords = shape.match(/-?\d+/g).map(Number)
  let right = ''
  for (let i = coords.length - 4; i >= 0; i -= 2) {
    right += (i % 6 === 4 ? 'C' : ' ') + (500 - coords[i]) + ' ' + coords[i + 1]
  }
  const outline = shape + 'Q243 357 250 326Q257 357 282 376' + right + 'Z'
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-68 0 636 470" color="#1c0e0c">
 <defs>
  <path id="bun" d="${outline}"/>
  <clipPath id="edge"><use href="#bun"/></clipPath>
  <path id="shade" d="${shade}L250 346 210 433H-70V150Z" fill="#a9001c"/>
  <g id="strip" fill="#fff1d9" stroke="currentColor" stroke-width="7">
   <rect x="-64" y="-18" width="128" height="36" rx="12"/>
   <path stroke-width="4" stroke-linecap="round"
     d="M-51-6h.1m0 12h.1M-40 0h.1M-29-6h.1m0 12h.1M51-6h.1m0 12h.1M40 0h.1M29-6h.1m0 12h.1"/>
  </g>
 </defs>
 <use href="#bun" paint-order="stroke" fill="#fa1229" stroke="#fff8e8"
   stroke-width="30" stroke-linejoin="round"/>
 <g clip-path="url(#edge)">
  <use href="#shade"/><use href="#shade" transform="translate(500 0) scale(-1 1)"/>
  <path fill="currentColor" d="${crease}"/>
 </g>
 <use href="#bun" fill="none" stroke="currentColor" stroke-width="15" stroke-linejoin="round"/>
 <g fill="currentColor">${face}</g>
 <path d="${shine}" stroke="#ff8082" fill="none" stroke-width="13" stroke-linecap="round"/>
 <g transform="${patch}">
   <use href="#strip" transform="rotate(36)"/>
   <use href="#strip" transform="rotate(-52)"/></g>
</svg>`,
    { headers: { 'Content-Type': 'image/svg+xml' } },
  )
}
