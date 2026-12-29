import type { SVGProps } from "react";

/**
 * Brand mark: a basketball, football and hockey puck on a brand tile.
 * Decorative; pair it with the "Fantasy Sports Hub" wordmark. The app icons
 * (`favicon.ico`, `apple-icon.png`, `public/icon-*.png`) are the same design.
 */
export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" {...props}>
      <rect width="512" height="512" rx="115" fill="var(--brand)" />
      <g fill="var(--brand-fg)">
        <circle cx="256" cy="142" r="108" />
        <path d="M18 358Q142 214 266 358Q142 502 18 358Z" transform="rotate(-45 142 358)" />
        <path d="M270 330V394A104 46 0 0 0 478 394V330Z" />
      </g>
      <g fill="none" stroke="var(--brand)" strokeWidth="18">
        <path d="M256 24V260M138 142H374M178 50Q244 142 178 234M334 50Q268 142 334 234" />
        <path d="M88 358H196M120 336V380M164 336V380" transform="rotate(-45 142 358)" />
        <ellipse cx="374" cy="330" rx="104" ry="46" fill="var(--brand-fg)" strokeWidth="20" />
      </g>
    </svg>
  );
}
