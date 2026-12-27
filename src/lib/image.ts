/** Decodes an uploaded picture and re-encodes it small enough to store and sync. */
export async function loadImage(file: File, maxSide = 1200): Promise<{ data: string; ratio: number }> {
  if (!file.type.startsWith('image/')) throw new Error(`"${file.name}" is not a picture.`)
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error(`"${file.name}" could not be opened. Try a JPG or PNG.`)
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  // WebP keeps transparency, which matters for cut-out faces. Safari falls back to PNG.
  let data = canvas.toDataURL('image/webp', 0.84)
  if (!data.startsWith('data:image/webp') && file.type !== 'image/png') data = canvas.toDataURL('image/jpeg', 0.84)
  return { data, ratio: canvas.height / canvas.width }
}
