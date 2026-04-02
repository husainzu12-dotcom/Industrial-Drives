export default function BrandLogo({ compact = false }) {
  return (
    <svg
      className={compact ? 'brand-logo brand-logo-compact' : 'brand-logo'}
      viewBox="0 0 80 80"
      role="img"
      aria-label="AL-BURHAN Industrial Drives"
    >
      <rect x="6" y="6" width="68" height="68" rx="6" fill="#1f3f6f" />
      <rect x="14" y="13" width="52" height="12" rx="2" fill="#9d1c20" />
      <rect x="18" y="18" width="8" height="4" rx="1" fill="#ffffff" />
      <rect x="30" y="18" width="8" height="4" rx="1" fill="#ffffff" />
      <rect x="42" y="18" width="8" height="4" rx="1" fill="#ffffff" />
      <rect x="54" y="18" width="8" height="4" rx="1" fill="#ffffff" />
      <rect x="14" y="29" width="52" height="29" rx="2" fill="#f7f7f7" />
      <rect x="18" y="33" width="14" height="10" rx="1.5" fill="#9d1c20" />
      <rect x="36" y="33" width="14" height="10" rx="1.5" fill="#1f3f6f" />
      <rect x="54" y="33" width="8" height="10" rx="1.5" fill="#9d1c20" />
      <rect x="18" y="47" width="44" height="6" rx="1.5" fill="#d7dbe2" />
      <rect x="18" y="56" width="18" height="6" rx="1.5" fill="#1f3f6f" />
      <rect x="40" y="56" width="22" height="6" rx="1.5" fill="#9d1c20" />
    </svg>
  )
}
