import { Glasses } from "lucide-react";

type BrandMarkProps = {
  inverse?: boolean;
  compact?: boolean;
};

export function BrandMark({ inverse = false, compact = false }: BrandMarkProps) {
  return (
    <span className={`brand-mark${inverse ? " brand-mark--inverse" : ""}${compact ? " brand-mark--compact" : ""}`}>
      <span className="brand-mark__icon" aria-hidden="true">
        <Glasses size={compact ? 18 : 20} strokeWidth={2.2} />
      </span>
      <span className="brand-mark__name">
        SIRI<span>GLASSES</span>
      </span>
    </span>
  );
}
