import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { Phase } from '../lib/dates'
import { makeGrade, rng } from './grade'
import { sceneById, type SceneId } from './lands'
import type { Pt } from './parts'
import './scene.css'

const VIEW = '0 -240 1600 1000'
const FIT = 'xMidYMax slice'

const Sky = memo(function Sky({ id, phase, uid }: { id: SceneId; phase: Phase; uid: string }) {
  const def = sceneById(id)
  const g = makeGrade(phase, def.skyTint)
  const [x, y] = phase === 'sunset' ? [530, 390] : phase === 'day' ? [1130, 90] : def.sun
  const rand = rng(99)
  return (
    <>
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          {g.sky.map((c, i) => <stop key={i} offset={[0.16, 0.5, 0.8][i]} stopColor={c} />)}
        </linearGradient>
        <radialGradient id={`sun-${uid}`}><stop stopColor={g.sun} stopOpacity="0.75" /><stop offset="1" stopColor={g.sun} stopOpacity="0" /></radialGradient>
      </defs>
      <rect x="-10" y="-250" width="1620" height="1020" fill={`url(#sky-${uid})`} />
      {phase === 'night' && Array.from({ length: 110 }, (_, i) => <circle key={i} cx={rand() * 1600} cy={-230 + rand() * 560} r={0.6 + rand() * 1.5} fill="#fff" opacity={0.35 + rand() * 0.6} />)}
      {phase !== 'night' && [[-560, 120], [-330, 90], [-80, 130], [190, 80], [430, 110]].map(([dx, w]) => (
        <polygon key={dx} points={`${x + 40},${y - 1300} ${x + 40 + w},${y - 1300} ${x + dx + w * 2},760 ${x + dx},760`} fill="#fff" opacity="0.1" />
      ))}
      <circle cx={x} cy={y} r={phase === 'night' ? 120 : 210} fill={`url(#sun-${uid})`} />
      <circle cx={x} cy={y} r={phase === 'night' ? 30 : 38} fill={g.sun} />
      {phase === 'night' && <circle cx={x + 13} cy={y - 8} r="25" fill={g.sky[1]} />}
    </>
  )
})

const Defs = () => (
  <defs>
    <linearGradient id="aurora-a" x1="0" x2="1"><stop stopColor="#6ff0c0" stopOpacity="0" /><stop offset="0.35" stopColor="#6ff0c0" stopOpacity="0.8" /><stop offset="0.7" stopColor="#7fd0ff" stopOpacity="0.6" /><stop offset="1" stopColor="#b79bff" stopOpacity="0" /></linearGradient>
    <linearGradient id="aurora-b" x1="0" x2="1"><stop stopColor="#b79bff" stopOpacity="0" /><stop offset="0.5" stopColor="#c69bff" stopOpacity="0.6" /><stop offset="1" stopColor="#6ff0c0" stopOpacity="0" /></linearGradient>
  </defs>
)

const Land = memo(function Land({ id, phase }: { id: SceneId; phase: Phase }) {
  const def = sceneById(id)
  return <><Defs />{def.land(makeGrade(phase, def.skyTint))}</>
})

const Front = memo(function Front({ id, phase }: { id: SceneId; phase: Phase }) {
  const def = sceneById(id)
  return <>{def.front(makeGrade(phase, def.skyTint))}</>
})

/** Small static picture for the scene picker. */
export const SceneThumb = memo(function SceneThumb({ id, phase }: { id: SceneId; phase: Phase }) {
  return (
    <svg viewBox="340 60 960 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <Sky id={id} phase={phase} uid={`t-${id}`} />
      <Land id={id} phase={phase} />
    </svg>
  )
})

const CLOUD = 'M22 58C4 58-2 36 16 30 16 12 40 4 52 18 62-4 98-2 102 22 124 16 140 34 130 48 128 56 120 58 112 58Z'
const CLOUDS = [[6, 14, 1.2, 90], [38, 34, 0.85, 120], [62, 9, 1.5, 150], [84, 26, 1.1, 105]]

function Clouds({ phase }: { phase: Phase }) {
  const fill = { sunrise: '#fff6ee', day: '#ffffff', sunset: '#f3b7b4', night: '#6d74ad' }[phase]
  return (
    <>
      {CLOUDS.map(([x, y, s, secs], i) => (
        <svg key={i} className="cloud" viewBox="0 0 136 60" aria-hidden="true" style={{ left: `${x}%`, top: `${y}%`, width: 130 * s, animationDuration: `${secs}s`, animationDelay: `${-i * 23}s` }}>
          <path d={CLOUD} fill={fill} />
        </svg>
      ))}
    </>
  )
}

function Particles({ id, phase }: { id: SceneId; phase: Phase }) {
  const kind = phase === 'night' && id !== 'aurora' ? 'fireflies' : sceneById(id).particles
  const items = useMemo(() => {
    const rand = rng(7)
    return Array.from({ length: kind === 'gulls' ? 5 : 22 }, () => ({ x: rand() * 100, y: rand() * 100, d: 9 + rand() * 12, s: 0.6 + rand() * 0.9 }))
  }, [kind])
  return (
    <div className={`particles ${kind}`}>
      {items.map((p, i) => (
        <i key={i} style={{ left: `${p.x}%`, top: `${kind === 'gulls' ? 18 + p.y * 0.25 : p.y}%`, animationDuration: `${p.d}s`, animationDelay: `${-p.d * p.s}s`, scale: p.s }}>
          {kind === 'gulls' && <svg viewBox="0 0 30 12"><path d="M1 9Q8 0 15 8 22 0 29 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>}
        </i>
      ))}
    </div>
  )
}

/** Eases a number towards its target, or jumps when motion is off. */
function useEased(target: number): number {
  const [value, setValue] = useState(target)
  const now = useRef(target)
  useEffect(() => {
    const from = now.current
    if (from === target) return
    const still = document.documentElement.dataset.motion === 'off'
    const start = performance.now()
    let frame = requestAnimationFrame(function step(t) {
      const k = still ? 1 : Math.min(1, (t - start) / 1100)
      now.current = from + (target - from) * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2)
      setValue(now.current)
      if (k < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [target])
  return value
}

function along(path: Pt[], t: number): Pt {
  const legs = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]))
  let left = t * legs.reduce((a, b) => a + b, 0)
  for (let i = 0; i < legs.length; i++) {
    if (left <= legs[i]) {
      const k = left / legs[i]
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k]
    }
    left -= legs[i]
  }
  return path[path.length - 1]
}

export function Climber({ face }: { face?: string }) {
  return (
    <g className="climber-body">
      <path d="M17-30 25 2" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="-17" y="-42" width="13" height="23" rx="5" fill="#e07a5f" />
      <path d="M-5-16V-2M6-16V-2" stroke="#2b2f5b" strokeWidth="7" strokeLinecap="round" />
      <path d="M-7 0h5M4 0h6" stroke="#7a4a3a" strokeWidth="5" strokeLinecap="round" />
      <rect x="-11" y="-42" width="23" height="28" rx="9" fill="#3d4486" />
      <path d="M9-34 17-26" stroke="#3d4486" strokeWidth="6" strokeLinecap="round" />
      {face ? (
        <>
          <circle cy="-62" r="23.5" fill="#fff" />
          <clipPath id="face-clip"><circle cy="-62" r="21.5" /></clipPath>
          <image href={face} x="-21.5" y="-83.5" width="43" height="43" clipPath="url(#face-clip)" preserveAspectRatio="xMidYMid slice" />
        </>
      ) : (
        <>
          <circle cy="-56" r="15" fill="#f4c9a8" />
          <path d="M-16-58A16 16 0 0 1 16-58Z" fill="#e8b84a" /><rect x="-17" y="-61" width="34" height="6" rx="3" fill="#fff3d0" /><circle cy="-76" r="4.5" fill="#fff3d0" />
          <circle cx="-5" cy="-51" r="1.8" fill="#2b2f5b" /><circle cx="6" cy="-51" r="1.8" fill="#2b2f5b" />
          <path d="M-3-46Q.5-43 4-46" stroke="#2b2f5b" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </>
      )}
    </g>
  )
}

function Climb({ id, progress, face }: { id: SceneId; progress: number; face?: string }) {
  const { path } = sceneById(id)
  const t = useEased(progress)
  const [x, y] = along(path, t)
  const [fx, fy] = along(path, 0.3)
  const [sx, sy] = path[path.length - 1]
  const line = path.map((p) => p.join(' ')).join('L')
  const flag = (px: number, py: number, color: string) => (
    <g transform={`translate(${px} ${py})`}><path d="M0 2V-36" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><path className="flag" d="M1-36 25-28 1-19Z" fill={color} /></g>
  )
  return (
    <>
      <path d={`M${line}`} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray="0 12" opacity="0.9" />
      {flag(fx - 12, fy, '#ef7d6d')}
      {progress >= 1 && flag(sx + 22, sy + 4, '#ffd166')}
      <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><Climber face={face} /></g>
    </>
  )
}

/** The living backdrop behind every page. Moving parts are separate layers so the art is painted once. */
export function Scene({ id, phase, progress, face }: { id: SceneId; phase: Phase; progress: number; face?: string }) {
  return (
    <div className="scene" aria-hidden="true">
      <svg viewBox={VIEW} preserveAspectRatio={FIT}><Sky id={id} phase={phase} uid="main" /></svg>
      <Clouds phase={phase} />
      <svg viewBox={VIEW} preserveAspectRatio={FIT}><Land id={id} phase={phase} /></svg>
      <svg viewBox={VIEW} preserveAspectRatio={FIT}><Climb key={id} id={id} progress={progress} face={face} /></svg>
      <svg className="scene-front" viewBox={VIEW} preserveAspectRatio={FIT}><Front id={id} phase={phase} /></svg>
      <Particles id={id} phase={phase} />
      <div className="scene-grain" />
    </div>
  )
}
