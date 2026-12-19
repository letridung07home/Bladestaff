import type { CSSProperties, ReactNode } from 'react';

export const ICONS = {
  sword: (
    <>
      <path d="M21 3l-4.5 1L7 13.5l3.5 3.5L20 7.5 21 3z" />
      <path d="M6 12l6 6" />
      <path d="M8.5 15.5L4 20" />
      <path d="M3 18l3 3" />
    </>
  ),
  staff: (
    <>
      <path d="M4 21L14.5 10" />
      <circle cx="17" cy="7" r="3.2" />
      <path d="M17 1.2v1.4M22.6 7H21M21.2 2.8l-1 1M12.8 2.8l1 1M21.2 11.2l-1-1" />
    </>
  ),
  shield: <path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3z" />,
  flame: <path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-2.6 1.6-4.4 3-6.1.3 1.5 1 2.4 2 3 .1-3.4 1.6-6 4.5-8.2-.2 2.8.8 4.6 2.2 6.4 1 1.3 1.3 3 1.3 4.9C18.5 18.4 15.9 21 12 21z" />,
  drop: <path d="M12 3c3.5 4.5 6 7.3 6 10.5a6 6 0 01-12 0C6 10.3 8.5 7.5 12 3z" />,
  frost: (
    <>
      <path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17" />
      <path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M4 10l3.5.5L6.5 7M20 14l-3.5-.5 1 3.5M20 10l-3.5.5 1-3.5M4 14l3.5-.5-1 3.5" />
    </>
  ),
  wind: <path d="M3 8h10a2.5 2.5 0 10-2.5-2.5M3 12h16a2.5 2.5 0 11-2.5 2.5M3 16h8a2 2 0 11-2 2" />,
  mountain: (
    <>
      <path d="M2 20l6.5-11 4 6 2.2-3.8L21 20H2z" />
      <path d="M6.5 12.5l2 2 1.6-2" />
    </>
  ),
  light: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" />
    </>
  ),
  dark: <path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z" />,
  sparkle: (
    <>
      <path d="M11 3l1.8 4.7L17.5 9.5l-4.7 1.8L11 16l-1.8-4.7L4.5 9.5l4.7-1.8L11 3z" />
      <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
    </>
  ),
  star: <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9L12 2.5z" />,
  coin: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v10M9.5 9.2c.5-1 1.5-1.5 2.7-1.5 1.6 0 2.6.8 2.6 2 0 2.6-5.4 1.2-5.4 3.8 0 1.2 1.1 2 2.8 2 1.2 0 2.2-.4 2.8-1.4" />
    </>
  ),
  gem: (
    <>
      <path d="M6 4h12l3 5-9 11L3 9l3-5z" />
      <path d="M3 9h18M9 4l3 5 3-5M8.5 9l3.5 11 3.5-11" />
    </>
  ),
  ore: (
    <>
      <path d="M7 4l8-1 5 6-3 10H8L4 12l3-8z" />
      <path d="M4 12h16M7 4l4 8 4-9M11 12l1 8" />
    </>
  ),
  chest: (
    <>
      <rect x="3" y="7" width="18" height="12" rx="2" />
      <path d="M3 11h18M12 11v4" />
      <path d="M5 7V5.5C5 4.7 5.7 4 6.5 4h11c.8 0 1.5.7 1.5 1.5V7" />
      <circle cx="12" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  dig: (
    <>
      <circle cx="12" cy="12" r="2.4" />
      <path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M5 5l2.4 2.4M16.6 16.6L19 19M19 5l-2.4 2.4M7.4 16.6L5 19" />
    </>
  ),
  skull: (
    <>
      <path d="M12 3a8 8 0 00-8 8c0 2.5 1.2 4.3 3 5.5V20h10v-3.5c1.8-1.2 3-3 3-5.5a8 8 0 00-8-8z" />
      <circle cx="9" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <path d="M10.5 17.5v2.5M13.5 17.5v2.5" />
    </>
  ),
  map: (
    <>
      <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  battle: (
    <>
      <path d="M4 4l11 11M20 4L9 15" />
      <path d="M4 4l3 .5M4 4l.5 3M20 4l-3 .5M20 4l-.5 3" />
      <path d="M5.5 13.5l5 5M18.5 13.5l-5 5" />
      <path d="M14.5 19.5L13 21M9.5 19.5L11 21" />
    </>
  ),
  crown: (
    <>
      <path d="M3 18l2-10 5 4 2-7 2 7 5-4 2 10H3z" />
      <path d="M4 21h16" />
    </>
  ),
  summon: (
    <>
      <circle cx="12" cy="10" r="6" />
      <path d="M6 20h12M8 16.5c1 1 2.5 1.5 4 1.5s3-.5 4-1.5" />
      <path d="M9.5 8.5l1 1M14.5 8.5l-1 1" />
    </>
  ),
  idle: (
    <>
      <path d="M6 3h12M6 21h12" />
      <path d="M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" />
    </>
  ),
  settings: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <circle cx="9" cy="6" r="2" fill="var(--icon-bg, #141833)" />
      <circle cx="15" cy="12" r="2" fill="var(--icon-bg, #141833)" />
      <circle cx="7" cy="18" r="2" fill="var(--icon-bg, #141833)" />
    </>
  ),
  boots: (
    <>
      <path d="M8 3h5v7l4.5 2.8c1 .6 1.5 1.5 1.5 2.7V19H5v-4.5c0-1.2.6-2 1.8-2.6L8 11V3z" />
      <path d="M5 16h14" />
    </>
  ),
  helmet: (
    <>
      <path d="M4 13a8 8 0 0116 0v4h-5v-4h-3v6H4v-6z" />
      <path d="M12 3v2" />
    </>
  ),
  armor: (
    <>
      <path d="M8 3l4 2 4-2 4 3-2 4-2-1v11H8V9l-2 1-2-4 4-3z" />
      <path d="M8 3v3l4 2 4-2V3" />
    </>
  ),
  offhand: (
    <>
      <path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1V5z" />
      <path d="M12 6v13" />
    </>
  ),
  merchant: (
    <>
      <path d="M6 8h12l2 12H4L6 8z" />
      <path d="M9 8V6a3 3 0 016 0v2" />
      <path d="M9 13h6M12 11v5" />
    </>
  ),
  statue: (
    <>
      <circle cx="12" cy="5.5" r="2.5" />
      <path d="M8 21h8M9 21l1-6h4l1 6" />
      <path d="M7 15c0-2 2-2 3-3V9h4v3c1 1 3 1 3 3v2H7v-2z" />
      <path d="M12 2V.8" />
    </>
  ),
  portal: (
    <path d="M12 3a9 9 0 100 18 9 9 0 000-18zM12 6a6 6 0 100 12 6 6 0 000-12zM12 9a3 2.5 0 100 5 3 2.5 0 000-5z" />
  ),
  heal: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  bolt: <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 018 0v4" />
    </>
  ),
  check: <path d="M4 12.5l5 5L20 6.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  play: <path d="M7 4l13 8-13 8V4z" />,
  pause: <path d="M8 4v16M16 4v16" />,
  fast: <path d="M3 5l7 7-7 7M12 5l7 7-7 7" />,
  auto: <path d="M4 12a8 8 0 0113.7-5.7L20 8M20 4v4h-4M20 12a8 8 0 01-13.7 5.7L4 16M4 20v-4h4" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6" />
      <circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  arrowUp: <path d="M12 20V5M6 11l6-6 6 6" />,
  arrowRight: <path d="M9 5l7 7-7 7" />,
  slime: (
    <>
      <path d="M12 4c4.5 0 8 5 8 10 0 3.5-2.5 6-8 6s-8-2.5-8-6c0-5 3.5-10 8-10z" />
      <circle cx="9" cy="13" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="13" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9.5 16.5c1.5 1 3.5 1 5 0" />
    </>
  ),
  beast: (
    <>
      <path d="M5 4l3 4h8l3-4 1 8-3 3-2 5h-6l-2-5-3-3 1-8z" />
      <circle cx="9.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
      <path d="M10.5 15.5l1.5 1.5 1.5-1.5" />
    </>
  ),
  golem: (
    <>
      <path d="M7 4h10l3 5v9l-4 3H8l-4-3v-9l3-5z" />
      <circle cx="9.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
      <path d="M9 16h6M12 16v3" />
    </>
  ),
  dragon: (
    <>
      <path d="M3 10c4-5 10-5 14-1l4-3v6l-3 2-1 6-4-2-3 3-2-5H4l2-3-3-3z" />
      <circle cx="12" cy="9.5" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  wisp: (
    <>
      <path d="M5 20V11a7 7 0 0114 0v9l-2.3-2-2.4 2-2.3-2-2.4 2L7.3 18 5 20z" />
      <circle cx="9.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  bandit: (
    <>
      <path d="M12 3c-4 0-7 3-7 7v4l3 2 1 5h6l1-5 3-2v-4c0-4-3-7-7-7z" />
      <circle cx="9.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
      <path d="M9 15.5c2 1 4 1 6 0" />
    </>
  ),
  serpent: (
    <>
      <path d="M5 18c0-2.5 3-3.5 6-3.5s6-1 6-3.5-3-3.5-6-3.5-5 1-5 2.5c0 2.5 3 3 5 3" />
      <path d="M5 18c0 2 2 3.5 6 3.5h7" />
      <circle cx="14.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  treant: (
    <>
      <path d="M12 2c3 0 5 2 5 5 0 2-1 3-2 4l2 6-2 2-1-4h-4l-1 4-2-2 2-6c-1-1-2-2-2-4 0-3 2-5 5-5z" />
      <path d="M9.5 8.5h.01M14.5 8.5h.01" strokeWidth="2.6" />
      <path d="M10 11.5h4" />
    </>
  ),
  imp: (
    <>
      <path d="M12 5l3-3-1 4c2 .5 4 2 4 5 0 3-2 5-3 6l-1 4h-4l-1-4c-1-1-3-3-3-6 0-3 2-4.5 4-5L9 2l3 3z" />
      <circle cx="9.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
    </>
  ),
  none: <circle cx="12" cy="12" r="9" />,
  tree: (
    <>
      <path d="M12 3l5 7h-3l4 6H6l4-6H7l5-7z" />
      <path d="M12 16v5" />
    </>
  ),
  waves: <path d="M2 8c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 13c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 18c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />,
  cloud: <path d="M6 18h11a4 4 0 00.6-8 6 6 0 00-11.4 1.6A3.4 3.4 0 006 18z" />,
  pillar: (
    <>
      <path d="M7 4h10M6 20h12M8 4v16M16 4v16M10 8h4" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 20,
  className,
  style,
  strokeWidth = 1.8,
}: {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `icon ${className}` : 'icon'}
      style={style}
      aria-hidden="true"
    >
      {ICONS[name] ?? ICONS.none}
    </svg>
  );
}
