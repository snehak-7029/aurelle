export function BrandMonogram({ className = 'h-9 w-9' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`transition-transform duration-300 ease-out group-hover:scale-105 ${className}`}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="46"
        height="46"
        rx="7"
        className="fill-[#171717] dark:fill-[#F8F6F2] transition-colors duration-300"
      />
      <rect
        x="4"
        y="4"
        width="40"
        height="40"
        rx="5"
        stroke="#B99A67"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <path
        d="M14.5 34.5L24 12.5L33.5 34.5"
        className="stroke-[#F8F6F2] dark:stroke-[#171717] transition-colors duration-300"
        strokeWidth="2.1"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path
        d="M18 26.5H30"
        stroke="#B99A67"
        strokeWidth="2"
        strokeLinecap="square"
        className="transition-all duration-300 group-hover:stroke-white dark:group-hover:stroke-[#171717]"
      />
      <polygon
        points="24,9.5 26,12 24,14.5 22,12"
        fill="#B99A67"
        className="transition-transform duration-300 origin-center group-hover:scale-110"
      />
    </svg>
  );
}

export function AurelleLogo({ size = 'md', showTagline = true, inverted = false }) {
  const sizes = {
    sm: { icon: 'h-8 w-8', title: 'text-xl', tag: 'text-[8px]' },
    md: { icon: 'h-9 w-9 sm:h-10 sm:w-10', title: 'text-2xl', tag: 'text-[9px]' },
    lg: { icon: 'h-12 w-12', title: 'text-3xl', tag: 'text-[10px]' },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div className="group inline-flex items-center gap-3 select-none">
      <BrandMonogram className={`${s.icon} shrink-0`} />
      <div className="leading-none text-left">
        <span
          className={`font-display ${s.title} font-semibold tracking-[0.06em] transition-colors duration-300 ${
            inverted ? 'text-[#F8F6F2]' : 'text-[#171717] dark:text-[#F8F6F2]'
          }`}
        >
          AURELLE
        </span>
        {showTagline && (
          <p
            className={`mt-1 ${s.tag} font-semibold uppercase tracking-[0.26em] text-[#B99A67]`}
          >
            AI FASHION INTELLIGENCE
          </p>
        )}
      </div>
    </div>
  );
}
