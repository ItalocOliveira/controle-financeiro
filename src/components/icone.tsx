import {
  Briefcase, Building2, Calculator, Check, ChevronDown, Ellipsis, Download, FileText, Handshake, History, User, CalendarClock, Car, ChartColumn, ChevronLeft, ChevronRight, CircleEllipsis,
  Clapperboard, Code, CreditCard, Fuel, Gamepad2, Gift, GraduationCap, HandCoins, HeartPulse, House,
  Landmark, Laptop, LayoutGrid, Lightbulb, List, LogOut, PawPrint, Pencil, PiggyBank, Plane, Plus,
  Receipt, Repeat, Scissors, Server, ShoppingCart, Sparkles, Tag, Trash2, Users, Utensils, Wifi, Zap,
  type LucideIcon,
} from "lucide-react";

const MAPA: Record<string, LucideIcon> = {
  house: House, "shopping-cart": ShoppingCart, utensils: Utensils, car: Car, fuel: Fuel,
  "heart-pulse": HeartPulse, clapperboard: Clapperboard, "gamepad-2": Gamepad2, scissors: Scissors,
  plane: Plane, "graduation-cap": GraduationCap, lightbulb: Lightbulb, repeat: Repeat, wifi: Wifi,
  zap: Zap, code: Code, server: Server, sparkles: Sparkles, laptop: Laptop, briefcase: Briefcase,
  receipt: Receipt, calculator: Calculator, "hand-coins": HandCoins, "piggy-bank": PiggyBank,
  landmark: Landmark, "credit-card": CreditCard, "calendar-clock": CalendarClock, gift: Gift,
  "paw-print": PawPrint, "circle-ellipsis": CircleEllipsis,
  // ícones de interface
  layout: LayoutGrid, chart: ChartColumn, list: List, users: Users, tag: Tag, plus: Plus,
  left: ChevronLeft, right: ChevronRight, check: Check, mais: Ellipsis, down: ChevronDown, logout: LogOut, pencil: Pencil, trash: Trash2,
  handshake: Handshake, history: History, building: Building2, "file-text": FileText, download: Download, user: User,
};

export function Icone({ nome, size = 18, className, style }: { nome: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const C = MAPA[nome] ?? CircleEllipsis;
  return <C size={size} strokeWidth={2} className={className ? `i ${className}` : "i"} style={style} aria-hidden />;
}
