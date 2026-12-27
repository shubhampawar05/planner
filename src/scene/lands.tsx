import type { ReactNode } from 'react'
import { mix } from '../lib/color'
import type { Grade } from './grade'
import { Blades, BlossomTree, Cabin, Cactus, Flowers, Peak, Pine, Rock, type Pt } from './parts'

export type SceneId = 'alpine' | 'cove' | 'canyon' | 'blossom' | 'aurora'
export interface SceneDef {
  id: SceneId
  name: string
  skyTint: string
  sun: Pt
  particles: 'pollen' | 'gulls' | 'dust' | 'petals' | 'snow'
  /** The climb, from the ground to the summit. Kept within x 500–1100 so phones see all of it. */
  path: Pt[]
  land: (g: Grade) => ReactNode
  /** Large out-of-focus shapes at the edges. */
  front: (g: Grade) => ReactNode
}

const pineRow = (g: Grade, xs: number[], y: number, s: number, d: number, color = '#5f9f98', snow = false) =>
  xs.map((x, i) => <Pine key={x} x={x} y={y + ((i * 7) % 9)} s={s * (0.75 + ((i * 37) % 10) / 22)} color={color} snow={snow} tone={(h) => g.far(h, d)} />)

const sidePines = (g: Grade, color: string) => (
  <>
    <Pine x={30} y={790} s={3.6} color={color} tone={g.c} />
    <Pine x={190} y={800} s={2.1} color={color} tone={g.c} />
    <Pine x={1580} y={800} s={4.1} color={color} tone={g.c} />
    <Pine x={1400} y={800} s={2.2} color={color} tone={g.c} />
  </>
)

const alpine: SceneDef = {
  id: 'alpine', name: 'Alpine meadow', skyTint: '#ffe9dc', sun: [1130, 250], particles: 'pollen',
  path: [[655, 610], [610, 560], [735, 510], [672, 455], [778, 405], [735, 350], [806, 300], [790, 245], [822, 176]],
  land: (g) => (
    <>
      {([[90, 300, 330, 260, 1], [420, 330, 260, 240, 2], [1180, 285, 300, 280, 3], [1480, 300, 280, 260, 4]] as const).map(([x, y, l, r, seed]) => (
        <Peak key={x} x={x} y={y} base={620} l={l} r={r} seed={seed} lit="#c9bfe0" shade="#a5a3d8" snow={0.3} tone={(h) => g.far(h, 0.52)} />
      ))}
      <Peak x={255} y={380} base={620} l={250} r={230} seed={8} lit="#cdbfd8" shade="#9593d0" snow={0.32} tone={(h) => g.far(h, 0.3)} />
      <Peak x={1340} y={330} base={620} l={290} r={300} seed={12} lit="#cdbfd8" shade="#9593d0" snow={0.3} tone={(h) => g.far(h, 0.28)} />
      <Peak x={985} y={310} base={620} l={200} r={230} seed={21} lit="#cfc0d6" shade="#8080c6" snow={0.26} tone={(h) => g.far(h, 0.12)} />
      <Peak x={820} y={176} base={620} l={330} r={300} seed={35} rows={8} lit="#d8c8d8" shade="#7d7ec8" snow={0.36} tone={(h) => g.far(h, 0.04)} />
      <rect x="0" y="520" width="1600" height="110" fill={g.sky[2]} opacity="0.28" />
      <path d="M0 610C260 580 420 606 700 598S1240 586 1600 606V760H0Z" fill={g.far('#a9c79b', 0.12)} />
      {pineRow(g, [40, 95, 150, 215, 262, 320, 372, 430, 480, 548, 1010, 1060, 1120, 1290, 1345, 1400, 1452, 1505, 1560], 610, 0.62, 0.3)}
      <path d="M0 640C300 612 600 640 860 630S1330 618 1600 642V760H0Z" fill={g.c('#b9cf95')} />
      <Blades y0={640} y1={756} n={700} seed={5} color={g.c('#87a878')} />
      <Flowers y0={650} y1={750} n={46} seed={9} colors={['#ffffff', '#f6a7a0', '#ffe08a', '#c9b4f5']} tone={g.c} />
      <Rock x={520} y={655} s={0.9} tone={g.c} /><Rock x={905} y={652} s={0.6} tone={g.c} /><Rock x={1345} y={672} s={1.1} tone={g.c} />
      <Pine x={560} y={672} s={0.95} tone={g.c} shadow={g.c('#5f8a75')} />
      <Pine x={985} y={664} s={0.85} tone={g.c} shadow={g.c('#5f8a75')} />
      <Cabin x={1130} y={655} s={0.95} g={g} />
      <Pine x={1052} y={690} s={1.05} tone={g.c} shadow={g.c('#5f8a75')} />
      <Pine x={440} y={700} s={1.15} tone={g.c} shadow={g.c('#5f8a75')} />
    </>
  ),
  front: (g) => sidePines(g, '#3f7f72'),
}

const cove: SceneDef = {
  id: 'cove', name: 'Lighthouse cove', skyTint: '#d9f3f5', sun: [1180, 300], particles: 'gulls',
  path: [[700, 668], [628, 610], [752, 560], [690, 505], [812, 462], [752, 410], [850, 366], [802, 336]],
  land: (g) => (
    <>
      <Peak x={250} y={455} base={560} l={250} r={220} seed={41} rows={4} lit="#b7cfc9" shade="#8ab0bd" tone={(h) => g.far(h, 0.5)} />
      <Peak x={1390} y={470} base={560} l={220} r={260} seed={45} rows={4} lit="#b7cfc9" shade="#8ab0bd" tone={(h) => g.far(h, 0.45)} />
      <rect x="0" y="545" width="1600" height="215" fill={g.far('#6db9cf', 0.22)} />
      <path d="M0 582H1600V760H0Z" fill={g.c('#5daec9')} />
      <path d="M0 624C200 616 420 632 640 624S1180 616 1600 628V760H0Z" fill={g.c('#4c9dbf')} />
      {Array.from({ length: 34 }, (_, i) => (
        <path key={i} d={`M${(i * 173) % 1600} ${560 + ((i * 29) % 120)}h${26 + ((i * 17) % 60)}`} stroke={g.phase === 'sunset' ? '#ffd9a0' : g.far('#ffffff', 0.1)} strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
      ))}
      <g transform="translate(1240 598)">
        <path d="M-34 0H36L24 16H-22Z" fill={g.c('#c9674f')} />
        <path d="M0-4V-74L-30-8Z" fill={g.c('#ffffff')} /><path d="M5-8V-62L32-8Z" fill={g.c('#ffe3d1')} />
      </g>
      <Peak x={820} y={300} base={690} l={360} r={330} seed={52} rows={8} lit="#c3cf9f" shade="#7fa58f" tone={(h) => g.far(h, 0.03)} />
      <Peak x={1010} y={520} base={690} l={170} r={210} seed={58} rows={4} lit="#cbbfa8" shade="#9a9a94" tone={g.c} />
      <Peak x={560} y={560} base={690} l={170} r={150} seed={61} rows={4} lit="#cbbfa8" shade="#8f9592" tone={g.c} />
      <path d="M0 700C240 668 520 690 800 678S1340 690 1600 672V760H0Z" fill={g.c('#f0dcb4')} />
      <path d="M0 700C240 668 520 690 800 678S1340 690 1600 672" stroke={g.c('#ffffff')} strokeWidth="7" fill="none" opacity="0.75" />
      <Blades y0={700} y1={756} n={240} seed={3} color={g.c('#d2b57f')} len={3} lean={4} />
      <Rock x={430} y={706} s={1.2} color="#9aa3a8" tone={g.c} /><Rock x={1090} y={700} s={0.9} color="#9aa3a8" tone={g.c} />
      <g transform="translate(826 308)">
        {g.dark && <><polygon points="0,-92 -1100,-265 -1100,-35" fill={g.glow} opacity="0.16" /><polygon points="0,-92 1100,-195 1100,35" fill={g.glow} opacity="0.16" /></>}
        <polygon points="-15,8 -10,-76 10,-76 15,8" fill={g.c('#ffffff')} />
        <polygon points="-13.5,-16 -12,-42 12,-42 13.5,-16" fill={g.c('#e0705c')} />
        <rect x="-14" y="-82" width="28" height="7" rx="2" fill={g.c('#4a5578')} />
        <rect x="-8" y="-100" width="16" height="18" fill={g.glow} />
        <polygon points="-13,-100 0,-116 13,-100" fill={g.c('#e0705c')} />
      </g>
    </>
  ),
  front: (g) => (
    <>
      <path d="M-40 780C-10 560 70 470 190 560S330 700 360 790Z" fill={g.c('#4f8f86')} />
      <path d="M1640 780C1620 540 1530 480 1440 580S1320 720 1290 790Z" fill={g.c('#4f8f86')} />
    </>
  ),
}

const Mesa = ({ x, y, w, base, tone, seed }: { x: number; y: number; w: number; base: number; tone: (h: string) => string; seed: number }) => {
  const h = base - y
  const slope = w * 0.22
  const bands = ['#dc8f6c', '#cf7a5c', '#e09b75', '#c46d55', '#d68562']
  return (
    <g>
      {bands.map((b, i) => {
        const t0 = i / 5
        const t1 = (i + 1) / 5
        const at = (t: number) => w / 2 + slope * t * t * 2 + ((seed * (i + 3)) % 7)
        const shadeX = (t: number) => x - w * 0.12 - slope * t
        return (
          <g key={i}>
            <polygon points={`${x - at(t0)},${y + h * t0} ${x + at(t0)},${y + h * t0} ${x + at(t1)},${y + h * t1 + 1} ${x - at(t1)},${y + h * t1 + 1}`} fill={tone(b)} />
            <polygon points={`${x - at(t0)},${y + h * t0} ${shadeX(t0)},${y + h * t0} ${shadeX(t1)},${y + h * t1 + 1} ${x - at(t1)},${y + h * t1 + 1}`} fill={tone(mix(b, '#6a4a86', 0.38))} />
          </g>
        )
      })}
    </g>
  )
}

const canyon: SceneDef = {
  id: 'canyon', name: 'Red canyon', skyTint: '#ffe2c4', sun: [1150, 240], particles: 'dust',
  path: [[690, 640], [600, 588], [770, 545], [668, 490], [826, 446], [734, 392], [850, 342], [770, 288], [822, 206]],
  land: (g) => (
    <>
      <Mesa x={180} y={400} w={260} base={620} seed={1} tone={(h) => g.far(h, 0.5)} />
      <Mesa x={470} y={470} w={130} base={620} seed={2} tone={(h) => g.far(h, 0.55)} />
      <Mesa x={1390} y={380} w={280} base={620} seed={4} tone={(h) => g.far(h, 0.45)} />
      <Mesa x={1160} y={450} w={120} base={620} seed={5} tone={(h) => g.far(h, 0.5)} />
      <Mesa x={1000} y={400} w={150} base={640} seed={3} tone={(h) => g.far(h, 0.18)} />
      <Mesa x={810} y={330} w={300} base={650} seed={6} tone={(h) => g.far(h, 0.05)} />
      <Mesa x={815} y={206} w={130} base={345} seed={7} tone={(h) => g.far(h, 0.05)} />
      <path d="M0 616C220 580 430 632 690 612S1220 580 1600 622V760H0Z" fill={g.far('#eeb48b', 0.1)} />
      <path d="M0 662C300 622 560 676 900 648S1400 640 1600 660V760H0Z" fill={g.c('#e8a67c')} />
      <path d="M0 712C360 668 720 730 1080 694S1480 700 1600 706V760H0Z" fill={g.c('#dd946e')} />
      <Blades y0={660} y1={756} n={260} seed={6} color={g.c('#c47a5b')} len={2.5} lean={9} />
      <Cactus x={545} y={668} s={0.8} tone={g.c} /><Cactus x={1040} y={662} s={0.62} tone={g.c} /><Cactus x={430} y={712} s={1.2} tone={g.c} /><Cactus x={1330} y={690} s={1.05} tone={g.c} />
      <Rock x={930} y={690} s={1} color="#b9745f" tone={g.c} /><Rock x={640} y={706} s={0.7} color="#b9745f" tone={g.c} />
      <g transform="translate(1165 672)">
        <polygon points="-58,14 0,-52 58,14" fill={g.c('#f5ead6')} /><polygon points="0,-52 58,14 24,14" fill={g.c('#dcc9b0')} />
        <polygon points="0,-30 -16,14 16,14" fill={g.dark ? g.glow : g.c('#8a5a56')} />
        {g.dark && <g transform="translate(-92 14)"><circle r="42" fill={g.glow} opacity="0.2" /><path d="M-9 0C-14-14-2-16 0-30 4-16 14-12 9 0Z" fill="#ffb25c" /></g>}
      </g>
    </>
  ),
  front: (g) => (
    <>
      <path d="M-40 790V470L90 455 130 560 210 585 260 790Z" fill={g.c('#a9594c')} />
      <path d="M1640 790V430L1520 440 1480 570 1400 600 1350 790Z" fill={g.c('#a9594c')} />
    </>
  ),
}

const blossom: SceneDef = {
  id: 'blossom', name: 'Blossom hills', skyTint: '#ffe0ec', sun: [1150, 260], particles: 'petals',
  path: [[690, 664], [610, 606], [778, 558], [672, 498], [842, 452], [742, 396], [852, 344], [782, 304], [806, 268]],
  land: (g) => (
    <>
      <path d="M0 560C120 380 300 400 420 520S640 420 760 540 1080 380 1230 500 1480 400 1600 480V700H0Z" fill={g.far('#a9c4cf', 0.5)} />
      <path d="M0 590C160 470 340 500 470 580S900 560 1080 570 1380 470 1600 560V700H0Z" fill={g.far('#9cc3ae', 0.32)} />
      <path d="M420 700C520 520 660 262 812 262S1090 520 1200 700Z" fill={g.c('#a5cf95')} />
      <path d="M420 700C520 520 660 262 812 262 740 330 700 520 690 700Z" fill={g.c('#7fb58c')} />
      {[330, 395, 462, 530, 600].map((y, i) => (
        <path key={y} d={`M${748 - i * 62} ${y + 14}C${790 - i * 30} ${y + 34} ${850 + i * 30} ${y + 34} ${884 + i * 58} ${y + 6}`} stroke={g.c('#6fa680')} strokeWidth="5" fill="none" opacity="0.5" strokeLinecap="round" />
      ))}
      <g transform="translate(812 266)">
        {[-20, 20].map((x) => <rect key={x} x={x - 2} y="-34" width="4" height="36" fill={g.c('#b5564e')} />)}
        <rect x="-26" y="0" width="52" height="5" fill={g.c('#e9dccb')} />
        <path d="M-38-32Q-18-38 0-58 18-38 38-32Z" fill={g.c('#5d6f96')} /><circle cy="-59" r="3.5" fill={g.c('#ffe08a')} />
        {g.dark && <circle cy="-18" r="6" fill={g.glow} />}
      </g>
      <BlossomTree x={950} y={470} s={0.5} seed={3} tone={(h) => g.far(h, 0.08)} /><BlossomTree x={632} y={545} s={0.55} seed={4} tone={(h) => g.far(h, 0.08)} />
      <path d="M0 650C260 610 470 664 760 650S1300 612 1600 648V760H0Z" fill={g.c('#b3d692')} />
      <path d="M1010 640C930 664 1080 684 960 712S1040 748 1000 770H1160C1180 740 1060 726 1120 700S1000 668 1046 640Z" fill={g.c('#8cc9dc')} />
      <Blades y0={660} y1={756} n={520} seed={11} color={g.c('#7fb072')} />
      <Flowers y0={660} y1={752} n={70} seed={13} colors={['#ffffff', '#f7a8c4', '#fbd3e0', '#ffe08a']} tone={g.c} />
      <BlossomTree x={250} y={654} s={0.9} seed={5} tone={g.c} /><BlossomTree x={530} y={694} s={1.15} seed={6} tone={g.c} />
      <BlossomTree x={1235} y={676} s={1.2} seed={7} tone={g.c} /><BlossomTree x={1420} y={650} s={0.85} seed={8} tone={g.c} />
    </>
  ),
  front: (g) => (
    <>
      {[[-10, 800, 3.4, 9], [170, 830, 2, 10], [1610, 800, 3.6, 12], [1430, 840, 2.1, 14]].map(([x, y, s, seed]) => <BlossomTree key={x} x={x} y={y} s={s} seed={seed} tone={g.c} />)}
    </>
  ),
}

const aurora: SceneDef = {
  id: 'aurora', name: 'Northern lights', skyTint: '#d8ecff', sun: [1160, 270], particles: 'snow',
  path: [[700, 620], [622, 575], [748, 520], [690, 462], [800, 412], [742, 355], [816, 300], [786, 240], [812, 166]],
  land: (g) => (
    <>
      {(g.phase === 'night' || g.phase === 'sunset') && (
        <g className="aurora" opacity={g.phase === 'night' ? 0.75 : 0.3}>
          <path d="M-20 250C220 90 420 300 700 150S1200 40 1620 190V330C1240 190 1000 330 720 290S260 400-20 420Z" fill="url(#aurora-a)" />
          <path d="M-20 150C320 40 560 210 860 90S1360 120 1620 60V200C1300 260 1080 190 860 230S340 330-20 280Z" fill="url(#aurora-b)" />
        </g>
      )}
      {([[120, 340, 300, 280, 71], [450, 370, 250, 240, 72], [1210, 320, 290, 270, 73], [1490, 340, 260, 240, 74]] as const).map(([x, y, l, r, seed]) => (
        <Peak key={x} x={x} y={y} base={620} l={l} r={r} seed={seed} lit="#c5d8ee" shade="#93add6" snow={0.55} tone={(h) => g.far(h, 0.42)} />
      ))}
      <Peak x={1010} y={290} base={620} l={220} r={250} seed={77} lit="#c9dcf0" shade="#7f9dd0" snow={0.5} tone={(h) => g.far(h, 0.14)} />
      <Peak x={810} y={166} base={620} l={320} r={300} seed={79} rows={8} lit="#c6d8ee" shade="#6f8fc9" snow={0.58} snowShade="#c4d5f0" tone={(h) => g.far(h, 0.04)} />
      <path d="M0 606C260 584 520 612 800 600S1340 584 1600 604V760H0Z" fill={g.far('#dfeaf6', 0.1)} />
      {pineRow(g, [30, 88, 150, 205, 270, 330, 390, 460, 520, 1040, 1100, 1165, 1300, 1362, 1420, 1490, 1550], 612, 0.62, 0.22, '#5b8f9f', true)}
      <path d="M0 640C300 616 620 646 900 632S1360 622 1600 642V760H0Z" fill={g.c('#f3f8fe')} />
      <ellipse cx="860" cy="704" rx="270" ry="30" fill={g.c('#b2d4ec')} /><path d="M700 700h90M850 712h130M780 722h60" stroke={g.c('#ffffff')} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <Blades y0={660} y1={756} n={200} seed={21} color={g.c('#c3d6ea')} len={2} lean={10} />
      <g transform="translate(1180 676)">
        <path d="M-60 6A60 56 0 0 1 60 6Z" fill={g.c('#ffffff')} /><path d="M-60 6A60 56 0 0 1-8-49C-30-30-34-8-32 6Z" fill={g.c('#cfdef0')} />
        <path d="M-52-20H52M-32-40H32M-20-20V6M22-20V6M0-50V-20" stroke={g.c('#bcd0e6')} strokeWidth="2.5" fill="none" />
        <path d="M18 8V-8A17 17 0 0 1 52-8V8Z" fill={g.c('#e6effa')} /><path d="M25 8V-6A10 10 0 0 1 45-6V8Z" fill={g.dark ? g.glow : g.c('#6d86ab')} />
      </g>
      <Pine x={545} y={680} s={1.05} color="#4a8794" snow tone={g.c} shadow={g.c('#a9bfd8')} /><Pine x={440} y={704} s={1.3} color="#4a8794" snow tone={g.c} shadow={g.c('#a9bfd8')} />
      <Pine x={1330} y={690} s={1.2} color="#4a8794" snow tone={g.c} shadow={g.c('#a9bfd8')} />
    </>
  ),
  front: (g) => sidePines(g, '#3a6f86'),
}

export const SCENES: SceneDef[] = [alpine, cove, canyon, blossom, aurora]
export const sceneById = (id: string): SceneDef => SCENES.find((s) => s.id === id) ?? alpine
