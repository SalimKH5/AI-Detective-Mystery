import type { Suspect } from '../data/mystery';

/** Stylized SVG bust built from the suspect's look (matches the 3D model). */
export function Portrait({ suspect, size = 96 }: { suspect: Suspect; size?: number }) {
  const { id, look } = suspect;
  const { color, hair, hairStyle, accessory, outfit } = look;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="portrait-svg">
      <defs>
        <radialGradient id={`bg-${id}`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#C89B55" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#101216" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#bg-${id})`} />
      <path d="M18 100 C20 72 34 64 50 64 C66 64 80 72 82 100 Z" fill={color} />
      {outfit === 'apron' && <path d="M38 100 L40 76 L60 76 L62 100 Z" fill="#e8e3d8" />}
      {outfit === 'suit' && <path d="M45 66 L50 84 L55 66 Z" fill="#e8e3d8" />}
      <rect x="45" y="54" width="10" height="12" fill="#d6b394" />
      <circle cx="50" cy="42" r="16" fill="#d6b394" />
      {(hairStyle === 'bob' || hairStyle === 'long') && (
        <path
          d={hairStyle === 'long' ? 'M33 44 C32 24 68 24 67 44 L69 66 L61 66 L61 36 L39 36 L39 66 L31 66 Z' : 'M33 44 C32 24 68 24 67 44 L67 54 L61 54 L61 36 L39 36 L39 54 L33 54 Z'}
          fill={hair}
        />
      )}
      {(hairStyle === 'short' || hairStyle === 'bun') && <path d="M34 40 C34 22 66 22 66 40 C62 31 38 31 34 40 Z" fill={hair} />}
      {hairStyle === 'bun' && <circle cx="50" cy="20" r="6" fill={hair} />}
      {accessory === 'pearls' && (
        <path d="M40 66 Q50 74 60 66" stroke="#f3eee2" strokeWidth="2.4" fill="none" strokeDasharray="0.1 3.2" strokeLinecap="round" />
      )}
      {accessory === 'scarf' && <path d="M38 64 Q50 72 62 64 L60 70 Q50 76 40 70 Z" fill="#C89B55" />}
      {accessory === 'bowtie' && <path d="M44 66 L50 69 L56 66 L56 72 L50 69 L44 72 Z" fill="#111" />}
      {accessory === 'mustache' && <path d="M43 49 Q50 45 57 49 Q50 48 43 49 Z" fill={hair} stroke={hair} strokeWidth="1.5" />}
      {accessory === 'cap' && (
        <>
          <path d="M32 33 C34 20 66 20 68 33 Z" fill="#111821" />
          <rect x="30" y="31" width="40" height="4" rx="2" fill="#111821" />
          <rect x="56" y="72" width="7" height="5" fill="#C89B55" />
        </>
      )}
      {accessory === 'glasses' && (
        <g stroke="#111" strokeWidth="1.6" fill="none">
          <circle cx="44" cy="43" r="4.5" />
          <circle cx="56" cy="43" r="4.5" />
          <path d="M48.5 43 L51.5 43" />
        </g>
      )}
    </svg>
  );
}
