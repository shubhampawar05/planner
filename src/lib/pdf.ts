const POINTS_PER_MM = 72 / 25.4

/** Text in a PDF's details, as UTF-16 so any language works. */
const pdfText = (s: string) => `<FEFF${Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase()}>`

/** A one-page PDF filled by one JPEG. Text is part of the picture, so every language and emoji looks as it does on screen. */
export function imagePdf(jpeg: Uint8Array, px: { w: number; h: number }, mm: { w: number; h: number }, title: string): Uint8Array<ArrayBuffer> {
  const [w, h] = [mm.w, mm.h].map((n) => (n * POINTS_PER_MM).toFixed(2))
  const draw = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`
  const enc = new TextEncoder()
  const parts: Uint8Array[] = []
  const starts: number[] = []
  let size = 0
  const add = (p: string | Uint8Array) => { const b = typeof p === 'string' ? enc.encode(p) : p; parts.push(b); size += b.length }
  const object = (...body: (string | Uint8Array)[]) => { starts.push(size); add(`${starts.length} 0 obj\n`); body.forEach(add); add('\nendobj\n') }

  add('%PDF-1.4\n')
  add(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])) // Marks the file as binary.
  object('<< /Type /Catalog /Pages 2 0 R >>')
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`)
  object(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
  object(`<< /Type /XObject /Subtype /Image /Width ${px.w} /Height ${px.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream')
  object(`<< /Title ${pdfText(title)} >>`)
  const table = size
  add(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`)
  add(`trailer\n<< /Size ${starts.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${table}\n%%EOF\n`)

  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
