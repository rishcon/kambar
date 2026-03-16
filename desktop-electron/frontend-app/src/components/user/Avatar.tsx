import { useState } from "react";
import { cn } from "@/utils/cn";
import { getInitials } from "@/utils/format";
import type { UserStatus } from "@/types/models";

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  status?: UserStatus;
  className?: string;
}

const sizeMap = {
  xs: "w-6 h-6 text-[9px]",
  sm: "w-8 h-8 text-[10px]",
  md: "w-10 h-10 text-xs",
  lg: "w-11 h-11 text-sm",
  xl: "w-16 h-16 text-base",
};

const radiusMap = {
  xs: "rounded-lg",
  sm: "rounded-lg",
  md: "rounded-xl",
  lg: "rounded-xl",
  xl: "rounded-2xl",
};

const dotSize = {
  xs: "w-1.5 h-1.5",
  sm: "w-2 h-2",
  md: "w-2.5 h-2.5",
  lg: "w-3 h-3",
  xl: "w-3.5 h-3.5",
};

const statusColor: Record<UserStatus, string> = {
  online:    "#3fcf8e",
  offline:   "#465a78",
  busy:      "#f16b6b",
  invisible: "#465a78",
};

export function Avatar({ src, name, size = "md", status, className }: AvatarProps) {
  const initials = getInitials(name);
  const [imgError, setImgError] = useState(false);
  const radius = radiusMap[size];

  return (
    <div className={cn("relative flex-shrink-0", sizeMap[size], className)}>
      {src && !imgError ? (
        <img
          src={src}
          alt={name}
          className={cn("w-full h-full object-cover", radius)}
          onError={() => setImgError(true)}
        />
      ) : (
        <div
          className={cn("w-full h-full flex items-center justify-center font-bold select-none", radius)}
          style={{
            background: "linear-gradient(135deg, #6366F1, #06B6D4)",
            color: "#fff",
          }}>
          {initials}
        </div>
      )}
      {status && status !== "invisible" && (
        <span
          className={cn("absolute bottom-0 right-0 rounded-full border-2 border-[#0d1117]", dotSize[size])}
          style={{
            background: statusColor[status],
          }}
        />
      )}
    </div>
  );
}
