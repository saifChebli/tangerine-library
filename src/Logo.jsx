// The tangerine mark. Its #tl-peel gradient lives in a hidden-but-rendered <svg> at the top of index.html.
export default function Logo({ size = 36, className }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      <g className="logo-fruit">
        <circle cx="32" cy="37" r="24" fill="url(#tl-peel)" />
        <ellipse cx="24" cy="28" rx="6.5" ry="3.6" fill="#fff" opacity=".35" transform="rotate(-35 24 28)" />
        <circle cx="32" cy="14.5" r="2.2" fill="#8a3a0c" />
      </g>
      <g className="logo-leaf">
        <path d="M32 14c0-4 1.2-7 3.4-9.5" stroke="#5a3a26" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <path d="M34.5 10.5c6.5-7.5 17-7.5 21-3.2-5.6 6.6-15 7.3-21 3.2z" fill="#4f7a2b" />
        <path d="M35 10.4c6-3 12.5-4 19.5-3" stroke="#2f5216" strokeWidth="1.1" fill="none" />
      </g>
    </svg>
  )
}
