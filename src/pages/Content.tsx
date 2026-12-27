import { useState } from 'react'
import { CONTENT_STATUS } from '../config'
import { repo } from '../db/repo'
import type { ContentItem, ContentStatus } from '../db/types'
import { useData } from '../components/data'
import { Blocks } from '../components/Blocks'
import { PageHead } from '../components/PageHead'
import { AddRow, Dialog, Empty, Field, IconButton, removeWithUndo, save, Segmented } from '../components/ui'
import { shortDate } from '../lib/dates'
import { play } from '../lib/sound'

const PLATFORMS = ['Instagram', 'TikTok', 'YouTube', 'Blog', 'Newsletter', 'LinkedIn', 'Podcast']

export function ContentForm({ item, onClose }: { item: ContentItem; onClose: () => void }) {
  const [f, setF] = useState({ title: item.title, platform: item.platform, status: item.status, date: item.date, notes: item.notes })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const needsDate = f.status === 'Scheduled' && !f.date
  return (
    <Dialog title="Edit idea" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!f.title.trim() || needsDate) return; save(repo.patch('content', item.id, { ...f, title: f.title.trim(), platform: f.platform.trim() })); onClose() }}>
        <Field label="Title"><input value={f.title} maxLength={160} onChange={set('title')} /></Field>
        <Segmented label="Stage" value={f.status} options={CONTENT_STATUS} onChange={(status) => setF({ ...f, status })} />
        <div className="row fields">
          <Field label="Where"><input list="platforms" value={f.platform} maxLength={40} onChange={set('platform')} /></Field>
          <Field label="Date" error={needsDate ? 'Pick a date to schedule it.' : undefined}><input type="date" value={f.date} onChange={set('date')} /></Field>
        </div>
        <datalist id="platforms">{PLATFORMS.map((p) => <option key={p} value={p} />)}</datalist>
        <Field label="Notes"><textarea rows={5} value={f.notes} maxLength={5000} onChange={set('notes')} /></Field>
        <footer className="row between"><button type="button" className="btn link danger-text" onClick={() => { removeWithUndo(repo.remove({ table: 'content', ids: [item.id] }), 'Idea'); onClose() }}>Delete</button><button className="btn primary" disabled={!f.title.trim() || needsDate}>Save</button></footer>
      </form>
    </Dialog>
  )
}

const EMPTY: Record<ContentStatus, string> = { Idea: 'Add your first idea above.', Draft: 'Nothing in progress.', Scheduled: 'Nothing scheduled.', Posted: 'Nothing posted yet.' }

export function Content() {
  const { content } = useData()
  const [editing, setEditing] = useState<ContentItem | null>(null)
  const move = (c: ContentItem, by: number) => {
    const status = CONTENT_STATUS[CONTENT_STATUS.indexOf(c.status) + by]
    if (status === 'Scheduled' && !c.date) return setEditing({ ...c, status })
    play(status === 'Posted' ? 'cheer' : 'pop')
    save(repo.patch('content', c.id, { status }))
  }
  const posted = content.filter((c) => c.status === 'Posted').length
  return (
    <>
      <PageHead title="Content" stat={`${posted} posted`} />
      <Blocks page="content" blocks={CONTENT_STATUS.map((status, col) => {
        const items = content.filter((c) => c.status === status)
        return {
          id: status, title: { Idea: 'Ideas', Draft: 'Drafts', Scheduled: 'Scheduled', Posted: 'Posted' }[status], size: 'm', hint: String(items.length),
          body: (
            <>
              {col === 0 && <AddRow label="New idea" placeholder="Add an idea" onAdd={(title) => save(repo.put('content', { title, platform: '', status: 'Idea', date: '', notes: '', order: Date.now() }))} />}
              {items.length ? (
                <ul className="posts">{items.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="post" onClick={() => setEditing(c)} aria-label={`Edit ${c.title}`}><strong>{c.title}</strong>{(c.platform || c.date) && <small>{[c.platform, c.date && shortDate(c.date)].filter(Boolean).join(' · ')}</small>}</button>
                    <IconButton icon="left" label={`Move ${c.title} back`} disabled={col === 0} onClick={() => move(c, -1)} />
                    <IconButton icon="right" label={`Move ${c.title} forward`} disabled={col === 3} onClick={() => move(c, 1)} />
                  </li>
                ))}</ul>
              ) : <Empty>{EMPTY[status]}</Empty>}
            </>
          ),
        }
      })} />
      {editing && <ContentForm item={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
