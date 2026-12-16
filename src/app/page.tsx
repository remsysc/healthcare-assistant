import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  BookOpenCheck,
  BriefcaseMedical,
  CalendarClock,
  CheckCircle2,
  Clock,
  ClipboardList,
  MapPin,
  PhoneCall,
  Pill,
  QrCode,
  ShieldCheck,
  Syringe,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { LogoutButton } from "@/components/auth/logout-button";
import {
  ADVISORY_CATEGORY_STYLES,
  STOCK_STATUS_STYLES,
} from "@/components/clinic-board/styles";
import { getRoleHomePath } from "@/core/auth/routes";
import {
  ADVISORY_CATEGORY_META,
  STOCK_CATEGORY_META,
  formatStockBadgeLabel,
} from "@/core/clinic-board/registry";
import { getClinicOpenStatus } from "@/core/time/clinic-clock";
import { listAdvisories } from "@/modules/advisories/service";
import { getOptionalSession } from "@/modules/auth/session";
import { listStockItems } from "@/modules/stock/service";

export const dynamic = "force-dynamic";

const HERO_COMMUNITY_CARE_IMAGE = "/images/hero-community-care.webp";
const CLINIC_TEAM_IMAGE = "/images/clinic-team.webp";
const CABUYAO_TOWN_PLAZA_IMAGE = "/images/cabuyao-town-plaza.webp";
const CABUYAO_HERITAGE_IMAGE = "/images/cabuyao-st-polycarp.webp";

export default async function HomePage() {
  const [session, stockData, advisoryData] = await Promise.all([
    getOptionalSession(),
    listStockItems(null, { includeUnpublished: false }),
    listAdvisories(null, { includeUnpublished: false }),
  ]);
  const medicineItems = stockData.items.filter(
    (item) => item.category === "MEDICINE"
  );
  const vaccineItems = stockData.items.filter(
    (item) => item.category === "VACCINE"
  );
  const advisories = advisoryData.advisories;
  const clinicStatus = getClinicOpenStatus(new Date());

  return (
    <div className="w-full">
      <section className="flex min-h-[calc(100dvh-4.5rem)] w-full flex-col justify-between border-b border-outline-variant/80 bg-surface">
        <div className="flex flex-1 items-center">
          <div className="mx-auto grid w-full max-w-screen-2xl grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:py-16">
            <div className="flex flex-col gap-7 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-secondary-fixed-dim bg-secondary-fixed px-3.5 py-1.5 text-on-secondary-fixed">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-secondary"
                    aria-hidden="true"
                  />
                  <span className="font-label text-xs font-bold tracking-wide">
                    Barangay San Isidro &bull; City of Cabuyao
                  </span>
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-label text-xs font-bold ${
                    clinicStatus.isOpen
                      ? "border-tertiary/25 bg-tertiary-fixed text-on-tertiary-fixed"
                      : "border-outline-variant bg-surface-container-low text-on-surface-variant"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      clinicStatus.isOpen ? "bg-tertiary" : "bg-outline"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{clinicStatus.label}</span>
                </span>
              </div>

              <div className="space-y-4">
                <h1 className="max-w-2xl text-balance font-display text-4xl font-semibold leading-[1.08] tracking-tight text-on-surface sm:text-5xl lg:text-6xl">
                  Neighborhood healthcare,{" "}
                  <em className="italic text-primary">
                    built for our barangay.
                  </em>
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
                  Check clinic hours and free medicine allocations, track your
                  prescriptions and daily dose schedules, or open free first-aid
                  guides for Barangay San Isidro families.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/resources"
                  className="inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-tertiary px-5 py-3 font-label text-sm font-bold text-on-tertiary shadow-xs transition-colors hover:bg-tertiary-container"
                >
                  <BookOpenCheck
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>First Aid &amp; Emergency Guides</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
                <a
                  href="#availability"
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-5 py-3 font-label text-sm font-bold text-on-surface shadow-xs transition-colors hover:border-primary hover:text-primary"
                >
                  <Pill className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>Check medicine stock</span>
                </a>
              </div>

              <div className="grid grid-cols-1 gap-5 border-t border-outline-variant/80 pt-6 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <p className="flex items-center gap-2 font-label text-sm font-bold text-on-surface">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-tertiary"
                      aria-hidden="true"
                    />
                    <span>Walk-ins Welcome</span>
                  </p>
                  <p className="text-xs leading-relaxed text-on-surface-variant">
                    Priority triage for seniors, PWDs, and expectant mothers.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="flex items-center gap-2 font-label text-sm font-bold text-on-surface">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-tertiary"
                      aria-hidden="true"
                    />
                    <span>Free Public Care</span>
                  </p>
                  <p className="text-xs leading-relaxed text-on-surface-variant">
                    Zero consultation fees and free maintenance medicine
                    allocations.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="flex items-center gap-2 font-label text-sm font-bold text-on-surface">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-tertiary"
                      aria-hidden="true"
                    />
                    <span>Open First-Aid Guides</span>
                  </p>
                  <p className="text-xs leading-relaxed text-on-surface-variant">
                    Step-by-step CPR and emergency guides with no sign-in
                    needed.
                  </p>
                </div>
              </div>
            </div>

            <div id="portal-signin" className="lg:col-span-5">
              <div className="civic-sheet mx-auto w-full max-w-lg overflow-hidden rounded-2xl lg:ml-auto lg:mr-0">
                <div className="h-1.5 w-full bg-primary" />
                <div className="p-6 sm:p-8">
                  {session ? (
                    <div className="space-y-6">
                      <div>
                        <span className="inline-flex items-center rounded-full border border-secondary-fixed-dim bg-secondary-fixed px-3 py-1 font-label text-xs font-bold tracking-wider text-on-secondary-fixed">
                          {session.user.role}
                        </span>
                        <h2 className="mt-3.5 break-words font-display text-2xl font-semibold text-on-surface">
                          Welcome back, {session.user.fullName}
                        </h2>
                        <p className="mt-1.5 text-sm text-on-surface-variant">
                          Your Barangay San Isidro Health Center portal is
                          ready.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          href={getRoleHomePath(session.user.role)}
                          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-3 font-label text-sm font-bold text-on-primary shadow-xs transition-colors hover:bg-primary"
                        >
                          <span>Open workspace</span>
                          <ArrowRight
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        </Link>
                        <LogoutButton />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="mb-6 border-b border-outline-variant/60 pb-5">
                        <span className="font-label text-xs font-bold uppercase tracking-[0.14em] text-primary">
                          Resident &amp; Staff Portal
                        </span>
                        <h2 className="mt-1.5 font-display text-2xl font-semibold text-on-surface">
                          Sign in to your health record
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                          View prescriptions, book clinic visits, or manage
                          walk-in queues
                        </p>
                      </div>

                      <LoginForm />
                    </div>
                  )}
                </div>

                {!session ? (
                  <div className="space-y-2 border-t border-outline-variant/70 bg-surface-container-low/75 px-6 py-4 text-center sm:px-8">
                    <p className="text-xs text-on-surface-variant">
                      New to Barangay San Isidro portal?{" "}
                      <Link
                        href="/register"
                        className="inline-flex min-h-11 items-center px-1 font-bold text-primary hover:underline"
                      >
                        Create a free resident account
                      </Link>
                    </p>
                    <p className="flex items-center justify-center gap-1.5 text-xs text-on-surface-variant">
                      <QrCode
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>
                        Have a walk-in claim code? Link it after signing in.
                      </span>
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div className="w-full border-t border-outline-variant/80 bg-surface-container-low">
          <div className="mx-auto flex w-full max-w-screen-2xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 text-xs text-on-surface-variant sm:px-6 lg:px-10">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="flex items-center gap-2 font-bold text-on-surface">
                <MapPin
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>Brgy. San Isidro Health Station</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>Mon&ndash;Sat, 8:00 AM &ndash; 5:00 PM</span>
              </div>
              <a
                href="#availability"
                className="inline-flex min-h-11 items-center gap-2 font-bold text-on-surface transition-colors hover:text-primary"
              >
                <Pill
                  className="h-4 w-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span className="font-mono tabular-nums">
                  {medicineItems.length} medicines &middot;{" "}
                  {vaccineItems.length} vaccines listed
                </span>
              </a>
            </div>
            <a
              href="tel:911"
              className="inline-flex min-h-11 items-center gap-1.5 font-bold text-error hover:underline"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>24/7 Emergency: 911 / 117</span>
            </a>
          </div>
        </div>
      </section>

      <section
        id="services"
        aria-labelledby="services-heading"
        className="w-full border-b border-outline-variant/80 bg-surface-container-lowest py-16 lg:py-22"
      >
        <div className="mx-auto w-full max-w-screen-2xl px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-4 border-b border-outline-variant/70 pb-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <span className="font-label text-xs font-bold uppercase tracking-[0.16em] text-primary">
                Resident Services
              </span>
              <h2
                id="services-heading"
                className="text-balance font-display text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl"
              >
                Everything you need for your family&apos;s care
              </h2>
            </div>
            <p className="max-w-lg text-sm leading-relaxed text-on-surface-variant">
              Practical public health tools built for everyday barangay clinic
              visits, digital prescriptions, and household emergencies.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-between rounded-2xl border border-outline-variant/75 bg-surface p-6 transition-colors hover:border-primary/40">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed text-primary">
                    <CalendarClock className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-outline">
                    01
                  </span>
                </div>
                <h3 className="mt-6 font-display text-xl font-semibold text-on-surface">
                  Appointments &amp; Queue
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                  Book clinic visits and check your live queue status before
                  leaving home.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-outline-variant/75 bg-surface p-6 transition-colors hover:border-primary/40">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed text-primary">
                    <ClipboardList className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-outline">
                    02
                  </span>
                </div>
                <h3 className="mt-6 font-display text-xl font-semibold text-on-surface">
                  Digital Prescriptions
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                  View active e-prescriptions, download QR-verified PDF copies,
                  and check clinic referrals anytime.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-outline-variant/75 bg-surface p-6 transition-colors hover:border-primary/40">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed text-primary">
                    <BellRing className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-outline">
                    03
                  </span>
                </div>
                <h3 className="mt-6 font-display text-xl font-semibold text-on-surface">
                  Medicine Reminders
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                  Keep track of daily dosage schedules, log taken doses, and
                  stay on top of maintenance refills.
                </p>
              </div>
            </div>

            <Link
              href="/resources"
              className="group relative flex flex-col justify-between rounded-2xl border border-tertiary/30 bg-tertiary-fixed/55 p-6 transition-colors hover:bg-tertiary-fixed"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-tertiary text-on-tertiary">
                    <BriefcaseMedical className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <ArrowUpRight
                    className="h-5 w-5 text-tertiary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-6 font-display text-xl font-semibold text-on-tertiary-fixed">
                  First Aid &amp; CPR
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-on-tertiary-fixed/85">
                  Step-by-step emergency guides available anytime, no sign-in
                  required.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 font-label text-xs font-bold uppercase tracking-wider text-tertiary">
                <span>Open guides</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="programs-heading"
        className="w-full border-b border-outline-variant/80 bg-surface py-16 lg:py-22"
      >
        <div className="mx-auto grid w-full max-w-screen-2xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-10">
          <div className="space-y-6 lg:col-span-5">
            <span className="font-label text-xs font-bold uppercase tracking-[0.16em] text-secondary">
              Barangay San Isidro Health Center
            </span>
            <h2
              id="programs-heading"
              className="text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-on-surface sm:text-4xl"
            >
              Caring for every family, from prenatal checkups to senior
              maintenance care
            </h2>
            <p className="text-sm leading-relaxed text-on-surface-variant sm:text-base">
              Walk-in consultations, maternal and pediatric checkups, senior
              blood pressure monitoring, and free maintenance medicine programs
              are open to all Barangay San Isidro residents at our neighborhood
              health station.
            </p>
            <ul className="divide-y divide-outline-variant/60 border-t border-outline-variant/60 text-sm text-on-surface">
              <li className="flex items-start gap-3 py-3.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span>
                  Scheduled visits and priority walk-in triage for seniors,
                  PWDs, and expectant mothers
                </span>
              </li>
              <li className="flex items-start gap-3 py-3.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span>
                  Printed and QR-verifiable digital prescription records
                </span>
              </li>
              <li className="flex items-start gap-3 py-3.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span>
                  Free emergency and first-aid instructions accessible without
                  signing in
                </span>
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            <figure className="group relative aspect-[16/10] overflow-hidden rounded-2xl border border-outline-variant/70 bg-surface-container-low sm:col-span-2">
              <Image
                src={HERO_COMMUNITY_CARE_IMAGE}
                alt="Smiling community nurse assisting a resident during a priority health center visit"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover object-[50%_20%] transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/85 via-on-surface/20 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-5 text-on-primary">
                <p className="font-display text-lg font-semibold">
                  Dedicated Barangay Health Workers &amp; Nurses
                </p>
                <p className="mt-0.5 text-xs text-surface-container-low">
                  Maternal checkups, pediatric immunizations, and senior
                  maintenance care for Barangay San Isidro families
                </p>
              </figcaption>
            </figure>

            <figure className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-outline-variant/70 bg-surface-container-low">
              <Image
                src={CLINIC_TEAM_IMAGE}
                alt="Healthcare nurses collaborating at the community health center"
                fill
                loading="lazy"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 28vw"
                className="object-cover object-[50%_20%] transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/85 via-on-surface/20 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-4 text-on-primary">
                <p className="font-display text-base font-semibold">
                  Coordinated Clinic Triage
                </p>
                <p className="text-xs text-surface-container-low">
                  Direct referrals with City Health Office &amp; CDRRMO
                </p>
              </figcaption>
            </figure>

            <figure className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-outline-variant/70 bg-surface-container-low">
              <Image
                src={CABUYAO_TOWN_PLAZA_IMAGE}
                alt="Cabuyao Town Plaza in the City of Cabuyao, Laguna"
                fill
                loading="lazy"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 28vw"
                className="object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/85 via-on-surface/20 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-4 text-on-primary">
                <p className="font-display text-base font-semibold">
                  City of Cabuyao, Laguna
                </p>
                <p className="text-xs text-surface-container-low">
                  Serving residents across Barangay San Isidro
                </p>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section
        id="availability"
        aria-labelledby="availability-heading"
        className="w-full border-b border-outline-variant/80 bg-surface-container-low/70 py-16 lg:py-22"
      >
        <div className="mx-auto w-full max-w-screen-2xl px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-4 pb-10 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <span className="font-label text-xs font-bold uppercase tracking-[0.16em] text-primary">
                Live Clinic Board
              </span>
              <h2
                id="availability-heading"
                className="text-balance font-display text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl"
              >
                Medicine &amp; Vaccine Availability
              </h2>
              <p className="text-sm text-on-surface-variant">
                Check clinic allocations before visiting. Bring your barangay
                health booklet, valid prescription, or senior/PWD ID.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 self-start rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 font-label text-xs font-bold text-on-surface-variant">
              <Clock
                className="h-3.5 w-3.5 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <span>Weekly clinic stock guide &bull; Confirm at BHW desk</span>
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="civic-sheet overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-outline-variant/70 bg-surface-container-low/50 px-6 py-4 sm:px-7">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
                    <Pill className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-on-surface">
                      {STOCK_CATEGORY_META.MEDICINE.label}
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      {STOCK_CATEGORY_META.MEDICINE.subtitle}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-xs font-semibold text-on-surface-variant tabular-nums">
                  {medicineItems.length}
                </span>
              </div>
              <div className="px-6 py-2 sm:px-7">
                {medicineItems.length === 0 ? (
                  <p className="py-5 text-sm text-on-surface-variant">
                    No published medicine stock entries yet. Confirm
                    availability at the BHW desk.
                  </p>
                ) : (
                  <ul className="divide-y divide-outline-variant/55">
                    {medicineItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-4 py-4"
                      >
                        <div className="min-w-0">
                          <p className="break-words font-label text-sm font-bold text-on-surface">
                            {item.name}
                          </p>
                          <p className="mt-0.5 break-words text-xs text-on-surface-variant">
                            {item.description}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-bold ${STOCK_STATUS_STYLES[item.status].badgeClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${STOCK_STATUS_STYLES[item.status].dotClass}`}
                            aria-hidden="true"
                          />
                          <span>
                            {formatStockBadgeLabel(
                              item.status,
                              item.statusNote
                            )}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="civic-sheet overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-outline-variant/70 bg-surface-container-low/50 px-6 py-4 sm:px-7">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-fixed text-tertiary">
                    <Syringe className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-on-surface">
                      {STOCK_CATEGORY_META.VACCINE.label}
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      {STOCK_CATEGORY_META.VACCINE.subtitle}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-xs font-semibold text-on-surface-variant tabular-nums">
                  {vaccineItems.length}
                </span>
              </div>
              <div className="px-6 py-2 sm:px-7">
                {vaccineItems.length === 0 ? (
                  <p className="py-5 text-sm text-on-surface-variant">
                    No published vaccine stock entries yet. Confirm schedule at
                    the BHW desk.
                  </p>
                ) : (
                  <ul className="divide-y divide-outline-variant/55">
                    {vaccineItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-4 py-4"
                      >
                        <div className="min-w-0">
                          <p className="break-words font-label text-sm font-bold text-on-surface">
                            {item.name}
                          </p>
                          <p className="mt-0.5 break-words text-xs text-on-surface-variant">
                            {item.description}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-bold ${STOCK_STATUS_STYLES[item.status].badgeClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${STOCK_STATUS_STYLES[item.status].dotClass}`}
                            aria-hidden="true"
                          />
                          <span>
                            {formatStockBadgeLabel(
                              item.status,
                              item.statusNote
                            )}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="w-full bg-surface-container-lowest py-16 lg:py-22">
        <div className="mx-auto grid w-full max-w-screen-2xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-10">
          <div className="space-y-6 lg:col-span-7">
            <div className="space-y-1.5">
              <span className="font-label text-xs font-bold uppercase tracking-[0.16em] text-primary">
                Barangay Health Advisories
              </span>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-on-surface sm:text-3xl">
                This week at Barangay San Isidro Health Center
              </h2>
            </div>
            {advisories.length === 0 ? (
              <p className="border-t border-outline-variant/60 pt-5 text-sm text-on-surface-variant">
                No active health advisories posted for this week.
              </p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                {advisories.map((advisory) => (
                  <article
                    key={advisory.id}
                    className="flex flex-col justify-between rounded-2xl border border-outline-variant/75 border-l-4 border-l-primary bg-surface p-5"
                  >
                    <div>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-label text-xs font-bold ${ADVISORY_CATEGORY_STYLES[advisory.category].badgeClass}`}
                      >
                        {ADVISORY_CATEGORY_META[advisory.category].label}
                      </span>
                      <h3 className="mt-3 break-words font-display text-lg font-semibold text-on-surface">
                        {advisory.title}
                      </h3>
                      <p className="mt-2 break-words text-sm leading-relaxed text-on-surface-variant">
                        {advisory.body}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="space-y-1.5">
              <span className="font-label text-xs font-bold uppercase tracking-[0.16em] text-primary">
                Support &amp; Dispatch
              </span>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-on-surface sm:text-3xl">
                Cabuyao Help &amp; Hotlines
              </h2>
            </div>
            <div className="space-y-3">
              <a
                href="tel:+63495312000"
                className="flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-outline-variant/80 bg-surface p-4 transition-colors hover:border-primary"
              >
                <div className="min-w-0">
                  <p className="font-label text-sm font-bold text-on-surface">
                    Cabuyao City Health Desk
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Account help &amp; clinic inquiries
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-sm font-semibold tabular-nums text-primary">
                  <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>(049) 531-2000</span>
                </span>
              </a>
              <a
                href="tel:911"
                className="flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-error/25 bg-error-container/60 p-4 transition-colors hover:bg-error-container"
              >
                <div className="min-w-0">
                  <p className="font-label text-sm font-bold text-on-error-container">
                    24/7 Medical Emergency
                  </p>
                  <p className="text-xs text-on-error-container/85">
                    Cabuyao CDRRMO &amp; urgent dispatch
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-sm font-semibold tabular-nums text-error">
                  <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>911 / 117</span>
                </span>
              </a>
            </div>
            <figure className="group relative aspect-[16/9] overflow-hidden rounded-2xl border border-outline-variant/70 bg-surface-container-low">
              <Image
                src={CABUYAO_HERITAGE_IMAGE}
                alt="Historic St. Polycarp Parish Church in Poblacion, City of Cabuyao, Laguna"
                fill
                loading="lazy"
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/85 via-on-surface/15 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-4 text-on-primary">
                <p className="font-display text-base font-semibold">
                  City of Cabuyao Heritage
                </p>
                <p className="text-xs text-surface-container-low">
                  Community-first public health for Barangay San Isidro
                </p>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>
    </div>
  );
}
