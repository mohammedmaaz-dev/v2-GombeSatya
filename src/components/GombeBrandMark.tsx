interface GombeBrandMarkProps {
  className?: string;
}

/**
 * Concentric Channapatna lacquer rosette inspired by traditional turned-wood tops & beads.
 */
export function GombeBrandMark({ className = 'w-9 h-9' }: GombeBrandMarkProps) {
  const outerDots = 12;
  const innerDots = 8;

  return (
    <svg
      viewBox="0 0 64 64"
      className={`${className} shrink-0 transition-transform duration-500 group-hover:rotate-45`}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30" fill="#FFFDF7" stroke="#E0C9A0" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="24" fill="none" stroke="#B33B22" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.5" />
      {Array.from({ length: outerDots }).map((_, i) => {
        const angle = (i * Math.PI * 2) / outerDots;
        const x = 32 + Math.cos(angle) * 20;
        const y = 32 + Math.sin(angle) * 20;
        const colors = ['#B33B22', '#C98A1C', '#134739', '#E0A42E'];
        return <circle key={`o-${i}`} cx={x} cy={y} r="2.7" fill={colors[i % colors.length]} />;
      })}
      <circle cx="32" cy="32" r="14" fill="none" stroke="#134739" strokeWidth="1.2" opacity="0.35" />
      {Array.from({ length: innerDots }).map((_, i) => {
        const angle = (i * Math.PI * 2) / innerDots + Math.PI / 8;
        const x = 32 + Math.cos(angle) * 10;
        const y = 32 + Math.sin(angle) * 10;
        return <circle key={`i-${i}`} cx={x} cy={y} r="2" fill={i % 2 === 0 ? '#1F5C4A' : '#D98E1A'} />;
      })}
      <circle cx="32" cy="32" r="4.8" fill="#B33B22" />
      <circle cx="32" cy="32" r="2" fill="#FFF5DF" />
    </svg>
  );
}
