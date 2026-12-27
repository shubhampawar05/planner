import { mix, readable } from '../lib/color'

/** Turns two favourite colours into the variables the stylesheet uses. */
export function applyTheme(c1: string, c2: string) {
  const root = document.documentElement.style
  root.setProperty('--c1', mix(c1, '#ffffff', 0.18))
  root.setProperty('--c2', mix(c2, '#ffffff', 0.1))
  root.setProperty('--accent', readable(mix(c2, '#4b4fb0', 0.45)))
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mix(c1, '#ffffff', 0.18))
}
