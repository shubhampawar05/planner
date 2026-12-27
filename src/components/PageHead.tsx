import type { ReactNode } from 'react'
import { longDate } from '../lib/dates'
import { useNow } from './data'

export function PageHead({ title, stat }: { title: string; stat?: ReactNode }) {
  const { today } = useNow()
  return (
    <header className="page-head on-scene">
      <div><p className="eyebrow">{longDate(today)}</p><h1>{title}</h1></div>
      {stat && <p className="page-stat">{stat}</p>}
    </header>
  )
}
