import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Gộp class: class truyền vào sau sẽ ghi đè class mặc định cùng loại. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
