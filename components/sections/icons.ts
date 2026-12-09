import {
  BadgeCheck, BookOpen, BrainCircuit, Briefcase, Building2, CalendarDays, ClipboardList, Cloud, Code, Compass, Database,
  FileText, FolderGit2, GraduationCap, Hammer, Handshake, Laptop, Layers, Lightbulb, ListChecks, Lock, LogIn, Mail, MapPin,
  MessageSquare, MessagesSquare, Phone, Presentation, RefreshCw, Rocket, Route, School, Server, ShieldCheck, Sparkles, Target,
  UserCheck, UserRound, Users, Wrench, type LucideIcon,
} from "lucide-react";
import type { SectionIcon } from "@/lib/content/sections";

/** Icon names editors can pick (lib/content/sections.ts) → lucide components. */
export const SECTION_ICON_COMPONENTS: Record<SectionIcon, LucideIcon> = {
  sparkles: Sparkles, user: UserRound, users: Users, "graduation-cap": GraduationCap, building: Building2, briefcase: Briefcase,
  compass: Compass, "message-square": MessageSquare, messages: MessagesSquare, "user-check": UserCheck, "log-in": LogIn,
  "list-checks": ListChecks, calendar: CalendarDays, "badge-check": BadgeCheck, clipboard: ClipboardList, wrench: Wrench,
  hammer: Hammer, "folder-git": FolderGit2, presentation: Presentation, lightbulb: Lightbulb, target: Target, route: Route,
  "file-text": FileText, "shield-check": ShieldCheck, refresh: RefreshCw, "book-open": BookOpen, code: Code, cloud: Cloud,
  brain: BrainCircuit, server: Server, database: Database, lock: Lock, handshake: Handshake, rocket: Rocket, layers: Layers,
  mail: Mail, phone: Phone, "map-pin": MapPin, school: School, laptop: Laptop,
};

export const iconFor = (name: string | null | undefined, fallback: LucideIcon = Sparkles): LucideIcon =>
  (name && SECTION_ICON_COMPONENTS[name as SectionIcon]) || fallback;
