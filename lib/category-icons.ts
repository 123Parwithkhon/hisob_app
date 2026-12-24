import {
  Book, Bus, Car, Coffee, Gamepad2, Gift, HeartPulse, Home, Phone, Shirt, ShoppingCart, Tag,
  Utensils, Wifi, Zap, type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  tag: Tag, food: Utensils, cart: ShoppingCart, coffee: Coffee, bus: Bus, car: Car, home: Home,
  power: Zap, internet: Wifi, phone: Phone, book: Book, game: Gamepad2, health: HeartPulse,
  clothes: Shirt, gift: Gift,
};