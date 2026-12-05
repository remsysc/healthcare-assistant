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
      className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
    >
      <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
        Update contact &amp; emergency details
      </h2>

      {errorMessage ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs font-medium text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {saved ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-2.5 text-xs font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>Contact details saved.</span>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="citizen-phone" className="block text-xs font-semibold text-slate-800">
            Phone
          </label>
          <input
            id="citizen-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="citizen-address" className="block text-xs font-semibold text-slate-800">
            Address
          </label>
          <input
            id="citizen-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="citizen-ec-name" className="block text-xs font-semibold text-slate-800">
            Emergency contact name
          </label>
          <input
            id="citizen-ec-name"
            type="text"
            value={emergencyContactName}
            onChange={(e) => setEmergencyContactName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="citizen-ec-phone" className="block text-xs font-semibold text-slate-800">
            Emergency contact phone
          </label>
          <input
            id="citizen-ec-phone"
            type="tel"
            value={emergencyContactPhone}
            onChange={(e) => setEmergencyContactPhone(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
      >
        <Save className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{pending ? "Saving..." : "Save contact info"}</span>
      </button>
    </form>
  );
}
