/** The mark: a rupee sign whose leg is a tick. Same drawing as public/favicon.svg. */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 64 64" aria-hidden>
      <rect className="logo-tile" width="64" height="64" rx="16" />
      <path className="logo-rupee" d="M17 14h30M17 25h30M17 14h10a11 11 0 0 1 0 22H17" />
      <path className="logo-tick" d="M17 36l12 14L48 33" />
    </svg>
  );
}
