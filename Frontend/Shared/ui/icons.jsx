import React from 'react'
import {
  AlarmClock, ArrowLeftRight, Award, Ban, Bandage, Briefcase, Building2, Calendar, Camera, ChartColumn,
  ChevronDown, ChevronLeft, ChevronRight, LogIn, LogOut, SlidersHorizontal, Sun, UserPlus,
  CircleCheck, CircleHelp, CircleX, Clapperboard, ClipboardList, Cloud, CloudOff, Crown, Dices, Download, ExternalLink,
  Factory, FileText, Flag, Flame, GitBranch, Globe, GraduationCap, Hand, Handshake, Heart, Hospital,
  House, Image, Info, Landmark, LayoutGrid, Link, Lock, LockOpen, Mail, MapPin, Medal, MessageCircle,
  Mic, Moon, Newspaper, Phone, Play, Radio, RefreshCw, Rocket, Save, School, ScrollText, Search, Send,
  Share2, Shield, Smartphone, Snowflake, Square, Star, Tag, Target, Thermometer, Triangle, TriangleAlert,
  TrendingUp, Trophy, Tv, Undo2, User, Users, Waves, X, Zap,
  Bug, LayoutDashboard, MailCheck, PenLine, Upload, UserCheck, UserRoundSearch,
  Ellipsis, Printer, Plus, Menu,
} from 'lucide-react'
import { cn } from './shadcn/utils'

/**
 * CricAll's one icon set: Lucide (https://lucide.dev), plus two cricket glyphs
 * drawn on Lucide's 24px grid with the same 2px round stroke. Emojis are not
 * used anywhere in the UI (they render differently on every phone and cannot
 * take the theme colour).
 *
 * <Icon name="trophy" /> sizes itself to the surrounding text (1.1em) and
 * takes `currentColor`, so `text-4xl` or `text-link` on a parent just work.
 * Icons are decorative (aria-hidden); the text beside them carries meaning.
 * Pass `label` for an icon that stands alone, e.g. <Icon name="search" label="Search" />.
 */

function glyph(paths) {
  return React.forwardRef(function CricketGlyph({ className, strokeWidth = 2, ...props }, ref) {
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        {...props}
      >
        {paths}
      </svg>
    )
  })
}

/** Cricket ball: a circle with the seam. */
export const CricketBall = glyph(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.5 4.3c2.3 3.6 2.3 11.8 0 15.4M15.5 4.3c-2.3 3.6-2.3 11.8 0 15.4" />
  </>,
)

/** Cricket bat: blade and handle, held diagonally. */
export const CricketBat = glyph(
  <>
    <path d="M14.5 9.5 4.6 19.4a1.4 1.4 0 0 1-2 0 1.4 1.4 0 0 1 0-2L12.5 7.5" />
    <path d="m12.5 7.5 2.2-2.2a1 1 0 0 1 1.4 0l2.6 2.6a1 1 0 0 1 0 1.4l-2.2 2.2-2-2" />
    <path d="m18.6 5.4 2.1-2.1" />
  </>,
)

export const ICONS = {
  // cricket
  bat: CricketBat,
  ball: CricketBall,
  glove: Hand,
  wide: Waves,
  six: Flame,
  out: CircleX,
  toss: Dices,
  ground: Flag,
  // places and organisations
  building: Building2,
  school: School,
  graduation: GraduationCap,
  landmark: Landmark,
  briefcase: Briefcase,
  factory: Factory,
  handshake: Handshake,
  scroll: ScrollText,
  pin: MapPin,
  globe: Globe,
  house: House,
  branch: GitBranch,
  // people
  user: User,
  users: Users,
  crown: Crown,
  shield: Shield,
  mic: Mic,
  // results and stats
  trophy: Trophy,
  medal: Medal,
  award: Award,
  star: Star,
  chart: ChartColumn,
  trend: TrendingUp,
  target: Target,
  zap: Zap,
  rocket: Rocket,
  snow: Snowflake,
  triangle: Triangle,
  // media and links
  video: Clapperboard,
  play: Play,
  tv: Tv,
  radio: Radio,
  news: Newspaper,
  image: Image,
  camera: Camera,
  link: Link,
  external: ExternalLink,
  share: Share2,
  message: MessageCircle,
  send: Send,
  phone: Phone,
  smartphone: Smartphone,
  mail: Mail,
  heart: Heart,
  // actions and states
  search: Search,
  list: ClipboardList,
  grid: LayoutGrid,
  calendar: Calendar,
  clock: AlarmClock,
  swap: ArrowLeftRight,
  undo: Undo2,
  refresh: RefreshCw,
  cloud: Cloud,
  cloudOff: CloudOff,
  download: Download,
  printer: Printer,
  save: Save,
  note: FileText,
  tag: Tag,
  lock: Lock,
  unlock: LockOpen,
  check: CircleCheck,
  close: X,
  ban: Ban,
  warning: TriangleAlert,
  info: Info,
  help: CircleHelp,
  square: Square,
  // navigation
  chevron: ChevronRight,
  chevronDown: ChevronDown,
  chevronLeft: ChevronLeft,
  more: Ellipsis,
  login: LogIn,
  logout: LogOut,
  userPlus: UserPlus,
  plus: Plus,
  menu: Menu,
  sun: Sun,
  filters: SlidersHorizontal,
  // admin tools
  dashboard: LayoutDashboard,
  pen: PenLine,
  upload: Upload,
  bug: Bug,
  userCheck: UserCheck,
  userSearch: UserRoundSearch,
  mailCheck: MailCheck,
  // health and availability
  hospital: Hospital,
  thermometer: Thermometer,
  bandage: Bandage,
  moon: Moon,
}

/** True when `name` is one of the icons above (lists that mix icon names and short text use it). */
export const hasIcon = (name) => Boolean(name && ICONS[name])

export function Icon({ name, label, className, ...props }) {
  const Component = ICONS[name]
  if (!Component) return null
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true, focusable: 'false' }
  return (
    <Component
      data-icon={name}
      className={cn('inline-block size-[1.1em] shrink-0 align-[-0.15em]', className)}
      {...a11y}
      {...props}
    />
  )
}

export default Icon
