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
import { getRoleHomePath } from "@/core/auth/routes";
import {
  ADVISORY_CATEGORY_META,
  STOCK_CATEGORY_META,
  STOCK_STATUS_META,
  formatStockBadgeLabel,
} from "@/core/clinic-board/registry";
import { listAdvisories } from "@/modules/advisories/service";
import { getOptionalSession } from "@/modules/auth/session";
import { listStockItems } from "@/modules/stock/service";

export const dynamic = "force-dynamic";

const HERO_COMMUNITY_CARE_IMAGE =
  "https://images.pexels.com/photos/8460414/pexels-photo-8460414.jpeg";
const CLINIC_TEAM_IMAGE =
  "https://images.pexels.com/photos/6129145/pexels-photo-6129145.jpeg";
const CABUYAO_TOWN_PLAZA_IMAGE =
  "https://upload.wikimedia.org/wikipedia/commons/1/17/Cabuyao_Town_Plaza%2C_Laguna%2C_Jul_2024_%281%29.jpg";
const CABUYAO_HERITAGE_IMAGE =
  "https://upload.wikimedia.org/wikipedia/commons/b/b9/Cabuyao_st_polycarp_parish.jpg";

function getClinicOpenStatus(now: Date): { isOpen: boolean; label: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const isOpenDay = weekday !== "Sun";
  const isOpen = isOpenDay && hour >= 8 && hour < 17;
  return {
    isOpen,
    label: isOpen ? "Open Now" : "Closed",
  };
}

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
      <section className="w-full border-b border-outline-variant/60 bg-gradient-to-b from-surface-container-lowest via-surface to-surface-container-low/70">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
          <div className="flex flex-col gap-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 self-start rounded-full border border-secondary-fixed-dim bg-secondary-fixed/70 px-3.5 py-1.5 text-on-secondary-fixed">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-secondary"
                aria-hidden="true"
              />
              <span className="font-label text-xs font-semibold">
                Free Public Health Service &bull; Barangay San Isidro, Cabuyao
              </span>
            </div>

            <h1 className="max-w-2xl text-balance font-display text-4xl font-bold leading-[1.12] tracking-tight text-on-surface sm:text-5xl">
              Neighborhood healthcare,{" "}
              <span className="text-primary">built for our barangay.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-on-surface-variant lg:text-lg">
              Check clinic schedules and free medicine availability, track your
              prescriptions and daily dose reminders, or open free first-aid
              guides&mdash;provided for Barangay San Isidro residents and
              families.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/resources"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-tertiary px-5 py-3 font-label text-sm font-semibold text-on-tertiary shadow-xs transition-colors hover:bg-tertiary-container"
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
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest px-5 py-3 font-label text-sm font-semibold text-on-surface shadow-xs transition-colors hover:border-primary-container hover:text-primary"
              >
                <span>Check medicine stock</span>
              </a>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-outline-variant/60 pt-6 sm:grid-cols-3">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-display text-sm font-bold text-on-surface">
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
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-display text-sm font-bold text-on-surface">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-tertiary"
                    aria-hidden="true"
                  />
                  <span>Free Public Care</span>
                </p>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  No consultation fees and free maintenance medicine
                  allocations.
                </p>
              </div>
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-display text-sm font-bold text-on-surface">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-tertiary"
                    aria-hidden="true"
                  />
                  <span>Open First-Aid Guides</span>
                </p>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  Step-by-step CPR and emergency guides with no sign-in needed.
                </p>
              </div>
            </div>
          </div>

          <div id="portal-signin" className="lg:col-span-5">
            <div className="mx-auto w-full max-w-md rounded-2xl border border-outline-variant/70 bg-surface-container-lowest p-6 shadow-md sm:p-8 lg:ml-auto lg:mr-0">
              {session ? (
                <div className="space-y-6">
                  <div>
                    <span className="inline-flex items-center rounded-full bg-secondary-fixed px-2.5 py-0.5 font-label text-xs font-semibold text-on-secondary-fixed">
                      {session.user.role}
                    </span>
                    <h2 className="mt-3 break-words font-display text-2xl font-bold text-on-surface">
                      Welcome back, {session.user.fullName}
                    </h2>
                    <p className="mt-1.5 text-sm text-on-surface-variant">
                      Your Barangay San Isidro Health Center portal is ready.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href={getRoleHomePath(session.user.role)}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-3 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary"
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
                  <div className="mb-5">
                    <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
                      Resident &amp; Staff Portal
                    </span>
                    <h2 className="mt-1 font-display text-2xl font-bold text-on-surface">
                      Sign in to your health record
                    </h2>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      View prescriptions, book clinic visits, or manage walk-in
                      queues
                    </p>
                  </div>

                  <LoginForm />

                  <div className="mt-5 space-y-2 border-t border-outline-variant/50 pt-4 text-center">
                    <p className="text-xs text-on-surface-variant">
                      New to Barangay San Isidro portal?{" "}
                      <Link
                        href="/register"
                        className="inline-flex min-h-11 items-center px-1 font-semibold text-primary-container hover:underline"
                      >
                        Create a free resident account
                      </Link>
                    </p>
                    <p className="flex items-center justify-center gap-1.5 text-xs text-on-surface-variant">
                      <QrCode
                        className="h-4 w-4 shrink-0 text-primary-container"
                        aria-hidden="true"
                      />
                      <span>
                        Have a walk-in claim code? Link it after signing in.
                      </span>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="w-full border-t border-outline-variant/60 bg-surface-container-low">
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 text-xs text-on-surface-variant sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="flex items-center gap-2">
                <MapPin
                  className="h-4 w-4 shrink-0 text-primary-container"
                  aria-hidden="true"
                />
                <span>Brgy. San Isidro Health Station</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock
                  className="h-4 w-4 shrink-0 text-primary-container"
                  aria-hidden="true"
                />
                <span>Mon&ndash;Sat, 8:00 AM &ndash; 5:00 PM</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-label text-xs font-semibold ${
                    clinicStatus.isOpen
                      ? "bg-tertiary-fixed text-on-tertiary-fixed"
                      : "bg-surface-container-high text-on-surface-variant"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      clinicStatus.isOpen ? "bg-tertiary" : "bg-outline"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{clinicStatus.label}</span>
                </span>
              </div>
              <a
                href="#availability"
                className="inline-flex min-h-11 items-center gap-2 font-medium text-on-surface transition-colors hover:text-primary"
              >
                <Pill
                  className="h-4 w-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span className="tabular-nums">
                  {medicineItems.length} medicines &middot;{" "}
                  {vaccineItems.length} vaccines listed
                </span>
              </a>
            </div>
            <a
              href="tel:911"
              className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-error hover:underline"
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
        className="w-full border-b border-outline-variant/60 bg-surface-container-lowest py-14 lg:py-20"
      >
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 pb-10 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
                Resident Services
              </span>
              <h2
                id="services-heading"
                className="text-balance font-display text-2xl font-bold tracking-tight text-on-surface sm:text-3xl"
              >
                Everything you need for your family&apos;s care
              </h2>
            </div>
            <p className="max-w-xl text-sm text-on-surface-variant">
              Simple public health tools built for everyday barangay clinic
              visits, prescriptions, and household emergencies.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col rounded-2xl border border-outline-variant/60 bg-surface p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed/80 text-primary">
                <CalendarClock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 font-display text-base font-bold text-on-surface">
                Appointments &amp; Queue
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                Book clinic visits and check your live queue status before
                leaving home.
              </p>
            </div>

            <div className="flex flex-col rounded-2xl border border-outline-variant/60 bg-surface p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed/80 text-primary">
                <ClipboardList className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 font-display text-base font-bold text-on-surface">
                Digital Prescriptions
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                View active e-prescriptions, download QR-verified PDF copies,
                and check clinic referrals anytime.
              </p>
            </div>

            <div className="flex flex-col rounded-2xl border border-outline-variant/60 bg-surface p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed/80 text-primary">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 font-display text-base font-bold text-on-surface">
                Medicine Reminders
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                Keep track of daily dosage schedules, log taken doses, and stay
                on top of maintenance refills.
              </p>
            </div>

            <Link
              href="/resources"
              className="group relative flex flex-col rounded-2xl border border-tertiary/30 bg-tertiary-fixed/40 p-6 transition-colors hover:bg-tertiary-fixed/70"
            >
              <ArrowUpRight
                className="absolute right-6 top-6 h-4 w-4 text-tertiary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-tertiary-fixed text-tertiary">
                <BriefcaseMedical className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 font-display text-base font-bold text-on-surface">
                First Aid &amp; CPR
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                Step-by-step emergency guides available anytime, no sign-in
                required.
              </p>
            </Link>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="programs-heading"
        className="w-full border-b border-outline-variant/60 bg-surface py-14 lg:py-20"
      >
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="space-y-5 lg:col-span-5">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-secondary">
              Barangay San Isidro Health Center
            </span>
            <h2
              id="programs-heading"
              className="text-balance font-display text-2xl font-bold tracking-tight text-on-surface sm:text-3xl"
            >
              Caring for every family, from prenatal checkups to senior
              maintenance care
            </h2>
            <p className="text-sm leading-relaxed text-on-surface-variant">
              Walk-in consultations, maternal and pediatric checkups, senior
              blood pressure monitoring, and free maintenance medicine programs
              are open to all Barangay San Isidro residents at our neighborhood
              health station.
            </p>
            <ul className="space-y-3 pt-2 text-sm text-on-surface">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span>
                  Scheduled visits and priority walk-in triage for seniors,
                  PWDs, and expectant mothers
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span>
                  Printed and QR-verifiable digital prescription records
                </span>
              </li>
              <li className="flex items-start gap-2.5">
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
            <figure className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-surface-container-low sm:col-span-2">
              <Image
                src={HERO_COMMUNITY_CARE_IMAGE}
                alt="Smiling community nurse assisting a resident during a priority health center visit"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover object-[50%_20%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/85 via-on-surface/20 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-4 text-on-primary">
                <p className="font-display text-sm font-bold">
                  Dedicated Barangay Health Workers &amp; Nurses
                </p>
                <p className="text-xs text-surface-container-low">
                  Maternal checkups, pediatric immunizations, and senior
                  maintenance care for Barangay San Isidro families
                </p>
              </figcaption>
            </figure>

            <figure className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-surface-container-low">
              <Image
                src={CLINIC_TEAM_IMAGE}
                alt="Healthcare nurses collaborating at the community health center"
                fill
                loading="lazy"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 28vw"
                className="object-cover object-[50%_20%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/85 via-on-surface/20 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-3.5 text-on-primary">
                <p className="font-display text-xs font-bold sm:text-sm">
                  Coordinated Clinic Triage
                </p>
                <p className="text-xs text-surface-container-low">
                  Direct referrals with City Health Office &amp; CDRRMO
                </p>
              </figcaption>
            </figure>

            <figure className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-surface-container-low">
              <Image
                src={CABUYAO_TOWN_PLAZA_IMAGE}
                alt="Cabuyao Town Plaza in the City of Cabuyao, Laguna"
                fill
                loading="lazy"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 28vw"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/85 via-on-surface/20 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-3.5 text-on-primary">
                <p className="font-display text-xs font-bold sm:text-sm">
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
        className="w-full border-b border-outline-variant/60 bg-surface-container-low/60 py-14 lg:py-20"
      >
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 pb-8 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
                Live Clinic Board
              </span>
              <h2
                id="availability-heading"
                className="text-balance font-display text-2xl font-bold tracking-tight text-on-surface sm:text-3xl"
              >
                Medicine &amp; Vaccine Availability
              </h2>
              <p className="text-sm text-on-surface-variant">
                Check clinic allocations before visiting. Bring your barangay
                health booklet, valid prescription, or senior/PWD ID.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-outline-variant/60 bg-surface-container-lowest px-3.5 py-1.5 font-label text-xs font-medium text-on-surface-variant">
              <Clock
                className="h-3.5 w-3.5 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <span>Weekly clinic stock guide &bull; Confirm at BHW desk</span>
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 sm:p-8">
              <div className="flex items-center gap-3 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/80 text-primary">
                  <Pill className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-on-surface">
                    {STOCK_CATEGORY_META.MEDICINE.label}
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    {STOCK_CATEGORY_META.MEDICINE.subtitle}
                  </p>
                </div>
              </div>
              {medicineItems.length === 0 ? (
                <p className="border-t border-outline-variant/40 pt-4 text-xs text-on-surface-variant">
                  No published medicine stock entries yet. Confirm availability
                  at the BHW desk.
                </p>
              ) : (
                <ul className="divide-y divide-outline-variant/40 border-t border-outline-variant/40">
                  {medicineItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-4 py-3.5 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="break-words font-display text-sm font-semibold text-on-surface">
                          {item.name}
                        </p>
                        <p className="break-words text-sm text-on-surface-variant">
                          {item.description}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-label text-xs font-semibold ${STOCK_STATUS_META[item.status].badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${STOCK_STATUS_META[item.status].dotClass}`}
                          aria-hidden="true"
                        />
                        <span>
                          {formatStockBadgeLabel(item.status, item.statusNote)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 sm:p-8">
              <div className="flex items-center gap-3 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-fixed text-tertiary">
                  <Syringe className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-on-surface">
                    {STOCK_CATEGORY_META.VACCINE.label}
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    {STOCK_CATEGORY_META.VACCINE.subtitle}
                  </p>
                </div>
              </div>
              {vaccineItems.length === 0 ? (
                <p className="border-t border-outline-variant/40 pt-4 text-xs text-on-surface-variant">
                  No published vaccine stock entries yet. Confirm schedule at
                  the BHW desk.
                </p>
              ) : (
                <ul className="divide-y divide-outline-variant/40 border-t border-outline-variant/40">
                  {vaccineItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-4 py-3.5 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="break-words font-display text-sm font-semibold text-on-surface">
                          {item.name}
                        </p>
                        <p className="break-words text-sm text-on-surface-variant">
                          {item.description}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-label text-xs font-semibold ${STOCK_STATUS_META[item.status].badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${STOCK_STATUS_META[item.status].dotClass}`}
                          aria-hidden="true"
                        />
                        <span>
                          {formatStockBadgeLabel(item.status, item.statusNote)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="w-full bg-surface-container-lowest py-14 lg:py-20">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="space-y-5 lg:col-span-7">
            <div className="space-y-1">
              <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
                Barangay Health Advisories
              </span>
              <h2 className="font-display text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
                This week at Barangay San Isidro Health Center
              </h2>
            </div>
            {advisories.length === 0 ? (
              <p className="border-t border-outline-variant/50 pt-4 text-sm text-on-surface-variant">
                No active health advisories posted for this week.
              </p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                {advisories.map((advisory) => (
                  <article
                    key={advisory.id}
                    className="rounded-2xl border border-outline-variant/60 bg-surface p-5"
                  >
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${ADVISORY_CATEGORY_META[advisory.category].badgeClass}`}
                    >
                      {ADVISORY_CATEGORY_META[advisory.category].label}
                    </span>
                    <h3 className="mt-3 break-words font-display text-sm font-bold text-on-surface">
                      {advisory.title}
                    </h3>
                    <p className="mt-1.5 break-words text-xs leading-relaxed text-on-surface-variant">
                      {advisory.body}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="space-y-1">
              <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
                Support
              </span>
              <h2 className="font-display text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
                Cabuyao Help &amp; Hotlines
              </h2>
            </div>
            <div className="space-y-3">
              <a
                href="tel:+63495312000"
                className="flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-outline-variant/60 bg-surface p-4 transition-colors hover:border-primary-container"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-on-surface">
                    Cabuyao City Health Desk
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Account help &amp; clinic inquiries
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-display text-sm font-bold tabular-nums text-primary-container">
                  <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>(049) 531-2000</span>
                </span>
              </a>
              <a
                href="tel:911"
                className="flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-primary-fixed-dim/60 bg-primary-fixed/40 p-4 transition-colors hover:bg-primary-fixed/70"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-on-surface">
                    24/7 Medical Emergency
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Cabuyao CDRRMO &amp; urgent dispatch
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-display text-sm font-bold tabular-nums text-primary-container">
                  <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>911 / 117</span>
                </span>
              </a>
            </div>
            <figure className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-surface-container-low">
              <Image
                src={CABUYAO_HERITAGE_IMAGE}
                alt="Historic St. Polycarp Parish Church in Poblacion, City of Cabuyao, Laguna"
                fill
                loading="lazy"
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/80 via-on-surface/15 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-3.5 text-on-primary">
                <p className="font-display text-xs font-bold sm:text-sm">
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
