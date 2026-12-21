export function SpeakerIcon({ playing = false, className = 'h-5 w-5' }: { playing?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M11 5 6.5 9H3v6h3.5l4.5 4V5Z" fill="currentColor" fillOpacity={playing ? '0.28' : '0.12'} />
      <path d="M15.2 9.2a4 4 0 0 1 0 5.6" className={playing ? 'opacity-100' : 'opacity-85'} />
      <path d="M18.2 6.5a8 8 0 0 1 0 11" className={playing ? 'opacity-100' : 'opacity-55'} />
    </svg>
  )
}

export function StarIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        d="M12 2.4 14.9 8.3l6.5.95-4.7 4.58 1.11 6.47L12 17.25 6.19 20.3l1.11-6.47-4.7-4.58 6.5-.95L12 2.4Z"
        fill="#fbbf24"
        stroke="#b45309"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 5.4 13.7 8.9l3.8.55"
        fill="none"
        stroke="#fef9c3"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  )
}
