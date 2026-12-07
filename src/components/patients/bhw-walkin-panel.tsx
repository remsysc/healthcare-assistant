"use client";

import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Pencil,
  RefreshCw,
  UserPlus,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getClaimState } from "@/core/patients/claim-policy";

export interface SerializedPatientProfile {
  id: string;
  userId: string | null;
  patientCode: string;
  fullName: string;
  birthDate: string;
  sex: "MALE" | "FEMALE" | "OTHER";
  phone: string | null;
  address: string | null;
  bloodType: string | null;
  allergies: string[];
  chronicConditions: string[];
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  claimCodeExpiresAt: string | null;
}

interface IssuedCodeBanner {
  patientCode: string;
  claimCode: string;
  expiresAt: string;
}

interface ErrorPayload {
  error?: {
    message?: string;
  };
}

function parseCommaList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function BhwWalkInPanel({
  initialPatients,
}: {
  initialPatients: SerializedPatientProfile[];
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [sex, setSex] = useState<"MALE" | "FEMALE" | "OTHER">("FEMALE");
  const [bloodType, setBloodType] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [allergiesText, setAllergiesText] = useState("");
  const [conditionsText, setConditionsText] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [pendingCreate, setPendingCreate] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [issuedBanner, setIssuedBanner] = useState<IssuedCodeBanner | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [reissuingId, setReissuingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editBloodType, setEditBloodType] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editAllergies, setEditAllergies] = useState("");
  const [editConditions, setEditConditions] = useState("");
  const [editEcName, setEditEcName] = useState("");
  const [editEcPhone, setEditEcPhone] = useState("");
  const [pendingEdit, setPendingEdit] = useState(false);

  async function handleCreateWalkIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setPendingCreate(true);

    try {
      const response = await fetch("/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fullName,
          birthDate,
          sex,
          bloodType: bloodType || undefined,
          phone: phone || undefined,
          address: address || undefined,
          allergies: parseCommaList(allergiesText),
          chronicConditions: parseCommaList(conditionsText),
          emergencyContactName: emergencyContactName || undefined,
          emergencyContactPhone: emergencyContactPhone || undefined,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ErrorPayload;
        setErrorMessage(body.error?.message ?? "Unable to register walk-in patient");
        return;
      }

      const data = (await response.json()) as {
        patient: { patientCode: string };
        claimCode: string;
        claimCodeExpiresAt: string;
      };

      setIssuedBanner({
        patientCode: data.patient.patientCode,
        claimCode: data.claimCode,
        expiresAt: data.claimCodeExpiresAt,
      });
      setCopiedCode(false);
      setFullName("");
      setBirthDate("");
      setBloodType("");
      setPhone("");
      setAddress("");
      setAllergiesText("");
      setConditionsText("");
      setEmergencyContactName("");
      setEmergencyContactPhone("");
      router.refresh();
    } catch {
      setErrorMessage("Network error while registering walk-in patient");
    } finally {
      setPendingCreate(false);
    }
  }

  async function handleReissueCode(patientId: string) {
    setErrorMessage(null);
    setReissuingId(patientId);

    try {
      const response = await fetch(`/api/v1/patients/${patientId}/claim-code`, {
        method: "POST",
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ErrorPayload;
        setErrorMessage(body.error?.message ?? "Unable to regenerate claim code");
        return;
      }

      const data = (await response.json()) as {
        patientCode: string;
        claimCode: string;
        claimCodeExpiresAt: string;
      };

      setIssuedBanner({
        patientCode: data.patientCode,
        claimCode: data.claimCode,
        expiresAt: data.claimCodeExpiresAt,
      });
      setCopiedCode(false);
      router.refresh();
    } catch {
      setErrorMessage("Network error while regenerating claim code");
    } finally {
      setReissuingId(null);
    }
  }

  function startEditing(patient: SerializedPatientProfile) {
    setEditingId(patient.id);
    setEditFullName(patient.fullName);
    setEditBloodType(patient.bloodType ?? "");
    setEditPhone(patient.phone ?? "");
    setEditAddress(patient.address ?? "");
    setEditAllergies(patient.allergies.join(", "));
    setEditConditions(patient.chronicConditions.join(", "));
    setEditEcName(patient.emergencyContactName ?? "");
    setEditEcPhone(patient.emergencyContactPhone ?? "");
    setErrorMessage(null);
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>, patientId: string) {
    event.preventDefault();
    setErrorMessage(null);
    setPendingEdit(true);

    try {
      const response = await fetch(`/api/v1/patients/${patientId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fullName: editFullName,
          bloodType: editBloodType || null,
          phone: editPhone || null,
          address: editAddress || null,
          allergies: parseCommaList(editAllergies),
          chronicConditions: parseCommaList(editConditions),
          emergencyContactName: editEcName || null,
          emergencyContactPhone: editEcPhone || null,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ErrorPayload;
        setErrorMessage(body.error?.message ?? "Unable to update patient profile");
        return;
      }

      setEditingId(null);
      router.refresh();
    } catch {
      setErrorMessage("Network error while updating patient profile");
    } finally {
      setPendingEdit(false);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
    } catch {
      setCopiedCode(false);
    }
  }

  const now = new Date();

  return (
    <div id="walk-in" className="space-y-6">
      {errorMessage ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error-container/70 p-3.5 text-xs font-semibold text-on-error-container"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {issuedBanner ? (
        <section
          aria-live="polite"
          className="rounded-2xl border border-tertiary/30 bg-tertiary-fixed/60 p-5 text-on-tertiary-fixed shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-3">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-tertiary" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-bold">
                  One-time walk-in claim code issued
                </h2>
                <p className="mt-0.5 text-xs">
                  Give this code to the patient for{" "}
                  <span className="font-mono font-bold tabular-nums">
                    {issuedBanner.patientCode}
                  </span>
                  . It is shown once and expires on{" "}
                  {new Date(issuedBanner.expiresAt).toLocaleDateString()}.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIssuedBanner(null)}
              aria-label="Dismiss claim code banner"
              className="rounded-lg p-1.5 text-on-tertiary-fixed hover:bg-tertiary-fixed"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <code className="rounded-xl border border-outline-variant/60 bg-surface-container-lowest px-4 py-2 font-mono text-base font-bold tracking-widest text-primary tabular-nums">
              {issuedBanner.claimCode}
            </code>
            <button
              type="button"
              onClick={() => handleCopyCode(issuedBanner.claimCode)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary-container px-4 py-2 font-label text-xs font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary"
            >
              {copiedCode ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy code</span>
                </>
              )}
            </button>
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-3 border-b border-outline-variant/50 pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Register walk-in patient
            </h2>
            <p className="text-xs text-on-surface-variant">
              Creates an unclaimed patient record and issues a 7-day one-time claim code.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateWalkIn} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-2">
              <label
                htmlFor="walkin-full-name"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Full name
              </label>
              <input
                id="walkin-full-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Lola Rosa Mendoza"
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="walkin-birth-date"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Birth date
              </label>
              <input
                id="walkin-birth-date"
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="walkin-sex"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Sex
              </label>
              <select
                id="walkin-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value as "MALE" | "FEMALE" | "OTHER")}
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              >
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="walkin-blood-type"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Blood type
              </label>
              <input
                id="walkin-blood-type"
                type="text"
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value)}
                placeholder="O+"
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="walkin-phone"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Phone
              </label>
              <input
                id="walkin-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+63917..."
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="walkin-address"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Address
              </label>
              <input
                id="walkin-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Purok 3, Brgy. San Isidro, Cabuyao"
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="walkin-allergies"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Allergies (comma-separated)
              </label>
              <input
                id="walkin-allergies"
                type="text"
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                placeholder="Penicillin, Sulfa"
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="walkin-conditions"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Chronic conditions
              </label>
              <input
                id="walkin-conditions"
                type="text"
                value={conditionsText}
                onChange={(e) => setConditionsText(e.target.value)}
                placeholder="Hypertension"
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="walkin-ec-name"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Emergency contact
              </label>
              <input
                id="walkin-ec-name"
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="walkin-ec-phone"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Emergency phone
              </label>
              <input
                id="walkin-ec-phone"
                type="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={pendingCreate}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-container px-5 py-3 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>
              {pendingCreate ? "Registering..." : "Register walk-in & issue claim code"}
            </span>
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-4">
        <div className="border-b border-outline-variant/50 pb-4">
          <h2 className="font-display text-lg font-bold text-on-surface">
            Recent patient profiles
          </h2>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Reissue expiring 7-day claim codes for unclaimed walk-in records or update clinical details.
          </p>
        </div>

        <div className="space-y-3">
          {initialPatients.map((patient) => {
            const claimState = getClaimState(
              {
                userId: patient.userId,
                claimCodeHash: patient.claimCodeExpiresAt ? "active" : null,
                claimCodeExpiresAt: patient.claimCodeExpiresAt
                  ? new Date(patient.claimCodeExpiresAt)
                  : null,
              },
              now
            );

            const isEditing = editingId === patient.id;

            return (
              <div
                key={patient.id}
                className="rounded-xl border border-outline-variant/60 bg-surface-container-low/40 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-surface-container-high px-2.5 py-0.5 font-mono text-xs font-bold text-on-surface tabular-nums">
                      {patient.patientCode}
                    </span>
                    <span className="text-sm font-semibold text-on-surface">
                      {patient.fullName}
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      {patient.sex} {patient.bloodType ? `• ${patient.bloodType}` : ""}
                    </span>
                    {claimState === "CLAIMED" ? (
                      <span className="rounded-full bg-tertiary-fixed px-2.5 py-0.5 font-label text-xs font-semibold text-on-tertiary-fixed">
                        Claimed
                      </span>
                    ) : claimState === "CLAIM_CODE_ACTIVE" ? (
                      <span className="rounded-full bg-secondary-fixed px-2.5 py-0.5 font-label text-xs font-semibold text-on-secondary-fixed">
                        Claim code active
                      </span>
                    ) : (
                      <span className="rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 py-0.5 font-label text-xs font-semibold text-on-surface-variant">
                        Unclaimed
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {patient.userId === null ? (
                      <button
                        type="button"
                        disabled={reissuingId === patient.id}
                        onClick={() => handleReissueCode(patient.id)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-primary/40 bg-primary-fixed/30 px-3 py-1.5 font-label text-xs font-semibold text-primary transition-colors hover:bg-primary-fixed/60 disabled:opacity-60"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {reissuingId === patient.id ? "Issuing..." : "Reissue claim code"}
                        </span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : startEditing(patient))}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEditing ? "Cancel" : "Edit profile"}</span>
                    </button>
                  </div>
                </div>

                {patient.allergies.length > 0 ? (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-error/25 bg-error-container/70 px-2.5 py-1 text-xs font-semibold text-on-error-container">
                    <AlertTriangle className="h-3.5 w-3.5 text-error" aria-hidden="true" />
                    <span>Allergies: {patient.allergies.join(", ")}</span>
                  </div>
                ) : null}

                {isEditing ? (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, patient.id)}
                    className="mt-3 space-y-2.5 border-t border-outline-variant/50 pt-3"
                  >
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        aria-label="Edit full name"
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        placeholder="Full name"
                        className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                      />
                      <input
                        type="text"
                        aria-label="Edit blood type"
                        value={editBloodType}
                        onChange={(e) => setEditBloodType(e.target.value)}
                        placeholder="Blood type"
                        className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                      />
                      <input
                        type="tel"
                        aria-label="Edit phone"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="Phone"
                        className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                      />
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        aria-label="Edit address"
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder="Address"
                        className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                      />
                      <input
                        type="text"
                        aria-label="Edit allergies"
                        value={editAllergies}
                        onChange={(e) => setEditAllergies(e.target.value)}
                        placeholder="Allergies (comma-separated)"
                        className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                      />
                      <input
                        type="text"
                        aria-label="Edit chronic conditions"
                        value={editConditions}
                        onChange={(e) => setEditConditions(e.target.value)}
                        placeholder="Chronic conditions"
                        className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                      />
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        aria-label="Edit emergency contact name"
                        value={editEcName}
                        onChange={(e) => setEditEcName(e.target.value)}
                        placeholder="Emergency contact name"
                        className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                      />
                      <input
                        type="tel"
                        aria-label="Edit emergency contact phone"
                        value={editEcPhone}
                        onChange={(e) => setEditEcPhone(e.target.value)}
                        placeholder="Emergency contact phone"
                        className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={pendingEdit}
                      className="min-h-9 rounded-xl bg-primary-container px-4 py-2 font-label text-xs font-semibold text-on-primary hover:bg-primary disabled:opacity-60"
                    >
                      {pendingEdit ? "Saving..." : "Save profile changes"}
                    </button>
                  </form>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
