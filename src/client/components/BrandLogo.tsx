interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BrandLogo({ variant = 'light', size = 'md', className = '' }: BrandLogoProps) {
  const isDark = variant === 'dark';
  const primaryColor = isDark ? '#FFFFFF' : '#132238';
  const mutedColor = isDark ? '#94A3B8' : '#475569';
  const accentColor = '#007BFF';

  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9 sm:h-10 sm:w-10';
  const titleClass =
    size === 'sm'
      ? 'text-lg leading-none'
      : size === 'lg'
      ? 'text-2xl sm:text-3xl leading-none'
      : 'text-xl sm:text-[22px] leading-none';
  const subClass =
    size === 'sm'
      ? 'text-[8.5px] tracking-[0.16em]'
      : size === 'lg'
      ? 'text-[11px] tracking-[0.18em]'
      : 'text-[9.5px] sm:text-[10px] tracking-[0.16em]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Razor-sharp vector R Monogram matching official logo */}
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <path
          d="M12 18C12 12.477 16.477 8 22 8H54C73.5 8 86 19.2 86 36.5C86 52.8 74.2 63.8 55.5 64.5H33V92H12V18ZM33 26.5V46.5H52.5C60.8 46.5 65.5 42.6 65.5 36.5C65.5 30.4 60.8 26.5 52.5 26.5H33Z"
          fill={primaryColor}
        />
        <path d="M51 67.5H73L89 92H67L51 67.5Z" fill={accentColor} />
      </svg>

      {/* Crisp Vector Typography */}
      <span className="flex flex-col justify-center">
        <span
          className={`font-extrabold tracking-[0.03em] ${titleClass}`}
          style={{ color: primaryColor, fontFamily: 'var(--font-heading)' }}
        >
          R GADGETS
        </span>
        <span className={`mt-1 font-semibold uppercase ${subClass}`} style={{ color: mutedColor }}>
          POWERED BY{' '}
          <strong className="font-extrabold" style={{ color: primaryColor }}>
            R SOLUTIONS
          </strong>
        </span>
      </span>
    </span>
  );
}
