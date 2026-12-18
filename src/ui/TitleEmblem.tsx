export function TitleEmblem() {
  return (
    <svg
      viewBox="0 0 220 44"
      className="h-9 w-48 text-[#d8bc84]"
      aria-hidden="true"
      fill="none"
    >
      {/* Central Khmer Chofa spire & tiered gable silhouette */}
      <path
        d="M110 3 L114 14 L123 18 L115 21 L110 27 L105 21 L97 18 L106 14 Z"
        stroke="currentColor"
        strokeWidth="1.2"
        fill="rgba(216, 188, 132, 0.12)"
      />
      <path
        d="M84 26 Q98 16 110 27 Q122 16 136 26"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      {/* Left & right ornamental hairline wings */}
      <path
        d="M12 27 H80 M140 27 H208"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeOpacity="0.45"
      />
      <circle cx="72" cy="27" r="2" fill="currentColor" fillOpacity="0.7" />
      <circle cx="148" cy="27" r="2" fill="currentColor" fillOpacity="0.7" />
    </svg>
  );
}
