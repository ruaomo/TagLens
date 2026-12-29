export function PhotoArt(){
  return <svg className="photo-art" aria-hidden="true" viewBox="0 0 148 107" fill="none">
    <defs>
      <linearGradient id="back" x1="39" y1="16" x2="83" y2="86" gradientUnits="userSpaceOnUse">
        <stop stopColor="#88659f"/><stop offset="1" stopColor="#41385d"/>
      </linearGradient>
      <linearGradient id="frame" x1="68" y1="10" x2="108" y2="87" gradientUnits="userSpaceOnUse">
        <stop stopColor="#ffd1e8"/><stop offset=".47" stopColor="#ff76b2"/><stop offset="1" stopColor="#ed4a90"/>
      </linearGradient>
      <linearGradient id="tint" x1="60" y1="28" x2="90" y2="78" gradientUnits="userSpaceOnUse">
        <stop stopColor="#553856"/><stop offset="1" stopColor="#362740"/>
      </linearGradient>
    </defs>
    <g transform="rotate(-13 60 49)">
      <rect x="30" y="15" width="63" height="61" rx="11" fill="url(#back)" stroke="#b792cf" strokeWidth="1.6"/>
      <rect x="35" y="20" width="53" height="50" rx="7" fill="#2e2540"/>
    </g>
    <g transform="rotate(10 78 55)">
      <rect x="45" y="23" width="66" height="61" rx="11" fill="url(#tint)" stroke="url(#frame)" strokeWidth="4.3"/>
      <circle cx="64" cy="41" r="6.3" fill="#ffa0cc"/>
      <path d="m47 74 15-18q3-3.5 6 0l6 7 13-18q3-4 6.5 0L109 64v9q0 9-9 9H55q-8 0-8-8Z" fill="url(#frame)"/>
    </g>
    <circle cx="108" cy="77" r="16" fill="#ff67a3" stroke="#2d2238" strokeWidth="4"/>
    <path d="M108 70v14m-7-7h14" stroke="#fff" strokeWidth="2.8" strokeLinecap="round"/>
    <path d="M118 10q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10" fill="#ff90c0"/>
    <path d="M22 58q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8" fill="#cd99ee"/>
    <circle cx="19" cy="32" r="2.4" fill="#fa7eb1"/><circle cx="131" cy="51" r="2" fill="#cc9bfe"/>
  </svg>
}
export function Stars(){
  return <svg viewBox="0 0 39 39" className="spark" fill="currentColor" aria-hidden="true">
    <path d="M16 8q2 14 14 16Q18 26 16 39 14 26 2 24 14 22 16 8"/><path d="M31 0q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8"/>
  </svg>
}
