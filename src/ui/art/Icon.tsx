import type { ReactNode } from 'react'

const drop = 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z'
const PATHS = {
  feed: <><circle cx="7" cy="8" r="2.6" /><circle cx="16" cy="6" r="2.6" /><circle cx="12" cy="13" r="2.6" /><circle cx="6" cy="18" r="2.6" /><circle cx="18" cy="17" r="2.6" /></>,
  water: <path d={drop} />,
  release: <path d="M2 7l5 4c3-5 10-6 15 1-5 7-12 6-15 1l-5 4 1.500-4.500z" />,
  hunter: <path d="M1 6l5 5c3-3 5-4 6-8l4 5c3 0 5 2 7 4-5 6-12 7-17 2l-5 4 2-6z" />,
  heat: <path d="M9.500 4.500a2.500 2.500 0 0 1 5 0V13a5 5 0 1 1-5 0z" />,
  sun: <><circle cx="12" cy="12" r="5" /><path fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M19 5l-1.400 1.400M6.400 17.600L5 19" /></>,
  dim: <path d="M19 15A8.500 8.500 0 0 1 9 4a8.500 8.500 0 1 0 10 11z" />,
  rain: <><path d="M7 14a4 4 0 0 1 0-8 5 5 0 0 1 9.500 0A4 4 0 0 1 17 14z" /><path stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" d="M8 17l-1 4M13 17l-1 4M18 17l-1 4" /></>,
  move: <path fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" d="M4 8h15l-4-4M20 16H5l4 4" />,
  boost: <path d="M3 9v6h4l8 5V4L7 9zM17.500 8.500a5 5 0 0 1 0 7z" />,
  debunk: <path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5zM10.800 15.500l6-6-1.600-1.600-4.400 4.400-2-2-1.600 1.600z" fillRule="evenodd" />,
  tag: <path d="M3 3h9l9 9-9 9-9-9zM7.500 9.200a1.700 1.700 0 1 0 0-3.400 1.700 1.700 0 0 0 0 3.400z" fillRule="evenodd" />,
  none: <path d="M6 5h4v14H6zM14 5h4v14h-4z" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

export const Icon = ({ name }: { name: IconName }) =>
  <svg className={`icon icon-${name}`} viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true">{PATHS[name]}</svg>
