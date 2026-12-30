/**
 * Warm inline Channapatna lacquerware SVG spot graphics for the Artisan Portal.
 * Uses only lightweight vector geometry matching the sunlit terracotta, ochre, and forest palette.
 */

export function WorkshopOverviewGraphic() {
  return (
    <svg
      viewBox="0 0 180 120"
      className="w-36 sm:w-44 h-auto shrink-0 select-none"
      aria-hidden="true"
    >
      {/* Concentric lathe backdrop */}
      <circle cx="96" cy="60" r="52" fill="#E6B85C" fillOpacity="0.12" />
      <circle cx="96" cy="60" r="40" fill="none" stroke="#E6B85C" strokeOpacity="0.4" strokeWidth="1.2" strokeDasharray="5 5" className="lathe-ring-spin" style={{ transformOrigin: '96px 60px' }} />

      {/* Three turned Channapatna lacquered nesting dolls silhouette */}
      {/* Back left green */}
      <ellipse cx="64" cy="96" rx="14" ry="4" fill="#000" fillOpacity="0.2" />
      <path d="M52 94 C52 74 56 64 64 62 C72 64 76 74 76 94 Z" fill="#2A7B63" />
      <circle cx="64" cy="54" r="9.5" fill="#E6B85C" />
      <rect x="53" y="77" width="22" height="3.5" rx="1.5" fill="#FAF4E8" />
      <rect x="52.5" y="83" width="23" height="2.5" rx="1" fill="#B33B22" />

      {/* Back right ochre */}
      <ellipse cx="128" cy="96" rx="12" ry="3.5" fill="#000" fillOpacity="0.2" />
      <path d="M118 94 C118 78 121 69 128 67 C135 69 138 78 138 94 Z" fill="#C27E14" />
      <circle cx="128" cy="60" r="8" fill="#FAF4E8" />
      <rect x="119" y="80" width="18" height="3" rx="1" fill="#134739" />

      {/* Center hero terracotta */}
      <ellipse cx="96" cy="98" rx="19" ry="5" fill="#000" fillOpacity="0.25" />
      <path d="M78 96 C78 68 84 54 96 51 C108 54 114 68 114 96 Z" fill="#B33B22" />
      <circle cx="96" cy="40" r="13" fill="#FAF4E8" />
      <path d="M84 36 C88 29 104 29 108 36 Z" fill="#E6B85C" />
      <rect x="80" y="70" width="32" height="4.5" rx="2" fill="#E6B85C" />
      <rect x="79" y="78" width="34" height="3" rx="1.5" fill="#FAF4E8" />
      <rect x="78.5" y="85" width="35" height="3" rx="1.5" fill="#134739" />
    </svg>
  );
}

export function EmptyToysGraphic() {
  return (
    <svg viewBox="0 0 120 90" className="w-24 h-auto mx-auto" aria-hidden="true">
      <circle cx="60" cy="45" r="34" fill="#F0E6D2" />
      <ellipse cx="60" cy="70" rx="26" ry="5" fill="#C27E14" fillOpacity="0.2" />
      {/* Spinning top */}
      <polygon points="60,68 42,40 78,40" fill="#B33B22" />
      <ellipse cx="60" cy="40" rx="18" ry="6" fill="#E6B85C" />
      <rect x="46" y="45" width="28" height="3.5" rx="1.5" fill="#FAF4E8" />
      <rect x="51" y="52" width="18" height="3" rx="1.5" fill="#134739" />
      <rect x="57" y="25" width="6" height="14" rx="3" fill="#4D3121" />
      <circle cx="60" cy="24" r="3.5" fill="#C27E14" />
    </svg>
  );
}

export function EmptyOrdersGraphic() {
  return (
    <svg viewBox="0 0 120 90" className="w-24 h-auto mx-auto" aria-hidden="true">
      <circle cx="60" cy="45" r="34" fill="#F0E6D2" />
      {/* Craft parcel box with QR tag */}
      <rect x="34" y="34" width="52" height="34" rx="5" fill="#C27E14" />
      <rect x="34" y="34" width="52" height="10" rx="3" fill="#B33B22" />
      <rect x="56" y="34" width="8" height="34" fill="#FAF4E8" fillOpacity="0.85" />
      <rect x="68" y="49" width="13" height="13" rx="2" fill="#FFFDF8" />
      <rect x="71" y="52" width="3" height="3" fill="#134739" />
      <rect x="75" y="52" width="3" height="3" fill="#134739" />
      <rect x="71" y="56" width="3" height="3" fill="#134739" />
      <rect x="75" y="56" width="3" height="3" fill="#B33B22" />
      <path d="M52 34 C52 24 60 22 60 34" fill="none" stroke="#134739" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M68 34 C68 24 60 22 60 34" fill="none" stroke="#134739" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function EmptySavedGraphic() {
  return (
    <svg viewBox="0 0 120 90" className="w-24 h-auto mx-auto" aria-hidden="true">
      <circle cx="60" cy="45" r="34" fill="#F0E6D2" />
      <path
        d="M60 66 C60 66 36 51 36 36 C36 28 42 23 49 23 C54 23 58 26 60 30 C62 26 66 23 71 23 C78 23 84 28 84 36 C84 51 60 66 60 66 Z"
        fill="#B33B22"
      />
      <circle cx="49" cy="34" r="3" fill="#FAF4E8" fillOpacity="0.65" />
    </svg>
  );
}
