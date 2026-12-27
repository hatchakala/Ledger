const paths = {
  grid: <><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></>,
  list: <><path d="M9 6h12M9 12h12M9 18h12"/><path d="M3 6h1M3 12h1M3 18h1"/></>,
  wallet: <><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9h18M16 14h2"/></>,
  chart: <><path d="M4 19V5M4 19h16M8 15l4-5 3 2 5-7"/></>,
  target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/></>,
  down: <path d="m7 10 5 5 5-5"/>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>,
  trend: <><path d="m3 17 6-6 4 4 8-9"/><path d="M15 6h6v6"/></>,
  receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z"/><path d="M8 8h8M8 12h6"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-2 3 2 2-1 3 2 3 3 1 2 2 3-2 3-1 2-3-1-3 2-2-2-3-3-1-1-3Z"/></>,
  edit: <><path d="m4 20 4-1 12-12-3-3L5 16l-1 4ZM14 7l3 3"/></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 10v7M14 10v7"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  food: <><path d="M5 3v6c0 3 5 3 5 0V3M7.5 3v18M18 3c-4 3-5 8-5 11h5M18 3v18"/></>,
  transport: <><path d="m4 13 2-6h12l2 6v5H4v-5ZM4 13h16M7 18v2M17 18v2"/><path d="M7 15h2M15 15h2"/></>,
  home: <><path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/></>,
  bag: <><rect x="4" y="8" width="16" height="13" rx="2"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/></>,
  spark: <><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/></>,
};
export function Icon({ name, size = 20, className = '' }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.layers}</svg>;
}
export function categoryIcon(name = '') {
  const n = name.toLowerCase();
  if (/food|dining|coffee|grocery|groceries|restaurant/.test(n)) return 'food';
  if (/transport|travel|fuel|car|gas|ride/.test(n)) return 'transport';
  if (/home|rent|bills|housing|utilities/.test(n)) return 'home';
  if (/shop|clothes|retail/.test(n)) return 'bag';
  if (/entertain|fun|subscription/.test(n)) return 'spark';
  return 'layers';
}
