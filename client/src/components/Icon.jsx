const shapes = {
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2" /></>,
  eye: <><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  eyeOff: <path d="M4 4l16 16M9.8 5.7A10 10 0 0 1 12 5.5c6.5 0 10 6.5 10 6.5a17 17 0 0 1-3.2 3.9M6.4 7.5A16.5 16.5 0 0 0 2 12s3.5 6.5 10 6.5c1.7 0 3.2-.4 4.5-1.1M10 10a2.8 2.8 0 0 0 4 4" />,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17" /></>,
  bell: <path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20a2.2 2.2 0 0 0 4 0" />,
  drop: <path d="M12 3.5c4 5 6.5 8 6.5 11.2a6.5 6.5 0 0 1-13 0C5.500 11.500 8 8.500 12 3.500z" />,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /></>,
  home: <path d="M4 11l8-7 8 7v8a1.500 1.500 0 0 1-1.500 1.500H15V15H9v5.500H5.500A1.500 1.500 0 0 1 4 19z" />,
  pulse: <path d="M2.500 12.500H7L10 5l4.500 14 2.500-6.500h4.500" />,
  chart: <path d="M4 20.500v-6h4v6zM10 20.500v-16h4v16zM16 20.500v-10h4v10z" />,
  book: <path d="M12 6.500C10 5 7 4.500 3.500 4.500V18c3.500 0 6.500.500 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zM12 6.500V20" />,
  bookmark: <path d="M6.500 4h11v16.500L12 16l-5.500 4.500z" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M10.200 3.500h3.600l.6 2.500 1.900 1.100 2.500-.7 1.800 3.100-1.800 1.800v2.200l1.800 1.800-1.800 3.100-2.500-.7-1.900 1.100-.6 2.500h-3.600l-.6-2.500-1.900-1.100-2.500.7-1.800-3.100 1.800-1.800v-2.200L3.400 9.500l1.800-3.100 2.500.7L9.600 6z" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 16.700v.1" /></>,
  bolt: <path d="M13 3L5.500 13.500H11L10 21l8-11h-5.500z" />,
  smile: <><circle cx="12" cy="12" r="9" /><path d="M8.500 14.500c1 1.300 2.100 2 3.500 2s2.500-.7 3.500-2M9 9.500v.1M15 9.500v.1" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  chevronRight: <path d="M9.500 6l6 6-6 6" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400" /></>,
  moon: <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" />,
  repeat: <path d="M4 11a8 8 0 0 1 14-4.500L20 8.500M20 4v4.500h-4.500M20 13a8 8 0 0 1-14 4.500L4 15.500M4 20v-4.500h4.500" />,
  heart: <path d="M12 20s-8-4.800-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.200 12 20 12 20z" />,
  pencil: <path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500" />,
  trash: <path d="M4.500 7h15M9 7V4.500h6V7M6.500 7l.8 13h9.400l.8-13M10 11v5M14 11v5" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.500M12 7.500v.1" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.400v.1" /></>,
  chevronDown: <path d="M6 9.500l6 6 6-6" />,
  chevronUp: <path d="M6 14.500l6-6 6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
};

/** Decorative line icon; pair it with visible text or an aria-label on its parent. */
export default function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>
  );
}
