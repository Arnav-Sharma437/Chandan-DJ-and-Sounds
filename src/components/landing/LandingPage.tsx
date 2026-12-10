"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Disc3,
  Headphones,
  Home,
  LayoutGrid,
  LogIn,
  Menu,
  MessageCircle,
  Mic2,
  Music2,
  Phone,
  ShieldCheck,
  Sparkles,
  Speaker,
  Users,
  X,
  Zap,
} from "lucide-react";

interface ServiceItem {
  id: string;
  num: string;
  title: string;
  subtitle: string;
  image: string;
  description: string;
  highlights: string[];
  accentShadow: string;
  tagBg: string;
  icon: typeof Music2;
}

const SERVICES: ServiceItem[] = [
  {
    id: "wedding-dj",
    num: "01",
    title: "Wedding DJ & Sangeet",
    subtitle: "High-Energy Celebrations",
    image: "/images/landing/hero-dj.jpg",
    description:
      "Curated Bollywood, Punjabi, and EDM sets tailored for Sangeet nights, cocktail parties, and grand wedding receptions.",
    highlights: [
      "Custom Couple Playlists",
      "Wireless Mics Included",
      "MC / Host Support",
    ],
    accentShadow: "hover:shadow-[8px_8px_0px_0px_#7c3aed]",
    tagBg: "bg-violet-100 text-violet-900 border-violet-300",
    icon: Disc3,
  },
  {
    id: "baraat-sound",
    num: "02",
    title: "Baraat & Roadshow Sound",
    subtitle: "Powerful Mobile Audio",
    image: "/images/landing/gallery-wedding.jpg",
    description:
      "Punchy bass and crystal-clear outdoor projection designed to keep your Baraat procession vibrant from start to finish.",
    highlights: [
      "High-SPL Subwoofers",
      "Generator Backup Ready",
      "Experienced Crew",
    ],
    accentShadow: "hover:shadow-[8px_8px_0px_0px_#2563eb]",
    tagBg: "bg-blue-100 text-blue-900 border-blue-300",
    icon: Speaker,
  },
  {
    id: "live-sound",
    num: "03",
    title: "Line-Array & Live Sound",
    subtitle: "Concert-Grade Clarity",
    image: "/images/landing/service-sound.jpg",
    description:
      "Balanced acoustic coverage for large lawns, banquet halls, and live performers with digital mixing consoles.",
    highlights: [
      "Digital Mixing Desk",
      "Zero-Feedback Mics",
      "Dedicated Sound Engineer",
    ],
    accentShadow: "hover:shadow-[8px_8px_0px_0px_#db2777]",
    tagBg: "bg-pink-100 text-pink-900 border-pink-300",
    icon: Mic2,
  },
  {
    id: "stage-lighting",
    num: "04",
    title: "Stage Lighting & Truss",
    subtitle: "Atmospheric Visuals",
    image: "/images/landing/hero-dj.jpg",
    description:
      "Clean aluminum trussing, moving heads, LED wash lights, and DMX-synced lighting that elevates every performance.",
    highlights: [
      "DMX Light Programming",
      "Purple-Blue Beam Washes",
      "Safe Rigging",
    ],
    accentShadow: "hover:shadow-[8px_8px_0px_0px_#4f46e5]",
    tagBg: "bg-indigo-100 text-indigo-900 border-indigo-300",
    icon: Sparkles,
  },
  {
    id: "corporate-events",
    num: "05",
    title: "Corporate & Private Galas",
    subtitle: "Polished & Punctual",
    image: "/images/landing/service-sound.jpg",
    description:
      "Seamless audio-visual support and tasteful background-to-party DJ programming for annual days, launches, and parties.",
    highlights: ["On-Time Setup", "Uniformed Staff", "Clean Cable Rigging"],
    accentShadow: "hover:shadow-[8px_8px_0px_0px_#0284c7]",
    tagBg: "bg-sky-100 text-sky-900 border-sky-300",
    icon: Headphones,
  },
  {
    id: "special-fx",
    num: "06",
    title: "Special Effects & Cold Pyro",
    subtitle: "Showstopper Moments",
    image: "/images/landing/gallery-wedding.jpg",
    description:
      "Synchronized cold sparklers, low-lying fog for first dances, and CO2 jets timed to your biggest celebration cues.",
    highlights: ["Venue-Safe Cold Pyro", "First-Dance Cloud", "Cue-Synced FX"],
    accentShadow: "hover:shadow-[8px_8px_0px_0px_#7c3aed]",
    tagBg: "bg-amber-100 text-amber-900 border-amber-300",
    icon: Music2,
  },
];

const GALLERY_ITEMS = [
  {
    src: "/images/landing/hero-dj.jpg",
    tag: "LIVE CONSOLE",
    title: "Sangeet & Reception Stage",
    caption: "Precision DJ setup with clean truss & purple-blue stage beams",
  },
  {
    src: "/images/landing/service-sound.jpg",
    tag: "LINE-ARRAY",
    title: "Concert-Grade Sound Stack",
    caption: "High-clarity line-array speakers, dual subs & digital mixing",
  },
  {
    src: "/images/landing/gallery-wedding.jpg",
    tag: "CELEBRATION",
    title: "Grand Wedding & Cold Pyro",
    caption: "Full dance floors, synchronized lighting & sparkler cues",
  },
];

const WHY_CHOOSE_US = [
  {
    title: "Concert-Grade Audio",
    description:
      "Clean, distortion-free sound tuned for both intimate halls and large outdoor wedding lawns.",
    icon: Speaker,
    color: "bg-violet-100 text-violet-700",
  },
  {
    title: "Uniformed & Trained Crew",
    description:
      "Disciplined technicians in proper uniform who handle setup, operation, and pack-up professionally.",
    icon: Users,
    color: "bg-blue-100 text-blue-700",
  },
  {
    title: "Always On-Time Setup",
    description:
      "Sound check and lighting alignment completed well before your guests arrive.",
    icon: Clock,
    color: "bg-pink-100 text-pink-700",
  },
  {
    title: "Backup Gear Ready",
    description:
      "Redundant cables, mics, and power protection on standby so your event never pauses.",
    icon: ShieldCheck,
    color: "bg-emerald-100 text-emerald-700",
  },
];

const MARQUEE_ITEMS = [
  "WEDDING DJ",
  "SANGEET NIGHTS",
  "BARAAT SOUND",
  "LINE-ARRAY AUDIO",
  "TRUSS LIGHTING",
  "COLD PYRO FX",
  "UNIFORMED CREW",
];

function buildWhatsAppHref(whatsappDigits: string, message: string): string {
  const encoded = encodeURIComponent(message);
  if (whatsappDigits) {
    return `https://wa.me/${whatsappDigits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function LandingPage({
  businessPhone,
  whatsappNumber,
}: {
  businessPhone: string;
  whatsappNumber: string;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const cleanPhone = businessPhone.trim();
  const whatsappDigits = whatsappNumber.replace(/[^\d]/g, "");
  const generalWhatsAppHref = buildWhatsAppHref(
    whatsappDigits,
    "Hello Chandan DJ & Sounds, I would like to enquire about booking DJ & Sound services for an upcoming event."
  );

  return (
    <div className="min-h-screen bg-[#faf9ff] text-slate-900 selection:bg-violet-200 selection:text-slate-900 overflow-x-hidden">
      {/* Sticky Glassmorphic Light Header */}
      <header className="sticky top-0 z-40 border-b border-slate-900/15 bg-white/65 shadow-xs backdrop-blur-2xl supports-[backdrop-filter]:bg-white/60">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#top" className="group flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-[3px_3px_0px_0px_#0f172a] transition-transform group-hover:-rotate-6">
              <Disc3 className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-slate-900">
                Chandan DJ &amp; Sounds
              </span>
              <span className="block text-[11px] font-semibold text-violet-700">
                DJ &bull; Line-Array &bull; Stage Lighting
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-700 md:flex">
            {[
              { label: "About", href: "#about" },
              { label: "Services", href: "#services" },
              { label: "Gallery", href: "#gallery" },
              { label: "Why Us", href: "#why-us" },
              { label: "Contact", href: "#contact" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="relative py-1 transition-colors hover:text-violet-700 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:scale-x-0 after:bg-violet-600 after:transition-transform hover:after:scale-x-100"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              href="/login"
              className="rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 shadow-[3px_3px_0px_0px_#cbd5e1] transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_0px_#0f172a]"
            >
              Staff Login
            </Link>
            <a
              href={generalWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-900 bg-violet-600 px-4 py-2 text-xs font-bold text-white shadow-[3px_3px_0px_0px_#0f172a] transition-all hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-[5px_5px_0px_0px_#0f172a] active:translate-y-0"
            >
              <MessageCircle className="h-4 w-4" />
              Book on WhatsApp
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-900 shadow-[2px_2px_0px_0px_#0f172a] md:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-4 space-y-3 md:hidden">
            <div className="flex flex-col space-y-1.5 text-sm font-semibold text-slate-800">
              {[
                { label: "About", href: "#about" },
                { label: "Services", href: "#services" },
                { label: "Gallery", href: "#gallery" },
                { label: "Why Choose Us", href: "#why-us" },
                { label: "Contact", href: "#contact" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 hover:bg-violet-50 hover:text-violet-700"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="flex flex-col gap-2.5 border-t border-slate-200 pt-3">
              <a
                href={generalWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-[3px_3px_0px_0px_#0f172a]"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center rounded-xl border-2 border-slate-900 bg-white px-4 py-2.5 text-sm font-bold text-slate-900"
              >
                Staff &amp; Admin Portal Login
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* FULL-WIDTH POP-ART + GLASSMORPHISM HERO BANNER */}
      <section
        id="top"
        className="relative w-full min-h-[84vh] flex items-center overflow-hidden border-b-2 border-slate-900"
      >
        {/* Full-Width Background Photography */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/landing/hero-dj.jpg"
          alt="Chandan DJ & Sounds full-width live event stage"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
        />

        {/* Light Frosted + Pop-Art Ambient Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/82 to-violet-100/45" />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(#4c1d95 1.2px, transparent 1.2px)",
            backgroundSize: "18px 18px",
          }}
        />

        {/* Ambient Floating Color Blobs */}
        <div className="pointer-events-none absolute -left-24 top-16 h-72 w-72 rounded-full bg-violet-400/25 blur-3xl" />
        <div className="pointer-events-none absolute right-10 bottom-10 h-80 w-80 rounded-full bg-blue-400/25 blur-3xl" />

        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          {/* Left: Pop-Art Glassmorphic Hero Card */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border-2 border-slate-900 bg-white/75 p-6 shadow-[8px_8px_0px_0px_#7c3aed] backdrop-blur-xl sm:p-10">
              <div className="inline-flex items-center gap-2 rounded-full border-2 border-slate-900 bg-amber-300 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-900 shadow-[2px_2px_0px_0px_#0f172a]">
                <Zap className="h-3.5 w-3.5" />
                Weddings &bull; Sangeet &bull; Baraat &bull; Galas
              </div>

              <h1 className="mt-5 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl lg:text-6xl lg:leading-[1.06]">
                Turn Up The{" "}
                <span className="inline-block rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-0.5 text-white shadow-[4px_4px_0px_0px_#0f172a]">
                  Energy
                </span>{" "}
                At Every Event.
              </h1>

              <p className="mt-4 max-w-xl text-base font-medium leading-relaxed text-slate-700 sm:text-lg">
                Chandan DJ &amp; Sounds brings concert-grade line-array sound,
                sync-programmed truss lighting, and a uniformed crew that keeps
                your celebration unforgettable.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href={generalWhatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-emerald-500 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-[4px_4px_0px_0px_#0f172a] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-emerald-400 hover:shadow-[6px_6px_0px_0px_#0f172a] active:translate-y-0"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp for Booking
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </a>

                {cleanPhone ? (
                  <a
                    href={`tel:${cleanPhone.replace(/\s+/g, "")}`}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-6 py-3.5 text-sm font-extrabold text-slate-900 shadow-[4px_4px_0px_0px_#7c3aed] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-[6px_6px_0px_0px_#7c3aed]"
                  >
                    <Phone className="h-4 w-4 text-violet-700" />
                    Call {cleanPhone}
                  </a>
                ) : (
                  <a
                    href="#contact"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-6 py-3.5 text-sm font-extrabold text-slate-900 shadow-[4px_4px_0px_0px_#7c3aed] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-[6px_6px_0px_0px_#7c3aed]"
                  >
                    <Phone className="h-4 w-4 text-violet-700" />
                    Call / Contact Us
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Right: Floating Glassmorphic Equalizer & Quick Highlights */}
          <div className="hidden lg:col-span-5 lg:flex lg:flex-col lg:items-end lg:gap-5">
            <div className="animate-float-slow w-full max-w-sm rounded-3xl border-2 border-slate-900 bg-white/80 p-5 shadow-[8px_8px_0px_0px_#2563eb] backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-violet-700">
                  Live Sound Engine
                </span>
                <div className="flex h-6 items-end gap-1">
                  {[0, 0.2, 0.4, 0.1, 0.3].map((delay, idx) => (
                    <span
                      key={idx}
                      style={{ animationDelay: `${delay}s` }}
                      className="animate-eq h-5 w-1.5 rounded-full bg-gradient-to-t from-violet-600 to-blue-500"
                    />
                  ))}
                </div>
              </div>
              <p className="mt-3 text-lg font-extrabold text-slate-900">
                Zero-Distortion Bass &amp; Crystal Vocals
              </p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Pre-checked amplifiers, digital mixers, wireless mics &amp;
                backup cables on every dispatch.
              </p>
              <a
                href="#services"
                className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-violet-700 hover:underline"
              >
                Explore 6 Event Packages
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* FULL-WIDTH POP-ART MARQUEE TICKER BANNER */}
      <div className="w-full overflow-hidden border-b-2 border-slate-900 bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 py-3 text-white">
        <div className="animate-marquee flex w-max items-center gap-8 whitespace-nowrap text-xs font-extrabold tracking-widest uppercase sm:text-sm">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
            <span key={i} className="inline-flex items-center gap-3">
              <span>{item}</span>
              <span className="h-2 w-2 rounded-full bg-amber-300" />
            </span>
          ))}
        </div>
      </div>

      {/* ABOUT SECTION (Glassmorphism + Pop-Art Frame) */}
      <section
        id="about"
        className="relative overflow-hidden bg-white py-16 sm:py-24"
      >
        <div className="pointer-events-none absolute right-0 top-12 h-64 w-64 rounded-full bg-violet-200/40 blur-3xl" />

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <div className="group relative overflow-hidden rounded-3xl border-2 border-slate-900 bg-white shadow-[10px_10px_0px_0px_#2563eb] transition-all duration-300 hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[14px_14px_0px_0px_#7c3aed]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/landing/service-sound.jpg"
                alt="Chandan DJ & Sounds line-array speakers and digital audio console"
                className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="border-t-2 border-slate-900 bg-white/90 px-5 py-3 backdrop-blur-md">
                <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                  Pre-Tested Before Every Event
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-5 lg:col-span-7">
            <span className="inline-block rounded-full border-2 border-slate-900 bg-blue-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-900 shadow-[2px_2px_0px_0px_#0f172a]">
              About Chandan DJ &amp; Sounds
            </span>
            <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              Concert-Level Gear Meets a Disciplined, Uniformed Crew.
            </h2>
            <p className="text-base font-medium leading-relaxed text-slate-600">
              Great celebrations never worry about audio crackles, late setups,
              or messy wires. Our technicians inspect every speaker, amplifier,
              wireless microphone, and truss light before leaving the store.
            </p>
            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {[
                "Dedicated Day & Night event crews",
                "Clean cable management & safe rigging",
                "Custom playlists for your crowd",
                "Direct owner coordination & support",
              ].map((point) => (
                <div
                  key={point}
                  className="flex items-center gap-2.5 rounded-2xl border-2 border-slate-900/15 bg-slate-50/80 px-4 py-3 text-sm font-bold text-slate-800 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-violet-500 hover:bg-violet-50/60"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-violet-600" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SERVICES SECTION (Pop-Art Cards + Glass Highlights + Individual WhatsApp Buttons) */}
      <section
        id="services"
        className="relative overflow-hidden border-y-2 border-slate-900 bg-gradient-to-b from-violet-50/70 via-white to-blue-50/60 py-16 sm:py-24"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "radial-gradient(#312e81 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center space-y-3">
            <span className="inline-block rounded-full border-2 border-slate-900 bg-violet-200 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-900 shadow-[2px_2px_0px_0px_#0f172a]">
              Our Services
            </span>
            <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              Pick Your Setup &amp; Enquire Instantly
            </h2>
            <p className="text-sm font-medium text-slate-600 sm:text-base">
              Every service card has its own direct WhatsApp button with your
              selected package pre-filled.
            </p>
          </div>

          <div className="mt-12 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((service) => {
              const Icon = service.icon;
              const serviceWaHref = buildWhatsAppHref(
                whatsappDigits,
                `Hello Chandan DJ & Sounds, I am interested in booking your "${service.title}" service. Please share package details and availability.`
              );

              return (
                <div
                  key={service.id}
                  className={`group flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-slate-900 bg-white/80 backdrop-blur-xl shadow-[5px_5px_0px_0px_#0f172a] transition-all duration-300 hover:-translate-x-1 hover:-translate-y-1 ${service.accentShadow}`}
                >
                  <div>
                    {/* Service Photography Header */}
                    <div className="relative overflow-hidden border-b-2 border-slate-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={service.image}
                        alt={service.title}
                        className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span
                        className={`absolute left-3 top-3 rounded-full border-2 border-slate-900 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider shadow-[2px_2px_0px_0px_#0f172a] ${service.tagBg}`}
                      >
                        #{service.num} &bull; {service.subtitle}
                      </span>
                      <div className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-white/90 backdrop-blur-md shadow-[2px_2px_0px_0px_#0f172a] transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
                        <Icon className="h-5 w-5 text-violet-700" />
                      </div>
                    </div>

                    <div className="space-y-4 p-6 pb-0">
                      <div>
                        <h3 className="text-xl font-extrabold text-slate-900">
                          {service.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                          {service.description}
                        </p>
                      </div>

                      <ul className="space-y-1.5 border-t border-slate-200/80 pt-3">
                        {service.highlights.map((item) => (
                          <li
                            key={item}
                            className="flex items-center gap-2 text-xs font-semibold text-slate-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-6">
                    <a
                      href={serviceWaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-emerald-500 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-[3px_3px_0px_0px_#0f172a] transition-all hover:bg-emerald-400 hover:shadow-[5px_5px_0px_0px_#0f172a] active:translate-y-0.5"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp for {service.title}
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FULL-WIDTH POP-ART PROMO BANNER */}
      <section className="w-full border-b-2 border-slate-900 bg-amber-300 py-10 text-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-violet-900">
              Peak Wedding Season Dates Filling Fast
            </p>
            <h3 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
              Need a Custom Sound + Lighting + DJ Combo?
            </h3>
          </div>
          <a
            href={generalWhatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-6 py-3.5 text-sm font-extrabold text-slate-900 shadow-[4px_4px_0px_0px_#0f172a] transition-all hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-[6px_6px_0px_0px_#0f172a]"
          >
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            Get Custom Quote on WhatsApp
          </a>
        </div>
      </section>

      {/* GALLERY SECTION (Glass Overlay Captions + Hover Zoom) */}
      <section id="gallery" className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center space-y-3">
            <span className="inline-block rounded-full border-2 border-slate-900 bg-pink-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-900 shadow-[2px_2px_0px_0px_#0f172a]">
              Event Gallery
            </span>
            <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              Setups That Command Attention
            </h2>
          </div>

          <div className="mt-12 grid gap-7 md:grid-cols-3">
            {GALLERY_ITEMS.map((item) => (
              <div
                key={item.src}
                className="group relative overflow-hidden rounded-3xl border-2 border-slate-900 bg-slate-100 shadow-[6px_6px_0px_0px_#0f172a] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[10px_10px_0px_0px_#7c3aed]"
              >
                <div className="overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.src}
                    alt={item.title}
                    className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                </div>
                <span className="absolute left-4 top-4 rounded-full border-2 border-slate-900 bg-white/90 px-3 py-1 text-[10px] font-black tracking-widest text-slate-900 backdrop-blur-md">
                  {item.tag}
                </span>
                <div className="border-t-2 border-slate-900 bg-white/90 p-5 backdrop-blur-md">
                  <h3 className="text-base font-extrabold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {item.caption}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE US SECTION */}
      <section
        id="why-us"
        className="border-t-2 border-slate-900 bg-slate-50 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center space-y-3">
            <span className="inline-block rounded-full border-2 border-slate-900 bg-blue-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-900 shadow-[2px_2px_0px_0px_#0f172a]">
              Why Choose Us
            </span>
            <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              Zero Stress for Families &amp; Event Planners
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_CHOOSE_US.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group rounded-3xl border-2 border-slate-900 bg-white p-6 shadow-[4px_4px_0px_0px_#0f172a] transition-all duration-300 hover:-translate-y-1 hover:shadow-[7px_7px_0px_0px_#2563eb]"
                >
                  <div
                    className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-slate-900 ${item.color} transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FULL-WIDTH GLASSMORPHIC CONTACT BANNER (Direct Call + WhatsApp Only — No Forms) */}
      <section
        id="contact"
        className="relative w-full overflow-hidden border-t-2 border-slate-900 bg-gradient-to-br from-violet-100 via-white to-blue-100 py-16 sm:py-24"
      >
        <div className="pointer-events-none absolute -left-20 bottom-0 h-72 w-72 rounded-full bg-violet-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-0 h-72 w-72 rounded-full bg-blue-400/25 blur-3xl" />

        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border-2 border-slate-900 bg-white/75 p-8 text-center shadow-[10px_10px_0px_0px_#0f172a] backdrop-blur-xl sm:p-14">
            <span className="inline-block rounded-full border-2 border-slate-900 bg-emerald-200 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-900">
              Direct Booking Desk
            </span>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              Ready to Lock Your Event Date?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm font-medium leading-relaxed text-slate-600 sm:text-base">
              Call or WhatsApp Chandan DJ &amp; Sounds directly — no long forms,
              instant availability check and custom setup advice.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
              <a
                href={generalWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-emerald-500 px-7 py-4 text-sm font-extrabold text-slate-950 shadow-[4px_4px_0px_0px_#0f172a] transition-all hover:-translate-y-0.5 hover:bg-emerald-400 hover:shadow-[6px_6px_0px_0px_#0f172a]"
              >
                <MessageCircle className="h-5 w-5" />
                Message on WhatsApp
              </a>

              {cleanPhone ? (
                <a
                  href={`tel:${cleanPhone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-7 py-4 text-sm font-extrabold text-slate-900 shadow-[4px_4px_0px_0px_#7c3aed] transition-all hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-[6px_6px_0px_0px_#7c3aed]"
                >
                  <Phone className="h-5 w-5 text-violet-700" />
                  Call {cleanPhone}
                </a>
              ) : (
                <div className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-400 bg-white/80 px-5 py-4 text-xs font-semibold text-slate-600">
                  <Phone className="h-4 w-4 text-violet-700" />
                  Direct Call: Set{" "}
                  <code className="font-mono">NEXT_PUBLIC_BUSINESS_PHONE</code>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t-2 border-slate-900 bg-white py-10 pb-28 md:pb-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-sm text-slate-600 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-slate-900 bg-gradient-to-br from-violet-600 to-blue-600 text-white">
              <Disc3 className="h-4 w-4" />
            </div>
            <span className="font-extrabold text-slate-900">
              Chandan DJ &amp; Sounds
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-bold">
            <a href="#about" className="hover:text-violet-700">
              About
            </a>
            <a href="#services" className="hover:text-violet-700">
              Services
            </a>
            <a href="#gallery" className="hover:text-violet-700">
              Gallery
            </a>
            <a href="#contact" className="hover:text-violet-700">
              Contact
            </a>
            <Link
              href="/login"
              className="rounded-lg border border-slate-900 bg-violet-100 px-2.5 py-1 text-violet-900 hover:bg-violet-200"
            >
              Staff &amp; Admin Login
            </Link>
          </div>

          <p className="text-xs font-medium text-slate-500">
            &copy; 2026 Chandan DJ &amp; Sounds. All rights reserved.
          </p>
        </div>
      </footer>

      {/* Native Mobile App Bottom Navigation Bar (Prominent Login for Staff) */}
      <nav
        aria-label="Mobile quick actions"
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-slate-900 bg-white/90 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center gap-1 px-1.5">
          <a
            href="#top"
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-bold text-slate-700 transition-transform active:scale-95 hover:text-violet-700"
          >
            <Home className="h-5 w-5 text-slate-700" />
            <span>Home</span>
          </a>
          <a
            href="#services"
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-bold text-slate-700 transition-transform active:scale-95 hover:text-violet-700"
          >
            <LayoutGrid className="h-5 w-5" />
            <span>Services</span>
          </a>
          <Link
            href="/login"
            className="flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-slate-900 bg-violet-600 py-1.5 text-[11px] font-extrabold text-white shadow-[2px_2px_0px_0px_#0f172a] transition-transform active:scale-95"
          >
            <LogIn className="h-5 w-5" />
            <span>Login</span>
          </Link>
          <a
            href={
              cleanPhone
                ? `tel:${cleanPhone.replace(/\s+/g, "")}`
                : "#contact"
            }
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-bold text-slate-900 transition-transform active:scale-95"
          >
            <Phone className="h-5 w-5 text-blue-600" />
            <span>Call</span>
          </a>
          <a
            href={generalWhatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-extrabold text-emerald-700 transition-transform active:scale-95"
          >
            <MessageCircle className="h-5 w-5 text-emerald-600" />
            <span>WhatsApp</span>
          </a>
        </div>
      </nav>
    </div>
  );
}
