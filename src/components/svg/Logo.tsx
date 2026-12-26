import type { SVGProps } from 'react';

/**
 * Logotype neutre multi-sites de l'instance : un anneau doré (l'audience
 * qui gravite) portant trois barres ascendantes (la donnée qui monte).
 * Ne représente aucun site en particulier — le nom du site suivi reste
 * affiché à côté dans les vues de rapport.
 */
const SvgLogo = (props: SVGProps<SVGSVGElement>) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={20}
    height={20}
    fill="none"
    viewBox="0 0 24 24"
    {...props}
  >
    <circle
      cx={12}
      cy={12}
      r={10.5}
      fill="none"
      stroke="url(#analytics-gold)"
      strokeWidth={1.8}
    />
    <rect x={6.4} y={12.4} width={2.6} height={5} rx={1} fill="url(#analytics-gold)" />
    <rect x={10.7} y={9.4} width={2.6} height={8} rx={1} fill="url(#analytics-gold)" />
    <rect x={15} y={6.4} width={2.6} height={11} rx={1} fill="url(#analytics-gold)" />
    <defs>
      <linearGradient id="analytics-gold" x1={1.5} y1={22.5} x2={22.5} y2={1.5}>
        <stop offset={0} stopColor="#DF683A" />
        <stop offset={1} stopColor="#E6AF99" />
      </linearGradient>
    </defs>
  </svg>
);
export default SvgLogo;
