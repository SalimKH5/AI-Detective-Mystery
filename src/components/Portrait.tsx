import type { SuspectId } from '../data/mystery';

/** Stylized SVG bust for each suspect (matches the 3D colors). */
export function Portrait({ id, size = 96 }: { id: SuspectId; size?: number }) {
  const conf = {
    victoria: { body: '#7a2433', hair: '#1b1210', extra: 'pearls' },
    thomas: { body: '#1f3550', hair: '#3b2a1e', extra: 'cap' },
    eleanor: { body: '#5b6470', hair: '#c9a86a', extra: 'glasses' },
  }[id];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="portrait-svg">
      <defs>
        <radialGradient id={`bg-${id}`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#C89B55" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#101216" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#bg-${id})`} />
      <path d="M18 100 C20 72 34 64 50 64 C66 64 80 72 82 100 Z" fill={conf.body} />
      <rect x="45" y="54" width="10" height="12" fill="#d6b394" />
      <circle cx="50" cy="42" r="16" fill="#d6b394" />
      {id === 'eleanor' ? (
        <path d="M33 44 C32 24 68 24 67 44 L67 54 L61 54 L61 36 L39 36 L39 54 L33 54 Z" fill={conf.hair} />
      ) : (
        <path d="M34 40 C34 22 66 22 66 40 C62 31 38 31 34 40 Z" fill={conf.hair} />
      )}
      {conf.extra === 'pearls' && (
        <>
          <circle cx="50" cy="20" r="6" fill={conf.hair} />
          <path d="M40 66 Q50 74 60 66" stroke="#f3eee2" strokeWidth="2.4" fill="none" strokeDasharray="0.1 3.2" strokeLinecap="round" />
        </>
      )}
      {conf.extra === 'cap' && (
        <>
          <path d="M32 33 C34 20 66 20 68 33 Z" fill="#111821" />
          <rect x="30" y="31" width="40" height="4" rx="2" fill="#111821" />
          <rect x="56" y="72" width="7" height="5" fill="#C89B55" />
        </>
      )}
      {conf.extra === 'glasses' && (
        <g stroke="#111" strokeWidth="1.6" fill="none">
          <circle cx="44" cy="43" r="4.5" />
          <circle cx="56" cy="43" r="4.5" />
          <path d="M48.5 43 L51.5 43" />
        </g>
      )}
    </svg>
  );
}
