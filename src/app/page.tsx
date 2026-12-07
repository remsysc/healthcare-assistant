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
  WifiOff,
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

  return (
    <div className="space-y-14 py-2 lg:py-6">
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="flex flex-col gap-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-secondary-fixed-dim bg-secondary-fixed/70 px-3.5 py-1.5 text-on-secondary-fixed">
            <ShieldCheck className="h-4 w-4 text-secondary" aria-hidden="true" />
            <span className="font-label text-xs font-semibold">
              Free Public Health Service &bull; Barangay San Isidro, Cabuyao
            </span>
          </div>

          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-on-surface sm:text-4xl lg:text-5xl">
            Neighborhood healthcare,{" "}
            <span className="text-primary-container">built for our barangay.</span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-on-surface-variant">
            Check clinic schedules and free medicine availability, track your
            prescriptions and daily dose reminders, or open offline first-aid
            guides&mdash;provided free for Barangay San Isidro residents and
            families.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/resources"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-tertiary px-5 py-3 font-label text-sm font-semibold text-on-tertiary shadow-xs transition-colors hover:bg-tertiary-container"
            >
              <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
              <span>First Aid &amp; Emergency Guides</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href="#availability"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-4 py-3 font-label text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low hover:text-primary"
            >
              <span>Check medicine stock</span>
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-outline-variant/50 pt-4 text-xs text-on-surface-variant">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary-container" aria-hidden="true" />
              <span>Brgy. San Isidro Health Station</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary-container" aria-hidden="true" />
              <span>Mon&ndash;Sat, 8:00 AM &ndash; 5:00 PM</span>
            </div>
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 text-tertiary" aria-hidden="true" />
              <span>Works offline (PWA)</span>
            </div>
            <a
              href="tel:911"
              className="inline-flex items-center gap-1.5 font-semibold text-error hover:underline"
            >
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <span>24/7 Emergency: 911 / 117</span>
            </a>
          </div>
        </div>

        <div className="lg:col-span-5">
          {session ? (
            <div className="space-y-5 rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-7 shadow-sm">
              <div>
                <span className="inline-flex items-center rounded-full bg-secondary-fixed px-2.5 py-0.5 font-label text-xs font-semibold text-on-secondary-fixed">
                  {session.user.role}
                </span>
                <h2 className="mt-2 font-display text-xl font-bold text-on-surface">
                  Welcome back, {session.user.fullName}
                </h2>
                <p className="mt-1 text-sm text-on-surface-variant">
                  Your Barangay San Isidro Health Center portal is ready.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={getRoleHomePath(session.user.role)}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-3 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary"
                >
                  <span>Open workspace</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <LogoutButton />
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-7 shadow-sm sm:p-8">
              <div className="mb-6">
                <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
                  Resident &amp; Staff Portal
                </span>
                <h2 className="mt-1 font-display text-xl font-bold text-on-surface">
                  Sign in to your health record
                </h2>
                <p className="mt-1 text-xs text-on-surface-variant">
                  View prescriptions, book clinic visits, or manage walk-in queues
                </p>
              </div>

              <LoginForm />

              <div className="mt-6 flex flex-col gap-3 border-t border-outline-variant/50 pt-5 text-center">
                <p className="text-xs text-on-surface-variant">
                  New to Barangay San Isidro portal?{" "}
                  <Link
                    href="/register"
                    className="inline-flex min-h-11 items-center font-semibold text-primary-container hover:underline"
                  >
                    Create a free resident account
                  </Link>
                </p>
                <p className="flex items-center justify-center gap-1.5 text-xs text-on-surface-variant">
                  <QrCode
                    className="h-4 w-4 shrink-0 text-primary-container"
                    aria-hidden="true"
                  />
                  <span>Have a walk-in claim code? Link it after signing in.</span>
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      <section
        aria-labelledby="station-feature-heading"
        className="overflow-hidden rounded-3xl border border-outline-variant/60 bg-surface-container-lowest shadow-xs"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="relative min-h-64 bg-surface-container-low lg:col-span-6">
            <Image
              src="/images/barangay-health-center.svg"
              alt="Barangay San Isidro Health Center doctor consulting with a mother and child"
              width={800}
              height={540}
              unoptimized
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center gap-5 p-7 sm:p-10 lg:col-span-6">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
              Barangay San Isidro Health Center
            </span>
            <h2
              id="station-feature-heading"
              className="font-display text-2xl font-bold tracking-tight text-on-surface sm:text-3xl"
            >
              Caring for every family in our barangay.
            </h2>
            <p className="text-sm leading-relaxed text-on-surface-variant">
              Walk-in consultations, maternal and pediatric checkups, and free
              maintenance medicine programs are open to all Barangay San Isidro
              residents at our neighborhood health station.
            </p>
            <div className="grid grid-cols-3 gap-4 border-t border-outline-variant/50 pt-5">
              <div>
                <p className="font-display text-sm font-bold text-on-surface">
                  Walk-ins Welcome
                </p>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Mon&ndash;Sat clinic hours
                </p>
              </div>
              <div>
                <p className="font-display text-sm font-bold text-on-surface">
                  Free Public Care
                </p>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  No consultation fees
                </p>
              </div>
              <div>
                <p className="font-display text-sm font-bold text-tertiary">
                  Offline Ready
                </p>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Emergency guides
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="services" aria-labelledby="services-heading" className="space-y-6">
        <div className="space-y-2">
          <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
            Resident Services
          </span>
          <h2
            id="services-heading"
            className="font-display text-2xl font-bold tracking-tight text-on-surface sm:text-3xl"
          >
            Everything you need for your family&apos;s care
          </h2>
          <p className="max-w-2xl text-sm text-on-surface-variant">
            Simple public health tools built for everyday barangay clinic
            visits, prescriptions, and household emergencies.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed/80 text-primary">
              <CalendarClock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-base font-bold text-on-surface">
              Appointments &amp; Queue
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-on-surface-variant">
              Book clinic visits and check your live queue status before leaving
              home.
            </p>
          </div>

          <div className="rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed/80 text-primary">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-base font-bold text-on-surface">
              Digital Prescriptions
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-on-surface-variant">
              View active e-prescriptions, download QR-verified PDF copies, and
              check clinic referrals anytime.
            </p>
          </div>

          <div className="rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed/80 text-primary">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-base font-bold text-on-surface">
              Medicine Reminders
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-on-surface-variant">
              Keep track of daily dosage schedules, log taken doses, and stay on
              top of maintenance refills.
            </p>
          </div>

          <Link
            href="/resources"
            className="group relative rounded-2xl border border-tertiary/30 bg-tertiary-fixed/40 p-6 transition-colors hover:bg-tertiary-fixed/70"
          >
            <ArrowUpRight
              className="absolute right-5 top-5 h-4 w-4 text-tertiary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-tertiary-fixed text-tertiary">
              <BriefcaseMedical className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-base font-bold text-on-surface">
              First Aid &amp; CPR
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-on-surface-variant">
              Step-by-step emergency guides that work offline, no sign-in
              required.
            </p>
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="programs-heading"
        className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12"
      >
        <div className="space-y-5 lg:col-span-6">
          <span className="font-label text-xs font-semibold uppercase tracking-wider text-secondary">
            Community Health Programs
          </span>
          <h2
            id="programs-heading"
            className="font-display text-2xl font-bold tracking-tight text-on-surface sm:text-3xl"
          >
            From prenatal checkups to senior maintenance care
          </h2>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            From prenatal and pediatric checkups to senior blood pressure
            monitoring, our barangay health workers and city physicians are here
            to support your family&apos;s health.
          </p>
          <ul className="space-y-3 pt-1 text-sm text-on-surface">
            <li className="flex items-center gap-2.5">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <span>Scheduled visits and priority walk-in triage for seniors, PWDs, and expectant mothers</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <span>Printed and QR-verifiable digital prescription records</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <span>Offline emergency and first-aid instructions accessible without login</span>
            </li>
          </ul>
        </div>

        <div className="overflow-hidden rounded-3xl border border-outline-variant/60 bg-surface-container-lowest shadow-xs lg:col-span-6">
          <Image
            src="/images/community-health-programs.svg"
            alt="Barangay health worker checking blood pressure for a senior resident at Barangay San Isidro Health Center"
            width={800}
            height={480}
            unoptimized
            className="h-full w-full object-cover"
          />
        </div>
      </section>

      <section
        id="availability"
        aria-labelledby="availability-heading"
        className="space-y-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
              Barangay San Isidro Health Center
            </span>
            <h2
              id="availability-heading"
              className="font-display text-2xl font-bold tracking-tight text-on-surface sm:text-3xl"
            >
              Medicine &amp; Vaccine Availability
            </h2>
            <p className="text-sm text-on-surface-variant">
              Check clinic allocations before visiting. Bring your barangay
              health booklet, valid prescription, or senior/PWD ID.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-outline-variant/60 bg-surface-container-lowest px-3.5 py-1.5 font-label text-xs font-medium text-on-surface-variant">
            <Clock className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
            <span>Weekly clinic stock guide &bull; Confirm at BHW desk</span>
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6">
            <div className="flex items-center gap-3 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-fixed/80 text-primary">
                <Pill className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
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
                No published medicine stock entries yet. Confirm availability at the BHW desk.
              </p>
            ) : (
              <ul className="divide-y divide-outline-variant/40 border-t border-outline-variant/40">
                {medicineItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-3.5 last:pb-0"
                  >
                    <div>
                      <p className="font-display text-sm font-semibold text-on-surface">
                        {item.name}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        {item.description}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 font-label text-xs font-semibold ${STOCK_STATUS_META[item.status].badgeClass}`}
                    >
                      {formatStockBadgeLabel(item.status, item.statusNote)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6">
            <div className="flex items-center gap-3 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-tertiary-fixed text-tertiary">
                <Syringe className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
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
                No published vaccine stock entries yet. Confirm schedule at the BHW desk.
              </p>
            ) : (
              <ul className="divide-y divide-outline-variant/40 border-t border-outline-variant/40">
                {vaccineItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-3.5 last:pb-0"
                  >
                    <div>
                      <p className="font-display text-sm font-semibold text-on-surface">
                        {item.name}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        {item.description}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 font-label text-xs font-semibold ${STOCK_STATUS_META[item.status].badgeClass}`}
                    >
                      {formatStockBadgeLabel(item.status, item.statusNote)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="space-y-1">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
              Barangay Health Advisories
            </span>
            <h2 className="font-display text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
              This week at Barangay San Isidro Health Center
            </h2>
          </div>
          {advisories.length === 0 ? (
            <p className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 text-xs text-on-surface-variant">
              No active health advisories posted for this week.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {advisories.map((advisory) => (
                <div
                  key={advisory.id}
                  className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5"
                >
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${ADVISORY_CATEGORY_META[advisory.category].badgeClass}`}
                  >
                    {ADVISORY_CATEGORY_META[advisory.category].label}
                  </span>
                  <h3 className="mt-3 font-display text-sm font-bold text-on-surface">
                    {advisory.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-on-surface-variant">
                    {advisory.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-5">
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
              className="flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-4 transition-colors hover:border-primary-container"
            >
              <div>
                <p className="font-display text-sm font-bold text-on-surface">
                  Cabuyao City Health Desk
                </p>
                <p className="text-xs text-on-surface-variant">
                  Account help &amp; clinic inquiries
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold tabular-nums whitespace-nowrap text-primary-container">
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>(049) 531-2000</span>
              </span>
            </a>
            <a
              href="tel:911"
              className="flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-primary-fixed-dim/60 bg-primary-fixed/40 p-4 transition-colors hover:bg-primary-fixed/70"
            >
              <div>
                <p className="font-display text-sm font-bold text-on-surface">
                  24/7 Medical Emergency
                </p>
                <p className="text-xs text-on-surface-variant">
                  Cabuyao CDRRMO &amp; urgent dispatch
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold tabular-nums whitespace-nowrap text-primary-container">
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>911 / 117</span>
              </span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
