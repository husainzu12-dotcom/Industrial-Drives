import logoImage from '../assets/al-burhan-logo.svg'

export default function BrandWordmark({ compact = false }) {
  return (
    <div className={`brand-wordmark ${compact ? 'brand-wordmark-compact' : ''}`}>
      <img src={logoImage} alt="AL-BURHAN Industrial Drives" className="brand-wordmark-image" />
    </div>
  )
}
