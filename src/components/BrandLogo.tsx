import React from "react";

export function BrandLogo({
  size = "md",
  showText = true,
}: {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}) {
  const boxSize =
    size === "sm" ? "h-8 w-8 rounded-xl" : size === "lg" ? "h-12 w-12 rounded-2xl" : "h-9 w-9 rounded-xl";
  const textSize =
    size === "sm" ? "text-lg" : size === "lg" ? "text-2xl" : "text-xl";

  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        className={`${boxSize} flex items-center justify-center bg-gradient-to-br from-[#0B5D3E] to-[#168459] text-white shadow-sm`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 20V11M12 11C12 7.5 9.2 5 5.5 5C5.5 8.8 8 11 12 11ZM12 11C12 6.8 15 4 19 4C19 8.5 16.2 11 12 11Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {showText && (
        <span
          className={`${textSize} font-bold tracking-tight text-[#0B5D3E] dark:text-emerald-400`}
        >
          MyHisab
        </span>
      )}
    </div>
  );
}
