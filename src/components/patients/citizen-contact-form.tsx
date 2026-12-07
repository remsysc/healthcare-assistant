"use client";

import { AlertCircle, CheckCircle2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface ErrorPayload {
  error?: {
    message?: string;
  };
}

export function CitizenContactForm({
  patientId,
  initialPhone,
  initialAddress,
  initialEmergencyContactName,
  initialEmergencyContactPhone,
}: {
  patientId: string;
  initialPhone: string | null;
  initialAddress: string | null;
  initialEmergencyContactName: string | null;
  initialEmergencyContactPhone: string | null;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [address, setAddress] = useState(initialAddress ?? "");
  const [emergencyContactName, setEmergencyContactName] = useState(
    initialEmergencyContactName ?? ""
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    initialEmergencyContactPhone ?? ""
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSaved(false);
    setPending(true);

    try {
      const response = await fetch(`/api/v1/patients/${patientId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          phone: phone || null,
          address: address || null,
          emergencyContactName: emergencyContactName || null,
          emergencyContactPhone: emergencyContactPhone || null,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ErrorPayload;
        setErrorMessage(body.error?.message ?? "Unable to update contact details");
        return;
      }

      setSaved(true);
      router.refresh();
    } catch {
      setErrorMessage("Network error while updating contact details");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 border-t border-outline-variant/50 pt-5"
    >
      <h3 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
        Update contact &amp; emergency details
      </h3>

      {errorMessage ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 rounded-xl border border-error/30 bg-error-container/70 p-3 text-xs font-semibold text-on-error-container"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {saved ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-tertiary/25 bg-tertiary-fixed/70 p-3 text-xs font-semibold text-on-tertiary-fixed"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
          <span>Contact details saved.</span>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="citizen-phone"
            className="block font-label text-xs font-semibold text-on-surface"
          >
            Phone
          </label>
          <input
            id="citizen-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="citizen-address"
            className="block font-label text-xs font-semibold text-on-surface"
          >
            Address
          </label>
          <input
            id="citizen-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="citizen-ec-name"
            className="block font-label text-xs font-semibold text-on-surface"
          >
            Emergency contact name
          </label>
          <input
            id="citizen-ec-name"
            type="text"
            value={emergencyContactName}
            onChange={(e) => setEmergencyContactName(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="citizen-ec-phone"
            className="block font-label text-xs font-semibold text-on-surface"
          >
            Emergency contact phone
          </label>
          <input
            id="citizen-ec-phone"
            type="tel"
            value={emergencyContactPhone}
            onChange={(e) => setEmergencyContactPhone(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-container px-4 py-2.5 font-label text-xs font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:opacity-60"
      >
        <Save className="h-4 w-4" aria-hidden="true" />
        <span>{pending ? "Saving..." : "Save contact info"}</span>
      </button>
    </form>
  );
}
