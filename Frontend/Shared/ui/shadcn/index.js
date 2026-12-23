/**
 * CricAll UI kit: shadcn/ui-style components (Radix primitives + Tailwind v4)
 * shared by the User (React 19) and Admin (React 18) apps.
 *
 * One token set: the `--ui-*` variables in Frontend/Shared/styles/theme.css,
 * exposed as `bg-card`, `text-muted-foreground`, `ring-ring`, `rounded-ui`
 * and so on. Light by default, `.dark` on <html> switches. Every control is at
 * least 44px tall and has a visible keyboard focus ring.
 *
 * The older Card, Sheet, Field and BigButton components were removed on
 * 22 Dec 2026; a few pages still use their `.ui-*` classes from theme.css.
 */
export { cn } from './utils'
export { Button, buttonVariants } from './button'
export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from './card'
export { Input, Textarea, NativeSelect, Label, UrduHint, Select, SelectGroup, SelectValue, SelectTrigger, SelectContent, SelectItem } from './form'
export {
  Badge,
  badgeVariants,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from './display'
export {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuGroup,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from './overlay'
export { Toaster, toast } from './toaster'
export { BackButton } from './back-button'
