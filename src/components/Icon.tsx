const P: Record<string, string> = {
  today: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01',
  health: 'M12 20S4 15 4 9.5A4.3 4.3 0 0112 7a4.3 4.3 0 018 2.5C20 15 12 20 12 20zM5 12h4l1.5-2.5L13 14l1.200-2H19',
  goals: 'M3 20l6-10 4 6 2-3 6 7zM9 10V4l5 2-5 2',
  finances: 'M12 3a9 9 0 100 18 9 9 0 000-18zM14.800 9c-.5-1-1.500-1.500-2.800-1.500-1.600 0-2.800.8-2.800 2.200 0 3.200 5.800 1.400 5.800 4.500 0 1.400-1.300 2.300-3 2.300-1.500 0-2.600-.6-3-1.700M12 6v12',
  content: 'M3 6.500h12v11H3zM15 11l6-3.500v9L15 13',
  vision: 'M4 4h7v9H4zM14 4h6v5h-6zM14 12h6v8h-6zM4 16h7v4H4z',
  year: 'M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01',
  reset: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
  settings: 'M12 3a9 9 0 000 18c1.500 0 2-1 1.500-2.200-.6-1.500.3-2.800 2-2.800H18a3 3 0 003-3c0-5.500-4-10-9-10zM7.500 11h.01M10 7.500h.01M14.500 7.500h.01M17 11h.01',
  sunrise: 'M3 19h18M6 15a6 6 0 0112 0M12 3v5M9.500 5.500L12 3l2.500 2.500M4 10l1.500 1M20 10l-1.500 1',
  day: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1 1M17.400 17.400l1 1M5.600 18.400l1-1M17.400 6.600l1-1',
  sunset: 'M3 19h18M6 15a6 6 0 0112 0M12 3v5M9.500 5.500L12 8l2.500-2.500M4 10l1.500 1M20 10l-1.500 1',
  night: 'M20 14.500A8.500 8.500 0 119.500 4a7 7 0 0010.500 10.500z',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12.500l4.500 4.500L19 7.500', x: 'M6 6l12 12M18 6L6 18',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', menu: 'M4 7h16M4 12h16M4 17h16',
  search: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L20 20',
  download: 'M12 4v11M7 10.500l5 5 5-5M5 20h14', share: 'M12 15V4M8 7.500L12 3.500l4 4M7 11H5v9h14v-9h-2',
  archive: 'M3 5h18v4H3zM5 9v11h14V9M10 13h4',
  sticker: 'M12 3l2.600 5.600 6 .7-4.500 4.100 1.200 6L12 16.400 6.700 19.400l1.200-6L3.400 9.300l6-.7z',
  photo: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 4M15.500 9h.01', note: 'M5 4h14v10l-5 6H5zM14 20v-6h5', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', sync: 'M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5',
}
export type IconName = string
export const Icon = ({ name, size = 18 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'year' ? 3 : name === 'check' ? 3 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name]} /></svg>
)
