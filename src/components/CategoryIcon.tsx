import React from "react";
import {
  Car,
  CircleEllipsis,
  Dumbbell,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Plane,
  ShoppingBag,
  Smartphone,
  User,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  utensils: Utensils,
  "shopping-bag": ShoppingBag,
  home: Home,
  zap: Zap,
  car: Car,
  "heart-pulse": HeartPulse,
  film: Film,
  plane: Plane,
  user: User,
  "graduation-cap": GraduationCap,
  gift: Gift,
  dumbbell: Dumbbell,
  smartphone: Smartphone,
  wallet: Wallet,
  "circle-ellipsis": CircleEllipsis,
};

export function CategoryIcon({
  icon,
  color = "#0F704C",
  size = "md",
}: {
  icon: string;
  color?: string;
  size?: "sm" | "md" | "lg";
}) {
  const IconComp = ICON_MAP[icon] || CircleEllipsis;
  const dims =
    size === "sm"
      ? "h-9 w-9 rounded-xl"
      : size === "lg"
        ? "h-12 w-12 rounded-2xl"
        : "h-11 w-11 rounded-2xl";
  const iconDims =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-6 w-6" : "h-5 w-5";

  return (
    <div
      className={`${dims} flex shrink-0 items-center justify-center`}
      style={{
        backgroundColor: `${color}18`,
        color,
      }}
    >
      <IconComp className={iconDims} />
    </div>
  );
}
