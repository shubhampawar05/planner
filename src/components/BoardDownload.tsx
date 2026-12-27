import { useEffect, useMemo, useState } from 'react'
import { YEAR } from '../config'
import { drawBoard, fileName, PAPERS, pictures, type Format, type Picture } from '../lib/board'
import { downloadFile } from '../lib/download'
import { imagePdf } from '../lib/pdf'
import { play } from '../lib/sound'
import { Icon } from './Icon'
import { Dialog, toast } from './ui'

interface Made { format: Format; file: File; preview: string; waiting: number }

async function make(picture: Picture, format: Format): Promise<Omit<Made, 'preview' | 'format'> & { image: Blob }> {
  const { image, waiting } = await drawBoard(picture, format)
  const data = format.mm ? imagePdf(new Uint8Array(await image.arrayBuffer()), format, format.mm, `Vision Board ${YEAR}${picture.name ? `, ${picture.name}` : ''}`) : image
  return { image, waiting, file: new File([data], fileName(picture.name, format), { type: format.mm ? 'application/pdf' : 'image/jpeg' }) }
}

/** The file is made before the button is pressed: the preview is the real thing, and phones only allow sharing straight after a tap. */
export function BoardDownload({ picture, onClose }: { picture: Picture; onClose: () => void }) {
  const formats = useMemo(() => [...PAPERS, ...pictures({ w: screen.width * devicePixelRatio, h: screen.height * devicePixelRatio })], [])
  const [format, setFormat] = useState(PAPERS[0])
  /** The last one finished. It stays in view until the next is ready, so nothing flickers. */
  const [made, setMade] = useState<Made | null>(null)
  const [failed, setFailed] = useState<Format | null>(null)

  useEffect(() => {
    let gone = false
    make(picture, format).then(({ image, ...rest }) => {
      if (!gone) setMade({ ...rest, format, preview: URL.createObjectURL(image) })
    }).catch((e) => { console.error(e); if (!gone) setFailed(format) })
    return () => { gone = true }
  }, [picture, format])
  const preview = made?.preview
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const ready = made?.format === format ? made : null
  const broken = failed === format && !ready
  const files = ready && { files: [ready.file] }
  const share = async () => {
    try { await navigator.share(files!) } catch (e) {
      if ((e as Error).name !== 'AbortError') { console.error(e); toast('That could not be shared. Try Download instead.', { error: true }) }
    }
  }
  return (
    <Dialog title="Download your board" onClose={onClose}>
      <div className="stack">
        <div className="board-preview" aria-busy={!ready && !broken}>
          {broken ? <p className="muted" role="status">This could not be made. Try another one.</p> : made ? <img src={made.preview} alt={`Preview: ${made.format.label}`} /> : <p className="muted" role="status">Getting it ready…</p>}
        </div>
        <div className="board-formats" role="group" aria-label="What is it for?">
          {formats.map((f) => (
            <button key={f.id} type="button" aria-pressed={f === format} onClick={() => { setFailed(null); setFormat(f) }}>
              <span className="shape"><i style={{ aspectRatio: f.w / f.h, [f.w >= f.h ? 'width' : 'height']: f.id === 'poster' ? 34 : 26 }} /></span>
              <b>{f.label}</b><small>{f.mm ? 'PDF' : 'Picture'}</small>
            </button>
          ))}
        </div>
        <p className="muted small board-hint">{format.hint}</p>
        {!!ready?.waiting && <p className="small">{ready.waiting === 1 ? '1 photo has' : `${ready.waiting} photos have`} not reached this device yet and will be blank.</p>}
      </div>
      <footer className="row end">
        {files && navigator.canShare?.(files) && <button type="button" className="btn" onClick={() => void share()}><Icon name="share" />Share</button>}
        <button type="button" className="btn primary" disabled={!ready} onClick={() => { downloadFile(ready!.file, ready!.file.name); play('pop') }}><Icon name="download" />Download</button>
      </footer>
    </Dialog>
  )
}
