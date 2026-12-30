import type { ProductColor } from "@/data/catalog";

const paths: Record<string, string> = {
  Round: "M5 34Q5 10 29 10H75Q99 10 99 34V51Q99 76 74 76H31Q5 76 5 51Z",
  Rectangle: "M5 19Q5 10 17 10H83Q99 10 99 22V57Q99 76 80 76H24Q5 76 5 57Z",
  Square: "M7 15Q7 9 16 9H83Q96 9 96 22V59Q96 75 80 75H24Q7 75 7 59Z",
  Aviator: "M5 19Q50 4 95 19Q94 54 74 70Q50 89 26 70Q6 54 5 19Z",
  "Cat-eye": "M2 14Q46 27 93 9Q105 37 89 60Q76 80 46 75Q17 71 9 48Z",
  Wayfarer: "M5 16Q5 9 16 9H84Q97 9 97 23L91 56Q88 75 70 76H28Q10 75 8 56Z",
  Geometric: "M15 8H77L98 31L84 68L57 78L18 67L4 34Z",
  Oval: "M5 40Q5 11 50 11Q95 11 95 40Q95 75 50 75Q5 75 5 40Z",
  Clubmaster: "M5 20Q25 6 50 17Q76 6 96 20V42H84Q83 70 60 74H40Q17 70 16 42H5Z",
  Oversized: "M2 12Q2 6 14 6H84Q98 6 98 20V59Q98 78 76 78H24Q2 78 2 59Z",
  Contact: "M20 40A30 30 0 1 0 80 40A30 30 0 1 0 20 40Z",
  Accessory: "M18 18H82Q90 18 90 27V66Q90 74 82 74H18Q10 74 10 66V27Q10 18 18 18Z",
};

type EyewearArtProps = {
  shape: string;
  color: ProductColor;
  tinted?: boolean;
  className?: string;
};

export function EyewearArt({ shape, color, tinted = false, className = "" }: EyewearArtProps) {
  const path = paths[shape] ?? paths.Rectangle;
  const frameStroke = color.hex;

  if (shape === "Contact") {
    return (
      <svg className={className} viewBox="0 0 300 130" role="img" aria-label="Contact lens product illustration">
        <defs>
          <linearGradient id="contactLens" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#d9fff5" />
            <stop offset="1" stopColor="#77c8e8" />
          </linearGradient>
        </defs>
        <circle cx="112" cy="65" r="44" fill="url(#contactLens)" fillOpacity=".76" stroke="#52aaa9" strokeWidth="4" />
        <circle cx="190" cy="65" r="44" fill="url(#contactLens)" fillOpacity=".56" stroke="#52aaa9" strokeWidth="4" />
        <circle cx="112" cy="65" r="15" fill="#fff" fillOpacity=".8" />
        <circle cx="190" cy="65" r="15" fill="#fff" fillOpacity=".8" />
      </svg>
    );
  }

  if (shape === "Accessory") {
    return (
      <svg className={className} viewBox="0 0 300 130" role="img" aria-label="Eyewear accessory illustration">
        <rect x="74" y="24" width="152" height="82" rx="18" fill="#d9fff5" stroke="#1b7479" strokeWidth="4" />
        <path d="M92 48H208M92 64H185" stroke="#4ba8a1" strokeWidth="5" strokeLinecap="round" />
        <circle cx="195" cy="82" r="7" fill="#d3a94a" />
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 300 130" role="img" aria-label={`${shape} Siri Glasses frame illustration`}>
      <defs>
        <linearGradient id={`lens-${shape.replaceAll(" ", "")}-${color.name.replaceAll(" ", "")}`} x1="0" x2="1" y1="0" y2="1">
          <stop stopColor={tinted ? "#153d55" : "#b8eced"} stopOpacity={tinted ? ".74" : ".3"} />
          <stop offset="1" stopColor={tinted ? "#31527f" : "#e9f8f6"} stopOpacity={tinted ? ".9" : ".52"} />
        </linearGradient>
      </defs>
      <g transform="translate(14 22)">
        <path d={path} fill={`url(#lens-${shape.replaceAll(" ", "")}-${color.name.replaceAll(" ", "")})`} stroke={frameStroke} strokeWidth={shape === "Rimless" ? 3 : 7} strokeLinejoin="round" />
      </g>
      <g transform="translate(272 22) scale(-1 1)">
        <path d={path} fill={`url(#lens-${shape.replaceAll(" ", "")}-${color.name.replaceAll(" ", "")})`} stroke={frameStroke} strokeWidth={shape === "Rimless" ? 3 : 7} strokeLinejoin="round" />
      </g>
      <path d="M112 58Q150 42 188 58" fill="none" stroke={frameStroke} strokeWidth="7" strokeLinecap="round" />
      <path d="M18 47L3 38M282 47L297 38" fill="none" stroke={frameStroke} strokeWidth="7" strokeLinecap="round" />
      <path d="M44 38Q59 28 75 35" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="4" strokeLinecap="round" />
      <path d="M205 37Q220 29 237 36" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
