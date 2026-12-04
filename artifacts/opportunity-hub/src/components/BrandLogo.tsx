import { useAppSettings } from '@/lib/settings';

export function BrandLogo({
  size = 44,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  const { settings } = useAppSettings();

  if (settings.logo_url?.trim()) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg ring-2 ring-white/25 ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={settings.logo_url}
          alt={settings.brand_name}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-2xl shadow-lg ${className}`}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${settings.primary_color || '#059669'} 0%, #047857 55%, ${settings.accent_color || '#F59E0B'} 135%)`,
      }}
    >
      <svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle
          cx="18"
          cy="18"
          r="14"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeOpacity="0.35"
        />
        <path
          d="M18 5.5L21.4 14.6L30.5 18L21.4 21.4L18 30.5L14.6 21.4L5.5 18L14.6 14.6L18 5.5Z"
          fill="#FFFFFF"
        />
        <circle cx="18" cy="18" r="3.4" fill={settings.accent_color || '#F59E0B'} />
      </svg>
    </div>
  );
}
