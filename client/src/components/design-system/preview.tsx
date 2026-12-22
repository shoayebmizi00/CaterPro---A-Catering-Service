"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleHelp,
  Leaf,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Reveal } from "@/components/motion/reveal";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Textarea } from "@/components/ui/textarea";

const colorTokens = [
  {
    name: "Warm ivory",
    token: "--background",
    className: "bg-background",
    detail: "Canvas",
  },
  {
    name: "Forest",
    token: "--brand-forest",
    className: "bg-brand-forest",
    detail: "Primary",
  },
  {
    name: "Soft sage",
    token: "--brand-sage-soft",
    className: "bg-brand-sage-soft",
    detail: "Quiet surface",
  },
  {
    name: "Muted sage",
    token: "--brand-sage",
    className: "bg-brand-sage",
    detail: "Secondary accent",
  },
  {
    name: "Warm gold",
    token: "--brand-gold",
    className: "bg-brand-gold",
    detail: "Restrained highlight",
  },
  {
    name: "Terracotta",
    token: "--brand-terracotta",
    className: "bg-brand-terracotta",
    detail: "Sparing accent",
  },
  {
    name: "Burgundy",
    token: "--brand-burgundy",
    className: "bg-brand-burgundy",
    detail: "Attention",
  },
];

export function DesignSystemPreview() {
  const [eventType, setEventType] = useState("wedding");
  const [updatesChecked, setUpdatesChecked] = useState(false);
  const [selectedAction, setSelectedAction] = useState("Choose an action");
  const [page, setPage] = useState(1);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  return (
    <main
      id="main-content"
      className={`bg-background text-foreground flex-1 transition-colors ${isDark ? "dark" : ""}`}
    >
      <section className="bg-brand-forest text-primary-foreground overflow-hidden">
        <div className="max-w-content mx-auto grid min-h-[26rem] w-full items-end gap-8 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1fr_auto] lg:items-center">
          <Reveal className="max-w-3xl">
            <p className="text-primary-foreground/70 text-xs font-semibold tracking-[0.2em] uppercase">
              CaterPro design system · Foundation
            </p>
            <h1 className="font-display mt-5 text-5xl leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
              The language of a well-set table.
            </h1>
            <p className="text-primary-foreground/75 mt-6 max-w-2xl text-base leading-7 sm:text-lg sm:leading-8">
              A warm, composed visual system shaped by hospitality: clear
              details, thoughtful contrast, and room for the moment.
            </p>
          </Reveal>
          <Reveal delay={0.12} className="flex flex-col items-center gap-7">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsDark((value) => !value)}
            >
              {isDark ? (
                <Sun aria-hidden="true" />
              ) : (
                <Moon aria-hidden="true" />
              )}
              {isDark ? "Light preview" : "Dark preview"}
            </Button>
            <div className="border-primary-foreground/20 hidden size-36 items-center justify-center rounded-full border lg:flex">
              <div className="border-brand-gold/70 flex size-24 items-center justify-center rounded-full border">
                <Leaf
                  aria-hidden="true"
                  className="text-brand-gold"
                  size={35}
                />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="py-section">
        <div className="max-w-content mx-auto w-full space-y-18 px-5 sm:px-8">
          <Reveal>
            <SectionHeader
              eyebrow="01 · Color"
              title="A palette with a sense of place."
              description="Warm ivory keeps the canvas open, deep forest grounds the experience, and sage, restrained gold, and terracotta bring just enough character."
            />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {colorTokens.map((token) => (
                <article
                  className="border-border bg-card rounded-card overflow-hidden border"
                  key={token.name}
                >
                  <div
                    className={`${token.className} border-border/50 h-24 border-b sm:h-32`}
                    aria-hidden="true"
                  />
                  <div className="p-4">
                    <p className="text-xs font-semibold tracking-[0.12em] uppercase">
                      {token.detail}
                    </p>
                    <p className="mt-1 text-sm font-medium">{token.name}</p>
                    <code className="text-muted-foreground mt-2 block text-[11px]">
                      {token.token}
                    </code>
                  </div>
                </article>
              ))}
            </div>
          </Reveal>

          <Reveal>
            <SectionHeader
              eyebrow="02 · Type"
              title="Editorial by nature. Clear by design."
              description="A distinctive display face brings warmth to selected headings; the sans-serif system stays legible in forms and at smaller sizes."
            />
            <div className="border-border bg-card rounded-card shadow-soft grid gap-8 border p-6 sm:grid-cols-2 sm:p-9">
              <div>
                <p className="text-muted-foreground text-xs tracking-[0.14em] uppercase">
                  DM Serif Display · Display
                </p>
                <p className="font-display mt-4 text-4xl leading-tight tracking-tight sm:text-5xl">
                  Gather beautifully.
                </p>
                <p className="text-muted-foreground mt-3 text-sm">
                  Expressive, calm, and reserved for moments that deserve a
                  little emphasis.
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs tracking-[0.14em] uppercase">
                  DM Sans · Body and interface
                </p>
                <p className="mt-4 max-w-md text-base leading-7">
                  Clear words make a considered experience. Comfortable line
                  lengths and open spacing support quick reading.
                </p>
                <p className="mt-4 font-sans text-lg" lang="bn">
                  একসাথে উদযাপন করি
                </p>
                <p className="text-muted-foreground mt-2 text-xs">
                  Bengali fallback · Noto Sans Bengali
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal>
            <SectionHeader
              eyebrow="03 · Components"
              title="Useful pieces, made to work together."
              description="The same foundations carry through forms, menus, tables, feedback, and responsive navigation."
            />

            <div className="grid gap-5 lg:grid-cols-2">
              <section className="border-border bg-card rounded-card border p-5 sm:p-7">
                <h3 className="font-display text-2xl">Buttons and status</h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  Clear hierarchy, comfortable targets, and quiet hover
                  feedback.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button onClick={() => toast("Primary button selected.")}>
                    Primary action
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => toast("Secondary button selected.")}
                  >
                    Secondary
                  </Button>
                  <Button
                    variant="terracotta"
                    onClick={() => toast("Terracotta button selected.")}
                  >
                    Accent action
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => toast("Quiet button selected.")}
                  >
                    Quiet action
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setIsConfirmOpen(true)}
                  >
                    Destructive
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label="Help"
                    onClick={() => toast("Help button selected.")}
                  >
                    <CircleHelp aria-hidden="true" />
                  </Button>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Badge>Confirmed</Badge>
                  <Badge variant="secondary">In preparation</Badge>
                  <Badge variant="outline">Draft</Badge>
                  <Badge variant="success">Paid</Badge>
                  <Badge variant="warning">Pending</Badge>
                  <Badge variant="info">Completed</Badge>
                  <Badge variant="terracotta">Featured</Badge>
                  <Badge variant="neutral">Archived</Badge>
                  <Badge variant="destructive">Needs attention</Badge>
                </div>
              </section>

              <section className="border-border bg-card rounded-card border p-5 sm:p-7">
                <h3 className="font-display text-2xl">Forms and selection</h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  Labels, helper text, and visible focus are part of the
                  component.
                </p>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <FormField
                    id="preview-name"
                    label="Your name"
                    description="Shown on your CaterPro profile."
                  >
                    <Input
                      id="preview-name"
                      autoComplete="name"
                      placeholder="Amina Rahman"
                    />
                  </FormField>
                  <FormField id="preview-event" label="Event type">
                    <Select
                      value={eventType}
                      onValueChange={(value) => {
                        if (typeof value === "string") setEventType(value);
                      }}
                    >
                      <SelectTrigger id="preview-event">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="wedding">Wedding</SelectItem>
                        <SelectItem value="family">Family gathering</SelectItem>
                        <SelectItem value="corporate">
                          Corporate event
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField
                    id="preview-note"
                    label="A note for your caterer"
                    className="sm:col-span-2"
                  >
                    <Textarea
                      id="preview-note"
                      className="min-h-24"
                      placeholder="Share a little about the occasion…"
                    />
                  </FormField>
                </div>
                <label className="mt-4 flex w-fit items-center gap-3 text-sm">
                  <Checkbox
                    checked={updatesChecked}
                    onCheckedChange={(checked) => {
                      if (typeof checked === "boolean") {
                        setUpdatesChecked(checked);
                      }
                    }}
                  />
                  Receive occasional planning notes
                </label>
              </section>

              <section className="border-border bg-card rounded-card border p-5 sm:p-7">
                <h3 className="font-display text-2xl">Menus and motion</h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  Composed overlays, keyboard-ready controls, and subtle
                  transitions.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      className={buttonVariants({ variant: "outline" })}
                    >
                      {selectedAction}
                      <ChevronDown aria-hidden="true" size={16} />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>Preview actions</DropdownMenuLabel>
                        <DropdownMenuItem
                          onClick={() => setSelectedAction("Palette selected")}
                        >
                          Color palette
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setSelectedAction("Type selected")}
                        >
                          Typography
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Tooltip>
                    <TooltipTrigger
                      className={buttonVariants({ variant: "ghost" })}
                      aria-label="Show design note"
                    >
                      <CircleHelp aria-hidden="true" />
                      Hover or focus
                    </TooltipTrigger>
                    <TooltipContent>
                      Motion stays brief and purposeful.
                    </TooltipContent>
                  </Tooltip>

                  <Dialog>
                    <DialogTrigger
                      className={buttonVariants({ variant: "secondary" })}
                    >
                      Open dialog
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>A thoughtful pause.</DialogTitle>
                        <DialogDescription>
                          Dialogs keep a clear focus, offer an easy exit, and
                          return you to the moment you came from.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="bg-brand-forest-soft text-foreground rounded-xl p-4 text-sm leading-6">
                        This is a working accessible dialog built on Base UI.
                      </div>
                      <DialogFooter>
                        <DialogClose
                          className={buttonVariants({ variant: "outline" })}
                        >
                          Not now
                        </DialogClose>
                        <Button
                          onClick={() =>
                            toast.success("Dialog action selected.")
                          }
                        >
                          Sounds good
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>

                  <Sheet>
                    <SheetTrigger
                      className={buttonVariants({ variant: "outline" })}
                    >
                      Open sheet
                    </SheetTrigger>
                    <SheetContent side="right">
                      <SheetHeader>
                        <SheetTitle>A little more room.</SheetTitle>
                        <SheetDescription>
                          Sheets work well for focused navigation and compact
                          mobile tasks.
                        </SheetDescription>
                      </SheetHeader>
                      <div className="bg-muted rounded-xl p-4 text-sm leading-6">
                        Keyboard users can move through the panel and close it
                        with Escape.
                      </div>
                    </SheetContent>
                  </Sheet>

                  <ConfirmationExample
                    open={isConfirmOpen}
                    onOpenChange={setIsConfirmOpen}
                    onConfirm={() => toast.success("Confirmation completed.")}
                  />
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <Avatar>
                    <AvatarFallback>AR</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">Amina Rahman</p>
                    <p className="text-muted-foreground text-xs">
                      Customer profile
                    </p>
                  </div>
                  <span className="bg-brand-forest ml-auto flex size-7 items-center justify-center rounded-full text-white">
                    <Check aria-hidden="true" size={14} />
                  </span>
                </div>
                <div className="mt-5 grid gap-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              </section>

              <section className="border-border bg-card rounded-card border p-5 sm:p-7">
                <h3 className="font-display text-2xl">Tabs and feedback</h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  Keep related information together and make status explicit.
                </p>
                <Tabs className="mt-6" defaultValue="overview">
                  <TabsList variant="line" className="w-full">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="details">Details</TabsTrigger>
                  </TabsList>
                  <TabsContent
                    value="overview"
                    className="text-muted-foreground pt-5 leading-6"
                  >
                    A quiet surface for the first, most useful detail.
                  </TabsContent>
                  <TabsContent
                    value="details"
                    className="text-muted-foreground pt-5 leading-6"
                  >
                    More context appears only when someone asks for it.
                  </TabsContent>
                </Tabs>
                <Alert className="border-brand-forest/20 bg-brand-forest-soft/60 mt-5">
                  <Sparkles aria-hidden="true" />
                  <AlertTitle>All set</AlertTitle>
                  <AlertDescription>
                    Helpful confirmation without interrupting the flow.
                  </AlertDescription>
                </Alert>
                <ErrorState
                  className="mt-4"
                  title="A gentle error state"
                  description="Explain what happened, keep the message calm, and offer a next step when one exists."
                />
              </section>
            </div>
          </Reveal>

          <Reveal>
            <SectionHeader
              eyebrow="04 · Data and empty states"
              title="Structure, without the noise."
              description="Tables keep information scannable; empty states explain what belongs here and what to do next."
            />
            <div className="border-border bg-card rounded-card overflow-hidden border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/70 hover:bg-muted/70">
                    <TableHead>Package</TableHead>
                    <TableHead>Occasion</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">From</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">
                      The Garden Table
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      Wedding
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">Published</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      ৳ 1,850 / guest
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">
                      Sunday at Home
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      Family
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">Draft</Badge>
                    </TableCell>
                    <TableCell className="text-right">৳ 980 / guest</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <div className="border-border border-t p-4 sm:px-5">
                <Pagination
                  currentPage={page}
                  totalPages={4}
                  onPageChange={setPage}
                />
              </div>
            </div>
            <EmptyState
              className="mt-5"
              icon={<Leaf aria-hidden="true" size={20} />}
              title="A clear table is a good place to begin."
              description="When there’s nothing to show, say so plainly and help people understand what comes next."
              action={
                <Button
                  variant="outline"
                  onClick={() => toast("This is an empty-state example.")}
                >
                  See the pattern <ArrowUpRight aria-hidden="true" />
                </Button>
              }
            />
          </Reveal>

          <Reveal>
            <section className="border-border bg-brand-forest-soft/55 rounded-card border p-6 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
                    05 · Layout and motion
                  </p>
                  <h2 className="font-display mt-3 text-3xl tracking-tight">
                    Space to breathe. Motion with meaning.
                  </h2>
                  <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
                    Content containers stay fluid; section rhythm uses a clamp;
                    reveals run once and become still when reduced motion is
                    preferred.
                  </p>
                </div>
                <code className="bg-background text-foreground w-fit rounded-lg px-3 py-2 text-xs">
                  --motion-emphasis · 420ms
                </code>
              </div>
            </section>
          </Reveal>
        </div>
      </section>
    </main>
  );
}

function ConfirmationExample({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <>
      <Button variant="outline" onClick={() => onOpenChange(true)}>
        Confirmation dialog
      </Button>
      <ConfirmationDialog
        open={open}
        onOpenChange={onOpenChange}
        title="Ready to continue?"
        description="A confirmation is useful when an action is difficult to reverse. This preview action has no account or booking effect."
        confirmLabel="Continue"
        onConfirm={onConfirm}
      />
    </>
  );
}
