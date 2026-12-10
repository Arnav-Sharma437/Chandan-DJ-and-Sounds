"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Disc3,
  Headphones,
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
} from "lucide-react";

interface ServiceItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  icon: typeof Music2;
}

const SERVICES: ServiceItem[] = [
  {
    id: "wedding-dj",
    title: "Wedding DJ & Sangeet",
    subtitle: "High-energy celebrations",
    description:
      "Curated Bollywood, Punjabi, and EDM sets tailored for Sangeet nights, cocktail parties, and grand wedding receptions.",
    highlights: ["Custom Couple Playlists", "Wireless Mics Included", "MC / Host Support"],
    icon: Disc3,
  },
  {
    id: "baraat-sound",
    title: "Baraat & Roadshow Sound",
    subtitle: "Powerful mobile audio",
    description:
      "Punchy bass and crystal-clear outdoor projection designed to keep your Baraat procession vibrant from start to finish.",
    highlights: ["High-SPL Subwoofers", "Generator Backup Ready", "Experienced Crew"],
    icon: Speaker,
  },
  {
    id: "live-sound",
    title: "Line-Array & Live Sound",
    subtitle: "Concert-grade clarity",
    description:
      "Balanced acoustic coverage for large lawns, banquet halls, and live performers with digital mixing consoles.",
    highlights: ["Digital Mixing Desk", "Zero-Feedback Mics", "Dedicated Sound Engineer"],
    icon: Mic2,
  },
  {
    id: "stage-lighting",
    title: "Stage Lighting & Truss",
    subtitle: "Atmospheric visuals",
    description:
      "Clean aluminum trussing, moving heads, LED wash lights, and DMX-synced lighting that elevates every performance.",
    highlights: ["DMX Light Programming", "Warm & Purple-Blue Washes", "Safe Rigging"],
    icon: Sparkles,
  },
  {
    id: "corporate-events",
    title: "Corporate & Private Galas",
    subtitle: "Polished & punctual",
    description:
      "Seamless audio-visual support and tasteful background-to-party DJ programming for annual days, launches, and parties.",
    highlights: ["On-Time Setup", "Uniformed Staff", "Clean Cable Management"],
    icon: Headphones,
  },
  {
    id: "special-fx",
    title: "Special Effects & Cold Pyro",
    subtitle: "Memorable moments",
    description:
      "Synchronized cold sparklers, low-lying fog for first dances, and CO2 jets timed to your biggest celebration cues.",
    highlights: ["Venue-Safe Cold Pyro", "First-Dance Cloud Effect", "Cue-Synced"],
    icon: Music2,
  },
];

const GALLERY_ITEMS = [
  {
    src: "/images/landing/hero-dj.jpg",
    title: "Sangeet & Reception Console",
    caption: "Precision DJ setup with clean truss & purple-blue stage lighting",
  },
  {
    src: "/images/landing/service-sound.jpg",
    title: "Concert-Grade Sound Array",
    caption: "High-clarity line-array speakers, dual subs & digital mixing",
  },
  {
    src: "/images/landing/gallery-wedding.jpg",
    title: "Grand Wedding Celebrations",
    caption: "Full dance floors, synchronized lighting & cold pyro moments",
  },
];

const WHY_CHOOSE_US = [
  {
    title: "Concert-Grade Audio",
    description:
      "Clean, distortion-free sound tuned for both intimate halls and large outdoor wedding lawns.",
    icon: Speaker,
  },
  {
    title: "Uniformed & Trained Crew",
    description:
      "Disciplined technicians in proper uniform who handle setup, operation, and pack-up professionally.",
    icon: Users,
  },
  {
    title: "Always On-Time Setup",
    description:
      "Sound check and lighting alignment completed well before your guests arrive.",
    icon: Clock,
  },
  {
    title: "Backup Gear Ready",
    description:
      "Redundant cables, mics, and power protection on standby so your event never pauses.",
    icon: ShieldCheck,
  },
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
    <div className="min-h-screen bg-white text-slate-900 selection:bg-violet-100 selection:text-violet-900">
      {/* Sticky Light Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/20">
              <Disc3 className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-slate-900">
                Chandan DJ &amp; Sounds
              </span>
              <span className="block text-[11px] font-medium text-violet-700">
                Professional DJ, Sound &amp; Lighting
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#about" className="transition-colors hover:text-violet-700">
              About
            </a>
            <a href="#services" className="transition-colors hover:text-violet-700">
              Services
            </a>
            <a href="#gallery" className="transition-colors hover:text-violet-700">
              Gallery
            </a>
            <a href="#why-us" className="transition-colors hover:text-violet-700">
              Why Us
            </a>
            <a href="#contact" className="transition-colors hover:text-violet-700">
              Contact
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              href="/login"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800"
            >
              Staff Login
            </Link>
            <a
              href={generalWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-600/25 transition-all hover:brightness-105 active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Us
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 space-y-3 md:hidden">
            <div className="flex flex-col space-y-2 text-sm font-medium text-slate-700">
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
                  className="rounded-lg px-3 py-2 hover:bg-slate-100"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
              <a
                href={generalWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Us
              </a>
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700"
              >
                Staff &amp; Admin Portal Login
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section
        id="top"
        className="relative overflow-hidden bg-gradient-to-b from-violet-50/70 via-white to-white py-14 sm:py-20 lg:py-24"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1.5 text-xs font-semibold text-violet-700">
              <Sparkles className="h-3.5 w-3.5" />
              Weddings &bull; Sangeet &bull; Baraat &bull; Live Events
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.1]">
              Unforgettable Sound,{" "}
              <span className="bg-gradient-to-r from-violet-600 to-blue-600 bg-clip-text text-transparent">
                Lighting &amp; DJ
              </span>{" "}
              for Every Celebration.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Chandan DJ &amp; Sounds delivers concert-grade audio, vibrant
              stage lighting, and a disciplined, uniformed crew so your wedding,
              sangeet, or corporate event sounds extraordinary from the first
              beat to the last.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href={generalWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition-all hover:brightness-105 active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>

              {cleanPhone ? (
                <a
                  href={`tel:${cleanPhone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-xs transition-all hover:border-violet-400 hover:bg-violet-50/50 active:scale-[0.98]"
                >
                  <Phone className="h-4 w-4 text-violet-600" />
                  Call {cleanPhone}
                </a>
              ) : (
                <a
                  href="#contact"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-xs transition-all hover:border-violet-400 hover:bg-violet-50/50 active:scale-[0.98]"
                >
                  <Phone className="h-4 w-4 text-violet-600" />
                  Call / Contact Us
                </a>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-6">
              <div>
                <p className="text-xl font-bold text-slate-900 sm:text-2xl">
                  100%
                </p>
                <p className="text-xs text-slate-500">On-Time Setup</p>
              </div>
              <div>
                <p className="text-xl font-bold text-slate-900 sm:text-2xl">
                  Pro Audio
                </p>
                <p className="text-xs text-slate-500">Line-Array &amp; Subs</p>
              </div>
              <div>
                <p className="text-xl font-bold text-slate-900 sm:text-2xl">
                  Trained
                </p>
                <p className="text-xs text-slate-500">Uniformed Crew</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-2xl shadow-violet-900/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/landing/hero-dj.jpg"
                alt="Chandan DJ & Sounds wedding DJ console and stage lighting setup"
                className="aspect-[4/3] w-full object-cover transition-transform duration-700 hover:scale-[1.02]"
              />
              <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/60 bg-white/90 p-4 backdrop-blur-md shadow-lg">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">
                      Complete Event Production
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      DJ Console &bull; Line-Array Sound &bull; Truss Lighting
                    </p>
                  </div>
                  <a
                    href="#services"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white transition-colors hover:bg-violet-700"
                    aria-label="Explore services"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="border-t border-slate-100 bg-slate-50/70 py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/landing/service-sound.jpg"
                alt="Chandan DJ & Sounds professional speaker array and audio mixer"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>

          <div className="space-y-5 lg:col-span-7">
            <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              About Chandan DJ &amp; Sounds
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Built on Reliable Equipment, Clean Sound &amp; Disciplined Service.
            </h2>
            <p className="text-base leading-relaxed text-slate-600">
              Every great event depends on more than loud music — it requires
              balanced acoustics, punctual setup, neat stage presentation, and a
              crew that works smoothly alongside your family and event planners.
            </p>
            <p className="text-base leading-relaxed text-slate-600">
              At Chandan DJ &amp; Sounds, our technicians inspect and maintain
              every speaker, amplifier, microphone, and lighting truss before
              dispatch, ensuring a stress-free experience for weddings,
              receptions, corporate gatherings, and private celebrations.
            </p>
            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {[
                "Dedicated Day & Night event crews",
                "Clean wiring & venue-safe rigging",
                "Custom playlists tailored to your crowd",
                "Direct owner coordination & support",
              ].map((point) => (
                <div
                  key={point}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-violet-600" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center space-y-3">
            <span className="inline-block rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
              Our Services
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Tailored DJ, Sound &amp; Lighting Packages
            </h2>
            <p className="text-sm text-slate-600 sm:text-base">
              Tap WhatsApp on any service below to message us directly with that
              specific requirement pre-filled.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((service) => {
              const Icon = service.icon;
              const serviceWaHref = buildWhatsAppHref(
                whatsappDigits,
                `Hello Chandan DJ & Sounds, I am interested in booking your "${service.title}" service. Please share package details and availability.`
              );

              return (
                <div
                  key={service.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-violet-300 hover:shadow-xl hover:shadow-violet-900/5"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-50 to-indigo-100 text-violet-700">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        {service.subtitle}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {service.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        {service.description}
                      </p>
                    </div>

                    <ul className="space-y-1.5 border-t border-slate-100 pt-3">
                      {service.highlights.map((item) => (
                        <li
                          key={item}
                          className="flex items-center gap-2 text-xs font-medium text-slate-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <a
                    href={serviceWaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-[0.98]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Enquire on WhatsApp
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Gallery Section */}
      <section id="gallery" className="border-t border-slate-100 bg-slate-50/70 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center space-y-3">
            <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              Event Gallery
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Setups That Light Up Every Venue
            </h2>
            <p className="text-sm text-slate-600 sm:text-base">
              From intimate Sangeet nights to grand outdoor receptions and
              corporate galas.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {GALLERY_ITEMS.map((item) => (
              <div
                key={item.src}
                className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-xl"
              >
                <div className="overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.src}
                    alt={item.title}
                    className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">{item.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section id="why-us" className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center space-y-3">
            <span className="inline-block rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
              Why Choose Us
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Peace of Mind for Hosts &amp; Planners
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_CHOOSE_US.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6 transition-colors hover:border-violet-200 hover:bg-violet-50/40"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-violet-700 shadow-xs ring-1 ring-slate-200">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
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

      {/* Contact Section (Direct Call + WhatsApp Only — No Enquiry Forms) */}
      <section id="contact" className="border-t border-slate-100 bg-slate-50/80 py-16 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-violet-200/80 bg-gradient-to-br from-white via-violet-50/50 to-blue-50/50 p-8 text-center shadow-xl shadow-violet-900/5 sm:p-12">
            <span className="inline-block rounded-full bg-violet-100 px-3.5 py-1 text-xs font-semibold text-violet-800">
              Book Your Date
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Ready to Book Chandan DJ &amp; Sounds?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Reach out directly via Call or WhatsApp to check date
              availability, discuss your venue size, and lock in your DJ, Sound
              &amp; Lighting setup.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <a
                href={generalWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition-all hover:bg-emerald-700 active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4" />
                Message on WhatsApp
              </a>

              {cleanPhone ? (
                <a
                  href={`tel:${cleanPhone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-slate-800 active:scale-[0.98]"
                >
                  <Phone className="h-4 w-4" />
                  Call {cleanPhone}
                </a>
              ) : (
                <div className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-xs font-medium text-slate-600">
                  <Phone className="h-4 w-4 text-violet-600" />
                  Direct Call: Set <code className="font-mono">NEXT_PUBLIC_BUSINESS_PHONE</code>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-sm text-slate-600 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-white">
              <Disc3 className="h-4 w-4" />
            </div>
            <span className="font-bold text-slate-900">
              Chandan DJ &amp; Sounds
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium">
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
            <Link href="/login" className="font-semibold text-violet-700 hover:underline">
              Staff &amp; Admin Login
            </Link>
          </div>

          <p className="text-xs text-slate-500">
            &copy; 2026 Chandan DJ &amp; Sounds. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
