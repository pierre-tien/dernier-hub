import { BrandLogo } from '@/components/BrandLogo';

export function WhatsAppLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="WhatsApp"
      className="shrink-0"
    >
      <circle cx="24" cy="24" r="22" fill="#25D366" />
      <path
        d="M24 11.5C17.1 11.5 11.5 17.1 11.5 24C11.5 26.4 12.2 28.7 13.4 30.6L12 36L17.6 34.6C19.5 35.7 21.7 36.3 24 36.3C30.9 36.3 36.5 30.7 36.5 23.8C36.5 17.1 30.9 11.5 24 11.5ZM31 28.8C30.7 29.6 29.3 30.3 28.6 30.4C28 30.5 27.2 30.5 26.3 30.2C25.7 30 24.9 29.8 23.9 29.3C19.8 27.5 17.1 23.3 16.9 23C16.7 22.7 15.2 20.8 15.2 18.8C15.2 16.8 16.2 15.8 16.6 15.4C17 15 17.4 14.9 17.7 14.9H18.5C18.8 14.9 19.1 15 19.3 15.5C19.6 16.2 20.3 18 20.4 18.2C20.5 18.4 20.6 18.6 20.4 18.9C20.3 19.2 20.2 19.4 19.9 19.7C19.7 20 19.4 20.3 19.2 20.5C19 20.7 18.7 21 19 21.5C19.3 22 20.3 23.6 21.8 24.9C23.7 26.6 25.3 27.1 25.8 27.4C26.3 27.6 26.6 27.6 26.9 27.3C27.2 27 28.2 25.8 28.5 25.3C28.8 24.8 29.2 24.9 29.6 25.1C30.1 25.3 32.5 26.5 33 26.7C33.5 27 33.8 27.1 33.9 27.3C34.1 27.6 34.1 28.1 33.8 28.8H31Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function EmailLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="E-mail"
      className="shrink-0"
    >
      <rect x="4" y="9" width="40" height="30" rx="7" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
      <path d="M6 14L24 26L42 14" stroke="#EA4335" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 34L17 23" stroke="#4285F4" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M42 34L31 23" stroke="#34A853" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function PlatformLogo({ size = 32 }: { size?: number }) {
  return <BrandLogo size={size} />;
}
