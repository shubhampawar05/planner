import { repo } from '../db/repo'
import { SceneThumb } from '../scene/Scene'
import { SCENES } from '../scene/lands'
import { useData, usePhase } from './data'
import { Dialog, save } from './ui'

export function SceneGrid() {
  const d = useData()
  const phase = usePhase()
  return (
    <div className="scene-grid" role="group" aria-label="Scene">
      {SCENES.map((s) => (
        <button key={s.id} type="button" aria-pressed={d.get('scene') === s.id} onClick={() => save(repo.setSetting('scene', s.id))}><SceneThumb id={s.id} phase={phase} /><span>{s.name}</span></button>
      ))}
    </div>
  )
}

export function FollowTime() {
  const auto = useData().get('phase') === 'auto'
  const phase = usePhase()
  return <label className="switch"><input type="checkbox" role="switch" checked={auto} onChange={() => save(repo.setSetting('phase', auto ? phase : 'auto'))} /><span>Follow the time of day</span></label>
}

export const ScenePicker = ({ onClose }: { onClose: () => void }) => <Dialog title="Scene" wide onClose={onClose}><SceneGrid /><FollowTime /></Dialog>
