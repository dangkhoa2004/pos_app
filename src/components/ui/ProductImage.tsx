import { useState } from "react";
import { Package } from "lucide-react";
import { productImageUrl } from "@/api";
import { cn } from "@/lib/cn";

/** A product photo, or a package icon when there is none or it fails to load. */
export function ProductImage({
  imagePath,
  name,
  className,
}: {
  imagePath: string | null | undefined;
  name: string;
  className?: string;
}) {
  const url = productImageUrl(imagePath);
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = url && failed !== url;
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-elevated text-text-muted",
        className,
      )}
    >
      {showImage ? (
        <img
          src={url}
          alt={name}
          className="h-full w-full object-cover"
          draggable={false}
          onError={() => setFailed(url)}
        />
      ) : (
        <Package size={18} aria-hidden="true" />
      )}
    </div>
  );
}
